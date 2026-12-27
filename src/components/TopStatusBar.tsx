import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS, TV_SAFE } from '../constants';
import { formatClockTime } from '../core/formatters';
import { useAgent } from '../state/agent-context';
import { BrandLogo } from './BrandLogo';
import { Icon } from './Icons';
import { StatusBadge, type BadgeTone } from './StatusBadge';
import { TVFocusable } from './TVFocusable';

interface TopStatusBarProps {
  compact?: boolean;
  showDemoButton?: boolean;
}

export const TopStatusBar: React.FC<TopStatusBarProps> = ({
  compact = false,
  showDemoButton = true,
}) => {
  const {
    sessionState,
    connectionState,
    networkConnected,
    serverNowMs,
    demoMode,
    demoDrawerOpen,
    setDemoDrawerOpen,
    openMaintenance,
    identity,
  } = useAgent();

  let connLabel = 'ONLINE';
  let connTone: BadgeTone = 'green';
  if (!networkConnected || connectionState === 'OFFLINE') {
    connLabel = 'OFFLINE';
    connTone = 'red';
  } else if (connectionState === 'RECONNECTING') {
    connLabel = 'RECONNECTING';
    connTone = 'amber';
  } else if (connectionState === 'CONNECTING') {
    connLabel = 'CONNECTING';
    connTone = 'cyan';
  }

  return (
    <View style={[styles.bar, compact && styles.barCompact]}>
      <View style={styles.left}>
        <BrandLogo size={compact ? 30 : 36} subtitle={compact ? undefined : 'Station Agent'} />
        {sessionState.resourceName ? (
          <View style={styles.resourcePill}>
            <Icon name="gamepad" size={16} color={COLORS.cyan} />
            <Text style={styles.resourceText}>{sessionState.resourceName}</Text>
            {sessionState.consoleType ? (
              <Text style={styles.consoleText}>• {sessionState.consoleType}</Text>
            ) : null}
          </View>
        ) : identity ? (
          <StatusBadge label="UNASSIGNED" tone="amber" />
        ) : null}
      </View>

      <View style={styles.right}>
        {demoMode ? <StatusBadge label="DEMO" tone="indigo" /> : null}
        <StatusBadge label={connLabel} tone={connTone} />
        <Text style={styles.clock}>{formatClockTime(serverNowMs)}</Text>

        {demoMode && showDemoButton ? (
          <TVFocusable
            variant="ghost"
            onPress={() => setDemoDrawerOpen(!demoDrawerOpen)}
            accessibilityLabel="Toggle Demo Controls"
          >
            <Icon name="flask" size={16} color={demoDrawerOpen ? COLORS.cyan : COLORS.textSecondary} />
            <Text style={styles.actionText}>{demoDrawerOpen ? 'Hide Sim' : 'Simulate'}</Text>
          </TVFocusable>
        ) : null}

        <TVFocusable
          variant="ghost"
          onPress={openMaintenance}
          accessibilityLabel="Open device diagnostics and maintenance"
        >
          <Icon name="settings" size={16} color={COLORS.textSecondary} />
        </TVFocusable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: TV_SAFE.paddingX,
    paddingTop: TV_SAFE.paddingY,
    paddingBottom: 14,
  },
  barCompact: {
    paddingTop: 22,
    paddingBottom: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    flexShrink: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderStrong,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  resourceText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  consoleText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  clock: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginLeft: 2,
    marginRight: 2,
  },
  actionText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
});
