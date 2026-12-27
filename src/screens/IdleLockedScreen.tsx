import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  DemoControlsPanel,
  Icon,
  QrCodeView,
  StatusBadge,
  TopStatusBar,
} from '../components';
import { COLORS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { formatClockTime } from '../core/formatters';
import { useAgent } from '../state/agent-context';

export const IdleLockedScreen: React.FC = () => {
  const { sessionState, capabilities, connectionState } = useAgent();
  const stationName = sessionState.resourceName ?? 'UNASSIGNED STATION';
  const consoleType = sessionState.consoleType ?? 'Gaming Station';
  const isOffline = connectionState === 'OFFLINE' || connectionState === 'RECONNECTING';

  const qr = sessionState.qr;
  const qrUrl = qr?.url ?? sessionState.bookingUrl;
  const isAdminLocked = sessionState.lockState?.mode === 'ADMIN_LOCKED';
  const isAdminUnlocked = sessionState.lockState?.mode === 'ADMIN_UNLOCKED';
  const isCheckIn = !isAdminLocked && qr?.mode === 'SESSION_CHECK_IN';
  const isDenied = isCheckIn && qr?.checkInStatus === 'DENIED';
  const nextBooking = sessionState.nextBooking;
  const activeBooking = sessionState.activeBooking;

  const badgeLabel = isAdminLocked
    ? 'LOCKED BY ADMIN'
    : isAdminUnlocked
      ? 'UNLOCKED BY ADMIN'
      : isCheckIn
        ? isDenied
          ? 'CHECK-IN DENIED • LOCKED'
          : 'SCAN QR TO APPROVE & START'
        : 'STATION LOCKED';

  const badgeTone = isAdminLocked || isDenied
    ? 'red'
    : isAdminUnlocked
      ? 'green'
      : isCheckIn
        ? 'amber'
        : 'cyan';

  const cardTitle = isAdminLocked
    ? 'Station locked by PlayArena staff'
    : isAdminUnlocked
      ? 'Station unlocked & ready'
      : isCheckIn
        ? isDenied
          ? `Check-in denied${qr?.bookingNo ? ` (${qr.bookingNo})` : ''}`
          : `Approve & start${qr?.bookingNo ? ` • ${qr.bookingNo}` : ''}`
        : 'Ready for next session';

  const cardSubtitle = isAdminLocked
    ? sessionState.lockState?.reason ||
      'Please contact PlayArena reception to unlock this station.'
    : isAdminUnlocked
      ? sessionState.lockState?.reason ||
        'PlayArena admin unlocked this station. Have fun playing!'
      : isCheckIn
        ? isDenied
          ? 'This booking was denied on check-in. Please contact PlayArena staff if this is unexpected.'
          : 'Scan the QR code with the phone logged into the booking account. Only the player who booked this slot can approve and start.'
        : 'Ask PlayArena staff to start your session or scan the QR code to book this station.';

  const qrLabel = isCheckIn
    ? `Approve & start${qr?.bookingNo ? ` • ${qr.bookingNo}` : ''}`
    : `Scan to book ${stationName}`;

  const activeSlotLabel = activeBooking
    ? `${activeBooking.gameName ? `${activeBooking.gameName} • ` : ''}${formatClockTime(Date.parse(activeBooking.startAt))} – ${formatClockTime(Date.parse(activeBooking.endAt))}`
    : null;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.ambientGlow,
          isCheckIn && !isDenied && styles.ambientGlowAmber,
          (isAdminLocked || isDenied) && styles.ambientGlowRed,
          isAdminUnlocked && styles.ambientGlowGreen,
        ]}
      />
      <TopStatusBar />

      <View style={styles.body}>
        <View style={styles.mainCol}>
          <View style={styles.badgeRow}>
            <StatusBadge label={badgeLabel} tone={badgeTone} />
            {isOffline ? <StatusBadge label="OFFLINE" tone="red" /> : null}
          </View>

          <Text style={styles.stationName}>{stationName}</Text>
          <View style={styles.consoleRow}>
            <Icon name="gamepad" size={22} color={COLORS.textSecondary} />
            <Text style={styles.consoleLabel}>{consoleType}</Text>
          </View>

          <View
            style={[
              styles.lockCard,
              isCheckIn && !isDenied && styles.lockCardCheckIn,
              (isAdminLocked || isDenied) && styles.lockCardDenied,
              isAdminUnlocked && styles.lockCardUnlocked,
            ]}
          >
            <View
              style={[
                styles.lockIconBox,
                isCheckIn && !isDenied && styles.lockIconBoxAmber,
                (isAdminLocked || isDenied) && styles.lockIconBoxRed,
                isAdminUnlocked && styles.lockIconBoxGreen,
              ]}
            >
              <Icon
                name={
                  isAdminUnlocked
                    ? 'check'
                    : isAdminLocked || isDenied
                      ? 'warning'
                      : 'lock'
                }
                size={28}
                color={
                  isAdminUnlocked
                    ? COLORS.green
                    : isAdminLocked || isDenied
                      ? COLORS.red
                      : isCheckIn
                        ? COLORS.amber
                        : COLORS.cyan
                }
              />
            </View>
            <View style={styles.lockCopy}>
              <Text style={styles.lockTitle}>{cardTitle}</Text>
              <Text style={styles.lockSubtitle}>{cardSubtitle}</Text>
            </View>
          </View>

          {activeSlotLabel && (isCheckIn || isAdminLocked) ? (
            <View style={styles.nextBookingPill}>
              <Icon name="clock" size={15} color={COLORS.amber} />
              <Text style={styles.nextBookingText}>Current slot: {activeSlotLabel}</Text>
            </View>
          ) : null}

          {nextBooking && !isCheckIn ? (
            <View style={styles.nextBookingPill}>
              <Icon name="clock" size={15} color={COLORS.cyan} />
              <Text style={styles.nextBookingText}>
                Next booking: {nextBooking.gameName ?? nextBooking.bookingNo} at{' '}
                {formatClockTime(Date.parse(nextBooking.startAt))}
              </Text>
            </View>
          ) : null}

          {!capabilities.hdmiLockSupported ? (
            <View style={styles.honestNote}>
              <Icon name="shield" size={14} color={COLORS.textMuted} />
              <Text style={styles.honestText}>
                In-app lock display active • External HDMI lock requires dedicated hardware
              </Text>
            </View>
          ) : null}
        </View>

        {qrUrl && !isAdminLocked ? (
          <View style={[styles.qrCol, isCheckIn && !isDenied && styles.qrColHighlight]}>
            <QrCodeView value={qrUrl} size={220} label={qrLabel} />
          </View>
        ) : null}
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
  ambientGlow: {
    position: 'absolute',
    top: -120,
    left: -80,
    width: 680,
    height: 680,
    borderRadius: 340,
    backgroundColor: 'rgba(0, 229, 255, 0.055)',
  },
  ambientGlowAmber: {
    backgroundColor: 'rgba(245, 158, 11, 0.075)',
  },
  ambientGlowRed: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
  },
  ambientGlowGreen: {
    backgroundColor: 'rgba(16, 185, 129, 0.075)',
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: TV_SAFE.paddingX,
    paddingBottom: TV_SAFE.paddingY + 20,
    gap: 48,
  },
  mainCol: {
    flex: 1,
    gap: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stationName: {
    color: COLORS.text,
    fontSize: 78,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  consoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  consoleLabel: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.titleMd,
    fontWeight: '600',
  },
  lockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginTop: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: TV_SAFE.radiusLg,
    padding: 24,
    maxWidth: 660,
  },
  lockCardCheckIn: {
    borderColor: COLORS.amberBorder,
  },
  lockCardDenied: {
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redSoft,
  },
  lockCardUnlocked: {
    borderColor: COLORS.greenBorder,
    backgroundColor: COLORS.greenSoft,
  },
  lockIconBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockIconBoxAmber: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
  },
  lockIconBoxRed: {
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
  },
  lockIconBoxGreen: {
    backgroundColor: COLORS.greenSoft,
    borderColor: COLORS.greenBorder,
  },
  lockCopy: {
    flex: 1,
    gap: 6,
  },
  lockTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  lockSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 16,
    lineHeight: 23,
  },
  nextBookingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  nextBookingText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  honestNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  honestText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  qrCol: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: TV_SAFE.radiusXl,
    padding: 28,
  },
  qrColHighlight: {
    borderColor: COLORS.amberBorder,
  },
});
