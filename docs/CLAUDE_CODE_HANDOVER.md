# Claude Code handover — The 2026 Game Show

Authoritative technical handover for a fresh Claude Code session. It explains **how the system works, where everything lives and what is actually implemented**. Gameplay rules, scoring tables and question banks live in the individual specs (`docs/games/NN-*.md`) and content files (`content/games/*.json`) — read those only for the game you're working on.

Verified against the code on 7 Dec 2026 at commit `3efc60b` (Games 06A/06B + Phase 1 whole-show layer), pushed to `github.com/ArronG14/absolute-scenes` (main). **Next work: Phase 2 — see §9.** If this document and the code disagree, **the code wins** — then fix this document.

---

## 1. Project overview

A bespoke live gameshow app for a private, in-person event on **Saturday 12 December 2026**: three contestants + one host, ten lineup entries (Games 1–5, 6A, 6B, 7–9), ~2–3 hours. Working title "Questionable Behaviour — The 2026 Edition" (all branding in `src/config/brand.ts`).

Three synchronised interfaces served by one laptop:
- **TV** (`/tv`) — the laptop, fullscreen over HDMI. The entertainment surface; never needs touching during play.
- **Host** (`/host`) — Arron's **iPad Mini in landscape** (primary; ≥ 900 px wide shows the production desk with the Chaos Panel) with the iPhone as a responsive fallback. Private answers and every control.
- **Contestant phones** (`/play`) — join by QR; buzzers / answer inputs / passive displays depending on the game.

Plus `/check` (network diagnostic page) and `/` (link hub).

## 2. Technical architecture

**Stack:** React 19 + TypeScript + Vite 8 (client), Node 22 + `ws` WebSocket server run with `tsx` (no server build step), `motion` for animation, `qrcode` for the custom QR, fonts bundled via `@fontsource` (works offline). Tests: Vitest (unit), Playwright (e2e, Chromium + WebKit). **No Supabase / cloud dependency** — a deliberate, agreed deviation from the original brief. **No linter is configured** (there are a few inert `eslint-disable` comments).

**Runtime model**
- One Node process (`server/index.ts`) serves the built app from `dist/`, `/api/health`, and the WebSocket at `/ws`, bound to `0.0.0.0` (default port 3000). On macOS it spawns `caffeinate` so the Mac never sleeps while it runs.
- **Server-authoritative.** All game logic is pure TypeScript in `src/engine/`. Every message is processed serially on the event loop: `structuredClone(state)` → reducer → on success commit (`rev++`), persist, broadcast; on `ActionError` reply `nack` and resend that client's state. A rejected action never half-applies. Serial processing is what makes buzzers atomic.
- **Per-role views.** After every commit the server builds a separate view per socket (`buildView` in `src/engine/show.ts` + each module's `view()`), so TV/phones never receive answers, other players' submissions, or tokens before they should. Host and TV authenticate with a PIN; contestants get a device token on join. A player action may return `privateToActor` (Game 08 bid locks): that commit is broadcast only to the host and the acting phone. `rev` is sent only to the host (others get `0`), so gaps can't leak private commits.
- **Time** is server timestamps (deadlines, reveal timelines). Clients estimate clock offset from ping/pong and animate locally (`useServerNow`). A 100 ms server tick applies due deadlines (`GameModule.tick`); some games (05, 07) derive expiry/freeze state from absolute timestamps instead and need no tick.
- **Persistence:** atomic JSON writes (temp → fsync → rename, `.bak` fallback) after every commit: `data/show-state.json` (live), `data/rehearsal-state.json`, `data/mode.json`, `data/auth.json` (PIN + device tokens), `data/private/guest-bank.json` (Game 07 private bank; folder created on first import). All of `data/` is git-ignored. A SIGKILL + restart resumes mid-question (e2e-tested).
- **Reconnect:** `ShowClient` (`src/client/net/client.ts`) reconnects with backoff, immediately on visibility/online/focus, and via a 7 s silence watchdog; it resends stored tokens in `hello` and the server re-resolves the role. Phones keep separate live and rehearsal contestant tokens.
- **Scoring:** one append-only ledger in `ShowState.ledger`; modules award via `ctx.award(uniqueKey, contestantId, points, reason)`, which is idempotent by key. Totals are derived and host-only. The cumulative leaderboard is **secret**: it reaches the TV only inside a host-triggered leaderboard overlay (intended 2–3 times a night) and never reaches phones.
- **Undo:** one-step, show-level. A module's `host()` returns `{ undoLabel }` for reversible actions; the engine snapshots the pre-action game state + ledger length. Undo is valid only while `state.rev` is unchanged since that action (any other commit — a buzz, a tick, a draft — invalidates it) and the client must echo that `rev`.
- **Show lifecycle** (`src/engine/show.ts`): `lobby → trailer → welcome → gameIntro (→ houseRulesIntro, Game 1 only) → game → roundEnd → transition → gameIntro …`. Every step is a host action; nothing auto-advances. `show.finishGame` → `roundEnd` (round-winner celebration, House Rule privilege), `show.endRound` → next game. `show.skipGame` passes an unbuilt game (now only Game 9). `show.jumpToGame` only works in rehearsal (or under `QB_TEST_TIMINGS`).
- **Whole-show layer** (`docs/10-whole-show.md`, `src/engine/social.ts`, `src/shared/social.ts`, state in `ShowState.social`): House Rules, rule breaks, Headmaster, Diplomatic Immunity, round results, a server-side TV overlay queue, pause/intermission, soundboard + volumes. Never touches scores or game state. Host actions are `{type:'social', action}`; phones use the same envelope for House Rule proposals. Each game declares `live(state, now)` (question/clock/music in progress): takeovers appear only when not live and pause is refused while live. Immunity is derived from the ledger + designations (`content/show/whole-show.json`) → exactly-once and undo-safe.
- **Rehearsal mode:** a second, fully separate `ShowState` (own session code, contestants, tokens, scores, file). Entered from the live lobby only (`show.enterRehearsal`, handled in `server/index.ts`), refused once the live show has left the lobby.

**How games plug in:** a game is a `GameModule` (`src/engine/games/types.ts`: `create / host / player / tick / isComplete / view`) registered by lineup id in `src/engine/games/registry.ts`, plus a client module (`Tv`, `Host`, `Play`, optional `Intro`) registered in `src/client/games/registry.ts`. The show engine routes actions to the active module (`{type:'game', action}`), builds its `GameContext` (now, contestants, `award`, `nameOf`, `rehearsal`), and hosts it inside the shared shells (`TvApp`, `HostApp`, `PlayApp`).

## 3. Repository map

| Path | Responsibility |
|---|---|
| `CLAUDE.md` | Project conventions and short status for Claude Code sessions. |
| `docs/CLAUDE_CODE_HANDOVER.md` | This document. |
| `docs/ARCHITECTURE.md` | Deeper architecture notes (rehearsal, private content, data model, ledger keys). |
| `docs/IMPLEMENTATION_STATUS.md` | Status table, verification log, open producer decisions. |
| `docs/TESTING.md` | What each test file covers; manual pre-show checklist. |
| `docs/DESIGN_SYSTEM.md` | Tokens, per-game visual identities, design rules learned. |
| `docs/games/NN-*.md` | Approved specs (verbatim) + per-requirement implementation status. Rules live here. |
| `docs/games/07-arsenal-bank.example.json` | Example format for the private Game 07 guest bank. |
| `content/games/0N-*.json` | All question content, answers, sources and per-game settings (timers, points). |
| `server/index.ts` | HTTP + WebSocket hub: auth/PIN, roles, live/rehearsal switching, action routing, tick, broadcast, caffeinate. |
| `server/content.ts` | Loads every game's content; `QB_TEST_TIMINGS` shortens timers. |
| `server/persist.ts` | Atomic JSON write and `.bak`-fallback read. |
| `server/network.ts` | LAN IPv4 detection for the QR code (`PUBLIC_HOST` override). |
| `content/show/whole-show.json` | Whole-show config: host name, first House Rule (exact wording), max rules, trailer file, intermission music, Diplomatic Immunity designations (live = empty until approved; rehearsal = TEST), text limits. |
| `src/shared/social.ts` | Whole-show types (`SocialState`, rules, privileges, incidents, overlays, round results), `HOST_ID`, soundboard cue list. |
| `src/engine/social.ts` | Whole-show logic: rules/privileges, rule breaks, Headmaster, immunity (derived), overlay queue (`advanceOverlays`), round winners (`computeRound`). |
| `src/client/tv/Overlays.tsx`, `src/client/tv/ShowScenes.tsx` | TV takeovers (rule break, Headmaster, new/repealed rule, immunity, shot time, VAR, news, message, rules board, leaderboard, intermission, pause, technical) + soundboard/volume; welcome/Headmaster, House Rules explainer, round winners + tie wheel, trailer video. |
| `src/client/host/ChaosPanel.tsx` | Chaos Panel: 3-tap RULE BREAK!, Headmaster, recent incidents (undo / use immunity), House Rule approvals/repeal, takeovers, pause, soundboard, volumes, private stats. Desk layout in `HostApp.tsx` (iPad ≥ 900 px side column; phone header 🚨/⚡ + portalled sheets). |
| `src/client/play/SocialPhone.tsx` | Phone RULES (n) button + sheet, 🛡 immunity count, House Rule proposal card, round-end screen. |
| `server/media.ts` | Serves `/media/…` from `media/` (traversal-safe), file readiness check, TV decode reports → host-only `HostView.media`. |
| `media/` | Music for 06A/06B. `placeholder/` = generated test tones (committed); real recordings git-ignored. Replacement workflow in `media/README.md`. |
| `scripts/make-placeholder-audio.ts`, `scripts/media-check.ts`, `scripts/extract-audio.ts` | `npm run media:placeholders`, `media:check` (files/durations/timings), `media:extract -- in.mov media/x.m4a`. |
| `server/privateBank.ts` | Validate/store/load the private Game 07 guest bank in `data/private/`. |
| `scripts/dev.mjs` | Runs server (watch) + Vite dev server together. |
| `scripts/netcheck.ts` | Pre-show LAN/firewall check with terminal QR for `/check`. |
| `scripts/import-arsenal.ts` | CLI import of the private Game 07 guest bank. |
| `src/config/brand.ts` | Show name, edition, tagline — the only place branding strings live. |
| `src/config/show.ts` | Running order (`lineup`, each with a display `code` such as "6A"), contestant count, name length, TV-totals flag. |
| `src/shared/types.ts` | `ShowState`, roles, per-role view types, `UndoEntry`. |
| `src/shared/protocol.ts` | Client↔server messages and show-level actions. |
| `src/shared/reveal.ts` | Deterministic word-by-word reveal timeline maths. |
| `src/shared/palette.ts` | Eight contestant colours with accessible ink colours. |
| `src/engine/show.ts` | Show engine: joining, phases, ledger, undo, skip/jump, view building. |
| `src/engine/errors.ts` | `ActionError` / `reject()` — rejection without mutation. |
| `src/engine/mechanics/buzzer.ts` | Reusable atomic buzzer lock with eligibility. |
| `src/engine/mechanics/selection.ts` | Reusable pick-an-option + lock-in (used by Game 02). |
| `src/engine/games/types.ts` | `GameModule` / `GameContext` contract. |
| `src/engine/games/registry.ts` | Server-side game registration + content validation. |
| `src/engine/games/<game>/` | One folder per game: `content.ts` (schema/validation), `engine.ts` (reducers + views), sometimes `types.ts`. |
| `src/client/main.tsx` | Entry: fonts, CSS, `MotionConfig reducedMotion="user"`, document title. |
| `src/client/App.tsx` | Path router (`/tv`, `/host`, `/play`, `/check`, `/`). |
| `src/client/net/client.ts` | `ShowClient` (reconnect, clock sync, acks, tokens) + `useShowClient` / `useServerNow`. |
| `src/client/tv/TvApp.tsx` | TV shell: PIN gate, 16:9 stage, scene wipe, lobby QR, phase → scene switch, whole-show overlay layer on top, generic Game 1 intro + trailer/transition placeholders, rehearsal badge, sound unlock. |
| `src/client/host/HostApp.tsx` | Host shell: header (phone 🚨/⚡), production desk (game column + Chaos Panel column), lobby, show-level actions per phase (incl. welcome, House Rules intro, round end), undo bar, recovery drawer (scores, devices, seat release, private bank, rehearsal, new session). |
| `src/client/host/shared.tsx` | `useAction` (in-flight guard + error) and `ActionBar` (sticky bottom controls). |
| `src/client/play/PlayApp.tsx` | Contestant shell: join/reclaim, colour-coded controller, `Waiting`. |
| `src/client/CheckApp.tsx` | `/check` network diagnostic page. |
| `src/client/games/registry.ts` | Client-side game registration (Tv/Host/Play/Intro). |
| `src/client/games/<game>/` | Per-game TV/Host/Play components (prefixes `Bfq`, `Bob`, `Ooo`, `Sitd`, `Conn`, `Ntt`, `Ftl`, `Spec`, `Bb`). |
| `src/client/components/` | Shared UI: `Stage` (1920×1080 scaler), `RulesScreen` (reusable native animated TV rules screen + `useLoop`), `WordReveal`, `Countdown`, `Judgement`, `ContestantSlab`, `QrCode`, `Shapes`, `Wordmark`, `PinGate`, `ConnectionBanner`, `useWakeLock`. |
| `src/client/media/clips.ts` | TV music clip player (Web Audio, sample-accurate, one clip at a time), `useClipPlayback`, `useMediaPreload` (decode + report), `isPlaying`. |
| `src/client/games/music/Music.tsx` | Shared music pieces: `Vinyl`, `Equaliser`, host `MediaReadiness` / `MediaBadge`. |
| `src/client/design/` | `src/client/design/tokens.css`, `src/client/design/ui.css`, `src/client/design/themes.ts` (per-game palettes), `src/client/design/motion.ts`, `src/client/design/sequence.ts`, `src/client/design/sound.ts`, `src/client/design/outline.ts`. |
| `tests/unit/` | Vitest; `tests/unit/helpers.ts` is a deterministic harness around the pure engine (`harness().startAt(i)`). |
| `tests/e2e/` | Playwright; `tests/e2e/fixtures.ts` (`openShow` = TV + host + 3 phones, `jumpToGame`), `tests/e2e/server.ts` (spawn isolated servers). |
| `playwright.config.ts` | E2E server on port 3200 with `QB_TEST_TIMINGS=1`; `chromium` + `webkit` (`@webkit`-tagged) projects. |

## 4. Implementation status by game

Lineup positions are **0-based in code** (`gameIndex`), titles as in `src/config/show.ts`. "Tests pass" = last full run on 7 Dec 2026 — counts in the `docs/IMPLEMENTATION_STATUS.md` verification log. Only Game 01 has been played on real devices (by the producer); everything else is automated-browser-verified only.

| # (index) | Game | Status | Engine / client | Tests |
|---|---|---|---|---|
| 01 (0) | The Big Fat Quiz of 2026 | **Complete**, manually played. Placeholder questions (bank still to finish); +10 per correct (approved). Uses the generic intro (no themed `Intro`). | `src/engine/games/bigFatQuiz/`, `src/client/games/bigFatQuiz/` | `tests/unit/bigFatQuiz.test.ts`, `tests/e2e/game01.spec.ts` ✓ |
| 02 (1) | Bullshit or Britain | **Complete** (automated). Approved bank; sources unverified; +5 per correct (approved amendment). | `…/bullshitOrBritain/` | `tests/unit/bullshitOrBritain.test.ts`, `tests/e2e/game02.spec.ts` ✓ |
| 03 (2) | Out of Order | **Complete** (automated). Dates provisional; Set 5 answer key flagged BLOCKED in content. | `…/outOfOrder/` | `tests/unit/outOfOrder.test.ts`, `tests/e2e/game03.spec.ts` ✓ |
| 04 (3) | A Shot in the Dark | **Complete** (automated). Producer-approved canonical answers; some sources still to check. | `…/shotInTheDark/` | `tests/unit/shotInTheDark.test.ts`, `tests/e2e/game04.spec.ts` ✓ |
| 05 (4) | The Connection | **Complete** (automated). Content unverified; scoring 10/7/5/3/2 (approved amendment). | `…/theConnection/` (incl. `src/client/games/theConnection/Ice.tsx` frost effect) | `tests/unit/theConnection.test.ts`, `tests/e2e/game05.spec.ts` ✓ |
| 6A (5) | Name That Tune | **Complete** (automated). Locked ten-track bank/clues/credits; clips, capture-at-buzz, clues, title-gated bonuses; native rules screen. **Placeholder audio.** | `…/nameThatTune/`, `src/client/media/clips.ts`, `server/media.ts` | `tests/unit/nameThatTune.test.ts`, `tests/e2e/game06.spec.ts` ✓ |
| 6B (6) | Finish That Lyric | **Complete** (automated). Nine turns, automatic cut, THE FLOOR IS OPEN, steal + final chance, reveal + continuation; native rules screen. **All songs/audio/timings/lyrics are placeholders.** | `…/finishThatLyric/` | `tests/unit/finishThatLyric.test.ts`, `tests/e2e/game06.spec.ts` ✓ |
| 07 (7) | The Specialist Round | **Complete** (automated). 90 approved questions; guest bank via private import (real bank not yet imported → dummy). Scoring amended: 5/correct + stacking milestones 10–30 + perfect +10 (no wrong, no passes); TV milestone banner. | `…/specialistRound/`, `server/privateBank.ts`, `scripts/import-arsenal.ts` | `tests/unit/specialistRound.test.ts`, `tests/e2e/game07.spec.ts` ✓ |
| 08 (8) | The Blind Bet | **Complete** (automated). All ten categories; **native rules screen**; private bids; sudden death; host recovery lock. Reference banks not compiled (optional aid). | `…/blindBet/`, `src/client/components/RulesScreen.tsx` | `tests/unit/blindBet.test.ts`, `tests/e2e/game08.spec.ts` ✓ |
| 09 (9) | The Final Gamble (placeholder title) | **Unstarted** — a new personalised finale (multiple-choice questions about the contestants, difficulty levels, wagering) is being designed; its own approved prompt will come. Don't implement it or revive the old Final Gamble. | — | — |

Whole show: `tests/unit/wholeShow.test.ts`, `tests/e2e/wholeShow.spec.ts` (iPad desk, opening order, RULE BREAK!, takeovers, round winners + tie wheel, House Rule law-making, rehearsal immunity). Cross-cutting tests: `tests/unit/show.test.ts` (joining, persistence, rehearsal jump/skip), `tests/e2e/show.spec.ts` (one session G1→G8 incl. 6A and 6B), `tests/e2e/rehearsal.spec.ts`, `tests/e2e/restart.spec.ts` (crash recovery in G04/G05/G07), `tests/e2e/reliability.spec.ts` (auth, privacy, reconnect, seat release, LAN, layout), `tests/e2e/mobile.spec.ts` (320 px phones incl. WebKit), `tests/e2e/ratelimit.spec.ts`.

Per-game placeholders/gaps: every implemented game except 6A, 6B and 8 still shows a dashed `RULES / MINI-TRAILER PLACEHOLDER` box in its intro; sounds are synthesised placeholders. Per-requirement status and content flags are in each spec's "Implementation status" section.

## 5. Shared UI and design system

- **Identity:** cream paper, near-black ink, thick outlines, hard offset shadows, halftone/paper textures, flat colour; Bricolage Grotesque Variable (condensed display, `.display`) + DM Serif Display Italic (`.serif`). No neon, glass, gradients-as-glow, HUD or dashboard looks. Tokens in `src/client/design/tokens.css`; per-game palettes in `src/client/design/themes.ts`; identities table in `docs/DESIGN_SYSTEM.md`.
- **TV conventions:** everything designed at 1920×1080 inside `<Stage>` (scaled/letterboxed). Each state is a full composition; no persistent chrome. Scene changes wipe (`SceneWipe` in `src/client/tv/TvApp.tsx`, keyed by the view's `cursor`/`number`/`complete`). One-off animations are driven by server timestamps and only play if recent (`isRecent`, `src/client/design/sequence.ts`), so reconnects never replay them. Text outlines use `inkOutline()` (`src/client/design/outline.ts`) — `-webkit-text-stroke` shows contour artefacts on this font.
- **Host conventions:** a practical control desk, not TV styling. iPad: game column (sticky `ActionBar` with only currently-valid controls, undo bar above it, "Scores, devices & recovery" drawer) + Chaos Panel column. Phone: same game column; Chaos Panel as a portalled sheet from the header. Buttons guard double-taps via `useAction`; game actions carry a step/question id so stale taps are rejected server-side.
- **Phone conventions:** background = contestant colour; big touch targets; explicit waiting/locked/result states; nothing private; `.buzzer` styles in `src/client/play/play.css` are shared.
- **Intros & rules screens:** each game may export a themed `Intro` (TV) — Games 2–5, 6A, 6B, 7, 8 do; Game 1 uses the generic one in `src/client/tv/TvApp.tsx`. **Requirement:** every game ultimately opens with a short, animated, *native* TV rules screen the host talks through — **not** AI-generated video. It is the `Intro`, shown during `gameIntro`, so it stays until the host taps Start game. Build it with `src/client/components/RulesScreen.tsx` (palette, title, ≤3 steps each with a looping `visual`, footnote) and set `rulesScreen: true` in the client registry (changes the host's intro text). **Games 6A, 6B and 8 have one so far.** Intro components receive the display code (`number: string`, e.g. "6A"; pad with `padCode`). The main show-opening trailer is separate (still a placeholder).
- **Animation:** `motion/react`; shared springs in `src/client/design/motion.ts`; reduced motion respected globally.
- **Sound:** `src/client/design/sound.ts` — named cues synthesised with Web Audio. `useCue` only fires on key *changes after mount*; for a cue on the event that mounts a scene use the mount-safe `useEventCue` in `src/client/design/sequence.ts` (Game 07's Results `reveal`/`fanfare` cue looks silent for this reason — not checked by ear); `FILE_CUES` maps a cue to a file in `public/sfx/` (empty today; no audio asset pipeline yet). Sound effects and music have separate gain nodes (`setSfxVolume`, `setMusicVolume` in `src/client/media/clips.ts`), driven by the host's volume sliders. Browsers need one click on the TV ("Enable sound & fullscreen") to unlock audio. Cues fire via `useCue` (recent events only).

## 6. How to develop a new game (checklist)

Copy the closest existing game rather than inventing structure (buzzer games: `theConnection`, `bigFatQuiz`; timed submissions: `shotInTheDark`, `bullshitOrBritain`; host-judged turns: `specialistRound`).

1. **Spec & content:** add the approved spec to `docs/games/NN-name.md` (verbatim + status section); put content in `content/games/NN-name.json`; write `src/engine/games/<name>/content.ts` with a validator.
2. **Engine:** `src/engine/games/<name>/engine.ts` implementing `GameModule`. Mutate the passed (cloned) state; `reject()` invalid actions; tag every action with the current step/question id and reject stale ones; award only via `ctx.award(uniqueKey…)`; return `{ undoLabel }` for host decisions that may need reversing; keep secrets out of TV/player `view()`s. Prefer absolute timestamps over ticks.
3. **Register:** id in `src/config/show.ts` lineup; module in `src/engine/games/registry.ts` (+ `GameContentBundle`); load content in `server/content.ts` (and a short `QB_TEST_TIMINGS` override); add to `tests/unit/helpers.ts`.
4. **Client:** `src/client/games/<name>/` with `Tv`, `Host` (accept `children` = drawer and `undo`; place undo above actions in `ActionBar`), `Play`, optional `Intro`; register in `src/client/games/registry.ts`; theme in `src/client/design/themes.ts`; phone CSS in `src/client/play/play.css`, host CSS in `src/client/host/host.css`.
5. **TV:** build on `Stage` conventions; expose `cursor` or `number` (+ `complete`) in the view so scenes wipe; timestamp-driven reveals via `src/client/design/sequence.ts`; sounds via `useCue`.
6. **Buzzers:** reuse `src/engine/mechanics/buzzer.ts` or the Game 05 pattern; client buzz on `pointerdown`; atomicity comes from serial processing.
7. **Scoreboard/persistence/reconnect:** automatic if you use the ledger and keep all state in the module state (it is persisted and re-sent on reconnect). Don't keep game state in client memory.
8. **Tests:** unit tests through `harness().startAt(index)`; e2e via `openShow` + `jumpToGame(show, index)`; include privacy (inspect WebSocket frames), reconnect, undo, stale/duplicate actions; screenshots to `test-screens/` and review them.
9. **Docs:** update the spec status, `docs/IMPLEMENTATION_STATUS.md`, this handover.

## 7. How to run and test (verified 7 Dec 2026)

```bash
npm install
npx playwright install chromium webkit   # first time, for e2e
npm start              # build + server on :3000 (what the show uses)
npm run show           # server only (no rebuild)
npm run dev            # server (watch) + Vite on :5173, LAN-exposed
npm run build          # vite build → dist/
npm run typecheck      # tsc over client, server, tests
npm test               # Vitest unit (210)
npm run test:e2e       # Playwright (≈17 min, 38 runs; builds and starts its own server on :3200)
npm run test:all       # typecheck + unit + e2e
npm run netcheck       # LAN/firewall check + terminal QR for /check
npm run import:arsenal -- path/to/bank.json   # Game 07 private guest bank
npm run media:check    # 06A/06B audio files, durations, timings
npm run media:extract -- in.mov media/ntt-01.m4a   # audio from a screen recording
```
There is **no lint script**.

- **Views:** TV `http://localhost:3000/tv`; host `http://<laptop-LAN-IP>:3000/host`; contestants scan the TV QR (`/play?s=<code>`); diagnostics `/check`. The server prints the PIN and LAN URLs on start (PIN is stored in `data/auth.json` — never copy it into docs).
- **Phones:** same Wi-Fi as the laptop (no guest-network client isolation); allow incoming connections for `node` if macOS asks; open `/check` on each phone first.
- **Env vars:** `PORT`, `HOST_PIN` (changing it signs every device out), `PUBLIC_HOST` (override LAN IP in the QR), `QB_DATA_DIR`, `QB_TEST_TIMINGS=1` (short timers + allows live `jumpToGame` — tests only), `QB_NO_CAFFEINATE=1`, `QB_DEV_PORT` (set by `scripts/dev.mjs`).
- **Practising:** from the live lobby, host drawer → Enter rehearsal mode → jump to any implemented game.

## 8. Known issues and technical debt

Confirmed:
- **Pause is safe-boundary only.** No game supports freezing a running clock; `social.pause` / intermission are refused while `live()` is true and every game action is refused while paused. Don't fake a pause of a running timer.
- **Two Chaos Panels in the DOM on phones** (the hidden iPad column and the sheet): e2e selectors must scope to `host-chaos-sheet` (phone) or `host-side` (iPad).
- **E2E fixtures:** use `finishRound(host)` to end a game (Finish → round end → Continue) and `startGame01` for the full opening order. Tests that use rehearsal must leave it as a fresh session (New show session inside rehearsal) or later rehearsal tests break.
- **Never write files with `open(p,'w').write(open(p).read())`** in helper scripts — it truncates before reading (this wiped two files during development; both were restored).
- **Rehearsal is unavailable once the live show has left the lobby.** To rehearse after starting, the host must use "New show session" (wipes the live session). By design, but it has caught the producer out.
- **Lineup positions are positional.** `gameIndex`, `show.jumpToGame`, unit tests (`harness().startAt(i)`, `GAME_INDEX` constants) and e2e `jumpToGame(show, i)` / `host-jump-N` all use array indexes. Current indexes: 0–4 = Games 1–5, **5 = 6A, 6 = 6B**, 7 = Game 7, 8 = Game 8, 9 = Game 9. What people see is the entry's `code`. Inserting or removing an entry shifts everything after it: update `src/config/show.ts` and every hard-coded index in tests, and note that a persisted live state mid-show would point at a different game (the 06A/06B change was made before the live show started).
- **No linter**; formatting is by convention only.
- **Native rules screens** exist for Games 6A, 6B and 8; other intros show a placeholder box. Main trailer is a placeholder.
- **Sounds are placeholders** (synthesised; `FILE_CUES` empty); not yet heard on the real TV.
- **Phones can't hold a screen wake lock** over plain HTTP; they reconnect after sleeping.
- **Undo is one step** and is invalidated by any other commit (including silent typing drafts).
- **Device tokens never expire** (only a `HOST_PIN` change revokes them).
- **Physical-device testing**: only Game 1 played on real devices; Games 2–8 (incl. 6A/6B and all music playback through real speakers), rehearsal mode and the Game 07 phone hand-over are untested on hardware; WebKit automation ≠ real iPhone.
- **Repository visibility:** the GitHub repo is **public** (the producer pushed `3efc60b` knowingly). Before any push check `gh repo view --json visibility` and remind the producer if it's still public; commit/push only when asked. Specs and content in the repo contain answer keys and personal details. The real Game 07 guest bank must only ever live in `data/private/`.
- **Content verification** outstanding across games (lists in each spec / `docs/IMPLEMENTATION_STATUS.md`).

Suspected / fragile:
- `HostView.game` / `TvView.game` are `unknown` and cast in each client module — type drift between engine views and UI isn't compiler-checked across that boundary.
- Game 07's `number` scene key is a computed formula (`src/engine/games/specialistRound/engine.ts`) — fragile if turn lifecycle changes.
- `data/` currently holds the producer's live test session and rehearsal state; tests use their own data dirs (`data/e2e*`).

## 9. Current work and next priorities — Phase 2 starts here

**Done (all pushed, `3efc60b`):** Games 1–5, 6A, 6B, 7, 8; Phase 1 whole-show layer (`docs/10-whole-show.md` — read its spec text *and* its "Implementation status — Phase 1" section); approved scoring amendments (Games 2, 5, 7). Last full run: typecheck clean, 210 unit, 37/38 e2e with the one failure a test race since fixed (3/3 on repeat).

### Phase 2 scope (from `docs/10-whole-show.md` §7, §12)
Television production and presentation — **the producer will supply Phase 2 creative direction; don't treat unapproved creative details as locked, and don't invent award rules.** Expected work:
1. **Branding:** final show name/tagline — `src/config/brand.ts` only (tagline still says "Nine games…"; `Wordmark` component renders the name). Lobby, trailer placeholder and welcome screen read from it.
2. **Native animated rules cards for Games 1–5 and 7** — reuse `src/client/components/RulesScreen.tsx` exactly as Games 6A/6B/8 do (`NttIntro`, `FtlIntro`, `BbIntro`): export an `Intro` from the game's TV file, register `Intro` + `rulesScreen: true` in `src/client/games/registry.ts`. Game 1 currently uses the generic `TvGameIntro` in `src/client/tv/TvApp.tsx`; Games 2–5/7 have themed intros with a dashed placeholder box. Show the *amended* points (Game 2 +5, Game 5 10/7/5/3/2, Game 7 5/correct + milestones + perfect).
3. **Between-game transitions:** `TvTransition` in `src/client/tv/TvApp.tsx` is a plain placeholder ("Next up…" / "That's all, folks"). Round-winner celebration (`TvRoundEnd` in `src/client/tv/ShowScenes.tsx`) already precedes it.
4. **Contestant introductions** (none exist yet; would be a new phase or a step in `welcome` — show phases live in `src/shared/types.ts` `ShowPhase` + `src/engine/show.ts`).
5. **Leaderboard moments:** the host-triggered reveal exists (`Leaderboard` in `src/client/tv/Overlays.tsx`, data = snapshot taken in `socialHostAction` `overlay/leaderboard`, counter `leaderboardReveals`). Restyle there; keep it host-triggered and never on phones.
6. **Awards ceremony + final podium (third → runner-up → champion):** not built. Data already recorded in `ShowState.social` — incidents (`voided` excluded; `waived` still counts), `headmaster`, `redemptions`, immunity earned (derived: `immunityBalances` in `src/engine/social.ts`), `rounds` (winners + round scores), `ruleLog` (authors) — plus the ledger (`totals()`). Only "Biggest Rule Breaker" is a definite award; others are ideas — **ask before choosing categories, ties, multiple-award rules, host eligibility, or podium/awards order.** Natural home: new show phase(s) after the last game (e.g. `awards`, `podium`) driven by host actions, with TV scenes in `ShowScenes.tsx` and host controls in `HostApp.tsx`. Keep extensible for Game 9 (index 9, unbuilt; `show.skipGame` currently passes it).
7. **Audio mix:** real files via `FILE_CUES` in `src/client/design/sound.ts` (`public/sfx/<cue>.mp3`); soundboard cues listed in `SOUNDBOARD` (`src/shared/social.ts`); intermission music `content/show/whole-show.json` → `intermission.musicSrc`; opening trailer → `trailer.src` (file in `media/`, video). Keep music/SFX volumes separate.
8. **16:9 cohesion pass** across all TV scenes and overlays (Stage 1920×1080, `inkOutline`, tokens/themes, no glass/neon/gradient glow, no exit fades on one-off overlays, 1 Hz pulses max — no strobing).

### Not Phase 2 (separate tracks)
- **Game 9** — separate approved prompt later.
- **Real music** for 6A/6B — `media/README.md` workflow; no code changes expected. Never commit recordings or put real lyrics in tests/fixtures.
- **Diplomatic Immunity placements** — content decision; edit `immunity.live` in `content/show/whole-show.json` (ledger key/prefix + `each`/`first`). Keep `live` empty until approved.
- Content verification, the real Arsenal bank import, Game 1's final bank.

### Open producer decisions (don't decide them yourself)
Award categories/ties/eligibility/count; podium and awards order; leaderboard reveal cadence (host decides live); championship tie procedure; all-zero-round interpretation (see `docs/10-whole-show.md` status §2); immunity placements; Phase 1 delegated defaults listed there; final sounds.

### Phase 2 pitfalls
- Overlays render above the still-mounted game scene (`TvSocialLayer`); anything that hides game state must go through the overlay queue so it only appears when `live()` is false.
- Never send cumulative totals in TV/phone views except inside a leaderboard/podium payload the host explicitly triggers; add a frame-inspection e2e check for any new view data.
- New phases need: `ShowPhase` type, `hostAction` case(s), TV scene in `TvScene`, host body in `HostBody`, phone `Waiting` in `PlayerShell`, a `sceneKey` if it has sub-steps, and tests (`tests/unit/wholeShow.test.ts`, `tests/e2e/wholeShow.spec.ts`).

## 10. Important decisions and pitfalls (don't reverse)

- Local laptop server + WebSocket; **no cloud backend**. Server-authoritative; clients never decide outcomes.
- Privacy is enforced in `view()` on the server, never by hiding in the UI. Add a frame-inspection test whenever a view changes.
- Nothing auto-advances between questions/games; every transition is a host action.
- Points only via the idempotent ledger; guest/non-contestant scores never enter it (Game 07 guest).
- Presentation ≠ state: animations come from timestamps and never block host controls.
- Rehearsal is a separate state; never let rehearsal touch live data; jump-to-game is rehearsal-only.
- Content is data (`content/games/*.json`); never hard-code questions, answers or branding in components. Never mark content verified, invent sources, or silently substitute approved questions; flag issues instead.
- Never recompute date-based answers from the system clock.
- Lessons from past mistakes: Playwright `test-results/` is wiped each run (screenshots go to `test-screens/`); avoid exit animations for rapid one-off overlays (ghosting) — fade with keyframes; key per-event components by the event timestamp; keep hooks above early returns in TV scene components; hidden host drawers block tests and recovery — keep the drawer reachable; macOS has no `timeout` command.
- Commit or push only when the producer asks; remind them the repo is public before pushing.

## 11. Recommended next-session reading order

For **Phase 2**:
1. `CLAUDE.md`
2. This file — especially §9
3. `docs/10-whole-show.md` (spec + Phase 1 status) and `docs/DESIGN_SYSTEM.md`
4. `src/shared/social.ts`, `src/engine/social.ts`, `src/engine/show.ts` (phases, overlay queue, views)
5. `src/client/tv/TvApp.tsx`, `src/client/tv/ShowScenes.tsx`, `src/client/tv/Overlays.tsx`, `src/client/components/RulesScreen.tsx` + one finished rules screen (`BbIntro` in `src/client/games/blindBet/BbTv.tsx`)
6. `src/client/host/HostApp.tsx`, `src/client/host/ChaosPanel.tsx`
7. `tests/unit/helpers.ts`, `tests/e2e/fixtures.ts` (`startGame01`, `finishRound`, `jumpToGame`) before writing tests

For **a game**: `src/engine/games/types.ts`, `src/engine/show.ts`, the closest existing game, both registries + `src/config/show.ts`, then only that game's spec.

Skip `docs/ARCHITECTURE.md` / `docs/DESIGN_SYSTEM.md` unless you need the detail.
