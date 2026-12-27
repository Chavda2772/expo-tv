import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BrandLogo, Icon, StatusBadge, TVFocusable } from '../components';
import { COLORS, ENV_DEFAULTS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { validateServerUrl } from '../core/url-validation';
import { useAgent } from '../state/agent-context';

export const SetupScreen: React.FC = () => {
  const { saveServerSetup, launchDemoMode, openMaintenance } = useAgent();
  const [serverUrl, setServerUrl] = useState(ENV_DEFAULTS.serverUrl || 'http://192.168.1.10:3000');
  const [realtimeUrl, setRealtimeUrl] = useState(ENV_DEFAULTS.realtimeUrl || '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleConnect = async () => {
    const check = validateServerUrl(serverUrl);
    if (!check.valid) {
      setError(check.error ?? 'Invalid server URL');
      return;
    }

    let normalizedRealtime: string | undefined;
    if (realtimeUrl.trim()) {
      const rtCheck = validateServerUrl(realtimeUrl);
      if (!rtCheck.valid) {
        setError(`Realtime URL: ${rtCheck.error ?? 'Invalid URL'}`);
        return;
      }
      normalizedRealtime = rtCheck.normalized;
    }

    setError(null);
    setSubmitting(true);
    try {
      await saveServerSetup(check.normalized, normalizedRealtime);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <BrandLogo size={46} subtitle="Initial Station Setup" />
          <View style={styles.headerRight}>
            <StatusBadge label="UNCONFIGURED" tone="amber" />
            <TVFocusable variant="ghost" onPress={openMaintenance}>
              <Icon name="settings" size={16} color={COLORS.textSecondary} />
            </TVFocusable>
          </View>
        </View>

        <View style={styles.grid}>
          <View style={styles.infoCol}>
            <Text style={styles.title}>Connect this display to PlayArena</Text>
            <Text style={styles.body}>
              Enter the PlayArena server address to obtain a pairing code. Staff will assign
              this screen to a gaming station (e.g., PS5-01) from the Devices dashboard.
            </Text>

            <View style={styles.noteCard}>
              <Icon name="shield" size={20} color={COLORS.cyan} />
              <View style={styles.noteCopy}>
                <Text style={styles.noteTitle}>Operational client only</Text>
                <Text style={styles.noteText}>
                  No payments, pricing, or session controls live on this TV. Standard Android TV
                  and Apple TV apps render full-screen states and do not overlay external HDMI inputs.
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.label}>PLAYARENA SERVER URL (HTTPS / LAN)</Text>
            <TextInput
              value={serverUrl}
              onChangeText={(t) => {
                setServerUrl(t);
                if (error) setError(null);
              }}
              placeholder="https://playarena.example.com"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={styles.input}
            />

            <Text style={[styles.label, { marginTop: 18 }]}>
              REALTIME SOCKET.IO URL (OPTIONAL)
            </Text>
            <TextInput
              value={realtimeUrl}
              onChangeText={setRealtimeUrl}
              placeholder="Defaults to Server URL"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={styles.input}
            />

            {error ? (
              <View style={styles.errorBox}>
                <Icon name="warning" size={16} color={COLORS.red} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.buttonStack}>
              <TVFocusable
                variant="primary"
                hasTVPreferredFocus
                disabled={submitting}
                onPress={() => void handleConnect()}
                style={styles.fullBtn}
              >
                <Icon name="server" size={18} color={COLORS.bg} />
                <Text style={styles.primaryBtnText}>
                  {submitting ? 'Connecting...' : 'Save & Request Pairing Code'}
                </Text>
              </TVFocusable>

              {ENV_DEFAULTS.demoModeEnabled ? (
                <TVFocusable
                  variant="secondary"
                  disabled={submitting}
                  onPress={() => void launchDemoMode()}
                  style={styles.fullBtn}
                >
                  <Icon name="flask" size={18} color={COLORS.indigo} />
                  <Text style={styles.secondaryBtnText}>Launch Local Demo Mode</Text>
                </TVFocusable>
              ) : null}
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: TV_SAFE.paddingX,
    paddingVertical: TV_SAFE.paddingY,
    justifyContent: 'space-between',
    gap: 32,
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
  grid: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 44,
    flexWrap: 'wrap',
  },
  infoCol: {
    flex: 1,
    minWidth: 320,
    gap: 20,
  },
  title: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.titleXl,
    fontWeight: '800',
    lineHeight: 52,
  },
  body: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.bodyLg,
    lineHeight: 29,
  },
  noteCard: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: TV_SAFE.radiusMd,
    padding: 18,
    marginTop: 8,
  },
  noteCopy: {
    flex: 1,
    gap: 4,
  },
  noteTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  noteText: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  formCard: {
    flex: 1,
    minWidth: 360,
    maxWidth: 540,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: TV_SAFE.radiusLg,
    padding: 28,
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    borderRadius: TV_SAFE.radiusSm,
    color: COLORS.text,
    fontSize: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    padding: 12,
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
    borderWidth: 1,
    borderRadius: TV_SAFE.radiusSm,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  buttonStack: {
    marginTop: 24,
    gap: 12,
  },
  fullBtn: {
    width: '100%',
  },
  primaryBtnText: {
    color: COLORS.bg,
    fontSize: 17,
    fontWeight: '800',
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
});
