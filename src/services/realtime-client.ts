import { API_ENDPOINTS, SSE_EVENTS } from '../constants';
import { joinApiUrl } from '../core/url-validation';

export interface RealtimeCallbacks {
  onConnect: () => void;
  onDisconnect: (reason: string) => void;
  onConnectError: (message: string) => void;
  onReconnectAttempt: (attempt: number) => void;
  onSnapshot: (rawPayload: unknown) => void;
  onConfig: (rawPayload: unknown) => void;
  onCommand: (rawPayload: unknown) => void;
  onSessionEvent: (eventName: string, rawPayload: unknown) => void;
  onRevoked: (payload?: { reason?: string; revokedAt?: string }) => void;
}

/**
 * Lightweight Server-Sent Events (SSE) client for PlayArena's GET /api/tv/device/stream.
 * Uses XMLHttpRequest progressive reads so it works across Android TV, Apple TV (tvOS), and Web
 * without requiring browser EventSource or extra native modules.
 */
export class PlayArenaRealtimeClient {
  private xhr: XMLHttpRequest | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = true;
  private connected = false;
  private attempt = 0;
  private lastIndex = 0;
  private buffer = '';

  get isConnected(): boolean {
    return this.connected;
  }

  connect(baseUrl: string, deviceToken: string, callbacks: RealtimeCallbacks): void {
    this.destroy();
    this.destroyed = false;
    this.attempt = 0;
    this.openStream(baseUrl, deviceToken, callbacks);
  }

  private openStream(baseUrl: string, deviceToken: string, callbacks: RealtimeCallbacks): void {
    if (this.destroyed) return;

    const url = joinApiUrl(baseUrl, API_ENDPOINTS.stream);
    const xhr = new XMLHttpRequest();
    this.xhr = xhr;
    this.lastIndex = 0;
    this.buffer = '';

    xhr.open('GET', url, true);
    xhr.setRequestHeader('Accept', 'text/event-stream');
    xhr.setRequestHeader('Cache-Control', 'no-cache');
    xhr.setRequestHeader('Authorization', `Bearer ${deviceToken}`);

    xhr.onreadystatechange = () => {
      if (this.destroyed || this.xhr !== xhr) return;

      if (xhr.readyState === XMLHttpRequest.HEADERS_RECEIVED) {
        if (xhr.status >= 200 && xhr.status < 300) {
          this.connected = true;
          this.attempt = 0;
          callbacks.onConnect();
        } else if (xhr.status === 401 || xhr.status === 403) {
          this.connected = false;
          callbacks.onConnectError(`Stream unauthorized (HTTP ${xhr.status})`);
          xhr.abort();
          callbacks.onRevoked();
        }
      }

      if (
        xhr.readyState === XMLHttpRequest.LOADING ||
        xhr.readyState === XMLHttpRequest.DONE
      ) {
        const text = xhr.responseText ?? '';
        if (text.length > this.lastIndex) {
          const chunk = text.slice(this.lastIndex);
          this.lastIndex = text.length;
          this.consumeChunk(chunk, callbacks);
        }
      }

      if (xhr.readyState === XMLHttpRequest.DONE && !this.destroyed) {
        const wasConnected = this.connected;
        this.connected = false;
        this.xhr = null;
        if (xhr.status === 401 || xhr.status === 403) {
          return;
        }
        if (wasConnected) {
          callbacks.onDisconnect(`Stream closed (HTTP ${xhr.status || 'network'})`);
        } else {
          callbacks.onConnectError(`Unable to connect to stream (HTTP ${xhr.status || 'network'})`);
        }
        this.scheduleReconnect(baseUrl, deviceToken, callbacks);
      }
    };

    xhr.onerror = () => {
      if (this.destroyed || this.xhr !== xhr) return;
      this.connected = false;
      callbacks.onConnectError('SSE network error');
    };

    try {
      xhr.send();
    } catch (err) {
      this.connected = false;
      const msg = err instanceof Error ? err.message : 'Failed to start SSE stream';
      callbacks.onConnectError(msg);
      this.scheduleReconnect(baseUrl, deviceToken, callbacks);
    }
  }

  private consumeChunk(chunk: string, callbacks: RealtimeCallbacks): void {
    this.buffer += chunk.replace(/\r\n/g, '\n');

    let boundaryIndex = this.buffer.indexOf('\n\n');
    while (boundaryIndex !== -1) {
      const rawBlock = this.buffer.slice(0, boundaryIndex);
      this.buffer = this.buffer.slice(boundaryIndex + 2);
      this.dispatchBlock(rawBlock, callbacks);
      boundaryIndex = this.buffer.indexOf('\n\n');
    }
  }

  private dispatchBlock(rawBlock: string, callbacks: RealtimeCallbacks): void {
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of rawBlock.split('\n')) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return;

    const rawData = dataLines.join('\n');
    let parsed: unknown = rawData;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      // Keep raw string if non-JSON
    }

    switch (eventName) {
      case SSE_EVENTS.snapshot:
        callbacks.onSnapshot(parsed);
        break;
      case SSE_EVENTS.config:
        callbacks.onConfig(parsed);
        break;
      case SSE_EVENTS.command:
        callbacks.onCommand(parsed);
        break;
      case SSE_EVENTS.deviceRevoked:
        callbacks.onRevoked(
          parsed && typeof parsed === 'object'
            ? (parsed as { reason?: string; revokedAt?: string })
            : undefined
        );
        this.destroy();
        break;
      case SSE_EVENTS.sessionStarted:
      case SSE_EVENTS.sessionPaused:
      case SSE_EVENTS.sessionResumed:
      case SSE_EVENTS.sessionExtended:
      case SSE_EVENTS.sessionEnded:
        callbacks.onSessionEvent(eventName, parsed);
        break;
      default:
        break;
    }
  }

  private scheduleReconnect(
    baseUrl: string,
    deviceToken: string,
    callbacks: RealtimeCallbacks
  ): void {
    if (this.destroyed || this.reconnectTimer) return;
    this.attempt += 1;
    const delayMs = Math.min(15_000, 1_000 * Math.pow(1.6, Math.min(this.attempt - 1, 6)));
    callbacks.onReconnectAttempt(this.attempt);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openStream(baseUrl, deviceToken, callbacks);
    }, delayMs);
  }

  destroy(): void {
    this.destroyed = true;
    this.connected = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.xhr) {
      try {
        this.xhr.onreadystatechange = null;
        this.xhr.onerror = null;
        this.xhr.abort();
      } catch {
        // Ignore abort errors
      }
      this.xhr = null;
    }
    this.buffer = '';
    this.lastIndex = 0;
  }
}
