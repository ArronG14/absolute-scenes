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
- `game07.spec.ts` — The Specialist Round: private-bank import validation then success, selection board, title card, preview of the first question, instant Correct/Incorrect/Pass advance, raw-socket duplicate judgement rejected, undo (point reversed, no time added), privacy on the wire, TV + host reload mid-turn, final-ten-seconds → expiry → FINISH THE QUESTION → final judgement, results (TIME'S UP, title, accuracy), guest clean sweep from the imported bank (never in show scores), finish without a final answer (no answers → no accuracy), perfect round with passes, shared-rank leaderboard with guest, transition to Game 08.
- `rehearsal.spec.ts` — rehearsal isolation: separate code/QR/contestants/scores, live identities restored on return without rejoining, rehearsal resumed on re-entry, jump hidden on live, entry locked (UI + server) once the live show starts.
- `wholeShow.spec.ts` — iPad-width host: opening order to LEFT HAND ONLY, phone RULES sheet, three-tap RULE BREAK! (host as offender) → TV alarm → exact restore, undo, Headmaster, VAR (overturned), Breaking News, House Rules board, leaderboard reveal (snapshot, counter, never on phones), Shot Time, soundboard, pause (game actions refused) / intermission / technical difficulties; rule break during 6B music deferred until the cut; 6B tie → wheel → privilege → phone proposal (private) → host edit + approve → TV proclamation → RULES (2). Phone-width host (Chromium + WebKit): header 🚨 three taps, Chaos sheet, all-zero round with no privilege. Rehearsal: TEST immunity designation on Game 1 → POWER UNLOCKED → phone shield → redeem on a rule break (offence still counted).
- Unit `wholeShow.test.ts` — opening order, round-only winners/ties/all-zero/negative/guest, persisted draw, House Rules privacy/approve/revise/reject/replace/repeal/guest, rule break dedupe/undo/deferral/snapshot, Headmaster, immunity (derived, exactly once, accumulate, redeem, undo), leaderboard snapshot privacy, VAR, pause safety.
- `game06.spec.ts` — 6A: rules screen; TV decode readiness; clip tiers with the TV's scheduled clip offsets/ends checked (opt-in `window.__qbClips` log); buzz, wrong + reopen, title-gated ticks, privacy on the wire, undo, clue 1 → artist reveal → 1 point with artist bonus ticked manually, unsolved, TV reload doesn't replay audio, ten tracks → recap. 6B: cue → automatic cut with reminder + blanks, trapdoor → takeover → settled, host-opened steal (original excluded), stealer/TV reload, steal wrong → final chance (no buzzer), final correct, reveal + continuation 8→18 s, original correct, no winner, nine turns. Plus 320 px + WebKit decode + SIGKILL restart (pending 6A guess, mid-6B steal) on Chromium and WebKit.
- `game08.spec.ts` — The Blind Bet: rules screen held until Start game; teaser (category hidden until reveal); +1 steps; private lock (no state frame reaches the TV or other phones); immutable lock; reveal sequence; raise after closure refused; timer waits for the host; TV reload mid-challenge; expiry → awaiting verdict with no score change; pass, undo, fail; two-way sudden death (host picks starter, valid with note, eliminate); three-way with pause after elimination and judgement after expiry; host recovery lock + phone reload; all ten categories in order; recap → Game 09 placeholder. Also: raw-socket future/fabricated/string/wrong-category/stale/duplicate locks and a racing +1 (lock kept at the displayed bid); SIGKILL restart mid-bidding and mid-challenge (Chromium + WebKit); 320 px phone/host (Chromium + WebKit); rehearsal jump to Game 08 with live scores untouched.
- `restart.spec.ts` kills the server mid Game 04 question, while a Game 05 contestant is frozen, and mid Game 07 turn (all Chromium + WebKit).
- `mobile.spec.ts` also drives the Game 07 host panel at 320×568 by tap, asserting the three buttons and the answer stay on screen without scrolling (Chromium + WebKit).
- `ratelimit.spec.ts` — PIN brute-force lockout on an isolated server.

- `phase2.spec.ts` — the whole Phase 2 production on one session: registration with generated photo uploads (privacy on the wire before the intros), trailer placeholder → automatic host entrance, three intros, Headmaster, Act I, Game 1 title + all four demo steps, House Rules proclamation, ready card, a real 6B round with its recap → ROUND COMPLETE (no leak) → reveal → privilege, scheduled leaderboard race (with a negative adjustment), rule break (phone BUSTED + forfeit), detention, points, VAR, Shot Time, Breaking News with portrait, intermission with reason (phone), House Rules board, tech difficulties, awards, the full finale (retrospective → blackout → trailer fallback → automatic podium → third → champion → standings) and credits; TV, iPad (1133×744) and phone screenshots `test-screens/p2-*`.
- Unit `production.test.ts` — roster/profile validation, profile secrecy (host too), TV media-ended auto-advance + stale refusal, act titles, desk primary action through the opening, stat events + undo, discretionary points never touch rounds, leaderboard history/checkpoints, phone forfeits + immunity exactly once, awards maths (joint, host eligible, skips), finale masking/tie ordering/credits, privilege timing.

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
10. Game 07: import the real Arsenal bank (Alise, host drawer or `npm run import:arsenal`), check the drawer says "30 questions loaded", then rehearse a full 2-minute turn holding the phone one-handed — including the hand-over to Alise for Arron's turn and an expiry with a final question.
11. Game 08: on real phones, check the live bid updates instantly, Lock In feels responsive, and nobody can tell from their phone when others lock. Rehearse a tie (sudden death) and the host "Lock for them…" recovery once.
12. Games 6A/6B: with the real recordings, open each game in rehearsal on the real TV, click "Enable sound", check every host Audio badge says REAL · TV ✓, play every clip/cue/reveal through the venue speakers (volume, 1-second exactness, the cut landing before the line), and try buzzing on real phones.
14. Phase 2 on the real kit: register on the three real iPhones **with photos** (camera and library), check the TV ALL CONTESTANTS REGISTERED screen; put the six owner files in `media/show/` and check the desk's Show media card; play the opening and the finale trailer on the TV; listen to every generated cue through the venue speakers (levels, loops, the CLACK → silence → impact); run one leaderboard race and the awards/finale in rehearsal (drawer → jump → Awards & finale); check the iPad Mini desk in landscape.
13. Whole show on the real kit: iPad Mini landscape as host (check the desk fits, three-tap RULE BREAK! latency to the TV), phones' RULES button while a buzzer/timer is on screen, a rule proposal → approval → TV proclamation, a 4th rule replacing one, a tie wheel, the leaderboard reveal, intermission music, pause refusing during a live question, soundboard volume vs music, and the opening order through LEFT HAND ONLY.
