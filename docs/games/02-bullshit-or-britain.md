# Game 02 — Bullshit or Britain

## Questionable Behaviour — 2026 Edition \| Agreed mechanics

# 1\. Scope and rules

Ten outrageous British news headlines, mixing verified genuine stories (Britain) with invented stories (Bullshit). Do not disclose the ratio. Three contestants play simultaneously. Each headline has a predetermined configurable points value; every correct contestant receives that value, with zero points for incorrect or missing answers. Exact values are deferred until global scoring is agreed.

# 2\. Gameplay lifecycle

The host activates the first headline after the game introduction placeholder. Reveal the headline word by word on the television and contestant phones. Voting remains disabled until the animation finishes. Automatically open voting and start a synchronised 30-second countdown when the animation finishes. Contestants select Bullshit or Britain and explicitly lock in; locked answers cannot be changed. Close voting automatically when all three lock in or the deadline expires, whichever happens first. Automatically grade, award points and reveal the result. The host manually advances to the next headline; never auto-advance. Repeat for all ten headlines, then provide a host-controlled transition to the next game.

# 3\. Television display

Use a playful British tabloid-inspired visual identity: bold newspaper typography, cream paper and red masthead as suggested starting points, consistent with the overarching colourful broadcast design. Keep the headline and both answer options in the same composition throughout. Display the countdown during voting. At reveal, quickly highlight the correct option, fade the incorrect option and play a short feedback sound. Animate only correct contestants' names and awarded points in their chosen colours (e.g. Alise \+2, Keisha \+2 for a two-point headline). Names and colours come from session profiles, never hard-coded. Incorrect contestants do not appear. If nobody is correct, highlight the answer without names. If everyone is correct, show all three. After the points animation, automatically show the short explanation beneath the answer options, plus reporting month and publication for genuine stories. Keep this on the same screen until the host advances. No separate results page or intervening scoreboard.

# 4\. Contestant phones

Mirror the television headline and visual identity in a mobile layout, with interactive Bullshit and Britain buttons and a Lock In control. Allow selection changes before locking. Show synchronised countdown, selected answer and locked/waiting feedback. Do not reveal other contestants' choices or the correct answer before voting closes. On automatic reveal, highlight the correct option and show personal outcome and points earned. Reset automatically when the host advances.

# 5\. Host controls

Privately display full headline, correct classification, source for genuine stories, short explanation, configured points value and contestant submission status. Host activates the first headline and manually advances subsequent headlines. Voting, countdown, grading, scoring and reveal are automatic; no separate Open Voting or Reveal Answer action is required. Keep explanations and source links private until reveal. Automatically display the explanation and, for genuine stories, reporting month and publication on the television after the points animation. The host can read it aloud before advancing. Source links remain on the host interface.

# 6\. Content and implementation

Store each headline with a stable ID, headline text, correct classification, points value, explanation and source reference where genuine. Use the approved ten-headline bank in section 9\. Seven Britain and three Bullshit; keep the ratio secret. Genuine stories require original-source verification before live use. Verify genuine stories before use; invented stories must not be presented as verified facts outside the game. Reuse Game 01 binary selection, timer, progressive reveal, scoring ledger and answer reveal infrastructure where practical. Use the agreed local laptop server architecture; authoritative server deadlines and state transitions must prevent late submissions, duplicate grading or duplicate awards. Recover current state after reconnection. Keep answer keys private until reveal.

# 7\. Proposed timeout defaults and deferred decisions

Proposed, not separately confirmed: automatically submit an unconfirmed selected answer at timeout; if no option was selected, award zero points. Exact points per headline, original-source verification, final art assets and sound effects remain deferred. Headline selection is approved. The 30-second voting window and automatic reveal are agreed.

# 8\. Implementation acceptance checklist

☐ Ten headlines and host-controlled introduction/progression.  
☐ Synchronous word-by-word headline reveal; voting disabled until completion.  
☐ Automatic 30-second voting window and early closure when all three lock in.  
☐ Private, immutable locked submissions and server-authoritative timeout handling.  
☐ Automatic grading, exactly-once points allocation and reveal.  
☐ Correct option highlighted in place; incorrect option fades.  
☐ Only correct contestants' dynamic names, colours and configured points appear.  
☐ Zero-correct and all-correct cases handled.  
☐ Contestant mobile mirror, selection, locking and personal result.  
☐ Host private answer, source, explanation, points and submission status.  
☐ No automatic headline progression or separate results screen.  
☐ Reconnection, stale actions and duplicate scoring tested across five browser sessions.  
☐ End-of-game transition placeholder.  
☐ Automatic in-place explanation and reporting month/publication after reveal; no attribution for fabricated stories.  
☐ Approved ten-headline bank loaded; source verification completed before live use.  
All implementation statuses are initially unverified; Claude should update them after implementation and testing.

9\. Approved headline bank — host only  
Seven Britain, three Bullshit. Selection approved; factual verification pending. The source attributions below are provisional from the earlier research discussion, not independently verified original links. Do not mark genuine entries as verified or release for live play until original sources and dates are checked, particularly headline 03 where earlier research gave conflicting passport details. Points: configurable, pending global scoring. The answer, explanation and attribution must remain hidden until reveal.

01\. Man steals a £7,000 bronze hedgehog by stuffing it down his trousers.  
Answer: Britain  
Reveal explanation: The thief reportedly received a suspended sentence and was ordered to pay £6,800 in compensation. The theft took place in August 2025\.  
Provisional reporting attribution: December 2026 — BBC News, via Gorilla Gazette  
Original source URL: pending verification  
Points: TBD

02\. Council spends £18,000 investigating whether seagulls have regional accents.  
Answer: Bullshit  
Reveal explanation: Completely made up. We invented the idea of spending £18,000 finding out whether seagulls from Liverpool sound different to those from London.  
Points: TBD

03\. Woman flies to Milan using her husband's passport, then gets refused a glass of wine on the flight home because she's being deported.  
Answer: Britain  
Reveal explanation: Donna Busuttil reportedly made it through Bristol Airport before Italian passport control noticed. After eight hours in a holding room, she was escorted home and denied a glass of wine.  
Provisional reporting attribution: December 2026 — BBC Wales, via Gorilla Gazette  
Original source URL: pending verification  
Points: TBD

04\. Two men dressed as medieval knights hold a jousting tournament on rented electric bikes.  
Answer: Britain  
Reveal explanation: Two men reportedly jousted in medieval armour on rented electric bikes in London. After the rental company discouraged jousting, they organised a rematch.  
Provisional reporting attribution: November 2026 — BBC News, via Gorilla Gazette  
Original source URL: pending verification  
Points: TBD

05\. Man attempts to claim a new air fryer on his home insurance after his wife confiscates it.  
Answer: Bullshit  
Reveal explanation: We made this one up. Unfortunately for our fictional husband, confiscation by his wife wasn't an insured event.  
Points: TBD

06\. Water company discovers a snake and a giant inflatable Teletubby in its sewer network.  
Answer: Britain  
Reveal explanation: Thames Water reportedly listed a corn snake, live crabs, televisions, fridges and a giant inflatable Teletubby among its unusual sewer discoveries.  
Provisional reporting attribution: November 2026 — Thames Water, via Gorilla Gazette  
Original source URL: pending verification  
Points: TBD

07\. Floating restaurant begins sinking during lunch while its chef plays the theme song from Titanic.  
Answer: Britain  
Reveal explanation: The kitchen boat of a floating cheese restaurant near Paddington reportedly began sinking during lunch. A chef played My Heart Will Go On, around 30 diners were evacuated, and remarkably, all the cheese was saved.  
Provisional reporting attribution: December 2026 — The Telegraph, via Gorilla Gazette  
Original source URL: pending verification  
Points: TBD

08\. Pub introduces a £5 surcharge for customers who say they could have gone professional at football.  
Answer: Bullshit  
Reveal explanation: Completely fabricated. Britain's Sunday league footballers can continue telling everyone about their career-ending knee injuries free of charge.  
Points: TBD

09\. Woman dresses as a giant traffic cone after the council removes the real ones outside a primary school.  
Answer: Britain  
Reveal explanation: A Gateshead childminder reportedly bought a life-sized traffic cone costume and stood where the council had removed the cones. Another campaigner joined her, also dressed as a cone.  
Provisional reporting attribution: December 2026 — SWNS, via Gorilla Gazette  
Original source URL: pending verification  
Points: TBD

10\. Police helicopter accidentally draws a giant penis with its flight path during a search.  
Answer: Britain  
Reveal explanation: A Hampshire father reportedly noticed the suggestive shape while tracking a police helicopter online. The National Police Air Service reportedly confirmed it was unintentional.  
Provisional reporting attribution: November 2026 — BBC News, via Gorilla Gazette  
Original source URL: pending verification  
Points: TBD  

---

# Implementation status (living section — maintained by development)

> Everything above this line is the original agreed specification, preserved verbatim.
> Legend: `[ ]` not implemented · `[~]` implemented, awaiting verification · `[x]` implemented and verified by automated tests (unit + 5-browser Playwright) · `[?]` outstanding decision/dependency · `[D]` deferred.
> **Not yet tested on physical phones or the real TV.** Automated tests used Chromium (plus WebKit for phone controls).
> Code: `src/engine/games/bullshitOrBritain/`, `src/client/games/bullshitOrBritain/`. Content: `content/games/02-bullshit-or-britain.json`. Tests: `tests/unit/bullshitOrBritain.test.ts`, `tests/e2e/game02.spec.ts`, `tests/e2e/show.spec.ts`, `tests/e2e/mobile.spec.ts`.

## §8 acceptance checklist
- [x] Ten headlines and host-controlled introduction/progression.
- [x] Synchronous word-by-word headline reveal (TV and phones); voting disabled until completion.
- [x] Automatic 30-second voting window and early closure when all three lock in.
- [x] Private, immutable locked submissions and server-authoritative timeout handling.
- [x] Automatic grading, exactly-once points allocation and reveal.
- [x] Correct option highlighted in place; incorrect option fades.
- [x] Only correct contestants' dynamic names, colours and configured points appear.
- [x] Zero-correct and all-correct cases handled.
- [x] Contestant mobile mirror, selection, locking and personal result.
- [x] Host private answer, source, explanation, points and submission status.
- [x] No automatic headline progression or separate results screen.
- [x] Reconnection (phone + TV reload during the reveal), stale actions and duplicate scoring tested across five browser sessions.
- [x] End-of-game transition placeholder (now leads into Game 03).
- [x] Automatic in-place explanation and reporting month/publication after reveal; no attribution for fabricated stories (enforced by content validation).
- [x] Approved ten-headline bank loaded (7 Britain / 3 Bullshit, ratio not shown anywhere).
- [?] **Source verification before live use — outstanding.** All seven genuine headlines are `verification: "pending"` with no original source URL; attributions shown on the TV are the provisional "via Gorilla Gazette" ones. Headline 03 is flagged for conflicting passport details. Nothing is marked verified.

## Other requirements
- [x] §2 Host activates the first headline; "Next headline" both advances and starts the next headline's reveal (one tap). **Confirmed correct 7 Dec 2026.**
- [x] §4 Selection changes allowed before locking; others' choices and the answer never sent to phones/TV before close (verified on the wire).
- [x] §7 Proposed timeout default implemented: an unconfirmed selected answer is submitted at timeout; no selection = zero (`autoLockSelectionOnTimeout`, configurable).
- [?] §1/§7 **Points per headline not agreed — stays configurable until global scoring is finalised (decision 7 Dec 2026).** Each headline has `points: null` → uses `settings.defaultPoints` = **2 (placeholder)**. Set per-headline values in the content file once agreed.
- [D] Final art assets and sound effects (synthesised placeholder cues: newsflash, stamp, cha-ching).

## Visual identity (as built)
Red-top tabloid front page: red masthead with serif title, "HEADLINE n/10" ear and "PRICE: YOUR DIGNITY" ear; black dateline strip; EXCLUSIVE starburst; splash headline in condensed caps on newsprint; BULLSHIT (ink) / BRITAIN (red) verdict boxes with the countdown sticker between them; contestant bylines. Reveal: a double-ruled rubber stamp slams onto the page, holds, then settles onto the masthead; the right box lifts, the wrong one fades; winners' name chips pop onto the correct box; the explanation slides in as a news column with the publication line in italic serif.

## Whole-show scoring amendment (7 Dec 2026)
> Approved in `docs/10-whole-show.md` §11, superseding the point values above where they conflict. Mechanics otherwise unchanged.
- [x] 5 points per correct verdict, wrong 0 (`settings.defaultPoints` = 5). Unit + e2e use the setting.

### Phase 2 (8 Dec 2026)
- [x] Opens with a title sequence → host-stepped native animated demo (dummy content, approved points) → ready card (`src/client/games/demos/demos.tsx`; see `docs/11-phase-2.md`). After the game's own recap the host presses **ROUND COMPLETE** → results hold → reveal.
- [x] Genuine statistics recorded via `ctx.track` where applicable (graded answers, passes, accepted buzzes, steals) for the awards and retrospective; undone with the host action that created them.
- [~] Not yet seen on the physical TV/iPad/phones.
