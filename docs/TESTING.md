# Testing strategy

| Layer | Command | What it covers |
|---|---|---|
| Types | `npm run typecheck` | Whole repo (client, server, tests). |
| Unit | `npm test` | Pure engine: every Game 01 rule incl. atomic buzz, freeze/resume, exclusion, steals, grading, deadlines at real durations (30/15/10 s), auto-lock, idempotent scoring, stale actions, full 20-question run, joining rules, token secrecy, seat release, reveal maths, atomic persistence + `.bak` fallback, content validation. |
| E2E | `npm run test:e2e` | Builds the app, starts a real server (port 3200, test PIN, `QB_TEST_TIMINGS=1` shortens timers), drives **5 independent browser contexts** (TV 1920×1080, host phone, 3 contestant phones). Two projects: `chromium` (everything) and `webkit` (tests tagged `@webkit`). Restart and rate-limit tests spawn their own servers (ports 3201/3202). |
| All | `npm run test:all` | All of the above. |

## E2E scenarios (`tests/e2e/`)

- `game01.spec.ts` — full Game 01: QR join with LAN URL, colour choice, trailer/intro, 3 simultaneous buzzes → one winner, incorrect lockout, manual steal, excluded can't steal, early-buzz freeze, everyone-wrong, typed grading as answers arrive, timeout locks drafts, end early, all-locked early close, MC change-of-mind and lock, MC timeout = incorrect, TF auto-lock at timeout, reveals, points checked on the host after every stage, finish → Game 02 transition placeholder.
- `reliability.spec.ts` — authorisation (contestant/guest can't do host actions, via raw WebSocket), privacy (WebSocket frames inspected on contestant and TV devices), reconnection (network offline/online, page reload restoring draft and locked answer, host reload), seat release on a new device, LAN-address reachability, TV scaling at 720p/1440×900/4K, no horizontal scroll at 320px, PIN rate-limiting.

- `game02.spec.ts` — Bullshit or Britain: voting locked until the headline finishes, change-of-mind, all-locked verdict, stamp/winners/explanation/attribution, nobody correct, everyone correct, timeout auto-submit, reconnect during reveal, no auto-advance, cumulative points.
- `game03.spec.ts` — Out of Order: same initial order everywhere, real handle drag, ▲▼ buttons, reload restores draft, timeout auto-submit, chronological travel + date stamps, single and double perfect timelines, per-set scoring.
- `game04.spec.ts` — A Shot in the Dark: separators, invalid-input hint, timeout draft submission, guesses held with no answer on the wire, rolling reveal, nice/ridiculous/bullseye/impressive tiers, two bullseyes, missing guess, zero guess, reconnect during results, scoring vs `scoreShot`.
- `show.spec.ts` — one continuous session through all four games to the Game 05 placeholder; contestants never rejoin; cumulative totals checked.
- `restart.spec.ts` — server SIGKILLed mid-question, restarted; every device reconnects unaided; scores, locked guesses and drafts survive; deadline that passed during downtime closes on restart. (Chromium + WebKit.)
- `mobile.spec.ts` — phone controllers at 320 px on Chromium and WebKit: G02 vote, G03 drag + buttons + reload, G04 numeric input, no sideways scroll.
- `game05.spec.ts` — The Connection: simultaneous buzz, freeze until next clue, two frozen at once, manual reopen, frozen can't buzz, thaw + shatter on clue 2, +5/+10/+3/+2/+1 tiers, undo of a wrong CORRECT, timed freeze with countdown, hint during freeze, reload while frozen, natural expiry, host-only reveal, privacy on the wire, all 11 connections.
- `rehearsal.spec.ts` — rehearsal isolation: separate code/QR/contestants/scores, live identities restored on return without rejoining, rehearsal resumed on re-entry, jump hidden on live, entry locked (UI + server) once the live show starts.
- `restart.spec.ts` now also kills the server while a contestant is frozen (Chromium + WebKit).
- `ratelimit.spec.ts` — PIN brute-force lockout on an isolated server.

Screenshots for visual review land in `test-screens/` (git-ignored).

## Not covered by automation (do these by hand)

- **Physical devices**: real iPhones/Androids on the venue Wi-Fi, the real TV via HDMI. Not done yet.
- Audio output on the TV speakers.
- Long-session soak (2–3 h) and phones auto-locking repeatedly.
- A manual kill/restart rehearsal on the real laptop (automated SIGKILL + restart is covered by `restart.spec.ts`).
- Physical iPhone Safari (WebKit automation covers the engine, not real touch hardware, iOS keyboards or auto-lock).
- Real touch drag feel in Game 03 on an actual phone.

## Pre-show rehearsal checklist

1. `npm start` on the laptop (it prints the PIN and URLs; `caffeinate` keeps the Mac awake).
2. `npm run netcheck`, then open `/check` on every phone.
3. TV: open `http://localhost:3000/tv`, enter the PIN, click "Enable sound & fullscreen".
4. Host phone: `http://<laptop-ip>:3000/host`, enter the PIN.
5. Play a few questions of every game; kill the server (Ctrl+C) and restart it mid-question; confirm everyone recovers.
6. In Game 03, have each contestant drag cards on their own phone (long event text) before the show.
7. In Game 01, deliberately mis-mark a buzz and use **↶ Undo** so you know where it is.
8. Practise in **rehearsal mode** (host drawer → Enter rehearsal mode, from the live lobby): contestants join the practice session, you can jump to any game, and nothing touches the live show. Tap **Back to live show** when done.
9. In Game 05, deliberately mark someone wrong at clue 1 and at clue 3 to see both freeze types and the shatter.
