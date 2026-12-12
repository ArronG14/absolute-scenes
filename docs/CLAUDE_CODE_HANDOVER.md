# Claude Code handover — The Big Fam Quiz of the Year 2026 (BFQOTY 26)

Authoritative technical handover for a fresh Claude Code session. It explains **how the system works, where everything lives and what is actually implemented**. Gameplay rules, scoring tables and question banks live in the individual specs (`docs/games/NN-*.md`) and content files (`content/games/*.json`) — read those only for the game you're working on.

Verified against the code on 8 Dec 2026 after **Phase 2.1 (final broadcast, branding & personalisation)** and **Phase 2.2 (quick rehearsal)** — committed and pushed to `origin/main` at `ec9c7f4` (Phase 2 baseline: local tag `phase2-baseline` → `019e846`). **Phase 3 (The Chaos Expansion — `docs/14-phase-3.md`) is committed locally (tag `phase3-baseline`; previous checkpoint `phase2.2-baseline` = `1f80ae5`), NOT pushed.** Next phase: Game 09 — Back Chat, a revised live lineup with 06B disabled by default, and the ten real 06A recordings (brief pending). **Next: the full physical run-through.** Authority: `docs/12-phase-2-1.md` (2.1, supersedes the Phase 2 opening/branding) and `docs/11-phase-2.md` (everything else in Phase 2). If this document and the code disagree, **the code wins** — then fix this document.

---

## 1. Project overview

A bespoke live gameshow app for a private, in-person event on **Saturday 12 December 2026**: three contestants (Alise, Keisha, Keira — a preset roster) + one host, ten lineup entries (Games 1–5, 6A, 6B, 7–9) in three acts, ~2–3 hours. Official title **The Big Fam Quiz of the Year 2026** (short: The Big Fam Quiz; BFQOTY 26) — all branding in `src/config/brand.ts`, logo drawn by `src/client/components/ShowLogo.tsx`.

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
- **Show lifecycle** (`src/engine/show.ts`): `lobby → trailer → contestantIntros (Phase 2.1 ceremony: Alise → Keisha → Keira → hostReady → host's own entrance → hold) → hostEntrance (= live host welcome screen) → headmaster → actTitle → gameIntro (title → demo → ready; Game 1: → houseRulesIntro → ready) → game → roundEnd (holding → celebrate → [draw] → rule) → transition (scheduled leaderboard after Games 3 and 6B) → … → awards → declassified → finale (retro → intro → third → champion → standings, each held while its narration plays — `docs/30-grand-finale.md`) → credits`. Every step is a host action except the TV reports (`tv.mediaEnded`: opening trailer → Alise's intro; `tv.introCue`: an introduction's reveal / end of its minimum applause) and the contestants' own ceremony handovers (`{type:'ceremony'}` from the active phone). All carry a start timestamp or ceremony `instance` and are refused if stale. The game's own recap stays up; the host presses ROUND COMPLETE (`show.finishGame`). `show.jumpToGame` (rehearsal / `QB_TEST_TIMINGS`) can also jump to `lineup.length` = straight to the awards. The host desk's primary action for each moment is computed server-side (`src/engine/desk.ts`).
- **Production layer** (`ShowState.production`, `src/shared/production.ts`, `src/engine/production.ts`): profiles reveal state, acts shown, game-intro stage/demo step, stat events (`ctx.track`, undone with the host action), discretionary adjustments (championship only — `totals()` = ledger + adjustments; rounds use the ledger only), leaderboard checkpoints, intermission time, awards, finale. Awards/retrospective/podium are derived, never stored scores.
- **Whole-show layer** (`docs/10-whole-show.md`, `src/engine/social.ts`, `src/shared/social.ts`, state in `ShowState.social`): House Rules, rule breaks, Headmaster, Diplomatic Immunity, round results, a server-side TV overlay queue, pause/intermission, soundboard + volumes. Never touches scores or game state. Host actions are `{type:'social', action}`; phones use the same envelope for House Rule proposals. Each game declares `live(state, now)` (question/clock/music in progress): takeovers appear only when not live and pause is refused while live. Immunity is derived from the ledger + designations (`content/show/whole-show.json`) → exactly-once and undo-safe.
- **Quick rehearsal (Phase 2.2, `docs/13-phase-2-2.md`):** in rehearsal, seats default to simulated contestants (`src/engine/sims.ts`): seeded by the server's 250 ms loop in the rehearsal lobby, answering through ordinary `playerAction`s. Host rehearsal bar: seat toggles (lobby), Skip opening, Jump to round, Reset to lobby (keep seats).
- **Rehearsal mode:** a second, fully separate `ShowState` (own session code, contestants, tokens, scores, file). Entered from the live lobby only (`show.enterRehearsal`, handled in `server/index.ts`), refused once the live show has left the lobby.

**Opening ceremony (Phase 2.1):** `src/engine/ceremony.ts` holds `production.ceremony` (`instance`, `index` 0–2 contestants / 3 host, `step` playing → live | hostReady | hold, `revealedAt`, `liveAt`, `done`). The TV (`src/client/tv/Ceremony.tsx`) plays each narration and times everything from its actual playback position (`voiceClock` in `showAudio.ts`; wall-clock fallback; short native version when a file is missing), reporting `reveal` and `applauseDone`. Cue sheets: `content/show/whole-show.json → media.introCues`; card details (representing, theme, icks): `→ profiles`. Phones: `src/client/play/CeremonyPhone.tsx`. Music: `ceremonyBed` in `chooseBed`, fed by `src/client/tv/ceremonyStage.ts`. Cards: `src/client/tv/IntroCards.tsx`.

**Registration:** the guest view lists the roster; `join` claims an identity (contestant id = roster id); the profile (name/colour/quote/portrait path) is a `profile` channel action, lobby only. Portraits are uploaded to `POST /api/portrait` (device token header, JPEG only, ≤4 MB) and served from `/portraits/<mode>/<id>-<random>.jpg`. Until a contestant's intro (or `introsDone`), every view — host included — shows the actual name, no colour, no portrait.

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
| `content/show/whole-show.json` | Whole-show config: host name (+ `hostFullName`), first House Rule (exact wording), max rules, owner `media` slots (six files + `hostEntranceInTrailer`, `hostPortrait`), intermission (`musicSrc` currently unused — the generated loop plays), Diplomatic Immunity designations (six provisional live placements; rehearsal = TEST; validated at start-up), text limits. |
| `src/shared/social.ts` | Whole-show types (`SocialState`, rules, privileges, incidents, overlays, round results), `HOST_ID`, soundboard cue list. |
| `src/engine/social.ts` | Whole-show logic: rules/privileges, rule breaks, Headmaster, immunity (derived), overlay queue (`advanceOverlays`), round winners (`computeRound`). |
| `src/client/tv/Overlays.tsx` | TV takeovers / signature moments (rule break, detention, proclamation, repeal, immunity, VAR, Shot Time, news, message, rules board, leaderboard race, intermission, pause, technical, points) + soundboard. |
| `src/client/tv/Ceremony.tsx`, `IntroCards.tsx`, `ceremonyStage.ts` | Phase 2.1 ceremony scene (blackout, narration clock, spotlights, reveal, applause, handover reminder) and the four bespoke introduction cards. |
| `src/engine/ceremony.ts`, `src/client/play/CeremonyPhone.tsx` | Ceremony state machine (server) and the contestant phone's stage-management screen. |
| `src/client/components/ShowLogo.tsx` | The show logo (hero + `CompactLogo`). |
| `src/client/tv/Opening.tsx`, `GameIntro.tsx`, `RoundEnd.tsx`, `Awards.tsx`, `Finale.tsx`, `finale/*` | Lobby/registration, trailer, live host welcome, Headmaster, act titles, transitions; title sequence/demo/ready + House Rules; round hold/reveal/wheel; awards; the Grand Finale (`finale/`: End of Games, Night in Numbers, narrated intro/third/champion, standings — `docs/30-grand-finale.md`) + credits. |
| `src/client/tv/AudioDirector.tsx`, `src/client/audio/showAudio.ts` | Which music bed plays now; the TV audio manager (master/music/SFX/voice buses, crossfades, ducking, stop all). Library: `public/audio/show/` (generated by `scripts/make-show-audio.ts`). |
| `src/client/tv/kit.tsx`, `src/client/components/{Glossy3D,Particles,Portrait}.tsx` | Broadcast design kit, three.js glossy objects, canvas particles, contestant portraits. |
| `src/client/games/demos/` | Native animated demos for every game (mock phones, taps, buzzers, scoring). |
| `src/client/host/Desk.tsx` | Production desk strip (now showing / cue / next / primary), progress, timers, connectivity, lobby, round, awards, standings, media slots. |
| `src/client/play/Register.tsx` | Pick identity, profile form with photo resize/upload, registered hold. |
| `src/engine/production.ts`, `src/engine/desk.ts`, `src/shared/production.ts` | Stats, leaderboard history, awards, retrospective, podium; host cues/primary action; Phase 2 types. |
| `server/portraits.ts` | Portrait upload + serving. |
| `content/show/production.json` | Host cue lines and per-game talking points (host only). |
| `media/show/` | The six owner media files (git-ignored; see its README). |
| `src/client/host/ChaosPanel.tsx` | Chaos Panel: 3-tap RULE BREAK!, Headmaster, recent incidents (undo / use immunity), House Rule approvals/repeal, takeovers, pause, soundboard, volumes, private stats. Desk layout in `HostApp.tsx` (iPad ≥ 900 px side column; phone header 🚨/⚡ + portalled sheets). |
| `src/client/play/SocialPhone.tsx` | Phone RULES (n) button + sheet, 🛡 immunity count, House Rule proposal card, round-end screen. |
| `server/media.ts` | Serves `/media/…` from `media/` (traversal-safe), file readiness check, TV decode reports → host-only `HostView.media`. |
| `media/` | Music for 06A/06B. `placeholder/` = generated test tones (committed); real recordings git-ignored. Replacement workflow in `media/README.md`. |
| `scripts/make-placeholder-audio.ts`, `scripts/media-check.ts`, `scripts/extract-audio.ts` | `npm run media:placeholders`, `media:check` (files/durations/timings), `media:extract -- in.mov media/x.m4a`. |
| `server/privateBank.ts` | Validate/store/load the private Game 07 guest bank in `data/private/`. |
| `scripts/dev.mjs` | Runs server (watch) + Vite dev server together. |
| `scripts/netcheck.ts` | Pre-show LAN/firewall check with terminal QR for `/check`. |
| `scripts/import-arsenal.ts` | CLI import of the private Game 07 guest bank. |
| `src/config/brand.ts` | Official show name, short name, abbreviation, logo lock-up pieces, edition, tagline, awards/news names, sign-off — the only place branding strings live. |
| `src/config/show.ts` | Running order (`lineup` with display `code`), roster, acts, scheduled leaderboards, name/quote limits. `src/config/demos.ts`: demo step counts. |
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
| `src/client/tv/TvApp.tsx` | TV shell: PIN gate, 16:9 stage, scene wipe (plain during the finale), phase → scene switch (scenes live in `Opening`/`GameIntro`/`RoundEnd`/`Awards`/`Finale`), whole-show overlay layer on top, audio director, rehearsal badge, sound unlock. |
| `src/client/host/HostApp.tsx` | Host shell: header (phone 🚨/⚡), desk layout (game column + Chaos Panel column), phase body (desk strip + panels; game phase = compact strip + the game's host module), undo bar, recovery drawer (scores, devices, seat release, show media, private bank, rehearsal incl. Awards & finale jump, new session). |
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

Lineup positions are **0-based in code** (`gameIndex`), titles as in `src/config/show.ts`. "Tests pass" = last full run on 8 Dec 2026 (Phase 2.1: 227 unit, 41/41 e2e) — counts in the `docs/IMPLEMENTATION_STATUS.md` verification log. Only Game 01 has been played on real devices (by the producer); everything else is automated-browser-verified only.

| # (index) | Game | Status | Engine / client | Tests |
|---|---|---|---|---|
| 01 (0) | The Big Fat Quiz of 2026 | **Complete**, manually played (pre-Phase 2, placeholder bank). **Final locked bank integrated 8 Dec** (host-only notes carry variants/explanations/sources); +10 per correct; immunity typed Q3 (Q08) and MC Q4 (Q14) revalidated. | `src/engine/games/bigFatQuiz/`, `src/client/games/bigFatQuiz/` | `tests/unit/bigFatQuiz.test.ts`, `tests/e2e/game01.spec.ts` ✓ |
| 02 (1) | Bullshit or Britain | **Complete** (automated). Approved bank; sources unverified; +5 per correct (approved amendment). | `…/bullshitOrBritain/` | `tests/unit/bullshitOrBritain.test.ts`, `tests/e2e/game02.spec.ts` ✓ |
| 03 (2) | Out of Order | **Complete** (automated). Dates provisional; Set 5 answer key flagged BLOCKED in content. | `…/outOfOrder/` | `tests/unit/outOfOrder.test.ts`, `tests/e2e/game03.spec.ts` ✓ |
| 04 (3) | A Shot in the Dark | **Complete** (automated). Producer-approved canonical answers; some sources still to check. **11 Dec: 10/5/0 + 30/15/10/5; magnitude-free answer scramble.** | `…/shotInTheDark/` | `tests/unit/shotInTheDark.test.ts`, `tests/e2e/game04.spec.ts` ✓ |
| 05 (4) | The Connection | **Complete** (automated). Content unverified; scoring 10/7/5/3/2 (approved amendment). **11 Dec: Incorrect reopens eligible buzzers automatically.** | `…/theConnection/` (incl. `src/client/games/theConnection/Ice.tsx` frost effect) | `tests/unit/theConnection.test.ts`, `tests/e2e/game05.spec.ts` ✓ |
| 6A (5) | Name That Tune | **Complete** (automated). Locked ten-track bank/clues/credits; clips, capture-at-buzz, clues, title-gated bonuses; native rules screen. **Placeholder audio.** | `…/nameThatTune/`, `src/client/media/clips.ts`, `server/media.ts` | `tests/unit/nameThatTune.test.ts`, `tests/e2e/game06.spec.ts` ✓ |
| 6B (6) | Finish That Lyric | **Complete** (automated). Nine turns, automatic cut, THE FLOOR IS OPEN, steal + final chance, reveal + continuation; native rules screen. **All songs/audio/timings/lyrics are placeholders.** | `…/finishThatLyric/` | `tests/unit/finishThatLyric.test.ts`, `tests/e2e/game06.spec.ts` ✓ |
| 6 (5) | **Outlasted** (10 Dec, final game) | **Complete** (automated: 14 unit, e2e Chromium + WebKit). Four elimination heats against the Host's answer; provisional SAFE/OUT with one-tap overrides; wipeout → Sudden Death 50/50s. Spec + status: `docs/games/11-outlasted.md`. | `…/outlasted/` | `tests/unit/outlasted.test.ts`, `tests/e2e/outlasted.spec.ts` ✓ |
| 8 (7) | **Perfect Timing** (10 Dec) | **Complete** (automated: 21 unit, e2e Chromium + WebKit). Fastest Finger + bonus House Rule, three hidden cumulative stopwatches (1/2/3 s), LET'S UP THE ODDS (private 1–30 s targets, secret random order, Host's Special last). **11 Dec: BEAT THE HOST — the Host plays every challenge on his desk; +5 per contestant beating his valid result.** Spec + status: `docs/games/10-perfect-timing.md`. | `…/perfectTiming/`, `src/shared/perfectTiming.ts` | `tests/unit/perfectTiming.test.ts`, `tests/e2e/perfectTiming.spec.ts` ✓ |
| 07 (7) | The Specialist Round | **Complete** (automated). 90 approved questions; guest bank via private import (real bank not yet imported → dummy). Scoring amended: 5/correct + stacking milestones 10–30 + perfect +10 (no wrong, no passes); TV milestone banner. | `…/specialistRound/`, `server/privateBank.ts`, `scripts/import-arsenal.ts` | `tests/unit/specialistRound.test.ts`, `tests/e2e/game07.spec.ts` ✓ |
| 08 (8) | The Blind Bet | **Complete** (automated). **11 Dec: double stakes; Backing Your Boy / Calling Bullshit predictions revealed before the clock; no House Rule after it. Thirteen categories (Female singers last).** All categories; **native rules screen**; private bids; sudden death; host recovery lock. Reference banks not compiled (optional aid). | `…/blindBet/`, `src/client/components/RulesScreen.tsx` | `tests/unit/blindBet.test.ts`, `tests/e2e/game08.spec.ts` ✓ |
| 09 (9) | Game 9 (to be announced) | **Unstarted** — a new personalised finale (multiple-choice questions about the contestants, difficulty levels, wagering) is being designed; its own approved prompt will come. Don't implement it or revive the old Final Gamble. | — | — |

Whole show: `tests/unit/wholeShow.test.ts`, `tests/e2e/wholeShow.spec.ts` (iPad desk, opening order, RULE BREAK!, takeovers, round winners + tie wheel, House Rule law-making, rehearsal immunity). Cross-cutting tests: `tests/unit/show.test.ts` (joining, persistence, rehearsal jump/skip), `tests/e2e/show.spec.ts` (one session G1→G8 incl. 6A and 6B), `tests/e2e/rehearsal.spec.ts`, `tests/e2e/restart.spec.ts` (crash recovery in G04/G05/G07), `tests/e2e/reliability.spec.ts` (auth, privacy, reconnect, seat release, LAN, layout), `tests/e2e/mobile.spec.ts` (320 px phones incl. WebKit), `tests/e2e/ratelimit.spec.ts`.

Phase 2: `tests/unit/production.test.ts`, `tests/e2e/phase2.spec.ts` (whole production walkthrough with photo uploads; screenshots `test-screens/p2-*`). Phase 2.1: `tests/e2e/phase21.spec.ts` (own server + test media; screenshots `test-screens/p21-*`, incl. the four cards) and the Phase 2.1 block in `production.test.ts`.

Every implemented game opens title → native demo → ready card (no placeholder boxes remain). Per-requirement status and content flags are in each spec's "Implementation status" section.

## 5. Shared UI and design system

- **Identity:** cream paper, near-black ink, thick outlines, hard offset shadows, halftone/paper textures, flat colour; Bricolage Grotesque Variable (condensed display, `.display`) + DM Serif Display Italic (`.serif`). No neon, glass, gradients-as-glow, HUD or dashboard looks. Tokens in `src/client/design/tokens.css`; per-game palettes in `src/client/design/themes.ts`; identities table in `docs/DESIGN_SYSTEM.md`.
- **TV conventions:** everything designed at 1920×1080 inside `<Stage>` (scaled/letterboxed). Each state is a full composition; no persistent chrome. Scene changes wipe (`SceneWipe` in `src/client/tv/TvApp.tsx`, keyed by the view's `cursor`/`number`/`complete`). One-off animations are driven by server timestamps and only play if recent (`isRecent`, `src/client/design/sequence.ts`), so reconnects never replay them. Text outlines use `inkOutline()` (`src/client/design/outline.ts`) — `-webkit-text-stroke` shows contour artefacts on this font.
- **Host conventions:** a practical control desk, not TV styling. iPad: game column (sticky `ActionBar` with only currently-valid controls, undo bar above it, "Scores, devices & recovery" drawer) + Chaos Panel column. Phone: same game column; Chaos Panel as a portalled sheet from the header. Buttons guard double-taps via `useAction`; game actions carry a step/question id so stale taps are rejected server-side.
- **Phone conventions:** background = contestant colour; big touch targets; explicit waiting/locked/result states; nothing private; `.buzzer` styles in `src/client/play/play.css` are shared.
- **Game openings (Phase 2):** `gameIntro` runs title → demo → ready (`src/client/tv/GameIntro.tsx`). Demos are native, host-stepped animations in `src/client/games/demos/demos.tsx` (step counts in `src/config/demos.ts` — keep them in sync). The ready card is built from the demo steps, except games with `rulesScreen: true` (6A, 6B, 8), whose `Intro` (`src/client/components/RulesScreen.tsx`) is the ready card. Intro components receive the display code (`number: string`, e.g. "6A"; pad with `padCode`). Never AI-generated video for rules.
- **Animation:** `motion/react`; shared springs in `src/client/design/motion.ts`; reduced motion respected globally.
- **Sound:** the show library is 58 generated cues in `public/audio/show/` (`npm run audio:build`; list in its README), played by the TV audio manager `src/client/audio/showAudio.ts` (master → music/SFX/voice buses, one bed at a time with crossfades, ducking, stop all). Music beds are chosen declaratively by `chooseBed` in `src/client/tv/AudioDirector.tsx`; one-off show stings use `useShowCue`. Game cues go through `src/client/design/sound.ts`: `SHOW_CUES` maps a cue to a library file, anything unmapped or not yet decoded falls back to Web Audio synthesis. `useCue` only fires on key *changes after mount*; for a cue on the event that mounts a scene use `useEventCue` (`src/client/design/sequence.ts`). Music clips for 6A/6B (`src/client/media/clips.ts`) route through the same master. Host desk controls master/music/SFX/mute/Stop all. Browsers need one click on the TV ("Enable sound & fullscreen") to unlock and decode audio. **Nothing has been listened to on the TV speakers.**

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

## 7. How to run and test (verified 8 Dec 2026)

```bash
npm install
npx playwright install chromium webkit   # first time, for e2e
npm start              # build + server on :3000 (what the show uses)
npm run show           # server only (no rebuild)
npm run dev            # server (watch) + Vite on :5173, LAN-exposed
npm run build          # vite build → dist/
npm run typecheck      # tsc over client, server, tests
npm test               # Vitest unit (227)
npm run test:e2e       # Playwright (≈23 min, 41 runs; builds and starts its own server on :3200)
npm run test:all       # typecheck + unit + e2e
npm run netcheck       # LAN/firewall check + terminal QR for /check
npm run import:arsenal -- path/to/bank.json   # Game 07 private guest bank
npm run media:check    # 06A/06B audio files, durations, timings
npm run media:extract -- in.mov media/ntt-01.m4a   # audio from a screen recording
npm run audio:build    # regenerate the show audio library (public/audio/show)
```
There is **no lint script**.

- **Views:** TV `http://localhost:3000/tv`; host `http://<laptop-LAN-IP>:3000/host`; contestants scan the TV QR (`/play?s=<code>`); diagnostics `/check`. The server prints the PIN and LAN URLs on start (PIN is stored in `data/auth.json` — never copy it into docs).
- **Phones:** same Wi-Fi as the laptop (no guest-network client isolation); allow incoming connections for `node` if macOS asks; open `/check` on each phone first.
- **Env vars:** `PORT`, `HOST_PIN` (changing it signs every device out), `PUBLIC_HOST` (override LAN IP in the QR), `QB_DATA_DIR`, `QB_SHOW_MEDIA_DIR` (where `/media/show/…` owner files are read from; tests use an empty folder), `QB_TEST_TIMINGS=1` (short timers + allows live `jumpToGame` — tests only), `QB_NO_CAFFEINATE=1`, `QB_DEV_PORT` (set by `scripts/dev.mjs`).
- **Practising:** from the live lobby, host drawer → Enter rehearsal mode → jump to any implemented game, or "Awards & finale" (`host-jump-end`). Closing ceremony with a chosen final order: rehearsal bar → 🏆 Finale scenario… (`show.rehearseFinale`).

## 8. Known issues and technical debt

Confirmed:
- **Pause is safe-boundary only.** No game supports freezing a running clock; `social.pause` / intermission are refused while `live()` is true and every game action is refused while paused. Don't fake a pause of a running timer.
- **Two Chaos Panels in the DOM on phones** (the hidden iPad column and the sheet): e2e selectors must scope to `host-chaos-sheet` (phone) or `host-side` (iPad).
- **Host layout (Phase 2.2 round 2):** no permanent Chaos column any more — `HostShell` in `HostApp.tsx` renders the fixed bottom `ThumbBar` (testids `host-fab-rule-break`, `host-fab-headmaster`, `host-fab-chaos`, and the desk primary with its own testid + class `desk-primary`) and the Chaos Panel as a drawer (`host-side` on ≥900 px, `host-chaos-sheet` below). Desk primary is NOT in `DeskStrip` any more. E2E iPad tests open the drawer once (`host-fab-chaos`).
- **Game freeze (round 2):** `stepOverlays` in `show.ts` lets `PRIORITY_OVERLAYS` (ruleBreak, headmaster) interrupt a live game, sets `social.freeze`, blocks ticks/game actions, then `shiftTimes` moves every epoch timestamp in `s.game` (and the undo snapshot) forward. Keep new game timestamps as absolute epoch ms so they shift correctly.
- **E2E fixtures:** test phones auto-dismiss the first-immunity explainer (`addLocatorHandler` in `openShow`). `openShow` registers the roster (`register`), `startGame01` runs the full opening (trailer skipped → `runCeremony(show, { fast: true })`: End applause + each phone's handover → host-ready → Start my introduction → Continue show → Headmaster → Act I → Game 1 title/demo/ready), `finishRound(host)` = ROUND COMPLETE → reveal → continue, `primary(host)` presses the desk's primary button, `hostAct` sends a raw host action and waits for ack/nack. Tests that use rehearsal must leave it as a fresh session (New show session inside rehearsal) or later rehearsal tests break.
- **Never write files with `open(p,'w').write(open(p).read())`** in helper scripts — it truncates before reading (this wiped two files during development; both were restored).
- **Rehearsal is unavailable once the live show has left the lobby.** To rehearse after starting, the host must use "New show session" (wipes the live session). By design, but it has caught the producer out.
- **Lineup positions are positional.** `gameIndex`, `show.jumpToGame`, unit tests (`harness().startAt(i)`, `GAME_INDEX` constants) and e2e `jumpToGame(show, i)` / `host-jump-N` all use array indexes. Final indexes (10 Dec): 0–4 = Games 1–5, **5 = Outlasted**, 6 = Name That Tune, **7 = Perfect Timing** (opens Act III), 8 = Specialist, 9 = Blind Bet (last enabled game), 10 = Back Chat (off), 11 = Finish That Lyric (off, kept last), 12 = end of lineup (jump here for the awards). Enabled display codes 1–10 (Back Chat keeps '11', 06B keeps '6B'). Acts 3–4–3; leaderboards after Out of Order and Name That Tune (`docs/21-final-amendment.md`). **Use `lineupIndex(id)` everywhere** (code and tests). What people see is the entry's `code`. Inserting or removing an entry shifts everything after it: update `src/config/show.ts` and every hard-coded index in tests, and note that a persisted live state mid-show would point at a different game (the 06A/06B change was made before the live show started).
- **No linter**; formatting is by convention only.
- **Owner media:** trailer + four narrations in place (git-ignored); the **finale trailer** is still missing (fallback plays). The opening trailer was supplied as HEVC `.MOV` — the original is kept and an H.264 `.mp4` copy plays (`media/show/README.md`). **Keira's cue sheet** was adjusted to her actual recording (reveal 54 s, name end 55.6 s vs 56/58 on the sheet) — producer to confirm.
- **E2E and owner media:** the shared e2e server and `spawnServer` set `QB_SHOW_MEDIA_DIR` to an empty test folder (so real 45–86 s files never slow tests) and `QB_TEST_TIMINGS` shortens every intro cue sheet to ~3 s (+1.5 s applause).
- **Generated audio not listened to** by a human; levels/loop seams unknown on the TV speakers.
- **`intermission.musicSrc`** in `whole-show.json` is not wired (the generated loop always plays).
- **One e2e click is dispatched** (`wholeShow.spec.ts`, Approve & announce) because an emulated phone resized to iPad width misplaces pointer hits; the true iPad-size test in `phase2.spec.ts` clicks normally.
- **Phones can't hold a screen wake lock** over plain HTTP; they reconnect after sleeping.
- **Undo is one step** and is invalidated by any other commit (including silent typing drafts).
- **Device tokens never expire** (only a `HOST_PIN` change revokes them).
- **Physical-device testing**: only Game 1 played on real devices (before Phase 2); Games 2–8, all of Phase 2 (photo upload on iPhone, iPad Mini desk, TV trailers, audio), rehearsal mode and the Game 07 phone hand-over are untested on hardware; WebKit automation ≠ real iPhone.
- **Repository visibility:** the GitHub repo (`ArronG14/absolute-scenes`) is **public** (the producer asked for `3efc60b` and Phase 2 to be pushed knowingly). Before any push check `gh repo view --json visibility` and remind the producer if it's still public; commit/push only when asked. Specs and content in the repo contain answer keys and personal details. The real Game 07 guest bank must only ever live in `data/private/`.
- **Content verification** outstanding across games (lists in each spec / `docs/IMPLEMENTATION_STATUS.md`).

Suspected / fragile:
- `HostView.game` / `TvView.game` are `unknown` and cast in each client module — type drift between engine views and UI isn't compiler-checked across that boundary.
- Game 07's `number` scene key is a computed formula (`src/engine/games/specialistRound/engine.ts`) — fragile if turn lifecycle changes.
- Game 07 (12 Dec): wheel (`spin`), predictions (`predict`/`adminPredict`/`revealPredictions`), the surprise Host Challenge (`revealSurprise` → `startHostChallenge` → questionmaster player actions `qm*` → `revealHostResults` → `showLeaderboard`; `skipHostChallenge` is the recovery). TV screens in `src/client/games/specialistRound/SpecFinal.tsx`. The Host (id `guest`) is hidden from TV/phone views until `surpriseAt`; his questions go only to the questionmaster's view. See `docs/29-final-gameplay.md`.
- `data/` currently holds the producer's live test session and rehearsal state; tests use their own data dirs (`data/e2e*`).

## 9. Current work and next priorities

**11 Dec 2026:** the Final Production Amendments are in (`docs/28-final-production-amendments.md`) — including the Host's automatic profile (`HostProfileCard` on the lobby desk; `ShowState.hostPortrait`; `HOST_COLOUR`) and the 12-colour palette. Feature-locked: content, media and rehearsal only.

**Done:** Games 1–5, 6A, 6B, 7, 8; Phase 1 whole-show layer (`docs/10-whole-show.md`); **Phase 2 broadcast production** (`docs/11-phase-2.md` — read its status section): registration/profiles, opening ceremony, acts, title/demo/ready per game, the nine signature moments, discretionary points, leaderboard races, awards, grand finale, credits, generated audio library + TV audio manager, iPad production desk, phone moments/forfeits.

**Done (code, pushed 8 Dec):** Phase 2.1 (`docs/12-phase-2-1.md`), Phase 2.2 quick rehearsal and the producer's rehearsal-round changes (`docs/13-phase-2-2.md`, last section): surprise intros, thumb-reach host layout (bottom thumb bar + Chaos drawer), House Rule proposals on the desk, Continue for held TV moments, rule break/Headmaster interrupt-and-freeze of running games (not 6A/6B music), forfeits as shots (phone count + host Shots owed), first-immunity explainer, 12 immunity designations.

**Done (committed locally, tag `phase3-baseline`, not pushed):** Phase 3, The Chaos Expansion (`docs/14-phase-3.md`): contestant reports + host Guilty/Not guilty, the Headmaster's Bounty, the Wheel of Chaos before every playable round, seven powers, corner banners, first-discovery tutorials, 2-rule cap, revised awards.

**Done (Phase 3.1, `docs/15-phase-3-1.md`):** Game 09 Back Chat (`src/engine/games/backChat/`, `src/client/games/backChat/`, `server/backchat.ts`, `src/shared/wav.ts`), HTTPS + local CA for microphones (`server/tls.ts`, port 3443, `/ca`), lineup switches (`src/engine/lineup.ts`, `whole-show.json → disabledGames`, 06B off), real 06A media (`scripts/import-06a.ts`, full clip).

**Done (local): Phase 3.3** (`docs/17-phase-3-3.md`): `src/engine/missions.ts`, `src/engine/memory.ts`, `src/shared/missions.ts`, `src/shared/memoryBank.ts`, `src/client/play/SecretPhone.tsx`, `src/client/host/SecretDesk.tsx`, `src/client/tv/Secret.tsx`. Feature freeze.

**In progress:** the producer's physical rehearsals (laptop TV, iPad Mini host, his iPhone + two simulated seats). Expect more small UX fixes from him; commit/push only when he asks.

**Not done:** (finale trailer retired 12 Dec); host portrait/logo artwork (optional); confirm Keira's adjusted cue times by ear; listen to all audio on the TV speakers; 6A/6B real recordings, 6B lyrics/timings; content audits (Games 2–5, 7); private Arsenal bank import; Game 08 reference banks.

**Not now:** Game 9 (separate spec). (Specialist Subjects predictions shipped 12 Dec as Back Your Boy / Calling Bullshit — `docs/29-final-gameplay.md`.)

### Pitfalls (Phase 2)
- Moments render above the still-mounted scene (`TvSocialLayer`); anything that hides game state goes through the overlay queue (`live()` false only). Long moments hold (`autoMs: null`) until the host continues.
- Never send cumulative totals to TV/phones except inside the leaderboard overlay payload (only once shown) or the finale podium (masked until each reveal). Add a frame-inspection check for new view data.
- Profiles: never include display name/photo/quote of an unrevealed contestant in any view (host standings are empty until `introsDone`).
- Audio: beds are chosen declaratively in `src/client/tv/AudioDirector.tsx` (`chooseBed`) — add a case there, don't start music from scenes. One-off stings use `useShowCue` (recent timestamps only).
- Demos: step counts live in `src/config/demos.ts` and must match `GAME_DEMOS` in `src/client/games/demos/demos.tsx`.
- Room lighting: `server/lighting/` (Govee LAN, docs/31-room-lighting.md) — watches committed states; host chip + panel in `src/client/host/Lighting.tsx`.
- Finale timing: `src/shared/finale.ts` (Night in Numbers pacing, lead-in, fallbacks); per-recording cue sheets in `whole-show.json → media.finaleNarration.cues`.

### Pitfalls (Phase 2.1)
- The ceremony is ONE TV scene (`sceneKey` 'ceremony', no colour wipe): it draws its own blackouts. Nothing may appear before a person's spotlight cue; the profile only at the reveal cue.
- Never time ceremony cues with `setTimeout`/wall clock when the narration is playing: use `voiceClock()` (actual playback position). The wall clock is only the fallback.
- Any new ceremony action must carry and check `ceremony.instance`; never let a retry, a second host device or an old TV report restart a narration or skip a person.
- Phones/host get the active person's display name only after `revealedAt`/live (`playerCeremony`); the TV gets the card at intro start (needed for the instant reveal). Add a frame check if you change either.
- `whole.profiles` and Game 01's answers are personal/answer-key data in tracked files: check repo visibility before any push.

### Pitfalls (Phase 3.3 — `docs/17-phase-3-3.md`)
- Never import `content/show/missions.json` or `src/engine/memoryQuestions.ts` from client code (public bundle = leaked missions / answers).
- New social moments that hold the game go in `HOLDS_GAME` (show.ts) and the desk's `secretOn` / `held` logic (desk.ts).
- The Start Show gate is `readiness()` (profile + tour + briefing + I'M READY, or the Host's Mark ready). Tests that join phones must complete onboarding (`completeOnboarding`).
- Awards → **DECLASSIFIED** (`show.declassified`, `show.declassifiedStep`) → `show.startFinale`; skipping DECLASSIFIED still settles the secret points.

### Pitfalls (Director's Cut — `docs/16-directors-cut.md`)
- The opening's House Rules + first wheel live BEFORE Act I now (`desk.ts` hostEntrance/headmaster/houseRulesIntro/wheel). Game 1's wheel is only offered in the opening; later rounds: act title → wheel → game.
- Never announce acquisitions. Use `powerAnnouncement()` for activations. Question immunity notices go to `soc.privateMoments` (phone only).
- `ShotsOwed` (host) is the only place a shot is completed; phones offer powers and Buy Your Freedom only.
- E2E: `startGame01` skips the wheel with `host-wheel-skip` at the House Rules step; the full wheel/demos are in `phase3.spec`.

### Pitfalls (Phase 3.1)
- Never commit the Back Chat family names (public repo); they load from `data/private/back-chat-family.json`.
- Phones must be on `https://<ip>:3443` to record (secure context). The TV can stay on http://localhost. Since 10 Dec Back Chat is OFF: the server only advertises `httpsPort` (→ https QR) while a game in `SECURE_CONTEXT_GAMES` (`src/engine/lineup.ts`) is enabled, so the default show joins over plain http with no certificate.
- Back Chat clip ids in game state are only usable through `/api/backchat/audio` + `canHear`; add any new clip kind there and in its unit test.
- Lineup indexes never shift: a disabled game keeps its slot (Perfect Timing took 06B's slot; 06B moved to the end). Update `lineup31.test.ts` if the lineup changes.

### Pitfalls (Perfect Timing)
- Measurements come ONLY from the phones (performance.now(), pointerdown); never derive a time from message arrival. The server refuses a smaller stopwatch total and treats a tap >1 s before GO as a false start.
- Stopwatch statuses are host-only; TV/phones get `locked` flags; targets and `order` never appear in a view until played. Status messages are `privateToActor`.
- Bonus House Rule = `ctx.grantRule` → `grantBonusPrivilege` (`RulePrivilege.bonus`), writable mid-game only while `ruleWindow()`; round-end desk ignores bonus privileges.
- `needsClearTv`: reveals / arming / Next are refused while an overlay is shown; Perfect Timing is in `NO_INTERRUPT_GAMES`.
- The TV re-renders at 10 fps except the stopwatch reveal (rAF) — re-rendering the whole TV every frame made it lag behind the phones.

### Pitfalls (Phase 3)
- Cinematic intros (`docs/24-alise-intro.md`, `docs/25-keisha-intro.md`, `docs/26-keira-intro.md`, `docs/27-host-intro.md` — the last two hold the recovered transcripts): `src/client/tv/intros/<Name>Intro.tsx` (+ `motion.ts`), registered in `CINEMATICS` in `tv/Ceremony.tsx`, only with the real recording; timings in each file's `AT`. `cinematicIntros.spec` needs the git-ignored media (skips otherwise).
- Host experience (`docs/23-host-experience.md`): major announcements hold (`OVERLAY_MS` minor-only, `MAJOR_ANNOUNCEMENTS` in `show.ts`); the host Forfeits section is `src/client/host/Forfeits.tsx` + `forfeitBook.ts` (a view, no ledger); the Host Action Dock and `Fold`/`usePref` live in `HostApp.tsx` / `shared.tsx`; e2e helpers `clearTv` / `clearAllTv`.
- Wheel of Chaos odds: `WHEEL_ODDS` in `src/shared/chaos.ts` (six enabled powers, Executive Order 5 %, Above the Law disabled but kept) — `docs/22-production-acceptance.md`.
- All Phase 3 state is `social.chaos` (`src/engine/chaos.ts`). Every confirmed rule break must go through `confirmOffence` (Above the Law, Partners) and every void/undo through `voidOffenceConsequences` — never push incidents directly.
- Points from reports/bounties are `production.adjustments` only (championship); never ledger.
- Inventories are private: `playerChaos` is the only place token data reaches a phone; TV gets `bounty`, `effects`, `wheel` (no results). Tutorials are anonymous. Add a frame check if you change any of these.
- `accusation` is a priority overlay (freezes a running game) but never gets the desk's Continue — the verdict card decides it.
- New phases between rounds must keep the wheel step: `desk.ts` offers it in `transition` (and after LEFT HAND ONLY for Game 1); e2e `introduceNext` skips it with `host-wheel-skip`.
- `test.givePower` exists for automated tests only (refused unless `QB_TEST_TIMINGS`).

### Open producer decisions (don't decide them yourself)
All-zero-round interpretation; real pause of running clocks; Keira's adjusted cue times; anything about Game 9. (Decided: Phase 3 forfeits stay a shot; Above the Law = 2 shots — `docs/14-phase-3.md` Decisions.)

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

For **chaos work** (reports, bounty, wheel, powers): `docs/14-phase-3.md`, then `src/shared/chaos.ts`, `src/engine/chaos.ts`, `tests/unit/chaos.test.ts`, `tests/e2e/phase3.spec.ts`.

For **show-layer work** (read `docs/12-phase-2-1.md` first for anything in the opening ceremony or branding):
1. `CLAUDE.md`
2. This file — especially §2 (lifecycle, production layer), §9 and the Phase 2 pitfalls
3. `docs/11-phase-2.md` (locked spec + status, incl. producer clarifications) and, if relevant, `docs/10-whole-show.md`
4. `src/shared/production.ts`, `src/engine/production.ts`, `src/engine/desk.ts`, `src/engine/show.ts` (phases, views), `src/engine/social.ts` (moments)
5. TV: `src/client/tv/TvApp.tsx` then the scene file you need (`Opening`, `GameIntro`, `RoundEnd`, `Overlays`, `Awards`, `Finale`), `AudioDirector.tsx`, `kit.tsx`
6. Host: `src/client/host/HostApp.tsx`, `Desk.tsx`, `ChaosPanel.tsx`; phone: `src/client/play/PlayApp.tsx`, `Register.tsx`, `SocialPhone.tsx`
7. `tests/unit/helpers.ts`, `tests/unit/production.test.ts`, `tests/e2e/fixtures.ts`, `tests/e2e/phase2.spec.ts` before writing tests

For **a game**: `src/engine/games/types.ts`, `src/engine/show.ts`, the closest existing game, both registries + `src/config/show.ts`, then only that game's spec.

Skip `docs/ARCHITECTURE.md` / `docs/DESIGN_SYSTEM.md` unless you need the detail.
