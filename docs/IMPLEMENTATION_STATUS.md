# Implementation status

Last updated: 7 December 2026. Show date: **Saturday 12 December 2026**.

Legend: `[ ]` not started · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests · `[?]` outstanding decision/dependency · `[D]` deferred.
**No physical-device testing has happened yet.** `[x]` = automated browsers on one machine.

## Core platform

- [x] Session creation (one show session per server; host can start a new session) and 5-char join code
- [x] Custom QR code on the TV using the laptop's LAN address (never localhost; `PUBLIC_HOST` override)
- [x] Contestant joining: name (≤16 chars, unique) + unique colour from 8, enforced server-side
- [x] Host authentication (PIN → device token), TV authentication (same PIN), brute-force lockout
- [x] Server-authoritative state, serial action processing, clone-and-commit reducers
- [x] Per-role server-side view filtering (answers/submissions/tokens never leak)
- [x] Real-time sync to all devices; server clock offset estimation
- [x] Atomic state persistence (temp + fsync + rename, `.bak` fallback) — unit-tested
- [x] Auto-reconnect (backoff, wake/visibility/online triggers, silence watchdog) — e2e network drop + reload
- [x] Seat release for contestants who lose their phone (points kept, old device signed out)
- [x] Host-controlled show flow: lobby → trailer placeholder → game intro placeholder → game → transition placeholder
- [x] Idempotent points ledger with derived totals (host-only display)
- [x] Server-side deadlines and tick
- [x] Network check: `/check` page, host device list with latency, `npm run netcheck`
- [x] Prevent Mac sleep: server runs `caffeinate -dims -w <pid>` (verified: sleep assertion held, exits with server); TV requests Screen Wake Lock
- [~] Phones' screen wake lock: not available over plain HTTP on the LAN. Phones that auto-lock reconnect automatically. Recommend contestants set auto-lock to "Never" for the show.
- [x] Design system foundation (tokens, themes, motion, sound cues, components)
- [~] Sound cues: synthesised placeholders, not listened to on the TV yet
- [?] Final trailer, game intros, sound design, logo (to be supplied)
- [D] Global scoring, bonuses, deductions, comeback mechanics, powers, leaderboard timing
- [D] Universal recovery controls (undo judgement etc.)
- [D] Smart lighting integration

## Games

| # | Game | Spec | Status |
|---|---|---|---|
| 1 | The Big Fat Quiz of 2026 | [docs/games/01-big-fat-quiz.md](games/01-big-fat-quiz.md) | **[x] Playable end-to-end** (automated). Placeholder questions. Open questions listed in the spec's Discrepancies section. |
| 2 | Bullshit or Britain | — | [ ] Awaiting spec (TV shows transition placeholder) |
| 3 | Before or After | — | [ ] Awaiting spec |
| 4 | A Shot in the Dark | — | [ ] Awaiting spec |
| 5 | The Connection | — | [ ] Awaiting spec |
| 6 | Jeopardy | — | [ ] Awaiting spec |
| 7 | The Specialist Round | — | [ ] Awaiting spec |
| 8 | The Blind Bet | — | [ ] Awaiting spec |
| 9 | The Final Gamble | — | [ ] Awaiting spec |

## Verification log

- 2026-12-07 — `npm run typecheck` clean; 27 unit tests pass; 8 Playwright e2e tests pass (full Game 01 in 5 browser contexts + reliability suite). Visual review of TV (1920×1080, 720p, 4K scaling) and phones (390 and 320 px) via screenshots.
- 2026-12-07 — `caffeinate` verified holding `PreventUserIdleSystemSleep` while the server runs.
- Not yet: physical phones, real TV/HDMI, audio, Safari, multi-hour soak, mid-show server restart rehearsal.

## Open decisions for the producer

See "Discrepancies, interpretations and gaps" at the end of [docs/games/01-big-fat-quiz.md](games/01-big-fat-quiz.md). Most pressing:
1. FFF: nobody buzzes / everyone wrong → host-tap reveal (current) or automatic?
2. MC/TF timeout: auto-lock an unconfirmed selection (current default)?
3. Point values (placeholder 10 each).
4. Undo for a mis-tapped judgement?
