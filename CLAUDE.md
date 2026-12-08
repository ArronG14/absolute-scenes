# Questionable Behaviour — project context for Claude Code

A bespoke real-time gameshow app for a **private, in-person live show on Saturday 12 December 2026**: 3 contestants (preset roster: Alise, Keisha, Keira — stable ids `alise`/`keisha`/`keira`), host Arron, ten lineup entries (Games 1–5, 6A, 6B, 7, 8, 9) in three acts, 2–3 hours. Official title **The Big Fam Quiz of the Year 2026** (short "The Big Fam Quiz", "BFQOTY 26") — `src/config/brand.ts`. Never call it "Questionable Behaviour" in the app (rejected name; it survives only as the repo/folder name). Three synchronised interfaces: TV (laptop → HDMI), host (iPad Mini landscape; iPhone fallback), contestant phones. Fixed deadline: favour reliable, working gameplay over abstraction.

## Start here (new sessions)
0. **Phase 2.1 (final broadcast, branding & personalisation) and Phase 2.2 (quick rehearsal, `docs/13-phase-2-2.md`) are committed and pushed to `main` (ec9c7f4)** — authority and status: `docs/12-phase-2-1.md` (it supersedes the Phase 2 opening ceremony and branding); Phase 2 otherwise: `docs/11-phase-2.md` (pushed at `019e846`, local tag `phase2-baseline`). **Next: the full physical run-through.** Outstanding: finale trailer file (`media/show/README.md`), Keira's adjusted cue times to confirm by ear, 6A/6B recordings and lyrics, content audits. Game 9 and Specialist spectator betting stay parked.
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

## Current state (8 Dec 2026, Phase 2.1 + 2.2 — pushed to main at ec9c7f4)
**Phase 2.1**: official branding + native logo; owner media in place (trailer as H.264 copy of the HEVC original, four narrations, cue-checked — Keira's sheet adjusted to her file); the contestant-led, audio-driven opening ceremony (trailer → 2 s black → Alise/Keisha/Keira each revealed on their narration cue, live self-intro, handover from their own phone, TV reminder → host-ready → host starts his own entrance → Continue show → live welcome); four bespoke 3D introduction cards; registration transparency; the final Game 01 bank. Before that, games 1–5, 6A, 6B, 7, 8, the Phase 1 whole-show layer and **Phase 2**: preset-roster registration with private profiles (photo/quote/nickname, secret even from the host until each intro), opening ceremony (trailer → automatic host entrance → intros → Headmaster → acts), per-game title sequence + host-stepped native demo + ready card, ROUND COMPLETE hold → reveal (games keep their recaps), nine signature moments, discretionary points (championship only), scheduled leaderboard races (after 3 and 6B), eight awards from real stats, the grand finale and credits, a 58-cue original audio library with a TV audio manager, the iPad production desk. Last verified (Phase 2.1): typecheck clean, build OK, 227 unit tests, 41/41 Playwright (Chromium + WebKit, ~23 min) incl. `phase2.spec.ts` and `phase21.spec.ts`. **Nothing Phase 2 has been tried on the iPad Mini, iPhones, TV, Wi-Fi or speakers; the generated audio has not been listened to.** Finale trailer still to come (graceful fallback). Immunity: six live placements (Game 01's two revalidated against the final bank). Game 9 is a separate future package — don't implement it or revive the old Final Gamble. The repo is **public**: commit only when asked; before any push check `gh repo view --json visibility` and remind the producer; never push `data/private/`, `data/portraits/`, `media/show/*` media, real recordings or personal info; never write the host PIN into docs. Game 4 uses the producer-approved canonical bank; never recompute date answers from the system clock. Content for 2–5 is approved but **not source-verified**; Game 1 has the producer's final source-backed bank. The repo now also tracks the card details (`whole-show.json → profiles`).

## Phase 2.2 conventions (quick rehearsal)
- Simulated contestants (`Contestant.sim`, `src/engine/sims.ts`) exist only in the rehearsal state and act ONLY through `playerAction` (same validation/scoring/privacy). Never add bot dashboards or per-bot controls; the host's only extras are the rehearsal bar (seats, Skip opening, Jump, Reset). Spec + start instructions: `docs/13-phase-2-2.md`.
- When a game gains a new required phone input, add its response to `simActions`, or rehearsal can stall.

## Phase 2.1 conventions
- Opening ceremony state lives in `production.ceremony` (`src/engine/ceremony.ts`); every action carries `instance`. Phases: `trailer → contestantIntros (ceremony) → hostEntrance (live welcome) → headmaster`.
- Ceremony timing follows the narration's actual playback (`voiceClock`); cue sheets in `whole-show.json → media.introCues`; card details in `→ profiles`. Music via `ceremonyBed` in `chooseBed`.
- Branding only via `brand` / `ShowLogo`; keep it off gameplay and the intro cards.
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
- Game 07: expiry derived from the deadline (no tick); judgements carry the question index; guest (`pid: 'guest'`) never writes to the ledger. The real Arsenal bank lives only in `data/private/guest-bank.json` — never commit it or put real questions in fixtures. Jeopardy has been replaced by Games 6A/6B; `show.skipGame` still passes any unbuilt game (now only Game 9).
- Never mark content verified, invent sources, or substitute approved questions.

## Whole-show conventions (Phase 1)
- `docs/10-whole-show.md` is the authority for the whole-show layer and the scoring amendments (§11); per-game specs remain authoritative otherwise.
- Social features live in `ShowState.social` (`src/engine/social.ts`) and **never** touch the ledger or game state. Round winners come from ledger entries for that game (+ `roundExtras` for the Game 7 guest); never show cumulative totals outside a host-triggered leaderboard reveal.
- Every game must implement `live(state, now)` (open question / running clock / music). Takeovers wait for `!live`; pause/intermission are refused while live (no fake pauses of running timers).
- Immunity is derived from the ledger + `content/show/whole-show.json` designations; don't add per-game power logic. Don't add other powers.
- Don't invent unresolved product decisions (immunity placements, awards, tie procedure, podium) — use config or report them.

## Music games (6A/6B) conventions
- Lineup entries carry a display `code` ("6A"); indexes are positional (6A = 5, 6B = 6, Game 7 = 7, Game 8 = 8). Update every hard-coded index in tests if the lineup changes.
- Music: one local file per track/challenge under `media/`, referenced by stable id from content JSON; the TV plays clips from server `playback` commands via `src/client/media/clips.ts` (never layered, never replayed on reconnect). Phones never get media paths. Modules declare `media()` for TV preload + host readiness.
- 6A: the title value is captured when the buzz is accepted; Correct Song gates all bonuses; clues never auto-credit the artist. 6B: the expected next line is host-only until Reveal; the original performer can't steal; final chance has no buzzer; +5 per song, never negative.
- Never write real song lyrics into the repo, tests or fixtures; lyric fields stay placeholders until the producer supplies them for the private content file.

## Game 08 conventions
- Every game opens with title → demo → ready (Phase 2). Demos live in `src/client/games/demos/demos.tsx` (+ step counts in `src/config/demos.ts`); games with `rulesScreen: true` (6A, 6B, 8) use their `Intro` as the ready card.
- Private player actions return `privateToActor` (broadcast to host + that phone only); non-host views carry `rev: 0`. Use this for anything other players must not learn happened.
- Game 08 bids only move in +1 steps, so the bid number is its revision; locks accept the displayed number (current, or one step back within `lockGraceMs`). Reference banks are optional host aids and currently NOT COMPILED — don't generate or mark them verified.
