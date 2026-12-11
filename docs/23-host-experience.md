# Final Production Refinements — Host Experience & Show Control (10 Dec 2026)

Authority for Buy Your Freedom's cost, held major announcements, the unified Forfeits section, collapsible host
sections and the Host Action Dock; supersedes older documents where they conflict (Director's Cut: freedom −15 and
its ~3 s toast; Phase 2 §4: ~4 s self-dismissing rule breaks / detentions / points; Phase 3: powers ~5 s and the
bounty poster ~7 s; the cards' 7 / 9.5 s takeovers; the Chaos Panel's separate shots-owed and recent-incident lists).

## The brief (verbatim)

# Final Production Refinements — Host Experience & Show Control

Following further manual rehearsal, I've identified several improvements to the host experience.

The application is now extremely close to its final production state. This should be treated as a consolidated host usability and presentation refinement, not a new feature development phase.

The existing ten competitive games, running order, act structure, scoring systems and wider show experience should remain unchanged, except for the explicitly requested amendments below.

This is potentially the final general application refinement before the live event. Any subsequent changes to individual games will be handled separately.

## 1. Buy Your Freedom — Reduce cost

Reduce the cost of Buy Your Freedom from 15 championship points to 10 championship points.

Update all relevant areas, including:

- Authoritative server-side deduction.
- Contestant-facing controls.
- Host-facing information.
- Confirmation screens.
- TV announcements.
- Relevant explanations and instructional content.

Preserve existing eligibility restrictions and settlement mechanics.

The successful deduction and resolution of the associated outstanding forfeit must remain atomic. Do not permit duplicate deductions or duplicate settlements.

## 2. Major TV announcements — Host-controlled dismissal

Major social, administrative and disciplinary announcements currently return to gameplay automatically after their presentation finishes.

I want to control when these moments conclude.

The following announcements should hold their final presentation on the television until I explicitly clear them:

- House Rule violations.
- Headmaster detentions.
- Guilty and Not Guilty verdicts.
- Yellow and red cards.
- Manual championship point awards and deductions.
- Major power activations.
- Bounty awards and verdicts.
- Emergency meeting verdicts.
- Buy Your Freedom announcements.
- Other equivalent major social or disciplinary events.

This applies whether I initiate the event myself or a contestant initiates it and I subsequently adjudicate.

For example, if a contestant reports another contestant and I select Guilty, the resulting TV announcement should remain visible until I explicitly clear it.

### Presentation behaviour

- Play the existing cinematic entrance animation, bells, alarms, sirens and associated sound effects.
- Allow those effects to conclude naturally.
- Hold the final visual state indefinitely.
- Do not continuously loop announcement audio, alarms or entrance animations.
- Make Clear TV immediately accessible and visually prominent on my host interface.
- Return to the appropriate underlying screen only when I explicitly dismiss the announcement.

These moments are intended to encourage conversation, laughter, arguments and general entertainment in the room. The application must not dictate how quickly those conversations conclude.

Sometimes I may want to clear an announcement after five seconds. Other times, I may want it to remain on screen for a minute while we discuss what has happened.

The television should follow my pace.

### Gameplay safety

Preserve the existing safe interruption coordinator.

- Do not interrupt sensitive gameplay, audio or timing windows inappropriately.
- Preserve the exact underlying game state.
- Pause applicable timers and temporary effects according to existing rules.
- Resume correctly following dismissal.
- Preserve existing explicit resume requirements where applicable.
- Queue competing announcements safely.
- Never silently discard an announcement.
- Never award points or apply disciplinary consequences twice because a presentation is held or dismissed.
- Ensure refreshing or reconnecting does not unintentionally dismiss a held announcement or repeat its consequences.

Ordinary game-specific answer reveals, routine progress indicators, temporary effect expiry notifications and minor informational notifications should retain their existing behaviour.

This change is about major social and administrative announcements, not making every animation throughout the application manually dismissible.

## 3. Unified Forfeit Management

The outstanding shots section at the top of the host interface is useful. However, having separate sections for outstanding shots and completed forfeits creates unnecessary separation.

Consolidate these into one comprehensive **Forfeits** section at the top of the host interface.

The existing separate completed forfeits section should no longer be necessary.

### Default presentation

Show each contestant with their total outstanding forfeit obligations.

Use their selected nickname, existing portrait and visual identity wherever appropriate.

Each contestant should have an expandable row.

When collapsed, I should immediately understand how many outstanding forfeits they owe.

When expanded, I should be able to see the individual unresolved obligations and why each was incurred.

Include relevant existing information, such as:

- House Rule violated.
- Headmaster detention.
- Originating disciplinary incident.
- Power-related transfer or shared obligation.
- Applicable quantity.
- Other relevant existing source information.

Where an obligation carries multiple units, make the distinction between outstanding incidents and outstanding units clear.

The default view should be compact enough that I can immediately see what everyone owes without sacrificing valuable space needed for the current game controls.

### Settlement

A forfeit is an obligation that can be resolved through the existing available mechanisms.

If a contestant chooses to serve their physical forfeit, it remains outstanding until I manually confirm that it has been served.

Do not automatically mark a physical forfeit as completed merely because its TV announcement has finished.

If a contestant successfully uses Buy Your Freedom, automatically settle the eligible obligation once the 10-point championship deduction succeeds.

I should not need to manually clear a forfeit that has already been successfully bought away.

Preserve the existing behaviour of:

- Diplomatic Immunity.
- Snitches Get Stitches.
- I've Been Framed!
- Partners in Crime.
- Any other applicable settlement or transfer mechanisms.

Retain voluntary non-alcoholic alternatives and the host's ability to waive an obligation.

All settlement actions must remain authoritative, persistent and protected against duplicate execution.

### Completed forfeits

Integrate completed forfeits into the same overall section as a collapsible history.

I should be able to see how previous obligations were resolved, including:

- Served.
- Bought freedom.
- Immunity used.
- Waived.
- Transferred, where applicable.

Preserve existing statistics and historical incident attribution.

Do not create a second independent forfeit ledger. Consolidate the presentation around the existing authoritative data and mechanics.

The objective is one clear place to understand what everyone owes, why they owe it and what has already been resolved.

## 4. Collapsible host administration sections

Improve the host interface by allowing less frequently used administrative sections to collapse.

Specifically:

- **Chaos Panel:** Collapsible, collapsed by default.
- **TV Takeovers:** Collapsible, collapsed by default.
- **Host's Bounty:** Collapsible, expanded by default.
- **Completed Forfeits:** Collapsed by default.
- **Individual contestant forfeit details:** Expandable and collapsible.

Keep the main outstanding forfeit summary readily visible at the top.

Current game controls should remain prominently accessible.

Remember my expansion preferences across game transitions, ordinary navigation and page reloads.

Collapsing a section must not affect its underlying functionality, active effects, pending requests or notifications.

If a collapsed section requires urgent attention, ensure I still have an appropriate visible indication without needing to expand every section manually.

The objective is to reduce unnecessary vertical scrolling and visual clutter without removing access to any existing functionality.

## 5. Host Action Dock — Immediate access to essential controls

I currently have to navigate to the Chaos Panel and scroll to perform certain spontaneous disciplinary actions, particularly issuing yellow cards.

This is not ideal during a live show.

Introduce a thoughtfully designed, persistent **Host Action Dock** providing immediate access to frequently used administrative actions.

The core actions should include:

- Rule Break.
- Headmaster.
- Yellow Card.
- Red Card.
- Manual Points Adjustment.

Clear TV and Resume Game must also remain immediately accessible through the prominent contextual primary control system described below.

Reuse the existing authoritative actions and workflows. Do not create competing implementations.

Issuing a yellow card should be extremely fast:

1. Press Yellow Card.
2. Select the contestant.

I should not need to open the Chaos Panel, scroll through its contents or navigate through unnecessary intermediate menus.

Where existing safeguards are required for more consequential actions, such as red cards or manual point adjustments, preserve them.

The complete Chaos Panel should remain available for more advanced administration.

### Configurable positioning

Allow me to choose exactly three dock positions:

- Left.
- Right.
- Bottom.

No middle, floating or additional positioning options are required.

I want to be able to select whichever position feels most comfortable depending on the device I am using, how I am holding it and its orientation.

Persist my selected position locally so that it remains consistent across rounds, page reloads and ordinary navigation.

The dock should remain accessible while scrolling through the host interface.

Switching its position should not affect gameplay, pending actions or existing state.

### Primary versus secondary action hierarchy — Important

The Host Action Dock must not compromise the existing hierarchy of the game's primary controls.

My primary contextual action should always be substantially larger, more visually prominent and easier to press than the secondary administrative buttons.

Examples of primary contextual actions include:

- Continue.
- Start Game.
- Start Round.
- Next Question.
- Reveal.
- Submit or confirm a gameplay decision.
- Clear TV.
- Resume Game.
- Other existing equivalent game-specific progression controls.

Do not shrink these controls into small, uniformly sized buttons alongside the administrative actions.

The existing game button itself should remain large and commanding.

When a major TV announcement is awaiting manual dismissal, **Clear TV should become the prominent contextual primary action**, rather than being an inconspicuous icon among the other buttons.

If the existing interruption flow requires a subsequent Resume Game action, that should similarly receive primary emphasis at the appropriate time.

Once the announcement is dismissed and gameplay has resumed, restore the appropriate game-specific primary action.

This hierarchy must work regardless of whether I select the left, right or bottom dock position.

The general design principle is that the action I am most likely to need at any given moment should also be the easiest action to identify and press.

Do not introduce a competing or duplicated primary action that could cause confusion or accidental progression.

### Design and ergonomics

My primary hosting device is an iPad Mini, with an iPhone available as a backup.

Please thoughtfully design this around real touch interaction rather than treating it as a desktop toolbar.

Consider:

- Comfortable touch targets.
- Clear iconography and readable labels.
- Visual distinction between disciplinary actions.
- Strong primary and secondary action hierarchy.
- Appropriate responsive behaviour.
- Portrait and landscape orientations.
- Safe areas and viewport boundaries.
- One-handed operation where practical.
- Avoiding unnecessary vertical scrolling.
- Avoiding obstruction of current game controls.
- Avoiding obstruction of dialogs and adjudication controls.
- Preventing accidental activation of consequential actions.

The dock should reserve appropriate layout space rather than covering important controls.

On narrower devices, use a sensible responsive fallback if the selected sidebar position would compromise usability. Preserve the saved preference so it can be restored when sufficient space becomes available.

Clear TV should become immediately obvious whenever a manually dismissible announcement is active.

I am giving you creative freedom over the visual implementation. I do not want generic buttons awkwardly attached to an otherwise excellent application.

Think about the overall host workspace, hierarchy, ergonomics and the speed at which I need to perform actions while simultaneously hosting a real social event.

Preserve the application's existing premium visual identity.

## 6. Preserve previous approved amendments

Ensure the previously requested production refinements remain intact.

If these amendments have already been completed, do not reimplement them unnecessarily. Verify that the changes in this batch do not introduce regressions.

### Wheel of Chaos

Above the Law is disabled as a contestant power, with its underlying implementation preserved.

The Above the Law end-of-show achievement award, recognising immunity redemptions, must remain intact.

The six enabled wheel outcomes use the following probabilities:

| Power | Probability |
|---|---:|
| Diplomatic Immunity | 19% |
| Partners in Crime | 19% |
| Snitches Get Stitches | 19% |
| Silence, Peasant | 19% |
| I've Been Framed! | 19% |
| Executive Order | 5% |
| Above the Law | 0% |

Executive Order is deliberately rare because we already have regular opportunities to introduce new House Rules through round wins.

Preserve authoritative weighted selection, private outcomes, independent spins, inventory and persistence.

### Personalised contestant cards

Display both the contestant's actual name and their chosen nickname during their opening introduction.

The nickname should be prominently highlighted and clearly identified with the label NICKNAME.

Continue referring to contestants by their chosen nicknames throughout the wider application after their introductions.

Preserve the existing personalised designs, photographs, quotes, biggest icks, themes, lighting cues, animations and applause.

### Opening ceremony progression

Once I have finished explaining the disciplinary cards, the opening ceremony should naturally progress towards the Wheel of Chaos.

It should not unnecessarily return to the House Rules explanation screen.

Preserve explicit host-controlled progression.

Do not automatically start the wheel without my instruction.

## 7. Scope protection

This is potentially the final general application refinement before the live event.

Do not redesign or alter the individual competitive games.

Preserve:

- All ten competitive games.
- Existing 3–4–3 act structure.
- Existing leaderboard checkpoints.
- Existing game-specific rules and scoring.
- Secret Missions.
- Emergency meetings.
- Existing powers and social mechanics, subject only to previously approved changes.
- House Rules and Headmaster mechanics.
- Awards.
- Declassified.
- Night in Numbers.
- Grand Finale.
- Existing media assets.
- Opening ceremony.
- Contestant interfaces, except where required for the revised Buy Your Freedom cost and existing affected workflows.
- Existing save and recovery functionality.
- Rehearsal functionality.

Any subsequent changes to individual games will be considered separately.

Do not introduce speculative improvements or additional features beyond this brief.

Do not interpret this as permission to redesign the whole host application. Refine the existing workspace while retaining its established functionality and visual quality.

## 8. Verification and delivery

Perform appropriate targeted verification covering:

### Buy Your Freedom and forfeits

- Correct 10-point freedom purchase.
- Automatic settlement following successful point deduction.
- Forfeit aggregation and expandable contestant rows.
- Accurate incident and outstanding-unit counts.
- Combined historical records.
- Manual settlement without duplicate consequences.
- Existing immunity and transfer interactions.
- Save and reconnect compatibility.

### TV announcements

- Major TV announcements holding indefinitely.
- Announcement audio finishing without looping.
- Host-initiated disciplinary events.
- Contestant-initiated reports and subsequent host verdicts.
- Manual point adjustment announcements.
- Correct explicit dismissal and gameplay resumption.
- Multiple queued announcements.
- Timer preservation and safe interruption boundaries.
- Reconnection while an announcement is held.
- No duplicated consequences.
- Ordinary game-specific announcements remaining unaffected.

### Host workspace

- Immediate yellow card issuance.
- Existing disciplinary safeguards.
- Collapsible sections.
- Persisted expansion preferences.
- Left, right and bottom dock positioning.
- Persisted dock preference.
- Responsive layout behaviour.
- Large, clearly distinguishable primary contextual controls.
- Clear TV receiving primary prominence when required.
- Restoration of the appropriate game-specific control following dismissal.
- No obstruction of gameplay controls or dialogs.
- iPad Mini portrait and landscape viewport usability.
- iPhone viewport usability.
- Continued access to all existing administration functionality.

Run the relevant unit tests, targeted Chromium and WebKit browser tests, typecheck and production build.

Do not spend unnecessary time running the entire full-show browser regression suite for this targeted batch. We will conduct final release acceptance separately.

Update relevant project documentation, create a local checkpoint and rebuild the rehearsal environment.

Preserve my current rehearsal session wherever compatible.

Do not push without my approval.

Provide a concise completion report detailing:

- Changes implemented.
- Host interface and layout improvements.
- Verification results.
- Local commit reference.
- Rehearsal environment status.
- Any remaining limitations or physical-device checks that I need to perform.

Above all, the objective is to make hosting this event feel effortless.

I want to concentrate on entertaining the room, not navigating software.

## Implementation status

- [x] **Buy Your Freedom = 10** — `FREEDOM_COST` (`src/shared/chaos.ts`), used by the server deduction (`buyFreedom`, adjustment `freedom:<id>`, once), the phone button/confirmation and the TV. Eligibility and the atomic deduction + settlement are unchanged; the obligation is settled at once (no host action).
- [x] **Held major announcements** — `OVERLAY_MS` keeps only `immunityUnlocked` (informational). Rule breaks, detentions, report/bounty verdicts (already held), cards (were 7 / 9.5 s), points awards, power activations (incl. Diplomatic Immunity), the bounty poster, repeals, mission/meeting verdicts (already held) and Buy Your Freedom (now a takeover, `FreedomBought`, instead of a ~3 s toast) all hold until the Host clears the TV. The desk's main button becomes **📺 Clear TV ▶** (or **▶ Resume the game** when a call-out froze a live clock — unchanged freeze/time hand-back). Stings play once and never on reconnect (unchanged); the looping alarm visuals (flash, hazard tape, sirens, pulse, card wave, gold drizzle) **settle** after the entrance (`useSettled`, measured from the server's `shownAt`, so a reconnecting TV shows the settled frame). Game actions are refused under a held announcement ("Wait for the TV to clear first"), and the game's own sticky controls dim with "📺 Clear the TV first" so there is never a second primary. Queue: one at a time, in order, never dropped; an interrupting call-out (rule break, detention, report, power) steps ahead of a moment that is only waiting for a safe point (e.g. freedom bought mid-question) — otherwise the coordinator is unchanged. Clearing never re-applies a consequence (consequences happen when the event is recorded, not when it's shown).
- [x] **One Forfeits section** — top of the desk (`src/client/host/Forfeits.tsx`), a read-only projection of the existing records (`forfeitBook.ts`: incidents, detentions, `chaos.extras`; no second ledger). Chips per person (portrait, nickname, outstanding count; shots shown too when they differ); the Host appears once he owes something. Expanded: each obligation, why (House Rule + reporter/caller, detention, Partners / Snitches / Framed origin, card reason, failed meeting), ×units, and ✓ Served · 🛡 Immunity (rule breaks) · Waive (two taps; never counted as served) · ↶ Undo offence. Completed history (collapsed by default): Served · Bought freedom · Immunity used · Waived by you · Transferred to X. A red card's "2 shots" is two one-shot obligations (as stored). The Chaos Panel's old shots-owed and recent-incidents lists are gone.
- [x] **Collapsible sections** — `Fold` + `usePref` (`src/client/host/shared.tsx`, `localStorage qb.host.pref.*`, this device only): the Chaos Panel drawer (closed by default, remembered), TV takeovers (collapsed; its header shows "on TV · N waiting"; it opens itself while a VAR check waits for Stands/Overturned), Host's Bounty (expanded; header shows the active bounty), completed forfeits (collapsed), each person's forfeit row.
- [x] **Host Action Dock** — 🚨 Rule break · 🔔 Headmaster · Yellow · Red (little referee's-card glyphs) · ± Points · ⚡ Chaos (badge = TV moments waiting). Bottom (default): admin left, the contextual primary right (≥ 240 px, Clear TV in sunflower). Left / Right: a full-height rail on that edge (buttons gathered at the bottom for thumb reach) and the primary in its own bottom bar on the far side. Position picker: Chaos Panel header (◧ Left · ▭ Bottom · Right ◨), remembered. Sides need ≥ 700 × 600; narrower (iPhone) falls back to the bottom in two rows (admin, then the full-width primary) without forgetting the choice. Yellow = dock → who (issued); Red = dock → who → confirm; Points = the existing selection + Apply. All use the existing actions.
- [x] Previous amendments re-verified: wheel odds/pool, intro-card nickname, cards explainer → wheel (unit + browser).

Verification (10 Dec): typecheck clean; 384 unit tests (new `hostExperience.test.ts`); production build; browser, Chromium + WebKit: new `hostExperience.spec` (held rule break with settled alarm, Clear TV prominence and size, reconnect while held, two-tap yellow, red confirmation, forfeit rows/counts/history, freedom −10 takeover, points from the dock, queued announcements in order, preferences after reload, left/right/bottom docks, iPad Mini landscape + portrait, iPhone fallback) plus the updated `cards`, `directorsCut`, `phase3`, `phase33`, `phase41`, `phase42`, `wholeShow`, `game02`, `outlasted`, `phase31`, `phase21`, `finalOrder` specs — all green in both browsers (wholeShow / phase42 also had stale expectations from the earlier running-order and cards-explainer changes, now fixed). `phase2.spec` fails at its finale champion-stage timing check — **also on the previous commit (pre-existing, unrelated)**. Not run: the full-show suite (not yet updated for held announcements). **Physical iPad Mini / iPhone / TV not yet seen.**

## Refinements (11 Dec) — Host Action Dock

Producer's brief (summary of the agreed items; text kept in the conversation record): (1) both card pop-ups offer
five quick reasons — Attitude → Excessive attitude · Dickhead → Being a dickhead · Chatting shit → Excessive
shit-talking · Disrespect → Disrespecting the host · Moving mad → Moving absolutely mad — filling an editable field
(custom text allowed); (2) manual points get quick reasons that follow the sign — awarding: Generosity → Host’s
generosity · Performance → Exceptional performance · Entertainment → Outstanding entertainment · Initiative → Showing
initiative · Sportsmanship → Good sportsmanship; deducting: Attitude → Excessive attitude · Conduct → Unsportsmanlike
conduct · Time wasting → Wasting the host’s time · Disrespect → Disrespecting the host · Dickhead → Being a dickhead —
custom amounts and reasons kept; (3) Rule break, Headmaster and Points use the card pop-up's side-by-side contestant
row; (4) the Host's own name is not offered as an offender on his screens ("only removed for me, as Keisha would
not see her own name and Alise would not see hers"); the Host stays the default reporter and contestants can still
be credited.

- [x] `PersonRow` / `ReasonPicker` (`src/client/host/shared.tsx`), used by the dock's yellow/red cards (reason chips
  on the who step and on the red confirmation), Rule break, Headmaster and Points (dock and Chaos Panel alike).
  Card reasons reach the TV, the card history and the Forfeits section (the obligation's "why"); points reasons
  reach the TV takeover. No server change: cards and points already took a free-text reason.
- [x] No Host in the host's rule-break offender list (dock and Chaos Panel). Server reporting, verdict, bounty and
  statistics mechanics unchanged.
- Verified: typecheck, unit tests, build; `hostExperience.spec` (chips fill the field, custom reason on a red card,
  the reason on the TV and in the history, award vs deduct chips, three-across rows, no Host), `cards.spec`,
  `wholeShow.spec` — Chromium + WebKit.

- [x] Clarification (11 Dec): "when I was doing a rule break my own name would pop up on my panel — I don't need to see my own name, but the other contestants should still be able to see my name and claim a rule break against me." Contestants' report lists now end with the Host (🎤); a Guilty verdict records his offence (his forfeit appears in his own Forfeits row) and pays the reporter the usual +5, Not guilty the usual −5. Bounties are still contestants only. The host's verdict card names him "you". (`accuse` in `src/engine/chaos.ts`; previously the Host could not be reported.) Verified: unit tests (`hostExperience.test`, updated `phase41.test`), browser `hostExperience`, `phase3`, `phase33`, `phase42` specs in Chromium + WebKit.

## Refinement (11 Dec) — the game first

Producer: "my main screen view should be of the current game — whatever question I'm reading out, the answer, who
buzzed — those general game things should always be first, so move the forfeits just below and make sure it's
collapsible; I shouldn't have to scroll to see the game and trigger the Were You Paying Attention game" … "remove the
unnecessary noise as well — do I really need that on the screen or not".

- [x] The Forfeits section now sits **below the game's controls** (inside each game's host screen, above "Scores,
  devices & recovery"; between rounds, below the desk content) and the whole section **folds** (remembered on this
  device, folded by default). Folded, its header still reads e.g. "🥃 Forfeits · 3 outstanding · Lisey 1 · Kiki 2".
- [x] In-game noise removed: the compact desk strip no longer repeats "Now showing / Up next" (the header already
  names the game; "up next" never changes mid-game) and the routine "Game on…" cue is gone — the strip appears only
  when it carries something actionable (a held TV moment, a verdict, round complete, secondary actions).
- [x] "Were You Paying Attention?" is one short line ("· ready" / "· queued for the next safe moment") with Trigger /
  Skip, and is hidden when there is no question to ask that round.
