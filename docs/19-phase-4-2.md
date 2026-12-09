# PHASE 4.2 — PRACTICE MODE & PRESENTATION RELIABILITY

Supplied by the producer on 9 December 2026. Preserved verbatim below; the living implementation status follows it. Where it conflicts with earlier documents (mission activation point, Snitches Get Stitches on the Host), this document wins.

## The brief (verbatim)

The Big Fam Quiz of the Year 2026
Phase 4.2 — Practice Mode & Presentation Reliability
Phase 4.1 — Production Refinements has already been actioned.
Do not repeat that implementation.
Preserve the recently implemented three ordinary House Rules, permanent Headmaster Rule, verbal offence reporting, host reporter attribution, verbal bounty eligibility, eight-award ceremony and contestant usability improvements.
This batch addresses an existing presentation defect, introduces our agreed pre-game Practice Mode and clarifies certain existing social gameplay mechanics.
Keep the implementation focused and reuse existing infrastructure.
1. PRIORITY DEFECT — Missing television presentations
During my manual walkthrough, I observed that secret mission completion claims and simulated emergency meetings successfully appeared on my host iPad dashboard, but their corresponding television presentations did not reliably activate.
The existing administrative notifications, pending events queue and host controls are useful and must remain intact.
The problem is specifically that some intended television screens are not appearing.
Do not redesign the host dashboard, remove administrative notifications or unnecessarily alter working functionality.
Investigate the root cause before implementing Practice Mode.
Expected behaviour
When a public gameplay event is submitted:

* If gameplay is already at a safe checkpoint, automatically activate its corresponding television presentation.
* If gameplay is currently unsafe, retain the event in the authoritative queue.
* Automatically reconsider queued events when gameplay becomes safe.
* Preserve authoritative submission priority.
* Preserve explicit host deferral.
* Prevent incompatible presentations from overlapping.
* Preserve the underlying gameplay state.
* Retain host-controlled adjudication and resumption.

Appropriate safe checkpoints include:

* Between resolved questions.
* Waiting for host progression.
* Compatible game-ready states.
* Safe round recaps.
* Other appropriate idle gameplay states.

Unsafe checkpoints include:

* Active questions.
* Answer windows.
* Live countdowns.
* Unresolved buzzer interactions.
* Pending answer adjudication.
* Active audio playback.
* Sensitive recordings.
* Existing VAR reviews.
* Incompatible theatrical overlays.

Do not treat the absence of a countdown alone as evidence that gameplay is safe.
Coordinated interfaces
For an active public event:

* The television presents the appropriate announcement, review or verdict.
* The host retains the appropriate notifications, administrative information and contextual controls.
* Contestant phones communicate the relevant interruption and any required interaction.
* Confidential information remains restricted to authorised devices.

Private administrative actions do not require public presentations.
The television is the spectacle, the phones are the controllers, and the host adjudicates.
Rehearsal simulation
The existing Sim Claim and Sim Meeting actions must exercise the genuine production event lifecycle.
They must produce actual television presentations, not merely host notifications.
Investigate why these actions may currently produce notifications without activating the corresponding screens.
Verify the actual rendered television interface.
2. Secret mission completion — optional contextual VAR
Extend ordinary secret mission completion adjudication to provide three host actions:

* Approve.
* Deny.
* Initiate VAR Check.

VAR is optional for ordinary mission completion claims.
Expected sequence

1. Contestant submits a mission completion claim.
2. The claim enters the authoritative queue.
3. When safe, the television automatically presents MISSION COMPLETED?
4. Identify the claimant without revealing the mission.
5. The host approves, denies or initiates contextual VAR.
6. If VAR is initiated, the television transitions into the existing VAR presentation.
7. The review remains linked to the exact original mission completion claim.
8. The host delivers the appropriate final verdict.
9. The television presents the outcome.
10. The host resumes gameplay.

Approved live claims:

* Reveal the completed objective publicly.
* Mark the mission completed.
* Bank the appropriate secret points privately.
* Do not reveal difficulty, mission value or secret points totals.

Denied live claims:

* Do not reveal the mission.
* Award no points.
* Return the mission to Active.

Direct adjudication and contextual VAR must reuse the same authoritative mission resolution logic.
Do not duplicate points, mission state changes or statistics.
3. Emergency Meetings — mandatory contextual VAR
Verify and preserve the intended emergency meeting lifecycle.

1. Contestant submits an exposure request.
2. The request enters the authoritative queue.
3. When safe, the television automatically presents EMERGENCY MEETING.
4. Identify the accuser and accused.
5. The accuser verbally presents their accusation.
6. The host initiates contextual VAR.
7. The television transitions into the existing VAR presentation.
8. The host confirms or denies.
9. On confirmation, the host privately selects the exact eligible mission exposed.
10. Resolve the exposure and present the public outcome.
11. Apply the existing secret scoring consequences.
12. On denial, preserve the existing choice between losing ten secret points or accepting a voluntary forfeit, with a non-alcoholic alternative.
13. Return control to the host.

The television must not prematurely return to the underlying quiz between the emergency meeting, VAR review, private mission selection and verdict.
Preserve existing submission priority, mission eligibility, privacy and exactly-once scoring.
Contextual VAR remains mandatory for emergency meetings.
Standalone VAR remains available for entertainment and must remain independent of unrelated pending events.
Do not introduce VAR into ordinary quiz answer grading.
4. Practice Mode — immediately before Game 01
Introduce a dedicated Practice Mode as part of the opening production.
This occurs after the existing registration, confidential mission briefing, opening trailer, introductions and initial House Rules production, immediately before Game 01.
Preserve existing opening demonstrations and ceremonies.
Purpose
Contestants should have an opportunity to physically use their normal controller interfaces before competitive gameplay begins.
I want to be able to tell everyone:
“Nothing counts yet. Try out your controls, grass each other up and call an emergency meeting.”
The contestants should learn through actual interaction rather than having to remember additional written instructions.
Presentation
Create an appropriate television introduction using the existing show identity.
Suggested wording:
PRACTICE MODE
All the drama. None of the consequences.
Nothing counts. Try out your controls.
Maintain a clearly visible Practice Mode indicator across the relevant interfaces and public presentations.
The host manually begins and ends this phase.
Do not impose a mandatory practice timer.
Normal controller functionality
Contestants should use their actual existing controls, not a separate imitation of the application.
Support practice interactions for:

* Digital offence reporting.
* Secret mission completion claims.
* Emergency meetings.
* Bounty claims.

Also allow the host to demonstrate:

* Verbal offence reporting and reporter attribution.
* Immediate adjudication.
* Contextual VAR.
* Standalone VAR.

Each contestant may submit one practice event per supported contestant control.
Track practice participation privately on the host dashboard so I can see which contestants have tested which controls.
Do not require every contestant to complete every practice interaction before the show can begin.
Practice offence reporting
Contestants can select an actual contestant and practise reporting an offence using the normal interface.
The existing offence presentation and adjudication flow should operate with practice context.
The host may attribute a verbal practice accusation to a contestant.
Neither successful nor unsuccessful practice accusations have live consequences.
Practice mission completion claims
Contestants use the existing mission completion interaction.
Instead of selecting an actual confidential mission, provide a clearly identifiable practice submission.
When submitted:

* Activate the genuine MISSION COMPLETED? television sequence.
* Identify the claimant.
* Allow the host to approve, deny or initiate contextual VAR.
* Present the genuine verdict experience with practice context.

If approved, display a generic successful completion outcome.
For example:
MISSION APPROVED
Keisha successfully completed a practice secret mission.
Practice only — no points awarded.
Never reveal an actual secret mission name, objective, difficulty or value during Practice Mode.
Do not mark any genuine mission completed.
Practice Emergency Meetings
Contestants can select another actual contestant and call a practice emergency meeting.
Activate the genuine emergency meeting presentation.
Allow the host to demonstrate mandatory contextual VAR and confirmation or denial.
Confirmed practice exposures must not require selecting a genuine confidential mission.
Use a generic practice verdict or practice-only dummy objective internally.
Do not reveal or compromise an actual mission.
Do not transfer secret points.
Do not create any genuine failed-exposure penalty or forfeit.
Practice bounties
Support a temporary practice bounty using existing bounty controls where practical.
Practice bounty claims must exercise the normal presentation and adjudication experience without affecting genuine bounties, scores or statistics.
Remove all temporary practice bounty state when practice ends.
Practice event orchestration
Practice events should reuse the genuine public event presentation infrastructure.
Multiple practice submissions must queue correctly.
Prevent incompatible overlays from overlapping.
Do not implement practice actions that merely generate administrative notifications.
The purpose is for the contestants to experience the actual television sequences and understand how their interactions affect the room.
Complete isolation from live gameplay
Practice Mode must not modify:

* Championship scores.
* Round scores.
* Secret points.
* Genuine mission assignments.
* Genuine mission statuses.
* Reporting statistics.
* Award eligibility.
* Night in Numbers statistics.
* Genuine bounty balances.
* Power inventories.
* Power usage counts.
* Outstanding forfeits.
* Live offence counts.

Genuine House Rule enforcement is suspended during practice.
Genuine secret mission activity does not count until Practice Mode ends and competitive gameplay begins.
This supersedes the previous mission activation point at the Headmaster Rule ceremony.
Use authoritative server-side practice context and appropriate isolated event settlement.
Do not rely on client-side presentation flags alone to prevent live consequences.
Practice events should remain isolated even across refreshes, reconnects and recovery.
Ending Practice Mode
Provide the host with a clear control equivalent to:
END PRACTICE & BEGIN GAME 01
The host may end practice whenever satisfied.
Safely resolve or discard any outstanding practice events.
Ensure no pending practice event can subsequently execute live consequences.
Preserve genuine contestant profiles, readiness, rules and secret mission assignments.
Remove practice-only controls and indicators.
Activate competitive gameplay and genuine mission eligibility.
Proceed into Game 01 using the existing production flow.
No additional lengthy tutorial is required.
5. Snitches Get Stitches — clarify and verify the actual power mechanics
The intended purpose of Snitches Get Stitches is retaliation against the contestant who successfully grassed you up.
The concept is:
“You grassed me up. Now you're doing my forfeit, twice.”
Inspect the existing implementation and correct any behaviour or wording that does not match this purpose.
Example
Keisha catches Alise breaking a House Rule.
The host confirms the offence.
Alise receives a one-unit forfeit.
Alise activates Snitches Get Stitches against that outstanding forfeit.
The resulting consequences are:

* Alise's original forfeit is cancelled.
* Keisha inherits the original forfeit at twice its value.
* Keisha now owes two forfeit units.

The forfeit is transferred and doubled.
It is not duplicated whilst leaving the original forfeit outstanding.
Target eligibility
The recipient must be the actual contestant whose successful accusation resulted in the original forfeit.
This includes:

* Successful digital offence reports.
* Successful host-attributed verbal offence reports.
* Other eligible contestant-originated accusations under the existing rules.

Use the authoritative reporter identity associated with the original offence.
Do not allow arbitrary selection of an unrelated contestant.
An offence independently witnessed and recorded by the host, without an attributed contestant reporter, does not provide an eligible contestant target.
If no eligible reporter exists, the power should not be consumed.
Forfeit eligibility
The original forfeit must still be outstanding and eligible for transfer.
An already completed, cancelled, purchased-away or otherwise resolved forfeit cannot be transferred.
Where multiple eligible forfeits exist, allow the power holder to identify the relevant outstanding forfeit and associated reporter.
Preserve existing power ownership, consumption rules and restrictions unless they conflict with this clarified purpose.
Apply the transfer and doubling atomically.
Do not allow repeated activation or retries to duplicate forfeits.
Preserve historical offence and reporting statistics.
Using this power does not retrospectively make the original accusation incorrect.
Forfeits must remain voluntary, with non-alcoholic alternatives available.
Presentation and wording
Review the existing:

* Power demonstration.
* Power inventory description.
* Activation interface.
* Host information.
* Television activation spectacle.
* Outstanding forfeits display.

Make the purpose immediately understandable.
Suggested concise description:
Transfer an outstanding forfeit to the contestant who grassed you up. They must complete twice the original forfeit.
The television should clearly communicate who originally reported the offence and who now inherits the doubled forfeit.
Reuse the existing Snitches Get Stitches presentation rather than designing a separate power.
6. Preserve Phase 4.1 improvements
Do not regress the recently implemented:

* Three ordinary House Rules plus the separate permanent Headmaster Rule.
* Verbal offence reporting.
* Host reporter attribution.
* Verbal bounty eligibility.
* Existing digital reporting.
* Duplicate report handling.
* Eight-award ceremony.
* Removal of Wooden Spoon.
* Natural full-show progression.

Preserve administrative notifications and existing host controls.
The contestant experience should remain simple.
Mandatory interactions should be automatically presented.
Optional mechanics should remain discoverable without intrusive reminders or progression requirements.
7. Acceptance testing
Explicitly verify the following using appropriate unit tests, integration tests and browser walkthroughs.
Public presentation defect

* Genuine mission claim submitted at a safe checkpoint automatically presents on TV.
* Genuine mission claim submitted during an active question queues and subsequently presents.
* Sim Claim produces the actual television presentation.
* Genuine emergency meeting automatically presents when safe.
* Sim Meeting produces the actual television presentation.
* Multiple pending events process correctly.
* Explicit host deferral remains functional.
* Administrative notifications remain intact.
* Normal gameplay resumes correctly.

Contextual VAR

* Direct mission completion approval.
* Direct mission completion denial.
* Optional VAR approval of a mission completion.
* Optional VAR denial of a mission completion.
* Mandatory emergency meeting VAR.
* Confirmed exposure and private mission selection.
* Failed exposure consequence choice.
* Existing verbal and digital offence VAR.
* Existing verbal and digital bounty VAR.
* Standalone VAR independence.

Practice Mode

* Correct placement immediately before Game 01.
* Normal contestant controls remain usable.
* One submission per supported practice control per contestant.
* Actual TV presentation for practice events.
* Practice completion approval without revealing any genuine mission.
* Practice exposure confirmation without revealing or compromising any genuine mission.
* Practice VAR.
* Practice verbal reporter attribution.
* Practice bounty claims.
* Multiple queued practice events.
* Refresh and reconnect during practice.
* Ending practice with outstanding events.
* Complete isolation from live scores, missions, forfeits and statistics.
* Correct transition into Game 01.
* Genuine missions and House Rules become active at the correct point.

Snitches Get Stitches

* Eligible digitally reported offence.
* Eligible verbally reported offence with host attribution.
* Correct reporter selected as the recipient.
* Original outstanding forfeit cancelled.
* Recipient inherits exactly twice the original value.
* No eligible target for a host-only witnessed offence.
* Ineligible resolved forfeits.
* No duplicate transfer or power consumption.
* Correct persistence and recovery.
* Accurate presentation and power description.

Full-show regression
Verify that the complete show remains playable without contestants using optional social mechanics.
Verify that existing games, awards, secret scoring, DECLASSIFIED, Night in Numbers and the cinematic finale remain functional.
Do not consider public presentation testing successful merely because server events or host notifications exist.
Browser tests must assert that the intended television screens actually become visible.
8. Game 06A remains excluded
Do not modify Name That Tune in this batch.
Retain the existing ten songs, playback durations, scoring, clues and artist bonuses.
I am preparing the additional media separately.
Do not introduce the half-second playback tier or additional tracks yet.
Game 06B remains disabled by default.
9. Implementation report and checkpoint
Implement the presentation correction first and verify it before building Practice Mode.
Keep all changes focused.
Run typecheck, the full unit suite, relevant browser tests, full Chromium and WebKit regression and production build.
Inspect the actual rendered television, host and contestant screens.
Update repository documentation.
Create a local checkpoint commit following verification.
Do not push to GitHub.
Report:

* Root cause of the missing television presentations.
* How the existing presentation infrastructure was corrected.
* Practice Mode implementation and isolation.
* Optional mission completion VAR.
* Snitches Get Stitches behaviour.
* Exact automated test results.
* Browser screenshot evidence.
* Any remaining limitations.
* Commit information.
* Server restart instructions.

Do not claim physical-device acceptance unless actually performed.
Do not introduce unrelated features or change deployment infrastructure.
Following this batch, we will conduct the full manual walkthrough and physical production rehearsal.

---

# Implementation status (maintained by development)

Automated evidence only (Vitest + Playwright, Chromium and WebKit). **Not tried on the physical kit.**

## 1. Missing TV presentations — root cause and fix
- **Root cause:** the server only allowed a claim / emergency meeting onto the TV in five phases (act title, game intro, game, round end, between games). The rehearsal **🤖 Sim claim / Sim meeting** buttons (and genuine claims) were accepted during the opening and the **Wheel of Chaos** too, so the event was created and listed on the iPad queue but never reached the TV until a later game intro — or looked "lost". Inside a game the old rule also only checked "nothing live", so a claim could appear while typed answers were still being marked.
- **Fix:** one shared safe-checkpoint rule, `canPresent()` in `src/engine/missions.ts`, used by the server (`stepMissions`, evaluated on every change and every 100 ms tick) and the iPad queue's "goes on the TV now / waits" label: an allowed phase (act title, game intro, game, round end, between games, Practice Mode, a **sealed** wheel — not its explainer or live spins), nothing live in the game (question, answer window, clock, buzz, music, recording), no pause / freeze, no other takeover on screen or queued, and in a game **3 s since the last game action** (reveals and marking have finished). Events still present strictly in submission order; Hold still holds the queue. While a claim / meeting / memory question waits for the Host's decision, the game **and** the running order (introduce, start, wheel, round end, awards…) are refused, so the TV can't drift back to the quiz mid-moment. Genuine claims and meetings now open only with competitive play (after Practice Mode / Act I), so they can no longer be made at the Headmaster Rule.

## 2. Optional VAR on completion claims
- [x] Approve / Deny / **📹 Initiate VAR Check** on the desk; the TV switches to the existing VAR look ("Checking the eligibility of X's secret mission completion claim"), linked to that claim; Approve / Deny then run the same `claimVerdict` (exactly once; VAR log records the verdict).

## 3. Emergency meetings
- [x] Unchanged lifecycle, now verified on the TV in both live and rehearsal (Sim meeting): meeting → mandatory VAR → Confirm → private selection (TV stays in VAR) → outcome; Deny → the accuser's −10 / forfeit choice.

## 4. Practice Mode
- [x] Phase `practice` **after the sealed first wheel, before Act I / Game 01** (desk: "🧪 Practice Mode ▶", or "Skip practice"); TV scene PRACTICE MODE / All the drama. None of the consequences. / Nothing counts. Try out your controls.; a "🧪 Practice · nothing counts" badge on every TV screen (also over takeovers) and a phone header tag; no timer.
- [x] Real controls: 🚨 Report (digital), 🤫 practice mission claim (a labelled practice button; real claim buttons hidden), 🚨 practice emergency meeting, 🎯 bounty claims on a practice bounty the Host places with the normal bounty control. One try per control per contestant (server-enforced). The Host can demo "Caught by", verdicts, contextual VAR and standalone VAR. The host desk shows who has tried what.
- [x] Isolation (server-side): practice reports/claims/meetings/bounties are flagged and settle with **no** offence, forfeit, championship or round points, secret points, mission change, statistic or award effect; powers are refused until the games begin; the Host's own RULE BREAK! / Headmaster calls only play on the TV. Generic verdicts: "MISSION APPROVED — X successfully completed a practice secret mission. Practice only — no points awarded." / "Practice only — no mission revealed, no points." Never a real mission name, objective, tier or value.
- [x] **END PRACTICE & BEGIN GAME 01** discards every practice report, claim, meeting, VAR review, takeover and the practice bounty (nothing pending can run later), keeps profiles, readiness, rules and dossiers, starts competitive play (genuine missions count from here) and goes to Act I → Game 01 as normal. Rehearsal jumps leave practice the same way. Survives a restart mid-practice.

## 5. Snitches Get Stitches
- [x] Only on a forfeit from a contestant's **successful** report (phone, or called out and credited by the Host — incl. bounty claims). The offender's forfeit is cancelled (transferred) and the reporter owes it **twice** (`units × 2`), atomically, once. A Host-caught offence has no eligible target: refused and the power is **not** consumed. Resolved forfeits can't be transferred; no chains. Supersedes the Director's Cut "Snitches on the Host" (no longer possible). Wording updated: power description ("Transfer an outstanding forfeit to the contestant who grassed you up. They must complete twice the original forfeit."), the demo beats, the phone button ("🐀 Keira does it ×2"), and the TV line ("Keira grassed up Lisey — now Keira does the forfeit, TWICE (×2).").

## Tests
Unit: `phase42.test.ts` (root cause; queue during a live question → presents after the reveal and quiet spell, in order; order held while undecided; claim VAR approve/deny once; Practice placement, isolation, discard, restart), `chaos.test.ts` (Snitches: host-only refused and not consumed; reported → transferred ×2 once), `phase41.test.ts`, `phase33.test.ts` (claims now made in competitive play). Browser: `phase42.spec.ts` (Practice Mode with real phones and every TV screen; genuine claim with optional VAR; rehearsal Sim claim + Sim meeting on the real TV, in order), `phase3.spec.ts` (opening now passes through Practice Mode), `directorsCut.spec.ts` (Snitches doubled to the credited reporter), `phase41.spec.ts`, `fullshow.spec.ts`.

## Production Walkthrough — Correction Batch 01 (producer, 9 Dec 2026)
Brief (summary of the producer's three corrections; preserved here as the change record):
1. Contextual VAR must play as an extension of the original accusation/claim: original card → VAR checking animation and sound with contextual wording → hold for the verdict → back to the original card with the verdict stamp and consequences → the Host clears it. Cheeky consequence wording (e.g. WASTING POLICE TIME); no new penalties. All contexts incl. practice; standalone VAR unchanged.
2. SHHHHH…: EXPOSE A CONTESTANT at the top; tapping a name submits the meeting at once (no confirmation); discreet acknowledgement; live and practice.
3. Bounties explained briefly in the House Rules introduction (where they appear on the phone; they can be claimed verbally); no artificial practice bounty.

Status:
- [x] **VAR root cause:** the contextual review only swapped the picture — the VAR music bed (`varLoop`) is chosen only for the standalone `var` overlay, and the VAR sting fired only when an overlay first appears, so a report/bounty VAR started in silence with no checking music (claims/meetings had the sting but no bed). Fix: `chooseBed` plays `varLoop` for any contextual review (report, bounty, claim, meeting) until the verdict; the VAR sting fires when a report's review starts. The verdict returns to the original card (report: 🔨 GUILTY / NOT GUILTY stamp + consequence; claim: APPROVED / DENIED stamp; meeting: EXPOSED card or "Accusation failed"), and **report verdicts now hold until the Host clears them** (Continue; they used to vanish after 6 s and unfreeze the game by themselves). Failed report wording on the TV and phones: "Wasting police time! −5 to <reporter>" (the −5 Contempt of Quiz adjustment itself is unchanged).
- [x] **SHHHHH… exposure:** 🚨 Expose a contestant is the first thing in the sheet; tapping a name calls the meeting (server checks unchanged: one pending meeting each, eligibility, order, safe checkpoint); the sheet then shows "Meeting requested against X — get your accusation ready!".
- [x] **Bounties in the House Rules intro:** a fifth card "🎯 Bounties — the Host can put a bounty on a rule; catch someone breaking it for bonus points; claim it on your phone or just shout it", with a pulsing mock of the phone's 🎯 Claim button beside 🚨 Report. The Snitch card now says reports can be shouted out too. Practice Mode no longer advertises a bounty (the Host can still place one if he wants; never required).

## Regression infrastructure (producer request, 9 Dec 2026)
- **Full-show "disconnect" root cause:** not an application defect and not a server crash (the test server's log was clean). The new `fullshow.spec` helper raced the TV — it looked for the game title, didn't see it yet (scene wipe), pressed the desk button again and skipped ahead; a later click then waited on a disabled button with no action timeout for the full 20 minutes (the TV's "Reconnecting…" banner was a side effect). Fixed by driving progression from the desk's primary label and the phones' wheel, with instant checks in polls.
- **Speed:** 26 spec files used to run one at a time against one shared server (~50 min). Now each parallel worker starts its own server (`tests/e2e/test.ts`), specs that spawn their own servers offset ports/folders per worker (`wport`/`wdir`), the client is built once (`global-setup.ts`), and screenshot-only pauses (169) are skipped unless `E2E_SHOTS=1` (`npm run test:e2e:shots` for the visual review). Default 2 workers.
- **Hidden timing dependencies found and replaced by state waits:** call-outs queued behind earlier takeovers (Director's Cut), DECLASSIFIED / Back Chat demo steps clicked faster than the desk accepted them, the awards loops (Phase 2, full show) checking for the next button before it existed, and one pause that was genuinely functional (the Headmaster scene must be on screen 2.5 s for a memory question) — restored as a real wait.
- **One small genuine host-UI bug found:** the desk's memory-challenge "Now" button was disabled by the claim/meeting quiet-spell rule, which doesn't apply to launching a memory question; it now follows the server's own launch check.
- **Load evidence:** with 3–4 workers three time-boxed TV checks (a 4.2 s call-out, the 2.6 s champion flip, a wheel step) failed only under load and passed alone/serially; the default is therefore 2 workers. (Emulating reduced motion was tried and reverted: specs that assert animation states — the Connection frost shatter, the 6B trapdoor — rightly don't see them on that path.) No game timing or assertion was changed.

- 9 Dec (producer): LEFT HAND ONLY now reads "You can only hold and drink your drink with your left hand." (`whole-show.json → firstRule`).
- **Open (test infrastructure, not the app):** `fullshow.spec.ts` fails under parallel load at the same step — detecting the Wheel of Chaos on the phones between rounds (its 8–10 s poll times out). Evidence at failure: the wheel is open ("0 of 3 spun"), the phone shows SPIN, the desk correctly has no primary — the app state is right. The spec passes alone (Chromium 4.2 min) and passed on WebKit in a 3-worker run. Not chased further on the producer's instruction; run it alone with `E2E_WORKERS=1 npx playwright test tests/e2e/fullshow.spec.ts`.

## Production Acceptance — Correction Batch 02 (producer, 9 Dec 2026)
- SHHHHH…: the two other contestants are shown at the very top; tapping one requests the emergency meeting (two taps: 🤫 → name). No Expose button, no confirm. Acknowledgement kept; server checks unchanged.
- A failed emergency meeting now costs **−5** secret points (was −10) — or **Take a shot**. Choosing points shows a small non-blocking TV toast ("🚨 NAME · failed emergency meeting −5"; never a balance, no takeover, no host step); deducted once. Choosing the shot creates an ordinary outstanding shot (phone forfeit badge, the Host's Shots outstanding list; only the Host marks it completed or cancels it).
- Terminology: "Take a shot", "shots outstanding", "Shot completed" (host), Shot Time unchanged; the soft-drinks line removed. The Host's waive/cancel discretion is unchanged.
- **Successful ordinary report: +5 championship points** to the reporter (producer's decision, 9 Dec; previously 0 — a Certified Grass statistic only). Phone and credited verbal reports alike; championship only (never round points); removed if the offence is voided; nothing in Practice Mode. Unsuccessful report −5 and bounty rewards unchanged; rule ownership has no effect.

## Production Acceptance — Correction Batch 03 (producer, 9 Dec 2026): Were You Paying Attention?
- Scoring: correct **+15** (was +20), wrong −5, no answer −5, Host-excused 0. Championship adjustments only (`memory:<challenge>:<cid>`), never round points or round winners.
- When a scene first counts as seen, the server records what it showed (`memory.sceneData[scene]`: time, game, demo step, House Rules then in force). Scoring attaches it to the overlay as `evidence`.
- TV sequence, all timed from the server's `closedAt` (reconnect-safe): the answer (3 s) → **THE VERDICT** (portraits, names, PAYING ATTENTION +15 green / NOT PAYING ATTENTION −5 red / TECHNICAL EXCUSE 0; existing cues bassImpact, applause, sadTrombone) → **IT WAS RIGHT THERE…**: the original scene rebuilt with the same TV components and the recorded state (`EvidenceScene` in `TvApp.tsx`; prop placement shared via `plantedPlacement`), shown whole for ~3 s, then the surroundings dim, a gentle push-in and a hand-drawn red circle around the planted detail, with the question and answer. It holds until the Host's Continue (the existing memory hold and resume).
- Unchanged: scheduling, question selection, prop eligibility, answering, the 10-s timer, excuse/void, safe checkpoints.

## Production Acceptance — Correction Batch 04 (producer, 9 Dec 2026): Game 01 automatic buzzer reopening
- Fastest Finger only (Game 01). Buzz: atomic lock, all buzzers closed while answering (unchanged). Incorrect: that contestant is locked out of the current attempt cycle and the buzzers reopen immediately for the others (word reveal resumes where it froze); the TV still plays INCORRECT. All three wrong: lockouts clear and all three reopen. Repeats until Correct or the Host's Reveal answer (available whenever buzzers are live).
- Activate Steal removed from the desk (the engine keeps it only for a question saved mid-steal before this change). Phone: "Wrong — you're locked out. If everyone gets it wrong, you're back in"; TV slab "✗ Locked out". Scoring, undo, progression and other games unchanged.

## Amendment (producer, 9 Dec 2026): Were You Paying Attention? — Host-triggered only, 17-second window
- No automatic timing. Each played round has at most one challenge, available on the Secret desk as **Trigger now**. Safe → it goes up at once; unsafe → **queued** (desk says so; Cancel available) and fires at the first safe, quiet checkpoint (same rules as before). Never triggered = skipped for that round.
- The desk shows how many questions are possible, or why none are (nothing from the reference round was on the TV for 2.5 s, or all were already asked); Trigger now is disabled then and the server refuses with the same reason.
- Random selection from eligible props when fired, scoring, THE VERDICT, the evidence reveal and excuse/void unchanged.
- Answer window **17 s** (was 10); it closes as soon as every contestant who isn't excused has answered, straight to the verdict.
- `QB_MEMORY_AUTO` / `memoryAuto` no longer has any effect.

## Production Acceptance — Secret Mission onboarding refinement (producer, 9 Dec 2026)
- 🤫 SHHH is available from the confidential briefing onwards (not only after I'M READY): the dossier is readable, but the expose names and Claim completion buttons are disabled with "🔒 Missions become active when Game 01 starts" until competitive play (`competitiveAt`, unchanged). The server refuses claims/meetings with the same message.
- The briefing adds four concise numbered steps: complete it quietly; claim via 🤫 → Claim completion (the Host approves); expose via 🤫 → their name and say the suspected mission out loud at the emergency meeting; right = that mission's points, wrong = −5 secret points or a shot.
- Practice Mode no longer has mission-claim or emergency-meeting exercises (engine refuses them; phone, TV practice card, host participation table, desk cue text and rehearsal Sim claim/meeting in practice updated). Reports, "Caught by", VAR and practice bounties are unchanged. Mission assignment, scoring, eligibility, adjudication, VAR and confidentiality unchanged.

## Final Secret Mission onboarding (producer, 9 Dec 2026) — supersedes the refinement above where they differ
- After the phone tour: ONE classified briefing (approved wording verbatim, incl. "Other contestants may have secret missions of their own"); no mission cards on it — missions are discovered in the real 🤫 menu.
- An animated arrow ("Tap 🤫") sits under the real 🤫 icon, measured from the DOM every frame (works on any phone size), and the icon pulses (ring only, no movement) until tapped.
- Opening 🤫 during the briefing records the `briefing` onboarding step; I'M READY unlocks once the menu has been opened and closed again. Host override unchanged.
- SHHH before Game 01: Expose a Contestant at the top with both other names (before the intros: the fixed roster's real names, no colours — never the chosen display names), four missions with tier/points/objectives, Claim completion on each — all visible, highlighted, disabled, with one line of help each and "🔒 Exposing and claiming become available when Game 01 starts". The server still refuses claims/meetings until competitive play.
- Practice Mode: still no mission exercises. Gameplay, assignments, scoring, eligibility, adjudication, VAR, forfeits and confidentiality unchanged; the TV gets none of this.
- Verified: unit tests; `onboarding.spec.ts` at 320×568, 390×844 and 430×932 in Chromium and WebKit (arrow centred under the icon, controls present and disabled, readiness gate); phase33/phase42 specs.
