# Final Production Amendment — Disable Back Chat, Rebalance Acts & HTTPS Audit (10 Dec 2026)

Authority for the final ten-game show. Supersedes the running order, act boundaries, leaderboard placement and
wheel/House Rule counts in `docs/games/11-outlasted.md` and `docs/games/10-perfect-timing.md`. Supplied text first
(verbatim), then the implementation status.

---

Final Production Amendment — Disable Back Chat, Rebalance Acts & HTTPS Audit
Following further consideration of the show's pacing, contestant engagement and physical setup requirements, I have made two final editorial decisions:

* Disable Back Chat for this production.
* Move Perfect Timing into Act III, creating a more balanced 3–4–3 act structure.

These are deliberate production decisions, not a reflection of the quality of the implementations.
1. Preserve but disable Back Chat
Follow the same approach used for Finish That Lyric.

* Preserve the entire Back Chat implementation, including its engine, content, interfaces, audio processing, animations, tests and documentation.
* Disable it in both live and rehearsal modes.
* Remove it from the enabled running order and rehearsal round selection.
* Ensure it cannot be entered through normal show progression.
* Retain its existing internal game identifier.
* Make future re-enablement straightforward through the existing configuration architecture.

Do not delete the game or refactor its implementation.
Both Back Chat and Finish That Lyric should remain fully implemented but disabled.
2. Final ten-game running order
The definitive running order for Saturday's production is now:
ACT I — QUESTIONABLE BEGINNINGS
01 — Big Fat Quiz of 2026
02 — Bullshit or Britain
03 — Out of Order

* First overall championship leaderboard.
* Optional intermission.

ACT II — THINGS GET PERSONAL
04 — A Shot in the Dark
05 — The Connection
06 — Outlasted
07 — Name That Tune

* Second overall championship leaderboard.
* Optional intermission.

ACT III — NO WAY BACK
08 — Perfect Timing
09 — Specialist Subjects
10 — Blind Bet
Closing sequence

* Awards Ceremony
* Declassified
* Night in Numbers
* Grand Finale
* Final championship standings and champion celebration
* Closing credits

This creates a deliberate 3–4–3 act structure.
The rationale is that Act I establishes the competition, Act II develops the rivalry and entertainment, and Act III focuses on high-stakes competitive opportunities.
Perfect Timing is an excellent opener for Act III because of its potentially significant scoring opportunities, followed by Specialist Subjects and ultimately Blind Bet.
Blind Bet is now the final competitive game and serves as the championship's final competitive gamble.
Following Blind Bet's normal round conclusion and House Rule opportunity, transition directly into the existing closing sequence.
3. Act transitions and leaderboard placement
This does not require changing the relative order or presentation numbers of the ten remaining games.
It requires changing the act boundary between Name That Tune and Perfect Timing.
The overall championship leaderboard must appear at exactly these points:

* After Game 03 — Out of Order.
* After Game 07 — Name That Tune.
* During the Grand Finale.

The second leaderboard must no longer appear after Perfect Timing.
Ensure the existing Act III introduction, transition, optional intermission and associated presentation now occur before Perfect Timing.
Do not introduce any additional automatic championship leaderboard reveals.
The final championship standings must remain concealed throughout Act III and the closing sequence until the intended Grand Finale reveal.
Perfect Timing's internal higher-stakes escalation remains entirely unchanged. Its internal gameplay phases are separate from the overall show's act structure.
Preserve existing host-controlled emergency or manual production tools.
4. Shared system implications
Ensure all relevant systems correctly reflect ten enabled competitive games:

* 10 pre-game Wheel of Chaos sequences.
* 30 individual contestant wheel spins.
* 11 potential House Rule opportunities, including Perfect Timing's additional Fastest Finger opportunity.
* Correct game numbering, progress indicators and act transitions.
* Correct rehearsal navigation and simulated contestant progression.
* Accurate awards, Night in Numbers and championship statistics.
* No Back Chat-specific setup, instructions or microphone permission requests during the enabled show.
* No stale references to eleven enabled games in the live presentation.
* No Back Chat-specific memory challenges or other enabled content referencing events that cannot occur.

Preserve all existing House Rules, contestant powers, Secret Missions, disciplinary cards, emergency meetings, VAR, Were You Paying Attention?, bounties, scoring systems and other shared functionality.
Neither Outlasted nor Perfect Timing requires any gameplay modifications.
Everything else should remain substantially unchanged.
5. HTTPS and local network requirements
One of the primary reasons for requiring HTTPS and installing trusted certificates on contestant devices was Back Chat's microphone recording functionality.
Now that Back Chat is disabled, investigate whether the entire enabled show can operate reliably over standard HTTP on a trusted local network, without installing certificates on contestants' iPhones or my iPad Mini.
My preference, assuming all essential functionality works, is to run the show locally, with everyone connecting to the same network and joining through the existing QR code.
Specifically, audit:

* Contestant registration and profile photographs.
* Whether profile photographs use direct camera access or standard file selection.
* QR code joining.
* Host, TV and contestant WebSocket connections.
* Audio and video playback.
* Perfect Timing's local monotonic timing functionality.
* Browser APIs requiring secure contexts.
* Screen Wake Lock functionality and graceful fallbacks.
* Clipboard, Web Crypto or other secure-context dependencies.
* Session persistence and reconnection.
* Existing browser permission requirements.
* Any unconditional HTTPS requirements during registration or show initialisation.

Distinguish between essential functionality and optional browser enhancements that can gracefully degrade over HTTP.
If HTTPS is no longer essential, ensure that the existing HTTP local-network deployment works without certificate installation.
Do not remove the existing HTTPS infrastructure. It should remain available for future use, particularly if Back Chat is re-enabled.
Do not introduce a new deployment architecture, external hosting dependency or unnecessary infrastructure.
Report clearly:

* Whether HTTPS is still required for any enabled functionality.
* Which features, if any, become unavailable over HTTP.
* Whether these limitations have graceful fallbacks.
* Whether contestants can simply connect to the same Wi-Fi, scan the QR code and participate without installing certificates.
* Any remaining device-specific considerations for physical acceptance testing.

Do not claim physical iPhone or iPad compatibility has been verified through browser emulation alone.
6. Verification and acceptance
This should be a small, controlled configuration and integration amendment, not a substantial development phase.
Complete:

* Relevant unit tests.
* Typecheck.
* Production build.
* Targeted browser verification.
* Verification that Back Chat and Finish That Lyric cannot be entered in either rehearsal or live mode.
* Verification of the final ten-game running order.
* Verification of the 3–4–3 act structure.
* Verification of Name That Tune transitioning into the second championship leaderboard and subsequently Act III.
* Verification that Perfect Timing opens Act III.
* Verification that no automatic championship leaderboard appears after Perfect Timing.
* Verification of Blind Bet transitioning into the existing closing sequence.
* Verification of the updated wheel and House Rule opportunity counts.
* Focused HTTP compatibility verification.
* Relevant documentation and test specification updates.

Do not run the entire full-show browser regression suite during this amendment. We will handle final release-level verification separately.
Continue using stable internal game identifiers and the existing lineup lookup helpers rather than introducing hard-coded positional dependencies.
Do not redesign the test infrastructure or perform unrelated refactoring.
7. Session preservation and checkpoint
Preserve my current rehearsal session wherever compatible.
If any migration is necessary, explain why rather than silently resetting progress.
Once verified:

* Commit the amendment locally.
* Rebuild the rehearsal environment.
* Restart the rehearsal server.
* Confirm my rehearsal session remains accessible.
* Do not push to GitHub without my permission.

Provide a concise completion report covering the changes, test results, final running order, leaderboard placements, local commit, rehearsal session compatibility and whether certificate installation is still necessary.
8. Scope freeze
Following this amendment, we are moving into final production acceptance for Saturday 12 December 2026.
Preserve the quality of everything we have already built.

---

## Implementation status (10 Dec 2026)

### Configuration
- [x] `content/show/whole-show.json → disabledGames: ["finish-that-lyric", "back-chat"]`. Back Chat keeps its id,
  lineup slot (index 10, code '11'), engine, client, server upload path, content, tests and docs. Re-enable = remove
  `"back-chat"` from the list (the join QR then switches back to HTTPS by itself — see below).
- [x] `src/config/show.ts`: Act II = Shot in the Dark, The Connection, Outlasted, Name That Tune; Act III = Perfect
  Timing, Specialist, Blind Bet (+ the disabled Back Chat / 06B, filtered out of act cards). `leaderboardAfter:
  ['out-of-order', 'name-that-tune']`. No lineup index or display code changed.
- [x] Act III card (with its games 08 · 09 · 10) plays before Perfect Timing; the optional intermission is the
  Host's existing pause control between games (unchanged). No leaderboard after Perfect Timing or any Act III game;
  standings stay hidden until the Grand Finale.
- [x] Blind Bet → round end + House Rule → "Start the awards" (Back Chat and 06B stepped over; no wheel).
- [x] 10 wheels (30 spins); 11 House Rule opportunities (10 round winners + Perfect Timing's Fastest Finger).
- [x] Back Chat can't be entered: refused by rehearsal jump ("switched off"), never offered in the jump list, act
  cards or desk progress, refused by `introduceGame`/`wheel` even if the show sits on its index. Its per-game hooks
  (sims, challenges, memory props, music bed, card "recording" guard) only run while Back Chat is the current game,
  so nothing Back Chat-specific appears in the enabled show. No mission or memory question refers to Back Chat.

### HTTP / HTTPS audit
Essential functionality, all fine over plain `http://<laptop-ip>:3000` (non-secure context):
- Registration + photo: a standard `<input type="file" accept="image/*">` (no `capture`, no `getUserMedia`):
  iOS offers Photo Library / Take Photo / Choose File itself. Resized on a canvas, uploaded by `fetch` POST.
- QR joining: plain http now (see below). WebSockets: `ws://` on http (`wss://` only on https pages).
- Session persistence: tokens in `localStorage` (available on http); stale bundles reload via `/api/build`.
- Audio/video: `<audio>/<video>` and Web Audio (`AudioContext`) don't need a secure context. The TV runs on
  `http://localhost` on the laptop, which browsers treat as secure anyway.
- Perfect Timing: `performance.now()` + `pointerdown` — available on http (only its resolution is coarsened by
  browsers' normal privacy rounding, on http and https alike).
- Server-side `crypto` (tokens, ids, PIN check) is Node, not the browser. No `crypto.subtle`/`randomUUID`,
  clipboard, notifications or permissions API is used by the enabled show.
- No HTTPS redirects, HSTS or "https required" checks anywhere in registration or start-up.

Optional enhancements that degrade on http:
- Screen Wake Lock (`useWakeLock`) needs a secure context: on http phones and the iPad it silently does nothing.
  Fallback: set Auto-Lock to "Never" (or 5 min) on the phones and the iPad for the show. The TV (localhost) keeps
  it; the laptop is kept awake by `caffeinate`.
- `navigator.vibrate` is a no-op on iOS anyway.

Change made: the server sends `httpsPort` to clients (and so the TV's QR uses HTTPS) **only while a game that needs
a secure page is enabled** (`src/engine/lineup.ts → SECURE_CONTEXT_GAMES = ['back-chat']`, `needsSecureContext`).
With the default config the QR is `http://<laptop-ip>:3000/play?s=…`. The HTTPS server, the local CA, `/ca` and
`server/tls.ts` are unchanged and still start (the console says HTTPS is available but not needed).

Result: **no certificate is needed.** Contestants join the laptop's Wi-Fi, scan the QR, and play; the iPad opens
`http://<laptop-ip>:3000/host`.

### Verification
- [x] Typecheck; production build; 374 unit tests (`lineup31.test.ts` rewritten: order, 3–4–3 acts, NTT → leaderboard
  → Act III card → Perfect Timing, no leaderboard after PT/Specialist, Blind Bet → awards, 10 wheels / 30 spins,
  Back Chat refused live and in rehearsal, restoring by configuration, `needsSecureContext`).
- [x] `tests/e2e/finalOrder.spec.ts` (Chromium + WebKit), real default config, everyone on the LAN address over
  http (non-secure context): rehearsal jump list = 01–10 + Awards only; QR = http; photo upload; reload; Perfect
  Timing reaction timing on the phones; no page errors.
- [x] `game06.spec` (NTT → second leaderboard → Act III card opening with Game 08), `perfectTiming.spec` (no
  leaderboard after PT), `phase31.spec` navigation test (Back Chat re-enabled by configuration still works).
- [ ] `fullshow.spec` updated to the real default config (Back Chat section removed) — NOT run (release-level).
- [?] Physical devices: Safari on the real iPhones/iPad over http, photo picker, auto-lock behaviour. Not verified
  by automated browsers.
