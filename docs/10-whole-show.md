THE 2026 GAME SHOW  
WHOLE-SHOW GAMEPLAY, HOUSE RULES & PARTY PRODUCTION  
Working design specification \| 7 December 2026  
STATUS: Phase 1 whole-show gameplay is LOCKED for implementation planning, except reward placement and minor operational decisions explicitly identified below. Game 09 is a separate deferred implementation package; Phase 2 broadcast artwork, awards selection and finale presentation remain open. This is a design specification, not a claim that these features are coded. Existing game implementation status is based on Claude's reports.

1\. THE ACTUAL BRIEF  
This is a funny, competitive, slightly chaotic Saturday-night party game show for Alise, Keisha and Keira, hosted by Arron, scheduled for 12 December 2026\. The quiz rounds are the skeleton; the social comedy, surprising TV moments and occasional drinks are the entertainment. Prioritise a fantastic evening over software complexity. No extra scored quiz rounds simply to fill time. The interface must remain clear even when players are distracted, chatting or drinking.  
Existing individual game specifications remain authoritative except for the explicitly approved scoring changes in section 11\. Preserve all other game mechanics, timers, eligibility, questions, audio and adjudication. This document is the current authority for the whole-show layer and those scoring amendments.  
Global look: bold British Saturday-night television, Jackbox / Taskmaster / House of Games influence, cream and ink, saturated flat colours, chunky outlines, hard shadows, expressive type and ridiculous dramatic transitions. Only the main opening trailer is a separate prerecorded video made by Arron. All other introductions, rules explanations, announcements, celebrations, intermissions and results are native animated TV screens, paced manually by the host, who reads/explains rules live and takes questions. Primary host device: iPad Mini, preferably landscape; retain responsive phone backup. Contestant phones remain simple.

2\. LOCKED: INDIVIDUAL ROUND WINNERS  
Each round has an announced WINNER: the person who scored the most points earned IN THAT PARTICULAR GAME/ROUND. This is NOT the contestant leading the cumulative scoreboard. Create a theatrical individual winner celebration after every game; winner's real name and contestant colour dominate, with a points-earned-in-this-round display. Do not prematurely display the overall cumulative standings.  
Round scores must come from the existing authoritative score ledger and per-game accounting, not from manual duplicate scores. Preserve each game's own scoring, including negative points where the existing rules allow them.  
The winner earns the privilege of proposing one House Rule after the round. They may decline or defer; host can move on and publish the approved rule at a suitable interlude. A pending proposal is not active. No interrupting live questions or clocks.  
LOCKED SPECIALIST EXCEPTION: Arron competes as a guest in Game 07 and is eligible for its round winner celebration and House Rule privilege, including tied-winner selection. His score NEVER enters the main championship. When he earns a rule, use the host interface rather than requiring a contestant seat.  
LOCKED TIES: Celebrate all tied highest scorers as joint round winners, then randomly select exactly one tied winner for the House Rule privilege using a theatrical TV draw/wheel. Random selection does not change scores or determine the championship. If everyone scores zero, celebrate the result comedically but award no new rule. A highest negative score is still a legitimate round win.  
Game 06A and 06B are INDEPENDENT games: each has its own winner celebration and house-rule opportunity, unless Arron later explicitly combines them for show pacing.

3\. LOCKED: THE CUMULATIVE LEADERBOARD IS A SECRET  
The main championship consists of the three primary contestants; Arron's Game 07 guest score does not enter it. Across the evening, show the OVERALL / cumulative leaderboard only TWO OR THREE TIMES, each HOST-TRIGGERED at intentionally dramatic intermissions, plus the final champion reveal. The point is that players should not easily infer who has won.  
Do NOT show cumulative scores persistently on the TV, player phones, game-complete screens, rules announcements or standard result celebrations. Individual games may show their OWN within-round figures needed for play; that is different from global totals. The host may see full cumulative standings privately throughout.  
Recommended reveal cadence (NOT LOCKED): once near the midpoint, once late in the evening, and optionally an additional earlier reveal if room energy calls for it. Avoid an overall leaderboard immediately before the finale if that would kill suspense. Freeze game timers/audio as appropriate before any takeover.  
Final podium reveal should build tension with a third-place, then runner-up, then champion reveal. Do not implement a definitive Game 09/podium narrative until the finale concept is approved.

4\. LOCKED: HOUSE RULES — SOCIAL META-GAME  
House Rules are light-hearted social challenges, not modifications to individual quiz mechanics. They are enforced by host and social agreement, NOT by computer vision or voice recognition.  
LOCKED OPENING ORDER: Contestants join and select colours; host starts the main opening trailer; host welcomes everyone and introduces the permanent Headmaster tradition; show Game 01's native animated introduction; explain House Rules and why, as nobody has won a round yet, Arron introduces the first rule; announce LEFT HAND ONLY; host manually starts Game 01\. No House Rules active in the lobby. The first rule becomes active on its announcement before Game 01\. Exact wording: You may hold your drink in either hand, but when taking a sip your right hand cannot be touching the glass.  
Maximum THREE concurrently active House Rules. The initial host rule occupies one active slot. Each round winner earns the chance to submit ONE new rule using their own contestant phone. Rule submissions are PRIVATE to the host until approval. After approval, a spectacular but brief native TV proclamation announces the winner and their rule.  
If fewer than three active rules exist, add the winner's rule into an empty slot. Once all three slots are filled, the new round winner CHOOSES which one existing active rule to REPLACE. Show a short 'REPEALED\!' stamp/animation on the old rule, then announce the new law. The host's original rule is replaceable (no permanent/untouchable rule).  
Approval is always in Arron's host panel. He may approve, edit obvious wording, reject or ask for resubmission. Never publish unapproved contestant text. Contestant should see a submitted/waiting/approved/revise state. Only eligible winner gets the entry screen; ordinary game controls remain functional for other players.  
House rules may cover social behaviour and drinking etiquette but MUST NOT change points, timers, buzzers, eligibility, song answers or question grading. Essential quiz answers, necessary communication, accessibility needs and safety are exempt. Host can veto offensive, humiliating, unsafe, impossible, intrusive or unreasonable proposals. Avoid requiring alcohol consumption to participate. Any drink-related forfeits are optional; permit water or alcohol-free alternatives. No pressure to drink, and no compulsory drinking for errors.  
LOCKED: House Rules apply to everyone including Arron and their own authors. Host may repeal a rule at any time. Rules persist until replaced, repealed or show end. Log add/replace/remove actions with origin round, author, effective time and repealed rule; pending rules do not count. Manual rule pausing is not required. HEADMASTER is separate: introduced during the host welcome, always available throughout the show and never uses or replaces an active House Rule slot. Arron silently places his hand on his head; contestants copy him; last to notice receives an optional forfeit. Host selects the loser via a quick Headmaster control and TV calls them out; track losses separately for a possible award. No score impact or automatic alcohol enforcement.

5\. LOCKED: A RULES REMINDER ON EVERY CONTESTANT PHONE  
A small persistent 'RULES (n)' button should be accessible throughout ALL game phone interfaces. Tapping opens a compact quick reminder of up to three ACTIVE rules, their exact wording and who introduced them. It should dismiss easily and return to the same gameplay screen without changing state, cancelling a lock-in or breaking an accepted buzzer.  
Respect limited phone width and safe areas; do not obscure a critical buzzer/timed answer during a high-pressure state. If an overlay would cover core game controls, use a drawer or a compact overlay with obvious Close. Rules must update promptly when the host approves/replaces one.  
Host may show the rules on the TV on demand, but it should not consume a scarce mid-show overall leaderboard reveal.

6\. LOCKED: RULE BREAK\! — FAST, NOT A FORM  
Arron's iPad Mini host dashboard (and responsive phone fallback) gets a permanent prominent RULE BREAK\! quick action throughout the show.  
LOCKED LIVE FLOW EXACTLY THREE TAPS: (1) RULE BREAK\!, (2) OFFENDER (including Arron), (3) BROKEN ACTIVE RULE. Third tap records incident immediately and triggers TV alarm immediately when safe, otherwise queues the alarm for the next safe moment. No fourth confirmation, typing or navigation. Large thumb targets, exact active rule labels and contestant names/colours. Even with one rule, keep the three-tap flow. Provide cancellation before final tap and fast undo afterwards.  
TV takeover: big, punchy, approx 2–4 seconds, 'RULE BREAK\!' with siren/alert flash, offender's NAME in contestant colour, broken rule in large readable type, playful red warning shapes/striping and a short comic police-style sting. Keep flashy elements accessible (no hazardous strobing); reduce motion/volume if requested. Automatically restore precisely the previous TV state after the brief animation.  
LOCKED: Recording an incident does not award/deduct points or mutate gameplay. During sensitive timed gameplay or music, log instantly and play the alarm at the next safe moment; never silently obscure a running clock or audio cue. Deduplicate rapid taps; allow quick undo of accidental incidents. Immunity redemption is NOT an undo.  
Each rule-break entry logs offender, active rule ID and snapshot text, timestamp, and game/round context. Historical incidents remain recorded after that rule is replaced/repealed, so the final awards stay meaningful.  
Optionally show a fun rolling count to the host PRIVATELY. Do not reveal who is 'worst' too early if saving it for awards.

7\. LOCKED IN PRINCIPLE: END-OF-NIGHT AWARD CEREMONY  
Beyond the main champion, host wants humorous, non-scoring awards drawn from the show's actual activity. First definite award: BIGGEST RULE BREAKER / SERIAL OFFENDER — the most rule-break incidents. The TV shows dramatic title, contestant reveal, count and comedy sting.  
Candidate additional awards (IDEAS, NOT LOCKED): The Dictator (most house rules successfully introduced); The Law-Abiding Citizen (fewest recorded breaks); Most Wanted (most distinct rules broken); Comeback Kid (largest climb between observed cumulative reveal checkpoints, only if reliable); Buzzer Bandit (most accepted buzzes, if captured); The Brave but Wrong (most wrong verbal attempts, only if tracked and in good fun).  
Use no fabricated stats. If a metric isn't logged consistently, do not include that award. Winners of funny awards do NOT change championship points. Keep the ceremony short, ideally 3–5 awards plus the overall podium, rather than a marathon. Determine tie behaviour and whether participants can win multiple awards before coding.  
Important: An award ceremony could inadvertently spoil the final ranking; schedule it after the final competitive result but before or after the final podium depending on agreed staging.

8\. LOCKED: CONTROLLED TV TAKEOVERS / HOST CHAOS PANEL  
Create a small host-only global overlay system that works across all games and always restores the previous TV/game state. Never invent random penalties or powers in a question.  
Approved entertainment and show-management controls:  
A) RULE BREAK\! (LOCKED, fast third-tap activation as above).  
B) HOUSE RULE ANNOUNCEMENT / REPEAL (LOCKED, host-approved contestant text only).  
C) ROUND WINNER CELEBRATION (LOCKED, per-game score only).  
D) OVERALL LEADERBOARD REVEAL (LOCKED, only 2–3 discretionary uses in the evening).  
E) HEADMASTER: select last person to copy host, call-out animation and separate loss count. F) SHOT TIME: host-triggered theatrical alarm/optional cheers; no compulsory alcohol. G) VAR CHECK: reviewing animation, host selects DECISION STANDS or OVERTURNED; purely theatrical, actual adjudication uses existing game controls. H) BREAKING NEWS: host types a custom announcement and publishes it to TV. I) SOUNDBOARD: one-tap crickets, booing, applause, sad trombone, gasp, drum roll, air horn, suspense and awkward silence; final assets to be selected. J) SHOW HOUSE RULES: display current rules on demand including before each round and after changes. K) INTERMISSION: safe pause/resume and animated break screen with music. L) PAUSE GAME: safe pause without intermission artwork. M) TV MESSAGE: simple host-entered broadcast message. N) AUDIO CONTROLS: separate music/SFX volume. O) TECHNICAL DIFFICULTIES: comic holding screen while TV app remains responsive.  
The main game engine must not be rebuilt for overlays. Use top-level TV presentation overlay independent of game state; host can manually dismiss long announcements. Only show disruptive takeovers at safe boundaries unless there is explicit tested pause/resume support. Do not overlay a question timer while it continues unnoticed. No accidental answer leaks from a hidden/revealed game behind overlays.

9\. LOCKED: DIPLOMATIC IMMUNITY — ONLY ADDITIONAL CONTESTANT POWER  
Diplomatic Immunity is the ONLY additional earnable contestant power. Secretly designate selected questions; a correct answer earns one immunity in addition to normal points. TV announces POWER UNLOCKED / DIPLOMATIC IMMUNITY. Contestants may accumulate multiple single-use immunities; show a small shield/count on phones, not an elaborate inventory.  
When caught breaking a House Rule, a contestant may redeem one immunity to waive the optional real-world shot/forfeit. The incident remains recorded and counts towards Biggest Rule Breaker and all offence statistics. TV announces DIPLOMATIC IMMUNITY / FORFEIT WAIVED, not offence erased. Anyone can decline alcohol regardless of immunity; non-alcoholic alternatives are available. No championship or game state effect.  
Track immunities earned and redeemed separately from incident history; each redemption consumes exactly one, with no duplicate redemption on retries/reconnect. Use a global House Rules/reward mechanism and existing confirmed-correct answer events, not separate power logic in every game. Exact reward locations, quantity (six to eight was suggested, not approved), multi-correct question treatment and redemption timing/controls remain to settle during content preparation. Do not invent defaults that change gameplay. No other powers: no double points, steals, sabotage, buzzer priority, extra attempts, score multipliers or forced skips.  
House Rules shouldn't interfere with answering quiz questions; exempt verbal answers and necessary rapid-fire responses even if a rule normally forbids specific words or names.  
Possible 'RULE BREAK' drink consequence is a social choice, not a server-enforced punishment. Cocktails served as tiny portions are NOT automatically low alcohol: measure actual units; 20 'shots' can still be a dangerous amount depending on strength and size. Make penalties optional and never design volume targets or automatic repeat drinking prompts.

10\. GLOBAL HOST EXPERIENCE  
Primary host device is Arron's iPad Mini, preferably landscape, with responsive iPhone backup. Proposed layout: private cumulative scores and connection status, current game controls and private answer, side-by-side always-accessible Chaos Panel, with audio/undo/settings nearby. Keep adjudication and three-tap Rule Break fast; exact layout/artwork remains Phase 2\. House Rule approvals and winner announcements occur at natural round-end steps. For Arron's Arsenal turn retain existing authenticated host-device handover to Alise; no new role system.  
The host needs a clear sense of which overlay is active, a dismiss/restore control where needed, an undo accidental rule-break action, and immediate return to the exact game control state. Avoid a complex administrative console that steals attention from the party.  
Contestant phones should not show the global scoreboard. Rule submission only appears for a round winner during the interlude; the Rules button is always accessible.

11\. LOCKED: RAW CHAMPIONSHIP SCORING AND APPROVED GAME AMENDMENTS  
Separate three values clearly: (a) each GAME'S score or outcome, (b) CENTRAL championship cumulative score for eligible contestants, (c) HOUSE RULE infractions/awards statistics. Never merge these ledgers.  
A 06A winner and a 06B winner each earn a rule opportunity because they are distinct games. The main global championship includes Alise, Keisha and Keira, not Arron's guest Specialist participation.  
Raw cumulative points only: no weighting, normalisation, placement bonuses, discretionary host awards/deductions or artificial catch-up. Negative scores permitted. House Rules, Headmaster and immunity never affect points. Approved scores: Game 01 Big Fat Quiz \+10 per correct, wrong 0 (20 questions); Game 02 Bullshit or Britain \+5 per correct, wrong 0 (10 headlines); Game 03 Out of Order \+1 per exact position, 3 correct \= 4 total, perfect 5 \= 10 total (5 sets); Game 04 A Shot in the Dark closest \+3, second \+1, furthest 0; independent highest precision bonus within 5% \+1, 3% \+3, 1% \+10, exact or ±1 unit \+20, non-stacking, preserve existing ties/rounding; Game 05 The Connection \+10/+7/+5 at clues 1/2/3 and \+3/+2 at hints 1/2, no deductions, preserve accepted-buzz tier; Game 06A Name That Tune \+10/+7/+5/+2 for 1/2/3/5-second tiers, \+1 after either clue, \+2 main artist and \+2 per correct credited feature only with correct title; Game 06B Finish That Lyric \+5 for correct original or steal, wrong 0, one award per song; Game 07 Specialist Round \+5 per correct, wrong/pass 0, cumulative milestones at 10/15/20/25/30 correct award \+10/+15/+20/+25/+30 respectively, plus \+10 Perfect Round if at least one correct and no wrong answers or passes, irrespective of number answered. All milestones stack; 30 correct perfect \= 260 points. Celebrate milestones with brief non-blocking TV animations, retain 120-second timer and existing adjudication/guest exclusion. Game 08 Blind Bet: ten categories, pass \+bid, fail −bid, sudden death winner \+bid and eliminated −bid, unchanged. Update all affected point displays, rules cards, scoring ledger and tests; do not alter other mechanics.  
Remaining minor decisions: championship tie procedure (sudden-death question proposed, not yet approved); emergency score correction controls and disconnect policy details; precise immunity reward placement and redemption workflow; awards eligibility for host, award selection/ties, final podium and reveal cadence. Keep these distinct from locked phase-one rules.

12\. PRODUCTION AND RELEASE CHECKLIST  
Immediate content gates: finish Game 01 bank; prepare 06A's ten actual clips and verify accurate artist/feature credits; choose 06B's nine personalised tracks and provide one continuous clip \+ preceding lyric \+ missing lyric \+ start/pause/reveal-end times each; complete remaining factual checks. Game 08 is implemented and locally committed as 867de3f; latest reported full-suite regressions pass. Claude also reports Games 06A and 06B implemented with placeholder audio (191 unit tests, 34 browser tests); their local changes are uncommitted and real device/music verification remains outstanding. Server on port 3000 belongs to an older workspace, so confirm preservation before switching. The repository remains public. Game 09 finale remains on hold for redesign unless superseded by a later approved specification.  
Also complete final brand/show name, contestant introductions, native animated rules cards audit, tasteful between-game transitions, brief leaderboard moments, final podium, audio mix and show-wide 16:9 production cohesion.  
Rehearsal: real contestant phones and host phone on venue Wi-Fi, laptop-to-TV HDMI, audible output, 06A 1s audio timing, 06B pause/resume continuation, rule approval and replacement, three-tap Rule Break latency, rules reminder resilience, solo round-winner determination, 07 guest scoring exclusion, no cumulative standings leakage, run-through of overlays during/after questions, reconnect mid-game, and a complete show flow. Keep the GitHub repository private before any additional push.  
IMPLEMENTATION PACKAGES: Phase 1 whole-show gameplay and scoring amendments may be specified and built now, after checking latest Claude reports; Phase 2 television production/artwork, branding, awards and final podium are designed separately; Game 09 gets its own later approved implementation prompt. Game 09 candidate concept is personalised multiple-choice questions about Alise, Keisha and Keira, sourced from private questionnaires, five levels Easy/Medium/Hard/Very Hard/Impossible, proposed 15 questions per person and championship-point wagering. Exact mechanics, question count played, wagers, turn order and difficulty progression remain unapproved. Do NOT implement Game 09 yet or revive the previous Final Gamble concept. Keep registry/progression extensible without speculative game logic. Priority: funny, smooth, reliable evening.

13\. SOURCE DOCUMENTS AND STATUS  
Master handover: https\://docs.google.com/document/d/1NCLKJ7pSusNUnPZhyp04Cbq82e2j4gx78cZ8SANGaBk/edit  
Music games (06A/06B): https\://docs.google.com/document/d/14hUeyw91Rwh-KRo-4QQCZW5\_oCnpEgagwvX99C-oUGA/edit  
Game 07: https\://docs.google.com/document/d/1KgP9\_LGG\_DNOUIFtqv4YudFYS3re\_SU1mz4LqxgFQ88/edit  
Game 08: https\://docs.google.com/document/d/1Hq\_veAhr-dd7ZhvSWppSK3dEnBJyS9CgM8\_G16RRpJQ/edit  
All game-specific rules remain authoritative except the explicit scoring amendments in section 11\. This document is the latest whole-show design authority; separate game documents and master handover still require synchronisation.  

---

# Implementation status — Phase 1 (living section, maintained by development)

> Everything above this line is the producer's specification, preserved verbatim (supplied as a file, 7 Dec 2026).
> Legend: `[x]` implemented and verified by automated tests · `[~]` implemented, needs verification on real devices · `[?]` open decision / content · `[D]` deferred (Phase 2 / Game 9).
> **Not yet tested on a physical iPad, phones, TV, venue Wi-Fi or speakers.** All new sounds are synthesised placeholders.
> Code: `src/engine/social.ts`, `src/shared/social.ts` (state/types), `src/engine/show.ts` (phases, overlay queue, pause, views), `src/client/tv/Overlays.tsx`, the TV scene files (`Opening`, `GameIntro`, `RoundEnd` — `ShowScenes.tsx` was replaced in Phase 2), `src/client/host/ChaosPanel.tsx`, `src/client/play/SocialPhone.tsx`. Config: `content/show/whole-show.json`. Tests: `tests/unit/wholeShow.test.ts`, `tests/e2e/wholeShow.spec.ts` (+ scoring changes in the per-game suites).

## §2 Round winners
- [x] New `roundEnd` phase after every game (Finish game → celebration → Continue). Winner = highest points **earned in that game** (ledger entries for that game id); never the cumulative leader; cumulative totals never shown.
- [x] Ties: joint celebration, then a host-triggered TV wheel; the rule-maker is drawn **once at round end and persisted** (refresh/restart can't re-roll; the wheel lands on the saved result).
- [x] Everyone zero → comic "Nobody scored!" and no privilege. A highest negative score still wins.
- [x] 6A and 6B are independent rounds. Game 7: Arron (guest) is a round participant via `roundExtras` and can win/draw the privilege; his points never enter the ledger or championship.
- [?] *Interpretation:* "everyone scores zero" means every participant exactly 0 → no rule. If the top score is 0 but someone is negative, the 0-scorers win (and get the privilege). Please confirm.

## §3 Secret cumulative leaderboard
- [x] Host sees cumulative totals privately (Chaos Panel stats + drawer). TV/phones never receive totals (verified on the wire); non-host views also carry `rev: 0`.
- [x] SHOW LEADERBOARD: host-triggered snapshot of the three contestants (guest excluded), third → first reveal animation, counter of reveals used ("used n"). Only queued/shown at a safe moment.
- [D] Final podium / champion reveal — Phase 2.

## §4 House Rules
- [x] Opening order: lobby → trailer → **welcome + Headmaster** → Game 1 rules → **House Rules explainer** → host announces **LEFT HAND ONLY** (exact approved wording; becomes active on announcement) → Start Game 1. No rules in the lobby.
- [x] Max 3 active; winner submits privately on their phone (interludes only: round end, between games, intros, or while paused); host approves (optionally editing wording), asks for revision (with a note), or rejects; winner or host can decline; moving on defers an unwritten rule (privilege stays open).
- [x] When full, the winner chooses the rule to replace (host may change it at approval); the host's first rule is replaceable; REPEALED stamp then the new law; host can repeal any rule at any time.
- [x] Never published before approval (checked on TV/other phones' payloads). Rules apply to everyone incl. the host. Full log (added / replaced / repealed, author, origin round, time).
- [x] Guest (Arron) rule privilege is written through the host panel.

## §5 Rules reminder on phones
- [x] Persistent `RULES (n)` button in every phone screen's header → compact drop-down sheet (rule, wording, author) with Close; the game screen stays mounted underneath (no lost lock-ins or buzzes); updates when rules change.

## §6 RULE BREAK!
- [x] Exactly three taps (RULE BREAK! → offender incl. Arron → active rule); third tap records immediately; no confirmation; cancel before the last tap; Undo afterwards. iPad: permanent big button in the side panel; phone: 🚨 in the header.
- [x] Duplicate protection: per-tap request id + same offender/rule within 2.5 s rejected.
- [x] TV takeover ~3.6 s (siren cue, offender in their colour, rule title + text, hazard stripes, 1 Hz pulse — no strobing), then the previous screen (never unmounted) is back exactly.
- [x] During live gameplay (open question, running clock, music) the incident is logged at once and the alarm waits for the next safe moment (host sees "Waiting for a safe moment").
- [x] Incidents keep a snapshot of the rule text, game index and phase; they survive repeal/replacement. No score/game effect.

## Headmaster
- [x] Explained on the welcome screen; host 🫳 HEADMASTER → loser → TV call-out with running count; separate statistic; undo; never uses a rule slot or counts as an offence.

## §9 Diplomatic Immunity
- [x] Data-driven designations in `content/show/whole-show.json` (`match` = points-ledger key or prefix; `mode` "each" or "first" for multi-correct questions). **Live list is empty** — no production placements approved; rehearsal has three clearly labelled TEST designations.
- [x] Grants are derived from the ledger, so they're exactly-once and an undone award removes the grant; POWER UNLOCKED announced once per grant; balances accumulate; 🛡 count on the phone header.
- [x] Redemption from the host's incident row ("Use immunity (n)"): one per incident, balance must be ≥1, never twice; TV "DIPLOMATIC IMMUNITY — FORFEIT WAIVED"; the offence stays recorded and counts. Host can't hold immunity.
- [?] Reward placements, quantity, multi-correct mode per question and redemption timing — content decisions outstanding.

## §8 Host Chaos Panel / TV takeovers
- [x] One global overlay queue on the server; the TV shows only the front overlay and only when safe (pause/intermission excepted, which are only allowed when safe). Overlays sit above the game scene, which stays mounted → exact restore. Queued overlays never reach the TV payload.
- [x] RULE BREAK!, HEADMASTER, SHOT TIME (optional, water counts), VAR CHECK (reviewing → Decision stands / Overturned, purely theatrical), BREAKING NEWS (typed text, news-bar styling, dismiss), TV MESSAGE, SHOW HOUSE RULES, SHOW LEADERBOARD, TECHNICAL DIFFICULTIES (dismiss), SOUNDBOARD (crickets, applause, booing, sad trombone, gasp, drum roll, air horn, suspense, awkward silence — synthesised placeholders), AUDIO (separate music / SFX volume on the TV).
- [x] PAUSE / INTERMISSION: **only allowed at a safe boundary** (no open question, running clock or music) — there is no fake pause of a running timer. While paused every game action (host and phones) is refused; Resume restores. Intermission loops optional music (`media/placeholder/intermission.wav` placeholder).
- [~] Real pausing of running clocks is **not** implemented: per-game timers keep absolute deadlines. Pause/intermission therefore wait until a question/clip has finished. (Documented limitation.)

## §10 Host device
- [x] iPad landscape (≥ 900 px): production desk — game controls/private answers left, Chaos Panel right (RULE BREAK!, Headmaster, recent incidents + undo/immunity, House Rules approvals/repeal, takeovers, soundboard, volumes, private scores/offences/immunity/Headmaster counts, round winners).
- [x] Phone fallback: 🚨 and ⚡ in the header; Chaos Panel as a full sheet. Game 7 guest hand-over unchanged.
- [~] Not checked on a physical iPad Mini.

## §11 Scoring amendments
- [x] Game 2: 5 per correct (content `defaultPoints`). Game 5: 10/7/5/3/2 (clue 1–3, hint 1–2), capture at accepted buzz unchanged. Game 7: 5 per correct + stacking milestones 10/15/20/25/30 → +10/+15/+20/+25/+30 + perfect round +10 (≥1 correct, no wrong, no passes); exactly-once ledger keys; undo removes a milestone with its judgement; non-blocking TV milestone banner; guest excluded. Games 1, 3, 4, 6A, 6B, 8 unchanged (already matching).

## §7 Awards statistics (Phase 2 ceremony)
- [x] Recorded: rule-break incidents per person (incl. waived), rules introduced/replaced/repealed with authors, Headmaster losses, immunity earned/redeemed, round winners and round scores, per-game ledger + championship totals. Buzz/wrong-answer attempts already exist inside individual game states only (not aggregated).
- [D] Award categories, ties, ceremony — Phase 2.

## Opening trailer
- [x] `content/show/whole-show.json` → `trailer.src` (file under `media/`, e.g. `trailer.mp4`); host "▶ Play trailer" plays it on the TV; null/missing/broken → the existing labelled placeholder screen.
