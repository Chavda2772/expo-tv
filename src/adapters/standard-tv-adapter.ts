import type { DeviceCapabilities, DisplayActionOutcome, DisplayCommand } from '../types';
import {
  commandToDisplayMode,
  type DisplayAdapter,
  type DisplayAdapterOptions,
} from './display-adapter';

/**
 * Default adapter for a standard Android TV / Google TV / Apple TV app.
 * Honestly reports capabilities:
 * - Full-screen in-app countdown and in-app lock display: SUPPORTED
 * - Overlay over external PS5/Xbox HDMI input: NOT SUPPORTED
 * - Switching or locking external HDMI input: NOT SUPPORTED
 * - Remote input restriction / console pause: NOT SUPPORTED
 */
export class StandardTvDisplayAdapter implements DisplayAdapter {
  readonly name = 'Standard TV (In-App Only)';

  getCapabilities(): DeviceCapabilities {
    return {
      fullscreenDisplay: true,
      overlay: false,
      inputSwitching: false,
      lockDisplay: true,
      hdmiLockSupported: false,
      remoteInputRestriction: false,
      mode: 'FULLSCREEN_ONLY',
      adapterName: this.name,
      notes:
        'Renders full-screen agent states only. External console HDMI overlay, HDMI input lock, and remote blocking are not supported without validated vendor/hardware integration.',
    };
  }

  async execute(
    command: DisplayCommand,
    options?: DisplayAdapterOptions
  ): Promise<DisplayActionOutcome> {
    const timestamp = new Date().toISOString();
    const appliedMode = commandToDisplayMode(command);

    if (command === 'REQUEST_OVERLAY') {
      return {
        command,
        supported: false,
        success: false,
        appliedMode,
        hdmiLockConfirmed: false,
        adapterName: this.name,
        errorCode: 'OVERLAY_UNSUPPORTED',
        message:
          'Standard TV APK cannot draw over external HDMI input. Falling back to full-screen timer display.',
        timestamp,
      };
    }

    if (command === 'SWITCH_INPUT_LOCK') {
      return {
        command,
        supported: false,
        success: false,
        appliedMode,
        hdmiLockConfirmed: false,
        adapterName: this.name,
        errorCode: 'HDMI_LOCK_UNSUPPORTED',
        message:
          'Cannot switch or lock external HDMI input on standard TV hardware. Manual staff enforcement required.',
        timestamp,
      };
    }

    if (options?.simulateLockFailure && (command === 'SHOW_COMPLETED_LOCK' || command === 'SHOW_IDLE_LOCK')) {
      return {
        command,
        supported: true,
        success: false,
        appliedMode,
        hdmiLockConfirmed: false,
        adapterName: this.name,
        errorCode: 'SIMULATED_LOCK_FAILURE',
        message: 'Simulated display lock failure reported for operational testing.',
        timestamp,
      };
    }

    const isLockScreen =
      command === 'SHOW_COMPLETED_LOCK' ||
      command === 'SHOW_IDLE_LOCK' ||
      command === 'SHOW_UNAVAILABLE_LOCK';

    return {
      command,
      supported: true,
      success: true,
      appliedMode,
      // Explicitly false: an in-app lock screen does NOT confirm HDMI lock or console pause.
      hdmiLockConfirmed: false,
      adapterName: this.name,
      message: isLockScreen
        ? 'In-app lock screen displayed. External HDMI lock is unverified (manual enforcement if console HDMI is active).'
        : `In-app ${appliedMode} display updated.`,
      timestamp,
    };
  }
}
