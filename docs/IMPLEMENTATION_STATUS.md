# Implementation status

Last updated: 8 December 2026, evening — Phase 2.1 + 2.2 + the producer's rehearsal-round changes, all pushed to `main` (see `docs/13-phase-2-2.md` last section). **In progress: physical rehearsals.** Show date: **Saturday 12 December 2026**.

Legend: `[ ]` not started · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests · `[M]` manually verified by the producer · `[?]` outstanding decision/dependency · `[D]` deferred.
**Automated ≠ physical.** `[x]` means verified in automated browsers (Chromium; WebKit for phone controls) on one machine. Real phones/TV have only been used by the producer for a manual run of Game 01.

## Core platform

- [x] Session creation, 5-char join code, new-session reset
- [x] Custom QR code on the TV using the laptop's LAN address (never localhost; `PUBLIC_HOST` override)
- [x] **Phase 2 registration**: preset roster (Alise/Keisha/Keira = stable ids), private profile (display name ≤16, colour, optional photo, opening quote), secret until each intro (host included)
- [x] Host + TV authentication (PIN → device token), brute-force lockout
- [x] Server-authoritative state, serial action processing, clone-and-commit reducers
- [x] Per-role server-side view filtering (answers/submissions/tokens never leak) — verified on the wire for all four games
- [x] Real-time sync; server clock offset estimation; reconnect-proof reveal choreography
- [x] Atomic persistence (temp + fsync + rename, `.bak` fallback) — unit-tested **and** e2e: server SIGKILLed mid-question and restarted, all devices recovered without reloads
- [x] Auto-reconnect (backoff, wake/visibility/online triggers, silence watchdog)
- [x] Seat release for lost phones
- [x] **Whole-show layer (Phase 1, `docs/10-whole-show.md`)**: opening order (superseded by the Phase 2 opening ceremony); round-winner celebration after every game (round points only, tie wheel persisted, all-zero = no rule, guest eligible in Game 7); House Rules (max 3, private proposals, approve/edit/revise/reject/decline/defer, replace when full, repeal, log); three-tap RULE BREAK! (dedupe, undo, deferred while live); Headmaster; Diplomatic Immunity (data-driven, derived from the ledger; six provisional live placements since Phase 2); TV takeover queue (safe moments only) with Chaos Panel controls; pause/intermission at safe boundaries only; soundboard + separate music/SFX volume; iPad production desk + phone fallback; phone RULES (n) button + shield count. See the spec's status section for details and open decisions.
- [x] **Phase 2.1 opening ceremony**: trailer → 2 s black → Alise / Keisha / Keira (audio-driven reveals, live self-introductions, contestant-led handovers from their phones, TV reminder) → host-ready → host starts his own entrance → card holds → Continue show → live welcome. Four bespoke 3D introduction cards. Official branding + native logo. See `docs/12-phase-2-1.md`.
- [x] Host-controlled show flow (Phase 2, opening amended by 2.1): Lobby → Trailer → Contestant-led intros → Host entrance → Live welcome → Headmaster → Act I → G1–G3 → leaderboard → Act II → G4, G5, 6A, 6B → leaderboard → Act III → G7, G8, Game 9 (parked, skipped) → Awards → Grand finale → Credits. Each game: title → demo → ready → play → recap → ROUND COMPLETE → reveal → House Rule.
- [x] **Phase 2 production layer** (`docs/11-phase-2.md`): signature moments, leaderboard races, discretionary points, awards, finale, generated audio library, iPad production desk, phone moments/forfeits — see that file's status section.
- [x] Idempotent points ledger; cumulative totals across games (host-only display)
- [x] **One-step undo of the latest host grading decision** (Game 01) with ledger rollback; refused once gameplay moves on
- [x] **Every implemented game** has a title sequence, a host-stepped native animated demo and a ready card (6A/6B/8 keep their RulesScreen as the ready card). No placeholder boxes remain.
- [x] Music media: local files under `media/` served at `/media/…`; TV clip player (sample-accurate, never layered, no replay on reconnect); host readiness badges (placeholder / real / missing + TV decode result); `npm run media:check`, `media:extract`, `media:placeholders`
- [x] Private player actions (`privateToActor`): broadcast to host + acting contestant only; state revision hidden from non-host views (Game 08 bid locks)
- [x] **Phase 2.2 quick rehearsal** (`docs/13-phase-2-2.md`): simulated seats (default all three; any can be made real), automatic answers through the real player actions, Skip opening / Jump to round / Reset (keep seats) on the rehearsal bar; never in the live show.
- [x] **Isolated rehearsal mode**: a separate session (own join code, contestants, device tokens, scores, save file) entered from the live lobby only, with confirmation; locked once the live show starts (UI + server); TV/host/phones clearly badged; jump to any implemented game (optional score reset) only inside rehearsal; returning to live restores everyone's live identity without rejoining
- [x] Network check (`/check`, host device latencies, `npm run netcheck`)
- [x] Mac sleep prevention (`caffeinate`), TV Screen Wake Lock
- [~] Phone screen wake lock unavailable over plain HTTP; phones reconnect if they sleep
- [x] Reduced-motion support (global)
- [M] Game 01 played manually by the producer on real devices (6–7 Dec 2026)
- [~] Sound: 58 original cues generated in-repo (`public/audio/show`), correct/incorrect + whole-show + soundboard use them; other game cues remain Web Audio synthesis. **Nothing listened to on the TV/speakers yet.**
- [x] Owner media (8 Dec): opening trailer (HEVC original kept; H.264 copy plays) and all four narrations in place and cue-checked (`media/show/README.md`). [?] Finale trailer and logo artwork not supplied (fallbacks). [?] Keira's cue sheet adjusted to her actual recording (reveal 54 s, name end 55.6 s) — confirm by ear.
- [x] Show name: **The Big Fam Quiz of the Year 2026** (`src/config/brand.ts`).
- [x] Host discretionary points (championship only), scheduled leaderboards, awards, final podium (Phase 2)
- [D] Smart lighting

## Games

| # | Game | Spec | Status |
|---|---|---|---|
| 1 | The Big Fat Quiz of 2026 | [01](games/01-big-fat-quiz.md) | **[x] Playable** · [M] manually played (pre-Phase 2, placeholder bank). **Final locked 20-question bank integrated (8 Dec)**, source-backed by the producer; immunity typed Q3 (Q08) + MC Q4 (Q14) revalidated; +10 approved. |
| 2 | Bullshit or Britain | [02](games/02-bullshit-or-britain.md) | **[x] Playable end-to-end** (automated). Approved bank loaded; **sources unverified**; +5 per correct (approved). |
| 3 | Out of Order | [03](games/03-out-of-order.md) | **[x] Playable end-to-end** (automated, incl. drag on Chromium + WebKit). **Dates provisional; Set 5 answer key BLOCKED.** |
| 4 | A Shot in the Dark | [04](games/04-a-shot-in-the-dark.md) | **[x] Playable end-to-end** (automated). Scoring locked; defaults approved. **Producer-approved question bank loaded (7 Dec)**; calculated answers cross-checked; some sources still to be independently checked (listed in the spec). |
| 5 | The Connection | [05](games/05-the-connection.md) | **[x] Playable end-to-end** (automated). Freezing/thawing, five tiers, undo; clue/hint reveal reopening buzzers approved. **Content unverified (river-branches check).** |
| 6A | Name That Tune | [06](games/06-music-games.md) | **[x] Playable end-to-end** (automated). Locked ten-track bank, clues and credits; 1/2/3/5-s clips, capture-at-buzz, two clues, title-gated bonuses. **PLACEHOLDER audio**; credits to confirm against real recordings. |
| 6B | Finish That Lyric | [06](games/06-music-games.md) | **[x] Playable end-to-end** (automated). Nine turns, automatic cut, THE FLOOR IS OPEN trapdoor, steal + final chance, reveal + continuation. **All songs, audio, timings and lyrics are PLACEHOLDERS.** |
| 7 | The Specialist Round | [07](games/07-specialist-round.md) | **[x] Playable end-to-end** (automated). 90 approved questions loaded; private Arsenal import (host panel or CLI); guest isolated from show scores. **Real Arsenal bank and factual QA outstanding.** |
| 8 | The Blind Bet | [08](games/08-the-blind-bet.md) | **[x] Playable end-to-end** (automated). All ten approved categories; native rules screen; private bids, sudden death, recovery lock. **Reference banks not compiled** (optional host aid shows "NOT COMPILED"). Delegated defaults listed in the spec. |
| 9 | Game 9 (to be announced) | — | [D] Separate future package (personalised finale); slot kept and skipped. Don't implement or revive the old Final Gamble. |

## Verification log

- 2026-12-08 evening (rehearsal round 2) — typecheck clean; **234 unit tests**. First full Playwright run after the thumb-bar layout failed widely: (1) the phone host overflowed by 13 px (act-progress row) so taps missed — fixed; (2) the new first-immunity explainer covered test phones' controls — fixtures now dismiss it. Game 01 re-run passes; a full re-run was started — see the next entry, or re-run `npm run test:e2e`.

- 2026-12-08 (Phase 2.2 quick rehearsal) — typecheck clean; **232 unit tests** (5 new in `sims.test.ts`). Full Playwright run: 38/43 passed; the 5 failures were older rehearsal tests (and the new spec) assuming an empty rehearsal lobby — fixed with an `allSeatsReal` fixture and a fresh rehearsal session in `phase22.spec.ts`; those four spec files then re-run **14/14** (Chromium + WebKit). No single clean full run after the fix. Not yet used on the physical devices.

- 2026-12-08 (Phase 2.1) — typecheck clean; production build OK; **227 unit tests** (4 new Phase 2.1 ceremony tests + updated opening/desk/privacy tests); **Playwright 41/41 passed** (Chromium + WebKit, 22.6 min) incl. new `phase21.spec.ts` on both engines (3 s cut of the real trailer played in both; narrations = test tones on the audio clock). Found and fixed on the way: Game 01 host-note source URLs overflowed the 390 px phone host (wrapped now); the Q2 early-buzz e2e check updated for the real wording. TV (1920×1080), iPad (1133×744), iPhone and phone screenshots reviewed (`test-screens/p21-*`); fixes applied to all four cards and the logo proportions. **Not tested on the physical iPad Mini, iPhones, TV/HDMI, venue Wi-Fi or speakers; no narration/music balance heard.**

- 2026-12-08 (Phase 2 broadcast production) — typecheck clean; production build OK; **223 unit tests** (13 new in `production.test.ts`: registration privacy, opening/TV auto-advance, acts, desk primary action, stats + undo, discretionary points, leaderboard history, phone forfeits/immunity, awards, finale/ties, round privilege timing). New `tests/e2e/phase2.spec.ts` walks the whole production with photo uploads and an iPad-size desk (passed, ~4 min). **Full Playwright suite: 39/39 passed** (Chromium + WebKit, 19 min). Failures found on the way and fixed: outdated test expectations for the new flow; a real iPad-desk bug (lower Chaos Panel buttons unreachable / fighting the sticky panel) — the Chaos Panel is now a fixed, independently scrolling right-hand pane, ordered quick actions → takeovers → incidents → rules → points → soundboard → stats. TV/iPad/phone screenshots (`test-screens/p2-*`) reviewed; fixes applied (entrance layout, title motif contrast, ready-card density, leaderboard camera clipping, champion crown, retrospective composition, stamp colour, points reason card, phone header). **Not tested on physical devices, TV or speakers; audio not listened to.**

- 2026-12-07 (Phase 1 whole show + scoring amendments) — typecheck clean; **210 unit tests** (17 whole-show, Game 7 scoring incl. 45/60/100/145/195/260 examples). Final full Playwright run: **37 of 38 passed** (incl. 3 new whole-show tests, WebKit phone-host and restart scenarios); the one failure was a pre-existing race in the seat-release test (buzzing before the buzzer was live) — fixed and passed 3/3 on repeat. Earlier run's failures (stale Game 5/7 point values in tests, an order-dependent rehearsal test) fixed and re-verified. TV/iPad/phone screenshots reviewed; fixes applied (overlay ghosting, phone sheets behind the sticky bars, header overflow, rehearsal jump labels, friendly overlay names). **Not tested on a physical iPad, phones, TV or speakers.**
- 2026-12-07 (Games 6A/6B) — typecheck clean; **191 unit tests** (29 new for 6A/6B); **34 Playwright e2e runs (27 Chromium + 7 WebKit), all passing**, incl. 6A and 6B end-to-end with the TV's scheduled clip offsets/ends checked, privacy on the wire, TV/phone reconnect, 320 px + WebKit audio decoding + SIGKILL restart (pending 6A guess, mid-6B steal), and the full show through G8 with both music games. TV/host/phone screenshots reviewed; fixes applied (rules-title contrast, ghosting overlays, floor-open layout, final-chance highlight, 6A judge buttons moved to the sticky bar). **All music is placeholder; nothing heard on real speakers.**
- 2026-12-07 (Game 08) — typecheck clean; **161 unit tests** (22 new for Game 08); **30 Playwright e2e runs (24 Chromium + 6 WebKit), all passing**, incl. Game 08 end-to-end (all ten categories, frame-count privacy for locks, two- and three-way sudden death, recovery lock, undo), raw-socket bid-integrity/race test, SIGKILL restart mid-bidding and mid-challenge (Chromium + WebKit), 320 px phone/host (Chromium + WebKit), rehearsal jump, and the full show through G08. TV, host and phone screenshots reviewed; fixes applied (jagged outline on oversized numbers, eliminated-card overlap, sudden-death result colour, rules-card spacing, host tag contrast, 320 px lock rows).
- 2026-12-07 (Game 07) — typecheck clean; **139 unit tests**; **23 Playwright e2e runs (19 Chromium + 4 WebKit), all passing** (see TESTING.md) incl. Game 07 end-to-end, five-browser full show through G07, three crash/restart scenarios (G04, G05 freeze, G07 mid-turn) on Chromium + WebKit, 320 px host panel on WebKit. Game 07 screenshots reviewed.
- 2026-12-07 (Batch 03) — typecheck clean; **105 unit tests** pass (after the Game 04 content correction); **20 Playwright e2e runs** pass (17 Chromium + 3 WebKit): Games 01–05 end-to-end, five-game show, rehearsal isolation, two server crash/restart scenarios (incl. mid-freeze), mobile controllers incl. Game 05 frost on WebKit. Screenshots of every major Game 05 and rehearsal state reviewed.
- 2026-12-07 (Batch 02) — `npm run typecheck` clean; **85 unit tests** pass; **17 Playwright e2e runs** pass (15 Chromium + 2 WebKit): each game end-to-end in 5 browser contexts, full four-game show, server crash/restart, mobile controllers on WebKit, authorisation, privacy, reconnection, seat release, LAN reachability, layout, rate limiting. Screenshots of every major TV/phone state reviewed (`test-screens/`, not committed).
- 2026-12-07 — Producer manually played Game 01 on real devices.
- 2026-12-07 (Batch 01) — 27 unit + 8 e2e; `caffeinate` verified.
- Not yet: Games 02–08, all of Phase 2 and rehearsal mode on physical phones/iPad Mini/TV, audio on TV speakers, physical iPhone Safari (WebKit automation only), multi-hour soak.

## Open decisions for the producer

1. Global scoring values (Games 01/02 points remain configurable placeholders by decision).
2. Content verification: Game 02 sources, Game 03 dates and Set 5 (to be handled separately), Game 04 independent source checks (listed in its spec), Game 05 explanations, Game 07 factual QA (flags listed in its spec).
3. Game 07: real Arsenal bank to be imported privately by Alise; physical rehearsal of the phone hand-over.
4. Game 07 delegated defaults to glance at: subjects auto-assigned (Alise → Friends, others by join order, host can swap before the first turn); guest colour = first free colour if his preferred one is taken.
5. **Repository visibility:** it is public and holds answer keys. Check `gh repo view --json visibility` before any push and remind the producer if it is still public; never push private content (`data/private/`) or personal information.
8. Whole show: all-zero vs "top score 0 with a negative" interpretation; real pause of running clocks (still safe-boundary only). Phase 2/2.1: finale trailer file (and optional logo artwork / host portrait); confirm Keira's adjusted cue times by ear; human listening pass of all generated audio incl. the ten ceremony cues; repo privacy before any push (now holds the Game 01 answer key and the card details).
7. Games 6A/6B: real recordings (10 + 9), 6B song choices, timings and lyric lines (workflow in `media/README.md`); confirm 6A lead/featured credits per recording; confirm the delegated defaults (6A "nobody got it" resolve; 6B skip-reveal option, name→seat fallback).
6. Game 08: compile (or drop) the optional reference banks; confirm the five delegated defaults listed in its spec (stale-lock grace, recovery lock, sudden-death order, pause after elimination, end recap).

Decided 7 Dec 2026: Game 01/02 points stay configurable; Game 04 defaults approved and its question bank replaced with the producer-approved canonical answers; Game 02 one-tap next confirmed; Game 03 name confirmed; Game 05 clue/hint reveal reopens buzzers (freeze restrictions preserved).

