# PlayArena TV — Supporting API Reference

Base URL: `<PLAYARENA_BASE_URL>/api/tv` (local dev: `http://localhost:3000/api/tv`)

All JSON endpoints return the standard PlayArena envelope:

- **Success**: `{ "success": true, "data": { ... } }`
- **Error**: `{ "success": false, "error": { "message": "...", "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND" } }`

---

## 1. Pairing APIs (Unauthenticated)

### 1.1 `POST /api/tv/pair/request` (alias: `POST /api/tv/request`) — Request Pairing Code (TV-Initiated)
Creates a single-use 6-digit pairing code (valid for 5 minutes).

**Body Parameters**
| Field | Type | Required | Description |
|---|---|---|---|
| `deviceId` | `string` (2–128) | Yes | Stable unique TV device fingerprint |
| `name` | `string` (1–100) | No | Friendly TV name |
| `platform` | `ANDROID_TV \| GOOGLE_TV \| ANDROID_BOX \| WEB_KIOSK \| OTHER` | No | Device platform (default `ANDROID_TV`) |
| `appVersion` | `string` | No | TV app version |
| `capabilities` | `object` | No | `{ fullScreenDisplay, gameplayOverlay, hdmiSwitching, powerControl }` |

**Response (`201 Created`)**
```json
{
  "success": true,
  "data": {
    "pairingId": "cmy57vgm00001dsjj5tz8zcv3",
    "code": "258188",
    "expiresAt": "2026-12-27T02:21:05.591Z"
  }
}
```

---

### 1.2 `GET /api/tv/pair/status` (alias: `GET /api/tv/status`) — Poll Pairing Status
Polled by the TV while displaying the pairing code. Returns `deviceToken` once when paired by Admin.

**Query Parameters**
| Param | Type | Required | Description |
|---|---|---|---|
| `pairingId` | `string` | Yes | `pairingId` returned from `/api/tv/pair/request` |

**Response (`200 OK`)**
- Pending: `{ "paired": false, "expired": false, "expiresAt": "..." }`
- Paired: `{ "paired": true, "expired": false, "stationDeviceId": "...", "deviceId": "...", "name": "...", "deviceToken": "patv_..." }`

---

### 1.3 `POST /api/tv/pair` — Submit Admin-Generated Pairing Code
Used when Admin generates a 6-digit code in **Admin → TV Devices**.

**Body Parameters**
| Field | Type | Required | Description |
|---|---|---|---|
| `code` | `string` (4–12) | Yes | 6-digit pairing code |
| `deviceId` | `string` (2–128) | Yes | Stable unique TV device ID |
| `name` | `string` | No | Friendly TV name |
| `platform` | `DevicePlatform` | No | Device platform |
| `osVersion` | `string` | No | OS version |
| `appVersion` | `string` | No | TV app version |
| `capabilities` | `object` | No | Hardware capabilities |

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "stationDeviceId": "cmy57...",
    "deviceId": "android-tv-01",
    "deviceToken": "patv_...",
    "snapshot": { "...": "Initial state snapshot" }
  }
}
```

---

## 2. Authenticated Device Operations

All endpoints below require:
```http
Authorization: Bearer <deviceToken>
```
*(For `GET /api/tv/device/stream`, `?token=<deviceToken>` is also accepted.)*

---

### 2.1 `POST /api/tv/device/heartbeat` — Heartbeat
Reports device health, version, uptime, and capabilities. Updates `status` (`ONLINE` / `DEGRADED`) and `lastSeenAt`.

**Body Parameters**
| Field | Type | Required | Description |
|---|---|---|---|
| `status` | `"ONLINE" \| "DEGRADED"` | No | Device health status (default `ONLINE`) |
| `appVersion` | `string` | No | TV app version |
| `osVersion` | `string` | No | OS version |
| `uptimeSeconds` | `number` | No | Device uptime in seconds |
| `activeSessionId` | `string \| null` | No | Currently rendered session ID |
| `displayState` | `string` | No | Current TV UI state |
| `capabilities` | `object` | No | Hardware capability flags |
| `extra` | `object` | No | Additional diagnostic metadata |

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "id": "cmy57...",
    "deviceId": "android-tv-01",
    "status": "ONLINE",
    "lastSeenAt": "2026-12-27T02:20:00.000Z",
    "serverTime": "2026-12-27T02:20:00.000Z"
  }
}
```

---

### 2.2 `GET /api/tv/device/state` — Status & Authoritative Snapshot
Returns the authoritative station status, assigned PS5/Xbox resource, active session (only `ACTIVE` once approved via QR check-in or admin), QR check-in URL, next booking, and pending commands.

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "serverTime": "2026-12-27T02:20:00.000Z",
    "device": {
      "id": "cmy57...",
      "deviceId": "android-tv-01",
      "name": "PS5 Station 1 TV",
      "platform": "ANDROID_TV",
      "status": "ONLINE",
      "capabilities": {},
      "displayConfig": {
        "overlayEnabled": true,
        "overlayPosition": "top-right",
        "warningThresholdSeconds": 300,
        "lockBehavior": "FULLSCREEN_LOCK",
        "showBookingQr": true,
        "theme": "arena"
      }
    },
    "assignment": {
      "id": "cmy58...",
      "resourceId": "res_ps5_01",
      "consoleType": "PS5",
      "hdmiInput": "HDMI 1",
      "resource": {
        "id": "res_ps5_01",
        "name": "PS5 Station #1",
        "code": "PS5-01",
        "status": "ACTIVE",
        "activity": { "id": "act_01", "name": "Game Zone", "type": "GAME_ZONE", "slug": "game-zone" },
        "games": [{ "id": "game_01", "name": "FIFA 25", "slug": "fifa-25" }]
      }
    },
    "session": {
      "state": "IDLE",
      "bookingId": null,
      "bookingNo": null,
      "gameName": null,
      "startedAt": null,
      "endsAt": null,
      "remainingSeconds": 0
    },
    "qr": {
      "mode": "SESSION_CHECK_IN",
      "url": "http://localhost:3000/tv/session/bkg_01",
      "bookingId": "bkg_01",
      "bookingNo": "PA-1024",
      "checkInStatus": "PENDING"
    },
    "nextBooking": null,
    "pendingCommands": []
  }
}
```

---

### 2.3 `GET /api/tv/device/ping` & `POST /api/tv/device/ping` — Ping
Lightweight connectivity & server-clock check. Updates `lastSeenAt` and returns `pong: true` + `serverTime`.

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "pong": true,
    "serverTime": "2026-12-27T02:20:00.000Z",
    "deviceId": "android-tv-01",
    "status": "ONLINE",
    "resourceId": "res_ps5_01"
  }
}
```

---

### 2.4 `GET /api/tv/device/qr` — Current Session / Booking QR
Returns the QR code payload for the TV screen.

- When a booking is currently active and awaiting customer check-in (`tvCheckInStatus === "PENDING"`), `mode` is `"SESSION_CHECK_IN"` and `url` points to `/booking/<bookingId>/approval`.
- When no booking is awaiting check-in, `mode` is `"BOOK_STATION"` and `url` points to `/explore/<resourceId>`.

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "mode": "SESSION_CHECK_IN",
    "url": "http://localhost:3000/booking/bkg_01/approval",
    "bookingId": "bkg_01",
    "bookingNo": "PA-1024",
    "checkInStatus": "PENDING",
    "resourceId": "res_ps5_01",
    "resourceName": "PS5 Station #1",
    "consoleType": "PS5",
    "serverTime": "2026-12-27T02:20:00.000Z"
  }
}
```

---

### 2.5 `GET /api/tv/device/stream` — Realtime SSE Stream
Opens a persistent `text/event-stream` connection. Sends `state:snapshot` immediately on connect and pushes:
- `state:snapshot` — on booking creation/cancellation or QR approval/denial
- `device:config` — when display config or resource mapping changes
- `device:command` — remote commands (`DIAGNOSTIC_PING`, `SESSION_START`, `LOCK_REQUEST`, `UNLOCK_REQUEST`)
- `device:revoked` — when revoked/unpaired by admin

---

### 2.6 `GET /api/tv/device/me` & `GET /api/tv/device/config`
- `/api/tv/device/me`: Returns device identity and active resource/console assignment.
- `/api/tv/device/config`: Returns `displayConfig`, `capabilities`, and assignment summary.

---

### 2.7 `POST /api/tv/device/commands/:id/ack` — Acknowledge Command
**Path Parameter**: `id` (command ID)

**Body Parameters**
| Field | Type | Required | Description |
|---|---|---|---|
| `status` | `"ACKNOWLEDGED" \| "SUCCEEDED" \| "FAILED" \| "UNSUPPORTED"` | Yes | Execution status |
| `result` | `object` | No | Result metadata |
| `errorMessage` | `string` (max 500) | No | Failure reason |

---

### 2.8 `POST /api/tv/device/events` — Submit Device Audit Event
**Body Parameters**
| Field | Type | Required | Description |
|---|---|---|---|
| `eventType` | `string` (1–80) | Yes | Event name (e.g. `DISPLAY_APPLIED`) |
| `payload` | `object` | No | Event details |

---

## 3. QR Check-In Web Flow (Customer Mobile Browser)

1. Customer books a session for a PS5/Xbox resource (`tvCheckInStatus` starts as `PENDING`).
2. TV stays locked and displays the QR pointing to `/booking/<bookingId>/approval` (legacy `/tv/session/<bookingId>` redirects there).
3. Customer scans the QR code on their phone:
   - If the logged-in user **owns the booking**: displays **Approve & Start** and **Deny** buttons (enabled during the active slot when not admin-locked).
   - Clicking **Approve & Start** sets `tvCheckInStatus = "APPROVED"`, sends `SESSION_START` + `UNLOCK_REQUEST` commands, pushes `state:snapshot`, and returns the live TV command acknowledgement outcome.
   - Clicking **Deny** sets `tvCheckInStatus = "DENIED"` and keeps the TV locked.
   - If the scanning user **did not book the session**: displays an access-denied error page.
