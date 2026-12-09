# PHASE 4.1 — PRODUCTION REFINEMENTS

Supplied by the producer on 9 December 2026. Preserved verbatim below; the living implementation status follows it.

## The brief (verbatim)

The Big Fam Quiz of the Year 2026
Phase 4.1 — Production Refinements
Phase 3.3 is complete and locally checkpointed at commit `6030378`, tagged `phase3.3`.
We are preparing for the full production walkthrough.
Following further consideration of the contestant experience, I want to make several targeted refinements to simplify interactions, encourage natural social gameplay and reduce the need for me to remind contestants about available functionality.
Our overarching design philosophy is:
The television is the spectacle.
The phones are the controllers.
The room is where the game happens.
The software should facilitate, record and dramatise the entertainment rather than dictate every social interaction.
This is a focused refinement batch. Do not undertake unrelated feature development or architectural redesign.
1. Restore three ordinary House Rules
Increase the maximum number of simultaneously active ordinary House Rules from two to three.
The permanent Headmaster Rule remains entirely separate.
This means:

* Maximum three active ordinary House Rules.
* One additional permanent Headmaster Rule.
* The Headmaster Rule does not occupy an ordinary rule slot.
* Existing round winner entitlement to introduce a House Rule remains unchanged.
* When three ordinary rules are active, introducing another requires replacing one of the existing three.
* The host retains existing authority to repeal rules.
* Existing powers, bounties, reporting, forfeits and rule enforcement remain unchanged.

Update all relevant:

* Server-side limits and validation.
* Host controls.
* Contestant rule reference interfaces.
* Television rule announcements.
* Opening House Rules explanations and demonstrations.
* Rule replacement interfaces.
* Rehearsal simulations.
* Documentation and automated tests.

Ensure the third rule is accommodated elegantly without overcrowding existing interfaces.
Do not inadvertently apply ordinary House Rule mechanics to the permanent Headmaster Rule.
2. Verbal offence reporting and host attribution
The current digital contestant reporting system is functional, but I expect contestants to naturally call each other out verbally.
For example:
Keisha notices Alise drinking with the wrong hand and shouts:
“Arron! Alise just drank with her right hand!”
I want to record this quickly through my existing host offence controls, without requiring Keisha to submit a separate digital report.
Host interaction
Extend the existing host offence-reporting flow to support reporter attribution.
The preferred interaction is:

1. Select the offender.
2. Select the broken rule.
3. Select who caught them, if applicable.
4. Adjudicate the incident.

The reporter selection should default to Host.
Provide easily accessible contestant selections without requiring an unnecessary additional submenu or separate Give Credit workflow.
Exclude the offender from eligible reporter selections.
The interface must remain extremely fast to operate on my iPad Mini.
Attribution behaviour
A verbally reported offence attributed to a contestant must receive the same applicable treatment as an equivalent digital report.
This includes existing:

* Reporting rewards.
* Successful accusation statistics.
* Failed accusation statistics and penalties.
* Relevant award eligibility.
* Bounty eligibility.
* Contextual VAR.
* Snitches Get Stitches targeting.
* Other applicable social gameplay consequences.

Inspect the current codebase to establish the exact existing rewards, terminology and resolution behaviour.
Do not invent new reporting rewards or duplicate existing mechanics.
Reuse the existing authoritative report and adjudication infrastructure.
Host-witnessed offences
If I independently witness an offence and record it without attributing a reporter, it remains a host-originated offence.
No contestant receives reporting credit.
Preserve the existing distinction between the person who identifies an offence and the host who adjudicates it.
Adjudication
For a contestant-attributed verbal accusation, retain appropriate immediate verdict controls and the option to initiate contextual VAR.
A disputed verbal accusation should be capable of producing the same consequences as a disputed digital accusation.
Preserve the existing fast path for genuinely host-originated offences.
Television presentation
Where a contestant is credited with identifying an offence, include their attribution naturally within the existing offence spectacle.
I am also happy to announce verbally who has grassed up whom.
Do not introduce unnecessary additional announcement sequences.
Duplicate prevention
Ensure an incident cannot receive duplicate reporting rewards or consequences simply because it was reported verbally and digitally.
Allow the host to identify or dismiss duplicate pending reports concerning the same incident without penalising a genuine duplicate as a false accusation.
Avoid complicated automatic incident-matching logic that could incorrectly merge separate offences.
Digital reporting
Retain the existing contestant-facing digital reporting functionality.
Verbal reporting is now the preferred natural interaction, but digital reporting remains a fully supported alternative.
Do not remove functionality simply because contestants might not use it.
3. Verbal bounty eligibility
Contestants must be able to benefit from existing active bounties through verbally reported offences attributed by the host.
For example, I may announce:
“I'm putting a 20-point bounty on the next person caught breaking Left Hand Only.”
If a contestant subsequently identifies an eligible offence verbally, I should be able to attribute the report and resolve the existing bounty appropriately.
Preserve the existing:

* Bounty eligibility requirements.
* Reward values.
* Claim and settlement rules.
* Failed claim consequences.
* Bounty statistics.
* Contextual VAR behaviour.

Where existing bounty mechanics distinguish ordinary reports from explicit bounty claims, provide a straightforward host-side way to make that distinction for verbal accusations.
Do not automatically convert every verbal report into a bounty claim.
Reuse the existing bounty resolution logic and prevent duplicate settlement through digital and verbal pathways.
No new bounty mechanics are required.
4. Remove the Wooden Spoon award
Remove the Wooden Spoon from the end-of-night awards ceremony.
I no longer want to reward poor performance, and the award is unnecessary given the existing cinematic championship reveal.
The final eight award categories are:

1. Most Wanted.
2. The Worst Student.
3. Bonnie & Clyde.
4. Above the Law.
5. The Sniper.
6. The Mastermind.
7. The Biggest Snitch.
8. The Serial Accuser.

Preserve all eight remaining award definitions and mechanics.
Do not introduce a replacement award.
Remove the Wooden Spoon from relevant active award configuration, presentation sequencing, ceremony counts, documentation and tests.
Unused artwork may remain if removing it risks unnecessary changes.
Preserve compatibility with existing saved sessions.
The ten Night in Numbers statistics, DECLASSIFIED and cinematic finale remain unchanged.
5. Contestant experience — no manual reminders required
The application now contains numerous interconnected mechanics.
Whilst I understand them through development and rehearsal, my contestants will experience the show for the first time on Saturday.
I do not want to spend the evening reminding contestants to use particular buttons, remember their powers, report offences or participate in optional mechanics.
The entire show must remain enjoyable and fully playable even if contestants choose not to use optional social functionality.
Mandatory interactions
Every interaction required for normal show progression should be automatically presented to the appropriate contestant at the appropriate moment.
Review the existing flows for:

* Registration and readiness.
* Contestant introductions.
* Answer submission.
* Buzzer interactions.
* Wheel of Chaos spins.
* Round winner House Rule creation.
* Memory challenges.
* Back Chat recording and guessing.
* Back Chat betting opportunities.
* Other existing required contestant interactions.

Contestants should not need to remember to navigate to a particular section of their phone simply to progress the show.
Where a decision is optional but automatically presented, such as betting or introducing a new House Rule, retain the existing ability to decline, skip or resolve it appropriately.
Maintain existing host-controlled progression and recovery mechanisms.
Optional interactions
The following should remain discoverable and accessible, but must not become obligations:

* Activating contestant powers.
* Digitally reporting offences.
* Claiming bounties.
* Attempting secret missions.
* Claiming mission completion.
* Calling emergency meetings.
* Reviewing outstanding forfeits.

Do not introduce:

* Repeated reminder notifications.
* Intrusive pop-ups encouraging optional power usage.
* Prompts telling contestants to report one another.
* Mandatory secret mission participation.
* Forced emergency meetings.
* Progression gates requiring optional social features to be used.
* Additional tutorials or ceremonies.

Existing persistent indicators and contextual controls are sufficient.
If contestants forget to use some optional mechanics, that is perfectly acceptable.
The success of the evening is not measured by whether every feature is used.
Host-led engagement
I will naturally encourage interaction through verbal announcements, banter, bounties and my role as host.
The application should support those interactions without requiring me to repeatedly explain how to use the software.
Inspect the existing implementation and make only targeted changes where genuine progression friction or unnecessary contestant navigation exists.
If a flow already behaves correctly, leave it alone.
6. Game 06A — explicitly excluded
Do not modify Name That Tune in this implementation batch.
I am separately preparing an expanded music bank and additional audio recordings.
Until I provide those assets and authorise the music changes:

* Retain the existing ten songs.
* Retain the existing playback durations.
* Retain the existing scoring.
* Retain existing clues and artist bonuses.
* Do not introduce the proposed half-second tier.
* Do not add placeholder tracks.
* Do not change the round's current production configuration.

Game 06B remains disabled by default.
7. Rehearsal and acceptance testing
We are approaching the full production walkthrough.
I want to distinguish between two forms of acceptance testing.
A. Natural full-show progression
Verify that all nine enabled rounds can be completed from registration through the final credits using normal host progression and existing automatic simulated contestant responses.
The show must not require optional social interactions to occur.
For example, a complete show should remain possible if:

* Nobody activates a power.
* Nobody reports an offence.
* Nobody claims a bounty.
* Nobody completes a secret mission.
* Nobody calls an emergency meeting.

DECLASSIFIED and the existing retrospective statistics must still work correctly with zero qualifying activity.
Existing award eligibility and no-qualifier behaviour must remain intact.
Mandatory interactions must still be presented automatically.
B. Targeted social gameplay testing
Separately verify:

* Three simultaneous ordinary House Rules.
* The permanent Headmaster Rule remaining separate.
* Introducing a third ordinary rule.
* Replacing a rule when all three slots are occupied.
* Host-originated offences.
* Contestant-attributed verbal offences.
* Existing digital reports.
* Correct and incorrect accusations.
* Contextual VAR on attributed verbal reports.
* Verbal bounty claims.
* Existing digital bounty claims.
* Correct reporting reward attribution.
* Snitches Get Stitches targeting the actual reporter.
* Duplicate report handling.
* Correct award and retrospective statistics.
* Eight-award ceremony progression.
* Existing session persistence and recovery.

Preserve all previously implemented gameplay.
8. Verification and implementation report
Keep these changes focused.
Run appropriate targeted tests, typecheck, the complete unit suite, the full Chromium and WebKit regression and the production build.
The previous Phase 3.3 full browser run produced 49/54 passing tests before the rehearsal onboarding issue was corrected. The affected specifications subsequently passed 14/14.
I want a clean full regression against the final corrected implementation before release.
Inspect relevant television, contestant and host layouts, particularly the additional House Rule and host reporter selection.
Update relevant repository documentation.
Create a local checkpoint commit after successful verification.
Do not push to GitHub without my explicit instruction.
Report:

* Changes implemented.
* Existing functionality reused.
* Any changes to reporting rewards or terminology, if required.
* Test results.
* Remaining issues.
* Commit information.
* Exact restart instructions.
* Any deviations from this specification.

Do not claim physical-device acceptance unless it has actually occurred.
9. Final scope restriction
This is a targeted usability and production refinement batch.
Do not introduce unrelated features.
Do not change deployment infrastructure.
Do not redesign existing games.
Do not expand the music round yet.
Once these refinements are complete, we will conduct the full manual walkthrough and physical production rehearsal.
The priority is now reliability, simplicity and delivering an exceptional evening on Saturday.

---

# Implementation status (maintained by development)

Automated evidence only (Vitest + Playwright, Chromium and WebKit). **Not tried on the physical kit.** Delivered together with Phase 4.2 (`docs/19-phase-4-2.md`) in one checkpoint.

- [x] **Three ordinary House Rules** (`whole-show.json → maxRules: 3`): server validation, the fourth needs a replacement, Headmaster Rule never a slot; host repeal unchanged; TV House Rules intro ("Three at a time"), TV rules board (fits three), phone rules sheet, phone replacement picker ("3 rules already — pick one to replace"), Executive Order wording ("If every slot is full"). Tests: `wholeShow.test.ts` (third fits, fourth replaces), `phase41.test.ts`, `phase41.spec.ts` (screenshots `p41-*-02/03`).
- [x] **Verbal reports with credit** — RULE BREAK! → offender → rule step with a **Caught by** row (🎤 Me = default; the other contestants; never the offender; hidden when the Host is the offender) → tap the rule. Me = the existing host-originated offence (unchanged fast path). A contestant = the **same report a phone makes** (`verbalReport` → `accuse(…, 'verbal')`): same checks, Guilty / Not guilty / Initiate VAR Check, Certified Grass statistic, Contempt of Quiz −5, Biggest Snitch / Serial Accuser, Snitches target, Night in Numbers. TV shows "Caught by <name>" in the existing report card; no new sequence. No new rewards or terminology.
- [x] **Verbal bounty claims** — when a bounty is on the offender and a contestant is credited, a "🎯 Bounty claim (n)" toggle appears; only then is it a bounty claim (existing reward / Bounty Blunder / settlement; a digital claim afterwards finds no bounty). Ordinary verbal reports never touch the bounty.
- [x] **Duplicates** — a second pending report of the same person + rule is refused (phone or verbal); the Host can close any pending report with "Duplicate — dismiss (no penalty)" (no reward, no penalty, no statistic). No automatic incident matching.
- [x] **The Wooden Spoon removed** (commit `1d919d4`, pushed): eight awards; saved sessions unaffected; trophy art left in place.
- [x] **Contestant experience review** — every required step already appears by itself (onboarding, ceremony handover, answers/buzzers, wheel spin, House Rule card, memory challenge, Back Chat record/guess/bet). One genuine friction fixed: an unwritten House Rule card took the top of the phone during the **Wheel of Chaos**, pushing the spin button off screen — it is now the one-line "write it between games" chip during the wheel (as it already was during games). No reminders or gates added.
- [x] **Natural full show** — `fullshow.spec.ts`: default show (06B off) from registration (tour + briefing + I'M READY) through every round's wheel (phones spin), all nine rounds (incl. 12 Back Chat turns), scheduled leaderboards, the awards, DECLASSIFIED with zero activity (twelve incomplete missions, secret points 0), Night in Numbers, finale and credits — with no power, report, bounty, mission claim or meeting.
- Deviation: none. (The "Snitches Get Stitches targeting the actual reporter" check is covered by `phase41.test.ts`; Phase 4.2 later clarified the power to transfer-and-double.)
