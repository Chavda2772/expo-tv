import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { COLORS, TYPOGRAPHY } from '../constants';
import { formatCountdown } from '../core/formatters';

interface CountdownRingProps {
  remainingSeconds: number | null;
  progress: number;
  size?: number;
  strokeWidth?: number;
  accentColor?: string;
  caption?: string;
  sublabel?: string;
}

export const CountdownRing: React.FC<CountdownRingProps> = ({
  remainingSeconds,
  progress,
  size = 380,
  strokeWidth = 18,
  accentColor = COLORS.cyan,
  caption = 'TIME REMAINING',
  sublabel,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clamped);
  const center = size / 2;

  const formatted = formatCountdown(remainingSeconds);
  const fontSize = formatted.length > 5 ? Math.round(TYPOGRAPHY.timerLarge * (size / 380)) : Math.round(TYPOGRAPHY.timerHero * (size / 380));

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={styles.svg}>
        {/* Outer track */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke="rgba(148, 163, 184, 0.14)"
          strokeWidth={strokeWidth}
          fill="rgba(10, 16, 30, 0.65)"
        />
        {/* Active progress arc */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={accentColor}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          rotation="-90"
          origin={`${center}, ${center}`}
        />
      </Svg>

      <View style={styles.inner}>
        <Text style={[styles.caption, { color: accentColor }]}>{caption}</Text>
        <Text style={[styles.time, { fontSize }]}>{formatted}</Text>
        {sublabel ? <Text style={styles.sublabel}>{sublabel}</Text> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  svg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  inner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  caption: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  time: {
    color: COLORS.text,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: 2,
  },
  sublabel: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '500',
    marginTop: 10,
    textAlign: 'center',
  },
});
