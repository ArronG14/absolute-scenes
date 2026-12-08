# PHASE 2.1 — FINAL BROADCAST, BRANDING & PERSONALISATION

Two producer texts are preserved verbatim below: (A) the Phase 2.1 implementation brief pasted on 8 December 2026, and (B) Section 13 of the locked Phase 2 specification ("PHASE 2.1 — LOCKED IMPLEMENTATION AMENDMENTS"), which the brief names as authoritative where they differ. The status section at the end is maintained by development.

---

## (A) Implementation brief — supplied 8 December 2026

PHASE 2.1 — FINAL BROADCAST, BRANDING & PERSONALISATION IMPLEMENTATION
1. Objective
Phase 2 is complete. Implement the final locked Phase 2.1 refinements before our comprehensive physical playthrough.
This is not a game-engine redesign. The objective is to transform the existing functional application into an exceptionally polished, personalised family television game show.
Exercise substantial creative judgement around visual design, branding, cinematic presentation, animations and personalised contestant experiences.
2. Authoritative documentation
Four supporting documents are attached:

* Master Project Handover.
* Phase 2 Specification, including Section 13.
* Game 01 Specification, including the final question bank and source register.
* Contestant Questionnaire and Introduction Scripts.

Read all four before implementation.
Section 13 of the Phase 2 specification is authoritative and supersedes conflicting earlier requirements.
All Phase 2.1 creative decisions are locked. Update existing repository documentation rather than creating unnecessary standalone specifications.
3. Preserve the existing implementation
Phase 2 previously reported:

* 223 passing unit tests.
* 39 passing browser tests across Chromium and WebKit.
* Clean TypeScript checks.
* Successful production build.

Create a safe local checkpoint before modifications.
Preserve existing gameplay, scoring, contestant powers, house rules, awards, statistics, finale logic and production controls.
Verify repository privacy. Do not publish private media, contestant photographs, private question banks, runtime data or secrets to a public repository.
4. Official show branding
Official name: The Big Fam Quiz of the Year 2026
Short name: The Big Fam Quiz
Project abbreviation: BFQOTY 26
A reference logo is attached.
You have full creative freedom to recreate, refine, redesign or reinterpret this logo into a beautiful bespoke application identity. You are not required to use the supplied image verbatim.
Create a cohesive, premium visual identity appropriate for a professionally produced television game show.
You may introduce dimensional, animated, compact or alternative logo treatments where appropriate.
Audit all show-level surfaces and use your own design judgement to determine where branding is most effective. It may persist throughout selected interfaces or appear exclusively at key moments.
Do not indiscriminately stamp every screen with a logo. Preserve individual game identities and avoid distracting from gameplay or contestant presentations.
Use consistent naming through central branding configuration.
Preserve the completed opening and grand finale videos exactly as supplied.
5. Media integration
Seven assets are attached:

* Opening trailer.
* bfqoty_alise.
* bfqoty_keisha.
* bfqoty_keira.
* bfqoty_arron.
* Grand finale trailer.
* Reference show logo.

Handle file placement, naming, format validation and media configuration yourself.
The opening trailer is ONE completed video containing both cinematic sequences, the logo reveal, music and the announcer's welcome.
Play it exactly as supplied. Do not split it, regenerate it, overlay narration or add separate music.
The four individual narration files correspond to the four locked introduction cue sheets in Section 13.
The grand finale trailer is results-independent and must be integrated into the existing championship reveal sequence without disclosing the winner prematurely.
Preserve original media assets and verify actual playback readiness.
6. Registration experience
Preserve the existing fixed contestant roster, registration privacy, preferred display names, chosen colours, portrait uploads, opening messages and recovery behaviour.
Make registration instructions clear and engaging.
Contestants must understand that their submitted photograph, opening message and previously supplied Biggest Ick will appear on their personalised introduction card.
They should also understand how their display name, chosen colour, representation and two-word theme contribute to their presentation.
Allow contestants to review their own submitted information.
Do not reveal the completed themed introduction cards ahead of the ceremony. These should remain a surprise.
7. Opening ceremony
The final running order is:

1. Contestant registration.
2. Host starts the opening trailer.
3. Two-second blackout.
4. Alise's recorded introduction.
5. Alise's live self-introduction and contestant-led handover.
6. Two-second blackout.
7. Keisha's recorded introduction.
8. Keisha's live self-introduction and contestant-led handover.
9. Two-second blackout.
10. Keira's recorded introduction.
11. Keira's live self-introduction and final handover.
12. Host-ready state.
13. Arron explicitly starts his grand entrance from outside the room.
14. Arron's physical entrance.
15. Live host welcome.
16. Existing Headmaster, Act I and Game 01 opening flow.

After the opening trailer starts, Arron must not need to operate the application again until all three contestants have completed their introductions.
8. Audio-driven introduction choreography
Implement the exact locked timings below.
All cues must use the actual narration playback position rather than independent wall-clock timers.
Alise — 47 seconds

* 00:00: Black screen and narration.
* 00:33: Musical build-up.
* 00:40: Sweeping spotlights.
* 00:45: Name and profile reveal.
* 00:47: Applause and celebration.

Keisha — 51 seconds

* 00:00: Black screen and narration.
* 00:36: Musical build-up.
* 00:43: Sweeping spotlights.
* 00:49: Name and profile reveal.
* 00:51: Applause and celebration.

Keira — 58 seconds

* 00:00: Black screen and narration.
* 00:39: Musical build-up.
* 00:48: Sweeping spotlights.
* 00:56: Name and profile reveal.
* 00:58: Applause and celebration.

Arron — 1 minute 26 seconds

* 00:00: Black screen and restrained suspense music.
* 00:10: Representing Jamaica — musical build-up begins.
* 00:45: Master of ceremonies — increase intensity.
* 00:51: The trend setter — rhythmic escalation.
* 01:01: Your hero — escalate towards crescendo.
* 01:10: Supreme authority — maximum anticipation.
* 01:15: Ladies and gentlemen — theatrical spotlights activate.
* 01:17: Make some noise — spotlights converge.
* 01:23: Arron — explosive profile reveal and physical entrance.
* 01:26: Gill — confetti, stadium cheering, whistles, applause and triumphant music.

Contestants receive a minimum of five seconds of applause.
Arron receives approximately 15–20 seconds of substantially grander stadium-like applause.
Keep screens completely black before their spotlight cues. Do not expose profile information before the name reveal.
Verify the supplied recordings against these timestamps and implement robust replay and recovery behaviour.
9. Bespoke 3D introduction cards
These are a flagship visual feature and should be treated accordingly.
Create four exceptionally polished, genuinely dimensional, individually designed television profile presentations.
These must not be generic website profile cards with interchangeable colours.
The two-word themes must influence each card's entire creative direction:

* Alise: Expensive Chaos.
* Keisha: Organised Mess.
* Keira: Barely Surviving.
* Arron: Calculated Chaos.

Use the contestant's registered portrait as the visual centrepiece.
Include the appropriate display name, representation, chosen colour, theme, Biggest Ick and opening message as specified.
Arron's host presentation should be noticeably grander.
You have substantial creative freedom over:

* Three-dimensional framing and composition.
* Materials and textures.
* Lighting and shadows.
* Cinematic animation.
* Typography.
* Atmospheric visual details.
* The interpretation of each person's theme.

The objective is premium championship-player reveal quality, with exceptional attention to detail.
Use appropriate existing rendering infrastructure or introduce a contained rendering approach where justified. Maintain performance and graceful fallback behaviour.
All text must remain legible on a television from across the room. Do not sacrifice readability for visual spectacle.
The final composition must remain stable while each contestant introduces herself.
Capture screenshots of all four finished cards for review.
10. Contestant-led introductions
After each recorded contestant introduction and minimum applause period, the active contestant's phone must become an interactive stage-management interface.
Display a prominent prompt:
"It's your moment!
Stand up and introduce yourself to everyone. Say whatever you like. When you've finished, press the button below and take your seat."
Alise receives a button labelled:
Introduce contestant 2
Keisha receives:
Introduce contestant 3
Keira receives:
Continue
No time limit applies to live introductions.
Keep the active contestant's profile on the TV throughout their live speech.
Fade celebration music sufficiently to ensure their speech can be heard.
All other contestant phones should display appropriate synchronised ceremony status, explaining what is happening and whether their turn is approaching.
On button press:

* Immediately disable the control and show pending feedback.
* On server acknowledgement, confirm completion and instruct the contestant to take her seat.
* Transition the TV to complete black.
* Wait approximately two seconds.
* Automatically start the next contestant's introduction.

Keira's Continue action instead transitions the show into a host-ready state.
The TV remains black.
Arron's host interface must prominently activate a Start my introduction control.
Arron explicitly triggers his own entrance when ready outside the room.
Do not automatically start his narration.
11. Phone usability and fail-safes
Contestants must never feel that their button press has done nothing.
Maintain immediate, contextual feedback throughout the ceremony.
Use server-authoritative state transitions and validate the active contestant, phase and introduction instance.
Prevent duplicate taps, stale messages, accidental skips and repeated narration.
Handle reconnects, temporarily unavailable devices, rejected actions and interrupted playback.
Restore the correct phone interface and available controls after reconnection.
Use best-effort Screen Wake Lock where supported during relevant foreground contestant sessions.
Because phones may still lock or contestants may simply be watching the television, add a subtle TV reminder during the live self-introduction waiting state.
After approximately eight seconds, display:
"Contestant 1, please continue on your device."
Substitute the appropriate contestant number.
The reminder must be tasteful, readable and unobtrusive. Do not obscure the profile card, introduce audible nagging or automatically progress the ceremony.
Remove the reminder immediately when the handover succeeds.
Preserve host emergency override, replay, skip, applause override and continuation controls.
12. Game 01 — Final content integration
The final 20-question bank and answer key are included in the attached Game 01 specification.
Integrate the final approved wording.
Preserve:

* Four stages of five questions.
* Existing question formats.
* Existing stage timings.
* 10 points per correct answer.
* Secret Diplomatic Immunity opportunities at Q08 and Q14.
* Host adjudication.
* Existing recap and ROUND COMPLETE flow.

No further creative question selection is required.
Keep answer keys, source information and immunity placements private from contestants.
Do not redesign the game.
13. Scope restrictions
Do not implement Game 09.
Do not implement Specialist Subjects spectator betting.
Do not redesign existing game engines, championship scoring or whole-show mechanics.
Do not introduce additional unrequested functionality.
Existing procedural music and sound effects are generally acceptable. Prioritise functional playback and choreography rather than extensive audio production improvements.
Focus design effort on branding, the opening ceremony and the four exceptional personalised introduction cards.
14. Verification
Run the full existing automated test suite, TypeScript checks and production build.
Add focused tests covering the Phase 2.1 amendments.
Conduct a complete multi-client opening ceremony simulation with:

* TV.
* Host interface.
* Three independent contestant phones.

Verify the entire ceremony can progress from trailer playback through all three contestant introductions without host intervention.
Test:

* Registration and profile privacy.
* Opening trailer playback.
* Audio-driven choreography.
* Correct portrait and profile reveal timing.
* Minimum applause durations.
* Live self-introduction holds.
* Contestant-led handovers.
* Blackout transitions.
* Immediate button feedback.
* Duplicate and stale action protection.
* TV continuation reminders.
* Reconnection and phone recovery.
* Host-ready activation.
* Manual host entrance initiation.
* Replay and emergency overrides.
* Media readiness and missing-file fallbacks.
* Branding consistency.
* Responsive layout and TV readability.
* Grand finale trailer playback.
* Existing gameplay regression coverage.

Do not claim physical-device readiness solely from automated browser tests.
15. Completion report
Provide a comprehensive implementation report covering:

* Everything implemented.
* Files and configuration changed.
* Media placement and readiness.
* Branding decisions.
* Screenshots of all four bespoke introduction cards.
* Representative screenshots of the revised application branding.
* Screenshots of the contestant-led phone experience.
* Automated test results.
* Any unresolved defects or genuine blockers.
* Exact physical rehearsal checklist.

Proceed autonomously using the locked requirements.
Use your creative freedom to deliver something visually exceptional while preserving the existing functional application.
This is the final Phase 2.1 implementation scope.

---

## (B) Phase 2 specification, Section 13 — LOCKED IMPLEMENTATION AMENDMENTS (8 December 2026)

13\. PHASE 2.1 — LOCKED IMPLEMENTATION AMENDMENTS \| 8 DECEMBER 2026

Authority and scope  
This is the single authoritative Phase 2.1 implementation brief. Where earlier Phase 2 wording differs, this section prevails. Preserve all other Phase 1/2 and game-specific mechanics. Do not start a new app, redesign completed games, or introduce parked features. Update the repo's existing Phase 2 spec, handover, implementation status, media README and test docs to match.  
Baseline: Claude's final Phase 2 report  
Claude reports clean typecheck, production build, 223/223 unit tests and 39/39 Chromium/WebKit browser tests, including full production walkthrough. 107 changed files, 58 procedural audio assets (8.4 MB); at report time uncommitted/unpushed and repo public. Physical devices, venue Wi-Fi and audio not tested. One emulated iPad test uses direct dispatched click for Approve & announce; true iPad-sized browser test passed. Verify real iPad Chaos Panel scrolling and controls. intermission.musicSrc is not wired; existing generated loop acceptable, not a required change. Preserve the passing baseline locally and verify repository privacy and exclusions before any push. No private portraits, runtime state, private Arsenal answers or family media in public version control.  
Branding  
Official title The Big Fam Quiz of the Year 2026; short The Big Fam Quiz; BFQOTY 26 unchanged. Arron's supplied logo is a creative reference, not a mandatory final asset. Claude is expressly authorised to recreate, refine, redesign or reinterpret it, producing a beautiful bespoke application logo and cohesive show-level visual identity. Creative freedom over palette, composition, typography, dimensional treatment, animation, compact variants and placements. Audit all show-level surfaces and use professional design judgement about where branding adds value; it may persist across selected surfaces or appear only at key moments. Do not indiscriminately stamp every screen or obscure gameplay, profile content or individual game identities. Keep show naming consistent through central configuration. Preserve both completed trailer videos exactly as delivered, including their existing logos. No regeneration of trailer assets. Include representative branding screenshots in the completion report.  
Opening ceremony and media contract  
Registration complete → host manually starts ONE finished opening-trailer.mp4 → Alise → Keisha → Keira → Arron grand host entrance → live host welcome → Headmaster → Act I → Game 01 title/demo/ready and existing House Rules flow. Arron has already edited both cinematic videos, music and \~40-second announcer welcome together. Play the master as delivered, with its embedded audio, respecting master volume and recovery controls. No opening-continuation.mp4, opening-welcome.mp3, separate video sequencing, music synchronisation, narration overlay, or regenerated trailer required. On video ended, automatically enter a two-second blackout and start Alise's prerecorded introduction. Contestant-led handovers govern subsequent progression as specified below. Preserve missing-video fallback and recovery. Stop/duck native music during the finished video; no duplicate voice.  
Personalised introduction presentation  
Every person starts on completely black TV, clean prerecorded voice and native suspense bed. No text, portrait, subtitles or word-by-word effects until configurable name cue near the end. At name cue, theatrical spotlights reveal personalised card and portrait. Use actual supplied audio duration and cue timestamp, not old fixed duration targets. Contestants: at least five seconds of applause/cheering after final name announcement; hold card indefinitely during live self-introduction until the active contestant explicitly hands over or the host overrides. Arron: substantially grander reveal, triumphant music, stadium-like cheering, applause and whistles for approximately 15–20 seconds, comfortable levels; enters physically as his name is announced, operating remotely outside room via iPad/backup iPhone. Host introduction already contains the transition from contestants; no host-transition.mp3. No extra welcome narration. Host controls Play, Replay, Next, End Applause and Continue Show; early applause stop deliberate override. No time-based progression during live self-introductions. Alise and Keisha explicitly trigger the next contestant; Keira explicitly hands over to the host; only Arron starts his own introduction. Host controls remain available as recovery overrides. Replay idempotent, no duplicate scoring, registration or overlapping audio.  
Locked introduction audio cues — contestants and host (MM:SS; elapsed from actual voice playback start)  
Alise: duration 00:47; final build-up 00:33; Ladies and gentlemen / spotlights 00:40; name/profile reveal 00:45; name ends/applause 00:47.  
Keisha: duration 00:51; final build-up 00:36; Ladies and gentlemen / spotlights 00:43; name/profile reveal 00:49; name ends/applause 00:51.  
Keira: duration 00:58; final build-up 00:39; Ladies and gentlemen / spotlights 00:48; name/profile reveal 00:56; name ends/applause 00:58.  
Arron — locked grand entrance cue sheet (host-entrance.mp3; total duration 01:26):  
00:00 — black screen, narration and restrained suspense bed begin.  
00:10 — Representing Jamaica: begin musical build-up.  
00:45 — The master of ceremonies: increase musical intensity.  
00:51 — The trend setter: rhythmic, powerful build-up.  
01:01 — Your hero: escalate towards crescendo.  
01:10 — Supreme authority: maximum anticipation.  
01:15 — Ladies and gentlemen: activate multiple theatrical sweeping spotlights; no profile or text yet.  
01:17 — Make some noise: converge spotlights towards reveal position.  
01:23 — Arron: explosive personalised host card and portrait reveal, physical host entrance cue.  
01:26 — Gill ends / recording ends: confetti, stadium cheering, whistles and triumphant music; approximately 15–20 seconds of applause, then hold card until manual continue. Deliberate host End Applause override remains available.  
All cues use actual audio playback position, not independent wall-clock timers. Maintain complete blackout before spotlight cue, no profile/text until name reveal; build-up cues affect music only. Start applause at name end, hold profile until manual advance. Reset cue state on replay; handle pause, seek and missing media safely. Timings supplied to whole-second precision; verify against actual files.  
Contestant-led opening ceremony — FINAL LOCKED AMENDMENT  
This overrides older host-only introduction progression requirements. Arron manually starts the completed opening trailer from outside the room; on ended, TV enters complete black for approximately 2 seconds, then automatically plays Alise's introduction. No host action required again until Keira hands over. Preserve all four locked audio-driven name and applause cues.  
During prerecorded introductions and applause, every phone shows a synchronised opening-ceremony status screen, e.g. "Now introducing contestant 1" before the name reveal and "Meet Alise" afterwards; no unrevealed profile data. No premature handover controls. Once the active contestant's name announcement and minimum applause finish (or host explicitly ends applause), hold their TV profile, fade celebration music to silence or a very quiet bed so the live speech is audible, and replace their phone screen with a prominent "It's your moment\!" prompt: "Stand up and introduce yourself to everyone. Say whatever you like. When you've finished, press the button below and take your seat." No speech time limit. Other phones display that the revealed contestant is introducing herself and that their turn is coming or they can enjoy the show. Maintain accessible, readable, responsive controls.  
Alise's button: "Introduce contestant 2". Keisha's button: "Introduce contestant 3". On press, immediately disable button and show sending feedback, then on server acknowledgement show success/checkmark and "You're done\! Please take your seat." TV goes fully black, then waits approximately 2 seconds before automatically playing the next recorded introduction. All phones show transition/next introduction status; do not reveal the next profile early. No host action required. Keira's button: "Continue"; same clear stand-up/self-introduction/sit-down instructions. Her acknowledged handover takes TV to black and puts ceremony into HOST\_READY (or equivalent) with a waiting-for-host status on every contestant phone. No automatic host narration. Host iPad and backup iPhone show a prominent visually highlighted "Start my introduction" primary action, with clear acknowledgement/disabled pending state on tap. Arron decides when ready outside the room. Start his locked grand entrance from blackout on accepted host action. At end of host applause, hold his card and wait for explicit live-host Continue Show.  
State/authority: server validates stable roster ID, active intro instance and correct phase; only current contestant may hand over, only host may start own intro. Atomic idempotent transition; double taps, retries, stale messages, reconnects and multiple host devices cannot skip a person or restart narration. Immediate local pending state is not success; on rejection/timeout reconcile authoritative state and enable retry if still eligible, with actionable error feedback. Reconnecting clients restore current status and eligible button without replaying a completed transition. Use existing WebSocket/state architecture, no new major subsystem. TV playback completion and actual applause completion gate live-speech state; missing media, disconnect or playback failure must have clear host recovery. Host retains Play/Replay/Next/End Applause/Continue and emergency override, with replay resetting relevant cues and invalidating stale handover actions. Host may recover a disconnected contestant's handover. Never auto-advance a live speech. No scoring, rules or registration side effects.  
Acceptance: run complete registration-to-host ceremony with three independent contestant phones, no host interaction after trailer start until Keira's handover; verify correct order, blackout timing, no early handover or profile leak, live speech hold, immediate pending/acknowledged feedback, inactive phone states, duplicate/stale taps, reconnect, host override, host-ready notification on iPhone/iPad, explicit host start, correct narration cues, no duplicated audio, missing media fallback and continuation to live welcome. Preserve all other Phase 2.1 requirements.  
Final usability and visual quality requirements — locked  
TV fail-safe: whenever the active contestant's live self-introduction state is awaiting their handover, show a subtle, readable, gently animated lower-third after approximately 8 seconds of waiting: "Contestant 1, please continue on your device." Substitute the correct contestant number. Keep the profile visible and unobscured; no audible nagging, countdown or automatic handover. This reminder is driven by the waiting state, not unreliable detection of phone lock. Remove it immediately on accepted handover or phase change. Use best-effort Screen Wake Lock during relevant foreground contestant sessions where supported; reacquire after visibility changes when appropriate, release on exit, handle unsupported/insecure contexts and rejected requests silently. The reminder and host recovery remain available regardless of wake-lock success. Test phone sleep/background/reconnect and restore the eligible handover control.  
Registration transparency: before submission explicitly explain that the contestant portrait, display name, opening quote/message to fellow contestants, chosen colour, representation, previously supplied Biggest Ick and two-word theme will be used in the show and/or revealed on their personalised introduction card; specifically make clear the picture, Biggest Ick and opening message appear on the card. Allow review of their own submitted information, but never preview the finished themed card or expose other contestant profiles ahead of their reveals. Preserve optional photo fallback and existing registration privacy.  
Flagship 3D introduction cards: these are bespoke premium television hero renders, not ordinary UI cards with swapped colours. Each two-word theme drives a distinct visual concept, composition, materials, lighting, dimensional framing, atmospheric details and reveal motion. Use the actual registered portrait as the visual centrepiece with legible name, representation, theme, Biggest Ick and opening quote/message; keep all text readable from across the room and honour chosen contestant colour. Alise / Expensive Chaos, Keisha / Organised Mess, Keira / Barely Surviving, Arron / Calculated Chaos must each have recognisably different art direction. Arron's host card is the grandest. Aim for polished, genuinely dimensional 3D render quality: layered depth, realistic materials, tasteful highlights/shadows, studio lighting, cinematic camera/reveal movement and coherent typographic hierarchy. Native Three.js/CSS/SVG or existing renderer as appropriate; reuse existing infrastructure, no owner-supplied extra artwork, no external runtime dependencies, and no AI alterations of personal portraits. Preserve a performant graceful fallback for WebGL failures. Do not reveal profile content before locked name cues; hold final composition stable for live speech. Capture screenshots of all four finished cards at TV 16:9 and verify actual readability, no clipping, photo fallback, long quotes/icks and smooth playback. Visual quality is a key acceptance requirement; exercise creative judgement and avoid basic generic templates.  
Profile configuration  
Alise: representing THE READING RASTAS; Expensive Chaos; Biggest Ick: weaponised incompetence / grown adult people pleasers. Keisha: New York City; Organised Mess; Biggest Ick: being repeatedly aired in a group conversation. Arron: Jamaica; Calculated Chaos; Biggest Icks: men wearing flip-flops and people running for buses. Keira: representing Hounslow; Barely Surviving; Biggest Ick: men posing for Instagram pictures / men who aren't rated whatsoever. Questionnaire: greatest achievement getting 50% in Year 9 Latin test; Olympic gold in taking a shit anywhere; daydreams constantly. Only intended profile fields on TV; recording already complete and locked cues above. Contestant cards use actual/preferred name, chosen colour, opening quote, registered portrait or fallback, representation, theme and Biggest Ick. Host uses name, host designation, portrait/fallback, representation, theme and both icks. Icks on card only, never narration. Creative freedom over visual interpretation of themes; retain privacy until each reveal, stable roster IDs, host exclusion from championship. Actual recordings govern delivery; final scripts reference https\://docs.google.com/document/d/1j\_FVgtQXF\_n9BwJgiSIWIJu4TY\_5JqwTdzgKZGpSbWk/edit (script archive only; this section governs implementation).  
Owner assets and status  
Use media/show/ and existing media config/readiness UI. opening-trailer.mp4 — finished master created; introduce-alise.mp3, introduce-keisha.mp3, host-entrance.mp3 — reported recorded; introduce-keira.mp3 — recorded, confirmed by Arron; delivery and cue verification pending; finale-trailer.mp4 — reported generated, results-independent instrumental; Supplied logo artwork — creative reference for Claude's bespoke application branding; configurable final logo path. Actual files and cue times not verified in repo. No separate host-transition, opening narration, finale narration or bespoke winner recordings. Verify delivered files and actual cue times, add logo readiness if appropriate. Keep graceful missing-asset fallbacks. Arron announces third/champion live. Existing finale sequence and privacy remain unchanged; unique questions asked statistic remains proposed, not mandatory.  
Owner attachment filenames — confirmed: bfqoty\_arron, bfqoty\_alise, bfqoty\_keisha, bfqoty\_keira (original extensions as supplied). Arron will attach these four recordings directly in Claude's chat. Map bfqoty\_arron to host-entrance.mp3, bfqoty\_alise to introduce-alise.mp3, bfqoty\_keisha to introduce-keisha.mp3, and bfqoty\_keira to introduce-keira.mp3, or configure the existing media slots to point to their actual filenames. Claude handles copying/renaming and format validation; do not ask Arron to rename files or regenerate narration. Apply the locked individual cue sheets to the corresponding recordings. Verify actual file access, format, duration and playback before marking ready; preserve original source files.  
Game 01 integration  
Replace placeholders with the 20 selected questions in https\://docs.google.com/document/d/1DLJirLljUc\_4QYis4EGEMlgT2jGR8\_OKNpo0LGm6vEk/edit. Four stages of five, 10 points per correct, immunity typed Q3 and MC Q4. Preserve formats, timings, marking, buzzers, adjudication and recap/ROUND COMPLETE. Final question bank locked and source-backed recheck completed 8 December; reproducible source register now in Game 01 specification. Q09/Q14/Q19 wording tightened and Q18 Wembley Stadium variant is False. Integrate the final bank now; no outstanding factual research or creative approval gate. Keep host-only sources and immunity placements private.  
Priorities and exclusions  
Existing procedural music/SFX quality is acceptable; do not replace or spend time polishing cheap-sounding cues unless requested. Correct functional playback, excessive volume, overlap, missing audio or unlock issues only. No additional routine audio sourcing by Arron. Retain existing act subtitles (Questionable Beginnings, Things Get Personal, No Way Back) unless owner requests changes. Game 09 and Specialist Subjects spectator betting remain parked. No new game mechanics. 06A/06B final recordings, lyric content and credits, other game content audits, private Arsenal bank and guest-host setup remain separate content tasks.  
Implementation and acceptance  
Use Phase 2 baseline, review rapid playthrough findings and combine necessary functional fixes with these amendments. Validate single opening video playback/ended/fallback, no doubled audio, correct introduction order, timed black-to-profile reveal, privacy, replay/skip/hold controls, applause minimums and override, logo/name consistency, registration recovery, physical host entrance cue, and unchanged finale. Run typecheck, build, existing unit and browser suite plus focused tests. Report actual changes, media readiness, tests, unresolved issues and exact physical rehearsal checklist. Real iPad Mini landscape, iPhones, TV/HDMI, venue Wi-Fi/photo upload, audio levels, leaderboard, awards and finale remain release gates. No claim of show-ready from automated tests alone.

---

# Implementation status — Phase 2.1 (living section, maintained by development)

> Legend: `[x]` implemented and verified by automated tests/browser runs · `[~]` implemented, needs checking on the real devices / by ear · `[?]` open decision / owner input · `[D]` deferred / not in scope.
> **Nothing here has been tried on the iPad Mini, the iPhones, the TV/HDMI, venue Wi-Fi or speakers.** Automated WebKit ≠ a real iPhone.

Code map: engine `src/engine/ceremony.ts` (state machine) + `src/engine/show.ts` (routing, views) + `src/engine/desk.ts` (host desk); types `src/shared/production.ts` (`CeremonyState`, `IntroCueSheet`, `PersonCard`), `src/shared/types.ts` (`TvCeremonyView`, `PlayerCeremonyView`); TV `src/client/tv/Ceremony.tsx` (narration clock, blackout, spotlights, reveal, applause, reminder), `src/client/tv/IntroCards.tsx` (four bespoke cards), `src/client/tv/ceremonyStage.ts` + `chooseBed` (music); phone `src/client/play/CeremonyPhone.tsx`, `src/client/play/Register.tsx`; logo `src/client/components/ShowLogo.tsx`; config `src/config/brand.ts`, `content/show/whole-show.json` (`media.introCues`, `profiles`), `content/show/production.json` (cues); audio `scripts/make-show-audio.ts` (`npm run audio:build`; ten new ceremony cues). Tests: `tests/unit/production.test.ts` (Phase 2.1 block), `tests/e2e/phase21.spec.ts`.

## Baseline and privacy
- [x] Local checkpoint before any change: git tag `phase2-baseline` → `019e846` (local only).
- [x] Repository visibility checked: **still PUBLIC** (`gh repo view`). Committed and pushed to `main` at `ec9c7f4` on the producer's instruction (repo still public, accepted by the producer). Owner media stay git-ignored (`media/show/*`); portraits, runtime state and the private Arsenal bank stay in `data/`.
- [?] Now in tracked files: the locked Game 01 answer key/sources (`content/games/01-big-fat-quiz.json`, `docs/games/01-big-fat-quiz.md`), and the card details (representation, theme, Biggest Ick — `content/show/whole-show.json → profiles`, and this spec). They would become public on the next push unless the repo is made private.

## Branding
- [x] Official names in `src/config/brand.ts` only: "The Big Fam Quiz of the Year 2026", "The Big Fam Quiz", "BFQOTY 26" (+ awards/news desk names derived from them).
- [x] Bespoke native logo (`ShowLogo`): extruded "BIG FAM / QUIZ" lock-up, "THE" pill, "of the Year" ribbon, 2026 starburst, sparkles; animated or static; `CompactLogo` one-line mark. No reference logo was supplied in this session — the identity is original.
- [x] Placements (audited): TV lobby (hero), ALL CONTESTANTS REGISTERED (small), trailer fallback, live host welcome (hero, animated), closing credits; phone join/registration screen; link hub; browser tab title + favicon; host header / PIN gate / network check use the short name or abbreviation; awards header and Breaking News desk use the short forms; Game 2 masthead uses the short name. **Not** on gameplay, demos, act titles or the introduction cards (the host card's blueprint title block says "PROJECT: BFQOTY 26" as a joke).
- [x] Trailer videos are played as supplied (no overlay, no regenerated assets).

## Media integration
- [x] `bfqoty_intro.MOV` → kept byte-identical as `media/show/opening-trailer-original.mov`; it is HEVC/H.265, so a same-content H.264/AAC fast-start copy `opening-trailer.mp4` (1920×1080, 45.4 s) is what the TV plays (Chromium can't rely on HEVC). Its embedded audio plays at the desk's master volume/mute (new `useVideoVolume`); no music bed under it.
- [x] Narrations copied byte-identical: Alise 47.49 s, Keisha 51.41 s, Keira 55.80 s, Arron 85.63 s (mono MP3, 44.1 kHz). Media slots show ready in the host drawer.
- [x] Cue sheets verified against the files (speech-energy analysis): Alise, Keisha and Arron match the locked sheets.
- [?] **Keira deviation:** sheet says reveal 00:56 / name ends 00:58 but the file ends at 55.8 s and the name is shouted at ~54.2–55.5 s. Configured reveal 54, name-end 55.6 (applause also starts if the file ends first). Please confirm by ear.
- [?] **Finale trailer and logo artwork were not in the supplied folder** (`~/Desktop/bfqoty media` held five files). The finale slot keeps its graceful fallback; the e2e test exercises the real-video path with a 3 s test clip.
- [ ] Host portrait not supplied (optional: `media/show/host.jpg` + config) — the host card uses an "AG" monogram.

## Opening ceremony (contestant-led)
- [x] Running order: registration → host rolls the trailer → TV reports the end → 2 s black → Alise → (her handover) → 2 s black → Keisha → … → Keira → (Continue) → HOST READY (TV black) → host taps **Start my introduction** → his entrance → card holds → **Continue show** → live host welcome (branded title card) → Headmaster → Act I → Game 01 (unchanged).
- [x] No host action needed from trailer start until host-ready (desk has no primary button during the contestant intros; e2e asserts it).
- [x] Server-authoritative, atomic and idempotent: every start/restart bumps `ceremony.instance`; handovers, TV cue reports and host overrides carry it; only the active contestant may hand over, only while live; duplicate taps, retries, stale instances, a second host device and older TV reports are refused (unit + e2e). Persisted with the show state (restart-safe).
- [x] Profiles: the TV receives the active person's card when their introduction starts (needed to reveal on the exact audio cue) and shows nothing but black before the spotlight cue; phones and the host only get the display name once the TV reports the reveal (or the applause ends). Wire-checked.
- [x] Host controls: Skip trailer, End applause (deliberate override → live speech), Replay (restarts from black, invalidates old taps), Hand over for … (dead phone), Start my introduction (highlighted, pulsing, pending "Starting…" state on iPad and iPhone), Continue show. Never auto-advances a live speech.
- [x] Live-welcome screen replaces the old "host entrance" scene; the old host-first sequence and `show.contestantIntros`/`show.hostEntrance` actions are gone.

## Audio-driven choreography
- [x] Cue timing comes from the narration's **actual playback position** (Web Audio clock of the playing buffer — `voiceClock`), re-evaluated ~15×/s; falls back to the server-synchronised clock if the TV's sound is locked, and to a short native version if a file is missing.
- [x] Stages: 2 s silent black → restrained drone under the narration → build-ups (contestants: one; host: five escalating levels at 10/45/51/61/70) → sweeping spotlights (host: converge at 77) → name reveal (card + impact) → applause/celebration from name-end (contestants ≥5 s applause + celebration music; host ~18 s stadium cheer, whistles, fireworks, triumph music) → music fades to a very quiet bed for the live speech.
- [x] Ten new generated cues (`ceremonyDrone`, `ceremonyBuild1–5`, `ceremonyCelebrate`, `hostTriumph`, `stadiumCheer`, `spotlightOn`); the existing 58 untouched. Music via `chooseBed`; stings only on live crossings (no replay on reconnect).
- [~] **Not listened to.** Levels of narration vs. beds vs. applause, and the timing of each cue, need an ear check on the venue speakers.

## Bespoke introduction cards
- [x] Four distinct art directions in layered CSS-3D (perspective camera settle, translateZ parallax, materials, hard ink shadows) + small three.js objects (crown, trophy; vanish without WebGL): Alise *Expensive Chaos* (black lacquer, gilded frame, crown, swing price tag, receipt ick, invitation-card message, flying notes/cards/diamonds); Keisha *Organised Mess* (corkboard planner, pinned polaroid, TO DO → PANIC folders, label-maker name, subway-sign representation, sticky-note ick, notebook message); Keira *Barely Surviving* (twilight sea, life ring, plasters, 1 % battery, caution-tape theme, Heathrow plane towing HOUNSLOW, hazard-board ick, daydream cloud); Arron *Calculated Chaos* (blueprint drafting table drawing itself, precision bezel, gears, 3D crown + trophy, Jamaica ribbon, engineering title block theme, "Known issues" icks, huge extruded gold name).
- [x] Portrait is the centrepiece; monogram fallback; long quote/ick sizes step down; bottom band kept clear for the reminder; composition settles and holds still for the live speech.
- [x] Screenshots reviewed at 1920×1080 (`test-screens/p21-*-1[0-4]-card-*.png`); fixes applied (tag clipping, overlaps, Keira's theme legibility, cloud shape, crown/trophy placement, logo proportions).
- [~] Smoothness on the show laptop + TV over HDMI (several animated layers + two WebGL canvases on the host card) — check at rehearsal.

## Phones
- [x] Ceremony status for everyone: "Now introducing contestant N…", "Meet {name}!", "{name} is introducing herself — you're up next / your turn is coming / you've done yours", host-ready ("Over to your host…"), host entrance ("Make some noise!").
- [x] Active contestant: "It's your moment!" + the exact copy + **Introduce contestant 2 / Introduce contestant 3 / Continue**. Tap → immediately disabled "Sending…"; success only on server ack → "✅ You're done! Please take your seat."; refusal/timeout → actionable error + retry if still eligible. No time limit.
- [x] Reconnect/reload restores the right screen and the eligible button (e2e reloads Keisha's phone mid-speech).
- [x] Best-effort Screen Wake Lock re-acquired on visibility/focus/pageshow, released on exit, errors ignored. [~] It cannot work over plain HTTP on the phones — the TV reminder and host recovery cover that.
- [x] TV reminder lower-third after ~8 s of waiting: "Contestant N, please continue on your device." — silent, gently animated, never covers the card, removed on handover.

## Registration transparency
- [x] Explainer on the profile form: photo (centrepiece), name for the telly, colour, opening message (on the card), plus the already-supplied representation, theme and Biggest Ick — only the contestant's own. "Check your details" step says the finished card is a surprise; **Review my details** on the registered screen. No themed-card preview; others' profiles never sent.

## Game 01
- [x] Locked 20-question bank integrated verbatim (see `docs/games/01-big-fat-quiz.md` §10); host-only notes carry accepted variants, T/F explanations and source URLs; immunity designations still match typed Q3 (Q08) and MC Q4 (Q14). Formats, timings, +10, adjudication and ROUND COMPLETE unchanged.

## Verification (8 Dec 2026)
- [x] typecheck clean; production build OK; **227 unit tests** (4 new Phase 2.1 ceremony tests + updated opening/desk/privacy tests); **Playwright 41/41 passed** (Chromium + WebKit, 22.6 min) incl. new `phase21.spec.ts` on both engines (3 s cut of the real trailer played in both; narrations = test tones on the audio clock). Found and fixed on the way: Game 01 host-note source URLs overflowed the 390 px phone host (wrapped now); the Q2 early-buzz e2e check updated for the real wording. TV (1920×1080), iPad (1133×744), iPhone and phone screenshots reviewed (`test-screens/p21-*`); fixes applied to all four cards and the logo proportions. **Not tested on the physical iPad Mini, iPhones, TV/HDMI, venue Wi-Fi or speakers; no narration/music balance heard.**
- [D] Not in scope: Game 09, Specialist Subjects spectator betting, game-engine changes, audio polish.
