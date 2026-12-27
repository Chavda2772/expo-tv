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

## Backend Integration Contract (Illustrative Defaults)

Because [ARCHITECTURE.md](./ARCHITECTURE.md) defines illustrative event names rather than a locked API contract, all endpoints and event names are centralized in [`src/constants/config.ts`](./src/constants/config.ts):

### REST Endpoints
- `POST /api/tv/pairings` — request short-lived pairing code
- `GET /api/tv/pairings/:pairingId` — poll pairing status (`PENDING | COMPLETED | EXPIRED`)
- `GET /api/tv/devices/:deviceId/snapshot` — fetch authoritative snapshot (`Authorization: Bearer <deviceToken>`)
- `POST /api/tv/devices/:deviceId/heartbeat` — HTTP fallback heartbeat
- `POST /api/tv/devices/:deviceId/applied` — HTTP fallback applied outcome
- `POST /api/tv/devices/:deviceId/operation-failed` — HTTP fallback failure outcome
- `POST /api/tv/devices/:deviceId/unpair` — best-effort maintenance unpair notification

The client accepts either raw JSON responses or `{ "success": true, "data": ... }` envelopes.

### Socket.IO Events
- Server -> Agent: `session:updated`, `resource:assignment-changed`, `device:sync`
- Agent -> Server: `device:heartbeat`, `device:applied`, `device:operation-failed`

---

## Hardware Feasibility Note

The default adapter (`StandardTvDisplayAdapter`) honestly reports:
- **Supported:** `fullscreenDisplay`, `lockDisplay` (in-app screen only)
- **Unsupported:** `overlay`, `inputSwitching`, `hdmiLockSupported`, `remoteInputRestriction`

In-app locks never emit `hdmiLockConfirmed: true`. Add a custom `DisplayAdapter` implementation only after validating real TV/vendor/video-controller hardware against console HDMI inputs.
