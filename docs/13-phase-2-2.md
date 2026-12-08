# PHASE 2.2 — QUICK REHEARSAL MODE

Producer brief, supplied 8 December 2026 (verbatim):

Phase 2.2 — Quick Rehearsal Mode
Implement a lightweight rehearsal mode so I can immediately test the existing application using my laptop for the TV, my iPad Mini as the host and my iPhone as a contestant.
Requirements

* Allow me to select which of the three contestants are real and which are simulated before starting.
* Default to all three being simulated.
* Automatically register simulated contestants with placeholder profile information.
* Real contestants join through the existing registration process.
* Simulated contestants automatically and instantly complete required inputs, submitting a mixture of correct and incorrect answers through the existing game logic.
* Ensure I can still meaningfully participate in buzzer rounds as a real contestant.
* Handle mandatory contestant interactions automatically so gameplay never becomes blocked waiting for a simulated contestant.
* Allow me to skip the opening ceremony.
* Provide a rehearsal-only Jump to Round control and a quick rehearsal reset.
* Preserve normal manual host progression.

Most important requirement
I want to experience the application exactly as it has been designed for the real show.
The TV, host interface and contestant phone must retain their existing appearance, controls, animations, scoring, transitions and gameplay behaviour.
Simulated contestants should behave like ordinary connected contestants who automatically respond. They are simply filling empty seats.
Do not create simulation dashboards, bot management panels, additional adjudication workflows, manual bot controls or unnecessary settings.
Apart from a discreet rehearsal indicator and the necessary rehearsal navigation controls, I should see precisely what I would see during the real show.
Keep rehearsal data isolated from the live championship and ensure simulated contestants cannot appear in a live session.
Keep the implementation simple. Reuse the existing architecture and gameplay logic.
Preserve the completed Phase 2.1 implementation, run regression checks and provide concise instructions for starting a rehearsal with one real contestant and two simulated contestants.
Do not push to the public repository.
I want to begin my first physical playthrough immediately after this implementation.

---

# Implementation status (maintained by development)

Code: `src/engine/sims.ts` (seeding + per-game responses), `show.simSeat` / `show.rehearsalReset` in `src/engine/show.ts`, server loop in `server/index.ts` (every 250 ms, rehearsal only), host bar `RehearsalBanner` in `src/client/host/HostApp.tsx`. Tests: `tests/unit/sims.test.ts`, `tests/e2e/phase22.spec.ts`.

- [x] Seats chosen in the rehearsal lobby from the yellow rehearsal bar (Alise / Keisha / Keira: 🤖 Simulated ↔ 📱 Real); default all three simulated.
- [x] Simulated seats are registered at once with a placeholder profile (actual name, a free colour from the end of the palette, a placeholder message, no photo → monogram). Real seats join through the normal QR registration. A phone can't take a simulated seat (clear message); the host can't simulate a seat a real phone holds.
- [x] Simulated contestants are ordinary `Contestant`s (`sim: true`, host-only flag) that act through the same `playerAction` a phone uses — all validation, scoring, privacy, animation and TV/phone screens are the real ones. They show as connected.
- [x] Responses: typed (Game 1, ~55 % the official answer, otherwise a wrong one, for you to grade), multiple choice / true-false (half right), Game 2 votes, Game 3 orders (shuffled), Game 4 guesses (near or far), Game 8 bid locks (each locks when your raised bid reaches its private limit, 2–8, so bidding always closes), the opening-ceremony handover (~3 s after their speech unlocks). Timed inputs arrive within 1–5 s.
- [x] Buzzers (Games 1, 5, 6A, 6B steals): a simulated seat buzzes only sometimes (30–60 %) and only after a human-length 2.5–9 s, so you can win buzzes from your phone. When one does buzz, you judge it with the normal Correct/Incorrect buttons — there is no extra workflow.
- [x] Game 7 (Specialist Round) has no phone input — you judge turns as normal. House Rule privileges won by a simulated seat: defer/decline as normal.
- [x] Rehearsal bar: ⏭ Skip opening (straight to Game 1's ready card — its House Rules step still runs), Jump to round… + Go (any game or the awards & finale, contestants and scores kept; the old drawer jump with "reset scores" is still there), ↺ Reset → "Reset to lobby (keep seats)" (scores, rules, stats, ceremony cleared; everyone still seated, so your phone doesn't re-register), Back to live show.
- [x] Isolation: simulated seats exist only in the separate rehearsal state; `show.simSeat`/`show.rehearsalReset` and seeding are refused/inactive outside rehearsal; nothing about simulation reaches the TV or phones (unit + e2e).
- [x] Normal host progression unchanged; Phase 2.1 untouched.
- [x] Verified 8 Dec: 232 unit tests; e2e `phase22.spec.ts` on Chromium + WebKit; older rehearsal tests updated (`allSeatsReal`). See the verification log in `docs/IMPLEMENTATION_STATUS.md`.
- [~] Not yet used on the real iPad/iPhone/TV.

## Start a rehearsal: one real contestant (your iPhone) + two simulated

1. Laptop: `npm start` (or `npm run show` if already built). Note the PIN and LAN address it prints.
2. Laptop browser: `http://localhost:3000/tv` → PIN → **Enable sound & fullscreen**. HDMI to the TV.
3. iPad: `http://<laptop-LAN-IP>:3000/host` → PIN. The live show must be in its lobby.
4. iPad: **Scores, devices & recovery → Enter rehearsal mode… → confirm**. The yellow REHEARSAL bar appears; all three seats show 🤖 Simulated and the TV shows ALL CONTESTANTS REGISTERED.
5. On the bar, tap the seat you'll play (e.g. **Keira: 🤖 Simulated** → **📱 Real**). The TV shows the QR again.
6. iPhone: scan the TV QR (same Wi-Fi), pick your seat, build the profile, Lock it in. The TV shows ALL CONTESTANTS REGISTERED.
7. Either play the full opening (desk: **Start the show** → roll the trailer — simulated seats hand over by themselves, you tap your own button, then **Start my introduction**), or tap **⏭ Skip opening**.
8. Run the show from the desk as normal. Use **Jump to round… → Go** to try any game, **↺ Reset** to start again with the same seats, **Back to live show** when done. (To clear the rehearsal completely: drawer → New show session, while still in rehearsal.)

## Producer changes during the first rehearsal (8 Dec 2026)

These override the locked Phase 2 wording where they differ (producer's instruction):

- [x] **Introductions stay a surprise:** registration no longer shows the introduction-card explainer; phones are never sent representation / theme / Biggest Ick (overrides the Phase 2.1 "registration transparency" requirement).
- [x] **Held TV moments:** whenever a held overlay is on the TV (proclamation, Shot Time, VAR verdict, leaderboard, news, message), the desk's main button is **Continue ▶ (clear the TV)**.
- [x] **House Rule approval on the desk:** proposals appear on the main desk on every screen size; while a submitted rule waits after a round, the desk asks for approve/edit/reject instead of offering Continue.
- [x] **Thumb-reach host layout (iPad Mini held in both hands):** fixed bottom bar — left: 🚨 Rule break, 🔔 Headmaster, ⚡ Chaos (drawer); right: the desk's next step; game controls sit just above. No permanent side column, no small header icons.
- [x] **Rule break / Headmaster interrupt a running game** (overrides "safe moments only" for these two): the call-out shows immediately, the game is frozen while it plays (no ticks, no game actions), then every game timestamp shifts by the frozen time so clocks carry on unchanged. Not during 6A/6B music (their clips keep playing) — those still wait for the safe moment.
- [x] **Forfeits are a shot** (overrides "optional / non-alcoholic"): phones show a compact **🥃 Forfeits active: N** with the shots owed and the immunity button; the host's Chaos drawer has **🥃 Shots owed** with **✓ Shot taken**. Shot Time and copy updated ("Everybody drinks").
- [x] **First Diplomatic Immunity:** a one-time explainer pops up on the earner's phone.
- [x] **Immunity doubled to twelve opportunities:** added Game 1 T/F Q2, Game 2 headlines 2 and 9, Game 5 connection 3, Game 6A track 8, Game 6B song 3.
- [x] **First shield of the night:** the TV plays POWER UNLOCKED then a ~12 s native how-to (shot = rule break/Headmaster → tap 🛡 on your phone → shot cancelled → stacks / yours only / gone at the end), and closes itself (`ImmunityFirstDemo`, `IMMUNITY_DEMO_MS` 15.5 s); later shields keep the short 4.3 s moment. The earner's phone explainer also closes itself after ~16 s.
- [x] Host layout: extra bottom space so the last item always scrolls clear of the thumb bar.
