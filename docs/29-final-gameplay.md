# Final gameplay implementation (12 Dec 2026, show day)

The producer's last gameplay batch before the live show. Authority over older docs where they conflict.
Everything outside this list is unchanged.

## 1. Specialist Subjects — the contestant-selection wheel
- [x] The Host spins (`spin`, desk "🎡 Spin the wheel"); equal odds over the contestants still to play (`ctx.random`), decided once on the server and saved in `spin` (seq, at, pool, pick) — a reload or reconnect never rerolls, and a spin is refused while anyone is in the chair.
- [x] Contestant photos, names and colours on the slices; wind-up and long decelerating coast (pure function of `spin.at`), slice ticks, stop + fanfare, a full-colour "You're in the chair!" landing (≈2.8 s), then the existing subject reveal.
- [x] Played contestants leave the wheel; the last one is brought in without a spin ("And finally… Last but not least").
- [x] The Host is never on the wheel and nothing shows a fourth round.
- [x] Phones never get ahead of the TV: "The wheel is spinning…" until it lands.
- `select` remains as an engine-only recovery / test path (no desk button).

## 2. Back Your Boy / Calling Bullshit
**Specialist Subjects** (`settings.prediction`: threshold 15, +20 / −20, reveal 7 s):
- [x] Before each contestant's turn the other two predict privately on their phones (threshold and ±20 shown); the selected contestant can't predict. Locked = final.
- [x] Picks stay server-side (each phone sees only its own; TV and desk see "locked") until the Host presses **Reveal the predictions** — a card-flip reveal on the TV. The Host then starts the clock manually (Start is refused until the reveal has landed).
- [x] Settled when the turn ends: ledger keys `specialist-round:<target>:predict:<predictor>`, exactly once, undone with the judgement that ended the turn. Shown on the results ("The calls", ✓/✗ ±20).
- [x] Recovery: the desk's "Phone trouble…" enters a call for a dead phone, or "no prediction" (0).
- [x] Separate accounting in the view (`standings`): performance (answers + milestones + perfect round), predictions, beat-the-Host bonus.

**Blind Bet**: symmetrical ±5 (`backPass 5, backFail −5, bsPass −5, bsFail 5`); everything else unchanged. Rules screen step 3 "Not bidding? Predict!" and the footnote **⚡ THINK FAST! The longer you take to make your prediction, the more thinking time you give your opponent.**; a compact version on the phone's prediction screen. No new timer. Label is now "Back Your Boy" in both games.

**Rules screens**: Specialist demo is four steps (wheel; two minutes + scoring; predictions; ±20) — no mention of the Host Challenge or Arsenal.

## 3. The surprise Host Challenge
- [x] Concealed: before `revealSurprise` the TV and phone views carry no Host participant, no Arsenal, no fourth-round count; the Host's chair is invisible to them. Unit test checks the game view JSON on every step.
- [x] After the third turn the TV shows "That's a wrap… Specialist Subjects, so far." (standings, no winner); `showLeaderboard` is refused until the Host Challenge is done or skipped.
- [x] **🎭 Reveal the surprise** (desk) → TV: YOU THOUGHT WE WERE FINISHED? → ONE FINAL CHALLENGE → turquoise flood, the Host's photo, THE HOST → Specialist subject: ARSENAL (≈11 s, timestamp-driven) → the Host Challenge rules card, held until the Host takes the chair.
- [x] The Host's round: same 120 s, 5 per correct, milestones, perfect round, correct/incorrect/pass. **Alise** (roster id `alise`, `hostChallenge.questionmasterId`) is the temporary questionmaster: her phone shows the current question + answer, Start, Correct/Incorrect/Pass (question-index guarded), Finish (after expiry) and Undo last mark (`qmStart/qmJudge/qmFinish/qmUndo`, accepted only from the questionmaster, only while the Host is in the chair). The desk can swap the questionmaster if her phone fails. Permissions end with the round (`nextParticipant`).
- [x] The Arsenal questions are in the questionmaster's view ONLY — never the TV, the Host's desk (`question: null` during his turn) or other phones (wire-checked in e2e).
- [x] **Reveal who beat the Host** → TV: his score in turquoise as the benchmark, the three below, revealed one by one with "🎯 Beat him! +20" / "Didn't beat him". +20 per strictly higher PERFORMANCE (ties/lower 0, no deductions), ledger `specialist-round:bth:<id>`, exactly once.
- [x] **Final Specialist results**: answers · predictions · beat the Host · total; the round winner (ledger for the game = all three) is crowned, then the ordinary round flow (House Rule as usual).
- [x] The Host is never a round participant (`roundExtras` returns nothing), never in the ledger or the leaderboard, never eligible for awards. The Mastermind award now uses performance only (predictions / bonuses excluded).
- [x] Live show without the private bank: Reveal is refused and the desk says so; **Skip the Host Challenge…** goes straight to the final results. Rehearsal always uses the DUMMY bank.

## Content
- The private Arsenal bank (Alise's 30 questions, supplied order and wording) is imported to `data/private/guest-bank.json` (git-ignored) — **never committed, never printed, never in any doc**. The Host must not look.

## Rehearsal
- Sims lock predictions a few seconds after the wheel lands; a simulated questionmaster starts and marks the Host's round (`simActions`).

## Verification (12 Dec)
- Typecheck clean; unit tests (new `tests/unit/finalGameplay.test.ts` + updated suites) green.
- Chromium e2e: `game07.spec.ts` rewritten end to end (wheel, phone predictions, reveal, undo, surprise, questionmaster incl. reload, beat the Host, final results); game08 / mobile / restart / show updated.
- Not yet seen on the physical TV, iPad or phones.
