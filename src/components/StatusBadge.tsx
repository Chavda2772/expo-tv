import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS } from '../constants';

export type BadgeTone = 'neutral' | 'cyan' | 'green' | 'amber' | 'red' | 'indigo';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
}

const TONE_MAP: Record<BadgeTone, { bg: string; border: string; fg: string }> = {
  neutral: { bg: 'rgba(148,163,184,0.12)', border: COLORS.borderStrong, fg: COLORS.textSecondary },
  cyan: { bg: COLORS.cyanSoft, border: COLORS.cyanBorder, fg: COLORS.cyan },
  green: { bg: COLORS.greenSoft, border: COLORS.greenBorder, fg: COLORS.green },
  amber: { bg: COLORS.amberSoft, border: COLORS.amberBorder, fg: COLORS.amber },
  red: { bg: COLORS.redSoft, border: COLORS.redBorder, fg: COLORS.red },
  indigo: { bg: COLORS.indigoSoft, border: 'rgba(124,92,255,0.45)', fg: '#B8A8FF' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = 'neutral',
  dot = true,
}) => {
  const palette = TONE_MAP[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      {dot && <View style={[styles.dot, { backgroundColor: palette.fg }]} />}
      <Text style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
});
