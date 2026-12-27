import {
  applySnapshot,
  clearResourceDisplayState,
  computeRemainingSeconds,
  createInitialSessionState,
  deriveDisplayMode,
  shouldFetchSnapshotForNotification,
} from '../src/core/session-engine';
import type { AgentSnapshot } from '../src/types';

function makeSnapshot(overrides: Partial<AgentSnapshot> = {}): AgentSnapshot {
  return {
    deviceId: 'tv-agent-01',
    resourceId: 'ps5-01',
    resourceName: 'PS5-01',
    consoleType: 'PlayStation 5',
    bookingUrl: 'https://playarena.local/book/ps5-01',
    revision: 10,
    serverTime: '2026-12-27T10:00:00.000Z',
    session: {
      id: 'session-100',
      status: 'ACTIVE',
      startedAt: '2026-12-27T10:00:00.000Z',
      endsAt: '2026-12-27T11:00:00.000Z',
      remainingSeconds: null,
    },
    displayMode: 'ACTIVE',
    ...overrides,
  };
}

describe('session-engine', () => {
  it('renders UNAVAILABLE_LOCKED before any authoritative snapshot arrives', () => {
    const state = createInitialSessionState();
    expect(computeRemainingSeconds(state, 1000)).toBeNull();
    expect(deriveDisplayMode(state, null)).toBe('UNAVAILABLE_LOCKED');
  });

  it('computes drift-free countdown using monotonic elapsed time anchored to serverTime', () => {
    const initial = createInitialSessionState(300);
    const monoStart = 50_000;
    const res = applySnapshot(initial, makeSnapshot(), monoStart);

    expect(res.applied).toBe(true);
    expect(res.reason).toBe('APPLIED');
    expect(computeRemainingSeconds(res.state, monoStart)).toBe(3600);
    expect(deriveDisplayMode(res.state, 3600)).toBe('ACTIVE');

    // Advance monotonic clock by 56 minutes -> 4 minutes remaining -> ENDING_SOON
    const mono56Min = monoStart + 56 * 60 * 1000;
    const rem56 = computeRemainingSeconds(res.state, mono56Min);
    expect(rem56).toBe(240);
    expect(deriveDisplayMode(res.state, rem56)).toBe('ENDING_SOON');

    // Advance monotonic clock to expiry -> COMPLETED_LOCKED locally (even offline)
    const mono61Min = monoStart + 61 * 60 * 1000;
    const rem61 = computeRemainingSeconds(res.state, mono61Min);
    expect(rem61).toBe(0);
    expect(deriveDisplayMode(res.state, rem61)).toBe('COMPLETED_LOCKED');
  });

  it('ignores duplicate and stale revisions for the same resource', () => {
    const applied = applySnapshot(createInitialSessionState(), makeSnapshot({ revision: 42 }), 1000);
    expect(applied.applied).toBe(true);

    const dup = applySnapshot(applied.state, makeSnapshot({ revision: 42 }), 2000);
    expect(dup.applied).toBe(false);
    expect(dup.reason).toBe('DUPLICATE_REVISION');
    expect(dup.state.revision).toBe(42);

    const stale = applySnapshot(
      applied.state,
      makeSnapshot({ revision: 41, session: null, displayMode: 'IDLE_LOCKED' }),
      3000
    );
    expect(stale.applied).toBe(false);
    expect(stale.reason).toBe('STALE_REVISION');
    expect(stale.state.session?.id).toBe('session-100');
  });

  it('freezes remainingSeconds when PAUSED and resumes/extends cleanly on newer revisions', () => {
    const s0 = applySnapshot(createInitialSessionState(), makeSnapshot({ revision: 1 }), 10_000).state;

    const paused = applySnapshot(
      s0,
      makeSnapshot({
        revision: 2,
        serverTime: '2026-12-27T10:15:00.000Z',
        session: {
          id: 'session-100',
          status: 'PAUSED',
          endsAt: null,
          remainingSeconds: 2700,
        },
        displayMode: 'PAUSED',
      }),
      15 * 60 * 1000
    ).state;

    expect(computeRemainingSeconds(paused, 15 * 60 * 1000)).toBe(2700);
    expect(computeRemainingSeconds(paused, 45 * 60 * 1000)).toBe(2700);
    expect(deriveDisplayMode(paused, 2700)).toBe('PAUSED');

    const extended = applySnapshot(
      paused,
      makeSnapshot({
        revision: 3,
        serverTime: '2026-12-27T10:20:00.000Z',
        session: {
          id: 'session-100',
          status: 'ACTIVE',
          startedAt: '2026-12-27T10:00:00.000Z',
          endsAt: '2026-12-27T11:20:00.000Z',
          remainingSeconds: null,
        },
        displayMode: 'ACTIVE',
      }),
      20 * 60 * 1000
    ).state;

    expect(computeRemainingSeconds(extended, 20 * 60 * 1000)).toBe(3600);
    expect(extended.totalDurationSeconds).toBe(4800);
  });

  it('clears previous resource state on reassignment even if revision resets', () => {
    const ps5One = applySnapshot(
      createInitialSessionState(),
      makeSnapshot({ resourceId: 'ps5-01', resourceName: 'PS5-01', revision: 50 }),
      1000
    ).state;

    const ps5Two = applySnapshot(
      ps5One,
      makeSnapshot({
        resourceId: 'ps5-02',
        resourceName: 'PS5-02',
        revision: 3,
        session: null,
        displayMode: 'IDLE_LOCKED',
      }),
      2000
    );

    expect(ps5Two.applied).toBe(true);
    expect(ps5Two.reason).toBe('RESOURCE_REASSIGNED');
    expect(ps5Two.state.resourceId).toBe('ps5-02');
    expect(ps5Two.state.session).toBeNull();
    expect(deriveDisplayMode(ps5Two.state, null)).toBe('IDLE_LOCKED');
  });

  it('rejects invalid snapshots without corrupting state', () => {
    const valid = applySnapshot(createInitialSessionState(), makeSnapshot(), 1000).state;
    const bad = applySnapshot(valid, makeSnapshot({ serverTime: 'not-a-date', revision: 99 }), 2000);
    expect(bad.applied).toBe(false);
    expect(bad.reason).toBe('INVALID_SNAPSHOT');
    expect(bad.state.revision).toBe(10);
  });

  it('filters stale/duplicate Socket.IO notifications and always honors sync/reassignment', () => {
    const s = applySnapshot(createInitialSessionState(), makeSnapshot({ revision: 20 }), 1000).state;

    expect(
      shouldFetchSnapshotForNotification(
        s,
        { eventId: '1', resourceId: 'ps5-01', revision: 19 },
        'session:updated'
      ).shouldFetch
    ).toBe(false);

    expect(
      shouldFetchSnapshotForNotification(
        s,
        { eventId: '2', resourceId: 'ps5-01', revision: 20 },
        'session:updated'
      ).shouldFetch
    ).toBe(false);

    expect(
      shouldFetchSnapshotForNotification(
        s,
        { eventId: '3', resourceId: 'ps5-01', revision: 21 },
        'session:updated'
      ).shouldFetch
    ).toBe(true);

    expect(
      shouldFetchSnapshotForNotification(
        s,
        { eventId: '4', resourceId: 'ps5-01', revision: 20 },
        'device:sync'
      ).shouldFetch
    ).toBe(true);

    expect(
      shouldFetchSnapshotForNotification(
        s,
        { eventId: '5', resourceId: 'ps5-02', revision: 1 },
        'resource:assignment-changed'
      ).shouldFetch
    ).toBe(true);

    const cleared = clearResourceDisplayState(s);
    expect(cleared.hasValidSnapshot).toBe(false);
    expect(cleared.resourceId).toBeNull();
  });

  it('keeps display IDLE_LOCKED when lockState.mode is ADMIN_LOCKED even with an active session', () => {
    const res = applySnapshot(
      createInitialSessionState(300),
      makeSnapshot({
        revision: 50,
        lockState: {
          isLocked: true,
          mode: 'ADMIN_LOCKED',
          reason: 'Locked by admin',
          updatedAt: '2026-12-27T10:00:00.000Z',
        },
      }),
      1000
    );
    expect(res.applied).toBe(true);
    expect(deriveDisplayMode(res.state, 3600)).toBe('IDLE_LOCKED');
    expect(res.state.lockState?.mode).toBe('ADMIN_LOCKED');
  });
});
