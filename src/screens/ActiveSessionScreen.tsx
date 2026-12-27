import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import {
  CountdownRing,
  DemoControlsPanel,
  Icon,
  OverlayCornerWidget,
  StatusBadge,
  TopStatusBar,
} from '../components';
import { COLORS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { formatClockTime } from '../core/formatters';
import { useAgent } from '../state/agent-context';

export const ActiveSessionScreen: React.FC = () => {
  const {
    sessionState,
    displayMode,
    remainingSeconds,
    progress,
    capabilities,
    connectionState,
    networkConnected,
  } = useAgent();

  const isEndingSoon = displayMode === 'ENDING_SOON';
  const isOffline = !networkConnected || connectionState === 'OFFLINE' || connectionState === 'RECONNECTING';
  const [pulseAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!isEndingSoon) {
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isEndingSoon, pulseAnim]);

  const accent = isEndingSoon ? COLORS.amber : COLORS.cyan;
  const endsAtMs = sessionState.session?.endsAt ? Date.parse(sessionState.session.endsAt) : null;
  const endsAtLabel = endsAtMs && Number.isFinite(endsAtMs) ? `Ends at ${formatClockTime(endsAtMs)}` : undefined;

  // Simulated overlay HUD preview (Demo mode only — clearly labeled!)
  if (capabilities.overlay) {
    return (
      <View style={styles.container}>
        <View style={styles.demoConsoleCanvas}>
          <Text style={styles.demoCanvasWatermark}>DEMO CONSOLE VIDEO CANVAS</Text>
          <Text style={styles.demoCanvasSub}>
            Preview of compact corner countdown overlay for future hardware-supported setups.
          </Text>
          <Text style={styles.demoCanvasNote}>
            Standard Android TV / Apple TV APKs cannot draw over external PS5/Xbox HDMI inputs.
          </Text>
        </View>

        <View style={styles.overlayTopBar}>
          <TopStatusBar compact />
        </View>

        <View style={styles.cornerOverlayPos}>
          <OverlayCornerWidget
            resourceName={sessionState.resourceName ?? 'STATION'}
            remainingSeconds={remainingSeconds}
            progress={progress}
            endingSoon={isEndingSoon}
            offline={isOffline}
          />
        </View>

        <DemoControlsPanel />
      </View>
    );
  }

  const borderOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.18, 0.85],
  });

  return (
    <View style={styles.container}>
      {isEndingSoon ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.warningFrame, { opacity: borderOpacity }]}
        />
      ) : null}

      <TopStatusBar />

      {isOffline ? (
        <View style={styles.offlineBanner}>
          <Icon name="wifi-off" size={16} color={COLORS.red} />
          <Text style={styles.offlineBannerText}>
            Connection lost — continuing last confirmed countdown locally. Extensions unavailable until reconnected.
          </Text>
        </View>
      ) : null}

      {isEndingSoon ? (
        <View style={styles.endingBanner}>
          <Icon name="warning" size={20} color={COLORS.amber} />
          <Text style={styles.endingBannerText}>
            SESSION ENDING SOON — Contact PlayArena staff to extend your time
          </Text>
        </View>
      ) : null}

      <View style={styles.center}>
        <CountdownRing
          remainingSeconds={remainingSeconds}
          progress={progress}
          size={390}
          strokeWidth={20}
          accentColor={accent}
          caption={isEndingSoon ? 'ENDING SOON' : 'SESSION ACTIVE'}
          sublabel={endsAtLabel}
        />

        <View style={styles.metaColumn}>
          <StatusBadge
            label={isEndingSoon ? 'ENDING SOON' : 'ACTIVE'}
            tone={isEndingSoon ? 'amber' : 'green'}
          />
          <Text style={styles.stationTitle}>{sessionState.resourceName ?? 'STATION'}</Text>
          {sessionState.session?.label ? (
            <Text style={styles.sessionLabel}>{sessionState.session.label}</Text>
          ) : null}

          <View style={styles.detailCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Session ID</Text>
              <Text style={styles.detailVal}>{sessionState.session?.id ?? '—'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>State Revision</Text>
              <Text style={styles.detailVal}>#{sessionState.revision ?? '—'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Display Mode</Text>
              <Text style={styles.detailVal}>Full-screen Timer (In-App)</Text>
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
  warningFrame: {
    position: 'absolute',
    inset: 0,
    borderWidth: 8,
    borderColor: COLORS.amber,
  },
  offlineBanner: {
    marginHorizontal: TV_SAFE.paddingX,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
    borderWidth: 1,
    borderRadius: TV_SAFE.radiusSm,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  offlineBannerText: {
    color: '#FECACA',
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  endingBanner: {
    marginHorizontal: TV_SAFE.paddingX,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
    borderWidth: 1.5,
    borderRadius: TV_SAFE.radiusSm,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  endingBannerText: {
    color: COLORS.amber,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  center: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 72,
    paddingHorizontal: TV_SAFE.paddingX,
    paddingBottom: 40,
  },
  metaColumn: {
    alignItems: 'flex-start',
    gap: 14,
    maxWidth: 440,
  },
  stationTitle: {
    color: COLORS.text,
    fontSize: 64,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sessionLabel: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.titleMd,
    fontWeight: '600',
  },
  detailCard: {
    width: 360,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: TV_SAFE.radiusMd,
    padding: 18,
    gap: 12,
    marginTop: 10,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailKey: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  detailVal: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  demoConsoleCanvas: {
    flex: 1,
    backgroundColor: '#0D172B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 80,
    gap: 12,
  },
  demoCanvasWatermark: {
    color: 'rgba(148, 163, 184, 0.30)',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 4,
    textAlign: 'center',
  },
  demoCanvasSub: {
    color: COLORS.textSecondary,
    fontSize: 18,
    textAlign: 'center',
  },
  demoCanvasNote: {
    color: COLORS.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },
  overlayTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  cornerOverlayPos: {
    position: 'absolute',
    top: 86,
    right: TV_SAFE.paddingX,
  },
});
