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

export const CompletedLockedScreen: React.FC = () => {
  const { sessionState, lastOutcome, capabilities } = useAgent();
  const lockActionFailed = lastOutcome?.success === false;
  const stationName = sessionState.resourceName ?? 'STATION';

  return (
    <View style={styles.container}>
      <View style={styles.redGlow} />
      <TopStatusBar />

      <View style={styles.body}>
        <View style={styles.left}>
          <View style={styles.lockHero}>
            <Icon name="lock" size={44} color={COLORS.red} />
          </View>

          <StatusBadge
            label={lockActionFailed ? 'LOCK ACTION FAILED' : 'SESSION COMPLETED • LOCKED'}
            tone="red"
          />

          <Text style={styles.heading}>Time&apos;s Up</Text>
          <Text style={styles.subheading}>
            {stationName} session has ended. Please visit the PlayArena counter to extend, book
            another slot, or wrap up.
          </Text>

          <View
            style={[
              styles.outcomeCard,
              lockActionFailed ? styles.outcomeFail : styles.outcomeNeutral,
            ]}
          >
            <Icon
              name={lockActionFailed ? 'warning' : 'shield'}
              size={18}
              color={lockActionFailed ? COLORS.red : COLORS.textSecondary}
            />
            <View style={styles.outcomeCopy}>
              <Text style={[styles.outcomeTitle, lockActionFailed && { color: COLORS.red }]}>
                {lockActionFailed
                  ? 'Hardware lock failed — staff notified'
                  : capabilities.hdmiLockSupported
                    ? 'Display lock active'
                    : 'In-app lock active (external HDMI unverified)'}
              </Text>
              <Text style={styles.outcomeText}>
                {lastOutcome?.message ??
                  'Standard TV agent displays its own lock screen; manual enforcement is required if a console HDMI input is active.'}
              </Text>
            </View>
          </View>
        </View>

        {sessionState.bookingUrl ? (
          <View style={styles.qrBox}>
            <QrCodeView
              value={sessionState.bookingUrl}
              size={200}
              label={`Rebook ${stationName}`}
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
  redGlow: {
    position: 'absolute',
    top: -100,
    left: -100,
    width: 660,
    height: 660,
    borderRadius: 330,
    backgroundColor: 'rgba(239, 68, 68, 0.09)',
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: TV_SAFE.paddingX,
    paddingBottom: 40,
    gap: 48,
  },
  left: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 18,
  },
  lockHero: {
    width: 86,
    height: 86,
    borderRadius: 24,
    backgroundColor: COLORS.redSoft,
    borderWidth: 2,
    borderColor: COLORS.redBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    color: COLORS.text,
    fontSize: 78,
    fontWeight: '900',
    letterSpacing: 1,
  },
  subheading: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.bodyLg + 2,
    lineHeight: 32,
    maxWidth: 640,
  },
  outcomeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    borderWidth: 1,
    borderRadius: TV_SAFE.radiusMd,
    padding: 18,
    maxWidth: 660,
    marginTop: 6,
  },
  outcomeNeutral: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderStrong,
  },
  outcomeFail: {
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
  },
  outcomeCopy: {
    flex: 1,
    gap: 4,
  },
  outcomeTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  outcomeText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  qrBox: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: TV_SAFE.radiusXl,
    padding: 28,
  },
});
