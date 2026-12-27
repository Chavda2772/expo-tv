import {
  buildOverlayPayload,
  getOverlayServiceStatus,
  isSystemOverlaySupported,
  openOverlayPermissionSettings,
  startOrUpdateBackgroundOverlay,
  stopBackgroundOverlay,
} from '../src/services/overlay-service';

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
  NativeModules: {},
}));

describe('overlay-service', () => {
  it('gracefully reports unsupported when native Android module is absent', async () => {
    expect(isSystemOverlaySupported()).toBe(false);
    expect(await getOverlayServiceStatus()).toEqual({
      supported: false,
      permissionGranted: false,
      running: false,
    });
    expect(await openOverlayPermissionSettings()).toBe(false);
    expect(await stopBackgroundOverlay()).toBe(false);
    expect(
      await startOrUpdateBackgroundOverlay(
        buildOverlayPayload({
          resourceName: 'PS5 #1',
          sessionLabel: 'FIFA 25',
          position: 'top-left',
          endsAt: '2026-12-27T11:00:00.000Z',
          serverNowMs: Date.parse('2026-12-27T10:00:00.000Z'),
          remainingSeconds: 3600,
          totalDurationSeconds: 3600,
          warningThresholdSeconds: 300,
          paused: false,
          offline: false,
          bringToFrontOnExpiry: true,
        })
      )
    ).toBe(false);
  });

  it('builds a normalized overlay payload with safe defaults', () => {
    const payload = buildOverlayPayload({
      resourceName: null,
      endsAt: 'not-a-date',
      serverNowMs: 123456,
      remainingSeconds: -10,
      totalDurationSeconds: null,
      warningThresholdSeconds: 0,
      paused: true,
      offline: true,
      bringToFrontOnExpiry: false,
    });

    expect(payload.resourceName).toBe('PlayArena');
    expect(payload.position).toBe('top-right');
    expect(payload.endsAtMs).toBeNull();
    expect(payload.remainingSeconds).toBe(0);
    expect(payload.totalDurationSeconds).toBe(0);
    expect(payload.warningThresholdSeconds).toBe(1);
    expect(payload.paused).toBe(true);
    expect(payload.offline).toBe(true);
    expect(payload.bringToFrontOnExpiry).toBe(false);
  });
});
