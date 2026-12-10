# Final Game Implementation — OUTLASTED & Final Show Running Order

Implement OUTLASTED as the final new competitive game for The Big Fam Quiz of the Year 2026.

This implementation also establishes the final eleven-game running order, incorporating both Outlasted and Perfect Timing into Act II.

Perfect Timing has its own previously supplied implementation specification. Preserve its agreed mechanics and implementation. Do not redesign or unnecessarily reimplement it.

Everything else in the game show should remain substantially unchanged.

# 1. Creative Direction

You have consistently delivered phenomenal visual design throughout this project.

The mechanics in this specification are locked. However, suggested wording, layouts, animations, transitions and visual concepts are recommendations rather than rigid design requirements.

If you have a better presentation idea that preserves the intended gameplay experience, use your judgement.

OUTLASTED should feel like a fast-paced, professionally produced elimination game show.

The entertainment comes from the contestants trying to anticipate the host's answer and deliberately avoid it.

The gameplay should be extremely simple, with minimal administration and rapid progression between categories.

Target duration: approximately ten minutes, although this is not a compulsory time limit.

No additional external media preparation is required from me.

# 2. Final Show Running Order

The show retains its existing three acts and their existing titles.

The final running order is as follows.

## ACT I — QUESTIONABLE BEGINNINGS

1. Big Fat Quiz of 2026
2. Bullshit or Britain
3. Out of Order

After Out of Order, complete the normal round-ending sequence and present the first overall championship leaderboard.

Retain the existing optional intermission and transition into Act II.

## ACT II — THINGS GET PERSONAL

4. A Shot in the Dark
5. The Connection
6. Outlasted
7. Name That Tune
8. Perfect Timing

Both Outlasted and Perfect Timing belong to Act II.

Outlasted must occur immediately after The Connection and before Name That Tune.

Perfect Timing must occur immediately after Name That Tune and conclude Act II.

After Perfect Timing, complete the normal round-ending sequence and present the second overall championship leaderboard.

Retain the existing optional intermission and transition into Act III.

Do not display an additional overall championship leaderboard after Outlasted or Name That Tune.

## ACT III — NO WAY BACK

9. Specialist Subjects
10. Blind Bet
11. Back Chat

After Back Chat, retain the existing closing sequence:

- Awards Ceremony.
- Declassified.
- Night in Numbers.
- Grand Finale.
- Final championship standings and winner presentation.
- Closing credits.

Do not introduce an additional overall leaderboard before the Grand Finale that could spoil the championship outcome.

## Running order implementation

The numbers above represent the final presentation order.

Preserve existing internal game identifiers wherever possible.

Do not unnecessarily rename, restructure or replace existing game engines.

Outlasted and Perfect Timing must each have their own unique game identifier.

Finish That Lyric remains preserved in the codebase but disabled in both rehearsal and live modes.

The final show contains eleven enabled competitive games.

# 3. OUTLASTED — Core Concept

The host is actively competing against the contestants.

Every participating contestant and the host privately submits an answer to the same category.

The contestants' objective is simple:

**DO NOT SAY THE SAME THING AS THE HOST.**

Anyone who submits the same answer as the host is eliminated from the current heat.

Anyone who submits a valid, different answer survives.

Contestants are allowed to submit the same answer as each other. This has no negative consequence unless their answer also matches the host.

The objective is to become the last contestant standing.

The host does not participate in championship scoring.

# 4. Game Structure

Outlasted consists of four independent elimination heats.

At the beginning of every heat, all three contestants are reinstated.

Each heat follows an escalating difficulty structure:

| Category position | Difficulty |
|---|---|
| 1 | Easy |
| 2 | Easy |
| 3 | Medium |
| 4 | Medium |
| 5 | Hard |
| 6 | Hard |
| 7 | Brutal |
| 8 | Brutal |
| 9 onwards | Sudden Death — 50/50 |

The difficulty progression reduces the number of possible answers rather than increasing the obscurity of the required knowledge.

Contestants should generally be able to think of a valid answer quickly.

The difficulty comes from avoiding the host's answer.

## Early heat completion

A heat ends immediately once exactly one contestant remains.

There is no requirement to complete every difficulty stage.

For example, if two contestants are eliminated during the first Easy category, the remaining contestant wins the heat immediately.

Unused categories remain available for subsequent heats.

## Previously eliminated contestants

Once a contestant has been eliminated, they do not participate in subsequent categories within that heat.

They remain eliminated until the next heat begins.

Their phone should clearly communicate that they are out and waiting for the next heat.

They should still have access to existing applicable social and show controls without being able to submit competitive answers.

# 5. Rules Introduction

Use the established game title and animated rules explanation infrastructure.

The rules should be extremely concise.

Suggested explanation:

"You'll all be given the same category, including me."

"Submit your answer privately."

"There's only one rule: don't say the same thing as the host."

"If your answer matches mine, you're out."

"Every category you survive earns you five points."

"Be the last contestant standing and you'll earn a victory bonus."

Briefly explain the escalating difficulty, four heats and Sudden Death mechanics.

Communicate the reduced victory bonus following a total wipeout and that 50/50 categories do not award additional survival points.

Use whatever animated demonstration you consider most effective.

The demonstration must not expose actual future categories from the competitive content bank.

The host manually starts the game when ready.

# 6. Category Presentation and Private Submissions

When the host starts the game, present the first category immediately.

The TV should prominently display:

- Current heat number.
- Current difficulty.
- Category.
- Which contestants remain alive.
- Submission readiness.

Every active contestant receives the category and a text input on their phone.

The host receives the same category and a corresponding private text input on the host panel.

The host submits an answer just like the contestants.

## Submission requirements

- Everyone submits independently.
- Answers remain private.
- Contestants cannot see the host's answer.
- Contestants cannot see one another's answers.
- The host cannot see any contestant answers before the public reveal.
- Do not leak answers through role-specific state, reconnect hydration or other client messages.
- Once an answer is locked in, it cannot be edited.
- Prevent empty or whitespace-only submissions.
- No compulsory submission countdown.

The TV should show clearly who has locked in and who is still thinking.

The host panel should do the same without exposing answer contents.

Once all active contestants and the host have submitted, enable the Reveal Answers control.

No further manual confirmation should be necessary.

# 7. Signature Answer Reveal

The reveal order is important.

**Contestant answers must always appear before the host's answer.**

## Reveal sequence

When the host presses Reveal:

1. All active contestant answers appear on the TV together.
2. Hold for a very brief moment of suspense.
3. Reveal the host's answer.
4. Simultaneously communicate which contestants survived and which were eliminated.
5. Surviving contestants receive green treatment.
6. Eliminated contestants receive red treatment.
7. Display any provisional survival points and the resulting heat outcome where appropriate.
8. Hold the results until the host advances.

The host should not need to reveal contestants individually.

One press triggers the entire sequence.

For example:

Category: Name a chocolate bar.

Contestants:

- Alise: Twix
- Keisha: Mars
- Keira: Snickers

The host's answer appears shortly afterwards:

TWIX.

Alise turns red.

Keisha and Keira turn green.

The result is immediately understandable.

Use satisfying sounds, typography, contestant imagery and appropriate elimination effects, but keep the reveal short.

The game should move quickly rather than feel like a prolonged ceremony after every category.

# 8. Automatic Answer Matching

The game automatically determines whether each contestant's answer matches the host's answer.

It must not rely exclusively on exact string equality.

Implement sensible normalisation and conservative matching.

Handle:

- Capitalisation.
- Leading and trailing whitespace.
- Repeated spaces.
- Punctuation.
- Apostrophes.
- Accents and diacritics.
- Common abbreviations.
- Known aliases.
- Obvious minor spelling mistakes.

Examples:

- McDonald's and McDonalds should match.
- McDonald's and Maccies should match.
- Beyoncé and Beyonce should match.
- United States, USA and America should match in an appropriate country category.
- Kim and Kim Kardashian should match in the Kardashian-Jenner sisters category.
- Choclate and Chocolate should match where appropriate.

However, avoid aggressive fuzzy matching that incorrectly treats different valid answers as identical.

For example:

- Chris Brown and Chris Rock must remain different.
- Kendall and Kylie must remain different.
- Coca-Cola and Pepsi must remain different.

## Category-specific validation

For categories with a finite set of possible answers, include canonical accepted answers and reasonable aliases in the content configuration.

For broader categories, use conservative matching and rely on the host's ability to correct invalid or ambiguous answers.

Do not introduce an external AI dependency or unnecessarily complex answer-validation architecture.

A trusted family game show does not require a perfect universal semantic matching engine.

The host must also submit a valid answer.

If the host submits something invalid or a genuine technical issue occurs, provide a simple recovery path rather than unfairly eliminating contestants.

# 9. Instant Host Overrides

This must be extremely quick and intuitive.

After the public reveal, the host can overturn the automatic outcome for any contestant who participated in that category.

For example:

Category: Name a country.

Host: France.

- Alise: Spain — SAFE.
- Keisha: Franse — OUT.
- Keira: Penguin — SAFE.

The host can immediately mark Keira as OUT because Penguin is not a valid country.

Alternatively, the host can restore a contestant incorrectly eliminated by automatic matching.

## Host controls

Provide a simple X or tick beside each participating contestant.

The control should toggle their outcome between SAFE and OUT.

Requirements:

- One tap.
- Immediate state update.
- Immediate green/red status change on the TV.
- No confirmation dialogue.
- No VAR sequence.
- No additional full-screen animation.
- No unnecessary sound effects or interruptions.
- No separate adjudication screen.

Only contestants who were active at the beginning of the current category may have their outcome changed.

Previously eliminated contestants cannot be reinstated through a later category's override controls.

## Finalising decisions

Automatic outcomes remain provisional until the host presses Next or the equivalent contextual progression action.

Do not irrevocably award points, eliminate contestants or finalise a heat winner before the host has had an opportunity to correct the outcome.

If an override changes the outcome from a heat victory to multiple survivors, the application should correctly update the next available action.

Once the host advances:

- Commit the corrected outcomes.
- Award the appropriate points exactly once.
- Finalise eliminations.
- Determine the next category, Sudden Death or heat winner.

Do not require an additional Confirm Results button if the existing Next action can handle finalisation.

# 10. Total Wipeout

If every contestant who was active at the beginning of a category is eliminated simultaneously, trigger a TOTAL WIPEOUT.

This applies whether three contestants or two contestants remain.

Examples:

- All three contestants match the host during an Easy category.
- Two contestants remain during a Hard category and both match the host.
- All remaining contestants choose the same option as the host during Sudden Death.

## Wipeout recovery

Restore only those contestants who were alive immediately before the wipeout.

Do not restore contestants eliminated in earlier categories.

If the wipeout occurred during a regular category, immediately transition into Sudden Death.

Do not replay the regular category.

Do not draw a replacement category from the same difficulty.

Do not resume the original difficulty progression afterwards.

Suggested TV presentation:

**TOTAL WIPEOUT!**

**Nobody survived. We're going straight to Sudden Death.**

Use your creative judgement regarding the presentation, keeping it relatively brief.

No survival points are awarded for a wipeout.

All previously earned survival points remain intact.

## Reduced victory bonus

A total wipeout permanently reduces the victory bonus for that particular heat from 20 points to 10 points.

The contestants have technically been eliminated and are receiving a second chance.

The reduced bonus remains in effect throughout the rest of that heat, even if further wipeouts occur.

The reduced bonus does not carry over into subsequent heats.

# 11. Sudden Death — 50/50

Sudden Death occurs under either of the following conditions:

- Multiple contestants survive all eight regular categories.
- All remaining contestants are eliminated simultaneously at any stage.

Once Sudden Death begins, the heat never returns to regular categories.

## Gameplay

Instead of free-text categories, present two selectable options.

For example:

HEADS or TAILS.

NIKE or ADIDAS.

BEYONCÉ or RIHANNA.

The host and remaining contestants privately select one option each.

Their selections remain concealed until everyone has locked in.

Use large, intuitive selection controls on the phones and host panel.

Retain the same reveal order:

1. Contestants' selections.
2. Brief suspense.
3. Host's selection.
4. Simultaneous elimination decisions.

Contestants selecting the same option as the host are eliminated.

Contestants selecting the other option survive.

## Sudden Death continuation

- If exactly one contestant survives, they win the heat.
- If multiple contestants survive, present another 50/50.
- If nobody survives, restore only the contestants who entered that category and present another 50/50.

Continue until exactly one contestant remains.

There is no shared heat victory or draw.

No arbitrary winner selection.

The host retains sensible technical recovery controls if needed.

## Sudden Death scoring

Surviving a 50/50 category does not award additional survival points.

This prevents a prolonged Sudden Death sequence from artificially inflating scores.

If Sudden Death was reached naturally after surviving all eight regular categories, the heat winner receives the normal 20-point victory bonus.

However, if a total wipeout occurs at any point during that heat, including during standard Sudden Death, the eventual winner receives only 10 bonus points.

# 12. Scoring

All Outlasted points contribute to both the current round and overall championship.

## Regular category survival

Each contestant who survives an Easy, Medium, Hard or Brutal category earns five points.

This includes the regular category that determines the heat winner.

Eliminated contestants receive zero points for that category.

A total wipeout awards zero survival points.

## Heat victory

| Outcome | Points |
|---|---:|
| Survive a regular category | +5 |
| Eliminated | 0 |
| Total wipeout | 0 |
| Survive a 50/50 category | 0 |
| Heat victory without a wipeout | +20 |
| Heat victory following any wipeout | +10 |

There are four heats.

Maximum possible individual score per heat: 60 points.

Maximum possible individual score across the game: 240 points.

No deductions or additional accuracy bonuses.

## Scoring example

All contestants survive Easy 1 and Easy 2.

They each earn 10 points.

Keisha is eliminated during Medium 1.

Alise and Keira each earn another five points.

Both survive Medium 2 and receive another five points.

Alise is eliminated during Hard 1.

Keira survives and receives another five points, plus the 20-point heat victory bonus.

Final heat scores:

- Alise: 20 points.
- Keisha: 10 points.
- Keira: 45 points.

If the heat had instead involved a total wipeout, the eventual winner's victory bonus would be reduced to 10 points.

Previously earned survival points would remain unchanged.

## Scoring integrity

Apply scoring exactly once.

Prevent duplicate awards when:

- The host presses a control repeatedly.
- A screen reloads.
- A contestant reconnects.
- An animation is replayed.
- A saved session is restored.

Do not award provisional outcomes before host advancement.

# 13. Final Locked Category Bank

Use the following exact content bank.

There are 32 regular categories and 20 Sudden Death pairs.

The regular category bank must not require additional content preparation from me.

## Easy — 8 categories

| ID | Category |
|---|---|
| E01 | Name a fast food restaurant. |
| E02 | Name a chocolate bar. |
| E03 | Name a clothing brand. |
| E04 | Name a breed of dog. |
| E05 | Name a pizza topping. |
| E06 | Name a fruit. |
| E07 | Name a car manufacturer. |
| E08 | Name a female singer. |

## Medium — 8 categories

| ID | Category |
|---|---|
| M01 | Name a country beginning with S. |
| M02 | Name a celebrity called Chris. |
| M03 | Name a flavour of Walkers crisps. |
| M04 | Name a British supermarket. |
| M05 | Name a Disney princess. |
| M06 | Name a London Underground line. |
| M07 | Name a month with 31 days. |
| M08 | Name a zodiac sign. |

## Hard — 8 categories

| ID | Category |
|---|---|
| H01 | Name a member of the Spice Girls. |
| H02 | Name a vowel. |
| H03 | Name one of the six main characters from Friends. |
| H04 | Name a day of the week. |
| H05 | Name one of the seven continents. |
| H06 | Name a colour of the rainbow. |
| H07 | Name an ocean. |
| H08 | Name a Kardashian-Jenner sister. |

## Brutal — 8 categories

| ID | Category |
|---|---|
| B01 | Name a colour on the Jamaican flag. |
| B02 | Name a season of the year. |
| B03 | Name a medal awarded at the Olympics. |
| B04 | Name a country within the United Kingdom. |
| B05 | Name a standard playing card suit. |
| B06 | Name one of the four main compass directions. |
| B07 | Name a colour on the French flag. |
| B08 | Name a traffic light colour. |

## Sudden Death — 20 binary pairs

| ID | Option A | Option B |
|---|---|---|
| SD01 | Heads | Tails |
| SD02 | Nike | Adidas |
| SD03 | Beyoncé | Rihanna |
| SD04 | Ant | Dec |
| SD05 | Salt | Pepper |
| SD06 | Mario | Luigi |
| SD07 | Apple | Samsung |
| SD08 | Tea | Coffee |
| SD09 | Summer | Winter |
| SD10 | Sweet | Savoury |
| SD11 | Left | Right |
| SD12 | Sun | Moon |
| SD13 | Coca-Cola | Pepsi |
| SD14 | Odd | Even |
| SD15 | Cats | Dogs |
| SD16 | EastEnders | Coronation Street |
| SD17 | Marvel | DC |
| SD18 | McDonald's | Burger King |
| SD19 | Love | Money |
| SD20 | True | False |

## Category selection

Randomly select categories from their applicable difficulty tiers.

Do not reuse regular categories within the same Outlasted round.

Persist category usage and ordering across reconnects and recovery.

Unused categories from early-ending heats remain available.

Because there are four heats and no more than two regular categories per difficulty per heat, eight categories per difficulty is sufficient.

Total wipeouts transition directly into Sudden Death and therefore require no additional regular reserve categories.

The Sudden Death bank may be shuffled and reused if exhausted.

Avoid immediate repeats wherever practical.

# 14. Heat Conclusion

When exactly one contestant remains, celebrate them as the heat winner.

Clearly communicate:

- Winner's name and imagery.
- Victory bonus.
- Whether the victory bonus was reduced following a total wipeout.

The heat celebration should be satisfying but relatively short.

Do not unnecessarily display the full round standings after every heat.

Hold until the host presses Next Heat.

The next heat reinstates all three contestants and resets:

- Heat-specific elimination states.
- Difficulty progression.
- Wipeout status.
- Reduced victory bonus status.

Preserve accumulated round and championship scores.

After Heat 4, progress into the normal round-ending sequence.

# 15. Host Experience

The host should primarily be performing three actions:

1. Submitting their own answer.
2. Revealing answers.
3. Advancing to the next category.

The intended flow is:

Start Game → Submit Answer → Everyone Locked → Reveal → Optional Override → Next Category.

The next category should immediately open the relevant answer inputs.

Avoid separate buttons for:

- Opening submissions.
- Revealing individual contestants.
- Calculating results.
- Confirming automatic eliminations.
- Manually selecting the next category.

The application handles these automatically.

The host retains control over pacing through Reveal and Next.

During exceptional outcomes, the primary action can become Next Heat, Begin Sudden Death or Complete Round as appropriate.

Do not crowd the host panel with unnecessary controls.

# 16. Contestant and Television Experience

You have creative freedom over the visual identity.

OUTLASTED is a survival and elimination game.

Potential directions include:

- Dramatic contestant portraits.
- Survivor status indicators.
- Red elimination treatments.
- Green survival treatments.
- Increasingly intense difficulty tiers.
- Dramatic TOTAL WIPEOUT sequences.
- Distinctive Sudden Death styling.
- A strong, recognisable OUTLASTED title sequence.

These are suggestions, not mandatory visual requirements.

Prioritise:

- Clear readability from across the room.
- Rapid answer entry.
- Immediate understanding of who remains alive.
- Satisfying answer reveals.
- Distinct difficulty escalation.
- Minimal transition delays.
- Excellent television presentation.
- Intuitive contestant phone controls.

The four heats should feel cohesive without becoming repetitive.

Do not sacrifice the intended fast gameplay for elaborate animations after every category.

# 17. Wheel of Chaos Integration

Outlasted is a normal competitive game within the wider show.

It must receive the existing pre-game Wheel of Chaos sequence.

Preserve the established flow before Outlasted:

- Previous round completion.
- Previous round winner celebration.
- Applicable House Rule opportunity.
- Existing applicable show transitions.
- Wheel of Chaos opportunities.
- Powers sealed.
- Host continuation.
- Outlasted title sequence.
- Animated rules demonstration.
- Ready-to-play state.
- Host starts Outlasted.

Perfect Timing must also receive the normal pre-game Wheel of Chaos sequence.

The final show contains eleven enabled competitive games, with one spin opportunity per contestant per game.

Total: 33 individual Wheel of Chaos opportunities across the evening.

Reuse the existing wheel infrastructure.

Do not create a separate wheel mechanic for either game.

Preserve:

- Private wheel outcomes.
- Existing equal odds.
- Existing seven powers.
- One-use redemption rules.
- Existing duplicate and carry-over behaviour.
- Existing power demonstrations.
- Existing simulated contestant support.
- Existing reconnect and persistence protections.

Do not introduce additional spins between Outlasted heats or Perfect Timing challenges.

# 18. House Rule Integration

The overall Outlasted round winner receives the normal House Rule opportunity after all four heats.

Individual Outlasted heat winners do not receive House Rule privileges.

Preserve Perfect Timing's separate Fastest Finger House Rule opportunity.

The Perfect Timing overall round winner also receives the normal House Rule opportunity.

This means the eleven-game show has twelve potential House Rule opportunities:

- Eleven normal round winner opportunities.
- One additional Perfect Timing reaction winner opportunity.

Retain the existing maximum of three active ordinary House Rules plus the separate permanent Headmaster Rule.

Reuse existing creation, replacement, announcement, decline and defer mechanics.

Do not change the established House Rule system.

# 19. Shared Systems and Show Integration

Integrate Outlasted into the existing architecture without unnecessarily modifying unrelated functionality.

Preserve and correctly integrate:

- Overall championship scoring.
- Current round scoring.
- Round winner selection.
- Game numbering.
- Act boundaries.
- Championship leaderboard scheduling.
- Wheel of Chaos.
- House Rule opportunities.
- Headmaster.
- Rule reports and bounties.
- Secret Missions.
- Emergency meetings.
- VAR.
- Disciplinary cards.
- Existing contestant powers.
- Were You Paying Attention?
- Rehearsal controls.
- Simulated contestants.
- Existing awards.
- Declassified.
- Night in Numbers.
- Grand Finale.
- Session persistence and recovery.

## Safe checkpoints

Outlasted must respect the existing safe-checkpoint and public event queue systems.

Do not interrupt active private submissions or the signature answer reveal with unrelated full-screen announcements.

Allow existing private reporting where compatible.

Present queued public events at sensible safe checkpoints between categories or heats.

Preserve pending answers, eliminations, overrides and scoring during interruptions.

## Were You Paying Attention?

Maintain the existing host-triggered-only behaviour.

Integrate Outlasted and Perfect Timing into the existing completed-round reference logic.

Do not reference skipped or incomplete games as though they were completed.

Use appropriate memory props consistent with existing functionality.

Do not introduce new memory systems.

## Statistics and awards

Include Outlasted in applicable existing statistics.

Do not fabricate correct-answer counts for a game that is primarily based on survival rather than factual correctness.

Apply existing performance-statistic definitions appropriately.

Do not introduce new awards specifically for Outlasted.

Update Night in Numbers to reflect genuine completed rounds and other applicable actual statistics.

Preserve the existing finale and prevent premature championship winner disclosure.

# 20. Rehearsal and Simulated Contestants

Outlasted must support the existing rehearsal configuration.

Simulated contestants should:

- Submit plausible category answers.
- Occasionally match the host.
- Occasionally survive.
- Lock in automatically.
- Participate in all four heats.
- Participate in Sudden Death.
- Respect elimination states.
- Return for the next heat.

Avoid repeatedly generating answers that cause the game to become trapped in Sudden Death.

Provide sensible host-input handling when rehearsing with simulated contestants.

Do not force me to manually control three simulated devices.

Preserve the existing rehearsal jump controls and isolated rehearsal environment.

Add Outlasted and Perfect Timing to the correct Act II positions in applicable rehearsal navigation.

# 21. Persistence and Recovery

Follow the established crash-safe session conventions.

Persist:

- Current heat.
- Current difficulty and category position.
- Used categories.
- Active and eliminated contestants.
- Private submissions and lock-in states.
- Current reveal state.
- Provisional and overridden decisions.
- Total wipeout status.
- Current victory bonus.
- Completed heat results.
- Accumulated round scores.
- Committed scoring events.

Refreshing or reconnecting must not:

- Restore previously eliminated contestants.
- Lose submitted answers.
- Reveal concealed answers.
- Randomly replace the current category.
- Reset the wipeout status.
- Award duplicate points.

Provide minimal, sensible host-only recovery controls for genuine technical problems.

Do not overengineer an additional administration system.

# 22. Implementation Constraints

This is the final planned game addition.

The approved scope is:

- Implement Outlasted.
- Integrate both new games into Act II.
- Establish the final eleven-game running order.
- Update relevant act transitions and leaderboard scheduling.
- Integrate the existing pre-game wheels, game introductions and round-ending flows.
- Update associated shared-system assumptions.

Everything else remains substantially unchanged.

Do not:

- Redesign existing games.
- Change existing scoring mechanics.
- Introduce new powers.
- Introduce new awards.
- Rework the opening ceremony.
- Redesign the finale.
- Change the established broadcast package unnecessarily.
- Redesign the test infrastructure.
- Add speculative features.
- Introduce unnecessary dependencies.

You have substantial creative freedom over the presentation of Outlasted.

Reuse existing shared components and architecture wherever possible.

# 23. Verification

Run:

- Typecheck.
- Production build.
- Relevant unit tests.
- Targeted Outlasted browser tests.
- Focused integration tests covering the new act boundaries, leaderboard schedule and applicable shared systems.

Verify the following.

## Gameplay

- Four heats.
- All contestants active at the beginning of each heat.
- Two categories per regular difficulty.
- Early heat completion.
- Random category selection without regular repeats.
- Private contestant and host submissions.
- No answer leaks.
- Contestants revealed before the host.
- Automatic matching and normalisation.
- Conservative handling of spelling differences.
- Immediate host overrides in both directions.
- Corrected outcomes committed only on advancement.
- Previously eliminated contestants remain eliminated.
- Total wipeout restores only previously active contestants.
- Immediate transition into Sudden Death after a wipeout.
- Standard Sudden Death after eight regular categories.
- Repeated binary choices until one contestant survives.
- No return to regular categories.
- Exactly one winner per completed heat.

## Scoring

- Five points for regular category survival.
- No points for elimination.
- No points for total wipeout.
- No survival points during Sudden Death.
- Normal 20-point heat victory.
- Reduced 10-point heat victory following any wipeout.
- Reduced bonus persists throughout the heat.
- Victory bonus resets for the next heat.
- Existing survival points preserved.
- Exactly-once scoring.
- Correct overall round winner.

## Show integration

- Eleven enabled competitive games.
- Outlasted correctly follows The Connection.
- Name That Tune correctly follows Outlasted.
- Perfect Timing correctly follows Name That Tune.
- Both new games belong to Act II.
- First overall championship leaderboard after Out of Order.
- Second overall championship leaderboard after Perfect Timing.
- No additional premature championship leaderboard.
- Existing Act III and closing sequence preserved.
- Correct Wheel of Chaos opportunities.
- Correct round winner House Rule opportunities.
- Separate Perfect Timing reaction winner privilege.
- Rehearsal navigation.
- Simulated contestants.
- Safe checkpoints.
- Session recovery.
- Finish That Lyric remains disabled.

Inspect the presentation at representative television, iPad Mini host and contestant phone dimensions.

Run targeted browser coverage in Chromium and WebKit where appropriate.

Do not run the entire full-show browser regression suite for this implementation pass.

# 24. Completion and Handover

Update the relevant repository documentation and game configuration.

Commit locally.

Rebuild the rehearsal environment.

Preserve my current rehearsal session wherever compatible.

If the revised eleven-game lineup requires a session migration or fresh rehearsal, explain this explicitly rather than silently resetting progress.

Do not push to GitHub without explicit permission.

Provide a concise completion report containing:

- Commit hash.
- Implemented Outlasted mechanics.
- Creative presentation decisions.
- Test and build results.
- Confirmation of all 52 categories.
- Confirmation of the final eleven-game running order.
- Confirmation that Outlasted and Perfect Timing are both in Act II.
- Confirmation of both championship leaderboard positions.
- Confirmation of correct Wheel of Chaos and House Rule integration.
- Session compatibility considerations.
- Anything requiring physical device verification.

OUTLASTED should be fast, intuitive, competitive and entertaining.

The host should feel like an opponent rather than merely an adjudicator.

The contestants should spend their time trying to outthink me, not trying to understand complicated rules.

This is the final planned competitive game addition to The Big Fam Quiz of the Year 2026.

Make it memorable.

---

## Implementation status (living section — 10 Dec 2026)

Legend: `[x]` verified by automated tests · `[~]` implemented, awaiting physical verification · `[?]` open.
**Automated ≠ physical.** Nothing here has been played on the real phones, iPad or TV yet.

### Where it lives
- Engine: `src/engine/games/outlasted/` (`engine.ts`, `content.ts`, `match.ts` — normalisation + conservative matching).
- Content: `content/games/11-outlasted.json` — the locked bank exactly as supplied (32 regular: E01–E08, M01–M08, H01–H08, B01–B08; 20 pairs SD01–SD20). Each regular category carries known answers + aliases (matching aid and simulated contestants' answers; `closed` lists flag unrecognised answers to the Host only; `strip` words such as "Chris", "line", "ocean" are ignored when comparing). These lists are implementation aids, not judgements — the Host's toggle decides.
- Clients: `src/client/games/outlasted/` (`OlTv.tsx` incl. the rules ready card, `OlHost.tsx`, `OlPlay.tsx`, `ol.css`); demo `ol` in `demos.tsx` (4 steps, dummy categories only: "Name a planet", "Rock or Paper").
- Lineup: index 5, display Game 6 (after The Connection). **Superseded by `docs/21-final-amendment.md` (10 Dec):** ten enabled games, 3–4–3 — Act I 1–3 · Act II 4 Shot in the Dark, 5 The Connection, **6 Outlasted**, 7 Name That Tune · Act III 8 Perfect Timing, 9 Specialist, 10 Blind Bet; Back Chat (11) and 06B kept but off. Leaderboards after Out of Order and Name That Tune. 10 wheels / 30 spins, 11 House Rule opportunities. Use `lineupIndex(id)` (`src/config/show.ts`) — never a number.
- Tests: `tests/unit/outlasted.test.ts` (14), `tests/unit/lineup31.test.ts` (final order, 10 wheels = 30 spins), `tests/e2e/outlasted.spec.ts` (Chromium + WebKit, screenshots `test-screens/ol-*`).

### Gameplay
- [x] Four heats; everyone back each heat; 2 Easy, 2 Medium, 2 Hard, 2 Brutal, then Sudden Death 50/50s until one remains; a heat ends the moment one is left. Regular categories drawn at random per tier, persisted, never reused in the round; Sudden Death pairs reshuffle when exhausted (never the same pair twice in a row).
- [x] The first category opens when the Host starts the game; each Next opens the next one at once (no "open answers" button).
- [x] Private answers: the state holds them; views carry lock flags only until the reveal (the Host sees his own, a phone its own) — checked in unit views and on the wire (e2e frames). Empty / whitespace-only refused; locked answers can't be edited.
- [x] Reveal (one press): contestants' answers → 1.6 s → the Host's → SAFE (green) / OUT (red). Automatic matching: case, spacing, punctuation, apostrophes, accents, "&", a leading "the", simple plurals, category aliases (Maccies = McDonald's, Kim = Kim Kardashian, Mel B = Scary Spice), and obvious typos only (one edit for 5–8 letters, two for 9+, and only when unambiguous). Chris Brown ≠ Chris Rock, Kendall ≠ Kylie, Mel B ≠ Mel C, Slovakia ≠ Slovenia, Twix ≠ Twirl.
- [x] One-tap SAFE/OUT per contestant who entered the category, instant on the TV, no dialog; provisional until Next. Next commits once (+5 per regular survivor, eliminations, then the next category / Sudden Death / heat winner) and is undoable.
- [x] TOTAL WIPEOUT: no points; only those who entered come back; straight to Sudden Death (never back to regular); the heat's bonus drops to 10 for the rest of that heat (also for wipeouts inside Sudden Death); resets next heat.
- [x] Scoring: +5 per regular category survived; 0 for 50/50 survival, eliminations and wipeouts; heat winner +20 (or +10 after any wipeout). Max 60 a heat / 240 a game. Exactly once (`outlasted:h<heat>:<category>:<id>`, `outlasted:h<heat>:win:<id>`).
- [x] Host recovery: let one contestant (or the Host) re-answer before the reveal; replay the category (everyone re-answers); undo of the last Next. Rehearsal only: "🎲 answer for me" for the Host.
- [x] Safe checkpoints: live while answers are open and during the reveal (no takeovers); Outlasted is a no-interrupt game; Reveal / Next / Next heat are refused while anything is on the TV.
- [x] Simulated contestants: answer from the category's known list (so they sometimes match the Host), coin-flip 50/50s, respect eliminations, all four heats complete (unit test).
- [x] Round end: the ordinary round-winner House Rule only (heat winners get none). Wheel of Chaos before the round as every game. Night in Numbers counts each category / 50-50 played; no correct-answer stats are invented. Memory props: compass / LAST ONE IN / gecko on title / demo / ready.

### Creative decisions (delegated)
- Survival look: charcoal set, bone type, survival orange; difficulty climbs green → amber → orange → red; Sudden Death is violet. A difficulty ladder in the corner; all three contestants always in the same seats (out = greyed with OUT); the Host sits in the line-up as the fourth player in orange.
- Reveal stamps SAFE +5 / OUT straight onto the cards; a short provisional line ("2 survive", "… is the last one standing…", "Nobody survived…") until Next.
- TOTAL WIPEOUT and SUDDEN DEATH are 3-second full-screen stings over the first 50/50, then the two options as big slabs.
- Heat winner: portrait, "OUTLASTED EVERYONE", the bonus (and "cut from 20 after a total wipeout").

### Needs the real kit
- [~] Typing speed on the phones; whether the "Your answer" box + keyboard leaves Lock In visible on small iPhones.
- [~] TV readability of long categories and answers from the sofa; reveal pacing.
- [?] Matching on real answers: the Host's toggle is the backstop — watch for near-misses in rehearsal and add aliases to the content file if needed.
