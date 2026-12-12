# Final Game Implementation — PERFECT TIMING

Introduce Perfect Timing as a new standalone competitive game, occupying the former Finish That Lyric slot immediately after Name That Tune.

Finish That Lyric must remain preserved in the codebase but disabled in both live and rehearsal mode.

Perfect Timing is a game of reaction speed, instinct, precision and trusting your own perception of time.

It requires no general knowledge, questions or external media preparation from me.

# Creative Direction

You have consistently delivered phenomenal visual design throughout this project.

The following specification locks the gameplay mechanics, scoring and intended contestant and host experience.

My suggested wording, animations, layouts, transitions and presentation concepts are creative recommendations rather than rigid design requirements.

If you have a better idea for presenting something, use your judgement. Your creative decisions can supersede my presentation suggestions, provided the agreed gameplay mechanics are preserved.

Make this feel like a professionally produced television game show, not a basic stopwatch application.

The signature entertainment moment is watching the contestants' hidden stopwatch attempts come to life during the results reveal.

# 1. Game Structure

Perfect Timing consists of eight competitive opportunities across two distinct acts.

| Stage | Challenge | Available points |
|---|---|---|
| Opening bonus | Fastest Finger | 10 |
| Challenge 1 | Closest to 1 second | 10 |
| Challenge 2 | Closest to 2 seconds | 10 |
| Challenge 3 | Closest to 3 seconds | 10 |
| Challenge 4 | Randomly selected contestant's choice | Variable |
| Challenge 5 | Randomly selected remaining contestant's choice | Variable |
| Challenge 6 | Final remaining contestant's choice | Variable |
| Challenge 7 | Host's choice | Variable |

All three contestants participate throughout.

Maximum possible individual round score: 160 points.

The first half introduces the mechanics through short, accessible challenges.

The second half introduces player-selected targets and higher stakes.

# 2. Animated Rules Introduction

Begin with the established animated rules introduction, consistent with the other games.

Introduce the core stopwatch mechanic:

- A target time will be announced.
- Contestants control their own hidden stopwatch using their phones.
- They decide when to start and stop.
- Once started, the stopwatch continues running until they stop it themselves.
- They cannot see their elapsed time.
- Stopping pauses the accumulated time.
- Resuming adds more time to their existing total.
- They cannot reset the stopwatch or remove accumulated time.
- Once satisfied, they stop the stopwatch and lock in their time.
- The contestant closest to the target wins the available points.

Keep the explanation concise, visually engaging and immediately understandable.

Do not reveal the higher-stakes second half yet. That should come as a surprise after the three introductory stopwatch challenges.

As with the existing games, the host introduces the round and controls progression from the rules screen.

# 3. Opening Bonus — Fastest Finger

After the stopwatch rules introduction, deliver an unexpected transition along the lines of:

**Before we begin, let's test your reaction time.**

Explain that contestants' phones will turn red.

When their screen turns green, they must tap it immediately.

## Contestant experience

- The phone displays a large red waiting screen.
- Use a subtle pulsating READY message or equivalent visual treatment.
- Make the interactive touch area as large as practically possible.
- Contestants focus on their own phones.
- After a randomly selected delay of between five and ten seconds, the screen turns green.
- The green state clearly communicates GO.
- The contestant taps the screen once.
- Record their reaction time.
- Further taps have no effect.

There must be a minimum of five seconds between the waiting state becoming active and the green signal appearing.

Do not provide a countdown, ticking sound or visual cue that allows contestants to anticipate the transition.

The TV must not give contestants an earlier GO signal than their phones.

## False starts

Pressing the screen before the green signal immediately disqualifies that contestant from the current reaction attempt.

Their phone should display a clear private FALSE START message.

Suggested presentation:

**FALSE START!**

Too eager.

Disqualified.

Requirements:

- The challenge continues normally for the remaining eligible contestants.
- No individual retry.
- No points deduction.
- Do not publicly announce a false start whilst other contestants are still waiting for the green signal.
- Do not reveal other contestants' reaction results prematurely.
- Include false starts in the final public results presentation.

If all three contestants false-start, restart the reaction challenge with a newly randomised five-to-ten-second waiting period.

The host must retain a sensible recovery or skip control to prevent the game becoming trapped in repeated false starts or technical difficulties.

## Reaction scoring

The fastest valid reaction earns 10 points.

If two contestants genuinely tie for the fastest valid reaction, both receive 10 points.

If all three genuinely tie, all three receive 10 points.

Invalid or missing reactions receive zero points.

## Bonus House Rule privilege

The Fastest Finger winner also earns the opportunity to introduce a House Rule.

This is an additional House Rule opportunity, independent of the normal privilege awarded to the overall Perfect Timing round winner.

Reuse the established House Rule creation, announcement, replacement, decline and defer mechanics.

The existing maximum of three active ordinary House Rules remains unchanged.

The permanent Headmaster Rule remains separate.

If multiple contestants genuinely tie for the fastest valid reaction:

- All tied contestants retain their 10-point award.
- Run a reaction-time tie-breaker between only the tied contestants to determine the single House Rule privilege.
- The tie-breaker awards no additional points.
- Apply the same false-start rules.
- If necessary, repeat only to resolve the privilege.
- Retain host recovery controls.

There must only be one House Rule opportunity awarded for the reaction bonus.

## Reaction results presentation

Create an entertaining reaction-time results presentation showing:

- Contestant names and profile imagery.
- Recorded reaction times in milliseconds.
- Premature or invalid attempts.
- The fastest contestant or tied winners.
- The 10 points awarded.
- The additional House Rule privilege.

Use appropriate animations, suspense and sound effects.

Resolve the bonus House Rule opportunity through the existing infrastructure before proceeding into the first stopwatch challenge, unless the winner chooses an existing defer option.

The host manually controls progression.

# 4. Core Stopwatch Mechanic

Each contestant has one independent, cumulative stopwatch per challenge.

The elapsed time is completely hidden from them.

## Initial state

Once the challenge opens:

- Display the target time and available points.
- Provide a prominent Start control.
- Contestants start whenever they personally feel ready.
- They do not need to start simultaneously.

## Running state

When a contestant starts their stopwatch:

- Begin measuring elapsed time.
- Provide an immediate, short local confirmation beep.
- Change the main control to Stop.
- Never display the elapsed time.

The contestant counts or estimates time in their head.

The stopwatch continues running until they deliberately press Stop.

It must not automatically stop when the target is reached.

## Paused state

When a contestant presses Stop:

- Pause their accumulated elapsed time.
- Provide clear confirmation that the stopwatch has stopped.
- Offer Resume and Lock In controls.

If the contestant believes they stopped too early, they can resume their stopwatch.

Resuming must continue from their existing accumulated time, not restart from zero.

Example:

- First running interval: 7.5 seconds.
- Contestant pauses.
- Second running interval: 2.3 seconds.
- Total accumulated time: 9.8 seconds.

Time spent paused does not contribute.

Contestants can pause and resume as many times as they like.

There is no reset, replacement attempt or ability to subtract time during a normal challenge.

This psychological element is intentional.

A contestant might have stopped at exactly the right time, second-guess themselves, add more time and consequently lose.

## Locking in

Contestants must stop their stopwatch before locking in.

Once locked:

- Their accumulated time is final.
- They cannot resume or edit it.
- Their actual time remains concealed.
- Their phone displays a clear waiting-for-results state.

Do not expose other contestants' stopwatch statuses, start times, stop times or elapsed times on their phones.

Avoid rhythmic animations, ticking sounds, progress indicators, countdowns or other unintended timing aids.

Start, stop and resume confirmation sounds should be short and local to the relevant contestant's phone.

Do not play these individual confirmation sounds through the TV.

# 5. Introductory Stopwatch Challenges

Run the following three challenges individually.

| Challenge | Target time | Winner's points |
|---|---|---|
| 1 | 1 second | 10 |
| 2 | 2 seconds | 10 |
| 3 | 3 seconds | 10 |

## Challenge flow

1. Introduce the target time on the TV.
2. Briefly remind contestants what they are attempting.
3. Open the stopwatch controls.
4. Allow contestants to start, pause, resume and lock in independently.
5. Wait until all contestants have locked in.
6. Clearly communicate that all contestants are ready for the reveal.
7. Enable the host's Reveal Results control.
8. Present the animated stopwatch results.
9. Identify the winner and award points.
10. Hold the results presentation until the host presses Next.

For the first challenge, suggested wording:

"Your first target is ONE SECOND. Start your stopwatch whenever you're ready and stop it when you believe one second has passed. Once you're happy, lock it in."

Subsequent challenges should require less explanation because contestants already understand the mechanic.

Do not combine these challenges into one screen.

Do not automatically progress between challenges.

Each should feel like its own small competitive event, with a satisfying introduction and reveal.

# 6. Signature Television Results Reveal

The stopwatch results reveal is the signature entertainment moment of Perfect Timing.

Once everyone has locked in, the host chooses when to reveal their results.

The TV should clearly communicate that all contestants have locked in and the results are ready.

Suggested presentation:

- Display three large stopwatches associated with the contestants' names, colours and profile imagery.
- Build suspense before beginning the reveal.
- Animate all three stopwatches counting upwards simultaneously from zero.
- Each stopwatch stops at that contestant's submitted accumulated time.
- Clearly communicate the target time.
- Introduce a satisfying visual or audio moment as the clocks reach the target.
- Reveal how far each contestant was from the target.
- Identify and celebrate the winner or tied winners.
- Clearly display the points awarded.

Example:

Target: 10 seconds.

- Alise's stopwatch stops at 9.87 seconds.
- Keisha's stopwatch stops at 10.42 seconds.
- Keira's stopwatch stops at 8.91 seconds.

The respective absolute differences are 0.13, 0.42 and 1.09 seconds.

Alise wins.

The results must accurately represent the contestants' submitted measurements.

Watching the clocks approach the target should create genuine suspense, particularly when two contestants are extremely close.

## Creative freedom

You have complete creative freedom over how the reveal is delivered.

Real-time playback of the entire accumulated duration is not mandatory if a more entertaining presentation can preserve the tension around the target time.

For longer targets or substantial overshoots, use sensible animation pacing so the reveal does not become tedious.

The essential requirements are:

- Accurate submitted times.
- Clearly understandable comparison against the target.
- Suspense.
- A satisfying winner reveal.
- Visible points awarded.

Once the reveal is complete, the winner and points should remain visible on the same results presentation until the host presses Next.

Do not require the host to navigate through unnecessary intermediate confirmation or scoring screens.

# 7. Act II — Let's Up the Odds

After the third introductory stopwatch challenge, introduce a dramatic escalation.

Suggested title:

**LET'S UP THE ODDS.**

Or:

**LET'S UP THE ANTE.**

The contestants have been playing for fixed rewards of 10 points.

Now they will determine the stakes themselves.

Explain:

"Each of you will now choose a target time between 1 and 30 seconds. But choose carefully, because the time you select also determines the number of points available to win."

"Your opponents could be the ones who win those points."

The chosen number is not a wager or deduction from their existing score.

It determines both the target duration and the reward available for that challenge.

## Private number submissions

Prompt all three contestants simultaneously to submit their chosen target time on their phones.

Requirements:

- Minimum permitted value: 1 second.
- Maximum permitted value: 30 seconds.
- Decimal values are permitted.
- Support up to two decimal places.
- The selected duration remains exact.
- The available points are rounded upwards to the nearest whole number.

Examples:

| Selected target | Points available |
|---|---|
| 1 second | 1 |
| 7 seconds | 7 |
| 12.25 seconds | 13 |
| 26.59 seconds | 27 |
| 30 seconds | 30 |

For clarity, 26.59 seconds means 26 seconds and 590 milliseconds.

The phone should clearly preview the target duration and the resulting points available before submission.

Allow contestants to consider their choices without a countdown or compulsory submission timer.

Once submitted:

- Their choice is locked.
- They cannot change it.
- Other contestants cannot see their number.
- The host cannot see their number.
- Their number remains confidential until their challenge is announced.

## TV waiting presentation

Whilst contestants choose their numbers, the TV should display an engaging waiting screen.

Show which contestants have submitted their choices and which contestants are still being waited on.

Do not reveal submitted target values.

Once all required selections are locked, clearly communicate that the higher-stakes challenges are ready.

The host presses Continue when ready.

## Host number selection

The host must also have the opportunity to submit a target number.

Provide a corresponding control on the host panel.

The host follows the same permitted range and decimal rules as the contestants.

My intended selection is 30 seconds, but do not hardcode this as the only available option.

A default of 30 seconds is acceptable, provided I can change and lock in my own number.

The host should be able to submit this during the same selection phase as the contestants.

The host's number remains concealed from contestants until the final challenge.

# 8. Randomised Higher-Stakes Challenge Order

After all four target numbers have been submitted, the application determines the contestant challenge order randomly.

This order must remain concealed from everyone, including the host.

Requirements:

- Randomise the three contestant-selected targets without replacement.
- Persist the selected order so refreshing or reconnecting cannot reshuffle it.
- Every contestant's submitted target must be played exactly once.
- The host's target is always played last.
- Do not allow the host to select which contestant's target comes next.
- Do not expose upcoming targets or the remaining order to the host.

The surprise is part of the experience.

The host should simply press Next and the application handles the selection and reveal.

# 9. Four Higher-Stakes Challenges

Conduct three randomly ordered contestant-selected challenges, followed by the Host's Special.

## Challenge announcement

When the host presses Next, automatically reveal the next selected contestant and their target.

For example:

**KEISHA'S CHOICE**

Keisha has decided you're playing for...

**27 POINTS**

Your target:

**26.59 SECONDS**

Ready when you are.

Use a dramatic announcement and target reveal, with the contestant's existing identity and imagery where appropriate.

You have creative freedom over the animation and reveal sequence.

All three contestants participate, including the person who selected the target.

The selecting contestant receives no special advantage or additional reward.

## Gameplay

Reuse the exact same hidden cumulative stopwatch mechanics from the introductory challenges:

- Independent starts.
- Hidden elapsed times.
- Pause and resume.
- No reset.
- Final lock-in.
- Host-controlled results reveal.
- Animated stopwatch presentation.
- Automatic scoring.
- Host-controlled progression.

## Simplified host flow

The host should not need to manually select contestants, calculate rewards or administer the results.

The intended interaction is:

1. Press Next.
2. The application reveals the selected contestant and their target.
3. Contestants receive their stopwatch controls and complete their attempts.
4. The TV and host panel clearly communicate when everyone has locked in.
5. The host presses Reveal Results.
6. The animated results presentation identifies the winner and displays the points awarded.
7. The presentation holds.
8. The host presses Next.
9. The application automatically reveals the next remaining contestant's challenge.

Avoid unnecessary host button presses.

The host must retain control over when competitive attempts become available, but where the announcement and opening can be combined naturally into one action, prefer that approach.

Once all three contestant-selected targets have been played, automatically progress to the Host's Special.

## Host's Special

The final stopwatch challenge uses the host's submitted number.

Give this challenge an appropriately dramatic presentation as the final opportunity to earn points in Perfect Timing.

No additional multiplier or bonus scoring is required.

After this challenge is resolved, progress into the normal round-ending sequence.

# 10. Scoring Rules

All scoring is based on performance, not submission speed.

## Reaction bonus

The lowest valid reaction time wins 10 points.

The winner also receives the additional House Rule privilege.

## Introductory stopwatch challenges

The contestant with the smallest absolute difference from the target earns 10 points.

## Higher-stakes stopwatch challenges

The contestant with the smallest absolute difference from the target earns the selected target value rounded upwards to the nearest whole number.

Example:

Target: 17.25 seconds.

Available reward: 18 points.

| Contestant | Submitted time | Absolute difference | Award |
|---|---|---|---|
| Alise | 17.14s | 0.11s | 18 |
| Keisha | 17.49s | 0.24s | 0 |
| Keira | 17.76s | 0.51s | 0 |

Being early or late is treated equally.

## Ties

Every genuinely tied winner receives the full available points.

Do not split points between tied contestants.

Apply this consistently to all eight competitive opportunities.

Use millisecond precision internally and consistent integer-millisecond comparisons to avoid floating-point discrepancies.

Displayed results must not misleadingly imply a tie when internal measurements differ.

Show sufficient precision to explain the outcome.

## Other scoring requirements

- No second-place rewards.
- No participation points.
- No incorrect-attempt deductions.
- No additional exact-match bonuses.
- No fractional points.
- No betting or wagering deductions.

All awarded points contribute to both the Perfect Timing round score and the overall championship score.

Preserve exactly-once scoring and existing safe recovery and undo conventions.

The maximum possible individual round score is 160 points.

# 11. Host Experience

The host should require minimal administration throughout this game.

Provide clear, context-aware controls for:

- Introducing the game.
- Starting the reaction bonus.
- Progressing past reaction results.
- Resolving the additional House Rule opportunity.
- Opening each stopwatch challenge.
- Revealing stopwatch results once everyone has locked in.
- Progressing to the next challenge.
- Introducing the higher-stakes act.
- Submitting the host's target.
- Automatically progressing through the randomised contestant selections.
- Completing the round.

The host can see whether contestants are ready, running, paused or locked in.

Actual stopwatch measurements should remain concealed from the host until the reveal.

Submitted contestant target numbers and upcoming target order must also remain concealed.

The application calculates winners and points automatically.

Do not introduce unnecessary adjudication or confirmation controls.

There must be no compulsory overall timer for contestants to complete their stopwatch attempts or select their targets.

However, retain sensible host-only recovery controls for an unresponsive contestant, abandoned attempt or genuine technical problem.

Do not silently award points for invalid or missing submissions.

# 12. Television and Contestant Presentation

You have creative freedom over the visual identity of Perfect Timing.

Potential creative motifs include:

- Oversized mechanical stopwatches.
- Precision instruments.
- Bold numerical typography.
- Sweeping stopwatch hands.
- Retro sporting timekeepers.
- Dramatic split-screen reveals.
- Suspenseful music and sound stings.
- Contestant-coloured stopwatch displays.
- A visually distinct high-stakes second act.

These are suggestions, not rigid requirements.

Prioritise:

- Television readability from across the room.
- Large, intuitive phone controls.
- Minimal host interaction.
- A distinctive identity within the overall broadcast package.
- Suspense during results reveals.
- Clear communication of targets and points.
- Entertaining transitions between challenges.

The phone interface must never accidentally assist contestants in measuring elapsed time.

The TV must not display running timers, elapsed time, rhythmic visual cues or individual stopwatch start and stop activity during competitive attempts.

The TV may indicate which contestants have locked in, but must not show measurements or other information that provides a timing advantage.

Once everyone has locked in, timing displays are permitted for the results reveal.

Make the reaction bonus, introductory challenges and higher-stakes act feel like distinct but cohesive parts of the same game.

# 13. Technical Implementation and Fairness

Accurate timing is fundamental to this game.

## Local timing

Use a high-precision monotonic clock on each contestant device, such as performance.now(), to measure reaction times and stopwatch intervals.

Do not calculate reaction or stopwatch durations purely from the time taken for WebSocket messages to travel between the phone and server.

Network latency must not unfairly influence results.

Measure reaction time from the actual locally presented GO state to the contestant's first valid input.

Where practical, synchronise the reaction challenge so contestants receive equivalent conditions.

Confirmation audio must not delay the stopwatch starting or stopping.

## Authoritative game state

The server remains authoritative for:

- Challenge lifecycle.
- Reaction attempt eligibility.
- False-start states.
- Target selection.
- Randomised contestant challenge order.
- Submission eligibility.
- Accepted final measurements.
- Lock-in states.
- Scoring.
- Winner determination.
- House Rule privileges.
- Round progression.

Validate submitted measurements and prevent duplicate scoring, stale submissions or repeated reaction attempts.

Do not overengineer an anti-cheat system for a trusted family game show.

## Persistence and reconnection

Follow the existing show conventions for session recovery.

Preserve:

- Completed stopwatch submissions.
- Valid reaction submissions.
- Locked target selections.
- Randomised challenge order.
- Completed challenge results.
- Awarded points.
- Pending House Rule privileges.

If a device disconnects, reloads, backgrounds or otherwise invalidates an active timing measurement, provide a sensible recovery path rather than fabricating elapsed time.

The host should be able to resolve genuine technical failures.

## Safe-checkpoint integration

Perfect Timing must integrate with the existing public event queue and safe-checkpoint protections.

Do not allow VAR, rule-break announcements, disciplinary cards, emergency meetings, memory challenges or other full-screen interruptions to disrupt an active reaction or stopwatch attempt.

Queue public presentations until an appropriate safe moment.

Existing private reporting and host controls should remain functional wherever compatible.

Do not allow an unrelated overlay to appear at the exact moment a contestant needs to press Stop.

# 14. Rehearsal and Simulated Contestants

Integrate Perfect Timing with the existing rehearsal infrastructure.

Simulated contestants must be able to:

- Participate in the reaction challenge.
- Produce plausible reaction times.
- Produce plausible stopwatch measurements.
- Lock in their attempts.
- Submit valid target selections.
- Participate in all eight competitive opportunities.
- Participate in any necessary tie-breaker.
- Complete the round without requiring three physical phones.

Do not simulate every contestant as perfectly accurate.

Include believable early and late attempts so scoring and results animations can be rehearsed naturally.

Preserve existing manual rehearsal controls and stable contestant identities.

# 15. Show Integration

Perfect Timing takes the former Finish That Lyric position, immediately after Name That Tune.

The enabled lineup becomes:

1. Big Fat Quiz of 2026.
2. Bullshit or Britain.
3. Out of Order.
4. A Shot in the Dark.
5. The Connection.
6. Name That Tune.
7. Perfect Timing.
8. Specialist Subjects.
9. Blind Bet.
10. Back Chat.

Keep existing game identifiers stable wherever practical.

Perfect Timing must have its own unique game identifier and implementation.

Do not overwrite or repurpose the Finish That Lyric engine.

Finish That Lyric remains disabled.

## Round conclusion

After all eight competitive opportunities:

- Calculate the overall Perfect Timing winner.
- Use the existing round winner presentation.
- Award the usual opportunity to introduce, replace or decline a House Rule.
- Integrate with the existing round completion and championship flow.

The normal round winner's House Rule privilege is separate from the Fastest Finger bonus privilege.

A contestant can legitimately earn both.

Move the second overall championship leaderboard to immediately after Perfect Timing, before Specialist Subjects.

## Shared systems

Ensure the additional enabled game integrates correctly with:

- Overall progress and game numbering.
- Rehearsal jump controls.
- Round winners.
- House Rule opportunities.
- Wheel of Chaos opportunities.
- Championship leaderboard scheduling.
- Existing applicable round statistics.
- Existing awards.
- Were You Paying Attention? reference-round progression.
- Session persistence.
- Final championship calculations.

Update hardcoded assumptions about there being nine enabled games where applicable.

For example, if each enabled game carries one Wheel of Chaos opportunity per contestant under the existing rules, the total should now reflect ten enabled games and three contestants.

Integrate Perfect Timing into the existing memory-prop system where appropriate, using the established eligibility and previous-completed-round rules.

Were You Paying Attention? remains host-triggered only.

Do not introduce memory questions that rely on contestants noticing details during active stopwatch attempts.

Do not invent additional awards, powers, statistics or social mechanics specifically for Perfect Timing.

# 16. Implementation Constraints

This is the final planned game addition to the show.

Reuse the established architecture and shared components wherever possible.

- No external media preparation required from me.
- No new dependencies unless genuinely necessary.
- No changes to unrelated game mechanics.
- No test infrastructure redesign.
- No unnecessary architectural changes.
- No speculative additional features.
- Preserve all existing game implementations.
- Preserve existing disciplinary card, Secret Mission, House Rule and VAR functionality.

You have substantial creative freedom over the design and animation of this round.

The mechanics must remain intuitive, accurate and faithful to the agreed experience.

# 17. Verification

Run:

- Typecheck.
- Production build.
- Relevant unit tests.
- Targeted Perfect Timing browser tests.

Verify:

- Reaction delay falls within the intended five-to-ten-second range.
- Premature taps immediately disqualify the relevant contestant.
- False starts do not distract or interrupt remaining contestants.
- All-three-false-start recovery.
- Reaction scoring and ties.
- Additional reaction winner House Rule privilege.
- Reaction tie-breakers do not award additional points.
- Independent stopwatch starts.
- Immediate local confirmation feedback.
- Cumulative pause and resume.
- No reset or subtraction.
- Hidden elapsed times.
- Final lock-in behaviour.
- Accurate absolute-difference calculations.
- Ten-point rewards for all three introductory stopwatch challenges.
- Private target submissions.
- Decimal target support.
- Correct upward rounding of points.
- Host target selection.
- Randomised contestant order without replacement.
- Target order and future numbers concealed from the host and contestants.
- All four higher-stakes challenges.
- Host's target always played last.
- Host-controlled results reveals.
- Full points for tied winners.
- Exactly-once scoring.
- Session recovery.
- Simulated contestants.
- Safe-checkpoint integration.
- Round completion and winner selection.
- Both House Rule opportunities.
- Ten-game lineup and leaderboard placement.

Inspect the presentation at TV, iPad and contestant phone dimensions.

Do not run the full-show browser regression suite for this implementation pass.

# 18. Completion and Handover

Update the relevant project documentation and existing game lineup configuration.

Commit locally and rebuild the rehearsal environment.

Preserve my current rehearsal session wherever compatible.

If the additional enabled game requires a session migration or fresh rehearsal, explain this clearly rather than silently resetting progress.

Do not push to GitHub without explicit permission.

Provide a completion report containing:

- Commit hash.
- Implemented gameplay.
- Creative presentation decisions.
- Test and build results.
- Confirmation of the new ten-game lineup.
- Confirmation of both House Rule opportunities.
- Any session compatibility considerations.
- Anything requiring manual verification.

Perfect Timing should feel like a simple, immediately understandable game that gradually becomes more competitive and theatrical.

The contestants' own perception of time is the entertainment.

This is our final planned game addition.

Make it memorable.

---

## Final amendment — Beat the Host (11 Dec 2026)
- [x] The Host plays Fastest Finger (main) and all seven stopwatch challenges from his desk; +5 to every contestant strictly better than his valid result; invalid/missing/skipped → no bonus; ordinary scoring unchanged (unit + chromium e2e). See `docs/28-final-production-amendments.md` §5. Max individual round score is now 200 (160 + 40).
- [x] (12 Dec, presentation only) The Host's TV timer is a **digital chronometer** in his turquoise (benchmark, "Not scored"), centred above the three unchanged analogue stopwatches; "?.??" until the reveal, then his final time and accuracy show **at once** — he never joins the count-up; beaten/unbeaten and the +5 stamps keep their moments. The rules ready card's footnote explains Beat the Host ("his score doesn't count") (chromium + webkit e2e).

## Implementation status (living section — 10 Dec 2026)

Legend: `[x]` verified by automated tests · `[~]` implemented, awaiting physical verification · `[?]` open · `[D]` deferred.
**Automated ≠ physical.** Nothing here has been played on the real phones, iPad or TV yet.

### Where it lives
- Engine: `src/engine/games/perfectTiming/` (`engine.ts`, `content.ts`); shared helpers `src/shared/perfectTiming.ts` (target parsing, points, display precision, reveal timelines — the server uses the same durations to keep reveals "live").
- Content/settings: `content/games/10-perfect-timing.json` (no questions, no media).
- Clients: `src/client/games/perfectTiming/` (`PtTv.tsx` incl. the rules ready card, `PtHost.tsx`, `PtPlay.tsx`, `pt.css`); demo `pt` in `src/client/games/demos/demos.tsx` (4 steps — stopwatch only; the reaction test and Act II stay a surprise).
- Lineup (final amendment, 10 Dec — `docs/21-final-amendment.md`): index **7**, display **Game 8**, **opening Act III** (after Name That Tune and the second leaderboard). No scheduled leaderboard follows Perfect Timing any more (supersedes the brief's "Move the second overall championship leaderboard to immediately after Perfect Timing"). Its internal LET'S UP THE ODDS escalation is unchanged.
- Tests: `tests/unit/perfectTiming.test.ts` (21), `tests/e2e/perfectTiming.spec.ts` (Chromium + WebKit, screenshots `test-screens/pt-*`).

### Gameplay
- [x] Eight opportunities in order: Fastest Finger → 1 s / 2 s / 3 s (10 each) → LET'S UP THE ODDS → three contestant targets in a secret random order → the Host's Special last. Maximum 160.
- [x] Fastest Finger: the server picks GO 5–10 s after arming (persisted); each phone turns green at max(server GO, its own red + 5 s) — never sooner than 5 s, no countdown/cue; the TV never shows GO. Reaction measured on the phone (performance.now(), pointerdown, from the painted green frame). Early tap = private FALSE START (no retry, no deduction); a "valid" tap that reaches the server >1 s before GO is treated as a false start. Everyone false-started → shown, then the Host runs it again (new random wait). Fastest valid wins 10; ties all score 10.
- [x] Bonus House Rule: one privilege for the Fastest Finger (ordinary privilege flow: write / approve / edit / revise / reject / decline / replace when full; "Continue — X can write it later" defers it). Ties: tie-breaker between the tied only (no points, repeatable, same false-start rules); Host recovery "Draw at random". Written mid-game only during its moment (`GameModule.ruleWindow`), server-checked.
- [x] Hidden cumulative stopwatch: independent starts; Stop pauses; Resume adds to the banked time; no reset/subtraction (server refuses a smaller total); must be started before Lock In; locked = final. Local start/stop/lock beeps (phone only, after the time is captured). Nothing shows elapsed time; no rhythmic animation while running.
- [x] Scoring: integer ms, |time − target|; early = late; ties all score in full; no second place / participation / deductions / exact bonus. Exactly once (`ctx.award` keys `perfect-timing:ff:<id>`, `perfect-timing:c<n>:<id>`); reveals are undoable.
- [x] Act II targets: 1–30 s, up to two decimals (keypad on the phone with a live "= N points" preview), exact target, points = ceil. Private to the chooser; the Host enters and locks their own (default 30). Contestant order drawn once all four are in, persisted, never in any view; every target played once; Host's last.
- [x] One-button host flow: Next opens each challenge (target announcement, then the stopwatches unlock at an absolute time); Reveal Results once all have locked; Next. Round end: ROUND COMPLETE → the ordinary round-winner privilege (separate from the bonus — both can go to one person).
- [x] Recovery (Host only): rerun / close a reaction test (no tap = no score), draw a stuck tie, skip the bonus; restart one contestant's stopwatch (phone failure) or mark No attempt (no points); enter a target for an unresponsive phone.
- [x] Privacy (unit + wire checks): GO only to the waiting phone; reaction results private until everyone is in (host sees "in"/"waiting" only); stopwatch status host-only, TV/phones see "locked" only; no measurement anywhere before the reveal; targets and order server-only until played.
- [x] Safe checkpoints: `live()` covers a reaction test until all are in, a challenge from its announcement until all have locked, and every reveal; Perfect Timing is a no-interrupt game (priority overlays wait); reveals / arming / Next are refused while anything is on the TV (`GameModule.needsClearTv`).
- [x] Reload/background: a paused watch resumes from its banked time; leaving the page mid-run stops it at that moment (honest time kept); if that report never arrived the phone says "interrupted" and offers to carry on from the last stop — never invented time.
- [x] Simulated contestants: reactions 190–420 ms with ~7 % false starts; stopwatches mostly ±12 %, sometimes ±40 %; Act II targets 1–30 s; complete all eight opportunities (unit test).
- [x] Memory props: title/demo/ready props for Perfect Timing (banana / ON THE DOT / giraffe); none during attempts. Night in Numbers counts the reaction test once and each challenge opened.

### Creative decisions (delegated)
- Retro sporting timekeeper: charcoal timing board, cream stopwatch faces in contestant-coloured cases, signal orange + LCD yellow; Act II turns the board oxblood and gold.
- Reveal: three stopwatches count up together; far from the target they run fast, the 2.5 s either side of the target play in REAL time (a 1–3 s target plays entirely in real time), a long overshoot runs fast again; "TARGET ✓" as the clocks pass it; then early/late differences, the winner's case turns gold with "+N". Two decimals unless that would fake a tie (then three).
- Reaction results: lanes revealed slowest-first (false starts stamped), fastest last with "+10 · 🏛 House Rule".
- Talking points for the Host in `content/show/production.json`; a suspense bed only while targets are chosen (never during a test or an attempt).

### Needs the real kit
- [~] Tap latency and the green switch on real iPhones (Safari), screen brightness for red/green, phones on silent (the beeps then won't play).
- [~] TV readability of the dials from the sofa; reveal pacing; the Host's flow on the iPad.
- [?] Whether contestants may count aloud is not specified — the Host's call on the night.
