import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { BrandLogo, StatusBadge } from '../components';
import { COLORS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { useAgent } from '../state/agent-context';

export const StartupScreen: React.FC = () => {
  const { startupMessage, connectionState } = useAgent();

  return (
    <View style={styles.container}>
      <View style={styles.glowOrb} />
      <BrandLogo size={76} subtitle="Station Operation Client" />

      <View style={styles.loaderRow}>
        <ActivityIndicator size="large" color={COLORS.cyan} />
        <Text style={styles.message}>{startupMessage}</Text>
      </View>

      <View style={styles.footer}>
        <StatusBadge
          label={connectionState === 'IDLE' ? 'BOOTING' : connectionState}
          tone="cyan"
        />
        <Text style={styles.hint}>
          PlayArena Next.js owns pricing, bookings, billing & session rules
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: TV_SAFE.paddingX,
    gap: 44,
  },
  glowOrb: {
    position: 'absolute',
    width: 520,
    height: 520,
    borderRadius: 260,
    backgroundColor: 'rgba(0, 229, 255, 0.06)',
  },
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  message: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.bodyLg,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    gap: 14,
  },
  hint: {
    color: COLORS.textMuted,
    fontSize: TYPOGRAPHY.caption,
  },
});
