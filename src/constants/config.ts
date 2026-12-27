export const APP_VERSION = '1.0.0';

export const DEFAULT_ENDING_SOON_THRESHOLD_SECONDS = 300; // 5 minutes
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 15_000;
export const DEFAULT_SNAPSHOT_REFRESH_INTERVAL_MS = 60_000;
export const DEFAULT_PAIRING_POLL_INTERVAL_MS = 3_000;
export const MAX_PENDING_REPORTS = 50;
export const MAX_LOG_ENTRIES = 80;
export const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Default PlayArena TV Agent API paths.
 * ARCHITECTURE.md notes exact paths/events are illustrative and should be matched to your PlayArena Next.js backend.
 */
export const API_ENDPOINTS = {
  createPairing: '/api/tv/pairings',
  pairingStatus: (pairingId: string) => `/api/tv/pairings/${encodeURIComponent(pairingId)}`,
  snapshot: (deviceId: string) => `/api/tv/devices/${encodeURIComponent(deviceId)}/snapshot`,
  heartbeat: (deviceId: string) => `/api/tv/devices/${encodeURIComponent(deviceId)}/heartbeat`,
  applied: (deviceId: string) => `/api/tv/devices/${encodeURIComponent(deviceId)}/applied`,
  operationFailed: (deviceId: string) =>
    `/api/tv/devices/${encodeURIComponent(deviceId)}/operation-failed`,
  unpair: (deviceId: string) => `/api/tv/devices/${encodeURIComponent(deviceId)}/unpair`,
} as const;

export const SOCKET_EVENTS = {
  // Server -> Agent
  sessionUpdated: 'session:updated',
  assignmentChanged: 'resource:assignment-changed',
  deviceSync: 'device:sync',
  // Agent -> Server
  heartbeat: 'device:heartbeat',
  applied: 'device:applied',
  operationFailed: 'device:operation-failed',
} as const;

export const STORAGE_KEYS = {
  config: 'playarena.tv.config.v1',
  identity: 'playarena.tv.identity.v1',
  deviceTokenSecure: 'playarena.tv.deviceToken.v1',
  assignment: 'playarena.tv.assignment.v1',
  lastSnapshot: 'playarena.tv.lastSnapshot.v1',
  pendingReports: 'playarena.tv.pendingReports.v1',
  deviceFingerprint: 'playarena.tv.fingerprint.v1',
} as const;

export const ENV_DEFAULTS = {
  serverUrl: (process.env.EXPO_PUBLIC_PLAYARENA_SERVER_URL ?? '').trim(),
  realtimeUrl: (process.env.EXPO_PUBLIC_PLAYARENA_REALTIME_URL ?? '').trim(),
  demoModeEnabled: (process.env.EXPO_PUBLIC_ENABLE_DEMO_MODE ?? 'true').toLowerCase() !== 'false',
} as const;
