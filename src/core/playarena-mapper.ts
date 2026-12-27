import { DEFAULT_ENDING_SOON_THRESHOLD_SECONDS } from '../constants/config';
import type {
  ActiveBookingInfo,
  AgentPlatform,
  AgentSnapshot,
  DeviceAppliedPayload,
  DeviceHeartbeatPayload,
  DeviceIdentity,
  DeviceOperationFailedPayload,
  NextBookingInfo,
  PairingRequest,
  PairingStatusResponse,
  SessionQrInfo,
  TvDisplayConfig,
  TvLockBehavior,
  TvLockStateInfo,
  TvOverlayPosition,
} from '../types';

export type PlayArenaPlatform = 'ANDROID_TV' | 'GOOGLE_TV' | 'ANDROID_BOX' | 'WEB_KIOSK' | 'OTHER';

export interface PlayArenaPairRequestResponse {
  pairingId: string;
  code: string;
  expiresAt: string;
  serverTime?: string;
}

export interface PlayArenaPairStatusResponse {
  paired?: boolean;
  expired?: boolean;
  expiresAt?: string;
  stationDeviceId?: string;
  deviceId?: string;
  name?: string;
  deviceToken?: string;
  resourceId?: string | null;
  resourceName?: string | null;
  consoleType?: string | null;
  bookingUrl?: string | null;
  serverTime?: string;
}

export interface PlayArenaPendingCommand {
  commandId: string;
  type: string;
  schemaVersion?: number;
  deviceId?: string;
  resourceId?: string;
  bookingId?: string | null;
  issuedAt?: string;
  expiresAt?: string;
  sequence?: number;
  payload?: Record<string, unknown>;
}

export interface PlayArenaPingResponse {
  pong: boolean;
  serverTime: string;
  deviceId: string;
  status: string;
  resourceId: string | null;
}

export interface PlayArenaQrResponse {
  mode: 'SESSION_CHECK_IN' | 'BOOK_STATION';
  url: string | null;
  bookingId: string | null;
  bookingNo: string | null;
  checkInStatus: string | null;
  resourceId: string | null;
  resourceName: string | null;
  consoleType: string | null;
  serverTime: string;
}

export interface PlayArenaDeviceSnapshot {
  serverTime: string;
  device: {
    id: string;
    deviceId: string;
    name: string;
    platform: string;
    status: string;
    capabilities?: Record<string, unknown>;
    displayConfig?: {
      overlayEnabled?: boolean;
      overlayPosition?: string;
      warningThresholdSeconds?: number;
      lockBehavior?: string;
      showBookingQr?: boolean;
      theme?: string;
      manualLockState?: 'LOCKED' | 'UNLOCKED' | null;
      manualLockReason?: string | null;
      manualLockAt?: string | null;
    };
  };
  assignment: null | {
    id: string;
    resourceId: string;
    consoleType?: string | null;
    hdmiInput?: string | null;
    resource: {
      id: string;
      name: string;
      code: string;
      status: string;
      activity?: { id: string; name: string; type: string; slug: string };
      games?: { id: string; name: string; slug: string }[];
    };
  };
  lockState?: TvLockStateInfo | null;
  activeBooking?: ActiveBookingInfo | null;
  session: {
    state: 'IDLE' | 'LOCKED' | 'UNLOCKED' | 'ACTIVE' | 'EXPIRING' | 'PAUSED' | 'COMPLETED' | 'ENDED';
    bookingId: string | null;
    bookingNo: string | null;
    gameName: string | null;
    startedAt: string | null;
    endsAt: string | null;
    remainingSeconds: number;
  };
  qr?: SessionQrInfo | null;
  nextBooking?: NextBookingInfo | null;
  pendingCommands?: PlayArenaPendingCommand[];
}

export function mapAgentPlatformToPlayArena(platform: AgentPlatform): PlayArenaPlatform {
  switch (platform) {
    case 'android-tv':
      return 'ANDROID_TV';
    case 'web':
      return 'WEB_KIOSK';
    case 'apple-tv':
    case 'mobile-preview':
    default:
      return 'OTHER';
  }
}

export function normalizePairingRequest(raw: PlayArenaPairRequestResponse): PairingRequest {
  return {
    pairingId: raw.pairingId,
    code: raw.code,
    expiresAt: raw.expiresAt,
    serverTime: raw.serverTime ?? new Date().toISOString(),
    pairingUrl: null,
  };
}

export function normalizePairingStatus(raw: PlayArenaPairStatusResponse): PairingStatusResponse {
  if (raw.paired && raw.deviceToken && raw.deviceId) {
    return {
      status: 'COMPLETED',
      deviceId: raw.deviceId,
      deviceToken: raw.deviceToken,
      resourceId: raw.resourceId ?? undefined,
      resourceName: raw.resourceName ?? undefined,
      consoleType: raw.consoleType ?? null,
      bookingUrl: raw.bookingUrl ?? null,
    };
  }
  if (raw.expired) {
    return { status: 'EXPIRED' };
  }
  return { status: 'PENDING' };
}

const VALID_OVERLAY_POSITIONS: ReadonlySet<string> = new Set([
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]);

const VALID_LOCK_BEHAVIORS: ReadonlySet<string> = new Set([
  'FULLSCREEN_LOCK',
  'SWITCH_HDMI',
  'OVERLAY_WARNING',
  'POWER_OFF',
]);

function normalizeDisplayConfig(
  rawConfig: PlayArenaDeviceSnapshot['device']['displayConfig'],
  fallbackWarningThreshold: number
): TvDisplayConfig {
  const rawPosition = rawConfig?.overlayPosition;
  const overlayPosition: TvOverlayPosition =
    typeof rawPosition === 'string' && VALID_OVERLAY_POSITIONS.has(rawPosition)
      ? (rawPosition as TvOverlayPosition)
      : 'top-right';

  const rawLock = rawConfig?.lockBehavior;
  const lockBehavior: TvLockBehavior =
    typeof rawLock === 'string' && VALID_LOCK_BEHAVIORS.has(rawLock)
      ? (rawLock as TvLockBehavior)
      : 'FULLSCREEN_LOCK';

  return {
    overlayEnabled: typeof rawConfig?.overlayEnabled === 'boolean' ? rawConfig.overlayEnabled : true,
    overlayPosition,
    warningThresholdSeconds: fallbackWarningThreshold,
    lockBehavior,
    showBookingQr: rawConfig?.showBookingQr !== false,
    theme: rawConfig?.theme === 'dark' ? 'dark' : 'arena',
    manualLockState: rawConfig?.manualLockState ?? null,
    manualLockReason: rawConfig?.manualLockReason ?? null,
    manualLockAt: rawConfig?.manualLockAt ?? null,
  };
}

/**
 * Normalizes PlayArena's GET /api/tv/device/state snapshot into the internal AgentSnapshot model.
 * Also supports extracting pendingCommands so callers can acknowledge them.
 */
export function normalizePlayArenaSnapshot(
  raw: PlayArenaDeviceSnapshot,
  revision: number,
  serverBaseUrl?: string
): { snapshot: AgentSnapshot; pendingCommands: PlayArenaPendingCommand[] } {
  const warningThreshold = raw.device.displayConfig?.warningThresholdSeconds;
  const threshold =
    typeof warningThreshold === 'number' && warningThreshold > 0
      ? Math.round(warningThreshold)
      : DEFAULT_ENDING_SOON_THRESHOLD_SECONDS;
  const displayConfig = normalizeDisplayConfig(raw.device.displayConfig, threshold);

  const resourceId = raw.assignment?.resource.id ?? 'unassigned';
  const resourceName = raw.assignment?.resource.name ?? 'Unassigned Station';
  const consoleType =
    raw.assignment?.consoleType ??
    raw.assignment?.resource.activity?.name ??
    (raw.assignment ? raw.assignment.resource.code : 'Assign in PlayArena Admin');

  const showQr = raw.device.displayConfig?.showBookingQr !== false;
  const qr: SessionQrInfo | null = !showQr
    ? null
    : raw.qr
      ? {
          mode: raw.qr.mode,
          url: raw.qr.url ?? null,
          bookingId: raw.qr.bookingId ?? null,
          bookingNo: raw.qr.bookingNo ?? null,
          checkInStatus: raw.qr.checkInStatus ?? null,
        }
      : raw.assignment && serverBaseUrl
        ? {
            mode: 'BOOK_STATION',
            url: `${serverBaseUrl.replace(/\/+$/, '')}/explore/${encodeURIComponent(raw.assignment.resourceId)}`,
            bookingId: null,
            bookingNo: null,
            checkInStatus: null,
          }
        : null;
  const bookingUrl = qr?.url ?? null;

  const lockState: TvLockStateInfo | null = raw.lockState ? { ...raw.lockState } : null;
  const activeBooking: ActiveBookingInfo | null = raw.activeBooking
    ? { ...raw.activeBooking }
    : null;

  const s = raw.session;
  const isAdminLocked = lockState?.mode === 'ADMIN_LOCKED' || s?.state === 'LOCKED';
  const isIdle =
    isAdminLocked ||
    !s ||
    s.state === 'IDLE' ||
    s.state === 'UNLOCKED' ||
    (!s.bookingId && !s.endsAt && s.remainingSeconds <= 0);

  let session: AgentSnapshot['session'] = null;
  let displayMode: AgentSnapshot['displayMode'] = 'IDLE_LOCKED';

  if (!isIdle) {
    const id = s.bookingId ?? s.bookingNo ?? `session-${revision}`;
    const label = s.gameName ?? (s.bookingNo ? `Booking ${s.bookingNo}` : 'Active Session');

    if (s.state === 'PAUSED') {
      session = {
        id,
        status: 'PAUSED',
        startedAt: s.startedAt,
        endsAt: null,
        remainingSeconds: Math.max(0, s.remainingSeconds),
        label,
      };
      displayMode = 'PAUSED';
    } else if (s.state === 'COMPLETED' || s.state === 'ENDED') {
      session = {
        id,
        status: 'COMPLETED',
        startedAt: s.startedAt,
        endsAt: s.endsAt,
        remainingSeconds: 0,
        label,
      };
      displayMode = 'COMPLETED_LOCKED';
    } else {
      session = {
        id,
        status: 'ACTIVE',
        startedAt: s.startedAt,
        endsAt: s.endsAt,
        remainingSeconds: s.endsAt ? null : Math.max(0, s.remainingSeconds),
        label,
      };
      displayMode = s.state === 'EXPIRING' ? 'ENDING_SOON' : 'ACTIVE';
    }
  }

  return {
    snapshot: {
      deviceId: raw.device.deviceId,
      resourceId,
      resourceName,
      consoleType,
      bookingUrl,
      qr,
      nextBooking: raw.nextBooking ? { ...raw.nextBooking } : null,
      lockState,
      activeBooking,
      displayConfig,
      revision,
      serverTime: raw.serverTime,
      session,
      displayMode,
      endingSoonThresholdSeconds: threshold,
    },
    pendingCommands: Array.isArray(raw.pendingCommands) ? raw.pendingCommands : [],
  };
}

export function isPlayArenaSnapshot(value: unknown): value is PlayArenaDeviceSnapshot {
  if (!value || typeof value !== 'object') return false;
  return 'device' in value && 'serverTime' in value && 'session' in value;
}

export interface PlayArenaCapabilities {
  fullScreenDisplay: boolean;
  gameplayOverlay: boolean;
  hdmiSwitching: boolean;
  powerControl: boolean;
  lockDisplay: boolean;
  hdmiLockSupported: boolean;
  remoteInputRestriction: boolean;
  mode: string;
  adapterName: string;
  notes: string;
  [key: string]: unknown;
}

export interface PlayArenaPairByCodeResponse {
  stationDeviceId: string;
  deviceId: string;
  deviceToken: string;
  snapshot?: PlayArenaDeviceSnapshot | null;
}

export function toPlayArenaCapabilities(
  caps: {
    fullscreenDisplay: boolean;
    overlay: boolean;
    inputSwitching: boolean;
    lockDisplay: boolean;
    hdmiLockSupported: boolean;
    remoteInputRestriction: boolean;
    mode: string;
    adapterName: string;
    notes: string;
  },
  extra?: Record<string, unknown>
): PlayArenaCapabilities {
  return {
    fullScreenDisplay: caps.fullscreenDisplay,
    gameplayOverlay: caps.overlay,
    hdmiSwitching: caps.inputSwitching,
    powerControl: false,
    lockDisplay: caps.lockDisplay,
    hdmiLockSupported: caps.hdmiLockSupported,
    remoteInputRestriction: caps.remoteInputRestriction,
    mode: caps.mode,
    adapterName: caps.adapterName,
    notes: caps.notes,
    ...(extra ?? {}),
  };
}

export function toPlayArenaHeartbeatBody(
  payload: DeviceHeartbeatPayload,
  identity: Pick<DeviceIdentity, 'appVersion' | 'osVersion'>,
  options?: { activeSessionId?: string | null; uptimeSeconds?: number }
): Record<string, unknown> {
  return {
    status: payload.operationalStatus === 'DEGRADED' ? 'DEGRADED' : 'ONLINE',
    appVersion: identity.appVersion,
    osVersion: identity.osVersion,
    uptimeSeconds:
      typeof options?.uptimeSeconds === 'number' && options.uptimeSeconds >= 0
        ? Math.floor(options.uptimeSeconds)
        : undefined,
    capabilities: toPlayArenaCapabilities(payload.capabilities),
    activeSessionId: options?.activeSessionId ?? null,
    displayState: payload.displayMode,
    extra: {
      resourceId: payload.resourceId,
      lastAppliedRevision: payload.lastAppliedRevision,
      hdmiLockConfirmed: payload.hdmiLockConfirmed,
      localRemainingSeconds: payload.localRemainingSeconds,
      timestamp: payload.timestamp,
    },
  };
}

export function toPlayArenaEventBody(
  eventType: 'DISPLAY_APPLIED' | 'DISPLAY_OPERATION_FAILED' | 'DEVICE_UNPAIRED',
  payload: DeviceAppliedPayload | DeviceOperationFailedPayload | Record<string, unknown>
): { eventType: string; payload: Record<string, unknown> } {
  return {
    eventType,
    payload: { ...(payload as unknown as Record<string, unknown>) },
  };
}
