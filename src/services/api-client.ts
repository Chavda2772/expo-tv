import { API_ENDPOINTS, REQUEST_TIMEOUT_MS } from '../constants';
import { joinApiUrl } from '../core/url-validation';
import type {
  AgentPlatform,
  AgentSnapshot,
  DeviceAppliedPayload,
  DeviceCapabilities,
  DeviceHeartbeatPayload,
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

export class PlayArenaApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  createPairing(input: CreatePairingInput): Promise<PairingRequest> {
    return requestJson<PairingRequest>(this.baseUrl, API_ENDPOINTS.createPairing, {
      method: 'POST',
      body: input,
    });
  }

  getPairingStatus(pairingId: string): Promise<PairingStatusResponse> {
    return requestJson<PairingStatusResponse>(
      this.baseUrl,
      API_ENDPOINTS.pairingStatus(pairingId),
      { method: 'GET' }
    );
  }

  fetchSnapshot(deviceId: string, deviceToken: string): Promise<AgentSnapshot> {
    return requestJson<AgentSnapshot>(this.baseUrl, API_ENDPOINTS.snapshot(deviceId), {
      method: 'GET',
      token: deviceToken,
    });
  }

  postHeartbeat(
    deviceId: string,
    deviceToken: string,
    payload: DeviceHeartbeatPayload
  ): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.heartbeat(deviceId), {
      method: 'POST',
      token: deviceToken,
      body: payload,
    });
  }

  postApplied(
    deviceId: string,
    deviceToken: string,
    payload: DeviceAppliedPayload
  ): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.applied(deviceId), {
      method: 'POST',
      token: deviceToken,
      body: payload,
    });
  }

  postOperationFailed(
    deviceId: string,
    deviceToken: string,
    payload: DeviceOperationFailedPayload
  ): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.operationFailed(deviceId), {
      method: 'POST',
      token: deviceToken,
      body: payload,
    });
  }

  unpairDevice(deviceId: string, deviceToken: string): Promise<void> {
    return requestJson<void>(this.baseUrl, API_ENDPOINTS.unpair(deviceId), {
      method: 'POST',
      token: deviceToken,
    });
  }
}
