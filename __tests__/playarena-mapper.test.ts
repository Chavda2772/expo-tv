import {
  mapAgentPlatformToPlayArena,
  normalizePairingRequest,
  normalizePairingStatus,
  normalizePlayArenaSnapshot,
  toPlayArenaEventBody,
  toPlayArenaHeartbeatBody,
  type PlayArenaDeviceSnapshot,
} from '../src/core/playarena-mapper';

describe('playarena-mapper', () => {
  it('maps Expo agent platforms to PlayArena DevicePlatform enum', () => {
    expect(mapAgentPlatformToPlayArena('android-tv')).toBe('ANDROID_TV');
    expect(mapAgentPlatformToPlayArena('web')).toBe('WEB_KIOSK');
    expect(mapAgentPlatformToPlayArena('apple-tv')).toBe('OTHER');
    expect(mapAgentPlatformToPlayArena('mobile-preview')).toBe('OTHER');
  });

  it('normalizes PlayArena pair/request and pair/status responses', () => {
    const req = normalizePairingRequest({
      pairingId: 'pair-abc',
      code: '482910',
      expiresAt: '2026-12-27T10:05:00.000Z',
    });
    expect(req.pairingId).toBe('pair-abc');
    expect(req.code).toBe('482910');
    expect(req.serverTime).toBeTruthy();

    expect(normalizePairingStatus({ paired: false, expired: false }).status).toBe('PENDING');
    expect(normalizePairingStatus({ paired: false, expired: true }).status).toBe('EXPIRED');

    const completed = normalizePairingStatus({
      paired: true,
      expired: false,
      stationDeviceId: 'sd-1',
      deviceId: 'tv-fp-1',
      name: 'PS5 Display',
      deviceToken: 'patv_secret123',
      resourceId: 'res-ps5-1',
      resourceName: 'PS5 Station #1',
      consoleType: 'PS5',
      bookingUrl: 'http://10.0.0.5:3000/explore/res-ps5-1',
    });
    expect(completed.status).toBe('COMPLETED');
    expect(completed.deviceId).toBe('tv-fp-1');
    expect(completed.deviceToken).toBe('patv_secret123');
    expect(completed.resourceId).toBe('res-ps5-1');
    expect(completed.resourceName).toBe('PS5 Station #1');
    expect(completed.consoleType).toBe('PS5');
    expect(completed.bookingUrl).toBe('http://10.0.0.5:3000/explore/res-ps5-1');
  });

  it('normalizes assigned ACTIVE/EXPIRING/IDLE PlayArena snapshots', () => {
    const raw: PlayArenaDeviceSnapshot = {
      serverTime: '2026-12-27T10:00:00.000Z',
      device: {
        id: 'sd-1',
        deviceId: 'tv-fp-1',
        name: 'TV-1',
        platform: 'ANDROID_TV',
        status: 'ONLINE',
        displayConfig: {
          warningThresholdSeconds: 240,
          showBookingQr: true,
        },
      },
      assignment: {
        id: 'asg-1',
        resourceId: 'res-1',
        consoleType: 'PlayStation 5',
        hdmiInput: 'HDMI 1',
        resource: {
          id: 'res-1',
          name: 'PS5-01',
          code: 'ps5-01',
          status: 'ACTIVE',
        },
      },
      session: {
        state: 'EXPIRING',
        bookingId: 'bk-99',
        bookingNo: 'PA-0099',
        gameName: 'EA FC 26',
        startedAt: '2026-12-27T09:00:00.000Z',
        endsAt: '2026-12-27T10:03:00.000Z',
        remainingSeconds: 180,
      },
      pendingCommands: [
        {
          commandId: 'cmd-1',
          type: 'LOCK_DISPLAY',
        },
      ],
    };

    const { snapshot, pendingCommands } = normalizePlayArenaSnapshot(
      raw,
      5,
      'http://localhost:3000'
    );
    expect(snapshot.resourceId).toBe('res-1');
    expect(snapshot.resourceName).toBe('PS5-01');
    expect(snapshot.displayMode).toBe('ENDING_SOON');
    expect(snapshot.endingSoonThresholdSeconds).toBe(240);
    expect(snapshot.bookingUrl).toBe('http://localhost:3000/explore/res-1');
    expect(snapshot.qr?.mode).toBe('BOOK_STATION');
    expect(snapshot.displayConfig?.overlayEnabled).toBe(true);
    expect(snapshot.displayConfig?.overlayPosition).toBe('top-right');
    expect(snapshot.displayConfig?.warningThresholdSeconds).toBe(240);
    expect(snapshot.displayConfig?.lockBehavior).toBe('FULLSCREEN_LOCK');
    expect(snapshot.session?.id).toBe('bk-99');
    expect(snapshot.session?.label).toBe('EA FC 26');
    expect(pendingCommands).toHaveLength(1);
  });

  it('uses authoritative SESSION_CHECK_IN qr and honors showBookingQr: false', () => {
    const checkInSnap: PlayArenaDeviceSnapshot = {
      serverTime: '2026-12-27T10:00:00.000Z',
      device: {
        id: 'sd-1',
        deviceId: 'tv-fp-1',
        name: 'TV-1',
        platform: 'ANDROID_TV',
        status: 'ONLINE',
        displayConfig: { showBookingQr: true },
      },
      assignment: {
        id: 'asg-1',
        resourceId: 'res-1',
        consoleType: 'PS5',
        resource: { id: 'res-1', name: 'PS5 #1', code: 'PS5-01', status: 'ACTIVE' },
      },
      session: {
        state: 'IDLE',
        bookingId: null,
        bookingNo: null,
        gameName: null,
        startedAt: null,
        endsAt: null,
        remainingSeconds: 0,
      },
      qr: {
        mode: 'SESSION_CHECK_IN',
        url: 'http://localhost:3000/booking/bkg_01/approval',
        bookingId: 'bkg_01',
        bookingNo: 'PA-1024',
        checkInStatus: 'PENDING',
      },
      nextBooking: {
        bookingId: 'bkg_02',
        bookingNo: 'PA-1025',
        gameName: 'FIFA 25',
        startAt: '2026-12-27T11:00:00.000Z',
        endAt: '2026-12-27T12:00:00.000Z',
      },
    };

    const parsed = normalizePlayArenaSnapshot(checkInSnap, 2, 'http://localhost:3000');
    expect(parsed.snapshot.displayMode).toBe('IDLE_LOCKED');
    expect(parsed.snapshot.qr?.mode).toBe('SESSION_CHECK_IN');
    expect(parsed.snapshot.qr?.url).toBe('http://localhost:3000/booking/bkg_01/approval');
    expect(parsed.snapshot.qr?.bookingNo).toBe('PA-1024');
    expect(parsed.snapshot.nextBooking?.gameName).toBe('FIFA 25');

    const hiddenQr = normalizePlayArenaSnapshot(
      {
        ...checkInSnap,
        device: {
          ...checkInSnap.device,
          displayConfig: {
            showBookingQr: false,
            overlayEnabled: false,
            overlayPosition: 'bottom-left',
            lockBehavior: 'SWITCH_HDMI',
          },
        },
      },
      3,
      'http://localhost:3000'
    );
    expect(hiddenQr.snapshot.qr).toBeNull();
    expect(hiddenQr.snapshot.bookingUrl).toBeNull();
    expect(hiddenQr.snapshot.displayConfig?.overlayEnabled).toBe(false);
    expect(hiddenQr.snapshot.displayConfig?.overlayPosition).toBe('bottom-left');
    expect(hiddenQr.snapshot.displayConfig?.lockBehavior).toBe('SWITCH_HDMI');
  });

  it('handles ADMIN_LOCKED and ADMIN_UNLOCKED snapshot states', () => {
    const lockedRaw: PlayArenaDeviceSnapshot = {
      serverTime: '2026-12-27T10:00:00.000Z',
      device: {
        id: 'sd-1',
        deviceId: 'tv-fp-1',
        name: 'TV-1',
        platform: 'ANDROID_TV',
        status: 'ONLINE',
      },
      assignment: {
        id: 'asg-1',
        resourceId: 'res-1',
        consoleType: 'PS5',
        resource: { id: 'res-1', name: 'PS5 #1', code: 'PS5-01', status: 'ACTIVE' },
      },
      lockState: {
        isLocked: true,
        mode: 'ADMIN_LOCKED',
        reason: 'Payment pending',
        updatedAt: '2026-12-27T09:59:00.000Z',
      },
      session: {
        state: 'LOCKED',
        bookingId: 'bkg_01',
        bookingNo: 'PA-1024',
        gameName: 'GTA V',
        startedAt: null,
        endsAt: null,
        remainingSeconds: 0,
      },
    };

    const locked = normalizePlayArenaSnapshot(lockedRaw, 7, 'http://localhost:3000');
    expect(locked.snapshot.displayMode).toBe('IDLE_LOCKED');
    expect(locked.snapshot.session).toBeNull();
    expect(locked.snapshot.lockState?.mode).toBe('ADMIN_LOCKED');
    expect(locked.snapshot.lockState?.reason).toBe('Payment pending');

    const unlockedRaw: PlayArenaDeviceSnapshot = {
      ...lockedRaw,
      lockState: {
        isLocked: false,
        mode: 'ADMIN_UNLOCKED',
        reason: 'Complimentary 15m',
        updatedAt: '2026-12-27T10:01:00.000Z',
      },
      session: {
        ...lockedRaw.session,
        state: 'UNLOCKED',
      },
    };
    const unlocked = normalizePlayArenaSnapshot(unlockedRaw, 8, 'http://localhost:3000');
    expect(unlocked.snapshot.lockState?.mode).toBe('ADMIN_UNLOCKED');
    expect(unlocked.snapshot.displayMode).toBe('IDLE_LOCKED');
  });

  it('normalizes unassigned device snapshots gracefully as IDLE_LOCKED', () => {
    const raw: PlayArenaDeviceSnapshot = {
      serverTime: '2026-12-27T10:00:00.000Z',
      device: {
        id: 'sd-1',
        deviceId: 'tv-fp-1',
        name: 'TV-1',
        platform: 'ANDROID_TV',
        status: 'ONLINE',
      },
      assignment: null,
      session: {
        state: 'IDLE',
        bookingId: null,
        bookingNo: null,
        gameName: null,
        startedAt: null,
        endsAt: null,
        remainingSeconds: 0,
      },
    };

    const { snapshot } = normalizePlayArenaSnapshot(raw, 1, 'http://localhost:3000');
    expect(snapshot.resourceId).toBe('unassigned');
    expect(snapshot.displayMode).toBe('IDLE_LOCKED');
    expect(snapshot.session).toBeNull();
    expect(snapshot.bookingUrl).toBeNull();
  });

  it('formats heartbeat and event payloads for PlayArena API', () => {
    const hb = toPlayArenaHeartbeatBody(
      {
        deviceId: 'tv-fp-1',
        resourceId: 'res-1',
        operationalStatus: 'ONLINE',
        displayMode: 'ACTIVE',
        lastAppliedRevision: 3,
        capabilities: {
          fullscreenDisplay: true,
          overlay: false,
          inputSwitching: false,
          lockDisplay: true,
          hdmiLockSupported: false,
          remoteInputRestriction: false,
          mode: 'FULLSCREEN_ONLY',
          adapterName: 'Standard',
          notes: '',
        },
        hdmiLockConfirmed: false,
        localRemainingSeconds: 600,
        timestamp: '2026-12-27T10:00:00.000Z',
      },
      { appVersion: '1.0.0', osVersion: 'Android 14' },
      { activeSessionId: 'bkg_01', uptimeSeconds: 3600 }
    );
    expect(hb.status).toBe('ONLINE');
    expect(hb.displayState).toBe('ACTIVE');
    expect(hb.activeSessionId).toBe('bkg_01');
    expect(hb.uptimeSeconds).toBe(3600);
    expect((hb.capabilities as Record<string, unknown>).fullScreenDisplay).toBe(true);
    expect((hb.capabilities as Record<string, unknown>).gameplayOverlay).toBe(false);
    expect((hb.capabilities as Record<string, unknown>).hdmiSwitching).toBe(false);
    expect((hb.capabilities as Record<string, unknown>).powerControl).toBe(false);

    const evt = toPlayArenaEventBody('DISPLAY_APPLIED', { ok: true });
    expect(evt.eventType).toBe('DISPLAY_APPLIED');
  });
});
