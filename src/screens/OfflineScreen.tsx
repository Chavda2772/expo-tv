import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  DemoControlsPanel,
  Icon,
  StatusBadge,
  TopStatusBar,
  TVFocusable,
} from '../components';
import { COLORS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { useAgent } from '../state/agent-context';

/**
 * Shown only when the agent has NO valid authoritative snapshot (unavailable/locked).
 * If a confirmed session is already running when connectivity drops, ActiveSessionScreen / PausedScreen
 * keeps rendering the countdown locally with an offline warning banner.
 */
export const OfflineScreen: React.FC = () => {
  const { lastSnapshotError, pendingReportCount, refreshSnapshotNow, openMaintenance } = useAgent();

  return (
    <View style={styles.container}>
      <TopStatusBar />

      <View style={styles.center}>
        <View style={styles.iconBox}>
          <Icon name="wifi-off" size={44} color={COLORS.red} />
        </View>

        <StatusBadge label="OFFLINE • STATION UNAVAILABLE" tone="red" />

        <Text style={styles.title}>Unable to reach PlayArena</Text>
        <Text style={styles.subtitle}>
          No confirmed session state is available yet. For safety, this station stays locked until
          the latest authoritative snapshot is retrieved.
        </Text>

        {lastSnapshotError ? (
          <View style={styles.errBox}>
            <Text style={styles.errText}>{lastSnapshotError}</Text>
          </View>
        ) : null}

        {pendingReportCount > 0 ? (
          <Text style={styles.pending}>
            {pendingReportCount} pending device report(s) queued for reconnect reconciliation
          </Text>
        ) : null}

        <View style={styles.actions}>
          <TVFocusable
            variant="primary"
            hasTVPreferredFocus
            onPress={() => void refreshSnapshotNow()}
          >
            <Icon name="refresh" size={18} color={COLORS.bg} />
            <Text style={styles.primaryText}>Retry Connection</Text>
          </TVFocusable>

          <TVFocusable variant="secondary" onPress={openMaintenance}>
            <Icon name="settings" size={18} color={COLORS.text} />
            <Text style={styles.secondaryText}>Diagnostics</Text>
          </TVFocusable>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: TV_SAFE.paddingX,
    gap: 18,
  },
  iconBox: {
    width: 92,
    height: 92,
    borderRadius: 26,
    backgroundColor: COLORS.redSoft,
    borderWidth: 2,
    borderColor: COLORS.redBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.titleXl,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.bodyLg,
    lineHeight: 28,
    textAlign: 'center',
    maxWidth: 680,
  },
  errBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderStrong,
    borderWidth: 1,
    borderRadius: TV_SAFE.radiusSm,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  errText: {
    color: COLORS.amber,
    fontSize: 14,
    fontWeight: '600',
  },
  pending: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 8,
  },
  primaryText: {
    color: COLORS.bg,
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
});
