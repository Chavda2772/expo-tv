import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { MAX_PENDING_REPORTS, STORAGE_KEYS } from '../constants';
import type {
  AgentConfig,
  AgentSnapshot,
  DeviceIdentity,
  PendingDeviceReport,
  ResourceAssignment,
} from '../types';

async function canUseSecureStore(): Promise<boolean> {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function loadConfig(): Promise<AgentConfig | null> {
  return readJson<AgentConfig>(STORAGE_KEYS.config);
}

export async function saveConfig(config: AgentConfig): Promise<void> {
  await writeJson(STORAGE_KEYS.config, config);
}

export async function clearConfig(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEYS.config);
}

export async function loadOrCreateDeviceFingerprint(): Promise<string> {
  const existing = await AsyncStorage.getItem(STORAGE_KEYS.deviceFingerprint);
  if (existing && existing.trim().length >= 8) {
    return existing;
  }
  const randomPart = `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
  const fingerprint = `tv-${Date.now().toString(36)}-${randomPart}`.slice(0, 36);
  await AsyncStorage.setItem(STORAGE_KEYS.deviceFingerprint, fingerprint);
  return fingerprint;
}

export async function saveDeviceIdentity(identity: DeviceIdentity): Promise<boolean> {
  const { deviceToken, ...nonSecret } = identity;
  await writeJson(STORAGE_KEYS.identity, nonSecret);

  const secureAvailable = await canUseSecureStore();
  if (secureAvailable) {
    try {
      await SecureStore.setItemAsync(STORAGE_KEYS.deviceTokenSecure, deviceToken);
      return true;
    } catch {
      // Fall back to AsyncStorage if platform keystore rejects write
    }
  }
  await AsyncStorage.setItem(STORAGE_KEYS.deviceTokenSecure, deviceToken);
  return false;
}

export async function loadDeviceIdentity(): Promise<DeviceIdentity | null> {
  const nonSecret = await readJson<Omit<DeviceIdentity, 'deviceToken'>>(STORAGE_KEYS.identity);
  if (!nonSecret || !nonSecret.deviceId) {
    return null;
  }

  let deviceToken: string | null = null;
  if (await canUseSecureStore()) {
    try {
      deviceToken = await SecureStore.getItemAsync(STORAGE_KEYS.deviceTokenSecure);
    } catch {
      deviceToken = null;
    }
  }
  if (!deviceToken) {
    deviceToken = await AsyncStorage.getItem(STORAGE_KEYS.deviceTokenSecure);
  }
  if (!deviceToken) {
    return null;
  }

  return { ...nonSecret, deviceToken };
}

export async function clearPairingStorage(): Promise<void> {
  await Promise.allSettled([
    AsyncStorage.removeItem(STORAGE_KEYS.identity),
    AsyncStorage.removeItem(STORAGE_KEYS.assignment),
    AsyncStorage.removeItem(STORAGE_KEYS.lastSnapshot),
    AsyncStorage.removeItem(STORAGE_KEYS.pendingReports),
    AsyncStorage.removeItem(STORAGE_KEYS.deviceTokenSecure),
  ]);
  if (await canUseSecureStore()) {
    try {
      await SecureStore.deleteItemAsync(STORAGE_KEYS.deviceTokenSecure);
    } catch {
      // Ignore cleanup errors on unsupported keystore
    }
  }
}

export async function loadAssignment(): Promise<ResourceAssignment | null> {
  return readJson<ResourceAssignment>(STORAGE_KEYS.assignment);
}

export async function saveAssignment(assignment: ResourceAssignment): Promise<void> {
  await writeJson(STORAGE_KEYS.assignment, assignment);
}

export async function loadLastSnapshot(): Promise<AgentSnapshot | null> {
  return readJson<AgentSnapshot>(STORAGE_KEYS.lastSnapshot);
}

export async function saveLastSnapshot(snapshot: AgentSnapshot): Promise<void> {
  await writeJson(STORAGE_KEYS.lastSnapshot, snapshot);
}

export async function loadPendingReports(): Promise<PendingDeviceReport[]> {
  const list = await readJson<PendingDeviceReport[]>(STORAGE_KEYS.pendingReports);
  return Array.isArray(list) ? list : [];
}

export async function savePendingReports(reports: PendingDeviceReport[]): Promise<void> {
  const bounded = reports.slice(-MAX_PENDING_REPORTS);
  await writeJson(STORAGE_KEYS.pendingReports, bounded);
}
