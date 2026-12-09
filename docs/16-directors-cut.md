# FINAL REFINEMENT — THE DIRECTOR'S CUT

Supplied by the producer on 9 December 2026 (self-contained; supersedes conflicting earlier instructions). Preserved verbatim below except that the three secret Back Chat family names are REDACTED (this repository is public; they live only in the git-ignored data/private/back-chat-family.json). The living implementation status follows the brief.

## The brief (verbatim)

THE BIG FAM QUIZ OF THE YEAR 2026
FINAL REFINEMENT — THE DIRECTOR'S CUT
Gameplay Polish, Broadcast Production & Final Content Quality Assurance
Live event: Saturday 12 December 2026, 19:00 GMT.
We are approaching the final production stage of the application.
I am extremely happy with what we have built. Following further rehearsal and reviewing the existing experience, I have identified several refinements that will improve the pacing, secrecy, fairness and entertainment value of the show.
This is the final planned gameplay refinement package.
This prompt is self-contained. I am not supplying another set of external specification documents.
Use the existing repository, implementation and documentation as your baseline. Where this prompt conflicts with previous instructions, this prompt takes precedence.
Do not redesign completed functionality unnecessarily.
Preserve the existing broadcast identity, personalised contestant experience, cinematic assets and working game engines.
Our objective is to complete development and move into physical rehearsal and production readiness.
1. IMPLEMENTATION BASELINE AND SCOPE
Phase 3.1 covers:

* Game 09 — Back Chat.
* Real Game 06A music integration.
* Game 06B disabled by default.
* Revised nine-round live progression.
* Associated testing and rehearsal functionality.

Complete and preserve those requirements.
This refinement package adds:

* Corrected opening ceremony orchestration.
* Revised Wheel of Chaos presentation.
* Improved power secrecy.
* Two revised power mechanics.
* Improved outstanding-forfeit management.
* Buy Your Freedom.
* Final nine awards.
* Final ten Night in Numbers statistics.
* Final approved question-bank corrections.
* Investigation of an unexpected Diplomatic Immunity animation.

If Phase 3.1 is still being implemented, integrate these refinements before the final regression where practical.
If Phase 3.1 is complete, create a recoverable local checkpoint before making further changes.
Do not push to the remote repository.
2. CRITICAL TERMINOLOGY CORRECTION
Throughout the application:
Arron is the Host.
The Headmaster is the name of a permanent rule and its associated school-themed mechanic.
The Host is NOT a character called the Headmaster.
Do not conflate these two concepts.
Use appropriate terminology throughout the TV presentation, contestant phones, host panel, tutorials and notifications.
Correct terminology includes:

* Host.
* Arron.
* Host's Bounty.
* Host's Verdict.
* Awaiting the Host's Verdict.
* Host's Discretion.
* The Headmaster Rule.
* Headmaster Detention.

Incorrect terminology includes referring to Arron personally as the Headmaster or announcing that the Headmaster has been targeted when a power is used against Arron.
Preserve the distinctive school-themed presentation of the Headmaster Rule itself.
This is a terminology and presentation correction. Do not undertake unnecessary internal identifier migrations if they introduce technical risk. Correct all relevant user-facing text.
3. DIPLOMATIC IMMUNITY — BUG INVESTIGATION
During rehearsal, I noticed that the Diplomatic Immunity trailer or announcement also appears after Question 01 of Game 01.
This is not an intended immunity question.
The only two designated secret question-based Diplomatic Immunity opportunities in Game 01 are:

* Question 08 — Who officiated Taylor Swift and Travis Kelce's wedding?
* Question 14 — The viral ancestor photograph prank.

Investigate the actual cause of the unexpected Question 01 announcement.
Possible causes include:

* Incorrect content configuration.
* Question-index errors.
* Incorrect first-acquisition tutorial behaviour.
* Stale pending overlays.
* Rehearsal state leakage.
* Incorrect event sequencing.

Do not simply hide the animation without establishing whether an incorrect reward was also issued.
Verify both the actual awarded inventory and the television presentation.
Preserve the normal scoring of all twenty questions.
The two designated question-based immunity opportunities remain separate from Wheel of Chaos acquisitions.
Ensure no other Game 01 question awards question-based immunity.
Question-based immunity acquisitions should remain private. Do not expose the recipient's private inventory through acquisition announcements.
Actual immunity redemption remains a public power activation.
4. OPENING CEREMONY — FINAL RUNNING ORDER
We are NOT redesigning the opening ceremony.
Preserve the existing:

* Registration experience.
* Opening trailer.
* Contestant introduction recordings.
* Personalised contestant cards.
* Alise introduction.
* Keisha introduction.
* Keira introduction.
* Arron's host introduction.
* Existing music, cue points and cinematic transitions.
* Existing bespoke show logo.

The changes begin after my host introduction, when I take control of the show.
Stage A — Live welcome holding screen
Retain or reuse the existing branded welcome screen displaying:
THE BIG FAM QUIZ OF THE YEAR 2026
This is my holding screen whilst I deliver my live welcome speech.
The screen must remain indefinitely until I explicitly continue from the host panel.
No automatic progression.
Any existing background music should remain subtle enough that I can comfortably speak over it.
Do not create an unnecessary new welcome screen if an appropriate existing one already exists.
Stage B — The Headmaster Rule
Immediately after my welcome speech, introduce the permanent Headmaster Rule.
Use its existing school-themed presentation and explanation.
Explain the physical gesture, contestant response and detention mechanic.
The Headmaster remains its own separate social mechanic.
Do not describe Arron as the Headmaster.
Stage C — House Rules
Immediately after the Headmaster Rule explanation, introduce the ordinary House Rules system.
Explain:

* House Rules remain active across games and intermissions.
* A maximum of TWO ordinary House Rules can be active simultaneously.
* The permanent Headmaster Rule is separate from this limit.
* Round winners earn the opportunity to introduce a House Rule.
* If two House Rules are already active, the winner chooses which existing rule to replace.
* Contestants can report ordinary House Rule violations.
* The Host adjudicates accusations.
* Outstanding ordinary-rule forfeits can be resolved through the available mechanisms.

Keep the explanation concise and entertaining.
Stage D — The first House Rule
Explain that nobody has won a round yet, so the Host has the privilege of introducing the first rule.
Announce:
LEFT HAND ONLY
Use the existing royal proclamation presentation.
This occupies one of the two ordinary House Rule slots.
After Game 01, its winner can introduce the second ordinary rule.
From that point, subsequent winners replace an existing rule whenever both slots are occupied.
Stage E — Wheel of Chaos introduction
Explain:

* Each contestant receives one new power before every playable round.
* Powers are awarded through the Wheel of Chaos.
* Acquisitions are private.
* Powers can be collected and saved.
* Duplicate powers are permitted.
* Powers are single-use.
* Unused powers carry forward throughout the evening.
* Each contestant has their own private power inventory.
* Powers have different activation requirements.

Explain that contestants will not know which powers their opponents possess.
Stage F — The seven power demonstrations
Before anyone receives their first Wheel of Chaos power, show ALL SEVEN power demonstrations.
Use the existing native demonstration assets and presentation wherever possible.
The seven powers are:

1. Diplomatic Immunity.
2. Partners in Crime.
3. Above the Law.
4. Snitches Get Stitches.
5. Executive Order.
6. Silence, Peasant.
7. I've Been Framed!

Present each power individually.
Each demonstration should quickly explain:

* What the power does.
* When it can be activated.
* How to use it.
* Any essential restriction or duration.

Update the Partners in Crime and Snitches Get Stitches demonstrations to reflect the revised mechanics specified later in this prompt.
Give me one prominent contextual Next Power control.
I want to be able to explain the powers verbally if necessary, without being forced into a fixed automatic sequence.
Aim for concise, approximately five-to-eight-second demonstrations where appropriate, with host-controlled progression.
Reuse existing animation and artwork rather than unnecessarily rebuilding all seven.
After the seventh demonstration, the host's primary action becomes Open the Wheel.
Stage G — First Wheel of Chaos
Conduct the first simultaneous private Wheel of Chaos spin.
Detailed presentation requirements are specified below.
Stage H — Begin the competition
After the first Wheel of Chaos has completed:

1. Act I title — Questionable Beginnings.
2. Game 01 title sequence.
3. Existing Game 01 rules demonstration.
4. Game 01 begins normally.

There must be no additional duplicate House Rule or power introductions after this.
The entire social gameplay introduction should feel like a coherent opening segment of the show.
5. WHEEL OF CHAOS — FINAL PRESENTATION
The Wheel of Chaos should feel theatrical and genuinely interactive without requiring us to wait for three separate public spins.
We are retaining private, simultaneous spins.
Television presentation
Display a large, beautifully animated Wheel of Chaos using the existing visual identity.
The television wheel is a shared theatrical representation.
It must not:

* Land on an actual contestant's awarded power.
* Reveal which powers were awarded.
* Reveal the distribution of acquired powers.
* Reveal whether two contestants received the same power.
* Reveal any private inventory information.

The central wheel can spin dramatically whilst contestants interact with their phones.
Use satisfying music, ticking, acceleration, deceleration and a final collective completion sting.
Display the three contestant portraits or nameplates and their public participation statuses.
For example:

* Ready.
* Spinning.
* Sealed.

Once everyone has received their power, display:
POWERS SEALED
The Host then continues into the next show segment.
Contestant phones
Each contestant should have their own fully animated miniature Wheel of Chaos.
Use the same visual language as the television wheel.
Each contestant presses their own Spin button.
Their wheel should:

* Accelerate.
* Rotate convincingly.
* Gradually slow down.
* Land on the power actually awarded by the server.
* Reveal the acquired power privately.

Aim for approximately four seconds per spin as a creative pacing target.
All three contestants can spin concurrently.
The private result should display the acquired power's artwork, name and concise description.
Use appropriate haptic feedback where supported, without audible feedback that identifies the acquired power to other contestants.
The result is added to the private inventory exactly once.
The contestant can dismiss the result and wait for the Host to continue.
Authoritative outcomes
The server determines the actual power outcome.
All seven powers retain equal probability.
Do not use client-side animation to determine the result.
Ensure reconnects, repeated taps or animation replays cannot award another power.
Retain a straightforward host recovery mechanism for a contestant who is disconnected, has forgotten to spin or is otherwise unable to complete the interaction.
Host recovery must not expose the privately awarded power to other contestants.
Rehearsal simulated contestants must continue to spin automatically.
6. REMOVE ACQUISITION-SPECIFIC PUBLIC TUTORIALS
The current first-acquisition tutorial system creates an information leak.
If three contestants spin and the television immediately displays demonstrations for the powers they just acquired, everyone learns which powers are in circulation, even if the individual owners remain unknown.
This undermines the intended strategic secrecy.
Remove this acquisition-triggered public demonstration behaviour entirely.
All seven public demonstrations are shown ONCE before the first spin.
Afterwards:

* No tutorial triggered by acquisition.
* No public power-name announcement upon acquisition.
* No public recipient announcement upon acquisition.
* No public inventory summaries.
* No indication of which powers are currently in circulation.

Private power descriptions remain accessible from each contestant's inventory.
Actual power activations may be publicly announced according to their individual mechanics.
Acquisition and activation must remain distinct events.
Ensure this also applies to privately acquired question-based Diplomatic Immunities.
Do not leak acquisition information through public payloads, incidental messages or animation metadata.
7. WHEEL OF CHAOS — SUBSEQUENT ROUNDS
Every enabled playable round receives a preceding Wheel of Chaos.
The default live lineup is:
01, 02, 03, 04, 05, 06A, 07, 08, 09.
This means:

* Nine playable rounds.
* Nine collective Wheel of Chaos opportunities.
* Twenty-seven individual wheel-awarded powers.

Each contestant receives at least one newly awarded power before every round.
Unused powers carry forward.
There is no requirement to spend a previous power before receiving another.
For subsequent rounds, skip all seven explanations and proceed directly into the wheel.
Use the normal between-round sequence:

1. Round completion.
2. Round winner celebration.
3. New or replacement House Rule.
4. Overall leaderboard, if scheduled.
5. Act transition where appropriate.
6. Wheel of Chaos.
7. Next game title and existing rules explanation.
8. Begin the next game.

Preserve the first-wheel opening sequence specified above.
Do not introduce a wheel after Game 09, because there is no subsequent competitive round.
The two scheduled overall leaderboard reveals remain after Game 03 and Game 06A.
Game 06B remains disabled by default.
If explicitly enabled, it retains its own preceding wheel, the total becomes thirty individual spins and the second leaderboard returns to after Game 06B.
8. PARTNERS IN CRIME — REVISED MECHANIC
The existing reciprocal partnership is being changed into a ONE-WAY effect.
This is an important gameplay refinement.
Activation
The owner activates Partners in Crime and selects another contestant.
Preserve the existing three-minute active duration.
Preserve the existing purple television corner banner and contestant portraits.
The banner must clearly distinguish:

* Power owner.
* Selected partner.
* Remaining duration.

One-way liability
Example:
Alise activates Partners in Crime and chooses Keisha.
If Alise commits an ordinary House Rule offence whilst the effect is active:

* Alise receives the ordinary offence.
* The associated forfeit is also assigned to Keisha through Partners in Crime.

If Keisha independently commits an ordinary House Rule offence:

* Only Keisha receives the ordinary offence and its normal forfeit.
* Alise is unaffected.

The selected partner's independent offences must never trigger the owner's partnership.
Only the activator's own eligible offence triggers the effect.
The selected partner does not receive an offence statistic simply because a forfeit was shared with them.
Preserve the distinction between actual rule-breaking events and transferred/shared obligations.
Multiple effects
Preserve the existing non-recursive power resolution safeguards.
A shared forfeit must not recursively trigger another partnership.
Redirected obligations must not trigger an infinite chain of partnerships or redirections.
Do not silently duplicate obligations.
Preserve applicable immunity interactions and the existing ordering of power resolution, except where explicitly overridden in this prompt.
Track genuine partnership events with the stable IDs of both participants, for the Bonnie & Clyde award specified later.
Update the public demonstration and private description to make the one-way nature clear.
9. SNITCHES GET STITCHES — HOST TARGETING
Expand Snitches Get Stitches so that it can also be used against me.
Target selection
The power targets whoever directly identified the ordinary House Rule offence.
Examples:

* Keisha reports Alise, and I find Alise guilty: Keisha is the eligible target.
* Keisha successfully claims a bounty against Alise: Keisha is the eligible target.
* I personally identify Alise breaking an ordinary House Rule: Arron is the eligible target.

Merely adjudicating another contestant's accusation does not make me its originator.
If I personally catch a contestant, they may activate Snitches Get Stitches against me.
Host-targeted effect
The television should dramatically announce:
SNITCHES GET STITCHES
Followed by:
THE HOST HAS BEEN CAUGHT OUT
ARRON
DOUBLE FORFEIT
Use my name and host portrait where available.
Make this an entertaining reversal of the normal rule-breaking announcement.
IMPORTANT: Do not announce that the Headmaster has been targeted. I am the Host. The Headmaster is a separate rule.
Track the host-targeted double-forfeit effect using the existing forfeit system.
Provide the Host with control over resolving their own obligation, including an appropriate safety cancellation mechanism.
My participation in this social mechanic does not make me a championship contestant.
Do not assign me championship points or deductions.
The original offender's rule-breaking statistic remains intact.
Any successful accusation statistic or bounty reward remains intact.
This power changes the forfeit obligation, not the original verdict.
Restrictions
This applies to ordinary House Rule offences.
The permanent Headmaster detention mechanic remains excluded.
Do not allow recursive forfeit redirection or duplicated resolution.
Update the public tutorial and private power description accordingly.
10. THE HEADMASTER RULE — KEEP SEPARATE
I have decided to retain the Headmaster exactly as its own distinct social mechanic.
The permanent Headmaster Rule:

* Remains separate from the two ordinary House Rule slots.
* Cannot be replaced.
* Retains the existing physical gesture.
* Retains the school bell and chalkboard detention presentation.
* Retains its separate detention statistics.
* Is not reportable through ordinary contestant accusations.
* Is not affected by collectible powers.
* Does not participate in Partners in Crime.
* Does not trigger Snitches Get Stitches.
* Is not eligible for the ordinary Buy Your Freedom mechanic.

Preserve its existing distinct operation.
This explicitly supersedes any previous suggestion that the Headmaster Rule should be treated as an ordinary House Rule for power interactions.
The Worst Student award remains based on Headmaster detentions.
11. OUTSTANDING FORFEITS — FINAL UX
We already track outstanding forfeits.
Improve this existing system rather than creating another competing system.
Retain the existing shots terminology where appropriate.
Contestant phone indicator
Outstanding obligations must remain visible without taking over the contestant's gameplay screen.
Use a small, persistent indicator or badge within the existing social controls.
For example:
FORFEITS: 2
Or an appropriate compact shots-owed indicator consistent with the existing terminology.
It must not:

* Cover a buzzer.
* Cover text input.
* Obscure a game countdown.
* Replace a recording interface.
* Force the contestant to dismiss a modal before answering.
* Prevent the next round from starting.

Tapping the indicator opens a compact dismissible panel.
Show:

* Outstanding obligations.
* Associated rule.
* Eligible powers.
* Buy Your Freedom, where applicable.

Keep this fast and unobtrusive.
Closing the panel does not resolve any obligation.
Persistent state
Outstanding obligations persist across:

* Question progression.
* Round progression.
* Act transitions.
* Intermissions.
* Reconnects.
* Phone locking and waking.
* Browser refreshes.
* Server recovery, consistent with existing persistence.

Do not automatically clear an obligation merely because the associated notification has disappeared.
Host confirmation
Only the authenticated Host can mark a shot as completed.
Contestants must NOT be able to clear their own obligation by claiming to have completed it.
Provide fast host controls within the existing Chaos drawer or outstanding-forfeit overview.
The Host must be able to identify:

* Contestant.
* Outstanding obligation.
* Associated rule.
* Remaining status.

A normal completion is recorded only when the Host explicitly confirms it.
Retain a separate host-only correction or safety cancellation mechanism for erroneously issued or unwanted obligations.
Do not misclassify such a cancellation as a completed shot.
No application state should force someone to consume alcohol.
Self-service resolution
The contestant's normal self-service options are:

* Activate an eligible power.
* Buy Your Freedom.

They cannot self-certify a completed shot.
Use server-side authorisation and exactly-once resolution semantics.
12. BUY YOUR FREEDOM
Introduce a simple strategic alternative for resolving outstanding ordinary House Rule forfeits.
The feature is called:
BUY YOUR FREEDOM
A contestant can voluntarily sacrifice fifteen championship points to resolve an eligible outstanding obligation.
Scoring
The cost is exactly:
−15 CHAMPIONSHIP POINTS
This deduction:

* Does not affect the current round score.
* Does not affect the round winner.
* Does not affect the right to introduce a House Rule.
* Does not remove the original offence from statistics.
* Does not reveal the contestant's current championship total.

Negative championship balances remain supported.
There is no balance-based restriction on using this option.
Resolution unit
Use one selected outstanding obligation as the resolution unit.
A flat fifteen-point purchase resolves that obligation, not every outstanding obligation belonging to the contestant.
Where an obligation has a multiplier or several units arising from the same offence, make the scope clear in the confirmation.
Resolve the whole selected obligation for the flat fifteen-point cost.
This is a delegated simplification to avoid complicated per-unit purchases.
Phone interaction
From the compact outstanding-forfeit panel:

1. Select the outstanding obligation.
2. Press Buy Your Freedom.
3. Confirm the fifteen-point deduction.
4. Resolve the obligation and record the championship adjustment exactly once.

Do not require additional host approval for this action.
Do not expose private standings.
Television notification
This must NOT be a full-screen interruption.
Use a compact, approximately three-second toast near the top of the existing television game screen.
For example:
KEIRA BOUGHT HER FREEDOM
−15 POINTS
House Rule: Left Hand Only
Include the contestant's portrait or colour where appropriate.
Use a concise, satisfying animation and sound cue.
The toast must not obscure essential timers, answers, clues or game controls.
The active game continues uninterrupted.
Do not reveal the current overall leaderboard.
Data integrity
The deduction and obligation resolution must be atomic.
Prevent:

* Duplicate deductions.
* Resolving already closed obligations.
* Simultaneous immunity and freedom purchases against the same obligation.
* Replayed actions after reconnection.
* Inconsistent outstanding counts.

Track the purchase and signed championship adjustment in the existing event/score history.
13. POWER ACTIVATION ANNOUNCEMENTS
Power acquisition remains completely private.
Actual power activation should generally be public and theatrical.
Use the existing power announcement assets and visual language.
Show, where appropriate:

* Power name.
* Activating contestant.
* Affected contestant or host.
* A concise description of the effect.

Preserve deliberately secret effects.
For example, Above the Law must not prematurely reveal its hidden target before the effect is intended to become public.
Safe interruption behaviour
For a substantial power activation:

1. Pause or hold the current game at a safe boundary.
2. Display the appropriate power announcement.
3. Complete the relevant power state transition.
4. Return to the existing game state.
5. Wait for my explicit Resume action where the game was paused.

I want control over the return to gameplay after a meaningful power moment.
The television announcement should feel like an interruption to a real game show, not a browser pop-up.
However, the application must preserve the exact underlying game state.
Do not:

* Lose submitted answers.
* Reopen previously locked bets.
* Reset countdowns.
* Duplicate scoring.
* Reveal private information.
* Corrupt Back Chat recordings.
* Interrupt audio in a way that makes a challenge unfair.

During sensitive music playback or Back Chat recording/processing, queue the announcement until an appropriate safe boundary where necessary.
Small notifications such as Buy Your Freedom remain non-blocking toasts.
Do not introduce unnecessary pauses for every minor social interaction.
Reuse the existing pause, overlay and host resume systems wherever possible.
14. THE FINAL NINE AWARDS
The awards ceremony lineup is now final.
There are exactly NINE award categories before the championship finale.
This supersedes the previous eight-award lineup.
Retain the existing premium black-and-gold Oscars-style presentation.
Each award should have:

* Its own distinctive trophy artwork.
* A dedicated introduction.
* A short entertaining description.
* Drumroll or appropriate suspense cue.
* Host-controlled reveal.
* Winner portrait and preferred name.
* Genuine supporting statistic.
* Celebration and applause.
* A host-controlled hold for banter.

Do not reveal final championship standings during the awards.
Do not award championship points for winning an award.
Award 01 — MOST WANTED
Previously called Public Enemy No. 1.
Rename it to:
MOST WANTED
Metric:
Most ordinary House Rule offences.
Exclude Headmaster detentions.
Use a premium golden criminal-justice-inspired trophy, wanted poster motif, handcuffs or equivalent bespoke artwork.
Suggested description:
For an extraordinary inability to follow basic instructions.
Award 02 — THE WORST STUDENT
Retain this award.
Metric:
Most Headmaster detentions.
Keep its existing school-themed trophy and presentation.
Suggested description:
For consistently demonstrating the attention span of a fucking goldfish.
Award 03 — BONNIE & CLYDE
NEW DUO AWARD.
Metric:
The pair with the most genuinely shared and jointly resolved Partners in Crime forfeits.
This is specifically a partnership award.
Track each partnership as an unordered pair of stable contestant IDs.
For example:
Alise and Keisha is the same pair as Keisha and Alise.
A qualifying event must originate from the Partners in Crime power and create a genuine shared obligation.
Count jointly resolved events, regardless of whether the obligations were resolved through host confirmation or another valid mechanism.
Do not make the award dependent on the quantity of alcohol consumed.
Do not count unrelated individual offences simply because two contestants were affected around the same time.
Do not count merely activating Partners in Crime without a qualifying shared event.
Do not count the same shared incident twice.
Display both winners' portraits and names together.
Show their shared qualifying-event count.
Use distinctive, luxurious golden intertwined handcuffs or another Bonnie & Clyde-inspired trophy.
Suggested description:
For an outstanding commitment to going down together.
If no duo qualifies, skip the award.
If multiple duos tie, support a joint award presentation without arbitrarily selecting a winner.
Award 04 — ABOVE THE LAW
Retain the existing name and metric.
Most Diplomatic Immunities successfully redeemed.
Count redemption rather than acquisition.
This award is not based on how often the Above the Law collectible power was used.
Preserve the existing shield-themed trophy.
Award 05 — THE SNIPER
Retain the existing name and eligible answer-accuracy calculation.
Highest eligible answer accuracy.
Use genuine recorded correct and incorrect attempts.
Preserve existing eligibility rules and safeguards against meaningless statistics.
Do not substitute raw correct-answer totals for accuracy.
Award 06 — THE MASTERMIND
Retain.
Highest Specialist Subject performance.
Arron remains eligible for this award.
This is separate from the championship standings.
Preserve the existing specialist scoring and performance calculations.
Do not award me championship points.
Award 07 — THE WOODEN SPOON
Retain.
Most outright last-place round finishes.
Tied last-place finishes do not count as outright last place.
Use the existing humorous wooden spoon trophy.
Award 08 — THE BIGGEST SNITCH
Retain.
Most successful contestant accusations.
Include successful bounty claims.
Exclude host-originated reports.
Arron is not eligible.
Award 09 — THE SERIAL ACCUSER
Retain.
Most unsuccessful contestant accusations.
Include failed bounty claims.
Exclude host-originated reports.
Arron is not eligible.
General award rules

* Exactly these nine award categories.
* No High Roller award.
* No Financial Ruin award.
* No additional categories.
* Joint winners where appropriate.
* Skip awards with no qualifying activity.
* Genuine supporting statistics only.
* Correctly account for undone or corrected events.
* Preserve existing eligibility for the Host where applicable.
* No championship point rewards.
* No cumulative championship standings.

The grand championship trophy remains entirely separate.
15. NIGHT IN NUMBERS — FINAL LOCKED STATISTICS
I have selected exactly TEN statistics for the final cinematic retrospective.
Do not add, remove or substitute statistics.
Use the following presentation order:

1. ROUNDS COMPLETED
2. UNIQUE QUESTIONS AND CHALLENGES PLAYED
3. CORRECT ANSWERS
4. ACCEPTED BUZZES
5. HOUSE RULES BROKEN
6. HEADMASTER DETENTIONS
7. SUCCESSFUL ACCUSATIONS
8. BOUNTIES CLAIMED
9. POWERS ACTIVATED
10. TOTAL SHOW DURATION

Creative presentation
This should be one of the strongest cinematic sequences of the entire show.
Use the existing Night in Numbers visual direction.
Each statistic receives its own full-screen reveal:

* Enormous, beautiful typography.
* Animated numerical count-up.
* Cinematic visual movement.
* Escalating instrumental music.
* Appropriate visual motifs.
* Premium broadcast transitions.

Use genuine values from the completed live session.
Never fabricate values.
Never display individual championship totals or disclose the overall winner.
The sequence should feel like a retrospective of everything that happened throughout the evening.
Finish with total show duration.
Then display:
AND IT ALL COMES DOWN TO THIS...
Proceed into the existing grand finale.
Exact counting definitions
01 — Rounds completed
Count enabled competitive rounds that genuinely reached completion.
Do not count act titles, rules demonstrations, wheel spins or disabled rounds.
Default maximum: nine.
02 — Unique questions and challenges played
Count distinct actual question or challenge instances encountered during competitive gameplay.
Use stable game and challenge identifiers.
Examples:

* Game 01 questions.
* Game 02 headlines.
* Game 03 timeline sets.
* Game 04 estimation questions.
* Game 05 connections.
* Game 06A songs.
* Specialist questions actually reached.
* Blind Bet categories played.
* Back Chat turns played.

Count a question once even if multiple contestants answer it.
Do not count:

* Replays.
* Repeated audio playback.
* Additional guesses on the same question.
* Steal opportunities for the same question.
* Rules demonstrations.
* Unreached question-bank entries.
* Disabled rounds.
* Rehearsal content.

For Specialist Subjects, include the Host's actual competitive guest-turn questions, without including him in championship scoring.
Use a stable, consistent definition across all rounds.
03 — Correct answers
Count genuinely accepted correct answers or successful answer attempts according to the relevant game's existing mechanics.
Count multiple correct contestants where simultaneous answers are independently judged.
Do not count awarded points as separate correct answers.
Do not count a perfect-answer bonus as an additional answer.
Do not fabricate individual answers for estimation or betting mechanics where individual correctness is not defined.
Preserve existing valid statistics and account for corrected judgements.
04 — Accepted buzzes
Count server-accepted buzzer interactions.
Do not count:

* Rejected simultaneous buzzes.
* Repeated button presses.
* Attempts whilst frozen or ineligible.
* Stale or duplicate network messages.

Count a genuine accepted buzz even if the subsequent answer is incorrect.
05 — House Rules broken
Count confirmed ordinary House Rule offences.
Do not count pending or unsuccessful accusations.
Do not count Headmaster detentions.
Do not count a partner or redirected-forfeit recipient as committing an additional offence.
Immunity redemption and freedom purchases do not erase the original offence.
Undoing an erroneous offence must correct this statistic.
06 — Headmaster detentions
Count genuine recorded Headmaster detentions.
Keep this separate from ordinary House Rule offences.
Correct the count when an erroneous detention is undone.
07 — Successful accusations
Count successful contestant-originated accusations.
Include successful bounty claims.
Exclude host-originated reports and direct host rule-break actions.
Do not count unadjudicated or unsuccessful reports.
08 — Bounties claimed
Count successfully completed bounty claims.
Do not count bounties merely created by the Host.
Do not count unsuccessful claims.
A successful bounty claim may contribute both to Successful Accusations and Bounties Claimed because these are intentionally related but distinct retrospective metrics.
09 — Powers activated
Count actual successful power uses.
Do not count powers merely acquired from the wheel or from designated questions.
Do not count opening demonstrations.
Do not count rejected, cancelled or invalid activation attempts.
A successfully activated power counts once, regardless of how many subsequent effects it produces.
Include genuine Diplomatic Immunity redemptions.
10 — Total show duration
Measure elapsed live show time from the official opening start to the start of the retrospective.
Include intermissions and genuine elapsed time during the event.
Do not include time spent in the registration lobby before the official show starts.
Do not include rehearsal sessions.
Freeze the final retrospective duration at its defined endpoint so replaying the retrospective does not change the number.
Present it elegantly in hours, minutes and seconds where appropriate.
General statistical requirements

* Exclude rehearsal data.
* Exclude tutorials and demonstrations.
* Account for valid corrections and undo operations.
* Preserve accurate data across reconnects and server recovery.
* Use genuine server-authoritative data.
* Avoid duplicate event counting.
* Zero is a legitimate value for a selected metric.
* Do not substitute a different statistic simply because the selected metric is zero.
* Do not introduce more than the ten selected retrospective screens.

16. GRAND FINALE — PRESERVE EXISTING SEQUENCE
The grand finale remains separate from the nine awards.
After the awards:

1. Night in Numbers.
2. AND IT ALL COMES DOWN TO THIS...
3. Sharp mechanical theatre-light CLACK.
4. Complete blackout.
5. Two seconds of silence.
6. Deep bass impact.
7. Existing or supplied results-independent cinematic finale trailer.
8. Hidden podium.
9. Host-controlled third-place reveal.
10. Host-controlled champion reveal.
11. Runner-up confirmation.
12. Grand champion celebration.
13. Closing credits.

Preserve the existing championship title:
OVERALL GRAND MOTHERFUCKING WINNER
The winner celebration must remain the most ambitious individual reveal in the application.
Do not introduce additional winner announcements before the actual championship reveal.
Do not expose final standings during Night in Numbers or the awards.
If the finale video has not been supplied, retain the existing graceful fallback and report the missing dependency.
Do not claim the final trailer exists if it does not.
No redesign of the completed finale architecture is required.
17. FINAL QUESTION-BANK QUALITY ASSURANCE
The final content audit has been completed and the following amendments have been approved.
Apply these changes to the actual application content files.
Preserve question counts, scoring, gameplay, presentation and designated immunity opportunities.
Do not independently substitute additional questions.
GAME 01 — THE BIG FAT QUIZ
Question 01:
Replace the wording with:
Which celebrity son publicly addressed his family feud at the beginning of 2026?
Answer: Brooklyn Beckham.
All remaining questions and answers are unchanged.
Preserve the secret Diplomatic Immunity opportunities at questions 08 and 14 only.
Investigate the unexpected Question 01 immunity announcement as specified earlier.
GAME 02 — BULLSHIT OR BRITAIN
All ten existing headlines and classifications are approved.
Retain the existing seven Britain and three Bullshit classifications.
Do not disclose this ratio to contestants.
Question 01 — Bronze hedgehog
Retain the existing headline and Britain classification.
Ensure the explanation distinguishes between:

* The theft, which occurred in August 2025.
* The sentencing, which was reported in December 2026.

Question 07 — Floating restaurant
Refine the headline to:
Floating restaurant's kitchen barge begins sinking during lunch while its chef plays the theme song from Titanic.
Answer: Britain.
The incident occurred on 28 November 2026.
Ensure the explanation does not imply the entire restaurant sank.
Question 10 — Police helicopter
Retain the existing headline and Britain classification.
The explanation should state that the National Police Air Service denied that the suggestive flight path was deliberate.
Do not imply that the pilot's intentions were independently established.
All remaining headlines, classifications and gameplay remain unchanged.
GAME 03 — OUT OF ORDER
The following five chronological answer keys and wording amendments are approved.
The letters refer to the original authored event positions within each set.
If the implementation shuffles events, update the canonical event IDs and chronological ordering, not merely displayed letters.
Set 1
Correct chronological order:

1. Punch the monkey goes viral — February 2026.
2. Justin Bieber performs at Coachella — 11 April 2026.
3. Kevin's birthday party — 6 June 2026.
4. Emergency wildfire alert — 14 August 2026.
5. GTA VI releases — 19 November 2026.

Answer key: B, D, C, E, A.
Set 2
Correct chronological order:

1. Brooklyn Beckham publicly addresses his family feud — 19 January 2026.
2. Arsenal win the Premier League — 19 May 2026.
3. Toy Story 5 opens in UK cinemas — 19 June 2026.
4. Savvy releases the official Slap Me Again music video — 13 August 2026.
5. Apple announces the iPhone Duo — 9 September 2026.

Answer key: C, B, D, E, A.
Replace the subjective description of Slap Me Again going viral with the release of its official music video.
Set 3
Correct chronological order:

1. Clavicular and looksmaxxing receive widespread mainstream media coverage — February 2026.
2. Swatch and Audemars Piguet launch their collaboration — 16 May 2026.
3. The FIFA World Cup begins — 11 June 2026.
4. Harry Kane wins the Ballon d'Or — 26 October 2026.
5. Spotify Wrapped releases — 2 December 2026.

Answer key: B, D, E, C, A.
Use mainstream media coverage as the Clavicular event anchor rather than claiming a precise subjective date when the trend went viral.
Set 4
Correct chronological order:

1. Bad Bunny performs at the Super Bowl — 8 February 2026.
2. Sabastian Sawe runs the London Marathon in under two hours — 26 April 2026.
3. Andy Burnham becomes Prime Minister — 20 July 2026.
4. Total solar eclipse crosses parts of Europe — 12 August 2026.
5. Alise turns 30 — 24 October 2026.

Answer key: C, E, D, B, A.
Set 5
Correct chronological order:

1. Dave and Tems' Raindance reaches number one in the UK singles chart — 23 January 2026.
2. The US Department of Justice releases more than three million additional Epstein-related pages — 30 January 2026.
3. Gut genug reaches number one in Germany — 19 June 2026.
4. Spider-Man: Brand New Day opens in UK cinemas — 29 July 2026.
5. Robert Pattinson is announced as James Bond — 16 November 2026.

Answer key: B, D, E, C, A.
Use the objective chart milestones instead of subjective viral dates for Raindance and Gut genug.
The German chart milestone and UK cinema opening retain a primary-source verification caveat from the audit. If suitable source access is available, confirm these before marking the final content verified.
If contradictory evidence emerges, report it rather than silently substituting an event.
Preservation requirements
Retain all 25 selected events.
Do not remove events simply because they also appear in Game 01.
Preserve existing gameplay, timers, animations, scoring and chronology-based grading.
Test all five canonical chronological orders against the actual application content.
GAME 04 — A SHOT IN THE DARK
All ten numerical answers remain unchanged.
The final answer bank, in question order, is:

1. 2,618
2. 181
3. 80,072
4. 70,726
5. 4,182
6. 45,356
7. 1,084,625
8. 2,857
9. 585,396
10. 130,855

Question 04 — Harry Potter film duration
Replace the question wording with:
According to the BBFC's original standard UK cinema runtimes, how many seconds long are all eight original Harry Potter films combined?
Answer: 70,726 seconds.
The eight individual runtimes used in the audit were:

* Philosopher's Stone — 152m 13s.
* Chamber of Secrets — 160m 39s.
* Prisoner of Azkaban — 141m 31s.
* Goblet of Fire — 156m 53s.
* Order of the Phoenix — 138m 03s.
* Half-Blood Prince — 153m 19s.
* Deathly Hallows Part 1 — 145m 52s.
* Deathly Hallows Part 2 — 130m 16s.

This clarification avoids ambiguity involving extended editions, streaming versions and alternative classifications.
Question 07 — Harry Potter book word count
Retain the existing wording referencing Renaissance Accelerated Reader.
Answer: 1,084,625.
All other questions remain unchanged.
The personal date calculations remain anchored to Saturday 12 December 2026 at 19:00 GMT.
Do not dynamically recalculate the answers using the current date or time.
Preserve all existing placement points and precision bonuses.
GAME 05 — THE CONNECTION
NO CHANGES.
All eleven connections, clues, hints, explanations and gameplay mechanics are approved.
Preserve the existing bank exactly.
GAME 06A — NAME THAT TUNE
Only one factual clue amendment is required.
Track 10 — iloveitiloveitiloveit by Bella Kay
Replace factual clue 1 with:
According to TikTok, this song inspired more than six million creations.
Track 03 — Man I Need by Olivia Dean
Retain the original factual clue exactly:
This was the UK's most-streamed song of 2026 on Spotify.
Do not replace this with the previously proposed alternative wording.
All other tracks, clues, gameplay and scoring remain unchanged.
Preserve the fast-paced nature of this round.
The real audio integration and variable-length playback requirements remain governed by Phase 3.1.
For completeness, the ten real source recordings are in a folder on my Desktop, using filename stems:
06a_01 through 06a_10.
If already integrated successfully, preserve that work.
If not, locate the recordings, preserve the originals, inspect durations and formats, and complete the previously specified integration.
Preserve:

* One-second playback: 10 points.
* Two-second playback: 7 points.
* Three-second playback: 5 points.
* Five-second playback: 2 points.
* Optional full available excerpt, capped at twenty seconds, only for recordings longer than five seconds.
* Full playback retains the two-point tier.
* Either factual clue or artist clue reduces the title value permanently to one point.
* Existing artist and credited-feature bonuses.
* Unlimited incorrect guesses and host-controlled reopening.
* Immediate audio stop on an accepted buzz.
* Host-controlled progression.

Verify actual credited versions rather than inventing featured-artist metadata.
GAME 06B — FINISH THAT LYRIC
NO CHANGES.
Remain disabled by default.
Preserve the existing implementation, configuration, content and tests.
Do not prepare additional lyric content.
GAME 07 — SPECIALIST SUBJECTS
Keisha — Keeping Up with the Kardashians
Question 11:
Which model did Scott Disick date between 2017 and 2020?
Answer: Sofia Richie.
Do not mention Lionel Richie in the question.
Keira — Victorious
Question 18:
What game show does Sinjin host that puts Beck and Jade's relationship to the test?
Correct answer: Queries for Couples.
IMPORTANT: The previous answer, The Worst Couple, is the episode title rather than the name of Sinjin's game show.
Replace the incorrect answer.
Preservation requirements
Retain all other specialist questions.
Preserve exactly thirty questions per contestant.
Accept reasonable verbal variations and pronunciation differences.
Do not alter timings, scoring or specialist performance titles.
Do not prepare, inspect or expose Arron's private Arsenal question bank as part of this content patch.
GAME 08 — BLIND BET
NO GAMEPLAY OR CATEGORY CHANGES.
All ten categories remain approved.
The Host retains verbal adjudication and discretion over valid answers according to the existing eligibility rules.
Do not introduce exhaustive closed answer banks that could incorrectly reject legitimate verbal answers.
GAME 09 — BACK CHAT
NO NEW GAMEPLAY CHANGES.
Preserve the final nine celebrities and three secret family names.
For avoidance of doubt, the final approved bank is:
Easy:

* SZA.
* The Weeknd.
* Lil Baby.

Medium:

* Bad Bunny.
* Justin Bieber.
* Summer Walker.

Hard:

* Michael Jackson.
* Kim Kardashian.
* D-Block Europe.

Secret family names:

* [family name — private].
* [family name — private].
* [family name — private].

Preserve:

* Twelve total turns.
* Four guessing opportunities per contestant.
* One name from each difficulty group and one family name per contestant.
* Three family names scheduled in distinct cycles.
* Ten round points for ordinary correct answers.
* Twenty round points for family-name correct answers.
* No advance disclosure of family inclusion.
* Private recordings and genuine audio reversal.
* Existing champion selection.
* Twenty-second championship betting opportunity.
* Optional stakes from one to twenty points.
* Championship-only betting adjustments.
* Negative championship balance support.
* Exactly-once scoring and settlement.
* Existing casino presentation.
* Existing technical recovery mechanisms.

The revised power announcements must not compromise private Back Chat audio, secret names, locked bets or recording integrity.
18. HOST CONTROLS AND OPERATIONAL USABILITY
This is a live event in a real room.
I will be operating the show from an iPad Mini whilst also hosting verbally, watching the contestants and participating in the social gameplay.
The Host interface must remain extremely fast and intuitive.
Preserve:

* Existing contextual primary action.
* Now Showing information.
* Up Next information.
* Existing Chaos drawer.
* Private standings.
* Existing timer controls.
* Audio controls.
* Recovery controls.
* Rehearsal navigation.

New interactions should be integrated into existing controls rather than introducing sprawling new menus.
Particularly important:

* Confirming a completed forfeit must be quick.
* Advancing power demonstrations must be quick.
* Resuming after a power announcement must be obvious.
* Starting the next wheel must be obvious.
* Viewing outstanding obligations must be straightforward.
* Major show actions should remain accessible without excessive scrolling.

Review the iPad Mini landscape layout and narrow iPhone fallback.
Do not reintroduce the previously fixed oversized bottom bar or squeezed primary action.
The television is the entertainment surface.
The phones are contestant interaction surfaces.
The iPad is the operational control surface.
Maintain those distinct responsibilities.
19. REHEARSAL COMPATIBILITY
Preserve the existing hybrid rehearsal system.
I must continue to be able to rehearse with:

* Laptop as television.
* iPad as Host.
* One real contestant phone.
* Two simulated contestants.

Ensure simulated contestants automatically complete mandatory wheel interactions.
They must not require a physical phone or real microphone for simulated Back Chat actions.
Opening tutorials, the Wheel of Chaos, the revised power interactions, freedom purchases, awards and retrospective statistics must remain testable in rehearsal.
Where necessary, use existing test-only tools to create deterministic power and award scenarios.
Do not expose test-only power granting or score manipulation to normal live contestant clients.
Preserve:

* Reset.
* Skip opening.
* Jump to round.
* Rehearsal isolation.
* Existing recovery mechanisms.

Rehearsal state must never contaminate the live championship, awards or Night in Numbers.
A skipped opening in rehearsal must not prevent the current round from receiving its proper wheel opportunity.
Ensure stale pause states, pending overlays and outstanding recording operations cannot permanently block rehearsal navigation.
20. IMPLEMENTATION ORDER
Use the following logical implementation order.
Adapt the exact technical approach to the existing repository where appropriate.

1. Establish a recoverable local checkpoint.
2. Investigate the Diplomatic Immunity Question 01 issue.
3. Correct user-facing Host and Headmaster terminology.
4. Update the opening ceremony state machine.
5. Move all seven demonstrations before the first wheel.
6. Remove acquisition-triggered public tutorials.
7. Improve television and private phone wheel animations.
8. Implement one-way Partners in Crime.
9. Implement host-targeted Snitches Get Stitches.
10. Improve persistent forfeit handling and host confirmation.
11. Implement Buy Your Freedom and its television toast.
12. Integrate safe power announcement pauses and host resume.
13. Update the awards to the final nine categories.
14. Implement the ten selected Night in Numbers statistics.
15. Apply the approved question-bank content corrections.
16. Complete rehearsal integration.
17. Run focused tests and review representative screenshots.
18. Run final full regression and production build.
19. Update repository documentation.
20. Create a verified final local checkpoint.

Avoid unnecessary architectural rewrites.
Prioritise reliability and correct gameplay before further visual polish.
21. TESTING AND ACCEPTANCE REQUIREMENTS
Add focused automated coverage for every changed mechanic.
Preserve the existing regression suite.
Opening ceremony
Verify:

* Existing cinematic opening remains unchanged.
* Branded welcome screen holds until host continuation.
* Headmaster Rule appears before House Rules.
* First ordinary rule is announced before the wheel.
* Exactly seven power demonstrations occur before the first spin.
* Host controls demonstration progression.
* First wheel completes before Act I.
* Game 01 does not repeat social introductions.
* Subsequent wheels skip the introductory demonstrations.

Terminology
Verify:

* Arron is referred to as Host.
* The Headmaster is referred to as a rule or detention mechanic.
* Host-targeted Snitches Get Stitches does not claim the Headmaster was targeted.
* Bounty and adjudication interfaces use appropriate Host terminology.

Diplomatic Immunity
Verify:

* Question 01 does not incorrectly award immunity.
* Question 01 does not incorrectly trigger an immunity announcement.
* Questions 08 and 14 retain their designated opportunities.
* Other questions do not award question-based immunity.
* Acquisitions remain private.
* Redemption remains correctly tracked.
* Reconnect and replay cannot duplicate inventory awards.

Wheel of Chaos
Verify:

* Exactly one power per contestant per enabled round.
* All three private spins can occur concurrently.
* Private animation lands on the genuine server-awarded result.
* Television animation does not disclose actual outcomes.
* Duplicate powers remain supported.
* Unused powers persist across rounds.
* Reconnect restores the existing result.
* Repeated taps cannot award additional powers.
* Host recovery works.
* No acquisition-specific public tutorials occur.
* Default lineup has twenty-seven individual wheel awards.
* Optional 06B lineup has thirty.

Partners in Crime
Verify:

* Owner offences trigger the selected partner's shared obligation.
* Partner offences do not affect the owner.
* Three-minute duration remains correct.
* Pause behaviour remains correct.
* Actual offence statistics remain with the actual offender.
* Shared obligations do not recursively trigger powers.
* Qualifying pair events are recorded once.
* Reversed partner selection maps to the same unordered pair.

Snitches Get Stitches
Verify:

* Ordinary contestant reporter targeting.
* Successful bounty claimant targeting.
* Direct Host report targeting.
* Host-targeted double-forfeit tracking.
* Adjudication alone does not make the Host an eligible target.
* Original offence remains recorded.
* Successful accusation and bounty rewards remain intact.
* No effect on Headmaster detentions.
* No recursive redirections.
* No championship adjustment against Arron.

Forfeit management
Verify:

* Outstanding obligations persist.
* Closing notifications does not clear obligations.
* Contestants cannot self-confirm completed shots.
* Only authenticated Host actions can confirm completion.
* Correction and safety cancellation remain distinct from completion.
* Compact indicator does not obscure primary gameplay.
* Applicable powers correctly resolve or redirect obligations.

Buy Your Freedom
Verify:

* Exactly fifteen championship points deducted.
* Current round score remains unchanged.
* Original offence remains recorded.
* Selected obligation resolves atomically.
* Other outstanding obligations remain unaffected.
* Duplicate requests cannot duplicate deductions.
* Simultaneous power activation cannot double-resolve an obligation.
* Negative championship totals remain supported.
* Headmaster detentions are excluded.
* Three-second television toast does not block gameplay.
* Current championship totals remain private.

Power announcement interruptions
Verify:

* Appropriate safe pause behaviour.
* Host-controlled resume.
* Preservation of remaining timer duration.
* No loss of locked answers or wagers.
* No interference with sensitive audio states.
* No recording corruption.
* No private information leakage.
* No stale pause after navigating away from the affected game.

Awards
Verify all nine award categories and supporting metrics.
Particularly:

* Most Wanted replaces Public Enemy No. 1.
* Worst Student remains present.
* Bonnie & Clyde identifies genuine qualifying pairs.
* Pair statistics are not duplicated.
* No qualifying partnership means award skipped.
* Tied pairs are handled correctly.
* Above the Law counts immunity redemptions.
* Wooden Spoon counts outright last-place finishes only.
* Biggest Snitch and Serial Accuser include appropriate bounty outcomes.
* Arron remains eligible for The Mastermind.
* No award affects championship scores.
* No award prematurely reveals final standings.

Night in Numbers
Verify:

* Exactly ten selected statistics.
* Correct presentation order.
* Distinct challenge counting.
* Accepted buzz counting.
* Ordinary offence and detention separation.
* Successful accusations and bounty claims.
* Actual power activation counting.
* Correct elapsed show duration.
* Exclusion of rehearsal events.
* Exclusion of tutorials.
* No inflation through replays or duplicate actions.
* Correct handling of undone events.
* Genuine zero values.
* No championship winner leakage.

Content quality
Verify:

* Game 01 Q01 wording.
* Game 01 immunity placement.
* Game 02 amended explanations and headline.
* All five Game 03 answer keys.
* All ten unchanged Game 04 numerical answers.
* Game 04 Harry Potter film-duration wording.
* Game 05 remains unchanged.
* Game 06A Track 03 remains unchanged.
* Game 06A Track 10 has the approved clue.
* Game 06B remains disabled.
* Keisha Specialist Q11 wording.
* Keira Specialist Q18 answer is Queries for Couples.
* No other question counts, scoring or game mechanics have changed.

Full regression
Run:

* TypeScript checks.
* Complete unit suite.
* Production build.
* Focused browser walkthroughs.
* Full Chromium and WebKit regression.

The Phase 3 baseline was previously fully green.
Do not use historical passing results as evidence for the final modified implementation.
Ensure the final test suite runs against the actual delivered build.
Resolve genuine regressions rather than merely changing assertions to conceal problems.
22. VISUAL VERIFICATION
Capture and review representative screenshots of:

* Existing branded welcome holding screen.
* Headmaster Rule explanation.
* House Rules explanation.
* First House Rule announcement.
* Wheel introduction.
* Representative power demonstration.
* Television wheel during simultaneous spins.
* Private animated phone wheel.
* Private power result.
* Powers Sealed television screen.
* Partners in Crime directional banner.
* Host-targeted Snitches Get Stitches announcement.
* Compact phone forfeit indicator during gameplay.
* Expanded forfeit panel.
* Host forfeit confirmation controls.
* Buy Your Freedom confirmation.
* Buy Your Freedom toast over an active game.
* Host Resume control after power announcement.
* Most Wanted award.
* Worst Student award.
* Bonnie & Clyde dual-winner award.
* Representative Night in Numbers screens.
* Total show duration retrospective screen.
* Transition into the existing grand finale.

Review actual rendered layouts.
Check for:

* Clipping.
* Incorrect responsive behaviour.
* Obscured timers.
* Unnecessarily large controls.
* Phone buttons covering gameplay.
* Poor portrait composition.
* Excessive text.
* Inconsistent typography.
* Incorrect Host terminology.
* Unwanted public power disclosure.

The screenshots are evidence of presentation verification, not merely a delivery checklist.
Store them alongside the existing test screenshots.
23. EXPLICIT EXCLUSIONS
Do not introduce additional games.
Do not introduce additional powers.
Do not introduce additional awards beyond the specified nine.
Do not introduce additional Night in Numbers statistics.
Do not redesign completed game engines.
Do not change the locked scoring system.
Do not rework Game 05.
Do not prepare Game 06B content.
Do not implement smart lighting in this refinement.
Do not prepare or expose the private Arsenal question bank.
Do not replace completed opening media.
Do not replace the grand finale architecture.
Do not introduce another Host persona.
Do not build unnecessary administrative dashboards.
Do not push to the remote repository.
Do not introduce new features simply because they might be entertaining.
This is the final refinement package.
24. FINAL DELIVERY REPORT
Update the existing repository documentation to reflect the final decisions.
The documentation should explicitly supersede older conflicting requirements.
Include:

* Revised opening ceremony sequence.
* Host and Headmaster terminology distinction.
* Final wheel mechanics and privacy.
* Revised Partners in Crime.
* Revised Snitches Get Stitches.
* Final Headmaster exclusions.
* Persistent forfeit management.
* Buy Your Freedom.
* Final nine awards.
* Final ten retrospective statistics.
* Final question-bank corrections.

Report:

1. Completed changes.
2. Root cause of the Question 01 immunity issue.
3. Any unexpected behaviours discovered.
4. Any deviations from this prompt.
5. Existing functionality preserved.
6. New tests added.
7. Complete unit-test results.
8. Complete browser regression results.
9. TypeScript and production build results.
10. Representative screenshot locations.
11. Remaining physical-device testing requirements.
12. Outstanding media dependencies.
13. Any outstanding factual verification caveats.
14. Local checkpoint and working-tree status.

Clearly distinguish automated verification from real-device verification.
Do not claim actual iPhone, iPad, television or microphone acceptance unless those physical devices have genuinely been tested.
Restart the show server with the completed implementation when safe, preserving the established PIN and existing configuration.
Create a final recoverable local checkpoint once verified.
Do not push.
FINAL CREATIVE DIRECTION
We have built something far beyond a conventional family quiz.
This is a complete interactive television-style game show, featuring personalised introductions, cinematic production, nine competitive rounds, secret powers, live accusations, social mechanics, championship betting, an awards ceremony and a grand championship finale.
These final refinements should make the experience feel more cohesive, more theatrical and considerably smoother to operate.
The opening ceremony should introduce the social gameplay naturally.
The Wheel of Chaos should be exciting without slowing down the evening.
The powers should remain genuinely secret until they are used.
The Host should have fast, intuitive controls.
The contestants should remain focused on the games rather than administrative notifications.
The awards should celebrate the personalities and ridiculous moments that emerged throughout the evening.
Night in Numbers should feel like a cinematic retrospective of everything that happened.
The final winner reveal should feel like the culmination of an entire television production.
We have already built the overwhelming majority of this application.
Now make the final refinements exceptionally well.
After this, we move into physical testing, final production preparation and genuine bug fixes only.


---

# Implementation status (maintained by development)

`[x]` = verified by automated tests (Chromium + WebKit on the show laptop). **Nothing in this package has been tried on the physical iPhones, iPad, TV or speakers.** Checkpoint before these changes: local tag `directors-cut-baseline` (= `phase3.1-baseline`).

## 1. Question 01 Diplomatic Immunity — root cause
- **Cause:** a *rehearsal-only* TEST designation, `big-fat-quiz:fff-1` (= Game 01 Question 01, mode "first"), in `content/show/whole-show.json → immunity.rehearsal`. In rehearsal the first correct buzz on Q01 therefore **genuinely issued** an immunity (inventory + the public "POWER UNLOCKED" / first-shield TV demo). The live show was never affected by that slot.
- **Also found:** the live list had a third Game 01 slot, `tf-2` (Q17), beyond the producer's Q08 / Q14.
- **Fix:** rehearsal designations now mirror the live list exactly; live Game 01 = `typed-3` (Q08, Taylor Swift & Travis Kelce's wedding officiant) and `mc-4` (Q14, the ancestor photo prank) only; `tf-2` removed (11 live designations in total, not 12 — [?] producer may re-place the twelfth). Question-based acquisitions are **private** (a phone-only notice; nothing on the TV). Redemption stays a public moment. Tests: `wholeShow.test.ts` ("Question 01 bug…", every other Game 01 question awards nothing, live/rehearsal).

## 2. Terminology
- [x] Arron = **the Host** everywhere user-facing (Host's Bounty, Host's verdict, "by order of the Host", Report withdrawn by the Host…); **the Headmaster Rule** / **Headmaster detention** for the rule (TV title, phone, credits, cues). Guard test: `directorsCut.test.ts` ("Terminology…"). Internal identifiers (`headmaster`, `HeadmasterFlow`) unchanged.

## 3. Opening (after the host introduction)
- [x] Live welcome screen holds indefinitely → **Headmaster Rule** → **House Rules** (rewritten cards: two at a time + the separate Headmaster Rule, replace when full, reports and the Host's verdict, forfeits outstanding until dealt with) → **LEFT HAND ONLY** proclamation → **Wheel of Chaos explainer** (5 beats) → **the seven power demos**, one at a time, host-paced (`Next power ▶ (n/7)`, previous/replay; ~7 s each, then holds) → `Open the wheel` → private spins → **POWERS SEALED** → **Act I** → Game 1 title → Game 1 demo → Game 1. No House Rules/power introductions inside Game 1. (`desk.ts`, `show.ts`, `chaos.ts wheelDemo`, `TvWheel`.)
- Later rounds: round end → rule → scheduled leaderboard → act title (if any) → **wheel (straight to the spins)** → next game. No wheel after Game 09. 9 wheels / 27 spins by default; 10 / 30 with 06B.

## 4. Wheel of Chaos & secrecy
- [x] Phones: a miniature of the TV wheel; SPIN → the server picks → the wheel accelerates, slows and **lands on the server's power** (~4 s) → private card (artwork, name, description) → saved to Powers. Reconnect shows the result at once; repeated taps are refused server-side. Haptic only (no audio).
- [x] TV: a shared, neutral wheel (never lands on, lists or hints at a result), contestant statuses **Ready / Spinning… / ✉ SEALED**, then **POWERS SEALED**.
- [x] **No acquisition-triggered tutorials or announcements** (wheel or question-based); TV views carry no power kinds. Host recovery "Spin for anyone missing & seal" unchanged; sims spin themselves.

## 5. Powers
- [x] **Partners in Crime is one-way**: only the activator's own offences share the forfeit with the chosen partner; the partner's offences never touch the activator; offence stays with the offender; same owner→partner twice is refused without spending; A→B and B→A are separate effects. Banner: `OWNER → PARTNER` + countdown.
- [x] **Snitches Get Stitches** targets whoever caught the offender: the reporting contestant, the successful bounty claimant, or **the Host** when he logged it himself (adjudicating someone else's report doesn't count). Host-targeted = **double forfeit** for Arron, tracked as an obligation the Host resolves (Done) or safety-cancels; never championship points. TV: "SNITCHES GET STITCHES · THE HOST HAS BEEN CAUGHT OUT · ARRON · DOUBLE FORFEIT". No chains; Headmaster detentions excluded.
- [x] **Headmaster Rule** is untouched by every power — including Diplomatic Immunity (decision: section 10 "not affected by collectible powers" supersedes the old "immunity on detention"); not reportable; not in Partners/Snitches/Freedom.
- [x] **Power announcements interrupt**: a power used during a running clock freezes the game (like a rule break) and the announcement **holds until the Host taps `▶ Resume the game`** (the frozen time is handed back; locked answers/bets untouched). Between questions it plays ~5 s and clears itself. 6A/6B/Back Chat never freeze — the announcement waits for a safe moment. Above the Law stays secret until it fires.

## 6. Forfeits & Buy Your Freedom
- [x] Phone: a small `🥃 FORFEITS: n · x shots owed` badge (never over the buzzer/inputs/clocks); tapping opens a compact panel: each obligation, its rule, eligible powers (🛡 / 🐀 → name / 🖼) and **💸 Buy Your Freedom −15** (confirm step; whole obligation incl. ×2). No self-certify: only the Host ticks a shot off. Closing changes nothing. The first-shield explainer is an inline card, never a blocking modal.
- [x] Host (Chaos drawer → Shots owed): one row per obligation (who, rule, ×units, the Host's own included) → `✓ Done` or `✕` → `Cancel it?` (safety/correction: recorded as **cancelled**, never as done).
- [x] Buy Your Freedom: −15 championship adjustment (`freedom:<id>`) + resolution in one atomic action, exactly once; round scores, winners and rule privileges untouched; offence stays; negative totals fine; detentions and Host-held obligations excluded; immunity vs freedom can't double-resolve. TV: a ~3 s toast at the very top (`💸 KEIRA BOUGHT THEIR FREEDOM −15 · House Rule`), never a takeover, no totals.

## 7. Awards (exactly nine, in order — now EIGHT: The Wooden Spoon removed by the producer, 9 Dec 2026)
Most Wanted (ordinary offences; golden sheriff's star) · The Worst Student (detentions) · **Bonnie & Clyde** (unordered pair with most Partners in Crime forfeits genuinely shared AND jointly resolved — done/immunity/freedom, not cancelled/voided — once per incident; joint pairs supported; skipped if none; golden linked handcuffs) · Above the Law (redemptions) · The Sniper · The Mastermind (Arron eligible) · ~~The Wooden Spoon~~ (removed 9 Dec) · The Biggest Snitch · The Serial Accuser. [x] unit + browser.

## 8. Night in Numbers (exactly ten, in order)
Rounds completed · Unique questions and challenges played (`production.challenges`, recorded once each from the running game: BFQ/SITD/Connection question ids, BoB headlines, Out of Order sets, 6A tracks once a clip plays, 6B challenges, Blind Bet categories past preview, Specialist questions reached incl. the guest turn, Back Chat turns played — skipped turns excluded) · Correct answers · Accepted buzzes · House Rules broken · Headmaster detentions · Successful accusations (incl. bounty claims) · Bounties claimed · Powers activated (spent tokens, Above the Law once armed, Diplomatic Immunities redeemed; never acquisitions/demos/refused attempts) · Total show duration (official start → retrospective start, frozen; counts up as h:mm:ss). Zero is shown, never substituted. Each screen gets a motif. [x] unit + browser.

## 9. Content corrections applied
Game 01 Q01 wording · Game 02 Q01 explanation (theft Aug 2025 vs sentencing Dec 2026), Q07 headline ("kitchen barge") + explanation (28 Nov 2026; the restaurant didn't sink), Q10 explanation (NPAS denied it was deliberate) — 7 Britain / 3 Bullshit unchanged · Game 03: all five keys checked against the approved letters; **Set 5's order was wrong and is now B, D, E, C, A** (Raindance UK #1 23 Jan → DoJ Epstein pages 30 Jan → Gut genug German #1 19 Jun → Spider-Man UK opening 29 Jul → Bond 16 Nov); Set 2/3/5 wording to objective milestones · Game 04 Q04 wording (BBFC original UK cinema runtimes; the eight runtimes sum to 70,726 s — checked), answers unchanged · 06A track 10 clue 1 (TikTok wording), track 03 unchanged · Game 07 Keisha Q11 wording; Keira Q18 answer **Queries for Couples**. [?] Audit caveats still open: German chart date (19 Jun) and UK cinema date (29 Jul) need a primary-source check (marked provisional); 06A credits not independently verified.

## 10. Rehearsal
- [x] Jump / Skip opening clears a stale freeze, pause and takeovers; in rehearsal it puts LEFT HAND ONLY in force (if not yet) and gives the round its own wheel (straight to the spins; sims spin; host seals) → ready card. `test.givePower` stays test-only.

## Tests
Unit (`npm test`): `directorsCut.test.ts` (forfeits & host-only completion, Buy Your Freedom atomic/once/exclusions/toast, freedom on shared forfeits, power freeze → Resume with time handed back, between-question auto clear, the ten statistics, rehearsal recovery, terminology guard), `chaos.test.ts` (seven demos before spins, no acquisition announcements, one-way Partners, Bonnie & Clyde pairs, Snitches on the Host), `wholeShow.test.ts` (new opening order, Q01 bug, private acquisitions, 11 designations), `production.test.ts` (nine awards, ten stats). Browser: `phase3.spec.ts` (the whole new opening incl. seven demos, animated phone wheel, POWERS SEALED), `directorsCut.spec.ts` (Partners banner, Host caught out, badge/panel, freedom confirm + toast over a live question, Resume, shots owed, Most Wanted / Worst Student / Bonnie & Clyde, all ten retro screens → "And it all comes down to this"). Screenshots `test-screens/p3-*`, `test-screens/dc-*`.


## Producer follow-ups after delivery (9 Dec 2026, pushed)
- Partners in Crime runs **5 minutes** (`PARTNERS_MS`; Silence stays at `EFFECT_MS` = 3 min). Descriptions, demo, announcement and banner follow.
- The seven power demos keep every explanation on screen; each new bubble appears underneath (~3 s per step), with the phone mock beside them.
- Game 06A: **playing any clip (or the full clip) opens the buzzers** unless someone is mid-answer; the manual Open buzzers button still works; wrong answers still reopen.
- Back Chat host recorder: the microphone warning links straight to the secure host page and the certificate download.
- Microphone/HTTPS on real iPhones: not yet confirmed. Option A — tap through Safari's warning (may record; the live socket may not survive); Option B — install the CA profile (reliable). The join QR already points phones at https.
