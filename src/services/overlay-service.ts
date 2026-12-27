import { NativeModules, Platform } from 'react-native';

import type { TvOverlayPosition } from '../types';

export interface OverlayTimerPayload {
  resourceName: string;
  sessionLabel?: string | null;
  position: TvOverlayPosition;
  endsAtMs: number | null;
  serverTimeMs: number;
  remainingSeconds: number;
  totalDurationSeconds: number;
  warningThresholdSeconds: number;
  paused: boolean;
  offline: boolean;
  bringToFrontOnExpiry: boolean;
}

export interface OverlayServiceStatus {
  supported: boolean;
  permissionGranted: boolean;
  running: boolean;
}

interface NativeOverlayTimerModule {
  canDrawOverlays(): Promise<boolean>;
  isRunning(): Promise<boolean>;
  openOverlaySettings(): Promise<boolean>;
  startOrUpdateOverlay(payload: {
    resourceName: string;
    sessionLabel?: string;
    position: TvOverlayPosition;
    endsAtMs: number;
    serverTimeMs: number;
    remainingSeconds: number;
    totalDurationSeconds: number;
    warningThresholdSeconds: number;
    paused: boolean;
    offline: boolean;
    bringToFrontOnExpiry: boolean;
  }): Promise<boolean>;
  stopOverlay(): Promise<boolean>;
}

function getNativeModule(): NativeOverlayTimerModule | null {
  if (Platform.OS !== 'android') {
    return null;
  }
  const mod = (NativeModules as { OverlayTimerModule?: NativeOverlayTimerModule })
    .OverlayTimerModule;
  return mod ?? null;
}

export function isSystemOverlaySupported(): boolean {
  return getNativeModule() !== null;
}

export async function getOverlayServiceStatus(): Promise<OverlayServiceStatus> {
  const mod = getNativeModule();
  if (!mod) {
    return { supported: false, permissionGranted: false, running: false };
  }
  try {
    const [permissionGranted, running] = await Promise.all([
      mod.canDrawOverlays(),
      mod.isRunning(),
    ]);
    return { supported: true, permissionGranted, running };
  } catch {
    return { supported: true, permissionGranted: false, running: false };
  }
}

export async function openOverlayPermissionSettings(): Promise<boolean> {
  const mod = getNativeModule();
  if (!mod) {
    return false;
  }
  try {
    return await mod.openOverlaySettings();
  } catch {
    return false;
  }
}

export async function startOrUpdateBackgroundOverlay(
  payload: OverlayTimerPayload
): Promise<boolean> {
  const mod = getNativeModule();
  if (!mod) {
    return false;
  }
  try {
    const allowed = await mod.canDrawOverlays();
    if (!allowed) {
      return false;
    }
    return await mod.startOrUpdateOverlay({
      resourceName: payload.resourceName,
      sessionLabel: payload.sessionLabel ?? '',
      position: payload.position,
      endsAtMs: payload.endsAtMs ?? 0,
      serverTimeMs: payload.serverTimeMs,
      remainingSeconds: Math.max(0, Math.round(payload.remainingSeconds)),
      totalDurationSeconds: Math.max(0, Math.round(payload.totalDurationSeconds)),
      warningThresholdSeconds: Math.max(1, Math.round(payload.warningThresholdSeconds)),
      paused: payload.paused,
      offline: payload.offline,
      bringToFrontOnExpiry: payload.bringToFrontOnExpiry,
    });
  } catch {
    return false;
  }
}

export async function stopBackgroundOverlay(): Promise<boolean> {
  const mod = getNativeModule();
  if (!mod) {
    return false;
  }
  try {
    return await mod.stopOverlay();
  } catch {
    return false;
  }
}

export function buildOverlayPayload(input: {
  resourceName: string | null;
  sessionLabel?: string | null;
  position?: TvOverlayPosition | null;
  endsAt?: string | null;
  serverNowMs: number;
  remainingSeconds: number | null;
  totalDurationSeconds: number | null;
  warningThresholdSeconds: number;
  paused: boolean;
  offline: boolean;
  bringToFrontOnExpiry: boolean;
}): OverlayTimerPayload {
  const parsedEnd = input.endsAt ? Date.parse(input.endsAt) : NaN;
  return {
    resourceName: input.resourceName || 'PlayArena',
    sessionLabel: input.sessionLabel ?? null,
    position: input.position ?? 'top-right',
    endsAtMs: Number.isFinite(parsedEnd) ? parsedEnd : null,
    serverTimeMs: input.serverNowMs,
    remainingSeconds: Math.max(0, input.remainingSeconds ?? 0),
    totalDurationSeconds: Math.max(0, input.totalDurationSeconds ?? 0),
    warningThresholdSeconds: Math.max(1, input.warningThresholdSeconds),
    paused: input.paused,
    offline: input.offline,
    bringToFrontOnExpiry: input.bringToFrontOnExpiry,
  };
}
