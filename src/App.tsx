import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import * as ReactNative from 'react-native';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { COLORS } from './constants';
import {
  ActiveSessionScreen,
  CompletedLockedScreen,
  IdleLockedScreen,
  MaintenanceScreen,
  OfflineScreen,
  PairingScreen,
  PausedScreen,
  SetupScreen,
  StartupScreen,
} from './screens';
import { AgentProvider, useAgent } from './state/agent-context';

// react-native-tvos exports `useTVEventHandler`; resolve safely once at module load
// so non-TV runtimes (e.g. web preview) remain unaffected and Rules of Hooks stay clean.
const maybeTVHook = (
  ReactNative as unknown as {
    useTVEventHandler?: (cb: (evt: { eventType?: string }) => void) => void;
  }
).useTVEventHandler;
const tvEventHook = typeof maybeTVHook === 'function' ? maybeTVHook : null;

const TVRemoteShortcutListener: React.FC<{ onOpenMaintenance: () => void }> = ({
  onOpenMaintenance,
}) => {
  if (tvEventHook) {
    return <TVRemoteHookHost useHook={tvEventHook} onOpenMaintenance={onOpenMaintenance} />;
  }
  return null;
};

const TVRemoteHookHost: React.FC<{
  useHook: (cb: (evt: { eventType?: string }) => void) => void;
  onOpenMaintenance: () => void;
}> = ({ useHook, onOpenMaintenance }) => {
  useHook((evt) => {
    if (evt?.eventType === 'menu' || evt?.eventType === 'info') {
      onOpenMaintenance();
    }
  });
  return null;
};

const AgentShell: React.FC = () => {
  useKeepAwake('playarena-tv-agent');

  const { route, displayMode, openMaintenance } = useAgent();
  const isNativeTvCandidate = Platform.OS === 'android' || Platform.OS === 'ios';

  let content: React.ReactNode;
  if (route === 'STARTUP') {
    content = <StartupScreen />;
  } else if (route === 'SETUP') {
    content = <SetupScreen />;
  } else if (route === 'PAIRING') {
    content = <PairingScreen />;
  } else if (route === 'MAINTENANCE') {
    content = <MaintenanceScreen />;
  } else {
    switch (displayMode) {
      case 'ACTIVE':
      case 'ENDING_SOON':
        content = <ActiveSessionScreen />;
        break;
      case 'PAUSED':
        content = <PausedScreen />;
        break;
      case 'COMPLETED_LOCKED':
        content = <CompletedLockedScreen />;
        break;
      case 'IDLE_LOCKED':
        content = <IdleLockedScreen />;
        break;
      case 'UNAVAILABLE_LOCKED':
      default:
        content = <OfflineScreen />;
        break;
    }
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" hidden />
      {isNativeTvCandidate ? (
        <TVRemoteShortcutListener onOpenMaintenance={openMaintenance} />
      ) : null}
      {content}
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AgentProvider>
        <AgentShell />
      </AgentProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
});
