import type { DeviceCapabilities, OperationalStatus } from './agent';

export type SessionStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED' | 'ENDED';

/**
 * Display modes rendered by the TV Agent.
 * Note: ENDING_SOON is a derived visual condition, not necessarily a persisted session status.
 * UNAVAILABLE_LOCKED is used on startup/reconnect when no valid snapshot exists.
 */
export type DisplayMode =
  | 'IDLE_LOCKED'
  | 'ACTIVE'
  | 'ENDING_SOON'
  | 'PAUSED'
  | 'COMPLETED_LOCKED'
  | 'UNAVAILABLE_LOCKED';

export interface GamingSession {
  id: string;
  status: SessionStatus;
  startedAt?: string | null;
  endsAt?: string | null;
  remainingSeconds: number | null;
  totalDurationSeconds?: number | null;
  label?: string | null;
}

export interface SessionQrInfo {
  mode: 'SESSION_CHECK_IN' | 'BOOK_STATION';
  url: string | null;
  bookingId: string | null;
  bookingNo: string | null;
  checkInStatus: 'PENDING' | 'APPROVED' | 'DENIED' | string | null;
}

export interface NextBookingInfo {
  bookingId: string;
  bookingNo: string;
  gameName: string | null;
  startAt: string;
  endAt: string;
}

export interface TvLockStateInfo {
  isLocked: boolean;
  mode: 'AUTO' | 'ADMIN_LOCKED' | 'ADMIN_UNLOCKED';
  reason: string | null;
  updatedAt: string | null;
}

export interface ActiveBookingInfo {
  bookingId: string;
  bookingNo: string;
  gameName: string | null;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  checkInStatus: 'PENDING' | 'APPROVED' | 'DENIED';
  tvApprovedAt: string | null;
}

export type TvOverlayPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export type TvLockBehavior =
  | 'FULLSCREEN_LOCK'
  | 'SWITCH_HDMI'
  | 'OVERLAY_WARNING'
  | 'POWER_OFF';

export interface TvDisplayConfig {
  overlayEnabled: boolean;
  overlayPosition: TvOverlayPosition;
  warningThresholdSeconds: number;
  lockBehavior: TvLockBehavior;
  showBookingQr: boolean;
  theme: 'dark' | 'arena';
  manualLockState?: 'LOCKED' | 'UNLOCKED' | null;
  manualLockReason?: string | null;
  manualLockAt?: string | null;
}

export interface AgentSnapshot {
  deviceId: string;
  resourceId: string;
  resourceName: string;
  consoleType?: string | null;
  bookingUrl?: string | null;
  qr?: SessionQrInfo | null;
  nextBooking?: NextBookingInfo | null;
  lockState?: TvLockStateInfo | null;
  activeBooking?: ActiveBookingInfo | null;
  displayConfig?: TvDisplayConfig | null;
  revision: number;
  serverTime: string;
  session: GamingSession | null;
  displayMode: Exclude<DisplayMode, 'UNAVAILABLE_LOCKED'>;
  endingSoonThresholdSeconds?: number | null;
}

export interface ClockAnchor {
  serverTimeMs: number;
  monotonicAnchorMs: number;
}

export interface SessionEngineState {
  hasValidSnapshot: boolean;
  deviceId: string | null;
  resourceId: string | null;
  resourceName: string | null;
  consoleType: string | null;
  bookingUrl: string | null;
  qr: SessionQrInfo | null;
  nextBooking: NextBookingInfo | null;
  lockState: TvLockStateInfo | null;
  activeBooking: ActiveBookingInfo | null;
  displayConfig: TvDisplayConfig | null;
  revision: number | null;
  session: GamingSession | null;
  totalDurationSeconds: number | null;
  endingSoonThresholdSeconds: number;
  clockAnchor: ClockAnchor | null;
  lastSnapshotReceivedAt: string | null;
  lastAppliedRevision: number | null;
  lastLocalExpiryRevision: number | null;
}

export type SnapshotApplyReason =
  | 'APPLIED'
  | 'RESOURCE_REASSIGNED'
  | 'STALE_REVISION'
  | 'DUPLICATE_REVISION'
  | 'INVALID_SNAPSHOT';

export interface SnapshotApplyResult {
  applied: boolean;
  reason: SnapshotApplyReason;
  state: SessionEngineState;
}

export interface DisplayActionOutcome {
  command: DisplayCommand;
  supported: boolean;
  success: boolean;
  appliedMode: DisplayMode;
  hdmiLockConfirmed: boolean;
  adapterName: string;
  message: string;
  errorCode?: string | null;
  timestamp: string;
}

export type DisplayCommand =
  | 'SHOW_IDLE_LOCK'
  | 'SHOW_ACTIVE_TIMER'
  | 'SHOW_ENDING_SOON'
  | 'SHOW_PAUSED'
  | 'SHOW_COMPLETED_LOCK'
  | 'SHOW_UNAVAILABLE_LOCK'
  | 'REQUEST_OVERLAY'
  | 'SWITCH_INPUT_LOCK';

/**
 * Server -> Agent Socket.IO notification payloads (illustrative contract per ARCHITECTURE.md).
 * Notifications are treated strictly as refresh signals; authoritative state comes from snapshot API.
 */
export interface ServerNotificationPayload {
  eventId: string;
  resourceId?: string;
  sessionId?: string | null;
  revision?: number;
  reason?: string;
  timestamp?: string;
}

export interface DeviceHeartbeatPayload {
  deviceId: string;
  resourceId: string | null;
  operationalStatus: OperationalStatus;
  displayMode: DisplayMode;
  lastAppliedRevision: number | null;
  capabilities: DeviceCapabilities;
  hdmiLockConfirmed: boolean;
  localRemainingSeconds: number | null;
  timestamp: string;
}

export interface DeviceAppliedPayload {
  eventId: string;
  deviceId: string;
  resourceId: string | null;
  sessionId: string | null;
  revision: number | null;
  command: DisplayCommand;
  appliedDisplayMode: DisplayMode;
  supported: boolean;
  hdmiLockConfirmed: boolean;
  adapterName: string;
  message: string;
  timestamp: string;
}

export interface DeviceOperationFailedPayload {
  eventId: string;
  deviceId: string;
  resourceId: string | null;
  sessionId: string | null;
  revision: number | null;
  command: DisplayCommand;
  errorCode: string;
  message: string;
  supported: boolean;
  hdmiLockConfirmed: boolean;
  adapterName: string;
  timestamp: string;
}
