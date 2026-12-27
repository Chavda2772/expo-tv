import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { COLORS } from '../constants';

interface BrandLogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 44,
  showWordmark = true,
  subtitle,
}) => {
  return (
    <View style={styles.row}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Defs>
          <LinearGradient id="paGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={COLORS.cyan} />
            <Stop offset="100%" stopColor={COLORS.indigo} />
          </LinearGradient>
        </Defs>
        <Circle cx="24" cy="24" r="20" stroke="url(#paGrad)" strokeWidth="4" fill="#0B1326" />
        <Path d="M19.5 15.5L33 24L19.5 32.5V15.5Z" fill="url(#paGrad)" />
      </Svg>
      {showWordmark && (
        <View style={styles.wordmarkBlock}>
          <View style={styles.titleRow}>
            <Text style={[styles.brandPrimary, { fontSize: Math.round(size * 0.56) }]}>
              PLAY
            </Text>
            <Text style={[styles.brandAccent, { fontSize: Math.round(size * 0.56) }]}>
              ARENA
            </Text>
          </View>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  wordmarkBlock: {
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandPrimary: {
    color: COLORS.text,
    fontWeight: '800',
    letterSpacing: 2,
  },
  brandAccent: {
    color: COLORS.cyan,
    fontWeight: '800',
    letterSpacing: 2,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    marginTop: 1,
  },
});
