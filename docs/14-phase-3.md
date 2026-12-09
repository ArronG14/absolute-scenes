# PHASE 3 — THE CHAOS EXPANSION

Supplied by the producer on 8 December 2026. The brief and Section 15 of the updated Phase 2 specification are preserved verbatim below; the living implementation status follows them. Authority: this file for Phase 3; `docs/11-phase-2.md` / `docs/10-whole-show.md` otherwise.

## The brief (verbatim)

THE BIG FAM QUIZ OF THE YEAR 2026
Phase 3 — The Chaos Expansion
The first physical playthrough was an enormous success. I completed the entire show in approximately 58 minutes whilst rushing through the gameplay, and the application exceeded my expectations considerably.
I anticipate the real event lasting approximately two hours once contestant deliberation, banter, drinks, celebrations and other natural interruptions are considered.
I am extremely happy with the existing application. Preserve it.
This is intended to be our final substantial gameplay expansion before completing the outstanding music content, private Arsenal question bank and final production rehearsal.
1. Documentation and authority
Read the three attached updated documents.
In particular, Section 15 of the Phase 2 Broadcast Production & Show Experience specification is the authoritative implementation brief for Phase 3.
Where earlier requirements conflict with Section 15, Section 15 takes precedence.
Read the repository's existing implementation documentation and inspect the actual architecture before making changes.
Preserve a local checkpoint of the current working application before beginning. Do not push to a public repository.
2. Implementation scope
Implement:

* Contestant-led rule-break accusations.
* Host guilty/not-guilty verdicts.
* Certified Grass commendations and Contempt of Quiz penalties.
* The Headmaster's Bounty.
* The Wheel of Chaos.
* Seven collectible contestant powers.
* Persistent timed power indicators.
* First-use animated explanations.
* Reduced House Rule capacity.
* Revised end-of-show awards.

Do not redesign the existing games, alter their scoring, replace their visual identities or change the existing opening ceremony or grand finale.
3. House Rules
Reduce the maximum number of ordinary active House Rules from three to two.
The permanent Headmaster's Rule remains separate and does not occupy either slot.
The initial host-created rule occupies one ordinary slot and remains replaceable.
Preserve existing round-winner rule creation, host approval, rule replacement and repeal functionality.
Temporary power restrictions do not occupy ordinary House Rule slots.
4. Contestant-led rule-break accusations
Introduce a small, easily accessible alarm symbol on contestant phones throughout applicable gameplay.
Contestants can select another contestant and the rule they believe has been broken.
Submitting an accusation triggers the existing rule-break alarm and television takeover at a safe interruption point.
The television should identify the accuser, accused and alleged offence, and prominently display:
AWAITING THE HEADMASTER'S VERDICT
The host iPad presents two clear actions:

* Guilty.
* Not Guilty.

The host retains ultimate authority.
Guilty
Display a theatrical guilty verdict with appropriate gavel sound and animation.
Record the offence against the actual offender and trigger the normal optional forfeit.
Award the reporting contestant one Certified Grass commendation.
This is a statistical commendation, not an automatic championship point reward.
Not Guilty
Display a theatrical dismissal and gavel animation.
The reporting contestant receives a five-point championship deduction for:
CONTEMPT OF QUIZ
Record one unsuccessful accusation.
The accused receives no offence or forfeit.
Preserve the host's existing fast direct Rule Break and Headmaster controls.
Host-originated offences do not award Certified Grass commendations.
Keep all accumulated offence and accusation statistics private until appropriate end-of-show reveals.
Explain contestant reporting during the existing initial House Rules demonstration.
5. Headmaster's Bounty
The host can place a bounty on a contestant through the existing Chaos Panel.
The host selects the target and championship point reward.
Use a spectacular wanted-poster television announcement incorporating the target's registered portrait, preferred name and reward.
Maintain a small, unobtrusive active bounty indicator during gameplay.
Only one bounty should be active at a time.
The host can withdraw an active bounty.
Claiming a bounty
While a bounty is active, eligible opponents have a dedicated Claim Bounty action on their phones.
The bounty target is already selected. They only need to select the rule they witnessed being broken.
A bounty claim triggers the same alarm and awaiting-verdict sequence as an ordinary accusation.
Successful claim

* Award the claimant the full bounty value in championship points.
* Award one Certified Grass commendation.
* Record the actual offender's offence and normal optional forfeit.
* Remove the bounty.

Unsuccessful claim

* Deduct half the bounty value from the claimant's championship points.
* Announce BOUNTY BLUNDER.
* Record one unsuccessful accusation.
* Leave the bounty active.

The failed bounty penalty replaces the ordinary five-point false accusation penalty. Do not apply both.
An ordinary rule report is not automatically a bounty claim.
First-use explanation
The first time a bounty is placed, follow the wanted-poster announcement with a short animated, host-paced explanation using the same premium demonstration style as the existing games.
Show how contestants claim the bounty, how the host determines the outcome and the reward versus potential deduction.
Use the actual bounty amount selected by the host.
Every subsequent bounty placement only requires the normal announcement.
6. Wheel of Chaos
Introduce a new recurring show segment:
THE WHEEL OF CHAOS
Every contestant receives one free spin before every playable round, including Game 01.
After subsequent rounds, preserve the existing round-winner celebration and House Rule opportunity before entering the next wheel segment. Preserve scheduled overall leaderboard reveals.
There are nine playable rounds, meaning 27 total power acquisition opportunities across three contestants.
Keep these sequences quick, entertaining and visually spectacular.
Contestants spin individually using their phones, with simultaneous participation where practical.
The wheel awards one of seven powers.
Results and inventories remain private until activation, except for existing publicly visible immunity activation behaviour.
Duplicate powers are permitted. Powers can be accumulated, are individually single-use and expire at the end of the championship.
The server determines outcomes authoritatively and prevents duplicate awards, retries or reconnects from creating additional spins.
7. Collectible powers
Diplomatic Immunity
Award one additional use of the existing Diplomatic Immunity mechanic.
Preserve existing question-based immunity opportunities.
Partners in Crime
Select another contestant.
For three minutes of active gameplay, whenever either partner receives a rule-break forfeit, both receive the applicable optional forfeit.
Only the actual offender receives the offence statistic.
Announce the partnership theatrically, then shrink into a small persistent purple banner in the top-right area of the TV.
The banner displays both contestant portraits and a live countdown.
Normal gameplay continues.
When the effect expires, briefly announce its expiry and remove the banner.
Above the Law
Secretly select another contestant.
The next time that contestant commits a confirmed rule break, their normal forfeit is doubled, subject to the agreed safety limitations.
The target does not know beforehand.
Reveal the power theatrically when triggered.
Snitches Get Stitches
A reactive power.
When another contestant successfully reports you, redirect your forfeit directly back to the reporting contestant.
The original offender retains the offence statistic.
The reporter retains their Certified Grass commendation and any successfully claimed bounty points.
Only the forfeit is redirected.
Executive Order
Allows a contestant to introduce an ordinary House Rule without winning a round.
Use the existing rule creation and host approval workflow.
If both ordinary House Rule slots are occupied, the contestant chooses which one to replace.
The permanent Headmaster's Rule cannot be replaced.
Silence, Peasant
Select another contestant.
For three minutes of active gameplay, that contestant cannot speak unnecessarily.
They may speak when answering a question or when required by gameplay, essential communication, accessibility or safety.
Unnecessary speech becomes a reportable offence.
Announce the power dramatically, then display a small persistent blue TV banner containing the target's portrait and live countdown.
Normal gameplay continues.
When the effect expires, briefly announce its expiry and remove the banner.
I've Been Framed!
A reactive power.
When found guilty of a rule break, select another contestant to complete the forfeit instead.
The original offender still receives the offence statistic.
The selected contestant receives the forfeit but does not receive an offence statistic.
8. Power explanations and presentation
The first time any contestant receives a particular power, display a bespoke animated explanation on the shared television.
Use the same quality and explanatory approach as the existing game demonstrations.
Explain:

* What the power does.
* When it can be used.
* How to activate it.
* Who it affects.
* Any relevant duration or limitations.

Track discovery globally across the session.
Once a power has been explained to the room, do not repeat its explanation when another contestant receives it.
The tutorial should not reveal which contestant received the power.
Every contestant can privately review instructions for powers in their own inventory.
Provide host-controlled continuation and recovery consistent with existing game demonstrations.
The wheel, powers, accusations, verdicts and bounty announcements should meet the same exceptionally high presentation standard as the existing application.
Creative freedom over animations, typography, compositions, lighting, particles, sound effects and visual direction is encouraged.
Avoid generic website modals and basic administrative-looking overlays.
9. Power interactions
Follow the resolution rules in Section 15 of the attached specification.
Maintain a clear distinction between:

* The actual offence.
* The successful or unsuccessful accusation.
* Championship point adjustments.
* The recipient of the forfeit.

A redirected or shared forfeit must never create a fictional additional offence.
Prevent unlimited chains, repeated redirections and duplicate consumption of powers.
Preserve existing Diplomatic Immunity behaviour.
Timed effects pause during formal breaks and applicable gameplay pauses and resume correctly.
Ensure multiple banners can coexist without obscuring important gameplay information.
Forfeits remain optional, with non-alcoholic alternatives available. Do not increase alcohol consumption through stacked powers or doubled forfeits.
10. Revised awards ceremony
The final awards lineup is exactly:

1. Public Enemy No. 1 — most House Rule offences.
2. The Worst Student — most Headmaster offences.
3. Above the Law — most Diplomatic Immunities redeemed.
4. The Sniper — highest eligible answer accuracy.
5. The Mastermind — highest Specialist Round score.
6. The Wooden Spoon — most outright last-place round finishes.
7. The Biggest Snitch — most successful contestant accusations.
8. The Serial Accuser — most unsuccessful contestant accusations.

Remove The High Roller and Financial Ruin from the awards ceremony.
Retain their underlying statistics for other appropriate uses, including the Night in Numbers retrospective.
Successful bounty claims contribute towards The Biggest Snitch.
Unsuccessful bounty claims contribute towards The Serial Accuser.
Arron is excluded from both accusation awards. Preserve existing eligibility for all other awards.
Preserve existing joint-award handling and skip awards with no qualifying activity.
The overall championship trophy and grand finale remain separate and unchanged.
11. Gameplay integrity
All newly introduced point rewards and deductions affect the overall championship only.
They must not alter individual round scores, round winners or the right to create House Rules through winning rounds.
Preserve existing concealed championship standings.
Reuse existing score adjustment, offence tracking, animation, audio, pause/resume, profile, recovery and WebSocket infrastructure wherever appropriate.
Ensure accusations and other social interruptions cannot break active question timers, submitted answers, buzzer arbitration or music playback.
Maintain server-authoritative validation, private inventories, reconnect behaviour and idempotency.
12. Rehearsal Mode
Preserve the existing Phase 2.2 rehearsal functionality.
Simulated contestants should automatically spin the wheel and complete required interactions so a hybrid rehearsal remains straightforward.
Do not introduce unnecessary testing dashboards or bot management interfaces.
Prevent simulated contestants from creating excessive unsolicited social interruptions.
Preserve complete isolation between rehearsal and live championship sessions.
I must still be able to test the application using my laptop as the TV, iPad as host and iPhone as one real contestant alongside two simulated contestants.
13. Explicit exclusions
Do not implement:

* Game 09.
* A separate championship gambling system.
* Smart-home or lighting integration.
* New gameplay rounds.
* Changes to existing question banks.
* Replacement opening or finale media.
* Unrelated feature enhancements.

Games 06A and 06B final recordings and personalised content, and my private Arsenal question bank, will be supplied separately.
14. Testing and delivery
Run the existing unit and browser regression suites, TypeScript checks and production build.
Add focused coverage for:

* Guilty and not-guilty accusations.
* Duplicate accusations and verdicts.
* Successful and unsuccessful bounty claims.
* Bounty reward and deduction accuracy.
* Wheel spins and private inventory.
* All seven powers.
* First-use tutorial tracking.
* Timed power expiry, pause and resume.
* Power interaction and forfeit resolution.
* Rule capacity and replacement.
* Championship versus round score isolation.
* Reconnect and recovery.
* Revised awards.
* Hybrid rehearsal compatibility.
* Full production walkthrough.

Update existing repository specifications, handover, implementation status and testing documentation.
Provide screenshots of the Wheel of Chaos, power demonstrations, accusation verdicts, bounty announcement, active power banners, contestant inventory and revised host controls.
Report implementation results, test outcomes, outstanding limitations and any decisions made.
Preserve the current application's quality and reliability above all else.
This is the final major gameplay expansion. Make it exceptional.

## Phase 2 specification — Section 15 (verbatim)

# 15\. PHASE 3 — THE CHAOS EXPANSION \| LOCKED FINAL GAMEPLAY PASS \| 8 DECEMBER 2026

Authority: this section supersedes conflicting earlier social mechanics, rule capacity, award lineup and show-flow details. Preserve all nine existing rounds, scores, round winners, introductions, branding, rehearsal tools and finale. Owner reports a successful rushed 58-minute playthrough, very enjoyable; expects approximately two hours live. This is owner-reported practical acceptance, not independent verification of every device or final regression. Phase 2.2 final regression report still unconfirmed. Owner considers core gameplay playable apart from 06A/06B real media/content and private Arsenal bank. Previously flagged factual audits, missing finale trailer delivery and repo privacy remain unverified, not silently closed.  
HOUSE RULES: maximum TWO ordinary active rules, initial host Left Hand Only occupies one and is replaceable; permanent Headmaster separate. Preserve winner proposals, host approval/edit/reject, replacement choice and host repeal. Applies to everyone as before. Temporary powers occupy no ordinary slot. Preserve safety/accessibility and essential gameplay communication exemptions.  
PLAYER ACCUSATIONS: persistent small alarm icon in contestant phone controls; select accused and active broken ordinary rule or applicable temporary restriction; submit. Existing siren and rule-break takeover fires at next safe interruption, showing reporter, accused, rule and AWAITING THE HEADMASTER'S VERDICT. Use existing safe pause/resume; do not let a timer/audio cue run unseen, lose locks or obscure a buzzer outcome. Host iPad Guilty/Not Guilty, only host decides. Guilty: dramatic verdict/gavel, one actual offence, normal optional forfeit, reporter \+1 Certified Grass commendation (stat only). Not Guilty: gavel dismissal, reporter −5 championship points, Contempt of Quiz, \+1 failed accusation stat, accused no offence/forfeit. Host direct three-tap offence and separate Headmaster controls remain unchanged; no commendation for host-originated events. Deduplicate, serialize pending cases, resolve once, preserve recovery/undo consistency; no private totals leaked. Headmaster remains host-adjudicated, not an ordinary player-reportable offence (implementation default to preserve original authority). Explain reporting once at first House Rules introduction.  
BOUNTY: host only, Chaos Panel selects contestant and positive whole-number reward (recommend even increments to avoid fractional deductions), one active bounty; may withdraw. Dramatic wanted-poster TV announcement with actual portrait/name/reward and small persistent active indicator. First-ever placement also shows short host-paced animated tutorial using actual reward and half-penalty, demonstrating Claim Bounty on phone and verdict flow. Subsequent placements announcement only. Separate Claim Bounty button on eligible opponent phones while active, target preselected, choose applicable broken rule; same alarm and awaiting verdict. Guilty: reporter \+reward championship points, \+1 Certified Grass, actual offender \+1 relevant offence and normal optional forfeit; remove bounty exactly once. Not Guilty: reporter loses half reward (round up for odd custom reward as implementation default), Bounty Blunder, \+1 failed accusation, bounty remains; replaces ordinary −5, not stacked. Ordinary reports never claim the reward automatically. No self-claims, host cannot claim, only first confirmed successful claim wins. Preserve bounty if immunity or redirection changes punishment; verdict controls reward, not forfeit. Clear at show end. Track successful claims/points privately.  
WHEEL OF CHAOS: one free spin per contestant before each of nine playable rounds (27 total), before Game 01 after initial House Rules explanation/announcement, later after prior round winner and rule opportunity, scheduled leaderboard if applicable, before next round title/demo. No spin after final playable round. Quick simultaneous individual phone spins; TV presents premium animated wheel scene, host-paced continuation, no needless delay. Server chooses outcome once per seat/round; seven equally likely powers as practical default, no reroll, duplicates allowed, unlimited private inventory, single use per token, expires at championship end. Existing secret question-based immunity opportunities remain. First wheel scene explains spin/inventory/use. First acquisition of each power type globally triggers one public animated game-demo-style explanation of how/when to use it; no identity of recipient revealed by tutorial. Queue multiple first discoveries once; host can continue/replay, no duplicate awards. Later acquisitions private, no repeated tutorial. Phone inventory allows reread instructions and use only when eligible; simple compact controls, no gameplay clutter. TV activation theatrical, then return to play; private targeting where specified.  
SEVEN POWERS: (1) Diplomatic Immunity: \+1 existing token; same existing waiver, offence remains, no points; preserve existing redemption and public activation behaviour. (2) Partners in Crime: choose another contestant; three minutes of active play; whenever either incurs a confirmed rule-break forfeit both serve the optional forfeit, only actual offender receives offence stat. Purple top-right banner with both portraits and countdown; expiry animation then disappear. (3) Above the Law: secretly target another contestant; next confirmed rule break by target carries double normal optional forfeit (subject to safe cap/no increased alcohol); consume on trigger, reveal then, no public targeting beforehand. (4) Snitches Get Stitches: reactive after guilty player accusation or bounty claim; redirect own forfeit to reporter; actual offender retains offence, reporter retains commendation/bounty reward, no offence on recipient. (5) Executive Order: submit new ordinary House Rule through existing private proposal/host approval flow without round win; if full select replacement, consume on approved application; cannot replace Headmaster. (6) Silence, Peasant: target another contestant; three minutes active play, may not speak except required gameplay answers (buzzed/host-called as appropriate), essential/accessibility/safety communication; unnecessary speech reportable, blue corner banner portrait/countdown, expiry and disappear. (7) I've Been Framed\!: reactive on confirmed offence, choose another contestant to serve own forfeit; actual offender retains \+1 offence, recipient gets no offence. Use appropriate safe presentation boundaries; timed effects pause during formal breaks and gameplay pauses, resume without reset; nonblocking banners avoid important game HUD. No endless punishments or chain redirection.  
RESOLUTION DEFAULTS (conservative implementation choices, owner may refine): verdict and stats first; bounty/false-report championship adjustment independently; calculate any double forfeit modifier; original offender may choose at most one reactive option (immunity, Snitches Get Stitches, I've Been Framed\!) for their own forfeit, never stack these on same obligation; Partners in Crime shares original offender's remaining applicable forfeit once to linked partner, no recursive propagation, no sharing if waived, no transfer-chain or double-charge. Redirected recipients never acquire offence stats; no further redirects on transferred/shared obligations; existing immunity may waive own valid outstanding optional obligation once. Multiple concurrent timed effects display without collision; do not stack duplicate identical effect on same target/pair (reject activation without consuming token). Above the Law cannot multiply itself (reject duplicate pending target). Short reaction opportunity with host Continue/clear and existing recovery, no indefinite game blockage, no forced response. Forfeits optional, non-drinking alternative always available, no multiplying alcohol consumption, no compulsory shots, host can waive unsafe/unwanted punishment. Preserve separate Headmaster detention flow and existing immunity on detention; new offensive modifiers/redirections operate on ordinary or temporary rule-break cases only as default, not Headmaster unless explicitly amended. All new point adjustments championship only; no round-score/winner/rule-privilege effect. No standings or hidden totals disclosed.  
AWARDS: exactly eight in Section 7: Public Enemy No. 1, The Worst Student, Above the Law (name retained; immunities redeemed), The Sniper, The Mastermind, The Wooden Spoon, The Biggest Snitch (successful contestant accusations including bounty claims), The Serial Accuser (failed contestant accusations including failed bounty claims). No High Roller or Financial Ruin ceremony awards; retain underlying stats. Host excluded from two accusation awards; existing other eligibility retained. Joint awards, skip zero/no eligible activity, separate championship trophy and suspense unchanged.  
REHEARSAL/ENGINE/TESTS: preserve existing real show UI, host controls, rehearsal and session isolation; simulated seats automatically spin and complete mandatory inputs, no unsolicited accusation spam; deterministic test coverage of every power, overlapping/expiry/pauses, verdicts, bounty success/failure, duplicate/reconnect, privacy, point isolation, rule cap, awards, safe interruptions and undo; hybrid full-show regression including all nine rounds and finale. Host undo/correction must not duplicate or leave inconsistent points/stats/forfeit state; preserve original direct logging. Use existing architecture and licensed/local cues; TV-only audio, no additional owner media required. Verify typecheck/build/unit and browser tests, physical rehearsal still required. Local checkpoint before edits; no public push. No Game 09, separate gambling feature, smart lighting or other new mechanics in this batch. Complete existing music/Arsenal content separately.  


---

> **Superseded in part by the Director's Cut (`docs/16-directors-cut.md`, 9 Dec 2026):** opening order, acquisition tutorials removed, one-way Partners, Snitches on the Host, Headmaster untouched by powers, forfeits/Buy Your Freedom, nine awards, ten statistics. Where they conflict, docs/16 wins.

# Implementation status (maintained by development)

Status keys: `[x]` verified by tests (automated only — **no physical-device run yet**), `[~]` partly, `[?]` needs the producer, `[D]` deferred.

## Where it lives
- Engine: `src/engine/chaos.ts` (cases, bounty, wheel, powers, forfeit extras, views); shared types `src/shared/chaos.ts` (`POWERS`, `EFFECT_MS` = 3 min). State: `ShowState.social.chaos`. Show phase `wheel`.
- Wiring: `src/engine/social.ts` (rule breaks go through `confirmOffence`; void/undo through `voidOffenceConsequences`), `src/engine/show.ts` (`show.wheel` / `show.wheelOpen` / `show.wheelFinish`, freeze + `stepEffects`, views), `src/engine/desk.ts` (wheel steps, verdict card holds the desk), `src/engine/production.ts` (awards), `src/engine/sims.ts` (sims spin).
- TV: `src/client/tv/Chaos.tsx` (wheel scene, accusation/verdict, wanted poster, bounty tutorial, power tutorials, activation, corner banners). Host: `src/client/host/ChaosPanel.tsx` (`CaseVerdicts` on the desk, bounty control + powers overview in the ⚡ Chaos drawer). Phone: `src/client/play/ChaosPhone.tsx` (strip: 🚨 Report · 🎯 Claim · 🎁 Powers; sheets; wheel spin) and `SocialPhone.tsx` (forfeit card reactions).
- Test-only: `test.givePower` (refused unless `QB_TEST_TIMINGS`).

## Checklist
- [x] House Rules: max **2** ordinary rules (`whole-show.json → maxRules`); Left Hand Only replaceable; Headmaster separate. Reporting explained on the first House Rules intro card ("🚨 Snitch!", "Two at a time").
- [x] Accusations: phone 🚨 Report → who → rule (ordinary rules + Silence while it applies) → TV takeover "AWAITING THE HEADMASTER'S VERDICT" (priority overlay: freezes a running game like a host rule break; not during 6A/6B music). Host desk verdict card (primary button withheld until decided). Guilty: one offence + forfeit, reporter Certified Grass (stat). Not guilty: reporter −5 championship (Contempt of Quiz), failed-accusation stat. One pending report per reporter; duplicate (same accused + rule) refused; verdict resolves once; undo/void restores consistently. Reports open only from Game 1's House Rules onward (`REPORTING_PHASES`).
- [x] Bounty: host ⚡ drawer → target + reward (10/20/30/50 or custom, 1 to `bountyMax`) → wanted poster; first ever → held 4-beat tutorial with the real amounts (+reward / −ceil(reward/2)); top-right indicator; phones (not the target) get 🎯 Claim. Guilty: +reward (championship), bounty removed once; Not guilty: −half rounded up (Bounty Blunder), bounty stays. Withdraw. Undoing a guilty verdict removes the payout and restores the bounty.
- [x] Wheel of Chaos: before every playable round (Game 1: after LEFT HAND ONLY; later rounds: after round result / rule / leaderboard, before the title). First wheel explains itself (4 beats). Host opens spins; each phone spins once (server-chosen, 7 equally likely, duplicates allowed); TV shows only "SEALED"; host seals (spins for missing seats). Not offered for the parked Game 9. Skip available on the desk.
- [x] First-discovery tutorials: one anonymous held TV demo per power kind, queued in order, never repeated; the host continues each.
- [x] Seven powers: Diplomatic Immunity (+1 shield), Partners in Crime (3 min, shared forfeit, offence only on the offender, purple banner), Above the Law (secret, next confirmed rule break → double forfeit, consumed on trigger, duplicate target refused), Snitches Get Stitches (reactive on a guilty contestant report/claim), Executive Order (existing approval flow, consumed only on approval, can't replace the Headmaster), Silence, Peasant (3 min, reportable restriction, blue banner), I've Been Framed! (reactive, any confirmed rule break). One reaction per forfeit; no chains; recipients never get offences; timed effects hold during pauses/intermissions; duplicate effects refused without consuming the token.
- [x] Privacy: inventories are private to the owner (TV and other phones never see kinds or ids); tutorials are anonymous; armed Above the Law is invisible until it fires.
- [x] Points: every new adjustment is championship-only (`production.adjustments`); round scores, winners and rule privileges untouched.
- [x] Awards: High Roller and Financial Ruin removed from the ceremony (stats kept); Biggest Snitch and Serial Accuser added (contestant reports only, host excluded). Eight in total.
- [x] Rehearsal: sims spin automatically and never accuse; real/simulated seats, Skip opening, Jump and Reset unchanged.
- [x] Recovery: persisted JSON restart mid-case/mid-effect continues (unit); phones/TV rebuild from server state.
- [x] Forfeit wording: shots kept (producer decision — see Decisions 1).
- [x] Accepted by the producer from an automated implementation and regression perspective (8 Dec 2026); committed locally and tagged `phase3-baseline` (not pushed).
- [ ] Physical rehearsal on the real kit (TV speakers, iPad, iPhones) — not done.

## Decisions (all accepted by the producer, 8 Dec 2026)
1. **Forfeits are a shot — DECIDED by the producer (8 Dec 2026): keep shots.** This deliberately overrides Section 15's optional / non-drinking forfeits and its "no multiplied alcohol" rule. Above the Law doubles to **2 shots**; Partners in Crime gives the partner a shot too; immunity still waives a forfeit. Don't change this without the producer.
2. Headmaster detentions are host-only: not reportable, and no power modifies them.
3. The host can't be reported or claimed against; host-logged rule breaks give no commendation and can't be "snitched" back (I've Been Framed still works on them).
4. Timed effects count down whenever the show isn't paused (including between rounds), not only while a question is live.
5. Bounty reward: a whole number from 1 to `whole-show.json → bountyMax` (configurable; currently 200, default 200 if absent); odd rewards round the penalty up.
6. Wheel odds: 1/7 each.

## Tests
- Unit: `tests/unit/chaos.test.ts` (18), plus `sims`, `wholeShow`, `production` updates.
- Browser: `tests/e2e/phase3.spec.ts` (Chromium + WebKit): wheel → tutorials → guilty / not-guilty reports → bounty poster + tutorial + banner → Partners + Silence banners → bounty claim with a shared forfeit. Screenshots `test-screens/p3-<browser>-NN-*.png`.
