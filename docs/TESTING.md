# Testing strategy

| Layer | Command | What it covers |
|---|---|---|
| Types | `npm run typecheck` | Whole repo (client, server, tests). |
| Unit | `npm test` | Pure engine: every Game 01 rule incl. atomic buzz, freeze/resume, exclusion, steals, grading, deadlines at real durations (30/15/10 s), auto-lock, idempotent scoring, stale actions, full 20-question run, joining rules, token secrecy, seat release, reveal maths, atomic persistence + `.bak` fallback, content validation. |
| E2E | `npm run test:e2e` | Builds the app, starts a real server (port 3200, test PIN, `QB_TEST_TIMINGS=1` shortens timers), drives **5 independent browser contexts** (TV 1920×1080, host phone, 3 contestant phones). |
| All | `npm run test:all` | All of the above. |

## E2E scenarios (`tests/e2e/`)

- `game01.spec.ts` — full Game 01: QR join with LAN URL, colour choice, trailer/intro, 3 simultaneous buzzes → one winner, incorrect lockout, manual steal, excluded can't steal, early-buzz freeze, everyone-wrong, typed grading as answers arrive, timeout locks drafts, end early, all-locked early close, MC change-of-mind and lock, MC timeout = incorrect, TF auto-lock at timeout, reveals, points checked on the host after every stage, finish → Game 02 transition placeholder.
- `reliability.spec.ts` — authorisation (contestant/guest can't do host actions, via raw WebSocket), privacy (WebSocket frames inspected on contestant and TV devices), reconnection (network offline/online, page reload restoring draft and locked answer, host reload), seat release on a new device, LAN-address reachability, TV scaling at 720p/1440×900/4K, no horizontal scroll at 320px, PIN rate-limiting.

Screenshots for visual review land in `test-results/screens/`.

## Not covered by automation (do these by hand)

- **Physical devices**: real iPhones/Androids on the venue Wi-Fi, the real TV via HDMI. Not done yet.
- Audio output on the TV speakers.
- Long-session soak (2–3 h) and phones auto-locking repeatedly.
- Restarting the server mid-game (persistence is unit-tested; do one manual kill/restart rehearsal).
- Safari/WebKit quirks (e2e uses Chromium only).

## Pre-show rehearsal checklist

1. `npm start` on the laptop (it prints the PIN and URLs; `caffeinate` keeps the Mac awake).
2. `npm run netcheck`, then open `/check` on every phone.
3. TV: open `http://localhost:3000/tv`, enter the PIN, click "Enable sound & fullscreen".
4. Host phone: `http://<laptop-ip>:3000/host`, enter the PIN.
5. Play a few questions; kill the server (Ctrl+C) and restart it mid-question; confirm everyone recovers.
