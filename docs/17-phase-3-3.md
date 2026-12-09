# PHASE 3.3 — THE FINAL GAMEPLAY EXPANSION

Supplied by the producer on 9 December 2026 (with section 11A, contestant onboarding and readiness, supplied as part of the same brief). Preserved verbatim below; the living implementation status follows it. This phase supersedes conflicting earlier proposals for these additions. After it: **FEATURE FREEZE**.

## The brief (verbatim)

THE BIG FAM QUIZ OF THE YEAR 2026
Phase 3.3 — The Final Gameplay Expansion
1. Project context and implementation authority
The live event is Saturday 12 December 2026 at 19:00 GMT.
This is the final approved feature development phase for The Big Fam Quiz of the Year 2026.
We are introducing five interconnected gameplay experiences:

1. Were You Paying Attention?
2. SHHHHH... — Secret Missions.
3. Emergency Meetings.
4. Contextual VAR for social gameplay.
5. DECLASSIFIED — the final secret mission reveal.

These are not additional standalone rounds. They are integrated systems operating alongside the existing nine-round show, Wheel of Chaos, contestant powers, House Rules, Headmaster Rule, bounties, awards and cinematic finale.
This specification supersedes any conflicting previous proposals concerning these additions.
After this implementation phase, the project enters FEATURE FREEZE. Subsequent development will be limited to defect resolution, reliability, accessibility, usability, content corrections, production media, rehearsal and release preparation.
Do not introduce speculative additional features.
2. Establish the baseline before implementation
Phase 3.1 was previously accepted based on your reported results:

* Commit d254674.
* Tag phase3.1-baseline.
* 278 passing unit tests.
* 50/50 passing Chromium and WebKit browser regression tests.
* Successful production build.
* Back Chat implemented with genuine audio reversal and private audio delivery.
* All ten real Name That Tune recordings integrated.
* Game 06B disabled by default.
* Nine playable rounds.

Phase 3.2, The Director's Cut, was subsequently instructed.
Before implementing Phase 3.3:

* Establish the exact completion and acceptance status of Phase 3.2.
* Do not build these additions on top of an incomplete or failing implementation.
* Preserve all Director's Cut decisions.
* Create a local checkpoint commit and suitable tag for the accepted baseline.
* Review CLAUDE.md, repository architecture, implementation status, game specifications, social engine, scoring, overlay management, persistence, rehearsal tooling and existing VAR infrastructure.
* Identify reusable components and architectural conflicts.
* Present a concise implementation approach before making changes.
* Continue through the implementation unless a material blocker genuinely requires owner input.

Do not undertake unnecessary architecture rewrites.
Do not push to the remote repository without my explicit instruction.
3. Existing show invariants
Preserve:

* The Big Fam Quiz of the Year 2026 branding.
* Alise, Keisha and Keira as the three main contestants.
* Arron as the Host.
* Nine enabled rounds in their existing order.
* Game 06B disabled by default but preserved.
* Twenty-seven individual Wheel of Chaos opportunities.
* Existing opening trailer, contestant introductions and personalised cards.
* All seven contestant powers and their approved mechanics.
* Two ordinary House Rules plus the permanent Headmaster Rule.
* Existing championship and individual round scoring distinctions.
* Existing round winner celebrations and House Rule creation entitlements.
* Existing leaderboard scheduling.
* Nine existing award categories.
* Ten existing Night in Numbers statistics.
* Existing cinematic finale.
* Rehearsal isolation and simulation capabilities.

The new systems must not destabilise any of the above.
PART A — WERE YOU PAYING ATTENTION?
4. Creative concept
Introduce surprise visual memory challenges throughout the evening.
The purpose is to reward contestants for paying attention to the television presentation, including details that initially appear insignificant.
You have considerable creative freedom over the design of these details and the questions associated with them.
Review the existing:

* Opening trailer and opening ceremony.
* Contestant introduction cards.
* Host introduction.
* Rules cards and demonstrations.
* Game title screens.
* Background illustrations.
* Decorative motifs.
* Transitions and animations.
* Actual gameplay presentations.

Introduce subtle visual details where appropriate.
These must feel like natural components of the existing production design, not obvious memory-test prompts.
Examples might include particular objects, numbers, illustrations, visual arrangements, symbols, colours or decorative characters. These examples are not mandatory.
Do not compromise existing compositions or replace approved assets unnecessarily.
The best questions will make contestants retrospectively realise that seemingly innocent visual details were significant.
5. Challenge content and eligibility
Each enabled round receives one surprise memory challenge.
With the current live lineup, this means nine challenges.
Game 01 may reference the opening ceremony, introductions or other opening production content.
Subsequent challenges should reference the immediately preceding played round.
Each challenge consists of:

* One question.
* Four possible answers.
* Exactly one objectively correct answer.

A question must only become eligible if its associated visual detail was genuinely displayed during the current session.
Do not ask questions about skipped screens, unplayed animations, hidden content or events that never occurred.
Where dynamic gameplay information forms the basis of a question, record the actual information displayed rather than relying on assumptions.
Questions must be fair, varied, legible from the sofa and unambiguous.
Avoid questions that rely on fleeting details, inaccessible colour distinctions or impossibly obscure information.
6. Activation and presentation
Randomly select an eligible safe checkpoint within each round.
Contestants should not know when the challenge will occur.
Never interrupt:

* A live question.
* An active answer window.
* A buzzer interaction.
* A timed gameplay sequence.
* An answer reveal.
* Active music playback or sensitive recording.
* A VAR review.
* An emergency meeting.
* Another incompatible overlay or ceremony.

Defer activation to the next suitable checkpoint where necessary.
If no eligible opportunity or valid question remains, allow the challenge to be skipped safely. Do not force an interruption simply to satisfy the planned frequency.
Presentation:

1. Distinctive audio cue.
2. Dramatic WERE YOU PAYING ATTENTION? title.
3. Question reveal.
4. Four options on TV and contestant devices.
5. Synchronised, authoritative ten-second answer window.
6. Private answer selection and lock-in.
7. Close submissions.
8. Reveal the correct answer.
9. Present individual results and scoring consequences.
10. Return control to the host to resume gameplay.

Target approximately 15–20 seconds for the challenge presentation and answer window, excluding any host-controlled hold.
The sequence should feel like an unexpected game-show event, not another formal round.
7. Scoring

* Correct answer: +20 championship points.
* Incorrect answer: −5 championship points.
* No answer before deadline: −5 championship points.

These are visible, ordinary championship points.
They must NEVER contribute to:

* Individual round scores.
* Individual round winners.
* House Rule creation entitlements.
* Game-specific accuracy or performance statistics.

Apply scoring exactly once.
Genuine device disconnection, technical delivery failures or broken challenge states must have appropriate host recovery or void controls. Do not unfairly penalise a contestant for a genuine technical failure.
Voluntary non-submission remains subject to the normal penalty.
The host must be able to inspect challenge state, submissions and correct answer privately.
Provide minimal-intervention normal operation with suitable recovery controls.
PART B — SHHHHH... SECRET MISSIONS
8. Core concept
Secret Missions is a persistent social competition operating underneath the entire show.
Contestants receive confidential objectives requiring them to manipulate social interactions, persuade other contestants to perform unusual actions and complete activities without being exposed.
All contestants know secret missions exist.
They must not know the missions assigned to anyone else.
This system should encourage suspicion, deception, humour and memorable spontaneous interactions without disrupting normal quiz gameplay.
9. Mission distribution
There are exactly twelve unique production missions.
Each contestant receives four:

* One Easy mission — 10 points.
* One Medium mission — 20 points.
* One Hard mission — 30 points.
* One Extreme mission — 40 points.

Randomly allocate missions within each difficulty tier without replacement.
Every mission must be assigned exactly once across the three contestants.
Each contestant has 100 available personal mission points.
The entire original mission pool contains 300 points.
Successful exposures transfer existing mission value rather than creating additional mission points.
Persist assignments authoritatively.
Refreshing, reconnecting, restarting or reclaiming an existing seat must not generate new missions.
Rehearsal assignments and progress must remain isolated from live assignments.
10. Final production mission bank
Use these exact twelve mission names, objectives and point values.
Do not substitute alternative missions or introduce additional production missions.
EASY — 10 points
Who Let the Dogs Out?
Get both other contestants to bark like dogs at least twice each.
Musical Chairs
Convince another contestant to swap seats with you, then persuade them to swap back within five minutes.
Identity Crisis
Invent a nickname for yourself, get it approved by the host and convince both other contestants to use it at least twice each.
Provide private nickname approval functionality through the host interface. This must not trigger a public announcement or reveal the mission.
MEDIUM — 20 points
The Encore
Get both contestants to sing the same song with you for at least five seconds on two occasions, at least 15 minutes apart, with no music playing and outside music rounds.
Team Spirit
Get both contestants to join you in two separate three-person group huddles, at least five minutes apart.
The Fortune Teller
Convince both contestants to let you read their palms for at least 30 seconds each, giving each a personalised prediction about their future.
HARD — 30 points
The American
Get another contestant to sustain a conversation with you in an American accent for at least 30 seconds without directly asking them to use the accent.
Personal Spa
Convince another contestant to willingly massage your shoulders for 60 consecutive seconds.
Identity Theft
Convince both contestants to perform their best impression of each other for at least 15 seconds each.
EXTREME — 40 points
Bad Hair Day
Persuade another contestant that a different hairstyle would suit them better and get them to change it for at least five minutes, without directly asking them to.
Supreme Authority
Convince both contestants to stand alongside you and simultaneously salute the game show host for at least three seconds.
The salute must be distinct from the existing Headmaster Rule gesture. Existing Headmaster interactions must not accidentally satisfy this mission.
Rest in Peace
Organise a funeral for an inanimate object involving both contestants, including a eulogy delivered by another contestant and a shared moment of silence lasting at least ten seconds.
11. Confidential registration briefing
After a contestant completes their existing registration and profile, but before the opening trailer launches, present their private mission briefing.
Suggested presentation:
STRICTLY CONFIDENTIAL
SHHHHH...
Your secret missions. Trust nobody.
Display four beautifully designed mission cards containing:

* Mission difficulty.
* Points value.
* Mission title.
* Exact confidential objective.
* Relevant status.

Explain that successfully completing missions or exposing another contestant's mission can contribute secret points towards the final championship result.
Communicate the following universal rule:
Every stated completion condition must be satisfied. Partial completion does not count. All completion claims are subject to host approval. Exposing another contestant requires a VAR review.
Additional universal rules:

* Missions only become active when the official show begins.
* No retrospective completion from before the show.
* Do not disclose an objective to obtain assistance.
* No mission collusion or trading assistance.
* Do not sabotage or deliberately interrupt active quiz gameplay.
* Directly requesting actions is permitted unless the particular mission expressly prohibits it.
* Participation in physical or social activities must be voluntary. Respect refusals.

The contestant acknowledges the briefing before returning to the lobby.
Maintain the existing registration experience and opening sequence.
Do not introduce another lengthy public tutorial or ceremony.

11A. Contestant onboarding and readiness
Extend the existing contestant registration experience with a brief, polished device orientation.
The purpose is to familiarise contestants with their personal interface without spoiling the upcoming gameplay mechanics, surprises or television demonstrations.
Registration sequence

1. Scan the QR code.
2. Complete the existing contestant profile.
3. Preview the personalised contestant card.
4. Complete the brief device orientation.
5. Receive and read the confidential SHHHHH... mission briefing.
6. Select I'M READY.
7. Return to the waiting lobby.

Device orientation
Target approximately 30–45 seconds, excluding time spent reading secret missions.
Use miniature representations or highlighted examples of the actual application controls so contestants can recognise them during gameplay.
Explain:

* Your controller: Your phone is used to answer questions, buzz in and interact with the show. Follow the television for instructions.
* Your inventory: Any powers you acquire will be accessible through your private inventory.
* Report a contestant: Use this control to report potential House Rule violations to the host.
* SHHHHH...: Review your confidential objectives and submit mission completion claims.
* Emergency Meetings: If you believe you've discovered another contestant's secret mission, you can call an emergency meeting. You must have a specific reason for your accusation. Incorrect accusations carry consequences.
* Outstanding forfeits: Show where contestants can review any outstanding obligations.

Keep explanations brief, approachable and focused on navigation rather than detailed gameplay rules.
Allow contestants to move backwards and forwards through the orientation at their own pace.
You have creative freedom over the presentation, animations, interface previews and wording.
Preserve the surprises
Do not disclose or explain:

* Individual power mechanics.
* Wheel of Chaos mechanics or probabilities.
* The Headmaster Rule.
* Specific House Rules.
* Individual game mechanics.
* Were You Paying Attention?
* Surprise question rewards.
* Hidden family content in Back Chat.
* The detailed finale or DECLASSIFIED presentation.

All existing public television explanations, demonstrations and ceremonies must remain intact.
This orientation supplements the television production. It does not replace it.
Contestant readiness
Distinguish between the following registration states:

* Awaiting connection.
* Creating profile.
* Completing orientation.
* Reading confidential briefing.
* Ready.

The host may privately inspect each contestant's registration progress.
The television should communicate only generic public readiness information, such as:

* Joining.
* Getting ready.
* Ready.

Never reveal confidential briefing progress, mission assignments or private information on the television.
The Start Show control should become available when all three contestants have completed onboarding, acknowledged their mission briefing and confirmed readiness.
The opening trailer must still be initiated manually by the host. Never automatically start the show.
Provide an appropriate authenticated host recovery or override mechanism for genuine technical problems.
Persistence and recovery
Persist onboarding progress, briefing acknowledgement and readiness authoritatively.
Refreshing, reconnecting or reclaiming an existing seat must not:

* Reset completed onboarding.
* Generate new secret missions.
* Duplicate registration.
* Lose readiness unnecessarily.
* Force contestants to repeat completed steps.

Allow contestants to revisit the basic device guide without affecting their existing state.
Extend rehearsal and simulation support so automated contestants can complete onboarding and become ready.
Test registration, privacy, interrupted onboarding, reconnects, readiness gating, host recovery and the existing opening sequence.
Maintain the established premium visual identity throughout.
This is a tightly scoped usability improvement within Phase 3.3, not an additional gameplay mechanic or separate development phase.

12. Visual direction
The private mission interface should feel premium, confidential and theatrical.
Consider confidential dossiers, classified documents, sealed mission cards, espionage-inspired typography and distinctive difficulty treatments.
These are creative suggestions, not rigid design requirements.
Maintain the established Big Fam Quiz identity whilst making this interface feel like a hidden layer of the game.
The design must be readable, practical and responsive on actual iPhones.
Do not produce a generic dashboard or administrative list.
You have creative freedom to make this exceptional.
13. Persistent SHHH control
Add a small, discreet SHHH control within the contestant interface.
It should be accessible throughout the evening wherever appropriate without obstructing active gameplay controls.
Opening it provides access to:

* The contestant's four secret missions.
* Their current statuses.
* Claim completion.
* Expose a contestant.

Contestants must never receive another contestant's confidential objectives, difficulty values or secret score data through their device or raw client payload.
The host may inspect all mission dossiers privately.
14. Mission states and eligibility
Support authoritative mission states equivalent to:

* Active.
* Completion claim pending.
* Under review, where applicable.
* Completed.
* Exposed.

Denied completion claims return the mission to Active.
Completed and exposed missions are terminal states except through an explicit, safe and auditable host correction mechanism.
An exposed mission cannot subsequently be completed.
A completed mission cannot subsequently be exposed.
All mission activity begins at the official show opening and ends before the awards ceremony.
Resolve outstanding eligible claims and exposures before DECLASSIFIED.
Do not implement intrusive recording, automatic surveillance or AI-based adjudication of physical interactions.
The host is the authority on whether objectives have actually been satisfied.
PART C — MISSION COMPLETION CLAIMS
15. Submitting a completion claim
When a contestant believes they have completed a mission:

1. Open SHHH.
2. Select the relevant active mission.
3. Select Claim completion.
4. Submit the claim.

The host privately receives:

* Contestant identity.
* Mission name.
* Exact objective.
* Difficulty.
* Value.
* Relevant mission status.

Queue the announcement until the next safe gameplay checkpoint.
Do not interrupt active gameplay.
16. Public announcement and adjudication
At the next eligible checkpoint, launch an appropriate theatrical announcement.
For example:
MISSION COMPLETED?
Keisha claims she has completed a secret mission.
The announcement must not initially reveal the objective, difficulty or points value.
The host receives two direct adjudication controls:

* Approve.
* Deny.

IMPORTANT: Ordinary secret mission completion claims do not require VAR.
This supersedes the earlier proposal requiring a full VAR sequence for all mission events.
Mission completion should be relatively quick.
17. Approved completion
If the host approves:

* Mark the mission Completed.
* Reveal the actual mission objective publicly.
* Present a celebratory verdict.
* Bank its full value privately.
* Update the contestant's mission interface.
* Return control to the host.

The public announcement must not reveal the mission's difficulty, point value or the contestant's secret points total.
Do not add these points to ordinary public leaderboards.
18. Denied completion
If the host denies:

* Present an unsuccessful completion verdict.
* Award no points.
* Return the mission to Active.
* Keep the objective confidential.
* Allow another legitimate attempt.
* Return control to the host.

Denied completion claims carry no points penalty.
Do not reveal a denied objective, because the contestant must retain the ability to attempt it secretly.
PART D — EMERGENCY MEETINGS
19. Exposing another contestant
A contestant who believes they have identified another contestant's secret mission may call an emergency meeting.
Their device flow is:

1. Open SHHH.
2. Select Expose a contestant.
3. Select the other contestant they wish to accuse.
4. Submit.

No written accusation is required.
Do not ask the accuser to select the suspected mission from a list.
They do not know the accused contestant's objectives.
Queue the exposure request until the next safe gameplay checkpoint.
Prevent duplicate submissions and repeated pending requests.
20. Emergency meeting presentation
Emergency Meetings must be substantially more dramatic than ordinary completion claims.
The confrontation occurs verbally in the room.
Suggested presentation:
EMERGENCY MEETING
Alise has called an emergency meeting.
ALISE VS KEIRA
Alise, present your accusation.
Creative possibilities include:

* A distinctive emergency alarm.
* Dramatic music.
* Red emergency graphics.
* Animated contestant portraits.
* Confrontation-style compositions.
* Dramatic transitions into VAR.

You have creative freedom over the execution.
The presentation should facilitate a genuine social confrontation rather than replace it with a text-based interaction.
The accuser must verbally identify one specific suspected objective.
Vague guesses or lists of several possible missions are not valid accusations.
21. Mandatory contextual VAR
Once the accusation has been presented, the host's only adjudication action is:
Initiate VAR Check.
The review must be linked to the exact exposure event.
The TV should communicate the contextual review, for example:
Checking the eligibility of Alise's secret mission exposure claim.
The host privately sees the accused contestant's eligible, unresolved missions.
Provide:

* Confirm.
* Deny.

22. Confirmed exposure
After Confirm, require an additional private host selection identifying which specific mission was correctly exposed.
Only eligible unresolved missions may be selected.
The TV remains in VAR until the selection is finalised.
Do not execute consequences merely because Confirm was tapped.
Once finalised:

* Mark the selected mission permanently Exposed.
* Remove the original owner's ability to complete it.
* Bank its full original value for the successful accuser.
* Reveal the exposed mission objective publicly.
* Present a dramatic successful exposure verdict.
* Update both private contestant interfaces.
* Return control to the host.

Do not publicly reveal the difficulty, point value or secret points total.
Example:
Exposing another contestant's Extreme mission transfers its 40 available secret points to the accuser.
The original owner loses the opportunity to earn those points. Do not deduct 40 points from their existing score.
23. Denied exposure
If the host denies the accusation:

* Present an unsuccessful exposure verdict.
* Do not reveal any of the accused contestant's objectives.
* Leave their missions unchanged.

The unsuccessful accuser chooses between:

* Losing ten secret points.
* Accepting a voluntary forfeit, using the existing show's shot terminology and appropriate non-alcoholic or other safe alternatives.

They must not receive both consequences.
The forfeit must not be mandatory alcohol consumption.
Use existing host-confirmed forfeit handling where appropriate, without incorrectly recording a House Rule offence.
If the contestant chooses the points penalty, debit their SECRET points ledger exactly once.
Do not debit their visible championship score or individual round score.
Maintain a reliable record of the chosen consequence and its resolution.
A genuine technical void or stale/ineligible claim must not automatically become a failed accusation.
Do not impose an unresolved penalty or forfeit silently.
24. Competing claims and exposure requests
Use first valid server-accepted submission order to determine adjudication priority.
Example A:

* Alise submits her completion claim.
* Keisha subsequently requests an exposure.
* Alise's earlier claim is resolved first.
* If approved, that mission is no longer eligible for exposure.
* If denied, it remains eligible.

Example B:

* Keisha submits an exposure request.
* Alise subsequently submits a completion claim.
* Keisha's exposure receives priority.
* If successful, the exposed mission can no longer be completed.
* If unsuccessful, the mission remains eligible for completion.

Exposure requests initially identify only the accused contestant.
Do not assume that a request concerns a particular mission until the verbal accusation and private host selection establish that fact.
Revalidate eligibility when resolving each event.
Deferring an announcement for production reasons must not reverse its authoritative priority.
Persist relevant submission ordering and event references.
Handle simultaneous requests, reconnects, stale events and competing claims safely.
PART E — CONTEXTUAL VAR
25. Scope and architectural objective
Extend the existing VAR infrastructure into a context-aware adjudication system specifically for social gameplay.
Do not create separate, incompatible VAR implementations.
Preserve the existing standalone VAR experience.
There are three relevant modes:
Instant social adjudication
The host delivers an immediate verdict for an ordinary social accusation.
Contextual VAR
A review is linked to an unresolved social gameplay event and its verdict automatically executes the appropriate consequences.
Standalone VAR
The existing independent entertainment sequence used for banter and spontaneous disputes.
Standalone VAR does not automatically resolve an unrelated pending gameplay event.
26. Final integration scope
Implement contextual VAR for:

* Contestant-reported ordinary House Rule violations.
* Eligible contestant bounty claims.
* Emergency Meeting secret mission exposures.

For ordinary social accusations and bounty claims, retain immediate verdict controls and add Initiate VAR Check.
For emergency meetings, contextual VAR is mandatory.
Ordinary secret mission completion claims use direct Approve/Deny.
Preserve the host's existing fast direct offence logging.
Preserve the existing separate Headmaster Rule mechanics.
DO NOT introduce contextual VAR into ordinary quiz answer adjudication.
This includes:

* Fastest Finger First.
* Typed answer grading.
* The Connection.
* Name That Tune.
* Specialist Round.
* Blind Bet.
* Back Chat.
* Other normal game-specific adjudication.

Arron is the host. His ordinary quiz judgements remain authoritative.
Do not refactor individual game engines simply to integrate VAR.
27. Contextual presentation and controls
Reuse the existing VAR visual identity, animations and sound.
Adapt the review wording to the originating event.
Examples:

* Checking a potential House Rule violation.
* Checking the eligibility of a bounty claim.
* Checking the eligibility of a secret mission exposure claim.

Use contestant names and relevant public context where appropriate.
Never expose confidential mission details or values during the review.
Contextual verdicts:

* House Rule violation: Guilty / Not Guilty.
* Bounty claim: Guilty / Not Guilty.
* Secret mission exposure: Confirm / Deny, followed by private mission selection when confirmed.

Preserve the existing standalone VAR controls and presentation.
28. Automatic consequences
A contextual VAR verdict must resolve its originating event.
Depending on context, this may include:

* Existing ordinary House Rule consequences.
* Bounty settlement.
* Existing accusation rewards or penalties.
* Mission status changes.
* Secret points transfers.
* Failed exposure consequences.
* Relevant event statistics.

The host must not need to manually reproduce consequences the originating system already understands.
Where appropriate, immediate adjudication and contextual adjudication should invoke the same underlying resolution logic.
Ensure:

* Authoritative originating event references.
* Exactly-once consequences.
* No duplicated scores or forfeits.
* No stale verdict application.
* No unrelated standalone VAR resolving a pending event.
* Persistent review states.
* Safe reconnect and restart recovery.
* Appropriate privacy boundaries.
* Correct gameplay resumption.

PART F — SECRET SCORING AND DECLASSIFIED
29. Secret points ledger
Maintain a dedicated secret points ledger or equivalent authoritative accounting mechanism.
It must support:

* Successful mission completion.
* Successful mission exposure.
* Failed exposure points penalties.
* Safe administrative corrections.

The original mission value may only be awarded once, either to its successful owner or successful exposer.
During ordinary gameplay:

* Secret points do not affect public leaderboard totals.
* Secret point values are not revealed during completion announcements or exposure verdicts.
* Other contestants cannot inspect another contestant's secret scoring information.
* Individual round scoring remains completely unaffected.

The host retains private visibility.
Secret scoring must survive refreshes, reconnects and crash recovery.
Transactions must be idempotent and auditable.
30. DECLASSIFIED
Introduce a dedicated premium finale sequence titled:
DECLASSIFIED
This is the culmination of the hidden competition.
Reveal:

* Each contestant's four original secret missions.
* Mission names and objectives.
* Difficulty and original value.
* Successfully completed missions.
* Exposed missions.
* The contestant who successfully exposed each compromised mission.
* Incomplete missions.
* Points obtained through exposures.
* Failed exposure points deductions.
* Each contestant's final secret points total.

Present all twelve original missions.
Use a host-paced reveal with exceptional production quality.
Consider declassified dossiers, document unsealing, redacted information becoming visible, animated mission outcomes and dramatic secret point totals.
Avoid excessive repetition or unnecessary presentation time.
You have creative freedom over the precise sequence.
31. Final championship integration
Apply secret points to final championship standings exactly once.
Either use an idempotent final settlement or derive the final score reliably from the ordinary championship ledger plus the secret ledger.
Do not double count secret points.
Secret points may genuinely change the overall champion.
However, DECLASSIFIED must reveal only secret scoring information.
Do not reveal combined championship totals, combined rankings or the champion before the existing finale reveal.
Ensure existing ranking-dependent awards are evaluated consistently against the correct final standings.
Preserve existing award definitions and reveal conventions. If there is a material conflict involving the Wooden Spoon or existing rank-dependent presentation, report it rather than silently redefining an award or changing the established sequence.
32. Final show order
Preserve the existing ending and insert DECLASSIFIED as follows:

1. Back Chat concludes.
2. Final round winner celebration.
3. Existing final-round production transitions.
4. Existing nine-award ceremony.
5. DECLASSIFIED.
6. Existing ten Night in Numbers statistics.
7. AND IT ALL COMES DOWN TO THIS.
8. Existing cinematic blackout, silence and bass transition.
9. Existing finale trailer.
10. Existing third-place reveal.
11. Existing champion reveal.
12. Existing runner-up reveal, celebration and credits.

Do not introduce a new conventional overall leaderboard screen ahead of the cinematic reveal.
Do not replace the existing finale.
PART G — OVERLAY COORDINATION
33. Shared interruption handling
The show already contains many theatrical interactions.
These new features must integrate into shared overlay and gameplay coordination rather than compete with existing events.
Potential interactions include:

* Memory challenges.
* Secret mission completion announcements.
* Emergency meetings.
* Contextual VAR.
* Standalone VAR.
* House Rule accusations.
* Bounties.
* Contestant power activations.
* Existing ceremonies and transitions.

Only compatible presentations may coexist.
Queue incompatible requests until appropriate safe checkpoints.
Preserve:

* Authoritative gameplay state.
* Timers.
* Current answers.
* Buzzer arbitration.
* Audio and recording states.
* Pending adjudication.
* Contestant device interfaces.

Do not lose or duplicate queued events.
34. Host control
Provide a compact, practical host-facing pending events queue.
The host should understand:

* What is pending.
* Who initiated it.
* Whether it can currently be presented.
* Whether action is required.

Provide appropriate launch, defer and recovery controls.
Do not overwhelm the normal host interface.
Do not require the host to navigate several unrelated screens to perform ordinary adjudication.
Maintain host-controlled resumption after substantial theatrical interruptions.
Avoid unnecessary interruption frequency.
The host must be able to continue running the actual show rather than spend the evening administering software.
PART H — STATISTICS AND PRODUCTION QUALITY
35. Statistics
Record genuine internal statistics for these new systems where practical.
Examples include:

* Memory challenge outcomes.
* Memory challenge points.
* Missions completed.
* Missions exposed.
* Successful and unsuccessful exposures.
* Denied completion claims.
* Secret points.
* Contextual versus standalone VAR reviews.
* Reviews by social context.

These statistics must derive from real authoritative events.
Keep secret mission statistics separate from ordinary House Rule, Headmaster and bounty statistics.
Do not silently change the meaning of existing locked statistics or awards.
Do not add any additional awards or Night in Numbers screens in this phase.
The existing nine awards and ten retrospective statistics remain the approved production sequence.
DECLASSIFIED is the new dedicated payoff for Secret Missions.
36. Production standards
All new presentations must feel like they were always part of The Big Fam Quiz of the Year 2026.
Maintain the existing high-quality British Saturday-night game-show art direction.
The experience should be:

* Theatrical.
* Playful.
* Dramatic.
* Distinctive.
* Premium.
* Readable from the sofa.
* Responsive.
* Consistent with the established identity.

Do not implement generic application modals as substitutes for major broadcast moments.
You have substantial creative freedom over:

* Embedded visual memory details.
* Memory challenge question design.
* Confidential mission cards.
* Secret mission announcements.
* Emergency Meeting presentation.
* Contextual VAR presentation.
* DECLASSIFIED.
* Animations, transitions, sound design and visual composition.

Preserve reduced-motion support and existing audio controls.
Do not compromise reliable gameplay for elaborate animation.
PART I — ENGINEERING, REHEARSAL AND ACCEPTANCE
37. Architectural safeguards
Reuse existing application infrastructure wherever practical:

* Authoritative Node/TypeScript server.
* Existing WebSocket protocol and role-filtered views.
* Stable contestant and gameplay identities.
* Existing championship and round ledgers.
* Crash-safe persistence.
* Existing authentication.
* Existing TV, host and contestant applications.
* Rehearsal isolation.
* Simulation tooling.

Ensure that secret mission data and secret scoring information are never unintentionally exposed through:

* Public TV state.
* Other contestants' WebSocket payloads.
* Unauthorised endpoints.
* Publicly accessible configuration containing live assignments.
* Client caches.
* Unnecessary logs.
* Reconnect responses.

Do not disclose private live assignments through the public repository.
Maintain reliable privacy boundaries and authoritative server-side eligibility validation.
38. Required testing
Extend the existing unit, integration, simulation and browser test coverage.
Memory challenges:

* Correct, incorrect and unanswered outcomes.
* Championship-only scoring.
* Actual visual detail eligibility.
* Skipped-screen ineligibility.
* Ten-second deadline.
* Duplicate submission prevention.
* Safe checkpoint activation.
* Host recovery and technical void handling.
* Correct return to gameplay.

Secret Missions:

* Exactly twelve production missions.
* Correct names, objectives, difficulty and values.
* Four unique missions per contestant.
* One mission from each difficulty tier.
* No duplicated assignments.
* Persistent allocation.
* Private registration briefing.
* Private nickname approval.
* Completion approval.
* Completion denial and subsequent retry.
* Terminal mission states.
* Successful exposure.
* Denied exposure.
* Failed exposure consequence choice.
* Exactly-once secret ledger transactions.
* No unauthorised disclosure.

Competing events:

* Simultaneous submissions.
* Completion submitted before exposure.
* Exposure submitted before completion.
* Denied earlier claims.
* Stale or ineligible missions.
* Repeated host verdict attempts.
* Deferring announcements without changing adjudication priority.

VAR:

* Immediate social adjudication.
* Contextual House Rule reviews.
* Contextual bounty reviews.
* Mandatory emergency meeting VAR.
* Confirm followed by specific mission selection.
* Standalone VAR independence.
* No regression in ordinary quiz grading.

Persistence and recovery:

* Contestant refresh and reconnect.
* Host refresh and reconnect.
* Refresh during VAR.
* Refresh during an emergency meeting.
* Pending claim recovery.
* Crash recovery.
* Authoritative event ordering.
* No duplicate announcements, points or consequences.
* Safe overlay handling and gameplay resumption.

Finale:

* All twelve original missions represented.
* Correct completed, incomplete and exposed outcomes.
* Correct secret points.
* Correct final championship calculation.
* Exactly-once final secret score application.
* No secret scoring leaked into ordinary leaderboards.
* No premature combined standings or champion reveal.
* Existing awards and Night in Numbers preserved.

39. Rehearsal and full-show simulation
Extend the existing rehearsal environment so the host can exercise the new systems without affecting live data.
Provide suitable simulation support for:

* Memory challenge responses.
* Mission completion claims.
* Denied completion claims.
* Emergency meetings.
* Successful exposures.
* Failed exposures.
* Both failed exposure consequence options.
* Contextual VAR.
* Standalone VAR.
* DECLASSIFIED.
* Final championship calculation.

Run a complete simulated show with all nine enabled rounds and the new features.
Ensure no flow depends on unimplemented human-only actions in simulated environments.
Rehearsal-only shortcuts must never become available in live mode.
40. Final regression and visual verification
Before declaring implementation complete:

* Run the full TypeScript/typecheck suite.
* Run all unit and integration tests.
* Run the full Chromium and WebKit browser regression.
* Run the production build.
* Run complete show simulations.
* Inspect representative TV screenshots.
* Inspect narrow phone and host interface screenshots.
* Verify privacy boundaries.
* Verify that existing gameplay remains intact.
* Verify that normal host operations remain fast.
* Verify the full ending from Back Chat through credits.

Do not claim physical iPhone, iPad, microphone, headphone or television testing has occurred unless it has actually occurred.
Clearly distinguish automated evidence from physical-device acceptance.
41. Documentation and checkpoint
Update the relevant repository documentation, including:

* CLAUDE.md where appropriate.
* Architecture documentation.
* Implementation status.
* Social gameplay specifications.
* Final feature specifications.
* Rehearsal instructions.
* Known limitations and production readiness requirements.

Record all relevant final decisions.
Create a local implementation checkpoint commit and suitable tag after successful verification.
Do not push without my explicit permission.
42. Final implementation report
Provide a comprehensive but practical report covering:

1. What has been implemented.
2. What existing infrastructure was reused.
3. Important architectural changes.
4. Final mission allocation and privacy behaviour, without publicly exposing actual live assignments.
5. Memory challenge question design and eligibility logic.
6. Secret scoring and competing claim handling.
7. Contextual VAR integration.
8. Overlay coordination.
9. DECLASSIFIED and final championship integration.
10. Exact automated test results.
11. Browser regression results.
12. Production build status.
13. Representative screenshot evidence.
14. Commit and tag information.
15. Remaining known limitations.
16. Physical-device and rehearsal requirements.
17. Any deviations from this specification and their reasons.

Do not silently omit incomplete functionality.
Do not declare the application production-ready solely because automated tests pass.
PART J — FEATURE FREEZE
43. Outstanding production requirements
The following remain outstanding unless subsequently demonstrated as complete:

* Private Arsenal specialist question bank.
* Final cinematic finale trailer.
* Actual iPhone microphone testing.
* Actual headphone playback testing.
* iPad host usability.
* Actual television and speaker playback.
* Verification of the music recordings' artist credits.
* Physical session recovery testing.
* Repository privacy.
* Full physical dress rehearsal.
* Final release checkpoint.

The deployment discussion remains deferred.
Do not migrate deployment infrastructure, introduce Netlify hosting, change the local server architecture or adopt a new HTTPS approach without my explicit instruction.
44. Final instruction
This is the final feature expansion for The Big Fam Quiz of the Year 2026.
Once this implementation is complete, the project enters FEATURE FREEZE.
We will subsequently concentrate on making the game reliable, polished and ready for the live event.
No additional gameplay mechanics.
No additional rounds.
No speculative powers.
No additional awards.
No unsolicited architectural redesign.
No unnecessary scope expansion.
Deliver the approved experience to an exceptional standard.
Make it feel like a professionally produced, fully interactive family television game show.
Then help us get it ready for Saturday.

---

# Implementation status (maintained by development)

`[x]` = verified by automated tests (Vitest + Playwright, Chromium and WebKit, on the show laptop). **Nothing in this phase has been tried on the physical iPhones, iPad, TV or speakers.** Baseline: tag `phase3.2-baseline` (Director's Cut + follow-ups; the four stale 6A browser steps fixed → 52/52).

## Where things live
| Piece | Files |
|---|---|
| Mission bank (12, exact wording) | `content/show/missions.json` (server-only: never imported by a client bundle) |
| Types | `src/shared/missions.ts` (missions, events, secret ledger, onboarding, memory) |
| Missions engine | `src/engine/missions.ts` — allocation, onboarding/readiness, claims, emergency meetings, consequences, hold/void/correct, nicknames, secret ledger, close, settlement, DECLASSIFIED data, views, stats |
| Memory challenges | `src/engine/memory.ts` (scenes, firing, scoring, host controls), `src/engine/memoryQuestions.ts` (server-only questions), `src/shared/memoryBank.ts` (the props the TV draws) |
| Contextual VAR (reports / bounty) | `caseVar` in `src/engine/chaos.ts`; the same `verdict()` decides it; `VarReview.context/eventId/verdict` |
| Show engine | `src/engine/show.ts` — `stepSecret` (per change and per tick), phase `declassified`, `show.declassified[Step]`, `show.forceReady`, `show.simMission`, Start Show gate, game held while a secret overlay is up, rehearsal jump/reset handling; `src/engine/desk.ts` (lobby readiness, the moment's cue, DECLASSIFIED steps) |
| Phone | `src/client/play/SecretPhone.tsx` + `secret.css` (onboarding, briefing, 🤫 sheet, penalty card, mission moment, memory answers) |
| Host | `src/client/host/SecretDesk.tsx` (the moment's decision, pending queue, nicknames, memory controls), lobby stages + Mark ready (`Desk.tsx`), VAR button on report verdicts and the private dossiers (`ChaosPanel.tsx`), rehearsal 🤖 Sim claim / 🤖 Sim meeting (`HostApp.tsx`) |
| TV | `src/client/tv/Secret.tsx` (memory, MISSION COMPLETED?, EMERGENCY MEETING, DECLASSIFIED, planted props), contextual `Var` (`Overlays.tsx`), lobby readiness (`Opening.tsx`), props placed by `plantedScene` (`TvApp.tsx`) |

## Decisions and defaults (delegated; the producer may change them)
- **Claims and meetings open when the games begin** (the Headmaster Rule onwards, same window as reports) and close when the awards start. Missions are "active" from the official opening (anything done during the introductions can be claimed once claims open). They are presented only at act titles, game intros, games (safe moments only), round ends and transitions; never over the opening ceremony, the wheel, the awards or the finale.
- **Strict order:** claims and meetings are presented and decided in server-accepted order (`seq`). "Hold" on an event holds everything behind it, so deferring never changes priority. Each event is revalidated when it comes up (a claim on a mission that was exposed meanwhile is voided, never a failed accusation).
- **The game is held while a memory challenge, claim or meeting is on the TV** (game actions refused; the Host continues afterwards). They only ever appear at a safe moment, so no running clock is interrupted.
- **Failed meeting forfeit** = an obligation in the existing Shots owed list (reason `exposure`): Host-only ✓ Done / ✕ cancel; never a House Rule offence; not payable with Buy Your Freedom or Diplomatic Immunity. The phone says "a shot — soft drinks welcome". The producer's 8 Dec decision "forfeits stay a shot" is unchanged for House Rule forfeits.
- **Memory challenge timing:** armed when a round starts for a random moment 1–5 minutes in; fires at the first moment after that when nothing is live, nothing is on the TV, the show isn't paused and no game action has happened for 6 s (so reveals have played). If the game finishes first it fires on the game's own recap. If nothing eligible was on screen it is skipped (logged). The Host can launch it now, skip it, void it or excuse one contestant (technical). An approved exception to "no auto-advance": it never moves the show on.
- **Eligibility:** a detail counts only if its scene was on the TV for ≥ 2.5 s with no takeover on top (`memory.seen`). Game 1 asks about the opening; later rounds ask about the most recently completed round. 34 details (4 opening + 3 per game incl. 06B), no detail asked twice.
- **Secret points into the championship:** settled at DECLASSIFIED (or when the Host skips it to the finale) as `secret:<id>` adjustments, rebuilt from the secret ledger each time → exactly once. Nothing shows a combined total before the finale. Memory points are ordinary championship adjustments (`memory:<challenge>:<id>`) and appear in later leaderboards.
- **Rehearsal reset keeps the seats' dossiers and onboarding** (missions back to active, secret points cleared); a New show session draws a new allocation.
- **Browser tests:** the e2e server sets `memoryAuto` off (`QB_MEMORY_AUTO=1` turns it on) so long game tests are never interrupted; the show and unit tests fire automatically.
- **Pronouns:** the TV says "claims to have completed a secret mission" (the brief's example used "she").

## Checklist
- [x] 12 missions, exact names/objectives/values; one per tier per contestant; each assigned once; persisted per state; rehearsal separate (`phase33.test.ts`).
- [x] Onboarding: 6-card phone tour (back/forward), STRICTLY CONFIDENTIAL briefing (four cards + the universal rule + rules), I'M READY; progress on the server; Start Show waits for all three; Host "Mark ready" override; TV shows joining / getting ready / ready only; guide revisitable; sims ready automatically.
- [x] 🤫 control in the phone header (own dossier, statuses, claim, expose, Identity Crisis nickname request); private nickname approval on the host desk.
- [x] Claims → MISSION COMPLETED? → Approve (objective revealed, value banked secretly) / Deny (objective stays secret, retry allowed, no penalty).
- [x] Emergency meetings → EMERGENCY MEETING (A VS B) → Initiate VAR Check (mandatory) → Confirm → private selection of an unresolved mission (TV stays in VAR) → EXPOSED (value to the accuser) | Deny → failed: the accuser chooses −10 secret or a forfeit (Host fallback buttons), never both.
- [x] Contextual VAR on reports and bounty claims (Initiate VAR Check next to Guilty / Not guilty; same consequences); standalone VAR unchanged and independent.
- [x] Competing events (both examples), hold/release, void, revalidation, repeated verdicts refused.
- [x] Were You Paying Attention?: planted props, seen-scene eligibility, one per round, safe+quiet checkpoint, 10-s authoritative window, private lock-in, +15/−5/−5 championship only (Correction 03), THE VERDICT → IT WAS RIGHT THERE… then Host continue, launch/skip/void/excuse, sims answer.
- [x] DECLASSIFIED between the awards and Night in Numbers: title → one dossier per contestant (four missions: tier, value, objective, completed / exposed by / incomplete; exposures gained; failed-meeting deductions; secret total) → secret totals only → the night in numbers.
- [x] Secret points settled exactly once; podium includes them; no combined totals before the finale; awards unaffected (none depends on championship totals). The producer then removed The Wooden Spoon entirely (9 Dec): **eight awards**.
- [x] Stats (host only, never in the locked awards / Night in Numbers): completed, exposed, denied claims, successful / failed meetings, voids, VAR contextual vs standalone, by context, secret totals.
- [~] "Run a complete simulated show with all nine rounds and the new features": the rehearsal sims cover onboarding, memory answers and penalty choices, and the Host's 🤖 Sim claim / 🤖 Sim meeting exercise claims and meetings through the real validation; the automated full-show run is `show.spec` (all games) plus `phase33.spec` (every new system end to end). A single automated run combining all nine rounds with every new feature has not been done.
- [?] Physical devices: the onboarding and dossier on real iPhones, the 🤫 sheet during real rounds, the host desk on the iPad Mini, TV legibility of the planted props from the sofa, audio of the new stings.
