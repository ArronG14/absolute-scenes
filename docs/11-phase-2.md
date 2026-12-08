# PHASE 2 — BROADCAST PRODUCTION & SHOW EXPERIENCE

LOCKED IMPLEMENTATION SPECIFICATION \| 7 December 2026 \| Show: Saturday 12 December 2026  
Audience: Claude Code. Owner and live host: Arron Gill. Contestants: Alise, Keisha, Keira.

# 0\. Scope, precedence and implementation mandate

Build an absurdly polished, native, animated television game show around the existing games. Preserve the existing Node/TypeScript/WebSocket architecture and game-specific mechanics. Read the repository, Phase 1/Whole-Show specification and individual game specs before changes. Phase 2 supersedes Phase 1 only where explicitly amended below (notably discretionary championship scoring, contestant identities, immunity and broadcast sequence). Do not redesign completed game engines or implement Game 09 mechanics/content from assumptions; its separate specification is pending. Wire a configurable slot for it. Phase 1 implementation status must be checked in repo, not assumed.  
Reference: Whole-Show https\://docs.google.com/document/d/1ImVMbxSFIrsrahW1FkBWeL9NsHXIznvrSkXig7aqCio/edit ; master https\://docs.google.com/document/d/1NCLKJ7pSusNUnPZhyp04Cbq82e2j4gx78cZ8SANGaBk/edit ; music specs https\://docs.google.com/document/d/14hUeyw91Rwh-KRo-4QQCZW5\_oCnpEgagwvX99C-oUGA/edit .  
Prioritise reliability and finish over gratuitous architecture. Arron hosts, explains, adjudicates and directs; the application performs. Host iPad Mini landscape primary, iPhone backup; contestants use phones; laptop HDMI TV. All broadcast audio from TV only. Existing game-specific behaviour remains authoritative unless amended.

# 1\. Identity and visual direction

Show name PARKED; use configurable working title “The 2026 Game Show” and avoid hardcoding it into assets. Keep individual game branding, bold condensed type, chunky outlines, hard shadows, saturated colours, expressive shapes and occasional glossy 3D objects. Premium British entertainment show meets Jackbox/Taskmaster/House of Games; not a website on a TV. Gameplay screens readable, show moments theatrical and extravagant. Host panel practical; phone UI clean. Consistent contestant colours/portraits everywhere. No permanent logo, standings or rules clutter on TV. Avoid rapid strobing; use performant effects, not excessive flash. Creative freedom for Claude over typography, exact palette, composition, animation, decorative assets and audio. Finale is flagship, not a recycled round winner.

## 1.1 Registration and stable identities

Lobby displays animated holding screen, QR join code, registration status and music. Preset roster: stable IDs alise, keisha, keira (map to existing IDs if needed). Each selects actual name from available roster, then enters preferred display name/nickname, selects colour, takes/uploads portrait and enters opening quote. Self-preview and submit; NO host approval or profanity filtering. Profiles secret from others and host until reveal (registration readiness visible). Technical text/image limits only; safely render as text, validate upload format/size, resize/orient appropriately. Consensual adult images only. No facial recognition, external storage or live camera streaming required. Use standard file input camera/library; test on actual iPhones over local HTTP. Persist locally. One claimant per identity, host release/recovery if needed; reconnect restores identity/profile/scores. Resolve all dynamic references to preferred name on TV, phones and host panel; actual name privately accessible and prerecorded name audio exception. Stable identity drives specialist subjects, Game 09 content, scoring, immunity, rule ownership and statistics; never key by display name. Use portrait across intros, offences, points, celebrations, leaderboards, awards and podium. Arron has host identity for applicable offences/specialist play, excluded from championship. Host portrait optional/configurable.  
When all three profiles submitted, replace lobby automatically with ALL CONTESTANTS REGISTERED / ready screen, hide QR; wait for host action.

# 2\. Opening ceremony

Host starts main opening trailer; AI announcer voice, music and dramatic visuals. Host entrance announcement “Please welcome your host… ARRON GILLLLLLL\!” with huge name graphic, music/applause; Arron enters wearing vest and Christmas tie. Trailer completion transitions automatically to appropriate host entrance/welcome cue; support separate entrance audio and avoid duplicate playback if embedded. Host welcomes everyone. Individual contestant intros in roster order (host manually advances): dynamic portrait, chosen name, colour, opening quote, dramatic animation, prerecorded actual-name announcement and musical sting. No dynamic TTS, quote can be read aloud by host; no approval. Allow reactions/banter; hold until next. Explain permanent Headmaster, then Act I title, Game 01 title and animated demonstration, House Rules introduction and first host rule (Left Hand Only: sipping with left hand only, right hand not touching glass), then begin gameplay. No auto-start.  
OWNER MEDIA REMINDER: opening trailer (including its narration), host entrance voice, three contestant intro voice recordings. See final checklist.

# 3\. Broadcast presentation and host workflow

Three acts are on-screen production events, each with animated title, music and distinct transition. Act I games 01–03; Act II 04–06B; Act III 07–09. Claude may choose act subtitles. Every game: title sequence, animated how-to demonstration, ready-to-play hold. Use native animation of mock phones, taps, buzzers, sample answers, scoring, wagers, etc.; minimal copy, actual mechanics from game specs, dummy content only. Arron explains verbally with private talking points and manual step controls; replay/skip demonstrations, allow questions, no live game input/scoring in demo. No additional AI recordings. Correct/incorrect feedback uses satisfying green/red animations and distinct short sounds.  
Host dashboard: Now Showing (state/preview), Your Cue (short practical stage guidance), Up Next, primary contextual action, round/act progress, connectivity, private scores and game controls. Prioritise rapid touch interactions on landscape iPad Mini, usable iPhone backup; no scrolling hunt for Chaos Panel actions. Primary button explicit (play trailer, next intro, explain, start, reveal, next award, etc.). Major show moments hold until host continues, automatic internal animation. Preserve existing game-specific controls and safe timing. Private elapsed show time, round duration, intermission time and rounds completed; no hard overall deadline.

# 4\. Signature show moments

All nine are locked. No announcer voices. Native broadcast animations and local music/SFX; Claude sources assets. Keep interrupts distinct, safely queue during active timers/audio/input where necessary; preserve game state, don't double-score or lose answers. Short automatic overlays return to exact prior state; long scenes pause/resume safely. Use preferred name and portrait. No generic browser pop-ups on TV.

## 4.1 Rule Break

Exactly three taps: Rule Break → offender (including Arron) → active rule. Immediately log once, no confirmation; trigger at safe moment. Large glossy rotating red 3D emergency sirens like 🚨, two-second siren audio, hazard stripes, RULE BREAK\!, mugshot-style portrait/name and broken rule. Approximately four-second takeover then auto return. Offender phone BUSTED plus rule; others see offender and rule. NEVER display cumulative offence count until awards (host privately sees it). No automatic points deduction or mandatory shot. Optional forfeits, non-alcoholic alternatives. Fast Undo removes erroneous offence and updates stats, no duplicated triggers.

## 4.2 Headmaster

Permanent rule separate from three active House Rules: Arron places hand on head, contestants copy, last loses. No phone warning before offender selected. Two taps Headmaster → offender. Distinct two-second old school bell, green chalkboard, DETENTION\!, portrait/name, red GUILTY stamp; auto return \~4 seconds. Track separately, no point impact; hidden totals until awards. Undo corrects detention stats. Remains active during intermission.

## 4.3 House Rule announcement

Preserve Phase 1: every round winner may propose a rule privately from phone, host approves/edits/rejects; decline/defer allowed. Max three active; at capacity winner selects rule to replace. Host may repeal anytime. Applies to all including host. Permanent Headmaster separate. Joint winners celebrated; random theatrical choice of one rule-maker. All-zero round grants no rule; negative winning scores valid. Arron eligible in Specialist round, no championship score. Start with host's Left Hand Only rule.  
Royal proclamation aesthetic, purple/gold, glossy 3D crown, royal fanfare and gavel. Show NEW HOUSE RULE, actual text, author and effective immediately; hold until host dismisses. Replacement two-stage REPEALED (strike old) then ENACTED; repeal-only supported. Winner celebration holds during private drafting. Phones have always-accessible Rules (count) reminder listing current text/author and Headmaster, including intermission. Host can display active rules on TV on demand. No profanity filters on custom text.

## 4.4 Diplomatic Immunity

Six secretly designated question opportunities across evening (content configuration; exact placements delegated, not exposed). Award on eligible correct answers in addition to normal points; do not invent a new scoring mechanism. If simultaneous correct answers qualify, define consistent eligibility with existing game mechanics; six opportunities not necessarily six tokens. Private balance, unlimited accumulation, non-transferable, expires at end. Navy/metallic gold glossy 3D shield, particles, rare-item unlock sting, recipient portrait/name, \~4-second automatic return. Phone shield inventory beside rules; only own balance visible. Redeem one against outstanding optional Rule Break or Headmaster forfeit via recipient phone, consume once, validate outstanding offence and balance server-side. IMMUNITY INVOKED / FORFEIT WAIVED with triumphant shield effect. Offence remains recorded, no score effect. No mandatory alcohol. Host can clear resolved/declined forfeits; no redemption of nonexistent/already resolved forfeits. Track earned/redeemed separately. Do not block gameplay on a forfeit.

## 4.5 VAR

Host-only theatrical review, contestants request verbally, no challenge tokens. Pause safely; electronic broadcast sting, blue monitor graphic CHECK IN PROGRESS, looping suspense music. Host selects DECISION STANDS (red) or DECISION OVERTURNED (green) with verdict sound, or cancel. Manual resume. VAR itself makes NO score changes; existing grading controls correct actual ruling where necessary. Track review/outcome counts.

## 4.6 Shot Time

One tap, safely pause, glossy 3D clinking shot glasses, colourful confetti, SHOT TIME\!, upbeat party sting. No offender, scoring, drinking stats or mandatory participation; non-alcoholic/decline valid. Hold until manual resume.

## 4.7 Breaking News

Host types custom headline, optionally selects portrait (contestant or Arron), Go Live. Serious news theme, rotating globe, LIVE red banner, ticker and headline, optional subtle music. Safely pause; Arron is newsreader. Manual end broadcast, no scoring, reusable. Safe text rendering and responsive wrapping.

## 4.8 Round winner

After final question, automatically show ROUND COMPLETE / THE RESULTS ARE IN holding screen, subtle looping suspense. Private host round scores and computed winner; cue “Well that's the end of the round… let's take a look at the scores”. No reveal until host presses Reveal Round Winner. Automatic dramatic buildup, portrait, name, chosen colour, round points only, confetti and signature victory music. Hold until continue, then House Rule privilege. Every round including 06A and 06B. Joint winners celebrated equally; theatrical random selection of one rule-maker. All zero no privilege. No bonus points for winning; no overall standings. Negative scores allowed. Do not show overall points in winner graphic. Replay visual without duplicating reward/privilege.

## 4.9 Intermission

One tap available anytime, safe pause, native animated “WE'LL BE RIGHT BACK / THE COMPETITION ISN'T OVER”, relaxed looping music, phones show intermission and rules remain accessible. Optional custom reason (e.g. “Arron has to take a piss”), blank gives standard screen. Edit live without restarting music; clear on resume. No countdown, manual resume. House Rules and Headmaster remain active; no mini-games. Intermission optional at act boundaries.

# 5\. Audio, visual assets and creative delegation

Arron does NOT source routine audio or graphics. Claude has complete creative freedom and responsibility to find, create, trim, normalise, loop and integrate licensed/free assets (e.g. Mixkit, Pixabay, Kenney; verify licences per asset). Download locally, record source/licence, avoid live external URLs or internet dependency. Native CSS/SVG/canvas/WebGL or other sensible existing stack for 3D graphics, particles, transitions. Existing game music content separate and unchanged. Use reusable music beds/stings where suitable. TV-only audio, no duplicate phone/host playback; master/music/SFX volume, mute, stop all; duck/fade/pause and resume correct track, prevent overlapping/retriggered audio; browser user-gesture unlock, missing asset fallback and preload. No voice for Chaos, gameplay explanations, awards or finale native screens. Five opening-related voice recordings (opening voice embedded in trailer, host and three names); separate finale video. No live TTS integration.  
Asset cues: lobby music; entrance/intros; act/game titles; correct/incorrect; siren \~2s; school bell \~2s; crown fanfare/gavel; immunity unlock/redeem; VAR activation/review/verdicts; Shot Time party sting; news sting/optional loop; round end/suspense/victory/tie raffle; intermission; leaderboard build/locks; awards orchestral/drumroll/applause; finale retrospective, sharp theatre lights CLACK, silence, bass impact, podium suspense, championship crescendo/fireworks/applause, credits. Claude owns all these except supplied voice/video files.

# 6\. Leaderboards

Exactly two scheduled public overall reveals: after Game 03 and Game 06B, after winner/rule workflow. Host prompted, can skip or manually trigger extra if desired. Private live championship standings always available; never persistent on contestant screens. One Reveal Leaderboard press runs entire OTT animated sequence automatically (\~12–15s creative target). Portraits/colours, racing bars, score counters rising/falling, smooth reordering/overtakes, dramatic camera-style zooms, suspense music, particles and final lock impacts, golden crown for leader. Replay actual chronological score history: first from start through 03; second from previous checkpoint through 06B (include discretionary adjustments). No invented score values; correctly handle negatives and ties. Final snapshot holds until host continues. No automatic reveal after final three games. Skip animation available; replay doesn't change scoring.

# 7\. Awards ceremony

After all games, before finale. Eight selected awards, elegant Oscars black/gold, spotlights, golden particles, individual glossy 3D trophies/objects, orchestral music, drumroll, applause. Host introduces award and presses Reveal, winner(s) portrait/name and supporting actual stat, holds for banter/acceptance speech. Insulting descriptions encouraged. Joint awards allowed; skip no qualifying activity; no championship points. Host eligible for applicable offences; no fictional stats. Do not disclose overall final standings.  
Public Enemy No. 1 — most House Rule offences; “For an extraordinary inability to follow basic instructions.”  
The Worst Student — most Headmaster offences; “For consistently demonstrating the attention span of a fucking goldfish.”  
Above the Law — most immunities redeemed; “For successfully avoiding the consequences of their own actions.”  
The Sniper — highest eligible answer accuracy; “Proof that occasionally, thinking before speaking actually works.” Use correct/attempted eligible graded answers; exclude non-comparable tasks and unattempted questions, zero attempts not eligible. Define consistent eligibility in code.  
The Mastermind — highest Specialist Subjects score; “For knowing an unreasonable amount about something nobody else gives a shit about.” Include Arron if he participates in specialist round.  
The High Roller — largest individual wager in Blind Bet; “For having considerably more confidence than financial sense.”  
Financial Ruin — most points lost through wagers (gross losses, not net); “For outstanding contributions to their own downfall.”  
The Wooden Spoon — most outright last-place round finishes; “For consistently making everyone else look intelligent.” Tied last is not outright last.  
Descriptions and individual trophy artistry delegated; preserve selected names and metrics.

# 8\. Grand finale — flagship visual experience

After awards, host Start Grand Finale once. Act I: native Night in Numbers retrospective, each aggregate stat full-screen animated typography synced to slow escalating cinematic music, actual counts not placeholders. Portraits/game graphics optional without revealing winner. Show interesting secretly collected totals: rounds, correct answers, steals, gross points earned, points lost, detentions, rules broken, immunity, points gambled etc. Skip irrelevant zero stats. End “AND IT ALL COMES DOWN TO THIS.”  
Act II: sharp mechanical CLACK of theatre lights switching off, instantaneous complete black, two seconds absolute silence, deep bass impact, then supplied AI-generated cinematic finale trailer full screen. Pre-rendered trailer must be results-independent; native statistics immediately precede it. Auto transition on video ended back to application; fallback if missing or playback fails; no extra host click.  
Act III: concealed podium emerges from darkness, three positions, faces/names/scores hidden, cinematic spotlights, suspense music. Host Reveal Third Place; hold with two contenders remaining. Host Reveal Champion; second place confirmed alongside champion (do not reveal runner-up first). Exact ties handled manually by host if they occur; no dedicated sudden death game, no arbitrary winner or crash. Support tied standings gracefully and host selection/resolution without inventing points.  
Act IV: OVERALL GRAND MOTHERFUCKING WINNER. Most ambitious screen in entire application. Full-screen winner portrait emerging in gold frame, name, score/margin, huge metallic typography, rotating 3D trophy, crown, cinematic fireworks, confetti cannons, persistent particles, depth/camera zooms, volumetric-style lights, victory crescendo synced to reveal, excessive simulated applause. Make it beautiful, premium, ridiculous and performant. Celebration holds until host dismisses; then complete final podium/scores. End show → humorous animated closing credits (Hosted, directed and unnecessarily overproduced by Arron Gill; starring preferred contestant names; no intellectual reputations preserved; SEE YOU IN 2027). No extra announcer recording. OWNER MEDIA REMINDER: AI-generated finale trailer.

# 9\. Running order, scoring amendments and production controls

Opening → host entrance/welcome → contestant intros → Headmaster → Act I title → Game 01 title/demo → House Rules/first rule → Game 01 start. Act I: 01 Big Fat Quiz, 02 Bullshit or Britain, 03 Out of Order, leaderboard, optional intermission. Act II title: 04 A Shot in the Dark, 05 The Connection, 06A Name That Tune, 06B Finish the Lyric, leaderboard, optional intermission. Act III title: 07 Specialist Subjects, 08 Blind Bet, 09 personalised finale (separate spec pending). Then awards, retrospective, blackout, finale trailer, podium, champion, credits. Every game has title/demo/ready, gameplay, round complete, winner, rule opportunity. Host cues throughout; no strict time limits.

## 9.1 Discretionary points — explicit Phase 1 override

Host can award/deduct arbitrary whole-number points for any reason from Chaos Panel. Select contestant, quick presets ±1/5/10/20 plus custom integer, optional reason (fallback “Because the host said so”), Apply. TV takeover and targeted phone pop-up show portrait, preferred name, signed amount and reason, no overall total. Red negative / descending counter and negative sound; green/gold positive / particles and positive sting. Safe interruption. Affect OVERALL CHAMPIONSHIP ONLY; never round scores, round winners, rule privileges or game-performance awards. Overall \= existing raw cumulative game points \+ signed host adjustments; allow negative. Keep server-side record amount, target, reason/time for totals/history. Reverse adjustment by applying opposite amount; NO dedicated event reversal dashboard. Only quick undo Rule Break and Headmaster; existing game grading correction controls otherwise. VAR cosmetic. No arbitrary scoring changes outside this explicit tool.

## 9.2 Preserve Phase 1 scoring

01 \+10 correct; 02 \+5 correct; 03 existing ordering tiers; 04 closest/precision tiers unchanged; 05 \+10/7/5/3/2; 06A existing \+10/7/5/2, clue \+1, artist \+2; 06B \+5; 07 \+5 correct plus cumulative milestone bonuses 10/15/20/25/30, \+10 perfect (at least one correct, no incorrect/pass), max 260; 08 gain/lose wager. Refer to Whole-Show for exact details; no new weighting, catch-up or round bonus. Game 09 separately specified. Arron excluded championship even if specialist winner. 

## 9.3 Production safeguards

Chaos Panel always accessible: Rule Break, Headmaster, Shot Time, VAR, Breaking News, Soundboard, Show Rules, Intermission, Pause Game, TV Message, Audio Controls, Technical Difficulties, Points Adjustment. Technical Difficulties humorous holding screen; generic TV message preserved; host can skip/replay animation, stop audio, recover TV/reconnect phones without losing state. Replay never duplicates score, award, immunity or rule privilege. Pause preserves exact timer and audio/input semantics; use existing safe boundaries. No sprawling undo/history UI. Server authoritative state, host-only commands and private fields; reconnect state hydration must not leak future answers, wagers, standings, offence totals or other private balances. One-off broadcasts idempotent, prevent repeated clicks. No surprise automatic progression beyond specified sequences.

# 10\. Statistics and data integrity

Collect genuine server-side events/counters from existing game engines and show actions: completed rounds; eligible correct/incorrect attempts and passes as applicable; successful steals; buzzes (define accepted vs all presses consistently); gross points earned/lost, net score; wager amounts and losses; round wins and outright last finishes; specialist scores; rules introduced/repealed; offences by player/rule; detentions; immunity earned/redeemed; VAR reviews/overturns; duration and intermission; discretionary signed adjustments separately. Record actual events once, account for existing grading corrections and offence undo. Keep time-ordered championship deltas for leaderboard replay. Aggregate retrospective only, avoid leaking winner. Use stable IDs, never nicknames as keys. No fake stats or fabricated winners. Define any non-applicable metrics explicitly; test on real game paths. Do not expose private stats to contestants in client payloads.

# 11\. ARRON'S MEDIA CHECKLIST — ONLY SIX REQUIRED DELIVERABLES

\[ \] Opening trailer (with opening announcer narration; final title still parked).  
\[ \] ElevenLabs host entrance announcement — Arron Gill.  
\[ \] ElevenLabs Alise introduction (actual name).  
\[ \] ElevenLabs Keisha introduction (actual name).  
\[ \] ElevenLabs Keira introduction (actual name).  
\[ \] AI-generated cinematic grand finale trailer (results-independent; after blackout).  
Suggested local asset keys, adapt existing conventions: opening-trailer.mp4, host-entrance.mp3, introduce-alise.mp3, introduce-keisha.mp3, introduce-keira.mp3, finale-trailer.mp4. Provide configurable slots and graceful placeholders/fallback until supplied; document where to drop files. No other broadcast sound/graphic sourcing required from Arron. Existing music quiz content and Game 09 prep remain separate.

# 12\. Implementation acceptance and handover

Inspect existing code and Phase 1 first; implement shared show orchestration/profile/score stats, host panel, TV scenes, phone overlays, audio and assets in coherent increments. Preserve game-specific tests and privacy (especially private wagers). Verify with unit/integration tests and representative multi-client browser playthrough: register all identities with custom names/photos; reconnect; run opening and act transitions; demonstrate each game's true mechanics; finish a round, tie/all-zero behaviour; create/replace/repeal rules; three-/two-tap offence logging and undo; safe interruption during timed/audio game; immunity redemption exactly once; VAR no scoring; optional intermission note; positive/negative adjustments change championship but not round; real history bar chart with negatives/ties; awards from corrected metrics; finale video auto transition, manual third/champion, replay idempotent, ties graceful; missing media/audio unlock/recovery. Test landscape iPad Mini, iPhone, TV 16:9 and actual local-network photo upload. Run typecheck/tests/build. Report files changed, test outcomes, remaining blockers, actual asset paths/licences and exact six owner assets still missing. No silent assumptions about Game 09, show name or implementation status.


---

> **Later sections (13–15) of this specification** — the Phase 2.1 status, Phase 2.2 quick rehearsal and **Section 15, Phase 3 — The Chaos Expansion** — are preserved in `docs/13-phase-2-2.md` and `docs/14-phase-3.md`. Section 15 supersedes conflicting earlier social mechanics, rule capacity (now 2 ordinary rules) and the award lineup.

# Implementation status — Phase 2 (living section, maintained by development)

> Everything above this line is the producer's locked specification, preserved verbatim (supplied 7 Dec 2026).
> Legend: `[x]` implemented and verified by automated tests/browser walkthrough · `[~]` implemented, needs verification on real devices / by ear · `[?]` open decision / content · `[D]` deferred.
> **Nothing in Phase 2 has been tried on the iPad Mini, real iPhones, the TV/HDMI, venue Wi-Fi or the venue speakers.** All audio was judged by construction only — not listened to.
> **Phase 2.1 (8 Dec 2026) supersedes §1 (name/branding) and §2 (opening ceremony order and intros) — see `docs/12-phase-2-1.md`.** The status lines below for §1/§2 describe Phase 2 and are kept for history.
> Producer clarifications (8 Dec 2026): game recaps are kept (ROUND COMPLETE is pressed after them); the six immunity placements are provisionally approved (revalidate Game 01 after its final bank); host-side immunity redemption is an approved backup; Game 09 stays skippable and unbuilt; photos are optional with a placeholder; manual tie ordering without score changes is approved.

Code map: engine `src/engine/show.ts` (phases, registration, views), `src/engine/production.ts` (stats, history, awards, retrospective, podium), `src/engine/desk.ts` (host cue / primary action), `src/engine/social.ts` (moments, forfeits, VAR, audio mix); TV `src/client/tv/` (`Opening`, `GameIntro`, `RoundEnd`, `Overlays`, `Awards`, `Finale`, `AudioDirector`, `kit`); demos `src/client/games/demos/`; 3D/particles/portraits `src/client/components/{Glossy3D,Particles,Portrait}.tsx`; audio `src/client/audio/showAudio.ts` + `public/audio/show/` (generated by `scripts/make-show-audio.ts`); host desk `src/client/host/Desk.tsx` + Chaos Panel; phone `src/client/play/Register.tsx`, `SocialPhone.tsx`; server `server/portraits.ts`, `server/content.ts` (media slots, designation check). Tests: `tests/unit/production.test.ts`, `tests/e2e/phase2.spec.ts` (+ updated suites).

## §1 Identity
- [x] Working title "The 2026 Game Show" from `src/config/brand.ts` only (show name parked). Individual game branding kept.
- [x] Glossy 3D objects (three.js, studio-lit, transparent): sirens, bell, crown, shield, shot glasses, globe, gavel, trophy/star and the eight award trophies. Falls back to nothing without WebGL.
## §1.1 Registration and stable identities
- [x] Preset roster (`alise`, `keisha`, `keira` = contestant ids). Phone: pick your actual name → display name, colour, photo (camera or library; resized/oriented to a 720 px JPEG on the phone, uploaded over HTTP, stored in `data/portraits/<mode>/`, unguessable name), opening quote → preview → submit. Edit until the show starts. No approval/filters; text rendered as text only.
- [x] One claimant per identity; host "Help…" (redo profile / free the seat) in the lobby; seat release later; reconnect restores identity/profile/scores.
- [x] Profiles secret from TV, other phones **and the host** until that contestant's intro (wire-checked); registration readiness is public; actual names private to the host.
- [x] All three submitted → TV switches automatically to ALL CONTESTANTS REGISTERED (QR hidden) and waits for the host.
- [x] Specialist subjects and 6B song owners match on the stable id first (then name), so nicknames can't break assignments.
- [x] Portrait used across intros, rule break (mugshot), detention, immunity, points, round winner, leaderboard, awards, podium, champion; monogram placeholder when absent/broken.
- [~] Photo upload on real iPhones over local HTTP — tested in Chromium automation with a generated JPEG only.
## §2 Opening ceremony
- [x] Trailer (owner video, else a ~9 s native teaser) → TV reports the end → host entrance automatically (manual skip available). Entrance: "Please welcome your host…" → "ARRON GILLLLLLL!" + confetti, entrance music; owner voice played unless `hostEntranceInTrailer`.
- [x] Contestant intros in roster order, host-paced: portrait, name, colour, typewriter quote, intro sting, owner name announcement (if present). Replay available.
- [x] Headmaster chalkboard → Act I title → Game 1 title → demo → House Rules explainer → LEFT HAND ONLY proclamation (holds until dismissed) → ready → Start. No auto-start.
## §3 Presentation and host workflow
- [x] Three acts (I: 1–3, II: 4–6B, III: 7–9), curtain-reveal act titles with subtitles "Questionable Beginnings", "Things Get Personal", "No Way Back".
- [x] Every implemented game: distinctive title sequence (palette, numeral, motif, tagline) → host-stepped native demo (mock phones, taps, buzzers, sample answers, scoring; dummy content; replay / previous / skip) → ready hold (rules card built from the demo steps; 6A/6B/8 keep their approved rules screens). Approved points shown.
- [x] Host desk: Now Showing, Your Cue, Up Next, one primary button (server-computed) + secondary actions, talking points (`content/show/production.json`), act/game progress, connectivity (TV + phones), private show/round/intermission timers, rounds completed, private standings.
- [~] Layout checked at 1133×744 (iPad Mini landscape) and 390 px in automation; not on the physical iPad Mini.
## §4 Signature moments
- [x] 4.1 Rule Break: three taps; ~4.2 s; 3D sirens, hazard stripes, mugshot, rule; siren sting; offender phone BUSTED, others see offender + rule; never a count; undo.
- [x] 4.2 Headmaster: two taps; chalkboard DETENTION!, 3D bell, GUILTY stamp, bell sting; ~4.2 s; undo; separate stats.
- [x] 4.3 House Rule: purple/gold proclamation, 3D crown, fanfare + gavel; holds until the host continues; replacement shows REPEALED (strike) then ENACTED; repeal-only supported. Rule-maker privilege only after the reveal (and tie spin).
- [x] 4.4 Immunity: six provisional live designations (`content/show/whole-show.json`, validated at start-up); navy/gold 3D shield, particles, unlock sting; private balance on own phone; redeem on own phone against an outstanding rule-break/detention forfeit (server-checked, exactly once); host backup redeem and "Forfeit done"; IMMUNITY INVOKED / FORFEIT WAIVED; offence stays recorded.
- [x] 4.5 VAR: blue monitor, CHECK IN PROGRESS, scan line, varLoop; verdict STANDS (red) / OVERTURNED (green) holds until Resume; Cancel; logged; never scores.
- [x] 4.6 Shot Time: 3D clinking shot glasses, confetti, party sting; holds until Resume; no stats.
- [x] 4.7 Breaking News: typed headline, optional portrait (contestant or host), 3D globe, LIVE, ticker; until ended; reusable.
- [x] 4.8 Round winner: game recap stays → ROUND COMPLETE (host) → THE RESULTS ARE IN hold with suspense loop (nothing leaks to TV/phones) → Reveal → build-up, portrait, crown, round points only, cannons, victory music → tie raffle wheel → House Rule privilege. Replay re-runs the visuals only. Every round incl. 6A/6B; all-zero comedy, no privilege.
- [x] 4.9 Intermission: safe pause, WE'LL BE RIGHT BACK / THE COMPETITION ISN'T OVER, loop music, optional reason editable live, phones show intermission (rules still available), cleared on resume. Intermission time tracked privately.
- [~] Safe interruption: queue rules unchanged from Phase 1 (moments wait for non-live moments).
## §5 Audio
- [x] 58 original cues (music beds, stings, soundboard) generated in-repo — no third-party assets, no licences, no internet. TV-only playback; master / music / SFX volume, mute, STOP ALL; beds crossfaded one at a time, never retriggered; ducking under stings/voices; unlock click decodes the library; missing files skipped.
- [~] **Not listened to by a human.** Levels, timbre and loop seams need an ear check on the TV speakers; any cue can be replaced by dropping a same-named file into `public/audio/show/`.
## §6 Leaderboards
- [x] Scheduled after Game 03 and Game 06B (host prompted; skip; extra reveals from the Chaos Panel). One press runs the ~12 s race from the real chronological history (since the previous shown reveal), bars and counters with negatives, overtakes, camera push, gold particles, sequential lock-ins, crown for the leader, ties shown as "1=". Holds until the host continues; Skip animation; never on phones.
## §7 Awards
- [x] All eight from genuine data; joint winners; skipped with no activity (host sees why); host eligible for Public Enemy and The Mastermind; Sniper = correct/attempted over graded answers in Games 1, 2, 5, 6A, 6B, 7 (blank/unanswered/passes excluded; 3 and 4 and 8 not comparable); High Roller/Financial Ruin from settled Blind Bet stakes (**superseded by Phase 3**: those two are no longer ceremony awards — replaced by The Biggest Snitch and The Serial Accuser, see `docs/14-phase-3.md`; the stats are kept); Wooden Spoon = outright last among the three contestants (guest excluded). Black/gold staging, 3D trophies, drumroll/applause; host reveals each.
## §8 Grand finale
- [x] Retrospective of real aggregate stats (zero stats skipped) → AND IT ALL COMES DOWN TO THIS → CLACK, instant black, 2 s silence, bass impact → owner finale trailer (or native fallback) → TV reports the end → concealed podium → Reveal third → Reveal champion (runner-up confirmed alongside) → OVERALL GRAND MOTHERFUCKING WINNER (gold-framed portrait from the dark, metallic type, 3D trophy/star/crown, fireworks, cannons, light beams, crescendo, applause) → final standings → closing credits. Ties: joint placings shown gracefully; host can order exactly-tied contestants (no points change).
## §9 Running order, discretionary points, safeguards
- [x] Running order as specified; Game 09 slot kept and skipped.
- [x] 9.1 Points adjustment (presets ±1/5/10/20, custom, reason, default "Because the host said so"): championship only — never ledger, round scores, winners, privileges, immunity or game awards. TV takeover + targeted phone notice; reverse by the opposite amount.
- [x] 9.3 Undo for rule breaks/detentions only; duplicate-tap protection; replays never re-grant.
## §10 Statistics
- [x] Genuine events recorded once by the game engines (`ctx.track`: graded answers, passes, accepted buzzes, steals), undone with the host action that created them; plus ledger, adjustments, social log, rounds, intermission time, VAR log. Guest never counted.
## Open / outstanding
- [?] Game 01 final bank → revalidate immunity designations (start-up warning + host media card show any that no longer match).
- [?] Owner media: the six files (see `media/show/README.md`).
- [D] Game 09 (separate spec). Specialist Subjects spectator betting (parked).
