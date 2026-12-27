import type { DeviceCapabilities, DisplayActionOutcome, DisplayCommand } from '../types';
import {
  commandToDisplayMode,
  type DisplayAdapter,
  type DisplayAdapterOptions,
} from './display-adapter';

/**
 * Demo/preview adapter simulating validated video-overlay hardware so stakeholders
 * can preview compact corner timer UX alongside full-screen lock states.
 */
export class SimulatedOverlayDisplayAdapter implements DisplayAdapter {
  readonly name = 'Simulated Overlay Preview (Demo)';

  getCapabilities(): DeviceCapabilities {
    return {
      fullscreenDisplay: true,
      overlay: true,
      inputSwitching: false,
      lockDisplay: true,
      hdmiLockSupported: false,
      remoteInputRestriction: false,
      mode: 'OVERLAY_SIMULATED',
      adapterName: this.name,
      notes:
        'DEMO ONLY: Simulates a corner countdown overlay widget over a placeholder console canvas. Does NOT overlay real HDMI input.',
    };
  }

  async execute(
    command: DisplayCommand,
    options?: DisplayAdapterOptions
  ): Promise<DisplayActionOutcome> {
    const timestamp = new Date().toISOString();
    const appliedMode = commandToDisplayMode(command);

    if (options?.simulateLockFailure && (command === 'SHOW_COMPLETED_LOCK' || command === 'SHOW_IDLE_LOCK')) {
      return {
        command,
        supported: true,
        success: false,
        appliedMode,
        hdmiLockConfirmed: false,
        adapterName: this.name,
        errorCode: 'SIMULATED_LOCK_FAILURE',
        message: 'Simulated lock action failed in demo mode.',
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
        message: 'Demo overlay preview does not control real HDMI inputs.',
        timestamp,
      };
    }

    return {
      command,
      supported: true,
      success: true,
      appliedMode,
      hdmiLockConfirmed: false,
      adapterName: this.name,
      message:
        command === 'REQUEST_OVERLAY' || command === 'SHOW_ACTIVE_TIMER'
          ? 'Simulated compact countdown overlay rendered (demo canvas).'
          : `Simulated ${appliedMode} display applied.`,
      timestamp,
    };
  }
}
