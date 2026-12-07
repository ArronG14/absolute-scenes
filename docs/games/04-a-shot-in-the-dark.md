# Questionable Behaviour — Game 04: A Shot in the Dark

## 2026 edition \| Implementation specification

# 1\. Scope and gameplay

Ten numerical estimation questions for three individual contestants. Host activates and reads each question aloud. Contestants have 45 seconds to enter a non-negative whole-number guess on their phones and lock it in. End submissions automatically when all three lock or the deadline expires. Reveal all guesses together, without the answer, allowing host banter. Host manually reveals the answer; server calculates results and awards points automatically. Host manually advances. Estimated duration 12–15 minutes.

# 2\. Television display

Use the established playful broadcast visual identity, cream background, bold oversized numbers, flat colours and contestant colours. Show question number out of ten, question, countdown and lock status. Never expose guesses until submissions close. Then display all guesses simultaneously and hold until host reveals. Reveal the correct number with a dramatic rolling-number animation, then show each guess, absolute difference, percentage error, placement points, precision bonus and total. Celebrate precision tiers: NICE GUESS\! (+1), IMPRESSIVELY CLOSE\! (+3), ABSOLUTELY RIDICULOUS\! (+10), BULLSEYE\! (+20). Escalate animation and sound; bullseye takes over the screen in contestant colour with confetti and total points. Support multiple qualifying contestants without losing any results. Reduced motion fallback; animations do not determine scoring.

# 3\. Contestant phone

Show full question, remaining time, numeric input and Lock in button. Accept whole numbers only, reject negative, empty, non-finite or unsafe integers; allow zero. Display large numbers with separators without changing their value. Editable until lock/deadline. On lock, server acknowledges and freezes guess; show waiting state. Proposed timeout default: submit latest valid server-acknowledged draft, otherwise no guess and zero points. Reconnect restores draft, lock state and deadline. After reveal show own guess, answer, error, placement and bonus.

# 4\. Host master controls

Private preview: full question, answer, unit, source/verification status and calculation notes. Start question; monitor timer and lock status; see guesses privately if needed. Once submissions close, TV shows guesses; Reveal answer button becomes available. Reveal triggers automatic grading and scoring exactly once. Next question only after results. Reuse shared pause/resume and recovery controls where implemented. No manual grading. Do not expose answer before reveal.

# 5\. Scoring — locked

Rank valid guesses by absolute error \|guess − answer\|, smallest first. Closest \+3, second closest \+1, furthest 0\. Proposed tie rule: equal errors share the same placement points, skip occupied ranks (e.g. two tied first both \+3, third 0). Missing guess earns zero, excluded from ranking. Precision bonus independent of rank: absolute error ≤1 earns \+20 (including exact); otherwise percentage error ≤1% earns \+10; ≤3% earns \+3; ≤5% earns \+1; otherwise 0\. Percentage error \= absolute error / correct answer × 100\. Evaluate inclusive thresholds using exact integer comparisons, not rounded displayed percentages. Highest bonus only, never stack. Total \= placement \+ precision. Maximum 23 per question, 230 per player across ten. All answers must be positive integers.  
Example: answer 2,618; guesses 2,617 (error 1, \+3 placement, \+20 precision \= 23), 2,600 (error 18, 0.69%, \+1 placement, \+10 precision \= 11), 2,700 (error 82, 3.13%, 0 placement, \+1 precision \= 1).

# 6\. Server implementation and acceptance criteria

Reuse local Node/TypeScript WebSocket server, authoritative session, timers, contestant identity and scoring ledger. Phases: preview, active, guesses revealed, answer reveal/results, complete. Validate role, question ID, phase, numeric range and deadline on every action. Persist latest valid draft, locked guess and results. Atomic all-locked/deadline transition; reject late or duplicate submissions and repeated reveal scoring. Filter private answers and other players’ guesses from public payloads until appropriate phase. Store placement, precision, absolute error and total separately. Test exact and ±1, inclusive 1/3/5% boundaries and just outside, ties, missing guesses, zero guess, invalid inputs, all lock early, timeout, reconnect, duplicate reveal, multiple bullseyes and manual next. Keep content configurable and separate from mechanics; no unapproved global powers. Implementation not yet verified.

# 7\. Approved question bank — private working answers

All ten question concepts approved. Answers below are working values, not independently source-verified unless explicitly described as calculations. Verify factual sources and exact definitions before live use. Do not silently substitute questions.  
01\. How many individual toilets are there inside Wembley Stadium, including individual urinals and toilets? Working answer 2,618. Confirm official figure actually includes urinals; if not, agree revised wording before use.  
02\. If I stacked identical copies of myself on top of each other, how many Arrons would it take to reach the top of the Eiffel Tower? Answer 181, assuming 330 m including antenna and host-confirmed height 6 ft \= 1.8288 m; round up. Verify tower height.  
03\. As of 7pm on quiz night, how many hours have I been alive? Calculated answer 293,011 hours, assuming birth at midnight on 10 July 1993 and quiz reference 12 December 2026 at 19:00 UK local time. Confirm birth time if known; otherwise explicitly state midnight assumption.  
04\. How many seconds long are all eight original Harry Potter films combined? Working answer 70,740 seconds (1,179 minutes); verify each theatrical runtime including credits, exclude extended editions and Fantastic Beasts.  
05\. How many days have Alise and I been together? Calculated answer 4,182 elapsed days, 1 July 2015 to 12 December 2026; exclude start day, use calendar dates.  
06\. How many McDonald’s restaurants were there worldwide at the beginning of 2026? Working answer 45,356; verify year-end 2025 annual report, including franchised and company-operated restaurants.  
07\. How many words are there across all seven original Harry Potter books? Working answer 1,084,170; verify edition and counting convention, exclude ancillary books.  
08\. How many £1 coins would it take to weigh the same as Nyla? Pending actual weigh-in. Formula: round(Nyla weight in kg × 1,000 / 8.75). Verify current UK £1 coin weight and record measured weight before play.  
09\. How many babies were born in England and Wales in 2025? Working answer 585,396; verify ONS live births figure and use latest complete annual data. 2026 full-year data unavailable on quiz night.  
10\. How many times would you have to listen to Mariah Carey’s All I Want for Christmas Is You back-to-back to fill an entire year? Working answer 131,400 assuming exactly 240 seconds per play and 365 days. Verify original recording runtime; specify full plays and rounding convention (proposed: round up to reach at least one year). Recalculate if runtime differs.

# 8\. Release gate and deferred decisions

Before live use: verify all factual answers with reliable source links, confirm Nyla’s weight, confirm reference birth-time assumption, correct film and song runtimes if necessary, and approve exact question wording. The calculated relationship duration supersedes earlier rough figures. Proposed implementation defaults requiring host confirmation: tie ranking, timeout draft submission, non-negative whole-number input, song rounding convention. Final audio/visual assets and global score balancing deferred. Avoid repeated answers or events across games. Build with placeholder content if factual verification is outstanding; do not mark live question bank verified prematurely.  

---

# Implementation status (living section — maintained by development)

> Everything above this line is the original agreed specification, preserved verbatim.
> Legend: `[ ]` not implemented · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests · `[?]` outstanding decision/dependency · `[D]` deferred.
> **Not yet tested on physical phones or the real TV.**
> Code: `src/engine/games/shotInTheDark/`, `src/client/games/shotInTheDark/`. Content: `content/games/04-a-shot-in-the-dark.json`. Tests: `tests/unit/shotInTheDark.test.ts`, `tests/e2e/game04.spec.ts`, `tests/e2e/restart.spec.ts`, `tests/e2e/mobile.spec.ts`, `tests/e2e/show.spec.ts`.

## §1 Gameplay
- [x] Ten questions; host activates each; 45 s to enter a non-negative whole number and lock in.
- [x] Submissions end automatically when all three lock or the deadline expires.
- [x] All guesses revealed together **without the answer**, held for banter (never auto-revealed; verified the answer is absent from TV/phone payloads).
- [x] Host manually reveals the answer; server calculates and awards automatically; host advances manually.

## §2 TV
- [x] Deep-green carnival identity, oversized numbers, contestant colours; question n/10, question, countdown, lock status.
- [x] Guesses never exposed until submissions close; then shown simultaneously and held.
- [x] Correct number revealed with a slot-machine rolling-number animation (drumroll cue), then each guess, absolute difference, percentage error, placement points, precision bonus and total.
- [x] Escalating precision celebrations: NICE GUESS! (+1), IMPRESSIVELY CLOSE! (+3), ABSOLUTELY RIDICULOUS! (+10, spinning sunburst + shake), BULLSEYE! (+20: full-screen takeover in the contestant's colour, expanding target rings, confetti, total points, jackpot cue).
- [x] Multiple qualifying contestants: every card keeps its own result; multiple bullseyes play one takeover each in turn (verified with two).
- [x] Reduced-motion fallback (global); animations don't determine scoring.

## §3 Phone
- [x] Full question, remaining time, numeric input (numeric keypad), Lock in.
- [x] Whole numbers only; negatives, decimals, empty, non-finite and unsafe integers rejected (client strips + hints; server validates); zero allowed.
- [x] Large numbers shown with separators without changing the value (e.g. 1,084,170).
- [x] Editable until lock/deadline; lock acknowledged and frozen; waiting state.
- [x] Timeout default **approved 7 Dec 2026**: latest valid server-acknowledged draft submitted, otherwise no guess and zero points.
- [x] Reconnect restores draft, lock state and deadline (also across a full server crash/restart).
- [x] After reveal: own guess, answer, error, %, placement and bonus.

## §4 Host
- [x] Private preview: question, answer, unit, verification status, calculation notes, sources.
- [x] Start; timer and lock status; private view of locked guesses.
- [x] Reveal answer available once submissions close; grading and scoring exactly once (repeat reveal rejected).
- [x] Next only after results. No manual grading. Answer never exposed before reveal.

## §5 Scoring (locked)
- [x] Rank valid guesses by |guess − answer|: closest +3, second +1, furthest 0.
- [x] Tie rule **approved 7 Dec 2026**: equal errors share placement and skip occupied ranks (1, 1, 3). With only two valid guesses: +3 / +1.
- [x] Missing guess = 0 and excluded from ranking.
- [x] Precision independent of rank: error ≤ 1 → +20 (checked first); else ≤1% → +10; ≤3% → +3; ≤5% → +1. Inclusive, exact integer comparisons (BigInt: `error × 100 ≤ pct × answer`), never rounded display values. Highest bonus only.
- [x] Total = placement + precision; max 23/question, 230/player (verified).
- [x] Spec example (2,618 → 23 / 11 / 1) reproduced exactly.
- [x] Placement and precision stored as separate ledger entries; absolute error and % kept in results.

## §6 Server / acceptance
- [x] Phases preview (`ready`) → active (`open`) → guesses revealed (`guesses`) → answer/results (`results`) → complete.
- [x] Role, question ID, phase, numeric range and deadline validated on every action; late/duplicate submissions and repeated reveal scoring rejected.
- [x] Drafts, locked guesses and results persisted (survived a SIGKILL + restart in e2e).
- [x] Tested: exact and ±1, inclusive 1/3/5% boundaries and just outside, ties, missing guesses, zero guess, invalid inputs, all lock early, timeout, reconnect, duplicate reveal, multiple bullseyes, manual next.

## §7–8 Content and release gate
- [x] All ten approved questions loaded with working answers; no substitutions.
- [?] **No answer is source-verified yet** (`answerStatus`: working / calculated / placeholder).
- [?] **Q08 (Nyla) is a PLACEHOLDER** (2,857 assumes 25 kg). Replace after the weigh-in: round(kg × 1,000 / 8.75).
- [?] **Q03 hours alive — please check:** the working value 293,011 counts from midnight 10 July 1993 to 19:00 on 12 Dec 2026 as wall-clock time. Midnight in July is BST (23:00 UTC the day before) and 19:00 in December is GMT, so true elapsed time is probably **293,012** hours. Value left unchanged; flagged in the host notes.
- [?] Confirm Wembley figure includes urinals; tower height; film runtimes; McDonald's count; HP word count; ONS births; song runtime and rounding.
- [x] Proposed defaults **approved 7 Dec 2026**: tie ranking, timeout draft submission, non-negative whole-number input, song rounding (round up to reach at least a year).
- [D] Final audio/visual assets and global score balancing.

## Visual identity (as built)
Retro carnival target game on deep forest green: concentric target rings, a cream/vermilion/gold target emblem, golden mustard type and an outlined question numeral. Guesses arrive as cream "tickets" with contestant-colour headers and big tabular numbers (count-up). Answer panel shows "? ? ?" while guesses are held, then slot-machine digit reels. Precision ribbons escalate in size, colour and motion; bullseye is a full-screen jackpot.
