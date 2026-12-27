import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CountdownRing,
  DemoControlsPanel,
  Icon,
  StatusBadge,
  TopStatusBar,
} from '../components';
import { COLORS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { useAgent } from '../state/agent-context';

export const PausedScreen: React.FC = () => {
  const { sessionState, remainingSeconds, progress, connectionState } = useAgent();
  const isOffline = connectionState === 'OFFLINE' || connectionState === 'RECONNECTING';

  return (
    <View style={styles.container}>
      <TopStatusBar />

      {isOffline ? (
        <View style={styles.offlineBanner}>
          <Icon name="wifi-off" size={16} color={COLORS.red} />
          <Text style={styles.offlineText}>Offline — holding last confirmed paused balance</Text>
        </View>
      ) : null}

      <View style={styles.center}>
        <CountdownRing
          remainingSeconds={remainingSeconds}
          progress={progress}
          size={360}
          strokeWidth={18}
          accentColor={COLORS.amber}
          caption="TIME FROZEN"
          sublabel="Waiting for staff to resume"
        />

        <View style={styles.infoCol}>
          <StatusBadge label="SESSION PAUSED" tone="amber" />
          <Text style={styles.title}>{sessionState.resourceName ?? 'STATION'}</Text>
          <View style={styles.card}>
            <View style={styles.iconCircle}>
              <Icon name="pause" size={26} color={COLORS.amber} />
            </View>
            <View style={styles.cardCopy}>
              <Text style={styles.cardTitle}>Paused by PlayArena staff</Text>
              <Text style={styles.cardBody}>
                Your remaining time is preserved by the server. Pausing the station display does
                not automatically pause or power off the console.
              </Text>
            </View>
          </View>
        </View>
      </View>

      <DemoControlsPanel />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  offlineBanner: {
    marginHorizontal: TV_SAFE.paddingX,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
    borderWidth: 1,
    borderRadius: TV_SAFE.radiusSm,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  offlineText: {
    color: '#FECACA',
    fontSize: 14,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 64,
    paddingHorizontal: TV_SAFE.paddingX,
    paddingBottom: 40,
  },
  infoCol: {
    alignItems: 'flex-start',
    gap: 16,
    maxWidth: 480,
  },
  title: {
    color: COLORS.text,
    fontSize: 64,
    fontWeight: '900',
    letterSpacing: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: TV_SAFE.radiusLg,
    padding: 22,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCopy: {
    flex: 1,
    gap: 6,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.titleMd - 2,
    fontWeight: '800',
  },
  cardBody: {
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
});
