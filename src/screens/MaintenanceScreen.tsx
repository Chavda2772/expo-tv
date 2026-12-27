import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  BrandLogo,
  Icon,
  StatusBadge,
  TVFocusable,
} from '../components';
import { COLORS, TV_SAFE, TYPOGRAPHY } from '../constants';
import { formatDisplayModeLabel, formatRelativeTime } from '../core/formatters';
import { useAgent } from '../state/agent-context';

export const MaintenanceScreen: React.FC = () => {
  const {
    config,
    identity,
    sessionState,
    displayMode,
    connectionState,
    capabilities,
    lastOutcome,
    lastSnapshotError,
    lastPingStatus,
    overlayStatus,
    secureTokenStorage,
    pendingReportCount,
    logs,
    demoMode,
    demoOverlayPreview,
    demoSimulateLockFailure,
    demoOffline,
    closeMaintenance,
    refreshSnapshotNow,
    pingServerNow,
    refreshOverlayStatus,
    requestOverlayPermission,
    startTestBackgroundOverlay,
    stopManualBackgroundOverlay,
    resetPairing,
    exitToSetup,
    demoToggleOverlayPreview,
    demoToggleLockFailure,
    demoToggleOffline,
    demoInjectStaleRevision,
    demoInjectDuplicateRevision,
    demoReassignResource,
  } = useAgent();

  const [confirmReset, setConfirmReset] = useState(false);

  const capabilityRows = [
    { label: 'Full-screen In-App Display', supported: capabilities.fullscreenDisplay },
    { label: 'In-App Lock Screen', supported: capabilities.lockDisplay },
    { label: 'Overlay Over External HDMI', supported: capabilities.overlay },
    { label: 'External HDMI Input Switch', supported: capabilities.inputSwitching },
    { label: 'Confirmed HDMI Lock', supported: capabilities.hdmiLockSupported },
    { label: 'Remote Input Restriction', supported: capabilities.remoteInputRestriction },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BrandLogo size={38} subtitle="Authorized Maintenance & Diagnostics" />
        <View style={styles.headerActions}>
          {demoMode ? <StatusBadge label="DEMO MODE" tone="indigo" /> : null}
          <TVFocusable
            variant="primary"
            hasTVPreferredFocus
            onPress={closeMaintenance}
          >
            <Icon name="arrow-left" size={16} color={COLORS.bg} />
            <Text style={styles.primaryText}>Return</Text>
          </TVFocusable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.grid}>
          {/* Device Identity & Sync */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Device & Connection</Text>
            <InfoRow label="Device ID" value={identity?.deviceId ?? 'Unpaired'} />
            <InfoRow label="Assigned Station" value={sessionState.resourceName ?? 'None'} />
            <InfoRow label="Platform" value={identity?.platform ?? 'Detecting'} />
            <InfoRow label="App Version" value={identity?.appVersion ?? '1.0.0'} />
            <InfoRow label="Server URL" value={config?.serverUrl ?? 'Unconfigured'} />
            <InfoRow label="Stream State (SSE)" value={connectionState} />
            <InfoRow label="Display State" value={formatDisplayModeLabel(displayMode)} />
            <InfoRow label="QR Mode" value={sessionState.qr?.mode ?? 'DISABLED'} />
            <InfoRow
              label="Counter Layout"
              value={
                sessionState.displayConfig?.overlayEnabled
                  ? `Overlay (${sessionState.displayConfig.overlayPosition})`
                  : 'Full-screen Timer'
              }
            />
            <InfoRow
              label="Lock Behavior"
              value={sessionState.displayConfig?.lockBehavior ?? 'FULLSCREEN_LOCK'}
            />
            <InfoRow label="Last Ping" value={lastPingStatus ?? 'Not run'} />
            <InfoRow label="Applied Revision" value={sessionState.lastAppliedRevision !== null ? `#${sessionState.lastAppliedRevision}` : 'None'} />
            <InfoRow label="Last Snapshot" value={formatRelativeTime(sessionState.lastSnapshotReceivedAt)} />
            <InfoRow label="Pending Reports" value={String(pendingReportCount)} />
            <InfoRow
              label="Token Storage"
              value={secureTokenStorage ? 'SecureStore (OS Keystore)' : 'AsyncStorage Fallback'}
            />
            {lastSnapshotError ? (
              <Text style={styles.errLine}>Last Error: {lastSnapshotError}</Text>
            ) : null}
          </View>

          {/* Hardware Capabilities Matrix */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Display Adapter Capabilities</Text>
            <Text style={styles.adapterSubtitle}>{capabilities.adapterName}</Text>
            <View style={styles.capList}>
              {capabilityRows.map((row) => (
                <View key={row.label} style={styles.capRow}>
                  <Text style={styles.capLabel}>{row.label}</Text>
                  <StatusBadge
                    label={row.supported ? 'SUPPORTED' : 'UNSUPPORTED'}
                    tone={row.supported ? 'green' : 'neutral'}
                    dot={false}
                  />
                </View>
              ))}
            </View>
            <Text style={styles.notes}>{capabilities.notes}</Text>
            {lastOutcome ? (
              <View style={[styles.outcomeBox, !lastOutcome.success && styles.outcomeFail]}>
                <Text style={styles.outcomeLabel}>
                  Last Action: {lastOutcome.command} ({lastOutcome.success ? 'OK' : lastOutcome.errorCode ?? 'FAIL'})
                </Text>
                <Text style={styles.outcomeMsg}>{lastOutcome.message}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Background App Overlay (Android TV SYSTEM_ALERT_WINDOW + Foreground Service) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Background App Overlay (Android TV)</Text>
          <View style={styles.capList}>
            <View style={styles.capRow}>
              <Text style={styles.capLabel}>Platform Overlay Service</Text>
              <StatusBadge
                label={overlayStatus.supported ? 'AVAILABLE' : 'NATIVE ANDROID ONLY'}
                tone={overlayStatus.supported ? 'green' : 'neutral'}
                dot={false}
              />
            </View>
            <View style={styles.capRow}>
              <Text style={styles.capLabel}>Display Over Other Apps Permission</Text>
              <StatusBadge
                label={overlayStatus.permissionGranted ? 'GRANTED' : 'NOT GRANTED'}
                tone={overlayStatus.permissionGranted ? 'green' : 'amber'}
                dot={false}
              />
            </View>
            <View style={styles.capRow}>
              <Text style={styles.capLabel}>Foreground Timer Service</Text>
              <StatusBadge
                label={overlayStatus.running ? 'RUNNING' : 'STOPPED'}
                tone={overlayStatus.running ? 'cyan' : 'neutral'}
                dot={false}
              />
            </View>
          </View>
          <Text style={styles.notes}>
            Shows a non-focusable floating countdown over other Android TV apps while PlayArena
            runs in the background. Does NOT overlay external PS5/Xbox HDMI inputs. On Android TV
            builds that hide the permission toggle, run:{' '}
            adb shell appops set com.playarena.tvagent SYSTEM_ALERT_WINDOW allow
          </Text>
          <View style={styles.actionRow}>
            <TVFocusable
              variant="secondary"
              disabled={!overlayStatus.supported}
              onPress={() => void requestOverlayPermission()}
            >
              <Icon name="shield" size={16} color={COLORS.amber} />
              <Text style={styles.btnText}>Grant Overlay Permission</Text>
            </TVFocusable>
            <TVFocusable variant="ghost" onPress={() => void refreshOverlayStatus()}>
              <Icon name="refresh" size={16} color={COLORS.textSecondary} />
              <Text style={styles.btnText}>Refresh Status</Text>
            </TVFocusable>
            <TVFocusable
              variant="secondary"
              disabled={!overlayStatus.supported || !overlayStatus.permissionGranted}
              onPress={() => void startTestBackgroundOverlay()}
            >
              <Icon name="tv" size={16} color={COLORS.cyan} />
              <Text style={styles.btnText}>Test Floating Timer</Text>
            </TVFocusable>
            <TVFocusable
              variant="ghost"
              disabled={!overlayStatus.running}
              onPress={() => void stopManualBackgroundOverlay()}
            >
              <Icon name="x" size={16} color={COLORS.textSecondary} />
              <Text style={styles.btnText}>Stop Overlay</Text>
            </TVFocusable>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Maintenance Actions</Text>
          <View style={styles.actionRow}>
            <TVFocusable variant="secondary" onPress={() => void refreshSnapshotNow()}>
              <Icon name="refresh" size={16} color={COLORS.cyan} />
              <Text style={styles.btnText}>Fetch Snapshot Now</Text>
            </TVFocusable>

            <TVFocusable variant="secondary" onPress={() => void pingServerNow()}>
              <Icon name="wifi" size={16} color={COLORS.green} />
              <Text style={styles.btnText}>Ping Server</Text>
            </TVFocusable>

            {!confirmReset ? (
              <TVFocusable variant="danger" onPress={() => setConfirmReset(true)}>
                <Icon name="lock" size={16} color={COLORS.red} />
                <Text style={[styles.btnText, { color: COLORS.red }]}>Reset Pairing</Text>
              </TVFocusable>
            ) : (
              <>
                <TVFocusable
                  variant="danger"
                  onPress={() => {
                    setConfirmReset(false);
                    void resetPairing();
                  }}
                >
                  <Icon name="warning" size={16} color={COLORS.red} />
                  <Text style={[styles.btnText, { color: COLORS.red }]}>
                    Confirm Unpair Device
                  </Text>
                </TVFocusable>
                <TVFocusable variant="ghost" onPress={() => setConfirmReset(false)}>
                  <Text style={styles.btnText}>Cancel</Text>
                </TVFocusable>
              </>
            )}

            <TVFocusable variant="ghost" onPress={() => void exitToSetup()}>
              <Icon name="server" size={16} color={COLORS.textSecondary} />
              <Text style={styles.btnText}>Reconfigure Server</Text>
            </TVFocusable>
          </View>

          {demoMode ? (
            <View style={styles.demoSection}>
              <Text style={styles.demoHeading}>Demo Mode Diagnostics</Text>
              <View style={styles.actionRow}>
                <TVFocusable variant="chip" onPress={demoToggleOverlayPreview}>
                  <Text style={styles.btnText}>
                    Overlay Preview: {demoOverlayPreview ? 'ON' : 'OFF'}
                  </Text>
                </TVFocusable>
                <TVFocusable variant="chip" onPress={demoToggleLockFailure}>
                  <Text style={styles.btnText}>
                    Simulate Lock Failure: {demoSimulateLockFailure ? 'ON' : 'OFF'}
                  </Text>
                </TVFocusable>
                <TVFocusable variant="chip" onPress={demoToggleOffline}>
                  <Text style={styles.btnText}>
                    Network: {demoOffline ? 'OFFLINE' : 'ONLINE'}
                  </Text>
                </TVFocusable>
                <TVFocusable variant="chip" onPress={demoReassignResource}>
                  <Text style={styles.btnText}>Reassign Resource</Text>
                </TVFocusable>
                <TVFocusable variant="chip" onPress={demoInjectStaleRevision}>
                  <Text style={styles.btnText}>Inject Stale Rev</Text>
                </TVFocusable>
                <TVFocusable variant="chip" onPress={demoInjectDuplicateRevision}>
                  <Text style={styles.btnText}>Inject Dup Rev</Text>
                </TVFocusable>
              </View>
            </View>
          ) : null}
        </View>

        {/* Recent Event Log */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent Operational Log</Text>
          {logs.length === 0 ? (
            <Text style={styles.notes}>No events recorded yet.</Text>
          ) : (
            logs.slice(0, 18).map((entry) => (
              <View key={entry.id} style={styles.logRow}>
                <Text
                  style={[
                    styles.logLevel,
                    entry.level === 'error'
                      ? { color: COLORS.red }
                      : entry.level === 'warn'
                        ? { color: COLORS.amber }
                        : { color: COLORS.cyan },
                  ]}
                >
                  {entry.level.toUpperCase()}
                </Text>
                <Text style={styles.logSource}>[{entry.source}]</Text>
                <Text style={styles.logMsg}>{entry.message}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoKey}>{label}</Text>
    <Text style={styles.infoVal} numberOfLines={1}>
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: TV_SAFE.paddingX,
    paddingTop: TV_SAFE.paddingY,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  primaryText: {
    color: COLORS.bg,
    fontSize: 15,
    fontWeight: '800',
  },
  scroll: {
    paddingHorizontal: TV_SAFE.paddingX,
    paddingVertical: 22,
    gap: 20,
    paddingBottom: 48,
  },
  grid: {
    flexDirection: 'row',
    gap: 20,
    flexWrap: 'wrap',
  },
  card: {
    flex: 1,
    minWidth: 340,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: TV_SAFE.radiusMd,
    padding: 20,
    gap: 10,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.titleMd - 4,
    fontWeight: '800',
    marginBottom: 4,
  },
  adapterSubtitle: {
    color: COLORS.cyan,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148,163,184,0.08)',
  },
  infoKey: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  infoVal: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  errLine: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  capList: {
    gap: 8,
  },
  capRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  capLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  notes: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  outcomeBox: {
    marginTop: 8,
    padding: 12,
    borderRadius: TV_SAFE.radiusSm,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  outcomeFail: {
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
  },
  outcomeLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  outcomeMsg: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
  },
  btnText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  demoSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 10,
  },
  demoHeading: {
    color: '#B8A8FF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  logRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148,163,184,0.06)',
  },
  logLevel: {
    width: 48,
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  logSource: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  logMsg: {
    color: COLORS.textSecondary,
    fontSize: 12,
    flex: 1,
  },
});
