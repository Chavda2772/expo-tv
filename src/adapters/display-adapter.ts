import type {
  DeviceCapabilities,
  DisplayActionOutcome,
  DisplayCommand,
  DisplayMode,
} from '../types';

export interface DisplayAdapterOptions {
  /** Demo/test toggle to simulate a hardware lock failure for verifying staff alerts. */
  simulateLockFailure?: boolean;
}

/**
 * Abstraction for hardware-specific display/control integrations.
 * Standard Android TV / tvOS implementations MUST report overlay and HDMI locking as unsupported
 * until validated on actual TV/vendor/video-controller hardware.
 */
export interface DisplayAdapter {
  readonly name: string;
  getCapabilities(): DeviceCapabilities;
  execute(command: DisplayCommand, options?: DisplayAdapterOptions): Promise<DisplayActionOutcome>;
}

export function commandToDisplayMode(command: DisplayCommand): DisplayMode {
  switch (command) {
    case 'SHOW_IDLE_LOCK':
      return 'IDLE_LOCKED';
    case 'SHOW_ACTIVE_TIMER':
    case 'REQUEST_OVERLAY':
      return 'ACTIVE';
    case 'SHOW_ENDING_SOON':
      return 'ENDING_SOON';
    case 'SHOW_PAUSED':
      return 'PAUSED';
    case 'SHOW_COMPLETED_LOCK':
    case 'SWITCH_INPUT_LOCK':
      return 'COMPLETED_LOCKED';
    case 'SHOW_UNAVAILABLE_LOCK':
      return 'UNAVAILABLE_LOCKED';
  }
}
