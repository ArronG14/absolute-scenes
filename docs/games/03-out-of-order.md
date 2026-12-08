# Questionable Behaviour — Game 03: Out of Order

## 2026 edition \| Implementation specification

# 1\. Scope and rules

Five sets of five unique events from 2026, mixing news, sport, celebrity, internet culture, entertainment and family milestones. Three individual contestants arrange each set earliest to latest within 60 seconds. Each event must occupy exactly one position. No dates or correct order are disclosed before reveal. Estimated duration 10–12 minutes. Mechanics agreed; content dates marked provisional where not independently checked.

# 2\. Television display and animation

Use playful broadcast graphics, cream background, bold typography and five contrasting flat-colour event cards. Show game title, set number out of five and instruction: Arrange these events from earliest to latest. Host starts set; cards enter in authored shuffled order, then the 60-second countdown and phone interaction begin together. Display locked-in status without revealing orders. On all three submissions or deadline, stop countdown automatically. Animate cards smoothly into chronological order using stable event IDs; reveal dates one by one with short sound cues. Show all three contestants in their chosen colours with correct-position count, base points, bonus and total earned. Perfect order gets a distinctive celebratory animation, sound and PERFECT TIMELINE\! \+10 POINTS. Support multiple perfect players. Keep results visible until host advances. No cumulative leaderboard requirement here; defer global presentation. Respect reduced-motion settings; animation must not control scoring.

# 3\. Contestant phone

Show same five events in the same initial order as TV, numbered 1–5, earliest to latest. Drag and drop with touch-friendly handles; provide up/down controls as accessible fallback. Reorder freely before Lock in timeline. Submit full permutation; server acknowledges and locks it. Show remaining time and waiting state. At deadline auto-submit latest server-acknowledged order, including initial order if untouched. After reveal show submitted order with green/red indicators for exact positions, correct timeline and dates, base points and bonus. Reconnect restores current order, deadline and locked status.

# 4\. Host master controls

Private preview includes all five events, shuffled order, chronological answer, dates, source links and verification status. Start set, view timer and three submission statuses, optionally inspect submitted orders privately, manually advance after automatic reveal. No manual grading required. Reuse shared pause/resume and recovery controls where available; do not introduce unapproved global powers. Prevent accidental double advance and duplicate scoring.

# 5\. Scoring

Exact position only: 0 correct \= 0; 1 \= 1; 2 \= 2; 3 \= 4 (one bonus); 5 \= 10 (five base plus five bonus). Four correct positions cannot occur with a valid permutation. Perfect bonus replaces rather than stacks with three-correct bonus. Maximum 10 per set, 50 across game. Award automatically exactly once per player per set. Store base and bonus separately in ledger. No speed bonus or penalty. Global balancing remains separate.

# 6\. Server and acceptance criteria

Reuse local Node/TypeScript WebSocket server and existing session, identity, colour, timer and scoring infrastructure. Authoritative phases: preview, active, reveal, results, complete. Server owns deadline and validates each order as a permutation of the five event IDs, rejects stale set IDs and changes after lock/deadline. Persist latest accepted draft and lock state; atomic deadline/all-locked transition and idempotent ledger entries. Never send correct dates/order or private host content to contestant or display clients before reveal. Reconnect and refresh restore authoritative phase and results; no replayed points. Test all five possible scores, invalid permutations, simultaneous locks, timeout with untouched order, reconnect during active/reveal, multiple perfect players, manual next, reduced motion and mobile touch reorder. Implementation status: not implemented/verified in this document.

# 7\. Content bank — authored display order and private answer key

All 25 selections approved by host. The following five sets are deliberately mixed, not category rounds. Dates below are working anchors unless explicitly sourced; verify every provisional anchor before live use. Viral events use approximate month of mainstream popularity, not original release; avoid overlapping date windows within a set. Family dates supplied by host. No silent substitutions. Approved replacements: remove McDonald’s CEO, Artemis II and Fruit Love Island; add Swatch launch chaos, Clavicular/looksmaxxing and Savvy’s Slap Me Again. Reserve further viral moments for Jeopardy’s social media category. Across the show, avoid repeated events or answers and questions that disclose later answers.

## Set 1

Display: A GTA VI finally comes out; B Punch the monkey goes viral with his cuddly orangutan; C Kevin’s big birthday party; D Justin Bieber sings along to his old YouTube videos at Coachella; E Millions receive an emergency wildfire alert in England and Wales.  
Answer: B (February, provisional), D (11 April, provisional), C (6 June, host confirmed), E (14 August, verified ITV), A (19 November, provisional).  
Source: https\://www\.itv.com/news/2026-08-14/britain-is-a-tinderbox-burnham-sets-out-plan-to-battle-wildfires

## Set 2

Display: A Apple announces the foldable iPhone Duo; B Arsenal win the Premier League after 22 years; C Brooklyn Beckham publicly addresses his family feud; D Toy Story 5 hits cinemas; E Savvy’s Slap Me Again goes viral.  
Answer: C (January, provisional), B (May, provisional), D (June, provisional), E (August, provisional viral period), A (9 September, previously recorded; recheck source).  
Source: https\://www\.macrumors.com/2026/09/09/apple-september-2026-event-recap/

## Set 3

Display: A Spotify Wrapped drops; B Clavicular and looksmaxxing go viral; C Harry Kane wins the Ballon d’Or; D Swatch × Audemars Piguet launch causes queue chaos; E The FIFA World Cup kicks off.  
Working answer: B (early 2026, viral anchor pending), D (16 May, verified launch date), E (11 June, provisional), C (26 October, provisional), A (2 December, provisional). Swatch source: https\://www\.swatchgroup.com/en/services/archive/2026/audemars-piguet-swatch ; queue chaos: https\://www\.reuters.com/business/swatchs-royal-pop-launch-triggers-consumer-frenzy-resale-prices-soar-2026-05-18/ . Confirm Clavicular anchor before live use.

## Set 4

Display: A Alise turns 30; B A total solar eclipse crosses parts of Europe; C Bad Bunny performs at the Super Bowl halftime show; D Andy Burnham becomes Prime Minister; E Sabastian Sawe runs the London Marathon in under two hours.  
Answer: C (8 February, provisional), E (26 April, provisional), D (20 July, verified GOV.UK), B (12 August, provisional), A (24 October, host confirmed).  
Source: https\://www\.gov.uk/government/ministers/prime-minister

## Set 5

Display: A Robert Pattinson is announced as James Bond; B Dave and Tems’ Raindance goes viral; C Spider-Man: Brand New Day hits cinemas; D A major batch of Epstein files is released; E Du Bist Gut Genug (Doobie Scoot Canoe) goes viral.  
Answer key BLOCKED pending verification of the specific Epstein release, Raindance viral period and Du Bist Gut Genug viral period. Working dates: D January (provisional), B early 2026 (provisional), C July (provisional), E summer (provisional), A 16 November (verified). Do not use this set live until non-overlapping date anchors are established; swap events between sets if needed while retaining all 25\.  
Source: https\://www\.aboutamazon.com/news/entertainment/james-bond-robert-pattinson-cast-amazon-mgm-film

# 8\. Remaining decisions and release gate

Verify remaining dates and source links; specify UK cinema release dates, exact public announcement or event dates, and defensible month-level viral anchors. Sets 2 and 3 require verification of the new viral anchors; Set 5 requires ordering resolution. Previously recorded source links and dates also require final checking. Final art, audio assets, animation timings and global scoreboard balancing are deferred. Default decisions introduced in this spec: same initial order across devices, latest acknowledged draft at timeout, accessible reorder buttons, non-stacking bonus and stable authored shuffle. No implementation claims.  

---

# Implementation status (living section — maintained by development)

> Everything above this line is the original agreed specification, preserved verbatim.
> Legend: `[ ]` not implemented · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests · `[?]` outstanding decision/dependency · `[D]` deferred.
> **Not yet tested on physical phones or the real TV.** Drag-and-drop was tested with real pointer drags in Chromium and WebKit (Playwright) — not on a physical touchscreen.
> Code: `src/engine/games/outOfOrder/`, `src/client/games/outOfOrder/`. Content: `content/games/03-out-of-order.json`. Tests: `tests/unit/outOfOrder.test.ts`, `tests/e2e/game03.spec.ts`, `tests/e2e/mobile.spec.ts`, `tests/e2e/show.spec.ts`.
> Note: the running order previously listed Game 03 as "Before or After"; **Out of Order is confirmed as the correct name** (7 Dec 2026; lineup id `out-of-order`).

## §1–2 Rules and TV
- [x] Five sets of five unique events; arrange earliest → latest within 60 s; each event exactly one position.
- [x] No dates or correct order disclosed before reveal (stripped from TV and phone payloads; verified).
- [x] Game title, set n/5 and instruction shown; host starts each set.
- [x] Cards enter in the authored shuffled order, then the 60 s countdown and phone interaction begin together (server `opensAt` after a configurable entrance, 1.6 s).
- [x] Locked-in status shown without revealing orders.
- [x] Countdown stops automatically on all three submissions or the deadline.
- [x] Cards animate into chronological order using stable event IDs (each card lifts and travels to its slot in turn), then dates are rubber-stamped one by one with sound cues.
- [x] All three contestants shown in their colours with correct-position count, base, bonus and total.
- [x] Perfect order: PERFECT TIMELINE! +10 celebration with name, colour and points; multiple perfect players each get a banner (verified with two simultaneous).
- [x] Results stay until the host advances; no cumulative leaderboard on screen.
- [x] Reduced-motion respected (global `MotionConfig reducedMotion="user"`); animations never affect scoring.

## §3 Phone
- [x] Same five events in the same initial order as the TV, positions numbered 1–5 (earliest → latest).
- [x] Drag and drop via touch-friendly handles (motion `Reorder` with drag handles; long text supported); ▲/▼ buttons as the accessible fallback.
- [x] Full permutation submitted on Lock in; server acknowledges and locks.
- [x] Remaining time and waiting state.
- [x] Deadline auto-submits the latest server-acknowledged order, including the untouched initial order.
- [x] After reveal: submitted order with green/red per position, correct timeline with dates, base and bonus.
- [x] Reconnect/refresh restores current order, deadline and locked status (verified by page reload mid-set).

## §4 Host
- [x] Private preview: events, shuffled order, chronological answer, dates, date status, source links, notes; BLOCKED warning for set 5.
- [x] Start set, timer, submission statuses, private view of locked orders, manual advance after the automatic reveal.
- [x] Double advance and duplicate scoring prevented (stale `from` cursor rejected; idempotent ledger keys).

## §5 Scoring (locked)
- [x] 0→0, 1→1, 2→2, 3→4 (3 + 1 bonus), 5→10 (5 + 5); 4 impossible (proved exhaustively in unit tests); perfect bonus replaces the three-correct bonus.
- [x] Awarded automatically exactly once per player per set; base and bonus stored as separate ledger entries.
- [x] No speed bonus or penalty.

## §6 Server / acceptance
- [x] Phases preview (`ready`) → active (`open`) → reveal/results (`revealed`) → complete.
- [x] Permutation validation, stale set IDs rejected, no changes after lock/deadline.
- [x] Draft and lock state persisted; atomic deadline/all-locked transition; idempotent ledger.
- [x] Tested: all five possible scores, invalid permutations, timeout with untouched order, reconnect during active and results, multiple perfect players, manual next, mobile reorder (drag + buttons).
- [~] Simultaneous locks: covered by serial server processing and unit tests; the e2e locks are near-simultaneous but sequential clicks.

## §7–8 Content and release gate
- [x] All 25 approved selections loaded with authored display order and working answer key; no substitutions.
- [?] **Dates are working anchors, not verified** (per-event `dateStatus`: verified / host-confirmed / provisional / pending / recheck). Set 2 and 3 viral anchors need verification; the iPhone date needs rechecking.
- [?] **Set 5 answer key BLOCKED** (`status: "blocked"`, shown as a warning on the host panel). It is playable in development but must not be used live until non-overlapping anchors are agreed.
- [?] UK cinema release dates and exact announcement dates to be confirmed.
- [D] Final art, audio, animation timings and global balancing.

## Visual identity (as built)
Scrapbook timeline on warm cream graph paper: five thick-bordered playing cards in coral, mustard, muted blue, mint and lavender, each with its letter disc, slightly tilted like real cards; a timeline arrow with numbered position discs (EARLIEST → LATEST); SET n/5 on a tilted mustard tag. Signature reveal: cards lift and travel one at a time into chronological order, the position discs pop, then red date stamps thud onto each card. Intro: five cards fanned out of order (3 1 5 2 4).

### Phase 2 (8 Dec 2026)
- [x] Opens with a title sequence → host-stepped native animated demo (dummy content, approved points) → ready card (`src/client/games/demos/demos.tsx`; see `docs/11-phase-2.md`). After the game's own recap the host presses **ROUND COMPLETE** → results hold → reveal.
- [x] Genuine statistics recorded via `ctx.track` where applicable (graded answers, passes, accepted buzzes, steals) for the awards and retrospective; undone with the host action that created them.
- [~] Not yet seen on the physical TV/iPad/phones.
