# Final Production Amendments (11 Dec 2026) — authority

The producer's last authorised batch after the full 1 h 47 m rehearsal. **Feature-locked** otherwise. This document records what was built and the decisions taken; where it conflicts with an older doc, this one wins.

## §1 Host profile — automatic
- Built from config (`whole-show.json`): actual name `hostFullName` (Arron Gill), display name `hostName` (**now "The Host"**), `profiles.host` theme (Calculated Chaos) and representing (Jamaica). The only input is his photo.
- Colour: `HOST_COLOUR` (`src/shared/palette.ts`, id `host`) = **#00DCC0, electric turquoise** — the producer's correction (11 Dec, from his own logo), replacing the Outlasted orange (#FF6A13) first used. Outlasted keeps its own orange accent; only the Host's entries use his colour. Reserved: never offered at registration and refused by the engine.
- Photo: the lobby desk's **"Your profile" card** (`HostProfileCard`, `src/client/host/Desk.tsx`) reuses the contestant photo pipeline (`preparePhoto` → `POST /api/portrait` with the host token → `show.hostPhoto`). Stored in show state (`ShowState.hostPortrait`, survives restarts and a rehearsal reset); allowed at any time. `hostPortraitOf()` (`src/engine/production.ts`) = his photo, else the optional owner-media portrait — used by overlays, awards, the intro card, Outlasted, Perfect Timing and the phones.
- He gains no seat, standings, ledger entries or contestant awards (tested). The Specialist guest content now shows "The Host" in his colour.
- His intro card keeps its original ink treatment (cinematic intros are frozen); it shows his photo once uploaded.

## §2 Contestant colours
- Twelve curated colours (Scarlet, Raspberry, Bubblegum, Sunflower, Electric Lime, Emerald, Deep Teal, Sky, Cobalt, Ultraviolet, Plum, Lavender), each with an ink of ≥ 4.5:1 contrast (unit-tested). Original ids kept, so saved profiles resolve; Tomato is a true scarlet; Mint (id kept) is now an emerald #2DB84C, clear of the Host's turquoise; Deep Teal stays — much darker than his turquoise. Tangerine is retired from the picker but still renders for older saves. Exclusivity unchanged (server refuses a taken colour).

## §3 Game 04 — A Shot in the Dark
- Values only (content JSON): placement **10 / 5 / 0**; precision ±1 **30**, ≤1% **15**, ≤3% **10**, ≤5% **5**. Max 40 a question, 400 a game. Tier identity is now positional (was keyed by point value).
- Reveal: for the first 1.9 s the answer panel is a **scramble** — random length (1–7 digits), random comma/decimal formatting, re-rolled ~16×/s, blurred — so nothing about digit count or magnitude leaks; then the real reels appear and settle fast. Reconnects show the final number at once.

## §4 Game 05 — The Connection
- **Incorrect reopens every remaining eligible buzzer at once.** If everyone left is clue-frozen, buzzers stay shut until the next clue/hint (existing progression); timed freezes lapse with the window open. Respects pauses/freezes/held moments exactly as clue reveals always did. The legacy `reopen` action remains only for saved shows.

## §5 Game 08 — Perfect Timing: BEAT THE HOST
- The Host plays the main Fastest Finger and all seven stopwatch challenges (not tie-breakers) on a **🎯 Beat the Host panel** on his desk — the same phone screens and the same `ffTap/ffFalse/sw/swLock` actions and validation, as pid `host`. He never sees a time before the reveal (only "in"/"locked").
- Every contestant **strictly better** than his **valid** result gets **+5** (`beatHostPoints`, ledger key `perfect-timing:bth:<ff|cN>:<id>`, exactly once, undo-safe; up to 40 across eight). Matching doesn't count; ordinary winners and points are unchanged; he never scores.
- A reveal waits for him. Recovery: reaction → *Close test* (marks him missing); stopwatch → *Skip my attempt* / *Restart mine*. A false start, missing tap or skipped attempt awards **no** Beat the Host bonus.
- His timing inputs count as *playing* (`GameModule.isPlayAction`): they get a contestant's guards, so a held TV announcement never swallows his tap.
- TV: his smaller turquoise benchmark stopwatch sits centrally above the (slightly scaled) row of three; the reveal counts it with theirs, shows his time and difference, "Beaten by N" / "Unbeaten!", and slams a turquoise **BEAT THE HOST +5** stamp on each qualifier. Reaction reveal: a dashed turquoise benchmark line through every lane plus his own benchmark lane. Demo step 5 explains it.

## §6 Game 10 — The Blind Bet
- **Double stakes** (`stakeMultiplier: 2`): bidder ±2 × bid (sudden death too). The bid is still the number to name; nothing else changed.
- **Predictions** (single winning bidder only): the other two privately choose **🤝 Backing Your Boy** (+5 / 0) or **🚩 Calling Bullshit** (−5 / +10) — fixed, independent of the bid. Picks live only in state and the predictor's own view; everyone may see *that* a prediction is locked. Start is refused until both are in.
- **Start → reveal → clock**: Start plays the TV card-flip reveal (`prediction.revealMs`, 7 s live); the challenge clock begins automatically after it (an absolute timestamp — none of the bidder's time is used; judging is refused until it starts).
- Result: bidder and both predictions applied together, exactly once (ledger `blind-bet:<cat>:<id>` and `…:predict`), undo-safe; zero-point outcomes aren't written. TV shows all three adjustments.
- Recovery for a dead phone: the Host enters the call the contestant tells him, or **No prediction** (0 either way).
- **Decision (not specified by the producer): a tie still goes to the existing sudden death — at double stakes, with no predictions** (there's no single bidder to back).
- **No House Rule after Blind Bet**: `whole-show.json → noHouseRuleAfter: ["blind-bet"]`. The round winner is still revealed and celebrated; no rule-maker, no spin for a tie, straight on to the closing sequence.
- Rehearsal sims make predictions.
- **Content amendment (same day): 13 categories** — fast-food chains (4th), countries in Europe (7th) and female singers (13th, the show's last competitive category) added; Arsenal players now 11th and slang for arse 12th. Same mechanics for all 13; no final multiplier. See `docs/games/08-the-blind-bet.md`.

## Verification (11 Dec)
- Unit: 404 tests (all files) green; typecheck clean; production build clean.
- Browser (chromium): game04, game05, game08 (all three tests), perfectTiming — green after fixes. game05's final "next game" title was stale since the 10 Dec running order (now Outlasted) and was corrected.
- Not run this batch: the full-show / finalOrder / show / restart browser suites (edited for the new flows but not re-run end to end), webkit. **Not tested on physical devices.**
