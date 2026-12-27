import { io, type Socket } from 'socket.io-client';

import { SOCKET_EVENTS } from '../constants';
import type {
  DeviceAppliedPayload,
  DeviceHeartbeatPayload,
  DeviceOperationFailedPayload,
  ServerNotificationPayload,
} from '../types';

export interface RealtimeCallbacks {
  onConnect: () => void;
  onDisconnect: (reason: string) => void;
  onConnectError: (message: string) => void;
  onReconnectAttempt: (attempt: number) => void;
  onSessionUpdated: (payload: ServerNotificationPayload) => void;
  onAssignmentChanged: (payload: ServerNotificationPayload) => void;
  onDeviceSync: (payload: ServerNotificationPayload) => void;
}

export class PlayArenaRealtimeClient {
  private socket: Socket | null = null;
  private connected = false;

  get isConnected(): boolean {
    return this.connected && Boolean(this.socket?.connected);
  }

  connect(
    realtimeUrl: string,
    auth: { deviceId: string; deviceToken: string },
    callbacks: RealtimeCallbacks
  ): void {
    this.destroy();

    const socket = io(realtimeUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1_000,
      reconnectionDelayMax: 15_000,
      randomizationFactor: 0.4,
      timeout: 10_000,
      auth: {
        deviceId: auth.deviceId,
        token: auth.deviceToken,
        role: 'tv-agent',
      },
    });

    socket.on('connect', () => {
      this.connected = true;
      callbacks.onConnect();
    });

    socket.on('disconnect', (reason) => {
      this.connected = false;
      callbacks.onDisconnect(String(reason));
    });

    socket.on('connect_error', (err) => {
      this.connected = false;
      callbacks.onConnectError(err.message || 'Socket.IO connection error');
    });

    socket.io.on('reconnect_attempt', (attempt) => {
      callbacks.onReconnectAttempt(attempt);
    });

    socket.on(SOCKET_EVENTS.sessionUpdated, (payload: ServerNotificationPayload) => {
      callbacks.onSessionUpdated(payload ?? { eventId: `srv-${Date.now()}` });
    });

    socket.on(SOCKET_EVENTS.assignmentChanged, (payload: ServerNotificationPayload) => {
      callbacks.onAssignmentChanged(payload ?? { eventId: `assign-${Date.now()}` });
    });

    socket.on(SOCKET_EVENTS.deviceSync, (payload: ServerNotificationPayload) => {
      callbacks.onDeviceSync(payload ?? { eventId: `sync-${Date.now()}` });
    });

    this.socket = socket;
  }

  emitHeartbeat(payload: DeviceHeartbeatPayload): boolean {
    if (!this.isConnected || !this.socket) return false;
    this.socket.emit(SOCKET_EVENTS.heartbeat, payload);
    return true;
  }

  emitApplied(payload: DeviceAppliedPayload): boolean {
    if (!this.isConnected || !this.socket) return false;
    this.socket.emit(SOCKET_EVENTS.applied, payload);
    return true;
  }

  emitOperationFailed(payload: DeviceOperationFailedPayload): boolean {
    if (!this.isConnected || !this.socket) return false;
    this.socket.emit(SOCKET_EVENTS.operationFailed, payload);
    return true;
  }

  destroy(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.connected = false;
  }
}
