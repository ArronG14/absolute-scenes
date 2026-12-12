# Questionable Behaviour — project context for Claude Code

A bespoke real-time gameshow app for a **private, in-person live show on Saturday 12 December 2026**: 3 contestants (preset roster: Alise, Keisha, Keira — stable ids `alise`/`keisha`/`keira`), host Arron, ten lineup entries (Games 1–5, 6A, 6B, 7, 8, 9) in three acts, 2–3 hours. Official title **The Big Fam Quiz of the Year 2026** (short "The Big Fam Quiz", "BFQOTY 26") — `src/config/brand.ts`. Never call it "Questionable Behaviour" in the app (rejected name; it survives only as the repo/folder name). Three synchronised interfaces: TV (laptop → HDMI), host (iPad Mini landscape; iPhone fallback), contestant phones. Fixed deadline: favour reliable, working gameplay over abstraction.

## Start here (new sessions)
0. **Where we are (9 Dec 2026, night):** **Phase 3.3 — the final gameplay expansion — is implemented locally** (`docs/17-phase-3-3.md`: Were You Paying Attention?, SHHHHH… Secret Missions + onboarding/readiness, Emergency Meetings, contextual VAR, DECLASSIFIED). **FEATURE FREEZE from here: bug fixes, reliability, usability, content, media, rehearsal only.** Nothing since `bfdaaea` is pushed (push only when the producer says). Tags: `phase3-baseline`, `phase3.1-baseline`, `directors-cut-baseline`, `directors-cut`, `phase3.2-baseline` (accepted Director's Cut baseline, 52/52 browser), `phase3.3` (see the status log). Before Phase 3.3 the state was: Feature work is complete: Games 1–9 (06B off by default), Phase 3 chaos, Phase 3.1 Back Chat + real 06A media + HTTPS, and **the Director's Cut** (`docs/16-directors-cut.md`, supersedes older conflicting rules). Since the Director's Cut: Partners in Crime lasts **5 minutes** (Silence stays 3); the seven power demos **stack** their explanation bubbles (each new one appears under the last, ~3 s per step); in 06A **playing any clip opens the buzzers** (unless someone is mid-answer); Back Chat's host mic warning shows the real https + certificate links. **Next: physical rehearsal on the real kit and genuine bug fixes only** — the producer will send a new prompt. Open question he is testing: whether iPhones can record after tapping through Safari's "connection is not private" warning (no certificate) or whether each device needs the CA profile installed (`http://<ip>:3000/ca`). **10 Dec: the final eleven-game order** — Act II = A Shot in the Dark, The Connection, **Outlasted** (`docs/games/11-outlasted.md`, index 5, Game 6), Name That Tune (Game 7), **Perfect Timing** (`docs/games/10-perfect-timing.md`, Game 8); Act III = Specialist, Blind Bet, Back Chat (Games 9–11); 06B kept last and off. ~~Leaderboards after Out of Order and Perfect Timing. 33 wheel spins, 12 possible House Rules.~~ **Superseded the same night by the Final Production Amendment (`docs/21-final-amendment.md`, SCOPE FREEZE): Back Chat switched off (kept, re-enable via `disabledGames`); TEN games, acts 3–4–3 (Act II ends with Name That Tune, Perfect Timing opens Act III, Blind Bet is last → closing sequence); leaderboards after Out of Order and Name That Tune (+ the Grand Finale); 10 wheels / 30 spins, 11 House Rule opportunities; the default show runs over plain http with NO certificates (the QR is https only while a `SECURE_CONTEXT_GAMES` game is enabled; HTTPS infrastructure kept).** **Since then: Phase 4.1** (`docs/18-phase-4-1.md`: three ordinary House Rules, verbal reports with "Caught by" credit + verbal bounty claims, duplicate dismissal, the Wooden Spoon removed, a natural full-show test) and **Phase 4.2** (`docs/19-phase-4-2.md`: claims/meetings now reliably reach the TV via one safe-checkpoint rule, optional VAR on completion claims, Practice Mode before Game 01, Snitches Get Stitches = transfer ×2 to the credited reporter). **Then Production Acceptance (`docs/22-production-acceptance.md`): Above the Law is off the wheel (kept for saved shows; its end-of-show award stays); weighted wheel odds 19 % × 5 + Executive Order 5 %; six power demos; intro cards show the actual name plus a bespoke nickname piece; the cards explainer leads straight to the Wheel of Chaos.** **Then the Host Experience batch (`docs/23-host-experience.md`): Buy Your Freedom costs 10; major TV announcements HOLD until 📺 Clear TV (the desk's primary); ONE Forfeits section at the top of the desk; collapsible admin sections (remembered per device); the Host Action Dock (bottom / left / right).** **Then Alise's cinematic introduction (`docs/24-alise-intro.md`): a choreographed motion-graphics sequence over her real narration + a theatre-curtain reveal (her intro only so far); the champion title is now "Grand Champion".** **Then Keisha's (`docs/25-keisha-intro.md`): New York + organised mess, ending with the 2 train's doors opening on her card.** **Then Keira's (`docs/26-keira-intro.md`, transcript recovered locally): a daydream over Hounslow ending with an aircraft window blind lifting on her card. All three contestants now have cinematic intros; the Host's is unchanged.** **Then the Host's (`docs/27-host-intro.md`): the main event — an arena that escalates with the commentary and a LED wall that shatters on "GILL" (his entrance).** **Then the Final Production Amendments (11 Dec, `docs/28-final-production-amendments.md`, after the 1 h 47 m full rehearsal): the Host's automatic profile (display name "The Host", reserved colour #00DCC0 electric turquoise (his logo; replaced the Outlasted orange), photo from the lobby desk); a curated 12-colour palette; A Shot in the Dark 10/5/0 + 30/15/10/5 and a magnitude-free answer scramble; The Connection reopens eligible buzzers on Incorrect; Perfect Timing BEAT THE HOST (+5 per contestant beating his valid result); Blind Bet double stakes + Backing Your Boy / Calling Bullshit predictions, no House Rule after it, and 13 categories (Female singers last).** **Then the Final Gameplay batch (12 Dec, show day, `docs/29-final-gameplay.md`): Specialist Subjects order by a server-decided WHEEL; Back Your Boy / Calling Bullshit predictions on each specialist turn (15+ correct, ±20) and Blind Bet's now symmetrical ±5 with a THINK FAST nudge; the SURPRISE Host Challenge (the Host's Arsenal round, Alise as temporary questionmaster on her phone, +20 to each contestant whose performance beats his). The private Arsenal bank is imported locally (git-ignored) — never print or commit it.** **Then THE GRAND FINALE (12 Dec, `docs/30-grand-finale.md`, before the hard feature freeze): the finale trailer is retired; End of Games → awards (re-staged) → DECLASSIFIED → Night in Numbers (held) → narrated introduction → third place → champion → standings → held credits, every stage the Host's tap, each control holding while its narration plays (Skip ahead = recovery). Seven announcer recordings in `media/show/finale/` (git-ignored) with per-file cue sheets in `whole-show.json → media.finaleNarration`; rehearsal bar → 🏆 Finale scenario.** **Then ROOM LIGHTING (12 Dec, `docs/31-room-lighting.md`): four Govee LAN zones (light bars, downlights, kitchen, table) driven by an isolated server-side service that watches committed states — gameplay (buzz/answer) on the light bars ONLY; round winners, the siren and the Headmaster take the whole room; intros + closing ceremony are full-room choreography; header chip 💡 switches it off instantly.** Authorities (newest first): `docs/31-room-lighting.md`, `docs/30-grand-finale.md`, `docs/29-final-gameplay.md`, `docs/28-final-production-amendments.md`, `docs/27-host-intro.md`, `docs/26-keira-intro.md`, `docs/25-keisha-intro.md`, `docs/24-alise-intro.md`, `docs/23-host-experience.md`, `docs/22-production-acceptance.md`, `docs/21-final-amendment.md`, `docs/19-phase-4-2.md`, `docs/18-phase-4-1.md`, `docs/17-phase-3-3.md`, `docs/16-directors-cut.md`, `docs/15-phase-3-1.md` + `docs/games/09-back-chat.md`, `docs/14-phase-3.md`, `docs/13-phase-2-2.md`, `docs/12-phase-2-1.md`, `docs/11-phase-2.md`. See "Done / not done" below.
1. Read `docs/CLAUDE_CODE_HANDOVER.md` first — how the system works, where things live, what's implemented.
2. The repository is the source of truth: if docs conflict with code, trust the code and fix the docs.
3. Read only the game specs (`docs/games/NN-*.md`) relevant to your task.
4. After substantial implementation changes, update the handover.
5. Keep the handover concise and accurate — no historical conversation notes.

## Read first
- `docs/IMPLEMENTATION_STATUS.md` — what's done and verified, what isn't.
- `docs/games/NN-*.md` — game specs (original text preserved verbatim, then a living status section).
- `docs/ARCHITECTURE.md` — structure, data model, sync, security, adding a game.
- `docs/DESIGN_SYSTEM.md`, `docs/TESTING.md`.

## Commands
- `npm run dev` — server (watch, port 3000) + Vite (5173, LAN-exposed). Open `http://localhost:5173/tv`; phones use `http://<laptop-ip>:5173/...`.
- `npm start` — production build + server on port 3000 (what the show uses). `npm run show` starts the server without rebuilding.
- `npm run netcheck` — pre-show network check.
- `npm run typecheck` · `npm test` (Vitest) · `npm run test:e2e` (Playwright: chromium + webkit projects) · `npm run test:all`. Screenshots → `test-screens/`.
- `npm run audio:build` — regenerate the original show audio library (`public/audio/show/`).
- Env: `PORT`, `HOST_PIN`, `PUBLIC_HOST` (override LAN IP in QR), `QB_DATA_DIR`, `QB_SHOW_MEDIA_DIR` (owner trailers/narrations folder; e2e points it at an empty folder), `QB_TEST_TIMINGS=1` (also shortens intro cue sheets), `QB_NO_CAFFEINATE=1`.

## Architecture in one breath
Self-hosted Node `ws` server (agreed deviation from Supabase) holds authoritative `ShowState`, processes actions serially (clone → reducer → commit/persist/broadcast or `nack`), persists atomically to `data/show-state.json`, and pushes a **per-role filtered view** to each socket. Pure engine in `src/engine/` (show engine + game modules implementing `GameModule`). Clients in `src/client/` render views; time-based UI derives from server timestamps + clock offset.

## Conventions (follow these)
- **Server-authoritative**: never trust the client. Validate state, role and `qid` in reducers; reject with `reject('message')`.
- **Privacy in `view()`**: anything a viewer must not see yet is stripped server-side. Add a test whenever a view changes.
- **No auto-advance**: every phase/question transition is a host action.
- **Branding** only in `src/config/brand.ts`; running order in `src/config/show.ts`; questions/timers/points in `content/games/*.json`. Never hard-code these elsewhere.
- **Points** only through `ctx.award(uniqueKey, …)` (idempotent ledger).
- **Presentation ≠ state**: animations are triggered from state timestamps, only if recent; never block host control on animation.
- TV compositions are designed at 1920×1080 inside `<Stage>`.
- Use design tokens/themes; keep the flat, outlined, retro-editorial look (no neon, glass, gradients, HUD).
- Don't pre-abstract for future games; extract a mechanic to `src/engine/mechanics/` when a second game needs it.

## Spec management rules
- Add new specs under `docs/games/NN-name.md`, preserving the supplied text verbatim; append/maintain an implementation status section (`[ ] [~] [x] [?] [D]`).
- Only mark `[x]` after behaviour is verified (tests or manual run); say explicitly when physical devices haven't been tested.
- Keep agreed requirements, proposed defaults and deferred decisions distinct. Flag discrepancies; never silently change agreed mechanics.
- Update `docs/IMPLEMENTATION_STATUS.md` and this file when things change.

## Done / not done (9 Dec 2026, late)

**Done (code, pushed):**
- Games 1–5, 6A, 6B, 7, 8; Phase 1 whole-show layer; Phase 2 broadcast production (moments, leaderboards, awards, finale, credits, audio library).
- Phase 2.1: official branding + native `ShowLogo`; owner media in `media/show/` (git-ignored: trailer as H.264 copy of the HEVC original, four narrations, cue-checked); contestant-led audio-driven opening ceremony (trailer → 2 s black → Alise/Keisha/Keira reveal on narration cues → live self-intro → handover from their own phone → host-ready → host starts his own entrance → Continue show → live welcome); four bespoke 3D intro cards; final Game 01 bank (immunity Q08/Q14).
- Phase 2.2: quick rehearsal with simulated seats (`src/engine/sims.ts`), rehearsal bar (seat toggles, Skip opening, Jump to round, Reset keep seats).
- Producer's rehearsal-round changes (`docs/13-phase-2-2.md` last section): intros stay a surprise (no card details on phones); thumb-reach host layout (bottom bar: 🚨 Rule break / 🔔 Headmaster / ⚡ Chaos drawer left, next step right; game controls above it); House Rule proposals on the main desk; "Continue ▶ (clear the TV)" for held TV moments; rule break / Headmaster interrupt and freeze a running game (not 6A/6B music); forfeits are a shot ("🥃 Forfeits active: N", host "Shots owed → ✓ Shot taken"); first-immunity explainer on the phone; 12 immunity designations (was 6).
- Last verified (Director's Cut, local): typecheck clean, 290 unit tests, full Playwright 51/52 + the fixed test re-run green (see the status verification log).

**Done (pushed): the Director's Cut** + follow-ups (5-minute Partners, stacked demos, 6A auto-open buzzers) — see item 0 and `docs/16-directors-cut.md` (Q01 immunity root cause: a rehearsal-only TEST designation on Game 01 Q01; fixed).

**Done: Phase 3.1** — Game 09 Back Chat (12 turns, champions incl. the host, real recording + sample-level reversal, one attempt, 20-second championship betting 1–20, secret family names worth 20 revealed only by a correct verdict), 06B switched off by configuration (`whole-show.json → disabledGames`), the ten real 06A recordings (`npm run media:import-06a`) with an optional full clip, HTTPS on port 3443 for phone microphones.

**Done: Phase 3** (accepted by the producer on automated evidence; all documented defaults accepted; bounty cap configurable via `whole-show.json → bountyMax`) — contestant 🚨 reports with host Guilty/Not guilty (Certified Grass / −5 Contempt of Quiz), the Headmaster's Bounty (wanted poster, first-time tutorial, corner indicator, claim ±), the Wheel of Chaos before each playable round (private spins), seven powers with first-discovery tutorials and purple/blue corner banners, max 2 ordinary House Rules, eight awards (Biggest Snitch, Serial Accuser replace High Roller, Financial Ruin).

**Not done / open:**
- (Decided 9 Dec: a successful ordinary report = **+5** championship points; failed −5; failed emergency meeting = −5 secret points or a shot.)
- (Decided 9 Dec: **Name That Tune final** — 23 tracks, ids = owner files 06a_NN (06 good girl, 07 Stateside), curated `settings.order`, ladder 0.5s 15 / 1s 10 / 2s 7 / 3s 5 / 5s 2 / full 2 / clue 1. Content-complete; don't reopen.)
- (Decided 9 Dec: Were You Paying Attention? correct **+15**, wrong/no answer −5, excused 0; TV: THE VERDICT → IT WAS RIGHT THERE… evidence, held for the Host — docs/19 Correction 03.)
- (Decided 9 Dec: **The Wooden Spoon award is removed** — the ceremony has EIGHT awards. Don't reinstate it.)
- (Decided 8 Dec: **forfeits stay a shot** — the producer overrides Section 15's optional/non-drinking forfeits. Above the Law = 2 shots; Partners in Crime = the partner takes one too. Don't reopen.)
- Physical rehearsal still in progress — nothing is "show-ready" from automated tests. Not yet heard: narration vs music/applause levels, all generated audio on the TV speakers.
- Owner media: the finale trailer is retired (12 Dec — the narrated Grand Finale replaced it); optional logo artwork and host portrait (`media/show/host.jpg`) not supplied.
- Keira's intro cue times were adjusted to her recording (reveal 54 s, name end 55.6 s vs the sheet's 56/58) — producer to confirm by ear.
- Content: 6B recordings/lyrics/timings (06B is off), credits; Game 02–05/07 source audits; the private Arsenal bank (Game 07 guest) not imported; Game 08 reference banks not compiled.
- Parked: Specialist Subjects spectator betting. 06B is switched off (code/content/tests kept; restore via `disabledGames`).
- (10 Dec: Back Chat is OFF — the certificate question no longer applies to the show.) Back Chat on real devices: certificate vs tap-through, microphone permission, headphones — not yet confirmed (producer testing). 06A credits not independently verified. Game 03 Set 5: German chart date (19 Jun) and UK cinema date (29 Jul) still need a primary-source check. 11 immunity designations (Game 01's Q17 slot removed) — producer may re-place a twelfth.
- The repo is PUBLIC (producer accepted, 8 Dec) and now holds the Game 01 answer key and the card details (`whole-show.json → profiles`). Still never commit `data/`, `media/show/*` media, portraits, the private bank or the host PIN.

**Running the show on this laptop:** `npm start` (build + server) or `npm run show` (server only, uses the existing `dist/`); the client is served from `dist/`, so after client changes run `npx vite build` (no restart needed); engine/server changes need a server restart (state persists in `data/`). The PIN is printed on start (stored in `data/auth.json` — never write it into docs).

## Room lighting conventions (docs/31-room-lighting.md)
- Lighting lives ONLY in `server/lighting/` and reacts to committed state (`lighting.observe(prev, next)` in `setState`). Never add lighting to the engine, never await it, never let it change show state. Host actions `lighting.*` are intercepted by the server.
- Triggers are presentation moments (buzz event, the buzzer's own judgement, overlay `shownAt` for ruleBreak/accusation/headmaster, scene keys). Scenes use the same timestamps/cue sheets as the TV; intro word times are copied from `*Intro.tsx` `AT` — keep them in sync.
- Ordinary gameplay effects address `bars` only; whole-room effects are for major events and scenes. No gold/mustard/amber/orange on the lights; no contestant colour before a placing's name (or a round winner's reveal); never touch a zone without a captured baseline.

## Grand Finale conventions (docs/30-grand-finale.md)
- Finale steps: retro → intro → third → champion → standings (`'podium'` = legacy intro). Every step is `show.finaleStep` from the Host; `finale.holdUntil` refuses early taps unless `force` (Skip ahead). Never auto-advance between them.
- Personalised narrations (and their cue sheets) reach the TV only from the step that reveals that person (`finaleVoiceView` + `narrationTarget`); an unresolved tie → no narration (native reveal). `preload` lists all seven. Never put finale data in phone views.
- Visuals are pure functions of the recording's playback position (`useFinaleNarration`); the reveal fires at the measured name ONSET. Music: nothing from `hush` to `name`. Retime by editing the cue sheet, not code. Missing/failed audio → `FALLBACK_CUES`.

## Final gameplay conventions (docs/29-final-gameplay.md)
- Specialist Subjects: the Host (participant id `guest`) must never appear in TV/phone game views before `surpriseAt` (`chairVisible`); `participants` lists contestants only. His questions go ONLY to the questionmaster's player view (`qm`); the host view's `question` is null on his turn. Never print, log or commit the private bank (`data/private/guest-bank.json`).
- Wheel picks are decided once in `spin` (never in a view); predictions are `predict` (phone) / `adminPredict` (desk), picks hidden until `predRevealAt`. Prediction and beat-the-Host points are ledger awards (`…:predict:…`, `…:bth:…`) so the round winner includes them; "performance" (answers + milestones + perfect) is what's compared with the Host and what the Mastermind award uses.

## Final amendment conventions (docs/28-final-production-amendments.md)
- The Host's colour is `HOST_COLOUR` (`src/shared/palette.ts`, id `host`); never offer it to a contestant or approximate it. His photo is `ShowState.hostPortrait` — read it via `hostPortraitOf(state, whole)`, never `hostPortraitUrl` alone.
- Perfect Timing: the Host plays as pid `host` through the same `PLAY_ACTIONS`; his result never enters `stopwatchResults`/`reactionWinners` for contestants. Beat the Host only against a VALID host result; keys `perfect-timing:bth:*`.
- Blind Bet: stakes = bid × `stakeMultiplier`; predictions only with a single winning bidder; picks never in a view but the predictor's own until `predRevealAt`. 12 Dec: Start starts the clock at once; `predRevealAt` is set when the clock runs out (`tick`) or at the Host's verdict — never at Start. No House Rule after games in `whole-show.json → noHouseRuleAfter`.

## Perfect Timing conventions (docs/games/10-perfect-timing.md)
- Times are measured on the phones only (performance.now(), pointerdown); the server validates (monotonic totals, early tap = false start) and scores in integer ms via `ctx.award` (`perfect-timing:ff:<id>`, `perfect-timing:c<n>:<id>`).
- Privacy: GO only to the waiting phone; statuses host-only; targets/order server-only until played. The bonus House Rule goes through `ctx.grantRule` (one per key) and is writable mid-game only in `ruleWindow`.
- Lineup positions are saved in state: always use `lineupIndex(id)` (`src/config/show.ts`) in code and tests, never a number.

## Outlasted conventions (docs/games/11-outlasted.md)
- Answers live only in state; views carry lock flags until the reveal. Matching (`outlasted/match.ts`) is conservative: aliases + obvious typos only; the Host's one-tap toggle decides. Outcomes are provisional until Next, which commits points exactly once (`ctx.award`).
- Wipeout restores only those who entered the category and goes straight to Sudden Death; the reduced bonus lasts the rest of that heat. 50/50 survival scores nothing.
- The bank in `content/games/11-outlasted.json` is locked (ids/wording as supplied); answer lists/aliases are aids and may be extended.

## Disciplinary cards conventions (docs/20-disciplinary-cards.md)
- Cards (`src/engine/cards.ts`) are never House Rule offences: no incident, case, report/bounty reward, rule stat or award. Shots are `chaos.extras` reason `'card'`; points are adjustment `card:<id>`; presentation only via `stepCards` + `canPresent` (and not while Back Chat may be recording). Issued only when `cardsOpen` (Game 01 onwards). The offender chooses (Host backup); never automatic.
- The opening explainer (`show.disciplinaryPowers`) sits between LEFT HAND ONLY and the first wheel.

## Cinematic intro conventions (docs/24-alise-intro.md)
- A cinematic intro is a pure function of the narration position (`getPos` from `useNarrationClock`, read every frame); never mount-time timers. Phrase times are measured constants (`AT`). It only runs with the real recording (duration check) and never changes the server cues, music or handover.
- Never show the contestant's name (or profile) before the reveal cue's payoff.

## Host experience conventions (docs/23-host-experience.md)
- Major announcements never time out: `OVERLAY_MS` (`src/engine/social.ts`) is only for minor notices. A new major announcement = an overlay with `autoMs: null` + its kind in `MAJOR_ANNOUNCEMENTS` (`show.ts`, blocks game actions while held) + a `useSettled` final frame (no infinite loops once settled). Never apply a consequence on dismissal.
- Forfeits on the host are a VIEW (`src/client/host/forfeitBook.ts`) of incidents / detentions / `chaos.extras`; settlement buttons send the existing actions. Never add a second forfeit ledger.
- Host layout preferences live only in the device's localStorage (`usePref`, `Fold`); never in show state. Dock position effective = saved unless the screen is < 700 × 600 (then bottom).
- The desk's ONE primary stays the biggest control in every dock position; while the TV holds, it is Clear TV / Resume and the game's own controls dim (`html[data-tvhold]`).

## Phase 4.1 / 4.2 conventions
- `maxRules` is 3 (`whole-show.json`); never hard-code a rule count in UI text.
- A credited call-out is the same Case a phone makes (`verbalReport` → `accuse(…, 'verbal')`); never add a parallel report path. Host-only offences stay `ruleBreak` (source 'host').
- Claims/meetings reach the TV only through `stepMissions` + `canPresent` (the one safe-checkpoint rule; the host queue label uses it too). A moment awaiting the Host's decision blocks game actions (`HOLDS_GAME`) and running-order actions (`PROGRESS_ACTIONS`).
- Practice Mode is phase `practice` (after the sealed first wheel, before Act I); it has NO mission claim/meeting exercises (refinement 9 Dec — taught in the briefing, SHHH readable but locked until Game 01). Anything created there carries `practice: true` and must settle with NO live effect; `endPractice` (show.ts) discards it all. Genuine missions count only from `social.competitiveAt` (set by `introduce`/`endPractice`/rehearsal jumps).
- Snitches Get Stitches: only on a forfeit from a contestant's successful report; transfer and double; refuse (power kept) otherwise. Snitches on the Host no longer exists.

## Phase 3.3 conventions (secret missions, memory challenges, contextual VAR)
- Mission bank: `content/show/missions.json` — server-only (never import it in a client: a phone could read the whole bank from the JS). Live assignments exist only in the saved show state (`data/`). Phones get their own dossier (`playerMissions`); the TV gets an objective only once a claim is approved / an exposure confirmed, and DECLASSIFIED dossiers only up to the current step.
- A mission's value is banked once under `mission:<id>` (owner OR exposer). Secret points never touch the ledger or championship totals until `settleSecret` (DECLASSIFIED / skip to finale) rebuilds `secret:<id>` adjustments. Memory points are championship adjustments `memory:<challenge>:<id>`; never ledger, never `ctx.track`.
- Claims / meetings are presented and decided in `seq` order; `holdEvent` holds the queue, never reorders it. Revalidate in `stepMissions`; a void is never a failed accusation. Contextual VAR on reports = `caseVar` + the same `verdict()`.
- Memory questions live server-side (`src/engine/memoryQuestions.ts`); the TV draws props from `src/shared/memoryBank.ts` at the positions in `TvApp.tsx → plantedScene`. A prop must sit on a scene key that `memory.ts → sceneKey` tracks, or it can never be asked. Challenges fire ONLY from the Host's Trigger now (queued until safe; amendment 9 Dec) — `memoryAuto` no longer does anything. Answer window 17 s, closing early once all non-excused contestants have answered.
- While a `memory` / `missionClaim` / `emergency` overlay is on the TV the game is held (`HOLDS_GAME`); the Host continues it. New phones flows: onboarding steps go through the `profile` channel (`{type:'onboard', step}`); e2e `register()` completes it (`completeOnboarding`).

## Director's Cut conventions
- Arron is "the Host" in every user-facing string; "the Headmaster Rule"/"Headmaster detention" is the rule. `directorsCut.test.ts` guards the wording.
- Power ACQUISITIONS are never public (no TV overlay, no tutorial, no kind in TV views); ACTIVATIONS go through `powerAnnouncement()` (priority overlay: freezes a live game and holds for the Host's Resume).
- Obligation statuses: outstanding → cleared (Host: done) | waived (immunity) | bought (freedom) | transferred (reaction) | cancelled (Host safety cancel, never "done"). Only the Host can clear/cancel.
- Night in Numbers is ten stats (`computeRetro`) plus, only when non-zero, the two card stats (Walking on Thin Ice / Early Bath) before the duration; challenges come from `src/engine/challenges.ts` (add a case for any new game).
- Rehearsal designations mirror the live ones — never add a TEST slot on a real question.

## Phase 3.1 conventions (Back Chat, lineup, 06A media)
- Lineup membership: `whole-show.json → disabledGames` (default 06B); helpers in `src/engine/lineup.ts`; disabled entries keep their index (6B = 6, Back Chat = 9) and are stepped over. Tests: the shared e2e server and `spawnServer` set `QB_DISABLED_GAMES=''` (06B on) and `QB_HTTPS=0`; `phase31.spec` runs the default show.
- Back Chat family names: ONLY `data/private/back-chat-family.json` (git-ignored); never write them anywhere committed (docs redact them). Rehearsal uses stand-ins. Never show a tier, a 20-point value or the word "family" before a verdict.
- Recordings only arrive via `POST /api/backchat/upload` (server validates + reverses); downloads only via `canHear`. Never serve them statically or put clip data in TV/phone views beyond ids the viewer may fetch.
- Championship-only points from a game: `ctx.adjust(key, …)` (undo-safe). Round points: `ctx.award`.
- Real music stays git-ignored under `media/`; regenerate with `npm run media:import-06a -- "<folder>"`.

## Phase 3 conventions (chaos)
- The wheel's enabled pool and odds are `WHEEL_ODDS` (`src/shared/chaos.ts`); spins go through `pickWheelPower`, demos and wheel drawings through `WHEEL_POWERS` / `wheelSlices`. Never pick from `POWER_KINDS` (it still lists the disabled Above the Law for saved shows).
- State in `social.chaos` (`src/engine/chaos.ts`, types `src/shared/chaos.ts`). Confirmed rule breaks only via `confirmOffence`; voids/undo via `voidOffenceConsequences`. Report/bounty points are championship adjustments only.
- Inventories are private to their owner (`playerChaos`); the TV gets bounty, effects and the wheel without results; tutorials never name the recipient.
- Headmaster detentions are not reportable and no power touches them. Contestants CAN report the Host from their phones (11 Dec; he judges it; never a bounty); the Host's own name is never offered to him as an offender on his screens.
- Every playable round gets a wheel step on the desk (skippable); sims spin automatically and never accuse. `test.givePower` is test-only.

## Phase 2.2 conventions (quick rehearsal)
- Simulated contestants (`Contestant.sim`, `src/engine/sims.ts`) exist only in the rehearsal state and act ONLY through `playerAction` (same validation/scoring/privacy). Never add bot dashboards or per-bot controls; the host's only extras are the rehearsal bar (seats, Skip opening, Jump, Reset). Spec + start instructions: `docs/13-phase-2-2.md`.
- When a game gains a new required phone input, add its response to `simActions`, or rehearsal can stall.

## Phase 2.1 conventions
- Opening ceremony state lives in `production.ceremony` (`src/engine/ceremony.ts`); every action carries `instance`. Phases: `trailer → contestantIntros (ceremony) → hostEntrance (live welcome) → headmaster`.
- Ceremony timing follows the narration's actual playback (`voiceClock`); cue sheets in `whole-show.json → media.introCues`; card details in `→ profiles`. Music via `ceremonyBed` in `chooseBed`.
- Branding only via `brand` / `ShowLogo`; keep it off gameplay and the intro cards.
- Intro reactions (9 Dec): during a contestant's card reveal (not the host's), the other two phones get ❤️ 🎉 👏 (`ceremony` channel `{type:'react'}`, `canReact`, 1 s cooldown per phone, reset per person); `production.ceremony.reactions` is presentation only. TV: `IntroReactions` in `tv/Ceremony.tsx` — hearts/applause in the outer edge lanes, confetti from the bottom corners, ≤90 particles, never moves/dims the card; recent-only.
- Stale clients: after a reconnect, a page whose bundle differs from `/api/build` reloads itself — so after any client rebuild, restart the server and every open TV/phone picks up the new code.
- Approved exceptions to "no auto-advance": the TV's trailer-end and intro-cue reports and the active contestant's ceremony handover (each refused if stale). Live speeches are never time-advanced.

## Phase 2 conventions
- Contestant ids are roster ids; never key anything by display name. Profiles never appear in any view before that contestant's intro (`introsDone` / `introduced`).
- Championship totals = ledger + `production.adjustments`; round results, awards and immunity use the ledger/stats only. Stats come from `ctx.track(key, cid, kind)` in game engines (idempotent, undo-safe).
- The host desk's primary action comes from `src/engine/desk.ts`; add new phases there too. TV music beds: `chooseBed` in `src/client/tv/AudioDirector.tsx`; stings: `useShowCue`. Owner media slots: `content/show/whole-show.json` → `media`.
- Every new moment: server-timestamped, recent-only animation, safe-moment queue, no exit fades.

## Batch 02 conventions
- Each game: content JSON in `content/games/`, engine in `src/engine/games/<name>/`, client in `src/client/games/<name>/` (Tv/Host/Play/Intro), registered in both registries and loaded in `server/content.ts` + `tests/unit/helpers.ts`.
- TV reveals use `design/sequence.ts` (timestamp-driven, reconnect-safe). Use `design/outline.ts` instead of text-stroke.
- Undo: a game's `host()` returns `{ undoLabel }` for actions the host may need to reverse; the show engine handles snapshot/rollback.
- Rehearsal mode = a second, fully separate `ShowState` (server switches; phones keep per-mode tokens). `show.jumpToGame` only works in rehearsal (or under `QB_TEST_TIMINGS`, which e2e uses). Entering rehearsal is refused once the live show leaves the lobby. Tests that kill or lock out the server spawn their own (`tests/e2e/server.ts`).
- Game 05 freezes are absolute (clue number or timestamp) — use `isFrozen()`; frost UI is `theConnection/Ice.tsx`.
- Game 07: expiry derived from the deadline (no tick); judgements carry the question index; guest (`pid: 'guest'`) never writes to the ledger. The real Arsenal bank lives only in `data/private/guest-bank.json` — never commit it or put real questions in fixtures. Jeopardy has been replaced by Games 6A/6B; `show.skipGame` still passes any unbuilt game (none in the default lineup since Phase 3.1).
- Never mark content verified, invent sources, or substitute approved questions.

## Whole-show conventions (Phase 1)
- `docs/10-whole-show.md` is the authority for the whole-show layer and the scoring amendments (§11); per-game specs remain authoritative otherwise.
- Social features live in `ShowState.social` (`src/engine/social.ts`) and **never** touch the ledger or game state. Round winners come from ledger entries for that game (+ `roundExtras` for the Game 7 guest); never show cumulative totals outside a host-triggered leaderboard reveal.
- Every game must implement `live(state, now)` (open question / running clock / music). Takeovers wait for `!live`; pause/intermission are refused while live (no fake pauses of running timers).
- Immunity is derived from the ledger + `content/show/whole-show.json` designations; don't add per-game power logic. Don't add other powers.
- Don't invent unresolved product decisions (immunity placements, awards, tie procedure, podium) — use config or report them.

## Music games (6A/6B) conventions
- Lineup entries carry a display `code` ("6A"); indexes are positional (6A = 5, 6B = 6, Game 7 = 7, Game 8 = 8). Update every hard-coded index in tests if the lineup changes.
- Music: one local file per track/challenge under `media/`, referenced by stable id from content JSON (06A plays in `settings.order`, never by id); the TV plays clips from server `playback` commands via `src/client/media/clips.ts` (never layered, never replayed on reconnect). Phones never get media paths. Modules declare `media()` for TV preload + host readiness.
- 6A: the title value is captured when the buzz is accepted; Correct Song gates all bonuses; clues never auto-credit the artist. 6B: the expected next line is host-only until Reveal; the original performer can't steal; final chance has no buzzer; +5 per song, never negative.
- Never write real song lyrics into the repo, tests or fixtures; lyric fields stay placeholders until the producer supplies them for the private content file.

## Game 08 conventions
- Every game opens with title → demo → ready (Phase 2). Demos live in `src/client/games/demos/demos.tsx` (+ step counts in `src/config/demos.ts`); games with `rulesScreen: true` (6A, 6B, 8) use their `Intro` as the ready card.
- Private player actions return `privateToActor` (broadcast to host + that phone only); non-host views carry `rev: 0`. Use this for anything other players must not learn happened.
- Game 08 bids only move in +1 steps, so the bid number is its revision; locks accept the displayed number (current, or one step back within `lockGraceMs`). Reference banks are optional host aids and currently NOT COMPILED — don't generate or mark them verified.
