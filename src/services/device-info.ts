import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { APP_VERSION } from '../constants';
import type { AgentPlatform } from '../types';

export interface HardwareMetadata {
  platform: AgentPlatform;
  isTvHardware: boolean;
  deviceName: string;
  modelName: string;
  osVersion: string;
  appVersion: string;
}

export function detectHardwareMetadata(): HardwareMetadata {
  const isTvHardware = Boolean((Platform as { isTV?: boolean }).isTV);

  let platform: AgentPlatform;
  if (Platform.OS === 'android') {
    platform = isTvHardware ? 'android-tv' : 'mobile-preview';
  } else if (Platform.OS === 'ios') {
    platform = isTvHardware ? 'apple-tv' : 'mobile-preview';
  } else {
    platform = 'web';
  }

  const deviceName = Device.deviceName?.trim() || (isTvHardware ? 'PlayArena TV Display' : 'PlayArena Preview Device');
  const modelName = Device.modelName?.trim() || Device.brand?.trim() || platform;
  const osVersion = Device.osVersion ? `${Device.osName ?? Platform.OS} ${Device.osVersion}` : String(Platform.OS);
  const appVersion = Application.nativeApplicationVersion ?? APP_VERSION;

  return {
    platform,
    isTvHardware,
    deviceName,
    modelName,
    osVersion,
    appVersion,
  };
}
