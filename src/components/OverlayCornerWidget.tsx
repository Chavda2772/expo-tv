import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS, TV_SAFE } from '../constants';
import { formatCountdown } from '../core/formatters';
import { Icon } from './Icons';

interface OverlayCornerWidgetProps {
  resourceName: string;
  remainingSeconds: number | null;
  progress: number;
  endingSoon: boolean;
  offline: boolean;
}

/**
 * Compact corner HUD shown only when an overlay-capable display adapter is active
 * (in Demo Mode this sits over a simulated console canvas to preview future hardware integration).
 */
export const OverlayCornerWidget: React.FC<OverlayCornerWidgetProps> = ({
  resourceName,
  remainingSeconds,
  progress,
  endingSoon,
  offline,
}) => {
  const accent = endingSoon ? COLORS.amber : COLORS.cyan;

  return (
    <View style={[styles.widget, { borderColor: endingSoon ? COLORS.amberBorder : COLORS.cyanBorder }]}>
      <View style={styles.header}>
        <Text style={styles.station}>{resourceName}</Text>
        <View style={styles.statusRow}>
          {offline ? <Icon name="wifi-off" size={14} color={COLORS.red} /> : null}
          <View style={[styles.liveDot, { backgroundColor: accent }]} />
        </View>
      </View>

      <Text style={[styles.timer, { color: endingSoon ? COLORS.amber : COLORS.text }]}>
        {formatCountdown(remainingSeconds)}
      </Text>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`,
              backgroundColor: accent,
            },
          ]}
        />
      </View>

      {endingSoon ? (
        <View style={styles.warningRow}>
          <Icon name="warning" size={13} color={COLORS.amber} />
          <Text style={styles.warningText}>Ending soon — ask staff to extend</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  widget: {
    width: 280,
    backgroundColor: 'rgba(6, 10, 19, 0.88)',
    borderWidth: 2,
    borderRadius: TV_SAFE.radiusMd,
    paddingHorizontal: 18,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.65,
    shadowRadius: 24,
    elevation: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  station: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timer: {
    fontSize: 44,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1.5,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
    overflow: 'hidden',
    marginTop: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  warningText: {
    color: COLORS.amber,
    fontSize: 11,
    fontWeight: '700',
  },
});
