import { DEFAULT_ENDING_SOON_THRESHOLD_SECONDS } from '../constants';
import { makeEventId } from '../core/formatters';
import type {
  AgentSnapshot,
  GamingSession,
  PairingRequest,
  PairingStatusResponse,
  ServerNotificationPayload,
} from '../types';

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCode(): string {
  const pick = () => PAIRING_ALPHABET[Math.floor(Math.random() * PAIRING_ALPHABET.length)] ?? 'X';
  return `${pick()}${pick()}${pick()}${pick()}${pick()}${pick()}`;
}

export interface DemoResourcePreset {
  id: string;
  name: string;
  consoleType: string;
  bookingUrl: string;
}

export const DEMO_RESOURCES: DemoResourcePreset[] = [
  {
    id: 'ps5-01',
    name: 'PS5-01',
    consoleType: 'PlayStation 5',
    bookingUrl: 'https://playarena.local/book/ps5-01',
  },
  {
    id: 'ps5-02',
    name: 'PS5-02',
    consoleType: 'PlayStation 5 Pro',
    bookingUrl: 'https://playarena.local/book/ps5-02',
  },
  {
    id: 'xbox-01',
    name: 'Xbox-01',
    consoleType: 'Xbox Series X',
    bookingUrl: 'https://playarena.local/book/xbox-01',
  },
];

interface DemoCallbacks {
  onNotification: (
    eventType: 'session:updated' | 'resource:assignment-changed' | 'device:sync',
    payload: ServerNotificationPayload
  ) => void;
  onConnectivityChange: (online: boolean) => void;
}

/**
 * In-memory simulator standing in for the PlayArena Next.js backend + Socket.IO service.
 * Lets stakeholders exercise pairing, session lifecycle, offline recovery, duplicate/stale revisions,
 * resource reassignment, overlay capability preview, and lock failures with zero external dependencies.
 */
export class DemoController {
  private resource: DemoResourcePreset = DEMO_RESOURCES[0]!;
  private deviceId = 'tv-agent-demo-01';
  private deviceToken = 'demo-token-local-only';
  private revision = 1;
  private session: GamingSession | null = null;
  private online = true;
  private pairing: PairingRequest | null = null;
  private pairingCompleted = false;
  private sessionCounter = 100;
  private callbacks: DemoCallbacks | null = null;

  attach(callbacks: DemoCallbacks): void {
    this.callbacks = callbacks;
  }

  detach(): void {
    this.callbacks = null;
  }

  get isOnline(): boolean {
    return this.online;
  }

  get currentResource(): DemoResourcePreset {
    return this.resource;
  }

  createPairing(): PairingRequest {
    const code = generateCode();
    const now = Date.now();
    this.pairingCompleted = false;
    this.pairing = {
      pairingId: makeEventId('demo-pair'),
      code,
      expiresAt: new Date(now + 5 * 60_000).toISOString(),
      serverTime: new Date(now).toISOString(),
      pairingUrl: `https://playarena.local/devices/pair?code=${code}`,
    };
    return this.pairing;
  }

  getPairingStatus(pairingId: string): PairingStatusResponse {
    if (!this.pairing || this.pairing.pairingId !== pairingId) {
      return { status: 'EXPIRED' };
    }
    if (Date.parse(this.pairing.expiresAt) <= Date.now()) {
      return { status: 'EXPIRED' };
    }
    if (this.pairingCompleted) {
      return {
        status: 'COMPLETED',
        deviceId: this.deviceId,
        deviceToken: this.deviceToken,
        resourceId: this.resource.id,
        resourceName: this.resource.name,
        consoleType: this.resource.consoleType,
        bookingUrl: this.resource.bookingUrl,
        realtimeUrl: 'demo://local-realtime',
      };
    }
    return { status: 'PENDING' };
  }

  completePairing(resourceIndex = 0): PairingStatusResponse {
    this.resource = DEMO_RESOURCES[resourceIndex] ?? DEMO_RESOURCES[0]!;
    this.pairingCompleted = true;
    this.revision += 1;
    this.session = null;
    return {
      status: 'COMPLETED',
      deviceId: this.deviceId,
      deviceToken: this.deviceToken,
      resourceId: this.resource.id,
      resourceName: this.resource.name,
      consoleType: this.resource.consoleType,
      bookingUrl: this.resource.bookingUrl,
      realtimeUrl: 'demo://local-realtime',
    };
  }

  private finalizeIfExpired(nowMs: number): void {
    if (this.session && this.session.status === 'ACTIVE' && this.session.endsAt) {
      if (Date.parse(this.session.endsAt) <= nowMs) {
        this.session = {
          ...this.session,
          status: 'COMPLETED',
          remainingSeconds: 0,
        };
        this.revision += 1;
      }
    }
  }

  getSnapshot(): AgentSnapshot {
    const nowMs = Date.now();
    this.finalizeIfExpired(nowMs);

    let displayMode: AgentSnapshot['displayMode'] = 'IDLE_LOCKED';
    if (this.session) {
      if (this.session.status === 'PAUSED') {
        displayMode = 'PAUSED';
      } else if (
        this.session.status === 'COMPLETED' ||
        this.session.status === 'CANCELLED' ||
        this.session.status === 'ENDED'
      ) {
        displayMode = 'COMPLETED_LOCKED';
      } else if (this.session.status === 'ACTIVE' && this.session.endsAt) {
        const rem = Math.max(0, Math.ceil((Date.parse(this.session.endsAt) - nowMs) / 1000));
        displayMode =
          rem <= 0
            ? 'COMPLETED_LOCKED'
            : rem <= DEFAULT_ENDING_SOON_THRESHOLD_SECONDS
              ? 'ENDING_SOON'
              : 'ACTIVE';
      }
    }

    return {
      deviceId: this.deviceId,
      resourceId: this.resource.id,
      resourceName: this.resource.name,
      consoleType: this.resource.consoleType,
      bookingUrl: this.resource.bookingUrl,
      displayConfig: {
        overlayEnabled: true,
        overlayPosition: 'top-right',
        warningThresholdSeconds: DEFAULT_ENDING_SOON_THRESHOLD_SECONDS,
        lockBehavior: 'FULLSCREEN_LOCK',
        showBookingQr: true,
        theme: 'arena',
      },
      revision: this.revision,
      serverTime: new Date(nowMs).toISOString(),
      session: this.session ? { ...this.session } : null,
      displayMode,
      endingSoonThresholdSeconds: DEFAULT_ENDING_SOON_THRESHOLD_SECONDS,
    };
  }

  private notify(
    eventType: 'session:updated' | 'resource:assignment-changed' | 'device:sync',
    reason: string,
    overrideRevision?: number
  ): void {
    if (!this.online) return;
    this.callbacks?.onNotification(eventType, {
      eventId: makeEventId('demo-srv'),
      resourceId: this.resource.id,
      sessionId: this.session?.id ?? null,
      revision: overrideRevision ?? this.revision,
      reason,
      timestamp: new Date().toISOString(),
    });
  }

  startSession(durationSeconds: number, label = 'Walk-in Session'): void {
    const nowMs = Date.now();
    this.sessionCounter += 1;
    this.revision += 1;
    this.session = {
      id: `session-${this.sessionCounter}`,
      status: 'ACTIVE',
      startedAt: new Date(nowMs).toISOString(),
      endsAt: new Date(nowMs + durationSeconds * 1000).toISOString(),
      remainingSeconds: null,
      totalDurationSeconds: durationSeconds,
      label,
    };
    this.notify('session:updated', `Started ${label} (${durationSeconds}s)`);
  }

  pauseSession(): void {
    if (!this.session || this.session.status !== 'ACTIVE') return;
    const nowMs = Date.now();
    const rem = this.session.endsAt
      ? Math.max(0, Math.ceil((Date.parse(this.session.endsAt) - nowMs) / 1000))
      : this.session.remainingSeconds ?? 0;
    this.revision += 1;
    this.session = {
      ...this.session,
      status: 'PAUSED',
      endsAt: null,
      remainingSeconds: rem,
    };
    this.notify('session:updated', 'Session paused by staff');
  }

  resumeSession(): void {
    if (!this.session || this.session.status !== 'PAUSED') return;
    const nowMs = Date.now();
    const rem = Math.max(1, this.session.remainingSeconds ?? 60);
    this.revision += 1;
    this.session = {
      ...this.session,
      status: 'ACTIVE',
      endsAt: new Date(nowMs + rem * 1000).toISOString(),
      remainingSeconds: null,
    };
    this.notify('session:updated', 'Session resumed by staff');
  }

  extendSession(addSeconds: number): void {
    if (!this.session) return;
    const nowMs = Date.now();
    this.revision += 1;
    if (this.session.status === 'ACTIVE' && this.session.endsAt) {
      const currentEnd = Math.max(nowMs, Date.parse(this.session.endsAt));
      this.session = {
        ...this.session,
        endsAt: new Date(currentEnd + addSeconds * 1000).toISOString(),
        totalDurationSeconds: (this.session.totalDurationSeconds ?? 0) + addSeconds,
      };
    } else if (this.session.status === 'PAUSED') {
      const rem = (this.session.remainingSeconds ?? 0) + addSeconds;
      this.session = {
        ...this.session,
        remainingSeconds: rem,
        totalDurationSeconds: (this.session.totalDurationSeconds ?? 0) + addSeconds,
      };
    }
    this.notify('session:updated', `Extended by ${Math.round(addSeconds / 60)} min`);
  }

  endSession(): void {
    if (!this.session) return;
    this.revision += 1;
    this.session = {
      ...this.session,
      status: 'ENDED',
      endsAt: new Date().toISOString(),
      remainingSeconds: 0,
    };
    this.notify('session:updated', 'Session ended early by staff');
  }

  resetToIdle(): void {
    this.revision += 1;
    this.session = null;
    this.notify('session:updated', 'Station cleared to idle');
  }

  reassignNextResource(): DemoResourcePreset {
    const idx = DEMO_RESOURCES.findIndex((r) => r.id === this.resource.id);
    const next = DEMO_RESOURCES[(idx + 1) % DEMO_RESOURCES.length]!;
    this.resource = next;
    this.revision += 1;
    this.session = null;
    this.notify('resource:assignment-changed', `Reassigned to ${next.name}`);
    return next;
  }

  emitStaleRevision(): void {
    const staleRev = Math.max(0, this.revision - 1);
    this.notify('session:updated', 'Injected stale revision test', staleRev);
  }

  emitDuplicateRevision(): void {
    this.notify('session:updated', 'Injected duplicate revision test', this.revision);
  }

  emitDeviceSync(): void {
    this.notify('device:sync', 'Manual sync signal');
  }

  setOnline(online: boolean): void {
    this.online = online;
    this.callbacks?.onConnectivityChange(online);
  }
}
