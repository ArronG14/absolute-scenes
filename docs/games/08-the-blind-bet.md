# 08 — The Blind Bet

## The 2026 Game Show \| Approved implementation specification \| 7 December 2026

# 1\. Scope and approved categories

Ten categories, three main contestants, one host. No 2026-only restriction. Digital private bidding replaces the previous eyes-closed mechanic. Use all ten categories in the agreed order, no reserves. The host reads the category and judges answers verbally. No partial credit or second attempt for lower bidders.  
01\. Name countries beginning with S — recognised sovereign countries.  
02\. Name London Underground stations — actual Underground stations, exclude DLR/Elizabeth-only stations.  
03\. Name chocolate bars sold in the UK — distinct bars, not different sizes of the same bar.  
04\. Name former or current Love Island UK contestants — include bombshells and Casa Amor contestants.  
05\. Name Drake songs — officially released tracks credited to Drake, including collaborations and features.  
06\. Name UK high-street clothing retailers — physical UK stores selling clothing.  
07\. Name cocktails — recognised named cocktails, not invented mixtures.  
08\. Name British slang words for money — common colloquial terms used in Britain.  
09\. Name British slang words for arse — common colloquial terms used in Britain; host discretion.  
10\. Name former or current Arsenal players — competitive senior men's first-team appearances.  
Category selections locked. Eligibility wording is an implementation default reflecting prior proposals; host retains discretion. Reference banks not yet compiled or verified.

# 2\. Private ascending bids — locked

Host reveals category simultaneously on TV, contestant phones and admin panel; current bid starts at 1\. Host manually increases by exactly one using a large \+1 control, at their own pace. Each unlocked phone shows the category, current bid, potential \+/− stake and Lock In. On lock, the bid is immutable and the phone shows only its own confirmed number and waiting state. No other contestant's bid, lock status, number of remaining players, or reveal animation is exposed before closure. TV displays category and current bid only; no player lock indicators. Host privately sees all three lock states and recorded numbers. No automatic bid escalation or bidding countdown. Once all three lock, atomically stop increments, close bidding and reveal the highest bidder's name, colour and amount on TV with a dramatic flash and sound. Do not reveal lower bids by default. If highest bid tied, reveal tied contestants and enter sudden death. Host may recover from a disconnected or nonresponsive device using an explicit private correction/administrative lock with a confirmed bid; never silently invent a bid. This recovery control is a delegated implementation default.

# 3\. Main challenge — locked

Unique highest bidder attempts to name exactly their bid number of distinct valid answers within bid × 3 seconds. Example: bid 8 \= 24 seconds. After reveal, host announces contestant, category, target and time; countdown does not begin until host taps Start Timer. TV displays contestant name/colour, category phrased with target, large countdown and stakes \+bid/−bid. No requirement to digitally count individual answers: host listens and keeps count verbally or mentally. Host may adjudicate Pass (success) or Fail during active timer or after expiry. At zero play horn, freeze at 00:00 and display awaiting host judgement; no automatic failure or score change. Pass awards full bid; Fail deducts full bid, irrespective of number achieved. Host decides whether the answer target was reached in time. Once judged, stop timer, animate outcome and score delta; hold until host manually advances. No second-highest attempt, no partial credit, no automatic next category. Lower bidders receive zero. Overall negative score policy remains global and must not be silently clamped.

# 4\. Tied highest bids — agreed sudden death

Sudden death is the actual challenge, not a qualifier. Tied highest bidders alternate naming distinct valid answers in the same category, five seconds per answer. Host chooses starting order (delegated default; rotate where practical), manually starts first turn and judges each answer. Correct advances immediately to next surviving contestant and resets five-second timer. Duplicate, invalid answer or timeout eliminates the contestant after host judgement; no re-use of answers in that sudden death. Last survivor wins \+original bid; each eliminated tied bidder loses their own original bid; non-tied players zero. No separate attempt at original target or reset of answer list. With three tied contestants, continue until one remains. At expiry freeze and allow host to judge an answer given before the horn; host may mark Fail for no answer. Suggested host controls: Valid / Eliminate, optional accepted-answer notes, safe undo, current contestant and timer. Automatic point changes only when elimination or winner is confirmed; exactly once per contestant. Starting order and expiry handling are implementation defaults, not separately approved mechanics.

# 5\. Visual identity and TV

Deep purple and gold high-stakes British game show identity within shared art direction; thick ink outlines, expressive condensed type, oversized bid numbers and hard shadows. Suggested colours purple \#29183E, gold \#F7CD68, cream \#F5ECD7. No glassmorphism, neon gradients or generic dashboard. Intro/rules placeholder, category number /10. Bid number punches up briefly on each \+1, without revealing lock status; avoid sound cues on individual locks. Highest bidder reveal uses contestant colour and dramatic name/amount flash. Challenge ready screen shows target and full timer; host starts countdown with clear cue. Final ten seconds intensify with ticking and readable warning. At zero horn, freeze timer, await host. Pass/fail judgement triggers green/red full-stake result, name and points, celebration or failure sound. Sudden death switches to two/three-player face-off, active name highlighted, five-second countdown, elimination animation, final winner/loser stakes. Respect reduced motion, audio controls and TV safe margins. No forced per-answer progress squares or blocking animations.

# 6\. Contestant phones and host admin

Phones: private bidding screen with large live number and Lock In, personal locked confirmation, then public result/challenge state; no other player status before reveal. No phone answer entry or buttons during challenge. On reconnect restore actual acknowledged bid and current phase. Host: category preview and optional searchable reference bank; Reveal Category, large \+1, private contestant status/bids, highest result, Start Timer, large Pass \+N / Fail −N (available during timer and expiry), safe undo, Next Category. Sudden death contextual controls as above. No mandatory tapping or typing individual valid answers in ordinary challenge. Reference answer search must be optional and never block grading; host may accept valid answers absent from bank. Use existing role authentication and mobile-friendly fixed controls.

# 7\. Engineering safeguards

Reuse local Node/TypeScript WebSocket server, role-filtered views, authoritative deadlines, persistent identities, score ledger and crash-safe state. Persist category ID, phase, current bid and revision, immutable per-player bids, highest/tie state, countdown deadline, sudden-death order, eliminations and ledger. Lock requests include category ID and displayed bid revision/number; accept the genuine server-issued value displayed at tap rather than silently upgrading it during concurrent \+1. Define bounded stale revision handling to prevent deliberate submission of arbitrary historical numbers; reject future, fabricated, duplicate and wrong-category requests. Serialize final lock and increment; once all lock, no further changes. Authoritative server decides expiry; host judgement remains definitive. Exactly-once signed score entries, undo last safe judgement without double awards or stale timer resurrection. Reconnect and restart restore state. Rehearsal isolated from live scores. Do not implement global powers or Jeopardy as part of this game.

# 8\. Acceptance and release gate

Test private lock status across TV/phones and raw payloads, manual increments, simultaneous last locks and increments, stale/fabricated bid rejection, immutable bids, unique winner, two/three-way ties, sudden-death eliminations and signed awards, timer not starting before host, 3× bid duration, early pass/fail, expiry without auto-deduction, post-expiry adjudication, no partial credit, no second bidder attempt, exactly-once scoring, undo, reconnect/restart and rehearsal isolation. Verify all ten categories and progression, 16:9 TV and narrow mobile screenshots, regression suite and real phones before live use. Reference banks remain outstanding; use clearly labelled dummy data in development. Design and mechanics approved; implementation not yet verified. Consolidated Claude prompt for Games 07–09 deferred until Game 09 is finalised.  

---

# Implementation status (living section — maintained by development)

> Everything above this line is the approved specification, preserved verbatim.
> Legend: `[ ]` not implemented · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests (unit + 5-browser Playwright, Chromium; WebKit for restart and 320 px layouts) · `[?]` outstanding decision/dependency · `[D]` deferred.
> **Not yet tested on physical phones or the real TV.**
> Code: `src/engine/games/blindBet/`, `src/client/games/blindBet/`, `src/client/components/RulesScreen.tsx`. Content: `content/games/08-the-blind-bet.json`. Tests: `tests/unit/blindBet.test.ts`, `tests/e2e/game08.spec.ts`, `tests/e2e/show.spec.ts`. Lineup index 7 (unchanged).

## Native rules screen (show-wide requirement, implemented for Game 08 first)
- [x] Animated native TV rules screen (`RulesScreen`, reusable): title + identity, three looping visual examples (secret bid on a phone with +1/lock, "bid 8 = 8 answers in 24 seconds" clock, ±8 stake), tie/sudden-death footnote.
- [x] Shown in the show's `gameIntro` phase, so it stays up until the host taps **Start game**; it never starts gameplay or a timer (e2e waits on it). Host panel says the rules screen is on the TV.
- [x] Reduced motion respected via the global `MotionConfig`; no sound on the rules screen.
- [ ] Other games still use their placeholder intro box (not retrofitted in this batch, as instructed).

## §1 Scope and categories
- [x] Ten categories in the agreed order, no reserves; each with prompt, target phrasing ("Name {n} …", singular for 1) and the spec's eligibility wording (shown to the host only).
- [x] Host reads and judges verbally; no partial credit, no second attempt.
- [?] **Reference banks not compiled or verified** (spec §1/§8). `reference` lists are empty and labelled "NOT COMPILED"; the host aid shows that label. No reference content was generated.

## §2 Private ascending bids (locked)
- [x] Host **Reveal category** shows it on TV, phones and host at once; bid starts at 1. Before reveal the TV/phones show only "Category N of 10".
- [x] Large **+1** (exactly one per accepted tap; a tap carries the bid it saw, so double/stale taps are refused). No automatic escalation or bidding countdown.
- [x] Phones: category, live bid, ±stake, "N answers in 3N s", **Lock in N**. Locked phone shows only its own confirmed number.
- [x] Privacy: lock status and bids exist only in the host view and the locker's own view. A lock is broadcast **only to the host and the locking phone** (no frame reaches the TV or other phones — e2e counts frames), and the state revision is hidden from non-host views so rev gaps can't hint at private locks. TV shows category + current bid only; no sound on locks.
- [x] When the last contestant locks, bidding closes atomically on the server; a racing +1 is refused ("Bidding is closed").
- [x] Reveal: "Bids are in" + drumroll → full-screen flash in the top bidder's colour with name and amount → ready screen. Lower bids are never sent to the TV or other phones.
- [x] Tie at the top: "IT'S A TIE!" with the tied names and bid → sudden death.
- [x] Host recovery lock *(delegated default)*: per-contestant "Lock for them…" with a typed bid (1 … current bid) and explicit confirm; marked "(host)"; undoable. Never invents a bid.

## §3 Main challenge (locked)
- [x] Unique top bidder; target = bid; time = bid × 3 s (`settings.secondsPerBid`).
- [x] Ready screen holds (name/colour, "Name N …", full time, ±stakes) until the host taps **Start timer**.
- [x] Countdown, final-ten-seconds ticking and red pulse, horn at zero; frozen at 0 with "TIME! AWAITING THE HOST'S VERDICT". Expiry never changes state or scores.
- [x] Large **Pass +N / Fail −N** available during the timer and after expiry. No per-answer counting.
- [x] Pass awards the full bid, Fail deducts it (not clamped); lower bidders zero; no second-bidder attempt.
- [x] Result animation (green "NAILED IT!" / red "BUST!", name, ±points); holds until **Next category**.

## §4 Sudden death (agreed)
- [x] Tied bidders alternate, 5 s per answer (`settings.suddenDeathSeconds`). Two- and three-way ties.
- [x] Starting order *(delegated default)*: tied contestants in join order, rotated by category number; host can pick who starts before the first turn. Host starts the first turn manually.
- [x] **Valid** advances immediately to the next survivor with a fresh 5 s; optional accepted-answer note (host-only list, to help spot repeats).
- [x] **Eliminate** (wrong, repeat, or timeout): eliminated contestant loses their bid at once (exactly once). *Delegated default:* after an elimination with more than one survivor left, the host taps to start the next turn (lets the elimination land).
- [x] At expiry the clock freezes and waits; host may still mark Valid (answer given before the horn) or Eliminate.
- [x] Last survivor wins +bid; non-tied players zero; no separate target attempt. Each judgement carries the turn number (stale taps refused); undo safe.

## §5 Visual identity and TV
- [x] Purple `#29183E`, gold `#F7CD68`, cream `#F5ECD7`; flat rotating sunburst, thick ink outlines, oversized gold numbers with hard shadows. Category N/10 tag.
- [x] Bid punches on each +1 (with a short pop cue), no lock indication. Reveal flash, ready screen, countdown, expiry, pass/fail, sudden-death face-off (active card raised with gold border and 5 s clock; ✓ pop on valid; struck-through name + "OUT −N" stamp), sudden-death result, end-of-game recap of all ten categories.
- [x] Animations are timestamp-driven and skipped on reconnect; host controls are never blocked by them.
- [~] Sounds are synthesised placeholders (`bidPop`, `drumroll`, `betFlash`, `tick`, `horn`, `betWin`, `betLose`, `eliminate`) — not yet heard on the TV speakers.

## §6 Phones and host
- [x] Phones: private bidding, own locked confirmation, then passive challenge/sudden-death/result states ("you're up", "your turn", own ±points). No answer entry. Reload restores the acknowledged bid and phase.
- [x] Host: category preview with eligibility, Reveal, large +1, private lock statuses/bids, all bids after closure (host only), Start timer, Pass/Fail, undo, Next category, sudden-death controls, optional searchable reference aid (never blocks judging). Verified at 390 and 320 px.

## §7 Engineering
- [x] Persisted: category index/ID, phase, current bid (= revision, it only moves in +1 steps) and when it last moved, immutable per-player locks, top bid/leaders, challenge deadline, sudden-death order/survivors/turn/eliminations, results; ledger.
- [x] Lock = `{categoryId, bid}`. Accepted at exactly that number if it is current, or if it is one step behind and the +1 happened ≤ `lockGraceMs` (1.5 s, *delegated default*) ago. Future, older, fabricated, non-integer, duplicate and wrong-category locks are refused with a clear message; never silently upgraded.
- [x] Server-authoritative absolute deadlines (no tick). Exactly-once ledger keys `blind-bet:<categoryId>:<cid>`. Undo of a judgement restores the original deadline (no timer resurrection).
- [x] Reconnect and SIGKILL restart mid-bidding and mid-challenge restore locks, bid and clock (Chromium + WebKit).
- [x] Rehearsal: jump straight to Game 08 (rehearsal only); live scores untouched (e2e).

## §8 Release gate
- [x] Automated acceptance list covered (unit + e2e), plus full-show regression through Game 08.
- [ ] Real phones and the real TV.
- [?] Reference banks outstanding (optional aid only; not a blocker for play).

## Delegated defaults to confirm
1. Stale-lock grace: one step back within 1.5 s.
2. Host recovery lock: any bid from 1 to the current bid, typed and confirmed, undoable.
3. Sudden-death start order rotates by category; host can override before the first turn.
4. After a sudden-death elimination, the host starts the next turn (Valid auto-starts the next turn, as specified).
5. End of game: a recap of all ten categories (who scored what) on the TV — no cumulative show totals.

### Phase 2 (8 Dec 2026)
- [x] Opens with a title sequence → host-stepped native animated demo (dummy content, approved points) → ready card (`src/client/games/demos/demos.tsx`; see `docs/11-phase-2.md`). After the game's own recap the host presses **ROUND COMPLETE** → results hold → reveal.
- [x] Genuine statistics recorded via `ctx.track` where applicable (graded answers, passes, accepted buzzes, steals) for the awards and retrospective; undone with the host action that created them.
- [~] Not yet seen on the physical TV/iPad/phones.


## Final amendment — double stakes and predictions (11 Dec 2026)
- [x] Bidder ±2 × bid (sudden death too); bid still the target.
- [x] Backing Your Boy (+5 / 0) / Calling Bullshit (−5 / +10) for the two non-bidders; private; Start waits for both; TV reveal before the clock (no challenge time used); exactly once, undo-safe; Host recovery (enter / no prediction). Ties → sudden death with no predictions (implementation decision).
- [x] No House Rule after Blind Bet (`noHouseRuleAfter`). Unit + chromium e2e. See `docs/28-final-production-amendments.md` §6.

## Content amendment — thirteen categories (11 Dec 2026)
- [x] Bank expanded from 10 to 13 in the producer's final order: countries beginning with S; London Underground stations; chocolate bars sold in the UK; **fast-food chains** (recognised national or international fast-food chains); Love Island UK contestants; Drake songs; **countries in Europe** (recognised sovereign countries wholly or partly within Europe); UK high-street clothing retailers; cocktails; British slang for money; Arsenal players; British slang for arse; **female singers** (named female recording artists, including solo artists and individual members of groups) — the last competitive category of the show. Double stakes and predictions apply to all 13; no final multiplier, no host participation, no extra House Rule. `BB_CATEGORY_COUNT = 13`; counters (`Category N/13`), progression and recap follow it. Unit + chromium e2e. The "ten categories" wording above is the original record.

### Final gameplay (12 Dec 2026)
- [x] Predictions are symmetrical: right call +5, wrong call −5 (Back Your Boy and Calling Bullshit). Rules screen step "Not bidding? Predict!" + footnote THINK FAST; compact nudge on the prediction phone. No new timer. See `docs/29-final-gameplay.md`.
- [x] **Producer, 12 Dec:** Start starts the challenge clock immediately (no pre-clock prediction reveal). The two calls stay secret while it runs and are revealed on the TV when the clock runs out (while the Host decides) or with the result if the Host judges first. Unit + browser tests updated (`blindBet.test.ts`, `game08.spec.ts`).
