import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  DemoControlsPanel,
  Icon,
  QrCodeView,
  StatusBadge,
  TopStatusBar,
} from '../components';
import { COLORS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { useAgent } from '../state/agent-context';

export const IdleLockedScreen: React.FC = () => {
  const { sessionState, capabilities, connectionState } = useAgent();
  const stationName = sessionState.resourceName ?? 'UNASSIGNED STATION';
  const consoleType = sessionState.consoleType ?? 'Gaming Station';
  const isOffline = connectionState === 'OFFLINE' || connectionState === 'RECONNECTING';

  return (
    <View style={styles.container}>
      <View style={styles.ambientGlow} />
      <TopStatusBar />

      <View style={styles.body}>
        <View style={styles.mainCol}>
          <View style={styles.badgeRow}>
            <StatusBadge label="STATION LOCKED" tone="cyan" />
            {isOffline ? <StatusBadge label="OFFLINE" tone="red" /> : null}
          </View>

          <Text style={styles.stationName}>{stationName}</Text>
          <View style={styles.consoleRow}>
            <Icon name="gamepad" size={22} color={COLORS.textSecondary} />
            <Text style={styles.consoleLabel}>{consoleType}</Text>
          </View>

          <View style={styles.lockCard}>
            <View style={styles.lockIconBox}>
              <Icon name="lock" size={28} color={COLORS.cyan} />
            </View>
            <View style={styles.lockCopy}>
              <Text style={styles.lockTitle}>Ready for next session</Text>
              <Text style={styles.lockSubtitle}>
                Ask PlayArena staff to start your session or scan the QR code to book this station.
              </Text>
            </View>
          </View>

          {!capabilities.hdmiLockSupported ? (
            <View style={styles.honestNote}>
              <Icon name="shield" size={14} color={COLORS.textMuted} />
              <Text style={styles.honestText}>
                In-app lock display active • External HDMI lock requires dedicated hardware
              </Text>
            </View>
          ) : null}
        </View>

        {sessionState.bookingUrl ? (
          <View style={styles.qrCol}>
            <QrCodeView
              value={sessionState.bookingUrl}
              size={220}
              label={`Scan to book ${stationName}`}
            />
          </View>
        ) : null}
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
  ambientGlow: {
    position: 'absolute',
    top: -120,
    left: -80,
    width: 680,
    height: 680,
    borderRadius: 340,
    backgroundColor: 'rgba(0, 229, 255, 0.055)',
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: TV_SAFE.paddingX,
    paddingBottom: TV_SAFE.paddingY + 20,
    gap: 48,
  },
  mainCol: {
    flex: 1,
    gap: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stationName: {
    color: COLORS.text,
    fontSize: 78,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  consoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  consoleLabel: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.titleMd,
    fontWeight: '600',
  },
  lockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginTop: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: TV_SAFE.radiusLg,
    padding: 24,
    maxWidth: 660,
  },
  lockIconBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockCopy: {
    flex: 1,
    gap: 6,
  },
  lockTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  lockSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 16,
    lineHeight: 23,
  },
  honestNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  honestText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  qrCol: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: TV_SAFE.radiusXl,
    padding: 28,
  },
});
