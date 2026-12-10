# PHASE 3.1 — THE FINAL ROUND (Game 09 Back Chat, real 06A media, 06B off by default)

Supplied by the producer on 8 December 2026, with updated specifications (Phase 2 & 3 production, whole-show, 06A/06B music, master handover — Back Chat sections: "GAME 09 — BACK CHAT | LOCKED LIVE LINEUP AMENDMENT", "FINAL CELEBRITY BANK" (+ correction) and "FINAL FAMILY NAME AMENDMENT", all 8 Dec 2026). The brief is preserved verbatim below, except that the three secret family names are REDACTED (this repository is public; they live only in the git-ignored data/private/back-chat-family.json); the living status follows it. Producer instruction on delivery: commit and push everything (overrides the brief's "do not push").

## The brief (verbatim)

THE BIG FAM QUIZ OF THE YEAR 2026
PHASE 3.1 — THE FINAL ROUND
Final Gameplay Implementation & Music Integration
Event date: Saturday 12 December 2026
We have reached the final major gameplay implementation phase.
Phase 3 has been successfully completed, with 253 passing unit tests, a successful production build and a clean 45/45 browser regression across Chromium and WebKit.
I am extremely happy with the application we have built so far.
This phase completes the competitive gameplay experience by introducing our final original game, Back Chat, integrating the real music recordings into Game 06A, and finalising the live show lineup.
The creative gameplay design is now locked.
This is not an invitation to redesign the existing application or introduce additional games. It is the final opportunity to complete the outstanding gameplay functionality to the same exceptional production standard as the rest of the show.
1. IMPLEMENTATION AUTHORITY
Read all four attached, newly updated specification documents:

* Phase 2 & 3 Broadcast Production Specification.
* Whole-Show Gameplay Specification.
* 06A & 06B Music Games Specification.
* Master Project Handover.

Read the existing repository documentation and inspect the current implementation before making changes.
The latest amendments dated 8 December 2026 supersede earlier conflicting instructions.
In particular:

* Game 09 is no longer excluded from the show.
* The previously proposed twelve-celebrity bank has been superseded by nine celebrities and three secret family names.
* Game 06B is disabled by default.
* Real Game 06A recordings are now available and must be integrated in this phase.
* The existing Phase 3 Chaos Expansion is accepted.
* Retain the existing shots terminology, tracking and implemented mechanics.
* Leave the maximum bounty amount configurable.
* Do not revisit settled gameplay decisions without a genuine implementation blocker.

Create a local commit and tag named `phase3-baseline` before beginning, if this checkpoint has not already been created.
Do not push to a remote repository.
Preserve existing media, configuration, contestant registration data and rehearsal functionality.
2. FINAL LIVE SHOW LINEUP
The default live show now contains nine playable rounds.
Act I — Questionable Beginnings

* Game 01
* Game 02
* Game 03
* First overall leaderboard reveal

Act II — Things Get Personal

* Game 04
* Game 05
* Game 06A — Name That Tune
* Second overall leaderboard reveal

Act III — No Way Back

* Game 07 — Specialist Subjects
* Game 08 — Blind Bet
* Game 09 — Back Chat

Followed by the existing awards ceremony, Night in Numbers retrospective and grand finale.
Preserve the current canonical game titles and existing act presentation.
Game 06B
Disable Game 06B — Finish That Lyric by default.
Do not delete:

* Its engine.
* Its content configuration.
* Its screens.
* Its audio infrastructure.
* Its existing tests.
* Its locked song selection.
* Its Host's Special challenge.

Provide a straightforward configuration mechanism to restore it if I decide to complete its media before the event.
When disabled, it must not appear in normal live progression, act introductions, game counts, rehearsal navigation or upcoming-round announcements.
When enabled, it returns immediately after Game 06A and the second overall leaderboard moves back to after Game 06B.
Wheel of Chaos
Preserve one spin per contestant before every enabled playable round.
The default nine-round lineup therefore has 27 total spins.
Back Chat receives its own preceding Wheel of Chaos opportunity.
There is no additional spin after the final competitive round.
If 06B is enabled, there are ten playable rounds and 30 total spins.
3. GAME 09 — BACK CHAT
Creative identity
BACK CHAT
SAY IT. REVERSE IT. GUESS IT.
Back Chat is our final competitive game.
It is a comedy-driven audio reversal challenge with contestant-selected champions and optional championship betting.
The central entertainment is hearing someone attempt to recreate a backwards name, then hearing their imitation reversed into something resembling the original name.
The result should feel like an original professionally produced television game show.
Give it a distinctive visual identity, exceptional motion design, playful sound design and intuitive device interactions.
Do not make it look like a basic recording utility.
Core gameplay

* Three contestants: Alise, Keisha and Keira.
* Twelve total turns.
* Four guessing opportunities per contestant.
* Randomise the initial contestant order and cycle through it four times.
* Twelve unique names, allocated without replacement.
* Ordinary correct guesses earn ten round points.
* Secret family-name correct guesses earn twenty round points.
* Incorrect guesses earn zero.
* No stealing.
* No points awarded to champions.
* Maximum possible individual round score is fifty points.
* All betting adjustments affect championship points only.

4. FINAL LOCKED NAME BANK
This section supersedes every previous celebrity list.
Easy celebrities — 10 points

* SZA
* The Weeknd
* Lil Baby

Medium celebrities — 10 points

* Bad Bunny
* Justin Bieber
* Summer Walker

Hard celebrities — 10 points

* Michael Jackson
* Kim Kardashian
* D-Block Europe

Secret family names — 20 points

* [family name — private]
* [family name — private]
* [family name — private]

Preserve these spellings exactly.
SZA is pronounced as a name, like "sizz-uh", rather than as three individual letters.
Allocation
Each contestant must receive:

* One easy celebrity.
* One medium celebrity.
* One hard celebrity.
* One family name.

Randomly allocate names without replacement.
Schedule the three family challenges in three different cycles of the four-cycle game.
No two family-name challenges may occur within the same three-turn cycle.
Randomise which contestant receives which family name and when their family challenge occurs, subject to these constraints.
Critical secrecy requirement
The contestants must not know that family names are included.
There must be:

* No Family Special announcement.
* No double-points announcement before the challenge.
* No family-themed graphics.
* No advance warning.
* No special hints.
* No disclosure of family inclusion during the tutorial.

Family-name turns look exactly like ordinary celebrity turns.
The chosen champion privately receives the name as usual.
Only after a correct answer should the contestant discover that their answer was worth twenty points.
Let the comedy happen naturally.
For family-member reveals, use polished name typography and existing visual treatments. Do not search the internet for photographs or personal information about these private individuals.
For public celebrity reveals, suitable local imagery may be used where available and appropriate, with an excellent typography fallback.
5. BACK CHAT — COMPLETE TURN LIFECYCLE
Stage A — Guesser announcement
The television announces whose turn it is.
The selected contestant receives a private phone prompt to choose their champion.
They can choose:

* Either of the other two contestants.
* Arron, the host.

They cannot choose themselves.
There are no restrictions on repeatedly choosing the same champion.
Champion selection should be fast, visually engaging and incorporate the existing contestant and host portraits.
Stage B — Guessing seat
Prompt the guesser to move to the designated guessing seat and put on headphones.
Display corresponding television and phone instructions.
The host confirms readiness from the iPad.
Do not reveal the secret name until the host confirms that the guesser is ready and cannot overhear the original recording.
Stage C — Champion recording
Privately display the secret name on the chosen champion's device.
If Arron is selected, the recording interface appears on the authenticated host device.
The recording interface contains:

* The secret name.
* Record.
* Stop.
* Submit.
* Clear microphone and recording status.

The champion records themselves saying the name.
The original audio and secret name must never be exposed to the guesser before the verdict.
Process the recording into genuinely reversed audio.
Stage D — Return to normal seat
Prompt the guesser to return to their normal seat.
The host can verbally remind them if they have not noticed the instruction.
The guesser now receives access to the reversed champion recording.
No unnecessary host-controlled steps should be introduced between the champion submitting a valid recording and the guesser receiving it.
Stage E — Listen and recreate
Provide the guesser with two primary actions:

* Listen to reversed sound.
* Record my attempt.

They may listen to the reversed recording as many times as desired.
When ready, they attempt to reproduce the backwards pronunciation.
They have one official recorded imitation.
Provide simple recording, stop and submit controls.
Once a valid imitation is submitted, lock it against further attempts.
Technical capture failures are recoverable and do not constitute a legitimate recorded attempt.
Do not introduce unnecessary editing, repeat attempts or additional confirmation screens.
Stage F — Processing and concurrent betting
The moment the guesser submits their imitation, perform two activities simultaneously:

1. Process and reverse the guesser's imitation.
2. Open the twenty-second betting opportunity for the other two contestants.

The processing time must become part of the entertainment.
The television transitions automatically into the casino betting scene.
The other two contestants receive their private betting controls immediately.
Once the reconstructed audio is ready, the guesser can begin listening to it privately whilst betting continues.
This concurrency is fundamental to the pacing of the game.
6. BACK CHAT — CHAMPIONSHIP BETTING
Both non-guessing contestants can place a bet.
This includes the champion if the champion is another contestant.
Arron cannot place championship bets.
Each bettor predicts whether the guesser will correctly or incorrectly identify the name.
Private phone interface
Provide:

* Predict Correct.
* Predict Incorrect.
* Quick wager presets of 5, 10, 15 and 20.
* A simple means of selecting any whole-number wager from 1 to 20.
* Clear potential gain and loss.
* Lock Bet.
* Skip Betting.
* Visible countdown.

The interface should be quick enough to operate comfortably within twenty seconds.
Betting is optional.
Timing
The betting window lasts twenty seconds.
Use a server-authoritative deadline and consistent countdown across devices.
If both bettors lock or explicitly skip early, close betting immediately.
If a contestant does not lock a bet before expiry, that contestant has not placed a bet.
Do not automatically submit an unfinished selection.
The host has a recovery action to close outstanding betting where necessary.
Handle reconnects and formal pauses consistently with the existing application.
Scoring
The maximum stake is twenty championship points.
There is no real money.
A successful prediction earns a net championship gain equal to the stake.
An unsuccessful prediction incurs a championship deduction equal to the stake.
Example:
A contestant bets twenty points on Correct.
A correct guess produces a net +20 championship adjustment.
An incorrect guess produces a net −20 championship adjustment.
Do not double-count the initial stake or settlement.
Use exactly-once settlement semantics.
Do not restrict bets based on the contestant's hidden championship balance.
Negative championship totals remain supported.
Do not reveal current championship standings.
Betting does not contribute towards the Back Chat round score.
The twenty-point betting cap remains unchanged during secret family-name turns.
Privacy
Before settlement:

* Each bettor sees only their own selection.
* The authenticated host may access necessary private information.
* The television displays participation status only.
* The guesser must not see the other contestants' predictions or stakes.

Do not reveal predictions or stakes through public state snapshots or unauthorised client messages.
7. BACK CHAT — RECONSTRUCTION AND FINAL GUESS
Once the guesser's imitation has been reversed, their phone allows them to listen privately to the reconstructed audio.
Unlimited listening is permitted.
No further official recording attempts are permitted.
The guesser can listen whilst the betting countdown continues.
The reconstructed recording must not play publicly before betting closes.
The guesser must not announce their answer before betting closes.
Provide a clear Ready to Guess action.
When betting is closed and the guesser is ready, the host receives a prominent control to play the reconstructed recording through the television.
Everyone in the room hears the result together.
This is the central comedy moment of the game. Give it enough space to land naturally without adding excessive animation or scripted delays.
The guesser verbally announces their final answer.
The host privately sees the canonical answer and has immediate Correct and Incorrect controls.
No speech recognition, automated answer grading or external AI processing is required.
8. BACK CHAT — VERDICT AND SETTLEMENT
Correct

* Award ten round points for an ordinary celebrity.
* Award twenty round points for a secret family name.
* Reveal the actual name.
* Play an appropriate correct-answer sting.
* Settle both optional bets exactly once.
* Display signed championship gains and losses alongside bettor portraits.

The twenty-point family reward is revealed only now.
Do not add a special family announcement.
Incorrect

* Award zero round points.
* Reveal the actual name.
* Play an appropriate incorrect-answer sting.
* Play the champion's original recording so everyone hears what the guesser was trying to reconstruct.
* Settle both optional bets.

Do not introduce a lengthy comparison sequence involving every version of the recording.
Do not automatically advance before the host is ready.
Provide a prominent Next Turn action.
After twelve turns, use the existing round completion, round winner, tie handling and House Rule opportunity.
Then proceed into the existing awards ceremony and grand finale.
9. BACK CHAT — BROADCAST PRODUCTION
The game must meet the established visual standards of The Big Fam Quiz of the Year.
Take creative ownership of the presentation.
Potential motifs include:

* Reversed typography.
* Animated waveforms.
* Microphones.
* Rewind graphics.
* Playful audio-reactive motion.
* Cinematic portrait compositions.
* Existing contestant colours and personalised identities.

The television is an entertainment surface, not an administrative interface.
The phones are efficient interaction surfaces.
The iPad is an operational control surface.
Respect these distinct roles.
Casino betting scene
This must feel like a miniature event within every turn.
Use a premium casino-inspired visual identity:

* Deep emerald.
* Metallic gold.
* Animated casino chips.
* Playing-card motion.
* A prominent twenty-second countdown.
* Subtle ticking or escalating musical tension.
* A satisfying BETS CLOSED transition.

The television clearly displays:
BETS ARE OPEN
Show whether the eligible bettors are deciding, locked or skipped without exposing their actual predictions or wager amounts.
Settlement should use short, satisfying animated gains and losses with contestant portraits.
Never reveal cumulative championship totals.
Avoid excessively long animations, repeated transitions or anything that slows twelve consecutive turns.
10. BACK CHAT — GAME INTRODUCTION
Create a bespoke native animated rules explanation using the established game demonstration system.
Explain:

1. Choosing a champion.
2. Moving to the guessing seat and using headphones.
3. The champion recording a secret name.
4. Reversal of the original recording.
5. Unlimited listening to the reversed audio.
6. One official imitation attempt.
7. Reversal of the imitation.
8. The twenty-second betting opportunity.
9. Predicting Correct or Incorrect.
10. Betting up to twenty championship points.
11. Potential profit and loss.
12. Ten points for correctly identifying an ordinary name.

Use a concise illustrative example that is not part of the actual name bank.
Do not disclose the existence of family names or hidden twenty-point challenges.
The betting section must be properly explained in the demonstration, rather than relying on contestants to work it out during their first turn.
The host controls the transition into the first live turn.
No additional owner-recorded narration is required.
11. BACK CHAT — CRITICAL TECHNICAL FEASIBILITY
Before investing heavily in broadcast animations, prove the essential recording and audio reversal path.
The live event uses:

* A laptop running the television browser.
* An iPad Mini as the host desk.
* Contestant iPhones.
* A local network connection.

Browser microphone access may require HTTPS or another supported secure context.
Inspect the current deployment and determine the simplest reliable approach for our actual devices.
Do not assume microphone recording will work over ordinary LAN HTTP.
Do not claim physical iPhone compatibility based only on desktop Chromium or simulated WebKit tests.
Implement actual sample-level audio reversal using decoded audio data.
Correctly handle supported browser recording formats, including Safari/iOS.
Keep processing local and fast where practical.
No paid service, external speech recognition or cloud processing is required.
Preserve intelligible audio quality.
Implement:

* Microphone permission handling.
* Clear recording status.
* Headphone playback.
* Role-authorised audio delivery.
* Reliable television playback.
* Prevention of overlapping playback and recording.
* Reconnect recovery.
* Failed recording recovery.
* Audio processing failure recovery.
* Safe pause and interruption handling.

Private audio must not be exposed through unrestricted static URLs, public state snapshots or unauthorised API access.
Keep temporary recordings isolated to their session and clean them up appropriately.
If a technical failure makes a turn impossible, the host must be able to recover or skip it safely.
Void bets on an unplayed guess.
Do not let a failed recording or inaccessible microphone permanently block the show.
If the secure-context requirement introduces setup steps, provide exact, straightforward instructions for the real devices.
12. GAME 06A — REAL MUSIC INTEGRATION
All ten real recordings have now been collected.
They are stored in a folder on my Desktop.
Their filenames use the following naming convention:

* 06a_01
* 06a_02
* 06a_03
* 06a_04
* 06a_05
* 06a_06
* 06a_07
* 06a_08
* 06a_09
* 06a_10

File extensions may vary.
Locate the folder and inspect the source recordings.
If the folder cannot be identified unambiguously, ask for its exact location rather than choosing unrelated files.
Do not modify or delete my original source recordings.
Track mapping
Use the following locked order:
01 — Flower in a Hurricane — Justice, with the credited collaborating artists specified in the music document.
02 — Raindance — Dave featuring Tems.
03 — Man I Need — Olivia Dean.
04 — Rein Me In — Sam Fender and Olivia Dean.
05 — WHERE IS MY HUSBAND! — RAYE.
06 — Stateside (Remix) — PinkPantheress and Zara Larsson.
07 — good girl — kwn.
08 — Go Girl — Summer Walker, Latto and Doja Cat.
09 — Folded — Kehlani.
10 — iloveitiloveitiloveit — Bella Kay.
Use the locked music specification for answer aliases, clues and scoring.
Verify actual track-version credits where possible.
Do not invent featured-artist credits.
Flag any uncertainties for my review.
Audio preparation
The supplied recordings already represent my chosen recognisable excerpts.
Use the beginning of each supplied recording as the intended starting point.
Inspect actual duration, format and playback compatibility.
Convert or generate suitable application playback assets where necessary, preserving the original source files.
Ensure the audio works reliably across the established television and host setup.
Use consistent, sensible audio levels without distorting the recordings.
Playback tiers

* One second — 10 points.
* Two seconds — 7 points.
* Three seconds — 5 points.
* Five seconds — 2 points.

Each playback tier begins at the same intended start of the supplied excerpt.
Some recordings may be only five seconds long.
Some may be longer.
Do not assume every recording is twenty seconds.
Optional full-clip playback
If the supplied recording is longer than five seconds, provide an optional full-clip playback action.
Play the actual available excerpt, capped at twenty seconds.
For example:

* A five-second recording has no additional full-clip action.
* A twelve-second recording can play for twelve seconds.
* A twenty-second recording can play for twenty seconds.

Full-clip playback does not introduce a new scoring tier.
The title remains worth two points unless a clue has already reduced it to one.
Buzzers remain open during playback.
An accepted buzz stops playback immediately.
An incorrect answer allows the host to reopen the buzzers and replay the appropriate excerpt.
Clues
Preserve the two existing manually controlled clues after the five-second tier:

* Factual clue.
* Artist clue.

Using a clue permanently reduces the available title points to one for that track.
Do not restore the title value to two through subsequent playback.
Artist bonuses
Preserve the locked artist bonus system.
A correct title is required before artist bonus points can be awarded.
Award the existing two-point lead artist bonus and two points for each correctly identified credited featured artist, according to the track's actual credit structure and locked content configuration.
Preserve host adjudication.
Preserve unlimited incorrect guesses and reopening without negative penalties.
Prevent duplicate scoring.
Do not unnecessarily redesign the existing Game 06A presentation.
We already have its implementation. This task completes its media and playback functionality.
Game 06B
Do not prepare any new Game 06B music recordings, lyric cues or content.
Game 06B remains available but disabled by default.
13. COMPATIBILITY WITH THE CHAOS EXPANSION
Back Chat and the revised music integration must coexist with the completed Phase 3 systems.
Preserve:

* Two ordinary House Rules plus the Headmaster.
* Contestant accusations.
* Headmaster verdicts.
* Headmaster's Bounty.
* Certified Grass statistics.
* Wheel of Chaos.
* All seven collectible powers.
* Private power inventories.
* Timed power effects.
* Existing shots tracking.
* Host Chaos drawer.
* Championship adjustments.
* Existing awards.

Use safe interruption boundaries around recording, audio playback, betting and other time-sensitive interactions.
Do not allow an interruption to corrupt a recording, expose a secret name, lose a locked wager or prematurely settle a bet.
Preserve the existing music-round interruption behaviour.
Keep corner banners compact and ensure they do not obstruct important timers or game information.
Reuse existing systems rather than creating competing implementations.
14. HYBRID REHEARSAL
Preserve the established rehearsal experience.
I should still be able to rehearse with:

* Laptop as television.
* iPad as host.
* One real contestant device.
* Two simulated contestants.

Simulated Back Chat participants must automatically complete their mandatory interactions.
Support:

* Champion selection.
* Champion recordings using rehearsal-only audio fixtures.
* Guessing attempts using rehearsal-only audio fixtures.
* Betting or skipping.
* Readiness.

Do not require a microphone from a simulated contestant.
Use representative simulated audio and realistic interaction timing.
When a real player or host is involved in a recording interaction, preserve the genuine microphone and playback experience.
Ensure rehearsal and live state remain isolated.
The rehearsal navigation must include Game 09 and exclude Game 06B when disabled.
Jumping between rounds or resetting rehearsal must safely clear temporary Back Chat audio, betting windows and any obsolete paused state.
Do not add unnecessary simulation dashboards.
15. STATISTICS, AWARDS AND FINALE
Preserve the eight final locked awards.
Do not introduce any additional award categories.
Track genuine Back Chat statistics, including:

* Correct ordinary guesses.
* Correct family-name guesses.
* Total correct guesses.
* Bets placed.
* Successful predictions.
* Unsuccessful predictions.
* Gross championship betting gains.
* Gross championship betting losses.

Preserve the distinction between Blind Bet round scoring and Back Chat championship wagering.
Do not double-count gambling statistics or scoring adjustments.
Integrate suitable genuine statistics into the existing Night in Numbers retrospective where appropriate.
Preserve the established awards ceremony and grand finale sequence.
Do not redesign the opening ceremony or finale.
The existing final winner reveal must remain suspenseful and host-controlled.
The second overall leaderboard remains after Game 06A when Game 06B is disabled.
Do not reveal cumulative championship standings during Back Chat.
If the finale trailer remains missing, explicitly report it as an outstanding media dependency.
Do not invent a replacement video or claim that the intended asset exists.
16. IMPLEMENTATION ORDER
Work in the following logical order, adapting technical details where necessary:

1. Establish the clean Phase 3 checkpoint.
2. Inspect the 06A source media and prove the Back Chat audio path.
3. Implement Back Chat shared types, content, engine and private audio handling.
4. Implement the concurrent betting state machine and scoring.
5. Implement the revised enabled-game lineup and show progression.
6. Integrate real Game 06A media and variable-length playback.
7. Build Back Chat television, host and phone presentation.
8. Build the bespoke rules demonstration and sound design.
9. Integrate rehearsal simulation, recovery and Phase 3 compatibility.
10. Complete focused testing, full regression and production build.
11. Update documentation and provide the implementation report.

Do not spend the entire implementation phase polishing a screen before the core functionality is proven.
Prioritise genuine reliability, then exceptional presentation.
17. TESTING AND ACCEPTANCE
The entire show is in four days.
Do not compromise existing functionality to deliver the new game.
Add focused automated coverage for the following.
Show orchestration

* Default nine-round lineup.
* Game 06B hidden from live show and rehearsal navigation.
* Optional Game 06B restoration.
* Correct leaderboard placement in both configurations.
* Correct Wheel of Chaos opportunities.
* Progression from Game 08 into Game 09.
* Progression from Game 09 into awards and finale.

Back Chat engine

* Twelve unique names.
* Four turns per contestant.
* One easy, medium, hard and family name per contestant.
* Family names allocated to distinct cycles.
* Ten-point ordinary answers.
* Twenty-point family answers.
* No advance disclosure of family names or their scoring.
* Correct maximum individual round score of fifty points.
* Valid champion selection, including Arron.
* No champion scoring.
* Single official imitation enforcement.
* Valid technical retry behaviour.

Audio and privacy

* Actual original audio reversal.
* Actual imitation reversal.
* Supported recording and playback formats.
* Role-authorised audio access.
* Secret name isolation.
* Private reconstructed playback.
* Public playback only at the appropriate stage.
* Reconnect handling.
* Failed capture and processing recovery.
* Session cleanup.

Use real audio fixtures and test the actual processing logic rather than testing only mocked successful responses.
Betting

* Twenty-second authoritative deadline.
* Concurrent audio processing.
* Early closure.
* Explicit skipping.
* Timeout without submission.
* Integer wager validation.
* Maximum twenty-point stake.
* Successful and unsuccessful settlement.
* No duplicate settlement.
* Championship and round score separation.
* No hidden-balance exposure.
* Correct handling of negative championship totals.
* Unplayed turn voiding.
* Pause and reconnect behaviour.

Music

* Correct mapping of all ten supplied files.
* Playback asset existence and compatibility.
* One-, two-, three- and five-second tiers.
* Variable-length full playback.
* Full-playback control hidden for five-second-only clips.
* Correct playback stopping on accepted buzz.
* Incorrect-answer reopening.
* Permanent clue point reduction.
* Artist bonus calculation.
* No duplicate scoring.
* Recovery after interruption or reconnect.

Regression
Run:

* TypeScript checks.
* Complete unit suite.
* Production build.
* Focused browser walkthroughs.
* Full Chromium and WebKit regression.

The completed Phase 3 baseline was fully green.
Do not treat earlier passing results as evidence for the final modified build.
Resolve genuine regressions, not merely the test assertions that expose them.
Ensure the final regression runs against the actual delivered implementation.
18. VISUAL DELIVERY
Capture representative screenshots of:

* Back Chat title and introduction.
* Animated rules demonstration.
* Champion selection.
* Guessing-seat instruction.
* Champion recording interface.
* Guesser listening and recording interface.
* Casino betting television scene.
* Private phone betting screen.
* Betting closure.
* Reconstructed audio reveal.
* Ordinary correct verdict.
* Ordinary incorrect verdict.
* Secret family correct verdict awarding twenty points.
* Betting settlement.
* Host operational controls.
* Game 06A with real media.
* Game 06A optional full playback.
* Revised rehearsal navigation.

Store these alongside the existing test screenshots.
Review the actual screenshots for clipping, excessive whitespace, obscured timers, overcrowded host controls and phone usability.
Do not report screenshots as satisfactory without reviewing them.
The visual standard should remain consistent with the rest of our show.
19. EXPLICIT EXCLUSIONS
Do not add additional games.
Do not add new collectible powers.
Do not introduce new awards.
Do not prepare Game 06B media.
Do not implement smart lighting integration in this phase.
Do not prepare or expose my private Arsenal Specialist Subject question bank.
Do not redesign existing completed games without a genuine compatibility requirement.
Do not replace the opening ceremony.
Do not replace the grand finale.
Do not push to the remote repository.
Do not expand the scope beyond the requirements of a reliable and exceptional live event.
20. FINAL DELIVERY REPORT
Update the existing repository documentation and handover material.
Create an appropriate Phase 3.1 implementation document.
Report:

* Completed implementation.
* Any deviations from the specification.
* Technical decisions.
* Actual music files located and integrated.
* Duration of each 06A source recording.
* Any unverified track credits.
* Audio recording and reversal architecture.
* Exact microphone/HTTPS setup for the real devices.
* Back Chat privacy and recovery mechanisms.
* Unit test results.
* Browser regression results.
* Production build result.
* Screenshot locations.
* Remaining physical test requirements.
* Remaining media dependencies.
* Local checkpoint and working-tree status.

Clearly distinguish automated verification from real-device verification.
Restart the show server with the completed implementation when safe to do so, preserving the established PIN and existing configuration where appropriate.
Create a final local recoverable checkpoint once the implementation is verified.
Do not push.
FINAL CREATIVE DIRECTION
We have built something far beyond a conventional family quiz.
The application is now a complete interactive television-style game show, with personalised introductions, multiple game formats, social powers, live accusations, championship betting, cinematic transitions and a dedicated awards ceremony.
Back Chat is the final competitive game.
It needs to finish the evening's gameplay with laughter, suspense and personality.
The secret family names are particularly important. Do not overproduce those moments or spoil their surprise.
Take creative ownership of Back Chat's presentation and make the casino sequences feel exceptional.
But remember that this show takes place in a real room with real people.
The host needs fast controls.
The contestants need intuitive interactions.
The television needs to entertain.
The underlying application needs to remain dependable.
Make this the final major gameplay implementation.
After this phase, we move into final content completion, physical rehearsal and production readiness.


---

> **Superseded in part by the Director's Cut (`docs/16-directors-cut.md`, 9 Dec 2026):** opening order, acquisition tutorials removed, one-way Partners, Snitches on the Host, Headmaster untouched by powers, forfeits/Buy Your Freedom, nine awards, ten statistics. Where they conflict, docs/16 wins.

# Implementation status (maintained by development)

Status keys: `[x]` verified by automated tests (Chromium + WebKit on this laptop) — **not on the physical devices**; `[~]` partly; `[?]` needs the producer / real devices.

> **10 Dec 2026 — Back Chat is switched off for this production** (`docs/21-final-amendment.md`): `disabledGames` now lists `back-chat` too. Everything below is kept for re-enabling it. While it is off the join QR is plain http and **no certificate is needed** on any device; the HTTPS server and `/ca` still run.

## Microphone setup on the real devices (do this once, before the rehearsal)

iPhones and iPads only allow the microphone on secure (https) pages. The show server now also serves the app over HTTPS on port **3443** with its own certificate authority ("BFQOTY 26 Show Laptop", created in `data/tls/` on first start).

1. On the laptop: `npm run show` (or `npm start`). The terminal prints `Phones & iPad: https://<laptop-ip>:3443/`.
2. On **each** iPhone and the iPad (same Wi-Fi), once:
   1. In Safari open `http://<laptop-ip>:3000/ca` → **Allow** the download ("profile downloaded").
   2. Settings → **Profile Downloaded** (top of Settings; or General → VPN & Device Management) → **Install** "BFQOTY 26 Show Laptop" → enter the device passcode → Install.
   3. Settings → General → About → **Certificate Trust Settings** → switch on **BFQOTY 26 Show Laptop** → Continue.
3. Phones join with the TV's QR code (it now points at `https://<laptop-ip>:3443/play?s=…`). The iPad host opens `https://<laptop-ip>:3443/host`. The TV stays on `http://localhost:3000/tv`.
4. The first time someone taps 🎙️ Record, Safari asks for the microphone → **Allow**.
5. If the laptop's IP changes, the server re-issues its certificate automatically on restart; the trusted authority stays valid (no need to redo step 2).

Without step 2, Safari shows "This connection is not private" (Show Details → visit this website). The page may then work, but WebKit does not always apply that exception to the live connection — install the profile instead. If a phone still can't record, the host can make **Arron** the champion (Recovery → Champion), or skip the turn.

## Delivered

- [x] **Lineup** — `content/show/whole-show.json → disabledGames: ["finish-that-lyric"]` (06B off; delete the entry to restore it — it returns after 06A and the second leaderboard follows it). Disabled games are stepped over, hidden from act cards, desk progress and rehearsal navigation (`src/engine/lineup.ts`). Default live show: 01–05, 06A, 07, 08, 09; second leaderboard after 06A; a Wheel of Chaos before each of the nine rounds (27 spins; 30 with 06B); none after Game 09. `QB_DISABLED_GAMES` overrides the file (tests).
- [x] **Game 09 — Back Chat** (`src/engine/games/backChat/`, `content/games/09-back-chat.json`, client `src/client/games/backChat/`). Full checklist: `docs/games/09-back-chat.md`.
- [x] **Secret family names** live only in `data/private/back-chat-family.json` (git-ignored; created on this laptop). The live show refuses nothing without it but uses stand-ins and warns the host; rehearsal always uses stand-ins. Names redacted from every committed document.
- [x] **Championship betting** — `ctx.adjust` (championship-only adjustments, exactly once per key, undone with the verdict via `UndoEntry.adjustmentsLength`).
- [x] **Audio architecture** — phone/iPad: MediaRecorder (AAC/MP4 on Safari, Opus/WebM on Chromium) → Web Audio decode → mono 22.05 kHz 16-bit WAV → `POST /api/backchat/upload` (token header). Server (`server/backchat.ts`): validates (length 0.3–20 s, not silent), stores original + genuine sample-reversed copy under `data/backchat/<mode>/` with random ids; deletes them when Game 09 isn't running (finished, jump, reset, new session). Downloads `GET /api/backchat/audio` only if `canHear` allows that device at that stage (guesser: reversed original + own attempt; champion: own original; TV: reconstruction once played, original after the verdict; host: all). Forged `recorded`/`submitImitation` messages over the socket are refused (they only come from the upload). TV playback is server-commanded (`tvPlay`), never replayed on reconnect.
- [x] **Interruptions** — Back Chat is a no-freeze game (like 6A/6B): takeovers wait while bets are open or a recording plays to the room; recordings on phones are never interrupted.
- [x] **Night in Numbers** — names cracked backwards, bets placed (and how many came in), points won and lost at the tables; Back Chat bets are excluded from the "because the host said so" count and from Blind Bet's "gambled".
- [x] **06A real media** — `npm run media:import-06a -- "/Users/ag14/Desktop/bfqoty media/6a media"` (re-runnable; sources only read). Levelled to −18 dB RMS with a −1 dBFS peak ceiling, AAC 256 kbps → `media/ntt-01…10.m4a` (git-ignored). Optional **full clip** (host button "Full") when a recording is longer than 5 s, capped at 20 s; no new tier (title worth the 5-second value, 1 after a clue).
- [x] **Rehearsal** — sims pick champions, record (fixtures `media/placeholder/bc-sim-*.wav`, rehearsal-only), submit attempts, bet or skip, get ready.

### 06A source recordings (`~/Desktop/bfqoty media/6a media`, AAC in .mov, 44.1 kHz stereo)

| Track | File | Length | Full clip |
|---|---|---|---|
| 01 Flower in a Hurricane | 06a_01.mov | 14.16 s | 14.2 s |
| 02 Raindance | 06a_02.mov | **4.57 s** | — (the 5 s tier plays all 4.57 s) |
| 03 Man I Need | 06a_03.mov | 6.52 s | 6.5 s |
| 04 Rein Me In | 06a_04.mov | 12.49 s | 12.5 s |
| 05 WHERE IS MY HUSBAND! | 06a_05.mov | 7.04 s | 7.0 s |
| 06 Stateside (Remix) | 06a_06.mov | 6.43 s | 6.4 s |
| 07 good girl | 06a_07.mov | 5.74 s | 5.7 s |
| 08 Go Girl | 06a_08.mov | 5.43 s | 5.4 s |
| 09 Folded | 06a_09.mov | 5.18 s | 5.2 s |
| 10 iloveitiloveitiloveit | 06a_10.mov | 5.29 s | 5.3 s |

Credits: unchanged from the locked music spec (Flower in a Hurricane: Justice + Tame Impala, SZA, King Gizzard & the Lizard Wizard; Raindance: Dave + Tems; Rein Me In: Sam Fender + Olivia Dean; Stateside (Remix): PinkPantheress + Zara Larsson; Go Girl: Summer Walker + Latto, Doja Cat; others solo). **[?] Not independently verified against the actual recorded versions** (no internet look-up done; nothing invented). Please confirm by ear/label, especially Flower in a Hurricane's three features and the two duets' second-artist slots.

## Decisions / deviations

1. Family names kept out of the public repository (redacted in committed docs; loaded from `data/private/`).
2. Microphones via a self-generated local certificate authority on HTTPS port 3443 (no internet, no paid service). The TV stays on plain http://localhost.
3. Processing: the recording device decodes its own format to WAV (so Safari's AAC never needs a server-side decoder); the server does the reversal. "Processing" is effectively instant; the casino scene is the show's pause.
4. 06A clips shorter than 5 s: the 5-second tier plays the whole clip (Raindance, 4.57 s). Full-clip button shown only when strictly longer than 5 s (five tracks are only 0.2–0.7 s longer; the button is still offered as specified).
5. Game 09 is a no-freeze game (rule breaks wait for the end of a bet window or playback), consistent with 6A/6B.
6. Rehearsal stand-in family names ("Rehearsal Name One/Two/Three") so a rehearsal never spoils the real ones.

## Tests

- Unit: `tests/unit/backChat.test.ts` (16: schedule constraints over 200 seeds, scoring incl. 20-point family and 50 max, champion incl. host, single attempt, betting validation/privacy/early close/timeout/settlement/undo/negative totals, reveal gating, `canHear`, recovery and void bets, forged clip ids, live/no-pause, **real speech** WAV parse + sample reversal, refusal of silent/short/long/non-WAV, retro stats), `tests/unit/lineup31.test.ts` (5: default + restored 06B lineup, leaderboards, 9/10 wheels, 08 → 09 → awards, act cards/navigation), `tests/unit/nameThatTune.test.ts` (+3: full clip rules, real mapping, full clip in play with clue/buzz/value), `tests/unit/sims.test.ts` (+1: 12 simulated turns).
- Browser: `tests/e2e/phase31.spec.ts` (own server: default lineup, HTTPS on, test family file) — HTTPS secure context + certificate + rehearsal navigation without 06B; Back Chat end to end on Chromium **and WebKit** with a real AAC recording through each phone's decode path (contestant champion + bets + correct; host champion + incorrect + original; family turn → +20); 06A real media + full clip; Chromium fake-microphone MediaRecorder → server → sample-exact reversal check. Screenshots `test-screens/p31-<browser>-*.png`.

## Still needs the real kit

- Certificate install + microphone permission on each iPhone and the iPad; recording quality in the room; headphone playback on the guesser's phone; the TV reveal level vs music.
- Listening to all ten 06A excerpts on the TV speakers (levels were matched numerically).
- Missing media: finale trailer still not supplied (fallback plays).
