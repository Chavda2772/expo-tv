import QRCode from 'qrcode';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { COLORS, TV_SAFE } from '../constants';

interface QrCodeViewProps {
  value: string;
  size?: number;
  label?: string;
}

/**
 * Pure vector SVG QR matrix rendered with `qrcode.create()`.
 * Works identically on Android TV, Apple TV, and Web with zero native modules.
 */
export const QrCodeView: React.FC<QrCodeViewProps> = ({ value, size = 200, label }) => {
  const svgData = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const count = qr.modules.size;
      const data = qr.modules.data;
      const parts: string[] = [];
      for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
          if (data[row * count + col]) {
            parts.push(`M${col},${row}h1v1h-1z`);
          }
        }
      }
      return { count, path: parts.join('') };
    } catch {
      return null;
    }
  }, [value]);

  const quiet = 2;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.card, { width: size + 24, height: size + 24 }]}>
        {svgData ? (
          <Svg
            width={size}
            height={size}
            viewBox={`${-quiet} ${-quiet} ${svgData.count + quiet * 2} ${svgData.count + quiet * 2}`}
          >
            <Rect
              x={-quiet}
              y={-quiet}
              width={svgData.count + quiet * 2}
              height={svgData.count + quiet * 2}
              fill="#FFFFFF"
            />
            <Path d={svgData.path} fill="#060A13" />
          </Svg>
        ) : (
          <Text style={styles.fallback}>QR unavailable</Text>
        )}
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: TV_SAFE.radiusMd,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 8,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  fallback: {
    color: COLORS.bg,
    fontSize: 13,
    fontWeight: '600',
  },
});
