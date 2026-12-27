# PlayArena TV Agent

A real-time station operation client for the PlayArena Game Zone. The existing PlayArena Next.js application owns configuration, management, bookings, pricing, payments and session decisions. The agent runs at each gaming station and executes the current session state through a supported display/control integration.

## Purpose

- Show a live remaining-time counter while a customer plays, where the display hardware supports overlay.
- Receive start, pause, resume, extend and end updates over Socket.IO.
- Show a warning before expiry and lock the station display at session end using a compatible control method.
- Map physical hardware to a PlayArena resource and report online, offline and execution status.
- Reconnect and restore the latest authoritative session state after a restart or network interruption.

## Application boundaries

| PlayArena Next.js | PlayArena TV Agent |
|---|---|
| Resource and device configuration | Register and identify the installed device |
| Pricing, booking and payments | Render current session state |
| Session lifecycle and billing | Execute display commands and report results |
| Resource-to-device mapping | Show assigned resource and connection status |
| Staff dashboard and permissions | Minimal pairing and diagnostic screens |

The agent is not a second admin dashboard. It does not calculate charges, accept payments, or independently start sessions. A long-running Socket.IO service may be deployed alongside Next.js; it transports updates and does not own business rules.

## Hardware feasibility

**A normal Android TV APK cannot be assumed to overlay a PS5/Xbox HDMI picture or lock that HDMI input.** An Android app can render its own full-screen countdown and lock screen, but HDMI input is a separate source. Actual in-game overlay and display locking require a tested, compatible TV/vendor integration or dedicated video hardware capable of those functions. Input switching alone does not provide an overlay. A display lock does not necessarily stop the console or save a game.

Before choosing hardware, verify overlay over the console input, ability to switch to a lock screen, remote input restrictions, and compatibility with the console's video modes. If unsupported, use a separate timer display or an agent-only screen and staff-managed session enforcement. Do not promise automatic locking until validated.

## PlayArena Next.js pages

- Game Zone overview: all resources, active sessions, time remaining, device health.
- Resources: create/edit gaming stations and assign console type and pricing plans.
- Resource details: assigned hardware, current session, history and available controls.
- Devices: list paired agents, last seen, capabilities, assignment and status.
- Pair device: enter code displayed by the agent and assign a resource.
- Live session controls: start, pause, resume, extend and end.
- Session history: session events, billing reference and operational failures.
- Pricing and booking pages: reuse existing PlayArena functionality.

## TV Agent screens

- Startup and connection status.
- Server setup and pairing (initial installation only).
- Idle/locked station screen with resource name and optional booking QR.
- Active session: small countdown overlay on supported hardware, otherwise full-screen timer or separate display.
- Ending-soon warning.
- Paused and completed/locked display states.
- Offline/reconnecting state.
- Device information and pairing reset for authorized maintenance.

These are mostly display states of one agent, not separate administrative pages.

## Session flow

1. Staff configures a resource and pairs a physical device in PlayArena.
2. Staff starts a session or a confirmed booking becomes eligible to start under PlayArena rules.
3. Next.js persists the session and publishes an update via the realtime service.
4. The assigned agent fetches the current state, renders the timer and applies supported display actions.
5. Pause, resume and extension updates synchronize in the same way.
6. At expiry, the agent shows the locked state locally and the backend finalizes the session. The agent reports whether the hardware action succeeded.
7. On reconnect, the agent retrieves the latest state instead of relying on missed events.

## Suggested stack

- Existing PlayArena: Next.js, TypeScript, Prisma, PostgreSQL.
- Realtime: Node.js and Socket.IO, deployed as a persistent service.
- TV agent: Kotlin, Android TV / Google TV, Jetpack Compose for TV; select a different runtime if the hardware requires it.
- Deployment: Docker Compose / Dokploy for backend services; install the agent on compatible hardware.

## Development roadmap

1. Implement resource/device mapping and session state in PlayArena.
2. Build pairing, agent screens, countdown and real-time synchronization.
3. Prototype overlay and locking on the actual TV or controller; add a hardware adapter only after validation.
4. Add monitoring, reconnect recovery and operational testing.
5. Integrate customer QR booking and existing payment flow as needed.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the detailed system design, mapping, communication, session lifecycle and failure handling.
