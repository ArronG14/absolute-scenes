# Questionable Behaviour — project context for Claude Code

A bespoke real-time gameshow app for a **private, in-person live show on Saturday 12 December 2026**: 3 contestants, 1 host, 9 games, 2–3 hours. Three synchronised interfaces: TV (laptop → HDMI), host phone, contestant phones. Fixed deadline: favour reliable, working gameplay over abstraction.

## Start here (new sessions)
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
- Env: `PORT`, `HOST_PIN`, `PUBLIC_HOST` (override LAN IP in QR), `QB_DATA_DIR`, `QB_TEST_TIMINGS=1`, `QB_NO_CAFFEINATE=1`.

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

## Current state (7 Dec 2026, Batch 03)
Games 01–05 and 07 implemented (06 parked) and passing all automated tests (139 unit, 23 e2e runs incl. WebKit, full show through G07, rehearsal isolation, three crash/restart scenarios). Game 01 manually played by the producer; Games 02–05 not yet on real devices. Games 06–09 await specs (TV shows a transition placeholder after Game 05). Isolated rehearsal mode exists (see ARCHITECTURE §11). **Do not push to GitHub while the repo is public** — check `gh repo view --json visibility` before any push (instruction 7 Dec 2026). Game 04 now uses the producer-approved canonical question bank; never recompute date answers from the system clock. Content for 02–05 is approved but **not source-verified** (see each spec's release gate); Game 01 still has placeholder questions; all point values except Games 03/04's locked scoring are placeholders.

## Batch 02 conventions
- Each game: content JSON in `content/games/`, engine in `src/engine/games/<name>/`, client in `src/client/games/<name>/` (Tv/Host/Play/Intro), registered in both registries and loaded in `server/content.ts` + `tests/unit/helpers.ts`.
- TV reveals use `design/sequence.ts` (timestamp-driven, reconnect-safe). Use `design/outline.ts` instead of text-stroke.
- Undo: a game's `host()` returns `{ undoLabel }` for actions the host may need to reverse; the show engine handles snapshot/rollback.
- Rehearsal mode = a second, fully separate `ShowState` (server switches; phones keep per-mode tokens). `show.jumpToGame` only works in rehearsal (or under `QB_TEST_TIMINGS`, which e2e uses). Entering rehearsal is refused once the live show leaves the lobby. Tests that kill or lock out the server spawn their own (`tests/e2e/server.ts`).
- Game 05 freezes are absolute (clue number or timestamp) — use `isFrozen()`; frost UI is `theConnection/Ice.tsx`.
- Game 07: expiry derived from the deadline (no tick); judgements carry the question index; guest (`pid: 'guest'`) never writes to the ledger. The real Arsenal bank lives only in `data/private/guest-bank.json` — never commit it or put real questions in fixtures. Game 06 Jeopardy is parked: `show.skipGame` passes it; don't implement or renumber.
- Never mark content verified, invent sources, or substitute approved questions.
