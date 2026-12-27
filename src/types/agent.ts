export type AgentPlatform = 'android-tv' | 'apple-tv' | 'web' | 'mobile-preview';

export type ConnectionState = 'IDLE' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'OFFLINE';

export type OperationalStatus =
  | 'BOOTING'
  | 'UNCONFIGURED'
  | 'PAIRING'
  | 'ONLINE'
  | 'DEGRADED'
  | 'OFFLINE'
  | 'MAINTENANCE';

/**
 * Capabilities are reported separately from resource assignment.
 * Standard Android TV / tvOS APKs cannot overlay or lock external HDMI inputs.
 */
export interface DeviceCapabilities {
  fullscreenDisplay: boolean;
  overlay: boolean;
  inputSwitching: boolean;
  lockDisplay: boolean;
  hdmiLockSupported: boolean;
  remoteInputRestriction: boolean;
  mode: 'FULLSCREEN_ONLY' | 'OVERLAY_SIMULATED' | 'HARDWARE_ADAPTER';
  adapterName: string;
  notes: string;
}

export interface DeviceIdentity {
  deviceId: string;
  deviceToken: string;
  deviceName: string;
  fingerprint: string;
  platform: AgentPlatform;
  osVersion: string;
  modelName: string;
  appVersion: string;
}

export interface ResourceAssignment {
  resourceId: string;
  resourceName: string;
  consoleType?: string | null;
  bookingUrl?: string | null;
}

export interface AgentConfig {
  serverUrl: string;
  realtimeUrl: string;
  demoMode: boolean;
  endingSoonThresholdSeconds: number;
  heartbeatIntervalMs: number;
  snapshotRefreshIntervalMs: number;
}

export interface PairingRequest {
  pairingId: string;
  code: string;
  expiresAt: string;
  serverTime: string;
  pairingUrl?: string | null;
}

export interface PairingStatusResponse {
  status: 'PENDING' | 'COMPLETED' | 'EXPIRED';
  deviceId?: string;
  deviceToken?: string;
  resourceId?: string;
  resourceName?: string;
  consoleType?: string | null;
  bookingUrl?: string | null;
  realtimeUrl?: string | null;
}

export type AgentLogLevel = 'info' | 'warn' | 'error';

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  level: AgentLogLevel;
  source: string;
  message: string;
}

export interface PendingDeviceReport {
  id: string;
  event: 'device:applied' | 'device:operation-failed';
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
}
