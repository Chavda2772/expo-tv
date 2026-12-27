import { API_ENDPOINTS, REQUEST_TIMEOUT_MS } from '../constants';
import {
  isPlayArenaSnapshot,
  mapAgentPlatformToPlayArena,
  normalizePairingRequest,
  normalizePairingStatus,
  normalizePlayArenaSnapshot,
  toPlayArenaCapabilities,
  toPlayArenaEventBody,
  toPlayArenaHeartbeatBody,
  type PlayArenaPairByCodeResponse,
  type PlayArenaPairRequestResponse,
  type PlayArenaPairStatusResponse,
  type PlayArenaPendingCommand,
  type PlayArenaPingResponse,
  type PlayArenaQrResponse,
} from '../core/playarena-mapper';
import { joinApiUrl } from '../core/url-validation';
import type {
  AgentPlatform,
  AgentSnapshot,
  DeviceAppliedPayload,
  DeviceCapabilities,
  DeviceHeartbeatPayload,
  DeviceIdentity,
  DeviceOperationFailedPayload,
  PairingRequest,
  PairingStatusResponse,
} from '../types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface Envelope<T> {
  success?: boolean;
  data?: T;
  error?: { message?: string; code?: string };
}

function unwrapResponse<T>(json: unknown): T {
  if (json && typeof json === 'object' && 'success' in json) {
    const env = json as Envelope<T>;
    if (env.success === false) {
      throw new ApiError(
        env.error?.message ?? 'PlayArena server returned an error.',
        400,
        env.error?.code ?? 'SERVER_ERROR'
      );
    }
    if ('data' in env) {
      return env.data as T;
    }
  }
  return json as T;
}

async function requestJson<T>(
  baseUrl: string,
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    token?: string;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? REQUEST_TIMEOUT_MS
  );

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }

    const response = await fetch(joinApiUrl(baseUrl, path), {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        if (!response.ok) {
          throw new ApiError(
            `HTTP ${response.status}: ${text.slice(0, 140)}`,
            response.status,
            'HTTP_ERROR'
          );
        }
        throw new ApiError('Server returned invalid JSON.', response.status, 'INVALID_JSON');
      }
    }

    if (!response.ok) {
      const envError =
        parsed && typeof parsed === 'object' && 'error' in parsed
          ? (parsed as Envelope<unknown>).error
          : undefined;
      throw new ApiError(
        envError?.message ?? `Server responded with HTTP ${response.status}`,
        response.status,
        envError?.code ?? `HTTP_${response.status}`
      );
    }

    return unwrapResponse<T>(parsed);
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Request timed out contacting PlayArena server.', 0, 'TIMEOUT');
    }
    const message = err instanceof Error ? err.message : 'Network error';
    throw new ApiError(message, 0, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface CreatePairingInput {
  deviceFingerprint: string;
  deviceName: string;
  platform: AgentPlatform;
  modelName: string;
  osVersion: string;
  appVersion: string;
  capabilities: DeviceCapabilities;
}

export interface SnapshotFetchResult {
  snapshot: AgentSnapshot;
  pendingCommands: PlayArenaPendingCommand[];
}

export class PlayArenaApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async createPairing(input: CreatePairingInput): Promise<PairingRequest> {
    const raw = await requestJson<PlayArenaPairRequestResponse>(
      this.baseUrl,
      API_ENDPOINTS.createPairing,
      {
        method: 'POST',
        body: {
          deviceId: input.deviceFingerprint,
          name: input.deviceName,
          platform: mapAgentPlatformToPlayArena(input.platform),
          appVersion: input.appVersion,
          capabilities: toPlayArenaCapabilities(input.capabilities, {
            modelName: input.modelName,
            osVersion: input.osVersion,
          }),
        },
      }
    );
    return normalizePairingRequest(raw);
  }

  /**
   * Flow B (Admin-Initiated): submit a 6-digit pairing code generated in PlayArena Admin -> TV Devices.
   */
  async pairWithAdminCode(
    input: CreatePairingInput & { code: string },
    nextRevision: number
  ): Promise<{
    deviceId: string;
    deviceToken: string;
    snapshot: AgentSnapshot | null;
    pendingCommands: PlayArenaPendingCommand[];
  }> {
    const raw = await requestJson<PlayArenaPairByCodeResponse>(
      this.baseUrl,
      API_ENDPOINTS.pairByCode,
      {
        method: 'POST',
        body: {
          code: input.code.replace(/\s+/g, '').trim(),
          deviceId: input.deviceFingerprint,
          name: input.deviceName,
          platform: mapAgentPlatformToPlayArena(input.platform),
          osVersion: input.osVersion,
          appVersion: input.appVersion,
          capabilities: toPlayArenaCapabilities(input.capabilities, {
            modelName: input.modelName,
            osVersion: input.osVersion,
          }),
        },
      }
    );

    if (raw.snapshot && isPlayArenaSnapshot(raw.snapshot)) {
      const normalized = normalizePlayArenaSnapshot(raw.snapshot, nextRevision, this.baseUrl);
      return {
        deviceId: raw.deviceId,
        deviceToken: raw.deviceToken,
        snapshot: normalized.snapshot,
        pendingCommands: normalized.pendingCommands,
      };
    }

    return {
      deviceId: raw.deviceId,
      deviceToken: raw.deviceToken,
      snapshot: null,
      pendingCommands: [],
    };
  }

  getDeviceMe(deviceToken: string): Promise<Record<string, unknown>> {
    return requestJson<Record<string, unknown>>(this.baseUrl, API_ENDPOINTS.me, {
      method: 'GET',
      token: deviceToken,
    });
  }

  getDeviceConfig(deviceToken: string): Promise<Record<string, unknown>> {
    return requestJson<Record<string, unknown>>(this.baseUrl, API_ENDPOINTS.config, {
      method: 'GET',
      token: deviceToken,
    });
  }

  async ping(deviceToken: string): Promise<PlayArenaPingResponse & { latencyMs: number }> {
    const start = Date.now();
    const res = await requestJson<PlayArenaPingResponse>(this.baseUrl, API_ENDPOINTS.ping, {
      method: 'GET',
      token: deviceToken,
    });
    return { ...res, latencyMs: Math.max(0, Date.now() - start) };
  }

  fetchQr(deviceToken: string): Promise<PlayArenaQrResponse> {
    return requestJson<PlayArenaQrResponse>(this.baseUrl, API_ENDPOINTS.qr, {
      method: 'GET',
      token: deviceToken,
    });
  }

  async getPairingStatus(pairingId: string): Promise<PairingStatusResponse> {
    const raw = await requestJson<PlayArenaPairStatusResponse>(
      this.baseUrl,
      API_ENDPOINTS.pairingStatus(pairingId),
      { method: 'GET' }
    );
    return normalizePairingStatus(raw);
  }

  async fetchSnapshot(deviceToken: string, nextRevision: number): Promise<SnapshotFetchResult> {
    const raw = await requestJson<unknown>(this.baseUrl, API_ENDPOINTS.state, {
      method: 'GET',
      token: deviceToken,
    });
    if (isPlayArenaSnapshot(raw)) {
      return normalizePlayArenaSnapshot(raw, nextRevision, this.baseUrl);
    }
    return {
      snapshot: raw as AgentSnapshot,
      pendingCommands: [],
    };
  }

  postHeartbeat(
    deviceToken: string,
    payload: DeviceHeartbeatPayload,
    identity: Pick<DeviceIdentity, 'appVersion' | 'osVersion'>,
    options?: { activeSessionId?: string | null; uptimeSeconds?: number }
  ): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.heartbeat, {
      method: 'POST',
      token: deviceToken,
      body: toPlayArenaHeartbeatBody(payload, identity, options),
    });
  }

  postApplied(deviceToken: string, payload: DeviceAppliedPayload): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.events, {
      method: 'POST',
      token: deviceToken,
      body: toPlayArenaEventBody('DISPLAY_APPLIED', payload),
    });
  }

  postOperationFailed(
    deviceToken: string,
    payload: DeviceOperationFailedPayload
  ): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.events, {
      method: 'POST',
      token: deviceToken,
      body: toPlayArenaEventBody('DISPLAY_OPERATION_FAILED', payload),
    });
  }

  acknowledgeCommand(
    deviceToken: string,
    commandId: string,
    body: {
      status: 'ACKNOWLEDGED' | 'SUCCEEDED' | 'FAILED' | 'UNSUPPORTED';
      result?: Record<string, unknown>;
      errorMessage?: string;
    }
  ): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.commandAck(commandId), {
      method: 'POST',
      token: deviceToken,
      body,
    });
  }

  reportUnpaired(deviceToken: string): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.events, {
      method: 'POST',
      token: deviceToken,
      body: toPlayArenaEventBody('DEVICE_UNPAIRED', {
        timestamp: new Date().toISOString(),
      }),
    });
  }
}
