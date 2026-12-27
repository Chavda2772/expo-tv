# PlayArena TV Agent — Architecture and application flow

## 1. System boundaries

PlayArena Next.js is the sole business authority. It owns resources, hardware assignments, pricing, booking, payment, session transitions and staff access. The TV agent is an operational client. It renders state, executes supported display actions and reports outcomes. The realtime service distributes notifications; it does not calculate prices or independently decide session state.

```text
Staff dashboard / customer booking
                |
        PlayArena Next.js API
                |
        PostgreSQL / Prisma
        session + outbox event
                |
       Realtime worker / service
                |
             Socket.IO
                |
          TV Agent per device
                |
      Display / hardware adapter
```

The agent also calls the Next.js API for pairing and authoritative state snapshots. Socket.IO is a persistent connection, not a substitute for durable database state. Deploy the realtime service as a long-running Node process alongside Next.js, rather than assuming a serverless route can hold connections indefinitely.

## 2. Resource and hardware mapping

A resource is a bookable PlayArena station (for example PS5-01). A device is a physical agent installation. The resource is not the TV itself: hardware can be replaced without losing session history.

```text
Game Zone
  Resource PS5-01 -> TV Agent A -> supported display adapter
  Resource PS5-02 -> TV Agent B -> supported display adapter
  Resource Xbox-01 -> TV Agent C -> supported display adapter
```

Start with one active agent per resource. A device can be unassigned or reassigned in the dashboard. Prevent conflicting active assignments and define a safe procedure for reassignment during a session. Store capabilities separately from assignment: overlay, full-screen display, input switching and lock support are not interchangeable.

Suggested models (adapt to the existing schema):

| Model | Key information |
|---|---|
| Resource | ID, name, type, active status, pricing reference |
| Device | ID, name, platform, capabilities, last seen, operational status |
| ResourceDeviceAssignment | Resource ID, device ID, assignment time, active flag |
| DevicePairing | Short-lived pairing request, expiry, completion status |
| GamingSession | Resource ID, status, start, end, paused remaining duration, revision |
| SessionEvent | Session ID, transition, timestamp, actor |
| OutboxEvent | Event ID, resource ID, revision, publication status |

Reuse existing booking, payment and pricing models. A session is distinct from a reservation: a future booking does not automatically mean a game is running.

## 3. Pairing and startup

1. Agent starts and connects to the configured PlayArena server.
2. An unpaired agent displays a short-lived pairing code.
3. Staff opens Devices in PlayArena, enters the code and assigns the device to a resource.
4. The backend records the assignment and completes pairing.
5. The agent obtains its device identity, connects to Socket.IO and fetches its current snapshot.
6. The agent applies the snapshot and reports its capabilities and operational state.

Pairing and assignment management are performed in Next.js. The TV only shows setup information and current assignment. Reassignment triggers a new snapshot and clears the previous resource's display state.

## 4. Real-time communication

Use HTTPS for commands from the dashboard and snapshots from the agent. Use Socket.IO for immediate notifications and device status. The backend commits session changes and an outbox event in the same transaction; a worker publishes committed events. This avoids announcing a session change that failed to save.

Illustrative event names (not an existing API contract):

| Direction | Event | Purpose |
|---|---|---|
| Server to agent | session:updated | Start, pause, resume, extend, end or expiry |
| Server to agent | resource:assignment-changed | Refresh assignment |
| Server to agent | device:sync | Refresh authoritative state |
| Agent to server | device:heartbeat | Report connectivity and current operational status |
| Agent to server | device:applied | Report revision and applied display state |
| Agent to server | device:operation-failed | Report unsupported or failed action |

Deliver events to the assigned device only. Include event ID, resource ID, session ID where applicable and revision. Treat notifications as refresh signals; fetch a current snapshot on startup, reconnect, assignment change or newer revision. Ignore stale revisions and make repeated updates harmless. Socket.IO reconnection alone does not guarantee delivery of every missed event.

Example snapshot from an authenticated device API:

```json
{
  "deviceId": "tv-agent-01",
  "resourceId": "ps5-01",
  "resourceName": "PS5-01",
  "revision": 42,
  "serverTime": "2026-12-27T10:00:00Z",
  "session": {
    "id": "session-123",
    "status": "ACTIVE",
    "endsAt": "2026-12-27T11:00:00Z",
    "remainingSeconds": null
  },
  "displayMode": "ACTIVE"
}
```

The agent calculates remaining time locally from the server timestamp and end time, using elapsed monotonic time between syncs. No per-second socket event is required. A paused session uses the stored remaining duration. Refresh time on reconnect and periodically while online.

## 5. Session lifecycle

```text
IDLE / LOCKED -> ACTIVE -> ENDING SOON -> COMPLETED / LOCKED
                    |  ^
                    v  |
                   PAUSED
```

Ending soon is a display condition, not necessarily a persisted session status. A session may also be cancelled or ended early. PlayArena validates transitions and prevents overlapping active sessions for a resource.

- Start: PlayArena creates an active session and sends an update; agent displays the countdown and requests supported unlock/display actions.
- Pause: backend records remaining duration; agent freezes the timer and shows the paused state. Whether gameplay itself is stopped depends on hardware.
- Resume: backend sets a new end time; agent resumes countdown.
- Extend: backend validates the extension and updates the end time; agent refreshes the timer.
- End/expiry: agent changes to the locked display state at the deadline; backend finalizes the session and billing according to its rules. A backend expiry worker handles sessions even if agents are offline.

Session control is a backend decision. Device acknowledgements describe execution, not billing authority. The dashboard should distinguish desired state from actual device state, including failed or unsupported lock actions.

## 6. Display and hardware integration

Implement an agent display adapter with capabilities such as full-screen rendering, overlay, input switching and lock display. The agent chooses only actions supported by the assigned hardware.

A standard Android TV app can display its own UI. It cannot be assumed to draw over a console's HDMI input, block that input or prevent remote input changes. In-game overlay requires a compatible vendor integration or dedicated video-overlay hardware; input switching alone is not enough. Validate on the actual TV and console before committing to hardware. Display locking is not equivalent to pausing or powering off the console.

If overlay is unavailable, use a separate timer display or full-screen agent UI. If automatic lock is unavailable, notify staff and use a manual process. Avoid presenting a successful lock in the dashboard unless the adapter confirms it.

## 7. Offline and recovery behavior

- Agent reports heartbeat and last applied revision; backend marks stale devices offline after a configured timeout.
- On temporary disconnection, continue the last confirmed countdown locally. At its confirmed expiry, request the supported locked display state.
- A disconnected device cannot receive extensions or early termination. Show offline status and require staff intervention if necessary.
- On restart or reconnect, fetch a fresh snapshot before allowing a new session. Reconcile any pending device status reports.
- If no valid state is available, show an unavailable/locked display where supported; do not invent a session.
- The backend remains responsible for expiry and billing. Offline display enforcement cannot be guaranteed without appropriate hardware.

## 8. Next.js dashboard flow

Game Zone overview -> resource details -> session controls. Devices -> pair/assign -> connection and capability status. Pricing, bookings and payments remain in existing PlayArena pages. Show device offline and action failure indicators alongside resource status.

## 9. Deployment

Run Next.js, PostgreSQL and the persistent realtime service as separate components. The outbox worker may be part of the realtime service initially. Configure the reverse proxy to support WebSocket connections and use HTTPS. For multiple realtime replicas, add a shared Socket.IO adapter and appropriate connection routing. The TV agent connects outbound to the backend; it does not need direct database access.

## 10. Acceptance tests

- Pair two agents to different resources; each receives only its own updates.
- Start, pause, resume, extend and end a session; verify the dashboard and agent agree.
- Restart the agent and realtime service during a session; verify state recovery.
- Disconnect the agent until expiry; verify local display behavior and backend expiry.
- Deliver duplicate or out-of-order notifications; verify no stale state is applied.
- Test the real console HDMI input for overlay and locking; record unsupported capabilities.
- Verify device action failures are visible to staff and do not silently change billing.
