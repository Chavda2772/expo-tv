# PlayArena TV Agent — Expo TV Implementation & Run Guide

This repository implements the **PlayArena TV Agent** described in [README.md](./README.md) and [ARCHITECTURE.md](./ARCHITECTURE.md) using **Expo (TypeScript)**, **`react-native-tvos`**, and **`@react-native-tvos/config-tv`** targeting **Android TV / Google TV** and **Apple TV (tvOS)**.

> **Important:** Expo Go does not support TV targets. Use Expo Prebuild (`EXPO_TV=1`) and run native TV development builds on an Android TV emulator/device or Apple TV simulator/device.

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Verify code quality & config
```bash
npm run typecheck
npm run lint
npm test
npm run config:check
```

### 3. Generate native TV projects (Continuous Native Generation)
```bash
# Android TV & Apple TV (uses @react-native-tvos/config-tv with isTV: true)
npm run prebuild:tv
```

### 4. Run on TV Emulator / Device
```bash
# Android TV emulator or connected Android TV / Google TV
npm run android:tv

# Apple TV simulator (macOS + Xcode required)
npm run ios:tv
```

### 5. Optional Environment Defaults
Copy `.env.example` to `.env` if you want pre-filled backend defaults instead of typing them on first boot:
```env
EXPO_PUBLIC_PLAYARENA_SERVER_URL=https://playarena.example.com
EXPO_PUBLIC_PLAYARENA_REALTIME_URL=https://realtime.playarena.example.com
EXPO_PUBLIC_ENABLE_DEMO_MODE=true
```

---

## Built-in Demo / Simulation Mode

On the initial Setup screen, choose **Launch Local Demo Mode** to exercise every display state and acceptance test from [ARCHITECTURE.md](./ARCHITECTURE.md) without a backend:

1. Tap **Simulate Staff Pairing (PS5-01)** on the pairing screen.
2. Select **Simulate** in the top-right bar to open the remote-navigable Demo Simulator dock:
   - Start `60m`, `3m` (Ending Soon warning), or `15s` (expiry transition) sessions
   - Pause, resume, extend (`+15 min`), end early, or return to idle
   - Toggle **Go Offline / Reconnect** (verifies local monotonic countdown continues and expires locally)
   - Toggle **HUD Preview** (compares honest full-screen mode vs simulated compact corner overlay)
   - Toggle **Fail Lock** (verifies honest `device:operation-failed` alert display)
   - Test **Reassign** (`PS5-01 -> PS5-02 -> Xbox-01`), **Stale Rev**, **Dup Rev**, and **Sync Signal**

Open **Maintenance / Diagnostics** via the gear icon in the top-right corner (or press the TV remote `MENU` / `INFO` button) to inspect hardware capabilities, revision state, pending outbox reports, secure token storage status, event logs, and two-step pairing reset.

---

## Backend Integration Contract (PlayArena Next.js API)

All endpoints and SSE event names are centralized in [`src/constants/config.ts`](./src/constants/config.ts) and matched to `PlayArena/app/api/tv/*`:

### REST Endpoints
- `POST /api/tv/pair/request` — request short-lived pairing code (`201 Created`, Flow A)
- `GET /api/tv/pair/status?pairingId=...` — poll pairing status (`paired`, `expired`, `deviceToken` returned once, Flow A)
- `POST /api/tv/pair` — submit admin-generated 6-digit code (Flow B)
- `GET /api/tv/device/me` — fetch device profile and active resource assignment
- `GET /api/tv/device/config` — fetch admin display configuration
- `GET /api/tv/device/state` — fetch authoritative device/assignment/session/qr/nextBooking snapshot (`Authorization: Bearer <deviceToken>`)
- `GET` / `POST /api/tv/device/ping` — lightweight connectivity & server-clock check (`pong`, `serverTime`)
- `GET /api/tv/device/qr` — fetch current `SESSION_CHECK_IN` or `BOOK_STATION` QR payload
- `POST /api/tv/device/heartbeat` — report status, version, uptime, active session ID, capabilities, and display state
- `POST /api/tv/device/events` — report durable device events (`DISPLAY_APPLIED`, `DISPLAY_OPERATION_FAILED`, `DEVICE_UNPAIRED`)
- `POST /api/tv/device/commands/:id/ack` — acknowledge device commands (`ACKNOWLEDGED` | `SUCCEEDED` | `FAILED` | `UNSUPPORTED`)

The client accepts either raw JSON responses or `{ "success": true, "data": ... }` envelopes.

### QR Check-In Flow
When a booking is active with `tvCheckInStatus === "PENDING"`, `GET /api/tv/device/state` keeps `session.state = "IDLE"` and returns `qr.mode = "SESSION_CHECK_IN"` with `qr.url` pointing to `/tv/session/<bookingId>`. The TV stays locked and shows the check-in QR until the customer scans and clicks **Approve & Start**, pushing a fresh `state:snapshot` over SSE to unlock and start the countdown.

### Realtime SSE Stream (`GET /api/tv/device/stream`)
- Server -> Agent: `state:snapshot`, `device:config`, `device:command` (`DIAGNOSTIC_PING`, `SESSION_START`, `LOCK_REQUEST`, `UNLOCK_REQUEST`), `device:revoked`

---

## Hardware Feasibility & Background App Overlay (Android TV)

The app includes a local Expo config plugin ([`plugins/withOverlayTimer.js`](./plugins/withOverlayTimer.js)) that adds an Android foreground service (`OverlayTimerService`) using `SYSTEM_ALERT_WINDOW` + `FOREGROUND_SERVICE_SPECIAL_USE`:
- Keeps a non-focusable, non-touchable floating countdown visible **over other Android TV apps** while PlayArena runs in the background (using a monotonic `SystemClock.elapsedRealtime()` timer).
- Uses the position configured in PlayArena Admin (`top-left`, `top-right`, `bottom-left`, `bottom-right`).
- Automatically launches when the app moves to the background during an active/paused session if permission is granted.
- After running `npm run prebuild:tv` and installing the Android TV build, grant permission via **Maintenance → Grant Overlay Permission**, or over ADB on Android TV devices that hide the settings toggle:
  ```bash
  adb shell appops set com.playarena.tvagent SYSTEM_ALERT_WINDOW allow
  ```
- **Limitations:** `SYSTEM_ALERT_WINDOW` works on Android TV apps only (not Apple TV/tvOS or browsers), and does **not** overlay or lock external PS5/Xbox HDMI hardware inputs.

The default adapter (`StandardTvDisplayAdapter`) continues to honestly report:
- **Supported:** `fullscreenDisplay`, `lockDisplay` (in-app screen only)
- **Unsupported:** `overlay`, `inputSwitching`, `hdmiLockSupported`, `remoteInputRestriction` (external HDMI)

In-app locks never emit `hdmiLockConfirmed: true`. Add a custom `DisplayAdapter` implementation only after validating real TV/vendor/video-controller hardware against console HDMI inputs.
