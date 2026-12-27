import { SimulatedOverlayDisplayAdapter, StandardTvDisplayAdapter } from '../src/adapters';

describe('display adapters', () => {
  it('StandardTvDisplayAdapter honestly reports HDMI overlay/lock as unsupported', async () => {
    const adapter = new StandardTvDisplayAdapter();
    const caps = adapter.getCapabilities();

    expect(caps.fullscreenDisplay).toBe(true);
    expect(caps.lockDisplay).toBe(true);
    expect(caps.overlay).toBe(false);
    expect(caps.inputSwitching).toBe(false);
    expect(caps.hdmiLockSupported).toBe(false);
    expect(caps.remoteInputRestriction).toBe(false);

    const overlayRes = await adapter.execute('REQUEST_OVERLAY');
    expect(overlayRes.supported).toBe(false);
    expect(overlayRes.success).toBe(false);
    expect(overlayRes.errorCode).toBe('OVERLAY_UNSUPPORTED');

    const hdmiRes = await adapter.execute('SWITCH_INPUT_LOCK');
    expect(hdmiRes.supported).toBe(false);
    expect(hdmiRes.success).toBe(false);
    expect(hdmiRes.hdmiLockConfirmed).toBe(false);

    const lockRes = await adapter.execute('SHOW_COMPLETED_LOCK');
    expect(lockRes.supported).toBe(true);
    expect(lockRes.success).toBe(true);
    expect(lockRes.hdmiLockConfirmed).toBe(false);
  });

  it('StandardTvDisplayAdapter supports simulated lock failures for testing', async () => {
    const adapter = new StandardTvDisplayAdapter();
    const res = await adapter.execute('SHOW_COMPLETED_LOCK', { simulateLockFailure: true });
    expect(res.success).toBe(false);
    expect(res.errorCode).toBe('SIMULATED_LOCK_FAILURE');
  });

  it('SimulatedOverlayDisplayAdapter allows overlay preview without falsely confirming HDMI lock', async () => {
    const adapter = new SimulatedOverlayDisplayAdapter();
    const caps = adapter.getCapabilities();
    expect(caps.overlay).toBe(true);
    expect(caps.hdmiLockSupported).toBe(false);

    const res = await adapter.execute('REQUEST_OVERLAY');
    expect(res.success).toBe(true);
    expect(res.hdmiLockConfirmed).toBe(false);
  });
});
