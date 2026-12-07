# Implementation status

Last updated: 7 December 2026 (Game 08 — The Blind Bet). Show date: **Saturday 12 December 2026**.

Legend: `[ ]` not started · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests · `[M]` manually verified by the producer · `[?]` outstanding decision/dependency · `[D]` deferred.
**Automated ≠ physical.** `[x]` means verified in automated browsers (Chromium; WebKit for phone controls) on one machine. Real phones/TV have only been used by the producer for a manual run of Game 01.

## Core platform

- [x] Session creation, 5-char join code, new-session reset
- [x] Custom QR code on the TV using the laptop's LAN address (never localhost; `PUBLIC_HOST` override)
- [x] Contestant joining: unique name (≤16) + unique colour (8), server-enforced
- [x] Host + TV authentication (PIN → device token), brute-force lockout
- [x] Server-authoritative state, serial action processing, clone-and-commit reducers
- [x] Per-role server-side view filtering (answers/submissions/tokens never leak) — verified on the wire for all four games
- [x] Real-time sync; server clock offset estimation; reconnect-proof reveal choreography
- [x] Atomic persistence (temp + fsync + rename, `.bak` fallback) — unit-tested **and** e2e: server SIGKILLed mid-question and restarted, all devices recovered without reloads
- [x] Auto-reconnect (backoff, wake/visibility/online triggers, silence watchdog)
- [x] Seat release for lost phones
- [x] Host-controlled show flow: Lobby → Trailer → G01 → G02 → G03 → G04 → G05 → (Game 06 Jeopardy parked: host taps "Skip Jeopardy (parked)") → G07 → G08 → Game 09 placeholder (one continuous session verified, no rejoining)
- [x] Idempotent points ledger; cumulative totals across games (host-only display)
- [x] **One-step undo of the latest host grading decision** (Game 01) with ledger rollback; refused once gameplay moves on
- [x] Per-game themed TV introductions (placeholders for rules/mini-trailers)
- [~] **Native animated rules screens** (show-wide requirement): reusable `RulesScreen` built; **Game 08 has one** (stays up until Start game). Games 01–05 and 07 still show the placeholder box.
- [x] Private player actions (`privateToActor`): broadcast to host + acting contestant only; state revision hidden from non-host views (Game 08 bid locks)
- [x] **Isolated rehearsal mode**: a separate session (own join code, contestants, device tokens, scores, save file) entered from the live lobby only, with confirmation; locked once the live show starts (UI + server); TV/host/phones clearly badged; jump to any implemented game (optional score reset) only inside rehearsal; returning to live restores everyone's live identity without rejoining
- [x] Network check (`/check`, host device latencies, `npm run netcheck`)
- [x] Mac sleep prevention (`caffeinate`), TV Screen Wake Lock
- [~] Phone screen wake lock unavailable over plain HTTP; phones reconnect if they sleep
- [x] Reduced-motion support (global)
- [M] Game 01 played manually by the producer on real devices (6–7 Dec 2026)
- [~] Sound cues: synthesised placeholders — not yet listened to on the TV for Games 02–04
- [?] Final trailer, game intros/mini-trailers, sound design, logo
- [D] Global scoring balance, bonuses, deductions, comeback mechanics, contestant/host powers, final leaderboard
- [D] Smart lighting

## Games

| # | Game | Spec | Status |
|---|---|---|---|
| 1 | The Big Fat Quiz of 2026 | [01](games/01-big-fat-quiz.md) | **[x] Playable** · [M] manually played. Batch 02 decisions applied (auto-reveal when all wrong, auto-submit selections, undo). Placeholder questions/points. |
| 2 | Bullshit or Britain | [02](games/02-bullshit-or-britain.md) | **[x] Playable end-to-end** (automated). Approved bank loaded; **sources unverified**; points placeholder (2). |
| 3 | Out of Order | [03](games/03-out-of-order.md) | **[x] Playable end-to-end** (automated, incl. drag on Chromium + WebKit). **Dates provisional; Set 5 answer key BLOCKED.** |
| 4 | A Shot in the Dark | [04](games/04-a-shot-in-the-dark.md) | **[x] Playable end-to-end** (automated). Scoring locked; defaults approved. **Producer-approved question bank loaded (7 Dec)**; calculated answers cross-checked; some sources still to be independently checked (listed in the spec). |
| 5 | The Connection | [05](games/05-the-connection.md) | **[x] Playable end-to-end** (automated). Freezing/thawing, five tiers, undo; clue/hint reveal reopening buzzers approved. **Content unverified (river-branches check).** |
| 6 | Jeopardy → 06A Name That Tune / 06B Finish That Lyric | — | [D] Jeopardy **parked** (host skips it). 06A/06B planned under a separate prompt; not started, lineup unchanged |
| 7 | The Specialist Round | [07](games/07-specialist-round.md) | **[x] Playable end-to-end** (automated). 90 approved questions loaded; private Arsenal import (host panel or CLI); guest isolated from show scores. **Real Arsenal bank and factual QA outstanding.** |
| 8 | The Blind Bet | [08](games/08-the-blind-bet.md) | **[x] Playable end-to-end** (automated). All ten approved categories; native rules screen; private bids, sudden death, recovery lock. **Reference banks not compiled** (optional host aid shows "NOT COMPILED"). Delegated defaults listed in the spec. |
| 9 | The Final Gamble | — | [ ] Finale being reconsidered — awaiting spec |

## Verification log

- 2026-12-07 (Game 08) — typecheck clean; **161 unit tests** (22 new for Game 08); **30 Playwright e2e runs (24 Chromium + 6 WebKit), all passing**, incl. Game 08 end-to-end (all ten categories, frame-count privacy for locks, two- and three-way sudden death, recovery lock, undo), raw-socket bid-integrity/race test, SIGKILL restart mid-bidding and mid-challenge (Chromium + WebKit), 320 px phone/host (Chromium + WebKit), rehearsal jump, and the full show through G08. TV, host and phone screenshots reviewed; fixes applied (jagged outline on oversized numbers, eliminated-card overlap, sudden-death result colour, rules-card spacing, host tag contrast, 320 px lock rows).
- 2026-12-07 (Game 07) — typecheck clean; **139 unit tests**; **23 Playwright e2e runs (19 Chromium + 4 WebKit), all passing** (see TESTING.md) incl. Game 07 end-to-end, five-browser full show through G07, three crash/restart scenarios (G04, G05 freeze, G07 mid-turn) on Chromium + WebKit, 320 px host panel on WebKit. Game 07 screenshots reviewed.
- 2026-12-07 (Batch 03) — typecheck clean; **105 unit tests** pass (after the Game 04 content correction); **20 Playwright e2e runs** pass (17 Chromium + 3 WebKit): Games 01–05 end-to-end, five-game show, rehearsal isolation, two server crash/restart scenarios (incl. mid-freeze), mobile controllers incl. Game 05 frost on WebKit. Screenshots of every major Game 05 and rehearsal state reviewed.
- 2026-12-07 (Batch 02) — `npm run typecheck` clean; **85 unit tests** pass; **17 Playwright e2e runs** pass (15 Chromium + 2 WebKit): each game end-to-end in 5 browser contexts, full four-game show, server crash/restart, mobile controllers on WebKit, authorisation, privacy, reconnection, seat release, LAN reachability, layout, rate limiting. Screenshots of every major TV/phone state reviewed (`test-screens/`, not committed).
- 2026-12-07 — Producer manually played Game 01 on real devices.
- 2026-12-07 (Batch 01) — 27 unit + 8 e2e; `caffeinate` verified.
- Not yet: Games 02–05, 07, 08 and rehearsal mode on physical phones/TV, audio on TV speakers, physical iPhone Safari (WebKit automation only), multi-hour soak.

## Open decisions for the producer

1. Global scoring values (Games 01/02 points remain configurable placeholders by decision).
2. Content verification: Game 02 sources, Game 03 dates and Set 5 (to be handled separately), Game 04 independent source checks (listed in its spec), Game 05 explanations, Game 07 factual QA (flags listed in its spec).
3. Game 07: real Arsenal bank to be imported privately by Alise; physical rehearsal of the phone hand-over.
4. Game 07 delegated defaults to glance at: subjects auto-assigned (Alise → Friends, others by join order, host can swap before the first turn); guest colour = first free colour if his preferred one is taken.
5. **Repository visibility:** it is public and holds answer keys. Check `gh repo view --json visibility` before any push and remind the producer if it is still public; never push private content (`data/private/`) or personal information.
6. Game 08: compile (or drop) the optional reference banks; confirm the five delegated defaults listed in its spec (stale-lock grace, recovery lock, sudden-death order, pause after elimination, end recap).

Decided 7 Dec 2026: Game 01/02 points stay configurable; Game 04 defaults approved and its question bank replaced with the producer-approved canonical answers; Game 02 one-tap next confirmed; Game 03 name confirmed; Game 05 clue/hint reveal reopens buzzers (freeze restrictions preserved).

