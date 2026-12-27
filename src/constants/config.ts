export const APP_VERSION = '1.0.0';

export const DEFAULT_ENDING_SOON_THRESHOLD_SECONDS = 300; // 5 minutes
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 15_000;
export const DEFAULT_SNAPSHOT_REFRESH_INTERVAL_MS = 60_000;
export const DEFAULT_PAIRING_POLL_INTERVAL_MS = 3_000;
export const MAX_PENDING_REPORTS = 50;
export const MAX_LOG_ENTRIES = 80;
export const REQUEST_TIMEOUT_MS = 10_000;

/**
 * PlayArena Next.js TV Agent API paths (matched to E:/Projects/PlayArena/app/api/tv/*).
 */
export const API_ENDPOINTS = {
  createPairing: '/api/tv/pair/request',
  pairingStatus: (pairingId: string) =>
    `/api/tv/pair/status?pairingId=${encodeURIComponent(pairingId)}`,
  pairByCode: '/api/tv/pair',
  state: '/api/tv/device/state',
  ping: '/api/tv/device/ping',
  qr: '/api/tv/device/qr',
  me: '/api/tv/device/me',
  config: '/api/tv/device/config',
  stream: '/api/tv/device/stream',
  heartbeat: '/api/tv/device/heartbeat',
  events: '/api/tv/device/events',
  commandAck: (commandId: string) =>
    `/api/tv/device/commands/${encodeURIComponent(commandId)}/ack`,
} as const;

/**
 * Server-Sent Events emitted by PlayArena GET /api/tv/device/stream.
 */
export const SSE_EVENTS = {
  snapshot: 'state:snapshot',
  config: 'device:config',
  command: 'device:command',
  sessionStarted: 'session:started',
  sessionPaused: 'session:paused',
  sessionResumed: 'session:resumed',
  sessionExtended: 'session:extended',
  sessionEnded: 'session:ended',
  deviceRevoked: 'device:revoked',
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
