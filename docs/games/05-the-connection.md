# Game 05 — The Connection

## The 2026 Game Show \| Approved implementation specification

# 1\. Gameplay and progression

Three contestants compete individually across all eleven connections. Each has three main clues and two optional hints. The host manually starts each question and reveals clues one at a time, retaining all previous clues on screen. No automatic clue progression or overall question timer. Buzzers become active on the first clue. The first eligible buzzer wins the opportunity to answer verbally; all other buzzers lock atomically. The host judges the answer. First correct answer ends the question. The host can reveal the answer without awarding points if nobody solves it, and manually advances.

# 2\. Incorrect answers and freezing

Incorrect after clue 1: freeze that contestant until clue 2\. Incorrect after clue 2: freeze until clue 3\. Incorrect after clue 3 (including either hint): freeze for ten seconds. The host manually reopens eligible buzzers after an incorrect judgement, allowing time for commentary. A timed freeze expires independently; a contestant may buzz again only when the buzzer window is open and nobody else holds it. Multiple contestants can be frozen simultaneously. Hints never clear timed freezes. Unlimited attempts after clue 3, subject to the freeze. No point deductions. If all are frozen, the host can reveal the next main clue or wait for timed freezes to expire.

# 3\. Scoring and hints

Correct at clue 1: \+10; clue 2: \+5; clue 3: \+3; hint 1: \+2; hint 2: \+1. Hints are optional, sequential and only available after all three main clues. Host reveals each manually. Capture the point value at accepted buzz; disable clue/hint progression while judging. No points for a host-only answer reveal. Maximum per contestant across eleven questions: 110\. Use the existing score ledger and exactly-once award semantics.

# 4\. Visual identity — locked direction

Detective evidence board meets British Saturday-night game show. Deep navy backdrop, oversized cream evidence cards, mustard accents, thick ink outlines, hard offset shadows and expressive condensed typography. Retain the shared show typography, contestant colours, nameplates, navigation and broadcast hierarchy. Suggested implementation tokens: navy \#18263D, cream \#F5ECD7, mustard \#F5B900, ink \#211C18, frost \#BDE9F5. Exact hex values are implementation defaults, not a separate brand redesign. No neon gradients, glassmorphism, futuristic HUDs or corporate dashboard styling.  
TV composition (16:9): top row round title, question number / 11 and progress; centre three large evidence cards in a horizontal row, concealed cards numbered 1–3; lower centre reserved for two compact hint strips; bottom three persistent contestant nameplates in their chosen colours. Maintain generous spacing and legibility at television distance. Reveal each card with a quick physical flip or slide and a tactile sound. Previously revealed cards stay legible. On correct answer, animate connecting lines between the cards, then reveal the answer in oversized type with a celebratory sound and winner's name/points. Host-only reveal uses a neutral answer animation without winner or points. Keep all content within safe screen margins.  
Signature freeze: frost visibly creeps across the incorrect contestant's phone and TV nameplate; retain readable name, status and countdown. For clue-based freezes display FROZEN — UNTIL NEXT CLUE; for timed freezes display FROZEN — 10, 9, 8… seconds using authoritative expiry. Ice cracks and shatters on thaw with a short sound. Do not obscure other players or the main clue board. Reduced-motion mode substitutes clear static status changes; audio is supplementary, never required. Use the shared audio controls and avoid overlapping repeated effects.

# 5\. Contestant phone

Show current question, revealed clues and hints, a large thumb-friendly buzzer, and personal status. Concealed clues and answer must not be sent to contestant clients. States: waiting, ready, answering (you won the buzz), another contestant answering, frozen until next clue, timed freeze, waiting for host to reopen, question resolved. Freeze overlay is visual only; server enforces eligibility. On reconnect restore the authoritative phase, clues, buzz ownership, freeze expiry and score without replaying stale actions. No text answer entry.

# 6\. Host master controls

Private preview of all three clues, both hints, answer and explanation; current points available; contestant status and freeze expiry. Controls: start question / reveal first clue, reveal next clue, reveal next hint, correct, incorrect, reopen eligible buzzers, reveal answer without points, next question. Contextually disable invalid actions. Preserve existing safe undo mechanism: reverse any awarded ledger entry and restore a coherent pre-judgement state; do not silently duplicate points or leave stale timers. Host can pause between questions. Reuse existing shared host controls and role authentication.

# 7\. Approved question bank

## 01 — 52

Clues (reveal order): Piano's white keys / Deck of cards / Weeks in a year  
Hint 1: Think numerically.  
Hint 2: How many of something?  
Host explanation: Standard 88-key piano has 52 white keys; standard deck without jokers has 52 cards; a year contains 52 complete weeks.

## 02 — Rings

Clues (reveal order): Telephone / Saturn / Wedding  
Hint 1: Think beyond physical objects.  
Hint 2: Something you can hear or wear.  
Host explanation: Telephone rings; Saturn's rings; wedding rings.

## 03 — Branches

Clues (reveal order): Bank / River / Tree  
Hint 1: Think about things splitting off.  
Hint 2: Something that extends from a main structure.  
Host explanation: Bank branches, branches of a river, tree branches.

## 04 — Eleven

Clues (reveal order): Stranger Things / November / Football  
Hint 1: Think of a number.  
Hint 2: Think of a character's name.  
Host explanation: Eleven is a character; November is month 11; a standard football starting team has 11 players.

## 05 — Shots

Clues (reveal order): Footballer / Photographer / Bartender  
Hint 1: The same word has different meanings.  
Hint 2: Something you can take or drink.  
Host explanation: Shots at goal, photographic shots, shots of alcohol.

## 06 — Bubbles

Clues (reveal order): West Ham United / The Powerpuff Girls / Tea  
Hint 1: Think of a song and a character.  
Hint 2: Something that can pop.  
Host explanation: I'm Forever Blowing Bubbles; character Bubbles; bubble tea.

## 07 — Facial hair

Clues (reveal order): Bicycle / Mutton / Goat  
Hint 1: Don't take the words literally.  
Hint 2: Think about men's grooming.  
Host explanation: Handlebar moustache, mutton chops, goatee.

## 08 — Saint

Clues (reveal order): Kim Kardashian / Paris / The Bible  
Hint 1: Think about names.  
Hint 2: One of Kim's children.  
Host explanation: Saint West, Paris Saint-Germain, biblical saints.

## 09 — Pink

Clues (reveal order): Mean Girls / Flamingo / Victoria's Secret  
Hint 1: Think visually.  
Hint 2: It's a colour.  
Host explanation: On Wednesdays we wear pink; flamingos are pink; PINK brand.

## 10 — Queen

Clues (reveal order): Beyoncé / Beehive / Chessboard  
Hint 1: Think about titles.  
Hint 2: Think about royalty.  
Host explanation: Queen Bey, queen bee, chess queen.

## 11 — Glass

Clues (reveal order): Cinderella / Cocktail / Mobile phone  
Hint 1: Think about materials.  
Hint 2: Something that can shatter.  
Host explanation: Glass slipper, cocktail glass, phone screen glass.

# 8\. Server implementation and acceptance criteria

Extend the existing authoritative Node/WebSocket game engine; do not introduce a separate backend. Persist game phase, question index, revealed clue/hint counts, buzz ownership, per-player freeze type/expiry, eligibility and ledger. Use server timestamps, atomic first-buzz arbitration, idempotent commands, stale-action rejection and role-filtered state. Keep content in a separate game configuration file. Test simultaneous buzzes, repeated incorrect guesses, simultaneous freezes, clue-based thaw, ten-second expiry, hints during freeze, reconnect and server restart mid-freeze, host-only reveal, all five scoring tiers, undo, duplicate/stale messages, privacy, mobile layout, TV layout and progression across all eleven questions. Run existing regression suite. Record automated versus physical-device testing separately.

# 9\. Release notes and content checks

All eleven questions are main-round questions, not reserves. Preserve the exact approved clue order and wording. Hints and mechanics are locked. The question bank is based on the agreed conversation, not independently source-verified. Before live use, check factual explanations and the river-branches ambiguity; accept semantically equivalent verbal answers at host discretion. Visual tokens, precise animation durations and responsive breakpoints are implementation defaults; preserve the approved art direction. No new global scoring rules or contestant powers in this game.  

---

# Implementation status (living section — maintained by development)

> Everything above this line is the original approved specification, preserved verbatim.
> Legend: `[ ]` not implemented · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests (unit + 5-browser Playwright; WebKit for phone controls) · `[?]` outstanding decision/dependency · `[D]` deferred.
> **Not yet tested on physical phones or the real TV.**
> Code: `src/engine/games/theConnection/`, `src/client/games/theConnection/` (incl. `Ice.tsx`). Content: `content/games/05-the-connection.json`. Tests: `tests/unit/theConnection.test.ts`, `tests/e2e/game05.spec.ts`, `tests/e2e/restart.spec.ts`, `tests/e2e/mobile.spec.ts`, `tests/e2e/show.spec.ts`, `tests/e2e/rehearsal.spec.ts`.

## §1 Gameplay and progression
- [x] Eleven connections, three contestants, three main clues + two optional hints each.
- [x] Host starts each question; clues revealed one at a time by the host; earlier clues stay on screen. No automatic progression or overall timer.
- [x] Buzzers active from the first clue; first eligible buzz wins and all others lock atomically (verified with three simultaneous presses).
- [x] Host judges; first correct answer ends the question; host-only reveal with no points; manual advance.

## §2 Incorrect answers and freezing (locked)
- [x] Wrong after clue 1 → frozen until clue 2; wrong after clue 2 → frozen until clue 3; wrong after clue 3 or either hint → frozen for 10 s (server timestamp).
- [x] ~~Host manually reopens eligible buzzers after an incorrect judgement (never automatic).~~ **Superseded by the final amendment (11 Dec, `docs/28-final-production-amendments.md` §4):** Incorrect freezes the contestant and reopens every remaining eligible buzzer at once — no Reopen step. If everyone is clue-frozen the buzzers stay shut until the next clue/hint (existing progression); timed freezes lapse with the window open. The legacy `reopen` action/button survive only for saved shows (unit + e2e tested).
- [x] Timed freezes expire independently; a thawed contestant can only buzz while the window is open and nobody holds it.
- [x] Multiple simultaneous freezes; hints never clear timed freezes; unlimited attempts after clue 3; no deductions.
- [x] All frozen: host can reveal the next clue or wait for timed freezes.
- [x] Revealing the next clue or hint also *opens the buzzer window* (as well as thawing clue-based freezes) — **approved 7 Dec 2026**. Player-specific restrictions are preserved: frozen-until-clue players stay frozen until their clue, and timed freezes are never cleared by hints (unit + e2e tested). Reopen remains available on its own for commentary pauses.

## §3 Scoring and hints (locked)
- [x] Clue 1 +10, clue 2 +5, clue 3 +3, hint 1 +2, hint 2 +1 (all five tiers tested unit + e2e).
- [x] Hints optional, sequential, only after all three clues, host-revealed.
- [x] Points value captured at the accepted buzz; clue/hint progression and answer reveal disabled while judging.
- [x] No points for a host-only reveal; max 110 per contestant (verified); existing idempotent ledger (`the-connection:<qid>`).

## §4 Visual identity
- [x] Detective evidence board on deep navy `#18263d`: pinned cream evidence cards, mustard accents, ink outlines, hard shadows, shared typography, contestant nameplates.
- [x] Top row: title, connection n/11, progress dots, "WORTH +n" sticker. Centre: three evidence cards (concealed backs numbered 1–3 with EVIDENCE tape). Lower centre: two hint strips. Bottom: three persistent nameplates.
- [x] Cards flip over physically with a tactile cue; revealed cards stay legible.
- [x] Correct: red string draws between the card pins, then the answer in oversized type with the winner's name and points and a celebratory cue. When the connection is resolved, any still-hidden clue cards flip over so the whole board is visible.
- [x] Host-only reveal: neutral dashed cream strings, "THE CONNECTION WAS", no winner or points.
- [x] Signature freeze: frost creeps across the nameplate (translucent, name stays readable) and the phone buzzer; FROZEN — UNTIL NEXT CLUE or FROZEN — 10, 9, 8… from the authoritative expiry; ice cracks and shatters on thaw with a sound (only when the freeze ends naturally — an Undo simply fades it).
- [x] Reduced motion: frost appears/disappears without creep or shards; audio is supplementary.
- [~] Sounds are synthesised placeholders (flip, freeze, shatter, string); not yet heard on the TV.

## §5 Phone
- [x] Current question, revealed clues and hints, large buzzer, personal status.
- [x] Concealed clues, hints and the answer are never sent (verified on the wire).
- [x] States: waiting, ready, answering, another contestant answering, frozen until next clue, timed freeze (countdown), waiting for host to reopen, resolved.
- [x] Freeze overlay is visual only — the server enforces eligibility.
- [x] Reconnect restores phase, clues, buzz ownership, freeze expiry and score (tested by page reload while frozen and by a server SIGKILL + restart while frozen).
- [x] No text answer entry.

## §6 Host
- [x] Private preview of all clues, hints, answer, explanation and notes; current points; contestant status and freeze expiry.
- [x] Controls: start / reveal clue 1, reveal next clue, reveal next hint, correct, incorrect, reopen, reveal answer without points, next — each shown only when valid. Duplicate clue/hint reveals rejected (the action names which clue it expects).
- [x] Undo: Correct (points reversed), Incorrect (freeze removed, buzz restored) and host-only reveal can be undone until anything else happens. No stale timers (freezes are timestamps inside the restored state).
- [x] Pause between questions: nothing advances on its own.

## §8 Server / acceptance
- [x] Extends the existing engine; content in `content/games/05-the-connection.json`.
- [x] Persists phase, question index, revealed counts, buzz owner, per-player freeze type/expiry, eligibility, ledger.
- [x] Tested: simultaneous buzzes, repeated incorrect guesses, simultaneous freezes, clue-based thaw, ten-second expiry (unit at 10 s; e2e uses a 4 s test timing), hints during freeze, reconnect and server restart mid-freeze, host-only reveal, all five tiers, undo, duplicate/stale messages, privacy, mobile layout (320 px, Chromium + WebKit), TV layout, all eleven questions, full show through Game 05.
- [x] Physical-device testing: **not done** (recorded separately in docs/TESTING.md).

## §9 Content
- [x] All eleven approved connections loaded with exact clue order and wording.
- [?] Not independently source-verified (`verification: "unverified"`); check factual explanations and the river-branches ambiguity (flagged in host notes) before live use. Accept semantically equivalent answers at host discretion (reminder shown to the host).

## Whole-show scoring amendment (7 Dec 2026)
> Approved in `docs/10-whole-show.md` §11, superseding the point values above where they conflict. Mechanics otherwise unchanged.
- [x] Clue 1 +10, clue 2 +7, clue 3 +5, hint 1 +3, hint 2 +2 (`settings.pointsByStage` = [10, 7, 5, 3, 2]); the value captured at the accepted buzz, freezes, eligibility and thaws are unchanged. Tests updated.

### Phase 2 (8 Dec 2026)
- [x] Opens with a title sequence → host-stepped native animated demo (dummy content, approved points) → ready card (`src/client/games/demos/demos.tsx`; see `docs/11-phase-2.md`). After the game's own recap the host presses **ROUND COMPLETE** → results hold → reveal.
- [x] Genuine statistics recorded via `ctx.track` where applicable (graded answers, passes, accepted buzzes, steals) for the awards and retrospective; undone with the host action that created them.
- [~] Not yet seen on the physical TV/iPad/phones.
