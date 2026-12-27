import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import {
  BrandLogo,
  Icon,
  QrCodeView,
  StatusBadge,
  TVFocusable,
} from '../components';
import { COLORS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { formatCountdown } from '../core/formatters';
import { useAgent } from '../state/agent-context';

export const PairingScreen: React.FC = () => {
  const {
    config,
    pairing,
    pairingError,
    isRequestingPairing,
    demoMode,
    refreshPairingCode,
    submitAdminPairingCode,
    demoCompletePairing,
    exitToSetup,
    openMaintenance,
  } = useAgent();

  const [showAdminInput, setShowAdminInput] = useState(false);
  const [adminCode, setAdminCode] = useState('');

  const [nowMs, setNowMs] = useState(() => Date.now());
  const serverClockOffsetMs = (() => {
    if (!pairing?.serverTime) return 0;
    const srv = Date.parse(pairing.serverTime);
    return Number.isFinite(srv) ? srv - nowMs : 0;
  })();

  useEffect(() => {
    if (!pairing?.expiresAt) {
      return;
    }
    const t = setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);
    return () => clearInterval(t);
  }, [pairing?.expiresAt]);

  const secondsLeft = pairing?.expiresAt
    ? Math.max(0, Math.ceil((Date.parse(pairing.expiresAt) - (nowMs + serverClockOffsetMs)) / 1000))
    : null;

  const rawCode = pairing?.code ?? '------';
  const formattedCode =
    rawCode.length === 6 ? `${rawCode.slice(0, 3)} - ${rawCode.slice(3, 6)}` : rawCode;
  const expired = secondsLeft !== null && secondsLeft <= 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BrandLogo size={42} subtitle="Device Pairing" />
        <View style={styles.headerRight}>
          {demoMode ? <StatusBadge label="DEMO" tone="indigo" /> : null}
          <StatusBadge label="WAITING TO PAIR" tone="cyan" />
          <TVFocusable variant="ghost" onPress={openMaintenance}>
            <Icon name="settings" size={16} color={COLORS.textSecondary} />
          </TVFocusable>
        </View>
      </View>

      <View style={styles.center}>
        <View style={styles.codeSection}>
          <Text style={styles.eyebrow}>PAIR THIS TV IN PLAYARENA</Text>
          <Text style={styles.instructions}>
            Open <Text style={styles.highlight}>Admin → TV Devices → Pair TV</Text> in PlayArena,
            enter the code below, and assign a gaming station (e.g., PS5-01).
          </Text>

          <View style={[styles.codeCard, expired && styles.codeCardExpired]}>
            <Text style={[styles.codeText, expired && { color: COLORS.textMuted }]}>
              {formattedCode}
            </Text>
            <View style={styles.codeFooter}>
              <Icon
                name="clock"
                size={16}
                color={expired ? COLORS.red : COLORS.textSecondary}
              />
              <Text style={[styles.ttlText, expired && { color: COLORS.red }]}>
                {expired
                  ? 'Code expired — refresh to generate a new code'
                  : `Expires in ${formatCountdown(secondsLeft)}`}
              </Text>
            </View>
          </View>

          {pairingError ? (
            <View style={styles.errorBanner}>
              <Icon name="warning" size={16} color={COLORS.amber} />
              <Text style={styles.errorText}>{pairingError}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            {demoMode ? (
              <TVFocusable
                variant="primary"
                hasTVPreferredFocus
                onPress={() => void demoCompletePairing()}
              >
                <Icon name="check" size={18} color={COLORS.bg} />
                <Text style={styles.primaryText}>Simulate Staff Pairing (PS5-01)</Text>
              </TVFocusable>
            ) : null}

            <TVFocusable
              variant={demoMode ? 'secondary' : 'primary'}
              hasTVPreferredFocus={!demoMode}
              disabled={isRequestingPairing}
              onPress={() => void refreshPairingCode()}
            >
              <Icon
                name="refresh"
                size={17}
                color={demoMode ? COLORS.text : COLORS.bg}
              />
              <Text style={demoMode ? styles.secondaryText : styles.primaryText}>
                {isRequestingPairing ? 'Requesting...' : 'New Pairing Code'}
              </Text>
            </TVFocusable>

            <TVFocusable variant="ghost" onPress={() => setShowAdminInput((v) => !v)}>
              <Text style={styles.ghostText}>
                {showAdminInput ? 'Hide Admin Code' : 'Enter Admin Code'}
              </Text>
            </TVFocusable>

            <TVFocusable variant="ghost" onPress={() => void exitToSetup()}>
              <Icon name="arrow-left" size={16} color={COLORS.textSecondary} />
              <Text style={styles.ghostText}>Change Server</Text>
            </TVFocusable>
          </View>

          {showAdminInput ? (
            <View style={styles.adminCodeRow}>
              <TextInput
                value={adminCode}
                onChangeText={setAdminCode}
                placeholder="Enter 6-digit Admin code"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                maxLength={12}
                style={styles.adminInput}
              />
              <TVFocusable
                variant="primary"
                disabled={isRequestingPairing || adminCode.trim().length < 4}
                onPress={() => void submitAdminPairingCode(adminCode)}
              >
                <Icon name="check" size={17} color={COLORS.bg} />
                <Text style={styles.primaryText}>Pair</Text>
              </TVFocusable>
            </View>
          ) : null}
        </View>

        {pairing?.pairingUrl ? (
          <View style={styles.qrSection}>
            <QrCodeView value={pairing.pairingUrl} size={210} label="Staff Pairing Shortcut" />
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={styles.serverLabel}>
          Server: {config?.demoMode ? 'Local Demo Simulator (in-memory)' : config?.serverUrl ?? '—'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingHorizontal: TV_SAFE.paddingX,
    paddingVertical: TV_SAFE.paddingY,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  center: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 48,
    flex: 1,
  },
  codeSection: {
    flex: 1,
    gap: 20,
  },
  eyebrow: {
    color: COLORS.cyan,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2,
  },
  instructions: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.bodyLg,
    lineHeight: 29,
    maxWidth: 680,
  },
  highlight: {
    color: COLORS.text,
    fontWeight: '700',
  },
  codeCard: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.bgElevated,
    borderWidth: 2,
    borderColor: COLORS.cyanBorder,
    borderRadius: TV_SAFE.radiusLg,
    paddingHorizontal: 38,
    paddingVertical: 26,
    gap: 12,
  },
  codeCardExpired: {
    borderColor: COLORS.redBorder,
  },
  codeText: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.codeDisplay,
    fontWeight: '800',
    letterSpacing: 8,
    fontVariant: ['tabular-nums'],
  },
  codeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ttlText: {
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
    borderWidth: 1,
    borderRadius: TV_SAFE.radiusSm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignSelf: 'flex-start',
  },
  errorText: {
    color: COLORS.amber,
    fontSize: 14,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 14,
    marginTop: 6,
  },
  adminCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  adminInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    borderRadius: TV_SAFE.radiusSm,
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 4,
    paddingHorizontal: 18,
    paddingVertical: 12,
    width: 260,
    fontVariant: ['tabular-nums'],
  },
  primaryText: {
    color: COLORS.bg,
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  ghostText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  qrSection: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 14,
  },
  serverLabel: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
});
