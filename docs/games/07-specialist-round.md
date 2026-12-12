# 07 — The Specialist Round

## The 2026 Game Show \| Approved mechanics and design \| 7 December 2026

# 1\. Scope and participants

Four individual 120-second turns: the three main contestants plus Arron as a guest competitor for banter and bragging rights. Alise: Friends, all ten seasons. Second contestant: Keeping Up with the Kardashians, primarily the original 20-season series and associated family trivia; approved exceptions for Scott's walking stick purchase in Kourtney & Kim Take New York and Kim's November 2025 bar exam announcement. Third contestant: Victorious, original Nickelodeon series (all seasons), excluding Sam & Cat and unrelated cast trivia; identity from session profile. Arron: Arsenal, club history, players, managers, memorable matches and achievements. No 2026-only restriction for this game. Arron appears on the round leaderboard but his points never enter the overall show ledger. Main contestant identities and colours come from session profiles; guest name and colour configurable. Turn order is host-selected before each turn; each participant gets one scored turn.

# 2\. Gameplay and scoring — locked

Host selects the next participant, previews the first question and answer, then starts their turn. A 120-second authoritative countdown begins immediately. Host reads questions aloud from their private panel. Contestant answers verbally. Correct \+1; Incorrect or Pass zero; each judgement immediately advances to the next question and answer without confirmation, animation delay or separate Next action. Passes are permanent; no returning to previously answered or passed questions except administrative correction. No steals, clues, other contestant interventions or contestant phone input. Prepare 30 short questions per participant, with mixed difficulty throughout and comparable challenge across subjects. If all 30 questions are resolved, immediately stop the clock and show results; never repeat or invent questions. Maximum score 30\. Performance titles are evaluated in descending priority: MASTER SPECIALIST (25+ correct, at most 2 incorrect); SPECIALIST (18+ correct, at most 2 incorrect); SUPERFAN (15+ correct); DEDICATED FAN (10–14 correct); CASUAL VIEWER (5–9 correct); QUESTIONABLE SPECIALISM (0–4 correct). Separate cosmetic achievements: PERFECT ROUND (at least one correct and zero incorrect, passes allowed); CLEAN SWEEP (all 30 correct, supersedes the Perfect Round animation). No scoring bonuses. Results display correct, incorrect, passed, questions resolved out of 30, and answer accuracy excluding passes (omit percentage if no answers).

# 3\. Expiry and correction

At zero, sound the horn, stop the countdown and allow one final answer to the question already being read or asked, as in Mastermind. No further question may start. Host marks Correct, Incorrect or Pass once to resolve the final question, then results appear. If no question had actually been started, host ends without awarding a point. Because the software cannot hear speech, the host decides whether the currently displayed question was underway at expiry; provide a Finish without final answer action in the expiry state. Do not introduce a grace timer. If a judgement races with expiry, server resolves atomically; at most one final question can be credited after expiry. Existing safe undo may correct the most recent judgement and restore a coherent question/counter/ledger state without adding time; do not allow undo to reopen completed turns accidentally. These race and recovery details are delegated implementation defaults.

# 4\. TV experience — approved direction

Mastermind-inspired theatrical round within the existing colourful British broadcast identity. Dark ink/navy backdrop, contestant-coloured spotlight, expressive condensed typography, bold outlines and large high-contrast numbers. No generic dashboard, neon gradients or glassmorphism. Intro introduces the round and rules. Before each turn, animate the contestant name and specialist subject into a dramatic title card. Active layout: round title, contestant name and subject, enormous MM:SS countdown and progress bar, persistent live Correct, Incorrect and Passed counters. Do not display question or answer text on TV. Correct increments green counter with a quick punch and short positive cue; incorrect red, pass amber with distinct restrained feedback. Animations must never block host interaction or queue up behind rapid judgements. Final ten seconds intensify with ticking and a subtle visual warning; horn at zero, freeze timer, display FINISH THE QUESTION if final judgement pending. Respect reduced motion, audio settings and TV safe margins. After each turn, show name, subject, score, breakdown, performance title and earned achievements; show TIME’S UP only when time expires, otherwise celebrate bank completion and stop the clock. Hold until host advances. After all four turns, reveal descending specialist leaderboard including Arron for bragging rights; tied scores share rank (delegated default). Guest labelled guest, not included in global scores.

# 5\. Host controls and contestant phones

Host mobile: select participant and preview first question; Start Turn. During turn, show countdown, current participant, question number, full question and prominent answer/acceptable variants. Three large fixed thumb-friendly controls Correct, Incorrect, Pass; next question and answer immediately replace current content on accepted judgement. No navigation or confirmation between questions. Prevent stale double taps with question IDs and server acknowledgement; keep controls fast and stable. Show live counters and safe undo. At expiry, final-question controls or Finish without final answer, then result and manual next participant. Contestant phones are passive, displaying current participant/subject and waiting or result state; no interactive answer controls and no private question data. Other games remain unaffected.

# 6\. Guest turn and private question import

For Arron’s turn, Arron physically hands his existing authenticated host phone to Alise (or another contestant), who reads the questions and uses the normal host controls. Afterwards she returns the phone. No temporary host role, separate device, authentication flow, permission transfer, revocation or special access restrictions are required. Arron remains a guest competitor with normal round results and achievements, but no contribution to the overall show score. His real Arsenal questions are independently prepared and privately loaded before his turn using a validated local question format. Avoid accidental spoilers by keeping the bank out of shared specifications, public contestant/TV payloads, repository fixtures and rehearsal data. Normal authenticated host access is sufficient; Arron agrees not to inspect the questions. Use clearly labelled dummy Arsenal questions for development and rehearsal. Do not generate the real Arsenal bank.

# 7\. Content and release gate

Friends, KUWTK and Victorious banks approved (sections 10–12); all 90 main contestant questions complete. Independent private Arsenal bank pending. Final factual QA outstanding. Prepare 30 per participant; short read-aloud prompts, concise canonical answers and acceptable variants, source references where necessary, no arbitrary obscurity or long multipart answers. Mix difficulty rather than escalating. Friends restricted to original series; KUWTK includes approved wider-era trivia and two explicit exceptions; Arsenal independently prepared with meaningful club knowledge rather than random minor match statistics. Victorious confirmed as third subject. Separate content from engine; validate nonempty question IDs, text and answers. Placeholder content sufficient for implementation/rehearsal, never label it live-ready. Confirm private Arsenal bank import and physical rehearsal before live show.

# 8\. Engineering and acceptance

Reuse local Node/TypeScript WebSocket architecture, existing authoritative timers, identity, role-filtered state, score ledger, persistence and rehearsal isolation. Persist participant order, active participant, question ID/index, deadline, counts, judgement history, pending-final state. Exactly-once scoring per accepted judgement; main contestant points enter overall ledger once, guest never does. Reject stale/duplicate actions and unauthorised role actions; reconnect restores timer and current question without restarting, server restart recovers deadline. Rehearsal uses dummy content and isolated ledger. Support host-controlled progression from/to other games even with Game 06 parked; do not renumber or implement Jeopardy. Tests: all three judgements advance immediately, rapid taps, deadline race, final question and no-final-question paths, bank exhaustion, undo, shared rank, guest scoring isolation, private question import, normal host controls during the guest turn, privacy, reconnect/restart, reduced motion, TV 16:9 and narrow phone screenshot review, existing regression tests. No final global scoring changes. Update repository docs and implementation report; confirm private repository before pushing.

# 9\. Status

Mechanics and visual direction approved by Arron. Exact animation timings, colours, tie display and technical edge cases are delegated defaults. Implementation not yet confirmed. All three main contestant banks approved (90/90); private Arsenal bank and physical rehearsal outstanding. Jeopardy is parked pending content feasibility; do not implement or remove it as part of this task.

# 10\. Approved question bank — Alise: Friends

All 30 approved in the following order. Questions are for the private host interface only. Accept equivalent wording and minor pronunciation/spelling differences. Question 30 requires both names. Difficulty target across banks: approximately 60% easy, 30% medium, 10% challenging; prioritise momentum and recognisable storylines. No episode-number trivia. Content approved by Arron; independent factual QA not yet completed.  
01\. What is the name of Ross's pet monkey?  
Answer: Marcel  
02\. What is Joey's character called in Days of Our Lives?  
Answer: Dr Drake Ramoray  
03\. Which country does Chandler pretend to move to in order to avoid Janice?  
Answer: Yemen  
04\. What is the name of Phoebe's twin sister?  
Answer: Ursula  
05\. What is Joey's signature catchphrase?  
Answer: How you doin'?  
06\. What language does Phoebe attempt to teach Joey?  
Answer: French  
07\. What is the name of Rachel's hairless cat?  
Answer: Mrs Whiskerson  
08\. In which city do Monica and Chandler first sleep together?  
Answer: London  
09\. What is the name of Monica's older boyfriend, played by Tom Selleck?  
Answer: Richard Burke (accept Richard)  
10\. What game show does Joey audition for with Ross and Chandler's help?  
Answer: Bamboozled  
11\. What is the name of Joey's stuffed penguin?  
Answer: Hugsy  
12\. What instrument does Phoebe play?  
Answer: Guitar  
13\. What is the name of Ross's second wife?  
Answer: Emily  
14\. What is Chandler's middle name?  
Answer: Muriel  
15\. What does Monica's father give her after her childhood belongings are ruined?  
Answer: His Porsche (accept Porsche)  
16\. What is the name of Phoebe's husband?  
Answer: Mike Hannigan (accept Mike)  
17\. Which of the six friends gets trapped inside an ATM vestibule with a supermodel?  
Answer: Chandler  
18\. What is the name of Ross's son?  
Answer: Ben  
19\. What dessert does Rachel accidentally combine with a shepherd's pie?  
Answer: An English trifle (accept trifle)  
20\. What animal does Ross dress up as to teach Ben about Hanukkah?  
Answer: Armadillo  
21\. What is the name of the coffee shop the friends regularly visit?  
Answer: Central Perk  
22\. What is the name of the song Phoebe famously sings about a cat?  
Answer: Smelly Cat  
23\. What name does Phoebe use as her alter ego?  
Answer: Regina Phalange  
24\. Which fashion company does Rachel get a job offer from in Paris?  
Answer: Louis Vuitton  
25\. What is the name of Ross and Monica's mother?  
Answer: Judy  
26\. What does Ross repeatedly shout whilst moving a sofa upstairs?  
Answer: Pivot  
27\. What is the name of the man Rachel leaves at the altar?  
Answer: Barry  
28\. Which friend famously says they don't share food?  
Answer: Joey  
29\. What is the name of the scientist Phoebe falls in love with who moves to Minsk?  
Answer: David  
30\. What are the names of Monica and Chandler's adopted twins?  
Answer: Jack and Erica (either order)

# 11\. Approved question bank — Keeping Up with the Kardashians

All 30 approved. Final six replacements assigned in order to Q11, Q14, Q15, Q18, Q27 and Q28; these replace both the initial easy questions and the intervening proposed alternatives. Unverified Scott nickname excluded. Accept equivalent wording and minor pronunciation/spelling differences. Independent factual QA remains outstanding. The two approved scope exceptions are Q27 (spin-off) and Q28 (2025). Host-only answers.  
01\. What is the name of Kourtney and Scott's first child?  
Answer: Mason  
02\. What piece of jewellery does Kim famously lose in the ocean?  
Answer: A diamond earring  
03\. How many days was Kim married to Kris Humphries before filing for divorce?  
Answer: 72  
04\. What is the name of the clothing boutique owned by the Kardashian sisters?  
Answer: DASH  
05\. Which sister was going to jail whilst Kim was taking selfies?  
Answer: Khloé  
06\. What royal title does Scott Disick famously give himself?  
Answer: Lord  
07\. What is the name of Rob Kardashian's sock brand?  
Answer: Arthur George  
08\. What animal does Kylie mistake a baby pig for?  
Answer: A chicken  
09\. What is the name of Khloé's former husband who played professional basketball?  
Answer: Lamar Odom  
10\. What does Kim famously hit Khloé with whilst shouting at her for being rude?  
Answer: Her handbag  
11\. Who did Scott start dating after his relationship with Kourtney ended?  
Answer: Sofia Richie  
12\. What magazine was Kim posing for when Kris said, ‘You're doing amazing, sweetie’?  
Answer: Playboy  
13\. What nickname does Khloé use for her obsessively organised lifestyle?  
Answer: KHLO-C-D  
14\. What is the name of Kim's book of selfies?  
Answer: Selfish  
15\. What chocolate bar does Kourtney famously eat layer by layer?  
Answer: Kit Kat  
16\. Which country did Kim and Kanye get married in?  
Answer: Italy  
17\. What nickname does the family use for Kris Jenner's mother?  
Answer: MJ  
18\. What was the name of Kim's debut single?  
Answer: Jam (Turn It Up)  
19\. What did Scott famously shove into a waiter's mouth during a drunken night in Las Vegas?  
Answer: A \$100 bill  
20\. What name did Kim originally give her shapewear brand before changing it to SKIMS?  
Answer: Kimono  
21\. What name does Scott use when repeatedly prank-calling Kris?  
Answer: Todd Kraines  
22\. Where were the family on holiday when Kim lost her diamond earring?  
Answer: Bora Bora  
23\. What name did Kris want her grandchildren to call her instead of Grandma?  
Answer: Lovey  
24\. What word does the family use to swear they're telling the truth?  
Answer: Bible  
25\. What car had Kim bought before her infamous handbag argument with Khloé?  
Answer: A Bentley  
26\. What is the name of Kim's mobile game released in 2014?  
Answer: Kim Kardashian: Hollywood  
27\. What fashion accessory does Scott famously spend thousands of dollars on?  
Answer: A walking stick (accept cane)  
28\. In which month of 2025 did Kim Kardashian publicly announce that she had failed the California bar exam?  
Answer: November  
29\. In which city did Kanye propose to Kim?  
Answer: San Francisco  
30\. How many seasons of the original Keeping Up with the Kardashians were made?  
Answer: 20

# 12\. Approved question bank — Victorious

All 30 questions approved by Arron. Original Q29 moved to position 5 for early momentum; all other questions retain their relative order. Approved replacements incorporated. Accept equivalent wording and minor pronunciation differences. Final source audit still required; earlier conversational verification claims have not been independently reproduced in this document update. Host-only answers.  
01\. What is the name of the performing arts school Tori attends?  
Answer: Hollywood Arts  
02\. What is the name of Robbie's puppet?  
Answer: Rex  
03\. What is the name of the Victorious theme song?  
Answer: Make It Shine  
04\. What is the name of the karaoke restaurant where Tori and Jade compete against two other girls?  
Answer: Karaoke Dokie  
05\. What fruit do André and Robbie dress up as when trying to win a PearPad?  
Answer: Pears  
06\. What drink is Sikowitz constantly seen drinking?  
Answer: Coconut milk  
07\. What is the name of the social networking website used by the characters?  
Answer: The Slap  
08\. What colour is Cat Valentine's hair?  
Answer: Red  
09\. What type of vehicle does Beck live in?  
Answer: An RV (accept motorhome or campervan)  
10\. What is the name of Tori's older sister?  
Answer: Trina  
11\. What does Jade famously collect and have an obsession with?  
Answer: Scissors  
12\. What is the surname of the original principal of Hollywood Arts?  
Answer: Eikner  
13\. What food does the gang secretly try to get during Saturday detention?  
Answer: Tacos  
14\. What is the name of the fictional country the gang visits on holiday?  
Answer: Yerba  
15\. What musical instrument does André prefer to play?  
Answer: Keyboard or piano  
16\. What is the name of the sushi restaurant the gang regularly visits?  
Answer: Nozu  
17\. What sport do the gang pretend to play competitively to get money from the school?  
Answer: Table tennis (accept ping-pong)  
18\. What game show does Sinjin host that puts Beck and Jade's relationship to the test?  
Answer: The Worst Couple  
19\. What famous singer does the gang try to win a private concert with by collecting letters from ice cream tubs?  
Answer: Ke\$ha  
20\. What is the name of Jade's favourite horror film?  
Answer: The Scissoring  
21\. What song does the gang perform at the prison in Yerba?  
Answer: I Want You Back  
22\. What does Tori donate to Robbie when he needs an emergency operation?  
Answer: Blood  
23\. What does Trina do with the song Tori writes for her birthday?  
Answer: Sells it  
24\. What weapon does Jade pretend Tori injured her with during stage fighting class?  
Answer: A cane  
25\. What insect keeps Beck awake at night during the Christmas episode?  
Answer: A cricket  
26\. What breed of dog does Jade buy Beck to try to win him back?  
Answer: Rottweiler  
27\. What unusual talent does Robbie have that involves rhythmically slapping his body?  
Answer: Hamboning  
28\. Who does André develop a secret crush on after they work on a song together?  
Answer: Jade  
29\. What dance does Tori organise at Hollywood Arts that Jade tries to sabotage?  
Answer: Prom (accept prome)  
30\. What monster does Tori end up looking like after Cat accidentally uses industrial glue on her face?  
Answer: A zombie  

---

# Implementation status (living section — maintained by development)

> Everything above this line is the approved specification, preserved verbatim.
> Legend: `[ ]` not implemented · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests (unit + 5-browser Playwright; WebKit for the 320 px host panel) · `[?]` outstanding decision/dependency · `[D]` deferred.
> **Not yet tested on physical phones or the real TV.**
> Code: `src/engine/games/specialistRound/`, `src/client/games/specialistRound/`, `server/privateBank.ts`, `scripts/import-arsenal.ts`. Content: `content/games/07-specialist-round.json` (90 main questions + clearly labelled DUMMY guest bank). Tests: `tests/unit/specialistRound.test.ts`, `tests/e2e/game07.spec.ts`, `tests/e2e/restart.spec.ts`, `tests/e2e/mobile.spec.ts`, `tests/e2e/show.spec.ts`.

## §1 Scope and participants
- [x] Four individual 120 s turns: three contestants + guest (name "Arron", configurable in content settings).
- [x] Subjects auto-assigned: a contestant named "Alise" gets Friends; the remaining subjects (KUWTK, then Victorious) go to the other contestants in join order. **Host can swap subjects before the first turn** (locked afterwards). Identities/colours from session profiles.
- [x] Guest appears on the round leaderboard, labelled GUEST; his points never enter the show ledger (no ledger entries at all, verified). Guest colour: preferred colour unless a contestant already has it, then the first free palette colour.
- [x] Turn order host-selected before each turn; one scored turn each.

## §2 Gameplay and scoring (locked)
- [x] Host selects participant → previews first question and answer → Start Turn; 120 s authoritative deadline.
- [x] Correct +1; Incorrect / Pass 0; each judgement immediately advances (no confirmation, animation delay or Next). Passes permanent.
- [x] No steals, clues, interventions or phone input.
- [x] All 30 resolved → clock stops immediately, results shown; never repeats or invents questions. Max 30.
- [x] Performance titles in descending priority (boundary-tested). Perfect Round and Clean Sweep as cosmetic achievements; Clean Sweep supersedes the Perfect Round celebration. No bonuses.
- [x] Results: correct, incorrect, passed, resolved /30, accuracy excluding passes (omitted when nothing answered).

## §3 Expiry and correction
- [x] At zero: horn, frozen 0:00, FINISH THE QUESTION; no new question can start.
- [x] One final judgement (Correct/Incorrect/Pass) resolves it, or "Finish without a final answer" (only after expiry) ends the turn with no point. No grace timer.
- [x] Race handling: expiry is derived from the absolute deadline when a judgement is processed — before it advances normally, at/after it resolves the single final question. A stale/duplicate judgement (wrong question index) is rejected, so at most one post-expiry credit.
- [x] Undo: corrects the most recent judgement (or the no-final finish), reverses its point, restores the same question/counters, and never adds time (the deadline is untouched). Undoing the final post-expiry judgement reopens only that final question. Undo disappears once the host moves to the next participant, so completed turns can't be reopened by accident.

## §4 TV
- [x] Dark ink stage (#121320), flat spotlight cone + floor pool in the contestant's colour, a plain chair silhouette, condensed type, outlines, big numbers.
- [x] Intro; "Who's next in the chair?" selection board; dramatic title card (name + "Specialist subject:" + subject sign).
- [x] Active: round title, name + subject, question number, enormous MM:SS, progress bar, live Correct / Incorrect / Passed counters. **No question or answer text ever sent to the TV** (verified on the wire).
- [x] Judgement feedback: counter punch + short distinct cue per judgement (green / red / amber); keyed per judgement so rapid taps never queue animations.
- [x] Final ten seconds: ticking, pulsing red clock and frame; horn at zero; FINISH THE QUESTION.
- [x] Results: name, subject, title, points, breakdown, resolved /30, accuracy, achievements; TIME'S UP only when time expired, otherwise "ALL 30 ANSWERED!". Clean Sweep: full-screen colour takeover with confetti; Perfect Round: smaller banner; never both. Held until the host advances.
- [x] Leaderboard after all four: descending, tied scores share a rank, guest labelled "GUEST · bragging rights only".
- [x] Reduced motion (global MotionConfig) and safe margins.
- [~] Sounds are synthesised placeholders (tick, horn, correct/incorrect/pass cues, spotlight, fanfare) — not yet heard on the TV.

## §5 Host and phones
- [x] Host: select + preview, Start Turn; during the turn: name, subject, clock, question number, full question, prominent answer (and "Also accept" variants for imported banks), live counters, undo; three large fixed buttons (Correct / Incorrect / Pass) at the bottom. Verified at 320×568 (Chromium + WebKit): all three buttons and the answer are on screen with no scrolling.
- [x] Stale double taps: every judgement carries the question index; the client ignores taps until the server acknowledges, and the server rejects stale indexes. Buttons don't flicker/disable between questions.
- [x] Expiry: final-question controls plus "No question was underway — finish without a final answer"; then results and manual "Next participant".
- [x] Phones passive: who's in the chair, subject, clock, counters, results, leaderboard position. No controls, no question data.

## §6 Guest turn and private import
- [x] No special host role: Arron hands his host phone to Alise; the host panel shows a "Hand this phone to Alise" reminder on the guest's turn.
- [x] Private Arsenal bank import — two ways, both validated (exactly 30; each needs id, question, answer; optional "accept" list; duplicate ids, empty fields and bad JSON rejected with specific errors):
  - Host panel → **Scores, devices & recovery → Private Arsenal bank → Import** (paste JSON or choose the file).
  - Laptop terminal: `npm run import:arsenal -- path/to/arsenal.json`.
  - Saved to `data/private/guest-bank.json` (git-ignored). Example format: `docs/games/07-arsenal-bank.example.json`.
- [x] Live show uses the private bank if imported, otherwise the DUMMY bank (host warned). **Rehearsal always uses the DUMMY bank.** The bank is never in TV/phone payloads, repository fixtures or rehearsal state.
- [?] Real Arsenal bank: pending (to be prepared and imported by Alise). Honour system — Arron agrees not to look.

## §7 Content
- [x] Friends, KUWTK and Victorious banks: all 90 approved questions loaded verbatim in approved order (unit test pins order and samples, including ‘You're doing amazing, sweetie’, "A $100 bill" and "Ke$ha"). Answers stored exactly as approved, including "(accept …)" notes.
- [?] Independent factual QA outstanding for all three banks (see "Content flags").
- [?] Private Arsenal bank and physical rehearsal outstanding before the live show.

## §8 Engineering
- [x] Persists participants, order, active participant, question index, deadline, counts, history and pending-final state (expiry is derived, so it survives restarts exactly). Server restart mid-turn verified (Chromium + WebKit): clock never restarts, question and counters restored.
- [x] Exactly-once scoring (`specialist-round:<pid>:<qid>` ledger keys); guest never in the ledger.
- [x] Rehearsal isolation: separate state and ledger; dummy guest bank.
- [x] Host-controlled progression with Game 06 parked: after Game 05 the TV shows "Next up: Jeopardy — coming soon" and the host taps **Skip Jeopardy (parked)** to reach Game 07. Nothing renumbered; Jeopardy untouched.

## Content flags (for the independent QA pass — nothing changed)
- KUWTK Q02 and Q22 are both about Kim's lost diamond earring (what / where). Not a spoiler, but the same storyline twice.
- KUWTK Q13 answer "KHLO-C-D": spelling/stylisation worth confirming; the host should accept the obvious spoken form.
- KUWTK Q18 "Jam (Turn It Up)": the host will likely want to accept "Jam".
- Victorious Q12 "original principal… Eikner": the word "original" implies a later principal; worth confirming the intended wording.
- Victorious Q24 (cane in stage-fighting class) and KUWTK Q08 (pig/chicken) are specific scene details I can't confirm from memory; include them in the factual QA.

## Whole-show scoring amendment (7 Dec 2026)
> Approved in `docs/10-whole-show.md` §11, superseding the point values above where they conflict. Mechanics otherwise unchanged.
- [x] 5 points per correct; incorrect/pass 0 (`settings.pointsPerCorrect`).
- [x] Stacking milestones when the correct count reaches 10/15/20/25/30: +10/+15/+20/+25/+30 (`settings.milestones`), awarded with the judgement that reaches them (ledger key `…:milestone:<n>`, exactly once; undo removes it).
- [x] Perfect Round **amended**: +10 (`settings.perfectRoundBonus`) when the turn ends with ≥1 correct and **no incorrect answers or passes** (previously passes were allowed); key `…:perfect`. The PERFECT ROUND achievement follows the same rule; CLEAN SWEEP stays cosmetic. 30/30 = 260.
- [x] Short non-blocking TV milestone banner (corner) + cue; results show the breakdown (n × 5 + bonuses). Leaderboard ranks by points. Guest computed the same way, never in the ledger.
- [x] Rules text on the intro updated.

### Phase 2 (8 Dec 2026)
- [x] Opens with a title sequence → host-stepped native animated demo (dummy content, approved points) → ready card (`src/client/games/demos/demos.tsx`; see `docs/11-phase-2.md`). After the game's own recap the host presses **ROUND COMPLETE** → results hold → reveal.
- [x] Genuine statistics recorded via `ctx.track` where applicable (graded answers, passes, accepted buzzes, steals) for the awards and retrospective; undone with the host action that created them.
- [~] Not yet seen on the physical TV/iPad/phones.

### Final gameplay (12 Dec 2026) — supersedes the guest/leaderboard rules above where they conflict
- [x] Order by a server-decided wheel (no manual pick on the desk); the Host is never on it.
- [x] Back Your Boy / Calling Bullshit before each contestant turn (15+ correct; ±20; private until the Host's reveal; the Host starts the clock).
- [x] The Host's Arsenal turn is a concealed SURPRISE after the three contestants: Alise reads his questions on her phone (not the host panel any more), +20 to each contestant whose performance beats his. He is never a round participant, never on the leaderboard, never award-eligible.
- [x] Real Arsenal bank imported locally (git-ignored, never printed).
- See `docs/29-final-gameplay.md`. Not yet seen on the physical devices.
