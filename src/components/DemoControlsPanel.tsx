import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { COLORS, TV_SAFE } from '../constants';
import { useAgent } from '../state/agent-context';
import { Icon } from './Icons';
import { TVFocusable } from './TVFocusable';

/**
 * Remote-navigable bottom drawer shown ONLY in Demo Mode.
 * Exercises every acceptance test scenario from ARCHITECTURE.md section 10.
 */
export const DemoControlsPanel: React.FC = () => {
  const {
    demoMode,
    demoDrawerOpen,
    setDemoDrawerOpen,
    sessionState,
    demoOffline,
    demoOverlayPreview,
    demoSimulateLockFailure,
    demoStartSession,
    demoPauseSession,
    demoResumeSession,
    demoExtendSession,
    demoEndSession,
    demoResetIdle,
    demoReassignResource,
    demoInjectStaleRevision,
    demoInjectDuplicateRevision,
    demoTriggerSync,
    demoToggleOffline,
    demoToggleOverlayPreview,
    demoToggleLockFailure,
  } = useAgent();

  if (!demoMode || !demoDrawerOpen) {
    return null;
  }

  const isActive = sessionState.session?.status === 'ACTIVE';
  const isPaused = sessionState.session?.status === 'PAUSED';

  return (
    <View style={styles.dock}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Icon name="flask" size={16} color={COLORS.indigo} />
          <Text style={styles.title}>DEMO SIMULATOR</Text>
          <Text style={styles.meta}>
            rev {sessionState.revision ?? '-'} • {sessionState.resourceName ?? 'unassigned'}
          </Text>
        </View>
        <TVFocusable variant="ghost" onPress={() => setDemoDrawerOpen(false)}>
          <Icon name="x" size={15} color={COLORS.textSecondary} />
          <Text style={styles.chipText}>Close</Text>
        </TVFocusable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <TVFocusable variant="chip" onPress={() => demoStartSession(3600, 'Standard 60m')}>
          <Icon name="play" size={14} color={COLORS.green} />
          <Text style={styles.chipText}>Start 60m</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={() => demoStartSession(180, 'Ending-Soon 3m')}>
          <Icon name="warning" size={14} color={COLORS.amber} />
          <Text style={styles.chipText}>Start 3m</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={() => demoStartSession(15, 'Expiry Test 15s')}>
          <Icon name="clock" size={14} color={COLORS.red} />
          <Text style={styles.chipText}>Start 15s</Text>
        </TVFocusable>

        {isActive ? (
          <TVFocusable variant="chip" onPress={demoPauseSession}>
            <Icon name="pause" size={14} color={COLORS.amber} />
            <Text style={styles.chipText}>Pause</Text>
          </TVFocusable>
        ) : null}

        {isPaused ? (
          <TVFocusable variant="chip" onPress={demoResumeSession}>
            <Icon name="play" size={14} color={COLORS.green} />
            <Text style={styles.chipText}>Resume</Text>
          </TVFocusable>
        ) : null}

        {(isActive || isPaused) ? (
          <TVFocusable variant="chip" onPress={() => demoExtendSession(900)}>
            <Text style={[styles.chipText, { color: COLORS.cyan }]}>+15 min</Text>
          </TVFocusable>
        ) : null}

        {sessionState.session ? (
          <TVFocusable variant="chip" onPress={demoEndSession}>
            <Icon name="lock" size={14} color={COLORS.red} />
            <Text style={styles.chipText}>End Now</Text>
          </TVFocusable>
        ) : null}

        <TVFocusable variant="chip" onPress={demoResetIdle}>
          <Text style={styles.chipText}>Idle Screen</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={demoToggleOffline}>
          <Icon name={demoOffline ? 'wifi' : 'wifi-off'} size={14} color={demoOffline ? COLORS.green : COLORS.red} />
          <Text style={styles.chipText}>{demoOffline ? 'Reconnect' : 'Go Offline'}</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={demoToggleOverlayPreview}>
          <Icon name="tv" size={14} color={demoOverlayPreview ? COLORS.cyan : COLORS.textSecondary} />
          <Text style={styles.chipText}>{demoOverlayPreview ? 'HUD: On' : 'HUD: Off'}</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={demoToggleLockFailure}>
          <Icon name="shield" size={14} color={demoSimulateLockFailure ? COLORS.red : COLORS.textSecondary} />
          <Text style={styles.chipText}>{demoSimulateLockFailure ? 'Fail Lock: On' : 'Fail Lock: Off'}</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={demoReassignResource}>
          <Icon name="refresh" size={14} color={COLORS.cyan} />
          <Text style={styles.chipText}>Reassign</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={demoInjectStaleRevision}>
          <Text style={styles.chipText}>Stale Rev</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={demoInjectDuplicateRevision}>
          <Text style={styles.chipText}>Dup Rev</Text>
        </TVFocusable>

        <TVFocusable variant="chip" onPress={demoTriggerSync}>
          <Text style={styles.chipText}>Sync Signal</Text>
        </TVFocusable>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: TV_SAFE.paddingX,
    right: TV_SAFE.paddingX,
    bottom: 24,
    backgroundColor: 'rgba(10, 15, 28, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(124, 92, 255, 0.45)',
    borderRadius: TV_SAFE.radiusMd,
    paddingHorizontal: 18,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.7,
    shadowRadius: 24,
    elevation: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    color: '#B8A8FF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  meta: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 16,
  },
  chipText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
});
