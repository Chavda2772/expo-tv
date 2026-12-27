import { DEFAULT_ENDING_SOON_THRESHOLD_SECONDS } from '../constants/config';
import type {
  AgentSnapshot,
  DisplayMode,
  ServerNotificationPayload,
  SessionEngineState,
  SnapshotApplyResult,
} from '../types';

/**
 * Returns a monotonic millisecond timestamp for drift-free elapsed calculations between server syncs.
 */
export function monotonicNow(): number {
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  if (perf && typeof perf.now === 'function') {
    return perf.now();
  }
  return Date.now();
}

export function createInitialSessionState(
  endingSoonThresholdSeconds = DEFAULT_ENDING_SOON_THRESHOLD_SECONDS
): SessionEngineState {
  return {
    hasValidSnapshot: false,
    deviceId: null,
    resourceId: null,
    resourceName: null,
    consoleType: null,
    bookingUrl: null,
    qr: null,
    nextBooking: null,
    lockState: null,
    activeBooking: null,
    displayConfig: null,
    revision: null,
    session: null,
    totalDurationSeconds: null,
    endingSoonThresholdSeconds,
    clockAnchor: null,
    lastSnapshotReceivedAt: null,
    lastAppliedRevision: null,
    lastLocalExpiryRevision: null,
  };
}

/**
 * Estimates current server epoch time (ms) from the last confirmed snapshot anchor plus elapsed monotonic time.
 */
export function estimateServerNowMs(
  state: Pick<SessionEngineState, 'clockAnchor'>,
  monoNowMs: number
): number | null {
  if (!state.clockAnchor) {
    return null;
  }
  const elapsedMs = Math.max(0, monoNowMs - state.clockAnchor.monotonicAnchorMs);
  return state.clockAnchor.serverTimeMs + elapsedMs;
}

function deriveTotalDurationSeconds(snapshot: AgentSnapshot): number | null {
  const session = snapshot.session;
  if (!session) return null;

  if (
    typeof session.totalDurationSeconds === 'number' &&
    Number.isFinite(session.totalDurationSeconds) &&
    session.totalDurationSeconds > 0
  ) {
    return Math.round(session.totalDurationSeconds);
  }

  if (session.startedAt && session.endsAt) {
    const startMs = Date.parse(session.startedAt);
    const endMs = Date.parse(session.endsAt);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      return Math.round((endMs - startMs) / 1000);
    }
  }

  if (session.endsAt) {
    const serverMs = Date.parse(snapshot.serverTime);
    const endMs = Date.parse(session.endsAt);
    if (Number.isFinite(serverMs) && Number.isFinite(endMs) && endMs > serverMs) {
      return Math.round((endMs - serverMs) / 1000);
    }
  }

  if (
    typeof session.remainingSeconds === 'number' &&
    Number.isFinite(session.remainingSeconds) &&
    session.remainingSeconds > 0
  ) {
    return Math.round(session.remainingSeconds);
  }

  return null;
}

function isValidSnapshot(snapshot: AgentSnapshot): boolean {
  if (!snapshot || typeof snapshot !== 'object') return false;
  if (typeof snapshot.deviceId !== 'string' || !snapshot.deviceId.trim()) return false;
  if (typeof snapshot.resourceId !== 'string' || !snapshot.resourceId.trim()) return false;
  if (typeof snapshot.resourceName !== 'string' || !snapshot.resourceName.trim()) return false;
  if (typeof snapshot.revision !== 'number' || !Number.isFinite(snapshot.revision)) return false;
  if (typeof snapshot.serverTime !== 'string' || !Number.isFinite(Date.parse(snapshot.serverTime))) {
    return false;
  }
  return true;
}

/**
 * Applies an authoritative snapshot with strict revision guards and clean resource reassignment reset.
 * Duplicate or stale revisions for the same resource are rejected without altering state.
 */
export function applySnapshot(
  current: SessionEngineState,
  snapshot: AgentSnapshot,
  monoNowMs: number = monotonicNow(),
  receivedAtIso: string = new Date().toISOString()
): SnapshotApplyResult {
  if (!isValidSnapshot(snapshot)) {
    return { applied: false, reason: 'INVALID_SNAPSHOT', state: current };
  }

  const isResourceReassigned =
    current.resourceId !== null && current.resourceId !== snapshot.resourceId;

  if (!isResourceReassigned && current.revision !== null) {
    if (snapshot.revision < current.revision) {
      return { applied: false, reason: 'STALE_REVISION', state: current };
    }
    if (snapshot.revision === current.revision) {
      return { applied: false, reason: 'DUPLICATE_REVISION', state: current };
    }
  }

  const serverTimeMs = Date.parse(snapshot.serverTime);
  const incomingTotal = deriveTotalDurationSeconds(snapshot);

  // Preserve the highest known total duration for the same session ID so progress rings stay smooth on extensions.
  let totalDurationSeconds = incomingTotal;
  if (
    !isResourceReassigned &&
    snapshot.session &&
    current.session &&
    current.session.id === snapshot.session.id &&
    current.totalDurationSeconds !== null
  ) {
    if (incomingTotal === null) {
      totalDurationSeconds = current.totalDurationSeconds;
    } else if (incomingTotal > current.totalDurationSeconds) {
      totalDurationSeconds = incomingTotal;
    } else if (snapshot.session.status === 'PAUSED') {
      totalDurationSeconds = current.totalDurationSeconds;
    } else {
      // On active snapshots where `startedAt` isn't sent, keep the larger initial baseline unless extended.
      totalDurationSeconds = Math.max(current.totalDurationSeconds, incomingTotal);
    }
  }

  const threshold =
    typeof snapshot.endingSoonThresholdSeconds === 'number' &&
    snapshot.endingSoonThresholdSeconds > 0
      ? Math.round(snapshot.endingSoonThresholdSeconds)
      : current.endingSoonThresholdSeconds;

  const nextState: SessionEngineState = {
    hasValidSnapshot: true,
    deviceId: snapshot.deviceId,
    resourceId: snapshot.resourceId,
    resourceName: snapshot.resourceName,
    consoleType: snapshot.consoleType ?? null,
    bookingUrl: snapshot.bookingUrl ?? snapshot.qr?.url ?? null,
    qr: snapshot.qr ? { ...snapshot.qr } : null,
    nextBooking: snapshot.nextBooking ? { ...snapshot.nextBooking } : null,
    lockState: snapshot.lockState ? { ...snapshot.lockState } : null,
    activeBooking: snapshot.activeBooking ? { ...snapshot.activeBooking } : null,
    displayConfig: snapshot.displayConfig ? { ...snapshot.displayConfig } : null,
    revision: snapshot.revision,
    session: snapshot.session ? { ...snapshot.session } : null,
    totalDurationSeconds,
    endingSoonThresholdSeconds: threshold,
    clockAnchor: {
      serverTimeMs,
      monotonicAnchorMs: monoNowMs,
    },
    lastSnapshotReceivedAt: receivedAtIso,
    lastAppliedRevision: snapshot.revision,
    lastLocalExpiryRevision:
      !isResourceReassigned &&
      current.session?.id === snapshot.session?.id &&
      snapshot.session?.status === 'ACTIVE'
        ? null
        : isResourceReassigned
          ? null
          : current.lastLocalExpiryRevision,
  };

  return {
    applied: true,
    reason: isResourceReassigned ? 'RESOURCE_REASSIGNED' : 'APPLIED',
    state: nextState,
  };
}

/**
 * Computes remaining seconds from server-anchored monotonic time (no per-second socket events required).
 * Paused sessions return their stored remaining duration frozen.
 */
export function computeRemainingSeconds(
  state: SessionEngineState,
  monoNowMs: number = monotonicNow()
): number | null {
  const session = state.session;
  if (!session) {
    return null;
  }

  if (session.status === 'PAUSED') {
    if (typeof session.remainingSeconds === 'number' && Number.isFinite(session.remainingSeconds)) {
      return Math.max(0, Math.ceil(session.remainingSeconds));
    }
    return 0;
  }

  if (
    session.status === 'COMPLETED' ||
    session.status === 'CANCELLED' ||
    session.status === 'ENDED'
  ) {
    return 0;
  }

  // ACTIVE session
  if (session.endsAt && state.clockAnchor) {
    const endsAtMs = Date.parse(session.endsAt);
    const estimatedNow = estimateServerNowMs(state, monoNowMs);
    if (Number.isFinite(endsAtMs) && estimatedNow !== null) {
      return Math.max(0, Math.ceil((endsAtMs - estimatedNow) / 1000));
    }
  }

  if (typeof session.remainingSeconds === 'number' && Number.isFinite(session.remainingSeconds)) {
    if (state.clockAnchor) {
      const elapsedSeconds = Math.max(0, (monoNowMs - state.clockAnchor.monotonicAnchorMs) / 1000);
      return Math.max(0, Math.ceil(session.remainingSeconds - elapsedSeconds));
    }
    return Math.max(0, Math.ceil(session.remainingSeconds));
  }

  return null;
}

/**
 * Derives the display mode to render.
 * - Ending soon is derived when remaining <= endingSoonThresholdSeconds.
 * - Deadline expiry transitions locally to COMPLETED_LOCKED even when offline.
 * - Missing authoritative state renders UNAVAILABLE_LOCKED (never invents a session).
 */
export function deriveDisplayMode(
  state: SessionEngineState,
  remainingSeconds: number | null
): DisplayMode {
  if (!state.hasValidSnapshot) {
    return 'UNAVAILABLE_LOCKED';
  }

  if (state.lockState?.mode === 'ADMIN_LOCKED') {
    return 'IDLE_LOCKED';
  }

  const session = state.session;
  if (!session) {
    return 'IDLE_LOCKED';
  }

  switch (session.status) {
    case 'PAUSED':
      return 'PAUSED';
    case 'COMPLETED':
    case 'CANCELLED':
    case 'ENDED':
      return 'COMPLETED_LOCKED';
    case 'ACTIVE': {
      if (remainingSeconds !== null && remainingSeconds <= 0) {
        return 'COMPLETED_LOCKED';
      }
      if (remainingSeconds !== null && remainingSeconds <= state.endingSoonThresholdSeconds) {
        return 'ENDING_SOON';
      }
      return 'ACTIVE';
    }
    default:
      return 'UNAVAILABLE_LOCKED';
  }
}

/**
 * Determines whether a Socket.IO notification should trigger an authoritative snapshot fetch.
 * Duplicate or stale revisions for the same resource are safely skipped.
 */
export function shouldFetchSnapshotForNotification(
  current: SessionEngineState,
  notification: ServerNotificationPayload,
  eventType: 'session:updated' | 'resource:assignment-changed' | 'device:sync'
): { shouldFetch: boolean; reason: string } {
  if (eventType === 'resource:assignment-changed') {
    return { shouldFetch: true, reason: 'Assignment changed notification' };
  }
  if (eventType === 'device:sync') {
    return { shouldFetch: true, reason: 'Explicit device sync requested' };
  }
  if (!current.hasValidSnapshot || current.revision === null) {
    return { shouldFetch: true, reason: 'No authoritative snapshot yet' };
  }
  if (notification.resourceId && notification.resourceId !== current.resourceId) {
    return { shouldFetch: true, reason: 'Different resourceId received' };
  }
  if (typeof notification.revision === 'number' && Number.isFinite(notification.revision)) {
    if (notification.revision < current.revision) {
      return { shouldFetch: false, reason: `Ignored stale revision ${notification.revision} < ${current.revision}` };
    }
    if (notification.revision === current.revision) {
      return { shouldFetch: false, reason: `Ignored duplicate revision ${notification.revision}` };
    }
    return { shouldFetch: true, reason: `Newer revision ${notification.revision} > ${current.revision}` };
  }
  return { shouldFetch: true, reason: 'Notification without revision' };
}

export function clearResourceDisplayState(
  current: SessionEngineState
): SessionEngineState {
  return createInitialSessionState(current.endingSoonThresholdSeconds);
}
