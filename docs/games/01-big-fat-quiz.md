# Questionable Behaviour

## Game 01 — The Big Fat Quiz of 2026 \| Mechanics specification \| 6 December 2026

# 1\. Scope and opening experience

Status: core game mechanics locked. Scoring values and show-wide mechanics are deliberately deferred. This is the opening game of a nine-game show for three individual contestants and one host.  
The laptop casts a dedicated presentation view to the TV. Initially it displays only a custom QR code. Contestants scan it, enter their names and choose unique colours. The host sees joining status on a private phone admin panel. Once all three have joined, the host manually starts the main trailer. Each game has a branded introduction/rules placeholder that can later be replaced with a mini-trailer. The host starts the game after the introduction.

# 2\. Round structure

Stage 1: Fastest Finger First — 5 questions.  
Stage 2: Typed Answers — 5 questions.  
Stage 3: Multiple Choice — 5 questions.  
Stage 4: True or False — 5 questions.  
Total: 20 questions about memorable events of 2026\. The four stages teach the core phone interactions naturally. Each stage has a short introduction.

# 3\. Shared interface behaviour

TV: theatrical question presentation, word-by-word reveal, contestant names and colours, submission status, results, points gained and transitions. Never expose private answers before the host reveals them.  
Host phone: always shows the complete question and correct answer before starting it; no progressive text animation. Controls are contextual. Host manually starts questions, judges verbal and typed answers, triggers reveals and advances. The app must not automatically advance to the next question.  
Contestant phones: automatically switch between buzzer, text input and answer buttons according to the current stage. Show whether input is available, locked, or awaiting reveal. Contestants retain their chosen identity and colour throughout.

# 4\. Stage 1 — Fastest Finger First

Ready: host sees the full question and answer. All buzzers disabled until Start Question.  
Live: Start Question activates all eligible buzzers immediately and starts automatic word-by-word question reveal on the TV. Host reads aloud at approximately the reveal pace. Configurable reveal speed is a proposed implementation default; speech recognition is not required.  
Buzz: first valid press wins. The server atomically accepts one press and rejects all others, including near-simultaneous or repeated presses. All phones lock immediately on receipt of authoritative state. Freeze the question reveal at its current word; host stops reading immediately. TV flashes the winner’s name and chosen colour, with a buzzer sound. Contestant answers verbally based only on what has been revealed.  
Correct: host taps Correct. TV displays a large animated CORRECT in green with a sound effect; reveal the full question and award the configured points once. Host can then advance.  
Incorrect: host taps Incorrect. TV displays a large animated INCORRECT in red with a sound effect. Exclude that contestant from this question. All buzzers remain locked until the host explicitly taps Activate Steal. Remaining eligible contestants can then buzz; resume the word reveal where it froze. Repeat judgement and steal sequence as necessary. Never automatically reactivate buzzers.  
If everyone is incorrect, reveal the correct answer and award no standard points. Host advances manually. Reset all eligibility and buzzer state for the next question. No fixed verbal answer timer has been agreed.

# 5\. Stage 2 — Typed Answers

Start Question: TV begins progressive word reveal; all contestant text inputs activate immediately and a shared 30-second countdown begins. Contestants can edit their answer until Lock In or timeout. Lock In is final.  
TV shows each contestant’s submission status, not their answer. Host receives locked answers as they arrive, alongside the official answer, and marks each Correct or Incorrect privately. Host may change grading before reveal. All three locked submissions stop the timer early; host panel indicates completion. At timeout, proposed behaviour is to lock any current draft and mark empty answers incorrect; implementation must synchronise drafts reliably to support this. Proposed host control: End Submissions Early.  
Reveal becomes available only after submissions are closed and all answers graded. One host action reveals all three answers together with correctness indicators, points gained and official correct answer. Use quick staggered animations (approximately three seconds proposed), not separate host actions. Contestant phones show personal result. Host manually advances.

# 6\. Stage 3 — Multiple Choice

Five questions, four options labelled A, B, C and D. TV progressively reveals the question, then displays options. Proposed default: options and a 15-second countdown activate once the question reveal finishes. Contestants select an option and lock it in; selection can change before lock or timeout. Server automatically grades against the configured correct option. No manual grading needed. Host sees full question, options, answer and submission status privately.  
When all contestants lock in or the timer expires, submissions close. Host triggers a single reveal showing each answer, correct/incorrect status, correct option and points gained. Host advances manually.

# 7\. Stage 4 — True or False

Five statements. Same lifecycle as Multiple Choice, with True and False buttons instead of A–D. Proposed default: 10-second timer starting after statement reveal. Automatic grading. Host-controlled reveal displays all answers, correctness, official answer and points gained. Host manually advances.

# 8\. Implementation safeguards and acceptance criteria

Proposed technical safeguards: use authoritative shared session state, question IDs and server-side deadlines; reject stale or duplicate actions. Prevent double scoring when host actions are retried. Never send correct answers or other contestants’ private submissions to contestant clients before reveal. Reconnecting clients should restore current state and their locked submission. Handle unanswered multiple-choice/true-or-false questions as incorrect; whether an unconfirmed selection auto-locks at timeout remains to be confirmed (recommended: auto-lock current selection).  
Acceptance checks: exactly one buzzer winner under concurrent presses; early buzz freezes the question; incorrect answers never automatically reopen buzzers; excluded contestants cannot steal; next question resets eligibility; typed inputs open immediately; 30-second deadline closes input; grading can occur as answers arrive; reveal waits for all grades; automatic marking works for both selection formats; points appear only on the public reveal or correct buzzer judgement; no question advances without host action.

# 9\. Deferred decisions and enhancements

Global scoring values, bonus points, deductions, comeback mechanics, contestant powers, leaderboard timing, universal recovery controls and final visual/audio design will be specified after all nine games. Do not hard-code proposed point values. The 15/10-second selection timers and timeout handling are configurable proposed defaults, not immutable rules. Actual question content and factual verification are a separate task.  
Optional enhancement only after the core app is complete: synchronise TV light bars with contestant colours and green/red judgement animations. No external lighting dependency for the initial build. Trailer production and replacement of introduction placeholders are also separate from core mechanics.  

10\. LOCKED QUESTION BANK — 7 December 2026  
Approved final question bank; source-backed recheck completed 8 December 2026\. See source register below. Preserve the existing four stages of five questions, 10 points per correct answer under the newer whole-show rules, and host-controlled progression. No additional media required by the questions. The two secret Diplomatic Immunity opportunities remain typed question 3 (08) and multiple-choice question 4 (14). Never expose immunity placement or answers before the appropriate reveal.  
STAGE 1 — Fastest Finger First  
01\. Which celebrity son kicked off 2026 by publicly exposing his feud with his famous parents?  
Answer: Brooklyn Beckham.  
02\. What was the name of the baby monkey that went viral after being seen clinging to a cuddly toy?  
Answer: Punch.  
03\. Which Puerto Rican artist took home Album of the Year at the 2026 Grammy Awards?  
Answer: Bad Bunny.  
04\. Which legendary singer had his life portrayed on the big screen by his own nephew in 2026?  
Answer: Michael Jackson.  
05\. After more than a decade of waiting, which video game franchise finally released its sixth numbered instalment in November?  
Answer: Grand Theft Auto (accept GTA VI or GTA).  
STAGE 2 — Typed Answers  
06\. Which country won the 2026 FIFA World Cup?  
Answer: Spain.  
07\. Which British singer won the most awards at the 2026 BRIT Awards?  
Answer: Olivia Dean.  
08\. Who officiated Taylor Swift and Travis Kelce's wedding in July 2026?  
Answer: Adam Sandler. Secret immunity opportunity.  
09\. Which everyday dairy product inspired a viral stick-shaped squishy stress-relief toy in 2026?  
Answer: Butter.  
10\. Which pop star went viral for using a laptop during his Coachella performance?  
Answer: Justin Bieber.  
STAGE 3 — Multiple Choice  
11\. How many years had Arsenal gone without winning the Premier League before their 2026 triumph?  
A. 18 years; B. 20 years; C. 22 years; D. 24 years. Answer: C.  
12\. One of TikTok's biggest interactive trends of 2026 involved finding increasingly creative ways to kill which insect?  
A. Cockroach; B. Mosquito; C. Wasp; D. Fly. Answer: B.  
13\. Which 2015 song experienced a huge resurgence thanks to Zara Larsson's viral onstage dance?  
A. Never Forget You; B. Lush Life; C. Ain't My Fault; D. Symphony. Answer: B.  
14\. In September's viral ancestor photo prank, whose existing photograph did people give a vintage makeover and send to their parents, pretending it showed a long-lost relative?  
A. A celebrity; B. Their next-door neighbour; C. A waxwork; D. Their own partner. Answer: A. Secret immunity opportunity.  
15\. Which of these artists performed at the 2026 World Cup final half-time show?  
A. Taylor Swift; B. Justin Bieber; C. Drake; D. Beyoncé. Answer: B.  
STAGE 4 — True or False  
16\. NASA successfully landed astronauts on the Moon in April 2026\.  
Answer: False — Artemis II flew around the Moon without landing.  
17\. A couple actually got married during Bad Bunny's Super Bowl half-time performance.  
Answer: True — a genuine wedding.  
18\. Taylor Swift and Travis Kelce got married at Wembley Stadium.  
Answer: False — they married at Madison Square Garden in New York.  
19\. According to TikTok's 2026 annual review, the most-liked TikTok video in the US was filmed through an aeroplane window.  
Answer: True — it showed the Artemis II launch. Source: TikTok's US annual review, 4 December 2026\.  
20\. A runner completed the 2026 London Marathon in under two hours.  
Answer: True — Sabastian Sawe, 1:59:30.  
FINAL VERIFICATION AND INTEGRATION GATE  
Final bank approved for Phase 2.1 integration. Source-backed recheck and wording amendments completed 8 December. Q08 and Q14 retain secret immunity. True/False answers: False, True, False, True, True. Preserve existing mechanics, manual marking and 10 points per correct answer. No further creative approval required.

8 DECEMBER 2026 — CONTENT STATUS  
Final bank approved for Phase 2.1 integration. Source-backed recheck and wording amendments completed 8 December. Q08 and Q14 retain secret immunity. True/False answers: False, True, False, True, True. Preserve existing mechanics, manual marking and 10 points per correct answer. No further creative approval required.

SOURCE REGISTER — 8 DECEMBER 2026  
All 20 answers supported by retrieved web source extracts; source URLs retained for host reference. Q14 has weaker trade-publication evidence than official results but specifically identifies the celebrity-photo version of the trend. No outstanding question selection or factual research blocker. Keep URLs and answer keys host-private.  
01 Brooklyn Beckham — Sky News: https\://news.sky.com/story/in-full-brooklyn-beckhams-explosive-statement-addressing-family-rift-13496601  
02 Punch — AP: https\://apnews.com/article/7911e0597837b97199a810601f91c35d  
03 Bad Bunny — Grammy: https\://www\.grammy.com/news/2026-grammys-nominations-full-winners-nominees-list/  
04 Michael Jackson — TikTok UK annual review: https\://newsroom.tiktok.com/year-on-tiktok-2026-the-moments-we-already-miss?lang=en-GB  
05 GTA VI — Rockstar: https\://www\.rockstargames.com/newswire/article/39akk424a9oo53/grand-theft-auto-vi-now-available  
06 Spain — FIFA: https\://inside.fifa.com/organisation/news/spain-crowned-world-cup-2026-champions-new-york-new-jersey  
07 Olivia Dean — BRIT Awards: https\://www\.brits.co.uk/news/2026/the-brit-awards-2026-winners/  
08 Adam Sandler — AP: https\://apnews.com/article/09fe20408ed795a47aeb600cc4adf2e8  
09 Butter — Scientific American: https\://www\.scientificamerican.com/article/squishies-are-everywhere-but-what-are-they-made-of-are-they-safe/  
10 Justin Bieber — LA Times: https\://www\.latimes.com/entertainment-arts/music/story/2026-04-12/coachella-justin-bieber-review  
11 22 years — Premier League: https\://www\.premierleague.com/en/news/4662306/arsenal-win-2025-26-premier-league-title  
12 Mosquito — TikTok UK: https\://newsroom.tiktok.com/year-on-tiktok-2026-the-moments-we-already-miss?lang=en-GB  
13 Lush Life — Sony Music: https\://www\.sonymusic.eu/sony-music-presents-zara-larsson-with-a-diamond-award-for-lush-life-at-the-superbloom-festival-in-munich/  
14 Celebrity — New Engen: https\://newengen.com/insights/september-tiktok-trends/  
15 Justin Bieber — FIFA: https\://www\.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/best-of-closing-ceremony-halftime-show  
16 False — NASA: https\://www\.nasa.gov/mission/artemis-ii/  
17 True — AP: https\://apnews.com/article/2c3e605f21ffc2dd15d71a8322c167b6  
18 False — AP: https\://apnews.com/article/09fe20408ed795a47aeb600cc4adf2e8  
19 True — TikTok US: https\://newsroom.tiktok.com/the-year-on-tiktok-2026-the-moments-we-already-miss?lang=en\&preview=true  
20 True — World Athletics: https\://worldathletics.org/competitions/world-athletics-label-road-races/news/sawe-two-hour-assefa-world-record-london-marathon  

---

# Implementation status (living section — maintained by development)

> Everything above this line is the original agreed specification, preserved verbatim.
> Statuses below track the implementation. Legend:
>
> - `[ ]` not implemented
> - `[~]` implemented, awaiting verification
> - `[x]` implemented and verified by automated tests (unit and/or 5-browser Playwright)
> - `[?]` outstanding decision / dependency
> - `[D]` deferred by agreement
>
> **Physical-device testing has not happened yet.** `[x]` means verified in automated
> browsers (Chromium, separate contexts) on one machine — not on real phones/TV.
> Code: engine `src/engine/games/bigFatQuiz/`, UI `src/client/games/bigFatQuiz/`,
> content `content/games/01-big-fat-quiz.json`. Tests: `tests/unit/bigFatQuiz.test.ts`,
> `tests/e2e/game01.spec.ts`, `tests/e2e/reliability.spec.ts`.

## §1 Scope and opening experience
- [x] Laptop casts a dedicated TV presentation view (`/tv`, fixed 1920×1080 canvas scaled to any screen).
- [x] TV initially displays a custom QR code (styled dots/finders, LAN address, never localhost). *Interpretation: the show name/edition also appear small beside the QR — see Discrepancies #5.*
- [x] Contestants scan, enter names and choose unique colours (enforced server-side, atomically).
- [x] Host sees joining status privately on the phone admin panel.
- [x] Host manually starts the main trailer once all three have joined; never automatic.
- [x] Branded per-game introduction/rules placeholder (replaceable later); host starts the game after it.
- [D] Trailer production / mini-trailers (placeholders in place).

## §2 Round structure
- [x] Stage 1 Fastest Finger First — 5 questions.
- [x] Stage 2 Typed Answers — 5 questions.
- [x] Stage 3 Multiple Choice — 5 questions.
- [x] Stage 4 True or False — 5 questions.
- [x] 20 questions total; each stage has a short introduction screen.
- [?] Production questions about 2026 (placeholders labelled `PLACEHOLDER n` in content JSON). Content + fact-checking is a separate task.

## §3 Shared interface behaviour
- [x] TV: theatrical presentation, word-by-word reveal, names/colours, submission status, results, points gained, transitions.
- [x] TV never exposes private answers before the host reveals them (server-side filtered views; verified by inspecting WebSocket frames).
- [x] Host phone always shows full question + correct answer before starting, no progressive animation.
- [x] Host controls are contextual; host starts questions, judges, reveals and advances.
- [x] The app never automatically advances to the next question.
- [x] Contestant phones switch automatically between buzzer, text input and answer buttons.
- [x] Contestant phones show available / locked / awaiting-reveal states.
- [x] Contestants keep their identity and colour throughout (survives reload and network loss).

## §4 Stage 1 — Fastest Finger First
- [x] Ready: host sees full question and answer; all buzzers disabled until Start Question.
- [x] Live: Start Question activates all eligible buzzers immediately and starts the automatic word-by-word reveal on the TV.
- [x] Configurable reveal speed (proposed default 380 ms/word in content JSON). Speech recognition not used.
- [x] First valid press wins; server atomically accepts one press and rejects all others (near-simultaneous and repeated). *Verified with three simultaneous presses in separate browsers.*
- [x] All phones lock immediately on authoritative state.
- [x] Reveal freezes at its current word on buzz (server records the frozen word count).
- [x] TV flashes winner's name and colour.
- [~] Buzzer sound (synthesised placeholder; plays in code paths but has not been listened to on the TV).
- [x] Correct: large animated green CORRECT ([~] sound not yet heard on real speakers); full question revealed; configured points awarded exactly once.
- [x] Incorrect: large animated red INCORRECT ([~] sound not yet heard on real speakers); contestant excluded for this question.
- [x] **Superseded by Correction 04 (producer, 9 Dec 2026):** a wrong answer locks that contestant out of the current attempt cycle and the buzzers reopen at once for the rest (no Activate Steal on the desk); once all three have been wrong the lockouts clear and all three can buzz again. Repeats until a correct answer or the Host's Reveal answer (available at any point while live). Verified: unit tests + `game01.spec` (chromium).
- [x] Steal: remaining eligible contestants can buzz; reveal resumes from where it froze; locked-out contestants cannot buzz until the cycle clears.
- [x] Judgement/reopen sequence repeats as necessary (the old automatic reveal after the third wrong answer is gone).
- [x] Everyone incorrect: correct answer revealed automatically after the final incorrect attempt, no points. *(Decided 7 Dec 2026 — supersedes the earlier host-tap behaviour.)*
- [x] Host advances manually; eligibility and buzzer state reset for the next question.
- [?] Verbal answer timer: none agreed — none implemented.
- [x] Nobody buzzes at all: host reveals the answer manually ("Nobody's buzzing — reveal answer (no points)"). *(Confirmed 7 Dec 2026.)*

## §5 Stage 2 — Typed Answers
- [x] Start Question begins the progressive reveal; text inputs activate immediately; shared 30-second countdown (server-side deadline).
- [x] Contestants can edit until Lock In or timeout; Lock In is final.
- [x] TV shows each contestant's submission status, not their answer.
- [x] Host receives locked answers as they arrive alongside the official answer and grades privately.
- [x] Host may change grading before reveal.
- [x] All three locked submissions stop the timer early; host panel shows completion reason.
- [x] Timeout (proposed default): current drafts are locked; empty answers marked incorrect. Drafts sync to the server (debounced 250 ms) so this works reliably.
- [x] Proposed control "End Submissions Early" implemented.
- [x] Reveal available only once submissions are closed and all answers graded.
- [x] One host action reveals all answers with correctness, points gained and official answer, using quick staggered animations (~3 s).
- [x] Contestant phones show their personal result.
- [x] Host advances manually.

## §6 Stage 3 — Multiple Choice
- [x] Five questions, four options A–D.
- [x] TV progressively reveals the question, then displays options.
- [x] Proposed default: options and 15-second countdown activate when the reveal finishes (configurable).
- [x] Selection can change until lock or timeout.
- [x] Server grades automatically against the configured correct option; no manual grading.
- [x] Host privately sees full question, options, answer and submission status.
- [x] Submissions close when all lock in or the timer expires.
- [x] Single host reveal shows each answer, correctness, correct option and points gained.
- [x] Host advances manually.

## §7 Stage 4 — True or False
- [x] Five statements, same lifecycle as Multiple Choice with True/False buttons.
- [x] Proposed default 10-second timer after the statement reveal (configurable).
- [x] Automatic grading; host-controlled reveal with answers, correctness, official answer and points.
- [x] Host advances manually.

## §8 Implementation safeguards and acceptance criteria
- [x] Authoritative shared state, question IDs, server-side deadlines; stale/duplicate actions rejected.
- [x] No double scoring on retried host actions (idempotent ledger keys + state checks).
- [x] Correct answers and other contestants' submissions never sent to contestant clients before reveal.
- [x] Reconnecting clients restore current state and their locked submission (and their unlocked draft).
- [x] Unanswered multiple-choice / true-false = incorrect.
- [x] Auto-lock of an unconfirmed selection at timeout: **agreed 7 Dec 2026** (`autoLockSelectionOnTimeout: true`). Switchable in content JSON; both behaviours unit-tested.
- Acceptance checks:
  - [x] exactly one buzzer winner under concurrent presses
  - [x] early buzz freezes the question
  - [x] incorrect answers never automatically reopen buzzers
  - [x] excluded contestants cannot steal
  - [x] next question resets eligibility
  - [x] typed inputs open immediately
  - [x] 30-second deadline closes input (unit-tested at 30 s; e2e uses shortened test timings)
  - [x] grading can occur as answers arrive
  - [x] reveal waits for all grades
  - [x] automatic marking works for both selection formats
  - [x] points appear only on the public reveal or correct buzzer judgement
  - [x] no question advances without host action

## §9 Deferred decisions and enhancements
- [D] Global scoring values, bonus points, deductions, comeback mechanics, contestant powers, leaderboard timing. *Placeholder 10 points per correct answer lives in content JSON — not agreed.*
- [x] Undo for accidental host grading (added 7 Dec 2026) — see "Batch 02 updates" below. Other universal recovery controls remain [D] deferred.
- [D] Final visual/audio design (synthesised placeholder sounds; visual foundation in place).
- [x] 15/10-second timers and timeout handling are configurable, not hard-coded.
- [?] Actual question content and fact verification (separate task).
- [D] TV light bars synced to contestant colours (optional enhancement, not started).
- [D] Trailer production and replacing intro placeholders.

## Discrepancies, interpretations and gaps (please confirm)
1. ~~Nobody buzzes in FFF.~~ **Resolved 7 Dec 2026:** keep the manual host reveal.
2. ~~Everyone incorrect in FFF.~~ **Resolved 7 Dec 2026:** answer now revealed automatically after the final incorrect attempt.
3. **FFF correct.** Spec says reveal the full question; the TV also shows the official answer banner.
4. **Phones never show FFF question text** (contestants watch the TV), so nobody can read ahead. Multiple-choice options appear on phones only once the TV shows them.
5. **TV lobby** shows the QR plus a small show name/edition. Spec says "only a custom QR code"; no join status is shown on the TV.
6. **Running totals are not shown on the TV** (leaderboard timing is deferred). Host sees totals privately. Flag: `SHOW_CONFIG.showRunningTotalsOnTv`.
7. **Typed drafts are hidden from the host**; host sees "typing…" then the locked answer.
8. **Empty Lock In** is allowed and auto-marked incorrect.
9. **No End Submissions Early for MC/TF** (spec proposes it for typed only).
10. **Options open one word-interval after the reveal ends** (a beat for the last word to land).
11. **TV requires the host PIN once**, so the full FFF question text never reaches a device a contestant could open.
12. **Seat release** (new, reconnection recovery): host can release a seat so a contestant who loses their phone rejoins from another device with points kept; the old device is signed out.
13. ~~Host mis-tap protection.~~ **Resolved 7 Dec 2026:** one-step undo of the latest grading decision (see below).

## Batch 02 updates (7 December 2026)

Decisions from the producer after manually playing Game 01 (all `[x]` = verified by automated tests; physical devices still untested):

- [x] **Nobody buzzes:** manual answer reveal retained.
- [x] **Everyone incorrect:** the final incorrect judgement reveals the answer automatically (TV plays INCORRECT, then the answer banner). The host still advances manually.
- [x] **MC / TF timeout:** an unconfirmed selection is submitted automatically.
- [x] **Undo accidental grading** — host sees "↶ Undo: Marked Alice correct" (etc.) under the main controls:
  - Undoable actions: FFF Correct / Incorrect (including the final incorrect that auto-reveals), FFF "reveal answer (no points)", and the typed-answers Reveal (so grades can be corrected and re-revealed).
  - Undo restores the exact game state from before the action (buzzer winner, eligibility, attempts, reveal position) and removes the ledger entries that action created. Scores can never be double-counted or left orphaned.
  - **Limitation (by design):** only the most recent grading action, and only while nothing else has happened since. Activating a steal, a contestant buzzing/answering, a timer closing, or advancing the question makes undo unavailable, because reversing an earlier decision after later gameplay cannot be done safely. The server rejects stale undo requests (revision check), so a double-tap or a delayed request can never apply twice.
  - MC/TF are graded automatically, so there's nothing to undo there.
- Placeholder questions and placeholder points (10 per correct answer) are unchanged — final content and scoring are still outstanding. Points stay configurable until overall scoring is finalised (decision 7 Dec 2026).

### Phase 2 (8 Dec 2026)
- [x] Opens with a title sequence → host-stepped native animated demo (dummy content, approved points) → ready card (`src/client/games/demos/demos.tsx`; see `docs/11-phase-2.md`). After the game's own recap the host presses **ROUND COMPLETE** → results hold → reveal.
- [x] Genuine statistics recorded via `ctx.track` where applicable (graded answers, passes, accepted buzzes, steals) for the awards and retrospective; undone with the host action that created them.
- [~] Not yet seen on the physical TV/iPad/phones.

### Phase 2.1 (8 Dec 2026) — final bank integrated
- [x] The locked 20-question bank (§10 above, supplied verbatim) is in `content/games/01-big-fat-quiz.json` with the approved wording; MC answers C, B, B, A, B; T/F answers False, True, False, True, True. Accepted variants, T/F explanations and the source URLs are **host-only** notes (`hostNote`, stripped from TV/phone views). Formats, timings, marking and +10 per correct unchanged.
- [x] Immunity designations revalidated: `di-1` = typed Q3 (Q08, Adam Sandler), `di-2` = MC Q4 (Q14, celebrity photo prank) — start-up check reports no mismatches.
- [~] Not yet played with the real bank on the real devices.
