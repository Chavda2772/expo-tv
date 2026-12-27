import * as Network from 'expo-network';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  SimulatedOverlayDisplayAdapter,
  StandardTvDisplayAdapter,
  type DisplayAdapter,
} from '../adapters';
import {
  DEFAULT_ENDING_SOON_THRESHOLD_SECONDS,
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_PAIRING_POLL_INTERVAL_MS,
  DEFAULT_SNAPSHOT_REFRESH_INTERVAL_MS,
  ENV_DEFAULTS,
  MAX_LOG_ENTRIES,
  MAX_PENDING_REPORTS,
} from '../constants';
import {
  applySnapshot,
  computeRemainingSeconds,
  createInitialSessionState,
  deriveDisplayMode,
  isPlayArenaSnapshot,
  makeEventId,
  monotonicNow,
  normalizePlayArenaSnapshot,
  shouldFetchSnapshotForNotification,
  type PlayArenaPendingCommand,
} from '../core';
import {
  DemoController,
  PlayArenaApiClient,
  PlayArenaRealtimeClient,
  buildOverlayPayload,
  clearConfig,
  clearPairingStorage,
  detectHardwareMetadata,
  getOverlayServiceStatus,
  loadConfig,
  loadDeviceIdentity,
  loadLastSnapshot,
  loadOrCreateDeviceFingerprint,
  loadPendingReports,
  openOverlayPermissionSettings,
  saveAssignment,
  saveConfig,
  saveDeviceIdentity,
  saveLastSnapshot,
  savePendingReports,
  startOrUpdateBackgroundOverlay,
  stopBackgroundOverlay,
  type OverlayServiceStatus,
} from '../services';
import type {
  AgentConfig,
  AgentLogEntry,
  AgentLogLevel,
  AgentSnapshot,
  ConnectionState,
  DeviceAppliedPayload,
  DeviceCapabilities,
  DeviceHeartbeatPayload,
  DeviceIdentity,
  DeviceOperationFailedPayload,
  DisplayActionOutcome,
  DisplayCommand,
  DisplayMode,
  OperationalStatus,
  PairingRequest,
  PendingDeviceReport,
  SessionEngineState,
} from '../types';
import { useMonotonicCountdown } from './use-monotonic-countdown';

export type AgentRoute =
  | 'STARTUP'
  | 'SETUP'
  | 'PAIRING'
  | 'STATION'
  | 'MAINTENANCE';

interface AgentContextValue {
  route: AgentRoute;
  startupMessage: string;
  config: AgentConfig | null;
  identity: DeviceIdentity | null;
  pairing: PairingRequest | null;
  pairingError: string | null;
  isRequestingPairing: boolean;
  connectionState: ConnectionState;
  networkConnected: boolean;
  sessionState: SessionEngineState;
  displayMode: DisplayMode;
  remainingSeconds: number | null;
  serverNowMs: number;
  progress: number;
  capabilities: DeviceCapabilities;
  lastOutcome: DisplayActionOutcome | null;
  lastSnapshotError: string | null;
  lastPingStatus: string | null;
  overlayStatus: OverlayServiceStatus;
  secureTokenStorage: boolean;
  pendingReportCount: number;
  logs: AgentLogEntry[];
  operationalStatus: OperationalStatus;
  demoMode: boolean;
  demoOverlayPreview: boolean;
  demoSimulateLockFailure: boolean;
  demoOffline: boolean;
  demoDrawerOpen: boolean;

  // Navigation & Setup actions
  saveServerSetup: (serverUrl: string, realtimeUrl?: string) => Promise<void>;
  launchDemoMode: () => Promise<void>;
  refreshPairingCode: () => Promise<void>;
  submitAdminPairingCode: (code: string) => Promise<void>;
  openMaintenance: () => void;
  closeMaintenance: () => void;
  setDemoDrawerOpen: (open: boolean) => void;
  refreshSnapshotNow: () => Promise<void>;
  pingServerNow: () => Promise<void>;
  refreshOverlayStatus: () => Promise<void>;
  requestOverlayPermission: () => Promise<void>;
  startTestBackgroundOverlay: () => Promise<void>;
  stopManualBackgroundOverlay: () => Promise<void>;
  resetPairing: () => Promise<void>;
  exitToSetup: () => Promise<void>;

  // Demo simulator controls
  demoCompletePairing: () => Promise<void>;
  demoStartSession: (durationSeconds: number, label?: string) => void;
  demoPauseSession: () => void;
  demoResumeSession: () => void;
  demoExtendSession: (addSeconds: number) => void;
  demoEndSession: () => void;
  demoResetIdle: () => void;
  demoReassignResource: () => void;
  demoInjectStaleRevision: () => void;
  demoInjectDuplicateRevision: () => void;
  demoTriggerSync: () => void;
  demoToggleOffline: () => void;
  demoToggleOverlayPreview: () => void;
  demoToggleLockFailure: () => void;
}

const AgentContext = createContext<AgentContextValue | null>(null);

function modeToCommand(mode: DisplayMode, overlayCapable: boolean): DisplayCommand {
  switch (mode) {
    case 'IDLE_LOCKED':
      return 'SHOW_IDLE_LOCK';
    case 'ACTIVE':
      return overlayCapable ? 'REQUEST_OVERLAY' : 'SHOW_ACTIVE_TIMER';
    case 'ENDING_SOON':
      return 'SHOW_ENDING_SOON';
    case 'PAUSED':
      return 'SHOW_PAUSED';
    case 'COMPLETED_LOCKED':
      return 'SHOW_COMPLETED_LOCK';
    case 'UNAVAILABLE_LOCKED':
      return 'SHOW_UNAVAILABLE_LOCK';
  }
}

export const AgentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AgentRoute>('STARTUP');
  const [startupMessage, setStartupMessage] = useState('Initializing PlayArena TV Agent...');
  const [config, setConfig] = useState<AgentConfig | null>(null);
  const [identity, setIdentity] = useState<DeviceIdentity | null>(null);
  const [pairing, setPairing] = useState<PairingRequest | null>(null);
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [isRequestingPairing, setIsRequestingPairing] = useState(false);
  const [connectionState, setConnectionState] = useState<ConnectionState>('IDLE');
  const [networkConnected, setNetworkConnected] = useState(true);
  const [sessionState, setSessionState] = useState<SessionEngineState>(() =>
    createInitialSessionState()
  );
  const [lastOutcome, setLastOutcome] = useState<DisplayActionOutcome | null>(null);
  const [lastSnapshotError, setLastSnapshotError] = useState<string | null>(null);
  const [lastPingStatus, setLastPingStatus] = useState<string | null>(null);
  const [overlayStatus, setOverlayStatus] = useState<OverlayServiceStatus>({
    supported: false,
    permissionGranted: false,
    running: false,
  });
  const [secureTokenStorage, setSecureTokenStorage] = useState(true);
  const [pendingReports, setPendingReports] = useState<PendingDeviceReport[]>([]);
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [demoOverlayPreview, setDemoOverlayPreview] = useState(false);
  const [demoSimulateLockFailure, setDemoSimulateLockFailure] = useState(false);
  const [demoOffline, setDemoOffline] = useState(false);
  const [demoDrawerOpen, setDemoDrawerOpen] = useState(false);

  const hardware = useMemo(() => detectHardwareMetadata(), []);
  const standardAdapter = useMemo(() => new StandardTvDisplayAdapter(), []);
  const simulatedOverlayAdapter = useMemo(() => new SimulatedOverlayDisplayAdapter(), []);
  const demoController = useMemo(() => new DemoController(), []);
  const realtimeClient = useMemo(() => new PlayArenaRealtimeClient(), []);

  const demoMode = Boolean(config?.demoMode);
  const activeAdapter: DisplayAdapter =
    demoMode && demoOverlayPreview ? simulatedOverlayAdapter : standardAdapter;
  const capabilities = useMemo(() => activeAdapter.getCapabilities(), [activeAdapter]);

  // Refs for stable callbacks across timers & socket listeners
  const routeRef = useRef<AgentRoute>(route);
  const returnRouteRef = useRef<AgentRoute>('STATION');
  const configRef = useRef<AgentConfig | null>(config);
  const identityRef = useRef<DeviceIdentity | null>(identity);
  const sessionStateRef = useRef<SessionEngineState>(sessionState);
  const connectionStateRef = useRef<ConnectionState>(connectionState);
  const adapterRef = useRef<DisplayAdapter>(activeAdapter);
  const pendingReportsRef = useRef<PendingDeviceReport[]>(pendingReports);
  const demoOverlayRef = useRef(demoOverlayPreview);
  const demoLockFailRef = useRef(demoSimulateLockFailure);
  const demoOfflineRef = useRef(demoOffline);
  const lastReportedKeyRef = useRef<string | null>(null);
  const fingerprintRef = useRef<string>('tv-init');
  const snapshotSeqRef = useRef<number>(0);
  const bootMonotonicRef = useRef<number>(0);
  const ackedCommandIdsRef = useRef<Set<string>>(new Set());
  const requestNewPairingRef = useRef<((cfg: AgentConfig) => Promise<void>) | null>(null);
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');
  const manualOverlayPinnedRef = useRef<boolean>(false);
  const pairingPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const snapshotPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    routeRef.current = route;
    configRef.current = config;
    identityRef.current = identity;
    sessionStateRef.current = sessionState;
    connectionStateRef.current = connectionState;
    adapterRef.current = activeAdapter;
    pendingReportsRef.current = pendingReports;
    demoOverlayRef.current = demoOverlayPreview;
    demoLockFailRef.current = demoSimulateLockFailure;
    demoOfflineRef.current = demoOffline;
  }, [
    activeAdapter,
    config,
    connectionState,
    demoOffline,
    demoOverlayPreview,
    demoSimulateLockFailure,
    identity,
    pendingReports,
    route,
    sessionState,
  ]);

  const countdown = useMonotonicCountdown(sessionState);
  const displayMode = deriveDisplayMode(sessionState, countdown.remainingSeconds);

  const pushLog = useCallback((level: AgentLogLevel, source: string, message: string) => {
    const entry: AgentLogEntry = {
      id: makeEventId('log'),
      timestamp: new Date().toISOString(),
      level,
      source,
      message,
    };
    setLogs((prev) => [entry, ...prev].slice(0, MAX_LOG_ENTRIES));
  }, []);

  const stopPairingPoll = useCallback(() => {
    if (pairingPollRef.current) {
      clearInterval(pairingPollRef.current);
      pairingPollRef.current = null;
    }
  }, []);

  const stopOperationalTimers = useCallback(() => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
    if (snapshotPollRef.current) {
      clearInterval(snapshotPollRef.current);
      snapshotPollRef.current = null;
    }
  }, []);

  const queuePendingReport = useCallback(
    async (event: 'device:applied' | 'device:operation-failed', payload: Record<string, unknown>) => {
      const next: PendingDeviceReport[] = [
        ...pendingReportsRef.current,
        {
          id: String(payload.eventId ?? makeEventId('rpt')),
          event,
          payload,
          createdAt: new Date().toISOString(),
          attempts: 0,
        },
      ].slice(-MAX_PENDING_REPORTS);
      pendingReportsRef.current = next;
      setPendingReports(next);
      await savePendingReports(next);
    },
    []
  );

  const dispatchReport = useCallback(
    async (
      event: 'device:applied' | 'device:operation-failed',
      payload: DeviceAppliedPayload | DeviceOperationFailedPayload
    ) => {
      const cfg = configRef.current;
      const id = identityRef.current;
      if (!cfg || !id) return;

      if (cfg.demoMode) {
        if (demoOfflineRef.current) {
          await queuePendingReport(event, payload as unknown as Record<string, unknown>);
          pushLog('warn', 'outbox', `Offline — queued ${event} (rev ${payload.revision ?? 'none'})`);
        } else {
          pushLog('info', 'demo-tx', `Reported ${event} (rev ${payload.revision ?? 'none'})`);
        }
        return;
      }

      // PlayArena records device outcomes via POST /api/tv/device/events
      try {
        const api = new PlayArenaApiClient(cfg.serverUrl);
        if (event === 'device:applied') {
          await api.postApplied(id.deviceToken, payload as DeviceAppliedPayload);
        } else {
          await api.postOperationFailed(id.deviceToken, payload as DeviceOperationFailedPayload);
        }
      } catch {
        await queuePendingReport(event, payload as unknown as Record<string, unknown>);
        pushLog('warn', 'outbox', `Queued unsent ${event} report for reconnect reconciliation`);
      }
    },
    [pushLog, queuePendingReport]
  );

  const flushPendingReports = useCallback(async () => {
    const cfg = configRef.current;
    const id = identityRef.current;
    const currentQueue = pendingReportsRef.current;
    if (!cfg || !id || currentQueue.length === 0) return;

    if (cfg.demoMode) {
      if (demoOfflineRef.current) return;
      const count = currentQueue.length;
      pendingReportsRef.current = [];
      setPendingReports([]);
      await savePendingReports([]);
      pushLog('info', 'outbox', `Reconciled ${count} queued device report(s) on reconnect`);
      return;
    }

    const remaining: PendingDeviceReport[] = [];
    const api = new PlayArenaApiClient(cfg.serverUrl);

    for (const item of currentQueue) {
      try {
        if (item.event === 'device:applied') {
          await api.postApplied(
            id.deviceToken,
            item.payload as unknown as DeviceAppliedPayload
          );
        } else {
          await api.postOperationFailed(
            id.deviceToken,
            item.payload as unknown as DeviceOperationFailedPayload
          );
        }
      } catch {
        if (item.attempts < 5) {
          remaining.push({ ...item, attempts: item.attempts + 1 });
        }
      }
    }

    pendingReportsRef.current = remaining;
    setPendingReports(remaining);
    await savePendingReports(remaining);

    if (currentQueue.length > remaining.length) {
      pushLog(
        'info',
        'outbox',
        `Reconciled ${currentQueue.length - remaining.length} pending report(s)`
      );
    }
  }, [pushLog]);

  const executeDisplayAction = useCallback(
    async (mode: DisplayMode, stateForReport: SessionEngineState): Promise<DisplayActionOutcome> => {
      const adapter = adapterRef.current;
      const caps = adapter.getCapabilities();
      const command = modeToCommand(mode, caps.overlay);
      const outcome = await adapter.execute(command, {
        simulateLockFailure: configRef.current?.demoMode ? demoLockFailRef.current : false,
      });

      setLastOutcome(outcome);

      const reportKey = `${stateForReport.resourceId ?? 'none'}:${stateForReport.revision ?? 'none'}:${mode}:${command}:${outcome.success}`;
      if (lastReportedKeyRef.current === reportKey) {
        return outcome;
      }
      lastReportedKeyRef.current = reportKey;

      const id = identityRef.current;
      if (!id) return outcome;

      if (outcome.success && outcome.supported) {
        const appliedPayload: DeviceAppliedPayload = {
          eventId: makeEventId('applied'),
          deviceId: id.deviceId,
          resourceId: stateForReport.resourceId,
          sessionId: stateForReport.session?.id ?? null,
          revision: stateForReport.revision,
          command: outcome.command,
          appliedDisplayMode: outcome.appliedMode,
          supported: outcome.supported,
          hdmiLockConfirmed: outcome.hdmiLockConfirmed,
          adapterName: outcome.adapterName,
          message: outcome.message,
          timestamp: outcome.timestamp,
        };
        await dispatchReport('device:applied', appliedPayload);
      } else {
        const failPayload: DeviceOperationFailedPayload = {
          eventId: makeEventId('opfail'),
          deviceId: id.deviceId,
          resourceId: stateForReport.resourceId,
          sessionId: stateForReport.session?.id ?? null,
          revision: stateForReport.revision,
          command: outcome.command,
          errorCode: outcome.errorCode ?? 'ACTION_FAILED',
          message: outcome.message,
          supported: outcome.supported,
          hdmiLockConfirmed: outcome.hdmiLockConfirmed,
          adapterName: outcome.adapterName,
          timestamp: outcome.timestamp,
        };
        pushLog('warn', 'adapter', `${outcome.errorCode ?? 'FAILED'}: ${outcome.message}`);
        await dispatchReport('device:operation-failed', failPayload);
      }

      return outcome;
    },
    [dispatchReport, pushLog]
  );

  const applyIncomingSnapshot = useCallback(
    async (snapshot: AgentSnapshot, source: string) => {
      const result = applySnapshot(sessionStateRef.current, snapshot, monotonicNow());
      if (!result.applied) {
        pushLog(
          result.reason === 'INVALID_SNAPSHOT' ? 'error' : 'info',
          source,
          `Skipped snapshot (${result.reason}, rev ${snapshot.revision})`
        );
        return false;
      }

      sessionStateRef.current = result.state;
      setSessionState(result.state);
      setLastSnapshotError(null);
      await saveLastSnapshot(snapshot);
      await saveAssignment({
        resourceId: snapshot.resourceId,
        resourceName: snapshot.resourceName,
        consoleType: snapshot.consoleType ?? null,
        bookingUrl: snapshot.bookingUrl ?? null,
      });

      if (result.reason === 'RESOURCE_REASSIGNED') {
        lastReportedKeyRef.current = null;
        pushLog(
          'warn',
          source,
          `Resource reassigned -> ${snapshot.resourceName} (rev ${snapshot.revision}); cleared previous state`
        );
      } else {
        pushLog('info', source, `Applied snapshot rev ${snapshot.revision} (${snapshot.displayMode})`);
      }

      const rem = computeRemainingSeconds(result.state, monotonicNow());
      const nextMode = deriveDisplayMode(result.state, rem);
      await executeDisplayAction(nextMode, result.state);
      return true;
    },
    [executeDisplayAction, pushLog]
  );

  const handlePendingCommands = useCallback(
    async (commands: PlayArenaPendingCommand[]) => {
      const cfg = configRef.current;
      const id = identityRef.current;
      if (!cfg || cfg.demoMode || !id || commands.length === 0) return;

      const api = new PlayArenaApiClient(cfg.serverUrl);
      const caps = adapterRef.current.getCapabilities();

      for (const cmd of commands) {
        if (!cmd.commandId || ackedCommandIdsRef.current.has(cmd.commandId)) continue;
        ackedCommandIdsRef.current.add(cmd.commandId);

        const typeUpper = String(cmd.type ?? '').toUpperCase();
        const isDiagnosticPing = typeUpper === 'DIAGNOSTIC_PING';
        const requiresExternalHw =
          (typeUpper.includes('OVERLAY') && !caps.overlay) ||
          ((typeUpper.includes('HDMI') || typeUpper.includes('INPUT') || typeUpper.includes('POWER')) &&
            !caps.hdmiLockSupported);

        try {
          if (isDiagnosticPing) {
            await api.acknowledgeCommand(id.deviceToken, cmd.commandId, {
              status: 'SUCCEEDED',
              result: {
                applied: true,
                ping: 'pong',
                adapterName: caps.adapterName,
                message: 'TV device is online and responded to diagnostic ping.',
              },
            });
            pushLog('info', 'command', `Ack ${cmd.type} -> SUCCEEDED`);
            continue;
          }

          if (requiresExternalHw) {
            const msg = 'Standard TV app does not support external HDMI overlay/locking/input switching.';
            await api.acknowledgeCommand(id.deviceToken, cmd.commandId, {
              status: 'UNSUPPORTED',
              result: {
                applied: false,
                hdmiLockConfirmed: false,
                adapterName: caps.adapterName,
                overlaySupported: caps.overlay,
                message: msg,
              },
              errorMessage: msg,
            });
            pushLog('warn', 'command', `Ack ${cmd.type} -> UNSUPPORTED`);
            continue;
          }

          // Execute the display action corresponding to the authoritative state / command
          const currentState = sessionStateRef.current;
          const rem = computeRemainingSeconds(currentState, monotonicNow());
          const derivedMode = deriveDisplayMode(currentState, rem);
          const targetMode: DisplayMode =
            typeUpper === 'LOCK_REQUEST'
              ? 'IDLE_LOCKED'
              : typeUpper === 'SESSION_END'
                ? 'COMPLETED_LOCKED'
                : typeUpper === 'SESSION_PAUSE'
                  ? 'PAUSED'
                  : derivedMode;

          lastReportedKeyRef.current = null;
          const outcome = await executeDisplayAction(targetMode, currentState);

          let ackStatus: 'SUCCEEDED' | 'FAILED' | 'UNSUPPORTED' = 'SUCCEEDED';
          if (!outcome.supported) {
            ackStatus = 'UNSUPPORTED';
          } else if (!outcome.success) {
            ackStatus = 'FAILED';
          }

          const message =
            typeUpper === 'LOCK_REQUEST'
              ? outcome.success
                ? 'In-app station lock screen displayed on TV (HDMI lock not hardware-enforced).'
                : outcome.message
              : typeUpper === 'UNLOCK_REQUEST'
                ? outcome.success
                  ? `TV station unlocked (${currentState.lockState?.mode ?? derivedMode}).`
                  : outcome.message
                : typeUpper === 'SESSION_EXTEND'
                  ? outcome.success
                    ? 'TV countdown updated with extended session duration.'
                    : outcome.message
                  : typeUpper === 'SESSION_START'
                    ? outcome.success
                      ? 'Session started and TV screen unlocked.'
                      : outcome.message
                    : outcome.message;

          await api.acknowledgeCommand(id.deviceToken, cmd.commandId, {
            status: ackStatus,
            result: {
              applied: outcome.success,
              success: outcome.success,
              supported: outcome.supported,
              appliedMode: outcome.appliedMode,
              hdmiLockConfirmed: outcome.hdmiLockConfirmed,
              adapterName: outcome.adapterName,
              overlaySupported: caps.overlay,
              errorCode: outcome.errorCode ?? null,
              message,
            },
            errorMessage: ackStatus === 'SUCCEEDED' ? undefined : message,
          });
          pushLog(ackStatus === 'SUCCEEDED' ? 'info' : 'warn', 'command', `Ack ${cmd.type} -> ${ackStatus}`);
        } catch {
          ackedCommandIdsRef.current.delete(cmd.commandId);
        }
      }
    },
    [executeDisplayAction, pushLog]
  );

  const nextLocalRevision = useCallback(() => {
    const next = Math.max(sessionStateRef.current.revision ?? 0, snapshotSeqRef.current) + 1;
    snapshotSeqRef.current = next;
    return next;
  }, []);

  const fetchAuthoritativeSnapshot = useCallback(
    async (source = 'sync') => {
      const cfg = configRef.current;
      const id = identityRef.current;
      if (!cfg || !id) return;

      if (cfg.demoMode) {
        if (demoOfflineRef.current) {
          setLastSnapshotError('Simulated network outage — using last confirmed state.');
          return;
        }
        const snap = demoController.getSnapshot();
        await applyIncomingSnapshot(snap, `demo:${source}`);
        return;
      }

      try {
        const api = new PlayArenaApiClient(cfg.serverUrl);
        const { snapshot, pendingCommands } = await api.fetchSnapshot(
          id.deviceToken,
          nextLocalRevision()
        );
        await applyIncomingSnapshot(snapshot, source);
        await handlePendingCommands(pendingCommands);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch snapshot';
        setLastSnapshotError(message);
        pushLog('error', source, `Snapshot fetch failed: ${message}`);
        // Do NOT invent a session if none exists — executeDisplayAction will render UNAVAILABLE_LOCKED.
        if (!sessionStateRef.current.hasValidSnapshot) {
          await executeDisplayAction('UNAVAILABLE_LOCKED', sessionStateRef.current);
        }
      }
    },
    [applyIncomingSnapshot, demoController, executeDisplayAction, handlePendingCommands, nextLocalRevision, pushLog]
  );

  const sendHeartbeat = useCallback(async () => {
    const cfg = configRef.current;
    const id = identityRef.current;
    if (!cfg || !id) return;
    if (cfg.demoMode && demoOfflineRef.current) return;

    const current = sessionStateRef.current;
    const rem = computeRemainingSeconds(current, monotonicNow());
    const mode = deriveDisplayMode(current, rem);
    const caps = adapterRef.current.getCapabilities();

    const payload: DeviceHeartbeatPayload = {
      deviceId: id.deviceId,
      resourceId: current.resourceId,
      operationalStatus:
        routeRef.current === 'MAINTENANCE'
          ? 'MAINTENANCE'
          : connectionStateRef.current === 'CONNECTED'
            ? 'ONLINE'
            : 'DEGRADED',
      displayMode: mode,
      lastAppliedRevision: current.lastAppliedRevision,
      capabilities: caps,
      hdmiLockConfirmed: false,
      localRemainingSeconds: rem,
      timestamp: new Date().toISOString(),
    };

    if (cfg.demoMode) return;

    try {
      const api = new PlayArenaApiClient(cfg.serverUrl);
      const uptimeSeconds =
        bootMonotonicRef.current > 0
          ? Math.max(0, Math.floor((monotonicNow() - bootMonotonicRef.current) / 1000))
          : 0;
      await api.postHeartbeat(
        id.deviceToken,
        payload,
        {
          appVersion: id.appVersion,
          osVersion: id.osVersion,
        },
        {
          activeSessionId: current.session?.id ?? null,
          uptimeSeconds,
        }
      );
    } catch {
      // Silent heartbeat retry on next cycle
    }
  }, []);

  const startOperationalConnection = useCallback(
    async (cfg: AgentConfig, id: DeviceIdentity) => {
      stopPairingPoll();
      stopOperationalTimers();
      setConnectionState(cfg.demoMode ? (demoOfflineRef.current ? 'OFFLINE' : 'CONNECTED') : 'CONNECTING');
      setRoute('STATION');

      // Reconcile pending reports & always fetch authoritative snapshot on startup/reconnect
      await fetchAuthoritativeSnapshot('startup');
      await flushPendingReports();

      if (cfg.demoMode) {
        demoController.attach({
          onNotification: (eventType, payload) => {
            const decision = shouldFetchSnapshotForNotification(
              sessionStateRef.current,
              payload,
              eventType
            );
            if (!decision.shouldFetch) {
              pushLog('info', eventType, decision.reason);
              return;
            }
            pushLog('info', eventType, `${payload.reason ?? 'Refresh signal'} — fetching snapshot`);
            void fetchAuthoritativeSnapshot(eventType);
          },
          onConnectivityChange: (online) => {
            setConnectionState(online ? 'CONNECTED' : 'OFFLINE');
            setDemoOffline(!online);
            demoOfflineRef.current = !online;
            if (online) {
              pushLog('info', 'demo-net', 'Reconnected — reconciling reports and fetching snapshot');
              void fetchAuthoritativeSnapshot('reconnect').then(() => flushPendingReports());
            } else {
              pushLog('warn', 'demo-net', 'Disconnected — continuing last confirmed countdown locally');
            }
          },
        });
      } else {
        const targetRealtime = cfg.realtimeUrl || cfg.serverUrl;
        realtimeClient.connect(targetRealtime, id.deviceToken, {
          onConnect: () => {
            setConnectionState('CONNECTED');
            pushLog('info', 'sse', 'Connected to PlayArena live event stream');
            void flushPendingReports();
          },
          onDisconnect: (reason) => {
            setConnectionState('RECONNECTING');
            pushLog('warn', 'sse', `Stream disconnected (${reason}); continuing confirmed countdown`);
          },
          onConnectError: (msg) => {
            setConnectionState('OFFLINE');
            pushLog('error', 'sse', `Realtime error: ${msg}`);
          },
          onReconnectAttempt: (attempt) => {
            setConnectionState('RECONNECTING');
            pushLog('info', 'sse', `Reconnect attempt #${attempt}`);
          },
          onSnapshot: (rawPayload) => {
            if (isPlayArenaSnapshot(rawPayload)) {
              const { snapshot, pendingCommands } = normalizePlayArenaSnapshot(
                rawPayload,
                nextLocalRevision(),
                cfg.serverUrl
              );
              void applyIncomingSnapshot(snapshot, 'sse:snapshot').then(() =>
                handlePendingCommands(pendingCommands)
              );
            } else {
              void fetchAuthoritativeSnapshot('sse:snapshot');
            }
          },
          onConfig: () => {
            pushLog('info', 'sse:config', 'Display config updated — refreshing snapshot');
            void fetchAuthoritativeSnapshot('sse:config');
          },
          onCommand: (rawPayload) => {
            const cmd = rawPayload as PlayArenaPendingCommand | null;
            const typeUpper = String(cmd?.type ?? '').toUpperCase();
            if (cmd?.commandId && typeUpper === 'DIAGNOSTIC_PING') {
              void handlePendingCommands([cmd]);
              return;
            }
            void fetchAuthoritativeSnapshot('sse:command').then(() => {
              if (cmd?.commandId) {
                return handlePendingCommands([cmd]);
              }
            });
          },
          onSessionEvent: (eventName) => {
            pushLog('info', eventName, 'Session event received — fetching latest state');
            void fetchAuthoritativeSnapshot(eventName);
          },
          onRevoked: (payload) => {
            const reason = payload?.reason ? ` (${payload.reason})` : '';
            pushLog('error', 'sse', `Device revoked by PlayArena admin${reason} — resetting pairing`);
            realtimeClient.destroy();
            stopOperationalTimers();
            void clearPairingStorage().then(() => {
              setIdentity(null);
              identityRef.current = null;
              const clean = createInitialSessionState();
              sessionStateRef.current = clean;
              setSessionState(clean);
              void requestNewPairingRef.current?.(cfg);
            });
          },
        });
      }

      void sendHeartbeat();
      heartbeatRef.current = setInterval(() => {
        void sendHeartbeat();
      }, cfg.heartbeatIntervalMs);

      snapshotPollRef.current = setInterval(() => {
        void fetchAuthoritativeSnapshot('periodic-sync');
      }, cfg.snapshotRefreshIntervalMs);
    },
    [
      applyIncomingSnapshot,
      demoController,
      fetchAuthoritativeSnapshot,
      flushPendingReports,
      handlePendingCommands,
      nextLocalRevision,
      pushLog,
      realtimeClient,
      sendHeartbeat,
      stopOperationalTimers,
      stopPairingPoll,
    ]
  );

  const requestNewPairing = useCallback(
    async (cfg: AgentConfig) => {
      stopPairingPoll();
      setIsRequestingPairing(true);
      setPairingError(null);

      try {
        let req: PairingRequest;
        if (cfg.demoMode) {
          req = demoController.createPairing();
          setConnectionState('CONNECTED');
          pushLog('info', 'demo-pair', `Generated demo pairing code ${req.code}`);
        } else {
          const api = new PlayArenaApiClient(cfg.serverUrl);
          req = await api.createPairing({
            deviceFingerprint: fingerprintRef.current,
            deviceName: hardware.deviceName,
            platform: hardware.platform,
            modelName: hardware.modelName,
            osVersion: hardware.osVersion,
            appVersion: hardware.appVersion,
            capabilities: adapterRef.current.getCapabilities(),
          });
          setConnectionState('CONNECTED');
          pushLog('info', 'pair', `Pairing code requested: ${req.code}`);
        }

        setPairing(req);
        setRoute('PAIRING');

        // Poll pairing completion
        pairingPollRef.current = setInterval(async () => {
          try {
            const status = cfg.demoMode
              ? demoController.getPairingStatus(req.pairingId)
              : await new PlayArenaApiClient(cfg.serverUrl).getPairingStatus(req.pairingId);

            if (status.status === 'EXPIRED') {
              stopPairingPoll();
              setPairingError('Pairing code expired. Request a new code.');
              return;
            }
            if (status.status === 'COMPLETED' && status.deviceId && status.deviceToken) {
              stopPairingPoll();
              const newIdentity: DeviceIdentity = {
                deviceId: status.deviceId,
                deviceToken: status.deviceToken,
                deviceName: hardware.deviceName,
                fingerprint: fingerprintRef.current,
                platform: hardware.platform,
                osVersion: hardware.osVersion,
                modelName: hardware.modelName,
                appVersion: hardware.appVersion,
              };
              const storedSecurely = await saveDeviceIdentity(newIdentity);
              setSecureTokenStorage(storedSecurely);
              setIdentity(newIdentity);
              identityRef.current = newIdentity;

              let activeConfig = cfg;
              if (status.realtimeUrl && !cfg.demoMode) {
                activeConfig = { ...cfg, realtimeUrl: status.realtimeUrl };
                setConfig(activeConfig);
                configRef.current = activeConfig;
                await saveConfig(activeConfig);
              }
              if (status.resourceId && status.resourceName) {
                await saveAssignment({
                  resourceId: status.resourceId,
                  resourceName: status.resourceName,
                  consoleType: status.consoleType ?? null,
                  bookingUrl: status.bookingUrl ?? null,
                });
              }

              pushLog(
                'info',
                'pair',
                `Paired as ${newIdentity.deviceId} -> ${status.resourceName ?? 'Assigned station'}`
              );
              await startOperationalConnection(activeConfig, newIdentity);
            }
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Polling failed';
            setPairingError(`Waiting for server: ${message}`);
          }
        }, DEFAULT_PAIRING_POLL_INTERVAL_MS);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not contact PlayArena server';
        setPairingError(message);
        setConnectionState('OFFLINE');
        setRoute('PAIRING');
        pushLog('error', 'pair', `Failed to create pairing request: ${message}`);
      } finally {
        setIsRequestingPairing(false);
      }
    },
    [demoController, hardware, pushLog, startOperationalConnection, stopPairingPoll]
  );

  useEffect(() => {
    requestNewPairingRef.current = requestNewPairing;
  }, [requestNewPairing]);

  // Refresh display action outcome when demo overlay preview toggles adapter
  useEffect(() => {
    if (route !== 'STATION' || !config?.demoMode) return;
    lastReportedKeyRef.current = null;
    void executeDisplayAction(displayMode, sessionStateRef.current);
  }, [demoOverlayPreview, config?.demoMode, displayMode, executeDisplayAction, route]);

  // Trigger display adapter execution when derived displayMode transitions (e.g., ACTIVE -> ENDING_SOON -> COMPLETED_LOCKED locally)
  const prevDisplayModeRef = useRef<DisplayMode | null>(null);
  useEffect(() => {
    if (route !== 'STATION') return;
    if (prevDisplayModeRef.current === displayMode) return;
    const previous = prevDisplayModeRef.current;
    prevDisplayModeRef.current = displayMode;
    if (previous === null) return;

    pushLog('info', 'lifecycle', `Display mode transition: ${previous} -> ${displayMode}`);
    void executeDisplayAction(displayMode, sessionStateRef.current);
  }, [displayMode, executeDisplayAction, pushLog, route]);

  // Monitor network reachability
  useEffect(() => {
    let mounted = true;
    const checkNet = async () => {
      try {
        const state = await Network.getNetworkStateAsync();
        if (!mounted) return;
        setNetworkConnected(Boolean(state.isConnected ?? true));
      } catch {
        // Ignore on unsupported platforms
      }
    };
    void checkNet();
    const interval = setInterval(() => void checkNet(), 15_000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  // Boot sequence: load fingerprint, pending reports, config, identity, cached snapshot
  useEffect(() => {
    let cancelled = false;
    bootMonotonicRef.current = monotonicNow();
    const boot = async () => {
      setStartupMessage('Loading device identity & configuration...');
      const [fp, savedReports, savedConfig, savedIdentity, cachedSnapshot] = await Promise.all([
        loadOrCreateDeviceFingerprint(),
        loadPendingReports(),
        loadConfig(),
        loadDeviceIdentity(),
        loadLastSnapshot(),
      ]);
      if (cancelled) return;

      fingerprintRef.current = fp;
      pendingReportsRef.current = savedReports;
      setPendingReports(savedReports);

      // Seed cached snapshot so an immediate offline restart still remembers last confirmed assignment (never invents a session)
      if (cachedSnapshot) {
        const seeded = applySnapshot(sessionStateRef.current, cachedSnapshot, monotonicNow());
        if (seeded.applied) {
          sessionStateRef.current = seeded.state;
          setSessionState(seeded.state);
        }
      }

      if (savedConfig) {
        setConfig(savedConfig);
        configRef.current = savedConfig;
        if (savedIdentity) {
          setIdentity(savedIdentity);
          identityRef.current = savedIdentity;
          setStartupMessage(`Connecting to ${savedConfig.demoMode ? 'Demo Simulator' : savedConfig.serverUrl}...`);
          await startOperationalConnection(savedConfig, savedIdentity);
        } else {
          setStartupMessage('Requesting station pairing code...');
          await requestNewPairing(savedConfig);
        }
        return;
      }

      // Check optional build-time env defaults
      if (ENV_DEFAULTS.serverUrl) {
        const envConfig: AgentConfig = {
          serverUrl: ENV_DEFAULTS.serverUrl,
          realtimeUrl: ENV_DEFAULTS.realtimeUrl || ENV_DEFAULTS.serverUrl,
          demoMode: false,
          endingSoonThresholdSeconds: DEFAULT_ENDING_SOON_THRESHOLD_SECONDS,
          heartbeatIntervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
          snapshotRefreshIntervalMs: DEFAULT_SNAPSHOT_REFRESH_INTERVAL_MS,
        };
        await saveConfig(envConfig);
        setConfig(envConfig);
        configRef.current = envConfig;
        await requestNewPairing(envConfig);
        return;
      }

      setRoute('SETUP');
    };

    void boot();

    return () => {
      cancelled = true;
      stopPairingPoll();
      stopOperationalTimers();
      realtimeClient.destroy();
      demoController.detach();
    };
    // Boot once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveServerSetup = useCallback(
    async (serverUrl: string, realtimeUrl?: string) => {
      const nextConfig: AgentConfig = {
        serverUrl,
        realtimeUrl: realtimeUrl?.trim() || serverUrl,
        demoMode: false,
        endingSoonThresholdSeconds: DEFAULT_ENDING_SOON_THRESHOLD_SECONDS,
        heartbeatIntervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
        snapshotRefreshIntervalMs: DEFAULT_SNAPSHOT_REFRESH_INTERVAL_MS,
      };
      await saveConfig(nextConfig);
      setConfig(nextConfig);
      configRef.current = nextConfig;
      pushLog('info', 'setup', `Configured server: ${nextConfig.serverUrl}`);
      await requestNewPairing(nextConfig);
    },
    [pushLog, requestNewPairing]
  );

  const launchDemoMode = useCallback(async () => {
    const nextConfig: AgentConfig = {
      serverUrl: 'demo://playarena-local',
      realtimeUrl: 'demo://local-realtime',
      demoMode: true,
      endingSoonThresholdSeconds: DEFAULT_ENDING_SOON_THRESHOLD_SECONDS,
      heartbeatIntervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
      snapshotRefreshIntervalMs: DEFAULT_SNAPSHOT_REFRESH_INTERVAL_MS,
    };
    await saveConfig(nextConfig);
    setConfig(nextConfig);
    configRef.current = nextConfig;
    setDemoOffline(false);
    demoOfflineRef.current = false;
    demoController.setOnline(true);
    pushLog('info', 'setup', 'Entered local Demo / Simulation mode');
    await requestNewPairing(nextConfig);
  }, [demoController, pushLog, requestNewPairing]);

  const refreshPairingCode = useCallback(async () => {
    const cfg = configRef.current;
    if (!cfg) return;
    await requestNewPairing(cfg);
  }, [requestNewPairing]);

  // Demo pairing completion declared before submitAdminPairingCode
  const demoCompletePairing = useCallback(async () => {
    if (!configRef.current?.demoMode) return;
    const status = demoController.completePairing(0);
    stopPairingPoll();
    if (!status.deviceId || !status.deviceToken) return;
    const demoIdentity: DeviceIdentity = {
      deviceId: status.deviceId,
      deviceToken: status.deviceToken,
      deviceName: `${hardware.deviceName} (Demo)`,
      fingerprint: fingerprintRef.current,
      platform: hardware.platform,
      osVersion: hardware.osVersion,
      modelName: hardware.modelName,
      appVersion: hardware.appVersion,
    };
    await saveDeviceIdentity(demoIdentity);
    setIdentity(demoIdentity);
    identityRef.current = demoIdentity;
    pushLog('info', 'demo-pair', `Staff paired device to ${status.resourceName}`);
    await startOperationalConnection(configRef.current, demoIdentity);
  }, [demoController, hardware, pushLog, startOperationalConnection, stopPairingPoll]);

  const submitAdminPairingCode = useCallback(
    async (rawCode: string) => {
      const cfg = configRef.current;
      if (!cfg) return;
      const cleaned = rawCode.replace(/\s+/g, '').trim();
      if (cleaned.length < 4) {
        setPairingError('Enter the 6-digit pairing code shown in PlayArena Admin.');
        return;
      }

      if (cfg.demoMode) {
        await demoCompletePairing();
        return;
      }

      setIsRequestingPairing(true);
      setPairingError(null);
      try {
        const api = new PlayArenaApiClient(cfg.serverUrl);
        const result = await api.pairWithAdminCode(
          {
            code: cleaned,
            deviceFingerprint: fingerprintRef.current,
            deviceName: hardware.deviceName,
            platform: hardware.platform,
            modelName: hardware.modelName,
            osVersion: hardware.osVersion,
            appVersion: hardware.appVersion,
            capabilities: adapterRef.current.getCapabilities(),
          },
          nextLocalRevision()
        );
        stopPairingPoll();

        const newIdentity: DeviceIdentity = {
          deviceId: result.deviceId,
          deviceToken: result.deviceToken,
          deviceName: hardware.deviceName,
          fingerprint: fingerprintRef.current,
          platform: hardware.platform,
          osVersion: hardware.osVersion,
          modelName: hardware.modelName,
          appVersion: hardware.appVersion,
        };
        const storedSecurely = await saveDeviceIdentity(newIdentity);
        setSecureTokenStorage(storedSecurely);
        setIdentity(newIdentity);
        identityRef.current = newIdentity;

        if (result.snapshot) {
          await applyIncomingSnapshot(result.snapshot, 'pair:code');
          await handlePendingCommands(result.pendingCommands);
        }

        pushLog('info', 'pair', `Paired via Admin code as ${newIdentity.deviceId}`);
        await startOperationalConnection(cfg, newIdentity);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to verify pairing code';
        setPairingError(message);
        pushLog('error', 'pair', `Admin code pairing failed: ${message}`);
      } finally {
        setIsRequestingPairing(false);
      }
    },
    [
      applyIncomingSnapshot,
      demoCompletePairing,
      handlePendingCommands,
      hardware,
      nextLocalRevision,
      pushLog,
      startOperationalConnection,
      stopPairingPoll,
    ]
  );

  const openMaintenance = useCallback(() => {
    if (routeRef.current !== 'MAINTENANCE') {
      returnRouteRef.current = routeRef.current === 'STARTUP' ? 'SETUP' : routeRef.current;
      setRoute('MAINTENANCE');
    }
  }, []);

  const closeMaintenance = useCallback(() => {
    setRoute(returnRouteRef.current);
  }, []);

  const refreshSnapshotNow = useCallback(async () => {
    await fetchAuthoritativeSnapshot('manual-refresh');
    await flushPendingReports();
  }, [fetchAuthoritativeSnapshot, flushPendingReports]);

  const pingServerNow = useCallback(async () => {
    const cfg = configRef.current;
    const id = identityRef.current;
    if (!cfg) return;
    if (cfg.demoMode) {
      const msg = demoOfflineRef.current ? 'Demo Offline' : 'Demo Pong (2 ms)';
      setLastPingStatus(msg);
      pushLog(demoOfflineRef.current ? 'warn' : 'info', 'ping', msg);
      return;
    }
    if (!id) {
      setLastPingStatus('Pair device first');
      return;
    }
    try {
      const res = await new PlayArenaApiClient(cfg.serverUrl).ping(id.deviceToken);
      const msg = `Pong (${res.latencyMs} ms) • ${res.status}`;
      setLastPingStatus(msg);
      pushLog('info', 'ping', `${msg} • server ${res.serverTime}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ping failed';
      setLastPingStatus(`Failed: ${msg}`);
      pushLog('error', 'ping', `Ping failed: ${msg}`);
    }
  }, [pushLog]);

  const refreshOverlayStatus = useCallback(async () => {
    const status = await getOverlayServiceStatus();
    setOverlayStatus(status);
  }, []);

  const syncBackgroundOverlay = useCallback(
    async (options?: { forceStart?: boolean }) => {
      const current = sessionStateRef.current;
      const mono = monotonicNow();
      const rem = computeRemainingSeconds(current, mono);
      const mode = deriveDisplayMode(current, rem);
      const shouldShowForSession =
        (mode === 'ACTIVE' || mode === 'ENDING_SOON' || mode === 'PAUSED') &&
        current.displayConfig?.overlayEnabled !== false;
      const inBackground = appStateRef.current !== 'active';

      if (options?.forceStart || manualOverlayPinnedRef.current || (inBackground && shouldShowForSession)) {
        const started = await startOrUpdateBackgroundOverlay(
          buildOverlayPayload({
            resourceName: current.resourceName ?? 'PlayArena',
            sessionLabel: current.session?.label ?? (options?.forceStart ? 'Overlay preview' : null),
            position: current.displayConfig?.overlayPosition ?? 'top-right',
            endsAt: current.session?.endsAt ?? null,
            serverNowMs: Date.now(),
            remainingSeconds: rem ?? (options?.forceStart ? 300 : 0),
            totalDurationSeconds: current.totalDurationSeconds ?? (options?.forceStart ? 300 : 0),
            warningThresholdSeconds: current.endingSoonThresholdSeconds,
            paused: mode === 'PAUSED',
            offline:
              connectionStateRef.current === 'OFFLINE' ||
              connectionStateRef.current === 'RECONNECTING',
            bringToFrontOnExpiry:
              (current.displayConfig?.lockBehavior ?? 'FULLSCREEN_LOCK') === 'FULLSCREEN_LOCK',
          })
        );
        const status = await getOverlayServiceStatus();
        setOverlayStatus(status);
        return started;
      }

      if (!manualOverlayPinnedRef.current) {
        await stopBackgroundOverlay();
        const status = await getOverlayServiceStatus();
        setOverlayStatus(status);
      }
      return false;
    },
    []
  );

  const requestOverlayPermission = useCallback(async () => {
    const opened = await openOverlayPermissionSettings();
    pushLog(
      opened ? 'info' : 'warn',
      'overlay',
      opened
        ? 'Opened Android overlay permission settings — allow Display over other apps'
        : 'Overlay permission screen is unavailable on this platform'
    );
  }, [pushLog]);

  const startTestBackgroundOverlay = useCallback(async () => {
    const status = await getOverlayServiceStatus();
    setOverlayStatus(status);
    if (!status.supported) {
      pushLog('warn', 'overlay', 'System overlay service requires an Android TV native build');
      return;
    }
    if (!status.permissionGranted) {
      pushLog('warn', 'overlay', 'Overlay permission required — grant Display over other apps first');
      return;
    }
    manualOverlayPinnedRef.current = true;
    const ok = await syncBackgroundOverlay({ forceStart: true });
    pushLog(
      ok ? 'info' : 'error',
      'overlay',
      ok
        ? 'Background overlay timer started — safe to switch apps on Android TV'
        : 'Failed to start background overlay timer'
    );
  }, [pushLog, syncBackgroundOverlay]);

  const stopManualBackgroundOverlay = useCallback(async () => {
    manualOverlayPinnedRef.current = false;
    await stopBackgroundOverlay();
    const status = await getOverlayServiceStatus();
    setOverlayStatus(status);
    pushLog('info', 'overlay', 'Stopped background overlay timer');
  }, [pushLog]);

  // Monitor AppState transitions so the floating foreground service runs seamlessly when minimized
  useEffect(() => {
    let mounted = true;
    void getOverlayServiceStatus().then((status) => {
      if (mounted) {
        setOverlayStatus(status);
      }
    });
    const subscription = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;
      if (nextState === 'background' || nextState === 'inactive') {
        void syncBackgroundOverlay();
      } else if (nextState === 'active' && prevState !== 'active') {
        void refreshOverlayStatus();
        void syncBackgroundOverlay();
        if (identityRef.current && configRef.current) {
          void fetchAuthoritativeSnapshot('app-foreground');
        }
      }
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [fetchAuthoritativeSnapshot, refreshOverlayStatus, syncBackgroundOverlay]);

  // Keep running background/pinned overlay synced whenever session state, config, or connectivity changes
  useEffect(() => {
    if (route !== 'STATION' && !manualOverlayPinnedRef.current) return;
    if (appStateRef.current === 'active' && !manualOverlayPinnedRef.current) return;
    void syncBackgroundOverlay();
  }, [connectionState, displayMode, route, sessionState, syncBackgroundOverlay]);

  const resetPairing = useCallback(async () => {
    manualOverlayPinnedRef.current = false;
    void stopBackgroundOverlay();
    stopPairingPoll();
    stopOperationalTimers();
    realtimeClient.destroy();
    demoController.detach();

    const cfg = configRef.current;
    const id = identityRef.current;
    if (cfg && !cfg.demoMode && id) {
      try {
        await new PlayArenaApiClient(cfg.serverUrl).reportUnpaired(id.deviceToken);
      } catch {
        // Best effort during maintenance reset
      }
    }

    await clearPairingStorage();
    setIdentity(null);
    identityRef.current = null;
    setPendingReports([]);
    pendingReportsRef.current = [];
    setLastOutcome(null);
    setLastSnapshotError(null);
    lastReportedKeyRef.current = null;
    prevDisplayModeRef.current = null;

    const clean = createInitialSessionState();
    sessionStateRef.current = clean;
    setSessionState(clean);

    pushLog('warn', 'maintenance', 'Pairing reset complete');
    if (cfg) {
      await requestNewPairing(cfg);
    } else {
      setRoute('SETUP');
    }
  }, [demoController, pushLog, realtimeClient, requestNewPairing, stopOperationalTimers, stopPairingPoll]);

  const exitToSetup = useCallback(async () => {
    manualOverlayPinnedRef.current = false;
    void stopBackgroundOverlay();
    stopPairingPoll();
    stopOperationalTimers();
    realtimeClient.destroy();
    demoController.detach();
    await Promise.all([clearConfig(), clearPairingStorage()]);
    setIdentity(null);
    identityRef.current = null;
    setPairing(null);
    setPairingError(null);
    setDemoDrawerOpen(false);
    setDemoOverlayPreview(false);
    setDemoSimulateLockFailure(false);
    setDemoOffline(false);
    demoOfflineRef.current = false;
    setConnectionState('IDLE');
    lastReportedKeyRef.current = null;
    prevDisplayModeRef.current = null;
    const clean = createInitialSessionState();
    sessionStateRef.current = clean;
    setSessionState(clean);
    setConfig(null);
    configRef.current = null;
    setRoute('SETUP');
  }, [demoController, realtimeClient, stopOperationalTimers, stopPairingPoll]);

  // Demo controls
  const demoStartSession = useCallback(
    (durationSeconds: number, label?: string) => {
      demoController.startSession(durationSeconds, label);
    },
    [demoController]
  );

  const demoPauseSession = useCallback(() => demoController.pauseSession(), [demoController]);
  const demoResumeSession = useCallback(() => demoController.resumeSession(), [demoController]);
  const demoExtendSession = useCallback(
    (addSeconds: number) => demoController.extendSession(addSeconds),
    [demoController]
  );
  const demoEndSession = useCallback(() => demoController.endSession(), [demoController]);
  const demoResetIdle = useCallback(() => demoController.resetToIdle(), [demoController]);
  const demoReassignResource = useCallback(() => {
    demoController.reassignNextResource();
  }, [demoController]);
  const demoInjectStaleRevision = useCallback(
    () => demoController.emitStaleRevision(),
    [demoController]
  );
  const demoInjectDuplicateRevision = useCallback(
    () => demoController.emitDuplicateRevision(),
    [demoController]
  );
  const demoTriggerSync = useCallback(() => demoController.emitDeviceSync(), [demoController]);
  const demoToggleOffline = useCallback(() => {
    const nextOnline = demoOfflineRef.current;
    demoController.setOnline(nextOnline);
  }, [demoController]);
  const demoToggleOverlayPreview = useCallback(() => {
    setDemoOverlayPreview((prev) => {
      const next = !prev;
      pushLog(
        'info',
        'adapter',
        next
          ? 'Demo overlay preview ENABLED (simulated corner HUD only)'
          : 'Switched back to honest Standard TV (In-App Only) adapter'
      );
      return next;
    });
  }, [pushLog]);
  const demoToggleLockFailure = useCallback(() => {
    setDemoSimulateLockFailure((prev) => {
      const next = !prev;
      pushLog('warn', 'adapter', `Simulated lock failure ${next ? 'ARMED' : 'DISARMED'}`);
      return next;
    });
  }, [pushLog]);

  const operationalStatus: OperationalStatus = useMemo(() => {
    if (route === 'STARTUP') return 'BOOTING';
    if (route === 'SETUP') return 'UNCONFIGURED';
    if (route === 'PAIRING') return 'PAIRING';
    if (route === 'MAINTENANCE') return 'MAINTENANCE';
    if (!networkConnected || connectionState === 'OFFLINE') return 'OFFLINE';
    if (connectionState === 'RECONNECTING' || lastOutcome?.success === false) return 'DEGRADED';
    return 'ONLINE';
  }, [connectionState, lastOutcome?.success, networkConnected, route]);

  const value: AgentContextValue = {
    route,
    startupMessage,
    config,
    identity,
    pairing,
    pairingError,
    isRequestingPairing,
    connectionState,
    networkConnected,
    sessionState,
    displayMode,
    remainingSeconds: countdown.remainingSeconds,
    serverNowMs: countdown.serverNowMs,
    progress: countdown.progress,
    capabilities,
    lastOutcome,
    lastSnapshotError,
    lastPingStatus,
    overlayStatus,
    secureTokenStorage,
    pendingReportCount: pendingReports.length,
    logs,
    operationalStatus,
    demoMode,
    demoOverlayPreview,
    demoSimulateLockFailure,
    demoOffline,
    demoDrawerOpen,
    saveServerSetup,
    launchDemoMode,
    refreshPairingCode,
    submitAdminPairingCode,
    openMaintenance,
    closeMaintenance,
    setDemoDrawerOpen,
    refreshSnapshotNow,
    pingServerNow,
    refreshOverlayStatus,
    requestOverlayPermission,
    startTestBackgroundOverlay,
    stopManualBackgroundOverlay,
    resetPairing,
    exitToSetup,
    demoCompletePairing,
    demoStartSession,
    demoPauseSession,
    demoResumeSession,
    demoExtendSession,
    demoEndSession,
    demoResetIdle,
    demoReassignResource,
    demoInjectStaleRevision,
    demoInjectDuplicateRevision,
    demoTriggerSync,
    demoToggleOffline,
    demoToggleOverlayPreview,
    demoToggleLockFailure,
  };

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>;
};

export function useAgent(): AgentContextValue {
  const ctx = useContext(AgentContext);
  if (!ctx) {
    throw new Error('useAgent must be used inside AgentProvider');
  }
  return ctx;
}
