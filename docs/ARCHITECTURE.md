# Architecture — Questionable Behaviour

Living document. Update it whenever structure, data model or conventions change.

## 1. Technology decisions

| Concern | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript + Vite | As briefed. |
| Animation | Motion (`motion/react`) | As briefed. |
| Real-time + persistence | **Self-hosted Node WebSocket server (`ws`) on the show laptop**, state persisted to JSON | **Deviation from the brief (Supabase), agreed 6 Dec 2026.** The laptop must serve the app and drive the TV anyway. One process holds authoritative state, so atomic buzzers, server deadlines and per-role filtering are plain, unit-testable TypeScript rather than Postgres functions + RLS. No internet dependency at the venue, no credentials. |
| Run TS on server | `tsx` | No separate server build step. |
| QR codes | `qrcode` (matrix only) rendered as custom SVG | Brandable dots/finders. |
| Fonts | Bricolage Grotesque Variable (weight + width axes), DM Serif Display Italic, bundled via `@fontsource` | Works offline; expressive condensed display + editorial serif accent. |
| Unit tests | Vitest | Engine is pure → fast deterministic tests. |
| E2E tests | Playwright, 5 independent browser contexts | Real multiplayer flows against a real server. |

Supabase could still be introduced later (e.g. for a hosted backup) without touching game modules, because games only talk to the show engine.

## 2. Application structure

```
content/games/0N-*.json   Per-game content + settings (questions, answers, sources, timers, points)
server/
  content.ts      Loads every game's content (QB_TEST_TIMINGS shortens timers)
  index.ts        HTTP (static app + /api/health) + WebSocket hub, auth, ticks, caffeinate
  persist.ts      Atomic JSON writes (temp → fsync → rename, .bak fallback)
  network.ts      LAN IPv4 detection for QR codes (PUBLIC_HOST override)
scripts/
  dev.mjs         Runs server (watch) + Vite together
  netcheck.ts     Pre-show network check + terminal QR for /check
src/
  config/brand.ts   Show name, edition, tagline — the ONLY place branding strings live
  config/show.ts    Running order (9 games), contestant count, name length, TV totals flag
  shared/           Types and helpers used by server AND clients
    types.ts        ShowState, views per role
    protocol.ts     WebSocket messages + show-level actions
    reveal.ts       Word-reveal timeline maths
    palette.ts      Contestant colours with accessible ink colours
  engine/           Pure, deterministic game logic (no I/O)
    show.ts         Lobby, phases, ledger, routing, per-role views
    errors.ts       ActionError (rejects without mutating)
    mechanics/      Reusable mechanics (buzzer lock, pick-and-lock selection)
    games/
      types.ts      GameModule contract
      registry.ts   Implemented games (id → module)
      bigFatQuiz/   Game 01: content schema, state types, engine + views
      bullshitOrBritain/  Game 02
      outOfOrder/   Game 03 (incl. scoreOrder, isPermutation)
      shotInTheDark/  Game 04 (incl. scoreShot, precisionFor, parseGuess)
  client/
    App.tsx         Path router: /tv /host /play /check
    net/client.ts   ShowClient (reconnect, clock sync, acks) + hooks
    design/         tokens.css, ui.css, themes.ts, motion.ts, sound.ts, sequence.ts, outline.ts
    components/     Stage (16:9 canvas), WordReveal, Countdown, Judgement, QR, shapes…
    tv/ host/ play/ Show-level screens per device
    games/          Client game modules (TV / Host / Play / optional Intro per game) + registry.ts
tests/unit/         Engine + persistence tests
tests/e2e/          Five-browser Playwright tests
```

## 3. Data model

`ShowState` (persisted in `data/show-state.json`):

- `sessionId` — 5-char join code embedded in the QR URL; a new session invalidates old links and contestant tokens.
- `phase` — `lobby → trailer → gameIntro → game → transition → gameIntro …`
- `gameIndex` — position in `SHOW_CONFIG.lineup`.
- `contestants[]` — `{ id, name, colour, token, joinedAt, seatReleased }`. `token` is the device secret; never included in any view.
- `ledger[]` — append-only `{ key, contestantId, points, gameId, reason, at }`. `key` is unique per award (e.g. `big-fat-quiz:typed-3:c_abc`), which makes scoring idempotent. Totals are derived. Future bonus/deduction mechanics add entries; nothing else changes.
- `game` — opaque state owned by the active game module.
- `rev` — increments on every committed change.
- `undo` — one-step snapshot `{ label, gameIndex, game (before), ledgerLength, rev }` for the latest undoable host action; cleared by any other commit.

Auth (`data/auth.json`): `{ pin, tokens: { token: 'host' | 'tv' } }`. PIN from `HOST_PIN` env or generated once and printed at startup. Changing the PIN signs all privileged devices out.

Game states (all `{ cursor, run }`):
- Game 01 `BfqState` — cursor over (stage intro + 5 questions) × 4; `run` is `FffRun | TypedRun | ChoiceRun`.
- Game 02 `BobState` — cursor over 10 headlines; `run` statuses `ready → open → revealed` with `SelectionSub`s.
- Game 03 `OooState` — cursor over 5 sets; `run` statuses `ready → open → revealed` with per-contestant `order`, `results` (positions, base, bonus).
- Game 04 `SitdState` — cursor over 10 questions; `run` statuses `ready → open → guesses → results` with drafts/guesses and `ShotResult`s.
- Game 07 `SpecState` — `participants` (3 contestants + `guest`), `turns[pid]` (`preview → active → done`, a snapshot of that participant's questions, `index`, `deadline`, `history` of judgements, `endReason`), `current`, `leaderboard`. Expiry is derived from the absolute deadline when a judgement arrives (no tick), so the final-question race is atomic and restarts can't shift the clock. Guest correct answers are never written to the ledger.
- Game 05 `ConnState` — cursor over 11 connections; `run` statuses `ready → live ⇄ buzzed → resolved` with revealed `clues`/`hints` counts, `buzzerOpen`/`awaitingReopen`, captured `buzzPoints`, and per-contestant `freezes` (`{type:'clue', untilClue}` or `{type:'timed', until}` — absolute, so no server timer; `isFrozen(freeze, clues, now)` is shared by server and clients).

- Game 08 `BbState` — `round` (`index`, `categoryId`, `phase` `preview → bidding → challenge | suddenDeath → result`, `bid` + `bidAt`, immutable `locks[cid]`, `closedAt`, `topBid`, `leaders`, `challenge` with absolute deadline, `sd` order/survivors/turn/deadline/eliminations, `result`), `recap`, `complete`. No tick. A player's lock returns `privateToActor` until it closes bidding: the server then broadcasts only to the host and that contestant (`setState(…, privateTo)`), and `buildView` sends `rev: 0` to every non-host viewer so revision gaps can't reveal private changes.

- Game 06A `NttState` — `round` (`index`, `maxRevealed`, `clue1At`/`clue2At`, `buzzOpen`, `buzz` {pid, seq, **points captured at acceptance**}, `lastWrong`, `playback`, `result`), `recap`, `complete`. Game 06B `FtlState` — `assigned` (contestant per challenge), `round` (`stage` `turn → floor → steal → final → resolved`, `cueAt`, `playback`, `floorAt`, `stealers`, `stealBuzz`, `failedStealer`, `finalPid`, `result`, `revealAt`), `recap`, `complete`. Both: no tick; the 06B cut is derived from the playback timestamps.
- **Music playback** (06A/06B): the server stores a `playback` command `{seq, kind: play|stop, src, from, to, at}`; only the TV plays it (`useClipPlayback`, `src/client/media/clips.ts`: Web Audio buffer, sample-accurate, one clip at a time, catches up if late, never replays after reconnect). Phones get timing only, never paths. Modules declare `media()`; the TV preloads/decodes those files during the game's intro and reports `{t:'media'}` decode results, which the server merges with a file check (`server/media.ts`) into the host-only `HostView.media`.

- **Whole-show layer** (`ShowState.social`, `src/engine/social.ts`, types in `src/shared/social.ts`): House Rules + log, rule privileges, incidents, Headmaster losses, immunity redemptions, round results, a TV overlay queue, pause state, soundboard/audio settings. Never touches the ledger or game state. Show phases now: `lobby → trailer → welcome → gameIntro (→ houseRulesIntro for Game 1) → game → roundEnd → transition`. `show.finishGame` computes the round (ledger entries for that game id + module `roundExtras`, tie drawn once with `env.random` and persisted) and grants the House Rule privilege; `show.endRound` moves on. Games declare `live(state, now)` (open question, running clock, music): overlays are shown only when not live (the 100 ms tick advances the queue), and `social.pause` is refused while live — a paused show refuses every game action. Immunity is **derived** (ledger + designations in `content/show/whole-show.json`) so it is exactly-once and undo-safe; only redemptions are stored. Views: host gets everything (+ balances, designations, safe flag); TV gets the on-screen overlay only (+ rules, round, trailer, audio); phones get active rules, own immunity balance and own privilege only — never totals. Players send House Rule proposals as `{type:'social'}` actions.

Ledger keys per game: `big-fat-quiz:<qid>[:<cid>]`, `bullshit-or-britain:<hid>:<cid>`, `out-of-order:<sid>:<cid>:base|bonus`, `shot-in-the-dark:<qid>:<cid>:placement|precision`, `the-connection:<qid>`, `specialist-round:<pid>:<qid>` / `:milestone:<n>` / `:perfect` (main contestants only), `blind-bet:<categoryId>:<cid>` (signed: ±bid), `name-that-tune:<trackId>`, `finish-that-lyric:<challengeId>`.

## 4. Multiplayer synchronisation

- Every device opens one WebSocket to `/ws`. Messages are in `src/shared/protocol.ts`.
- Server processes messages **one at a time** on Node's event loop. Each action: clone state → apply reducer → on success commit + persist + broadcast; on `ActionError` reply `nack` and re-send state. A rejected action can never half-apply.
- After every commit the server builds a **separate view per connection** (`buildView`) and pushes it. Views are small; a full snapshot per change keeps clients simple and makes reconnection trivial.
- Silent changes (typing drafts) are persisted but only pushed to the host (for the "typing…" indicator).
- **Time**: deadlines and reveal timelines are absolute server timestamps. Clients estimate the server clock offset from ping/pong (best of the last 10 RTT samples) and render countdowns/reveals locally — no per-second network traffic, consistent across devices, correct after reconnect.
- **Server tick** (100 ms) applies due deadlines (closing submissions) even if no device is connected; reducers also tick before handling any action.
- **Reconnection** (`ShowClient`): exponential backoff (250 ms → 4 s), immediate retry on `visibilitychange`/`online`/`pageshow`/`focus`, and a watchdog that forces a reconnect after 7 s of silence (dead Wi-Fi often leaves sockets half-open). On connect the client re-sends its stored token, the server restores its role and sends the current view. Server pings every 5 s and drops dead sockets after one missed pong.
- **Acks**: every action has an id; the client resolves on `ack`/`nack` or times out after 6 s. Host buttons disable while in flight (prevents double taps).

## 5. Game state management

- Show engine (`src/engine/show.ts`) owns phases, joining and the ledger. All transitions are host-triggered; nothing advances on its own.
- Game modules implement `GameModule` (`create`, `host`, `player`, `tick`, `isComplete`, `view`). They mutate their own state on a clone and throw `ActionError` to reject.
- Stale protection: every game action carries the question id (`qid`); `next` carries the cursor it expects (`from`). Repeats/retries after the state moved on are rejected.
- **Undo** (`show.undo`): a game's `host()` may return `{ undoLabel }`; the show engine snapshots the pre-action game state and ledger length. Undo restores both, only while `state.rev` still equals the revision right after the action (any other commit — a steal, a buzz, a timer, a draft — clears it). The client must echo that `rev`, so duplicate/stale undo requests are rejected.
- Presentation is separate from state: the TV derives one-off animations (buzz takeover, CORRECT/INCORRECT, reveals) from timestamps in state (`buzzedAt`, `judgedAt`, `revealedAt`) and only plays them if recent, so reconnecting never replays them and animations never block the host.

## 6. Security and authorisation

- **Roles** are decided by the server from a token: `host`, `tv` (both via PIN), `player` (via join), otherwise `guest`.
- **PIN**: 6 digits, constant-time compare, 5 failures per IP → 60 s lockout.
- **Action permissions**: only `host` may send show/game host actions; only `player` may send game player actions, and only as themselves (identity comes from the socket, never from the message). TV and guests cannot act.
- **Information filtering happens on the server** in each module's `view()`:
  - Contestants never receive correct answers, other contestants' submissions, or FFF question text before reveal/judgement.
  - The TV receives question text (it must animate it) but no answers or submissions before reveal. Because it does get question text early, the TV requires the PIN.
  - Contestant tokens are never in any view.
- Verified by inspecting real WebSocket frames in `tests/e2e/reliability.spec.ts` and by unit tests.
- Threat model: a private room of friends on a shared Wi-Fi. Traffic is plain HTTP/WS on the LAN (no TLS). Fine for this context; don't expose the port to the internet.

## 7. Reusable mechanics

| Mechanic | Where | Reuse notes |
|---|---|---|
| Atomic buzzer lock with eligibility/exclusion | `engine/mechanics/buzzer.ts` | Any buzz-in game. |
| Word-by-word reveal with freeze/resume | `shared/reveal.ts`, `components/WordReveal.tsx` | Any progressively revealed text. |
| Server deadlines + synced countdowns | run fields + `components/Countdown.tsx` | Any timed input. |
| Idempotent points ledger | `engine/show.ts` (`ctx.award`) | All scoring, incl. future bonuses/deductions. |
| Pick-an-option + lock-in (auto-lock at timeout) | `engine/mechanics/selection.ts` | Used by Game 02. Game 01's choice stages have identical semantics but predate it (left untouched to avoid regressions). |
| Typed / ordering / numeric submissions | per game | Each game's submission rules differ (free text, permutation, safe integer); kept in their modules. |
| Reveal choreography that survives reconnects | `client/design/sequence.ts` (`sequenceElapsed`, `stepDelay`, `useCue`) | All TV reveals in Games 02–04. |
| Rolling-number reels, target rings, shadow outlines | Game 04 / `design/outline.ts` | `inkOutline()` replaces `-webkit-text-stroke` (which shows contour overlaps on the variable font). |
| Judgement overlay, contestant slabs, stamps | `client/components/` | Shared TV vocabulary. |
| Per-device identity, reconnection, seat release | show engine + `ShowClient` | Show-wide. |

## 8. Adding a game module

1. Add the spec to `docs/games/NN-name.md` (preserve verbatim + status section) and update `docs/IMPLEMENTATION_STATUS.md`.
2. Content: `content/games/NN-name.json` + a schema/validator in the engine folder.
3. Engine: `src/engine/games/<name>/` implementing `GameModule`; register in `registry.ts` with the lineup id from `src/config/show.ts`; load its content in `server/content.ts` (and the unit-test harness in `tests/unit/helpers.ts`).
4. Client: `src/client/games/<name>/` with `Tv`, `Host`, `Play` (and optional themed `Intro`) components; register in `src/client/games/registry.ts`. Host components receive `children` (the shared drawer) and `undo` (the undo bar) to place in their layout. Each TV view should expose `cursor` or `number` (+ `complete`) so the TV wipes between steps.
5. Theme: add `GAME_THEMES[<id>]` in `design/themes.ts`.
6. Tests: unit tests for the engine; extend e2e.

Games don't have to use Game 01's question lifecycle; they only need to satisfy the module contract.

## 9. Design system and visual direction

See `docs/DESIGN_SYSTEM.md`.

## 10. Testing strategy

See `docs/TESTING.md`.

## 11. Test mode and rehearsal controls

With `QB_TEST_TIMINGS=1` only, the server shortens timers for e2e tests.

### Parked games

`show.skipGame` (host, transition phase only, current lineup entry not implemented) moves to the next lineup slot so an unbuilt game (currently Game 9) can be passed over deliberately. Nothing is renumbered.

### Private content (Game 07 guest bank)

`server/privateBank.ts` stores the guest's Arsenal bank in `<data>/private/guest-bank.json` (git-ignored). Imported via the host-only `admin.importGuestBank` action (server-side validation; WebSocket payload limit raised to 128 KB) or `npm run import:arsenal`. The Specialist module receives a `getPrivateGuestBank()` provider; it snapshots the bank into the guest's turn at selection in the live show only (rehearsal → dummy). Host views expose only a status (`privateGuestBank: {loaded, count, importedAt}`); question text reaches the host one question at a time during the guest's turn and never reaches TV/phones.

### Rehearsal mode (isolated)

The server holds **two independent `ShowState`s** — `live` (`data/show-state.json`) and `rehearsal` (`data/rehearsal-state.json`) — and the active mode in `data/mode.json`. Exactly one is active; every action, tick and view uses it.

- `show.enterRehearsal` / `show.exitRehearsal` are handled by the server (they span states). Entering is **refused unless the live show is in its lobby**; the host UI also hides the button once the show starts and requires a confirmation.
- Each state has its own session code, contestants, device tokens, scores and undo. Host/TV tokens work in both modes. Phones keep **separate stored tokens per mode** (`qb.token.player` and `qb.token.player.rehearsal`); `hello` sends both, the server resolves the one for the active mode, and `welcome.clear` names which (if any) to forget. On a mode switch the server re-resolves every open connection — no reconnects, and returning to live restores each phone's live identity.
- Every view carries `mode`; TV shows a REHEARSAL badge, the host a striped banner with "Back to live show", phones a rehearsal chip/tag.
- `show.jumpToGame { gameIndex, resetScores? }` is only accepted when `env.rehearsal` (or `env.testMode` under `QB_TEST_TIMINGS`, which e2e tests use to start each game).
- Persisted, so a server restart stays in whichever mode it was in.

## 12. Outstanding technical decisions

- Content loading for future games (one JSON per game, as now, is the default).
- Whether to extract typed/choice submissions into `mechanics/` (wait for game 2+).
- Final sound files (drop into `public/sfx/` and map in `design/sound.ts`).
- Trailer playback format (likely MP4 in `public/`; TV screen is a placeholder today).
- Optional TV light-bar integration (deferred).
- If venue Wi-Fi isolates clients: plan B is a phone hotspot or travel router (the netcheck script and `/check` page detect this).
