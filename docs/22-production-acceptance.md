# Production Acceptance — minor gameplay and presentation refinements (10 Dec 2026)

Authority for the three refinements below; supersedes older documents where they conflict (the Wheel of Chaos pool and odds, the intro-card name treatment, and the step after the cards explainer). Scope freeze still applies.

## The brief (verbatim)

Production Acceptance — Minor Gameplay and Presentation Refinements
I'm continuing my manual rehearsal and have identified three small refinements.
The overall quality of the application is exceptional. These are targeted production amendments, not a redesign or new development phase.
1. Wheel of Chaos — Power availability and probability
Disable the Above the Law power.
The mechanic is less distinctive than the remaining powers and adds unnecessary complexity to the existing forfeit system.

* Preserve its implementation, assets, animations and tests.
* Remove it from the enabled Wheel of Chaos reward pool.
* Remove its opening instructional demonstration.
* Ensure it cannot be newly awarded during live or rehearsal gameplay.
* Preserve historical session compatibility.
* Do not remove the Above the Law end-of-show award for the contestant who redeems the most immunities. That is a separate feature.

Additionally, Executive Order should become a rare power. We already have normal House Rule opportunities after every competitive game, and frequent Executive Orders would lead to excessive rule changes.
Use the following weighted probabilities:

* Diplomatic Immunity: 19%
* Partners in Crime: 19%
* Snitches Get Stitches: 19%
* Silence, Peasant: 19%
* I've Been Framed!: 19%
* Executive Order: 5%
* Above the Law: 0% / disabled

Total: 100%.
Ensure the authoritative server-side reward selection uses these probabilities. Any wheel presentation that communicates probabilities should remain consistent with the actual distribution.
Preserve the existing private reward mechanism, independent contestant spins, inventory, persistence and activation behaviour.
Do not change the functionality of the six remaining powers.
2. Personalised contestant cards — Actual name and nickname
During the opening ceremony, the personalised contestant cards should display both the contestant's actual name and their chosen nickname.
The actual name establishes who is being introduced, while the nickname establishes the identity that the game will use throughout the evening.
For example:
ALISE
NICKNAME:
[Chosen nickname]
The nickname should receive prominent, intentional visual emphasis and feel like part of the personalised card design, rather than simply being another ordinary profile field.
Preserve the existing creative direction, personalised themes, photographs, quotes, biggest icks, animations, lighting, name announcement timing and applause.
You have creative freedom over typography, hierarchy, positioning and styling. I do not want a generic additional text field awkwardly inserted into an otherwise beautiful card.
After the introductions, continue referring to contestants by their chosen nicknames throughout the application, as currently intended.
3. Opening ceremony — Cards explanation transition
During the opening ceremony, when I open the disciplinary cards explanation on the television, the host panel subsequently gives me the option to Clear TV.
After pressing Clear TV, the television currently returns to the House Rules screen.
This feels like an unnecessary backward step in the opening sequence.
Once the cards explanation is completed, the next primary host action should be to proceed to the Wheel of Chaos.
Required behaviour:

* Display the existing cards explanation.
* Allow me to explain the cards at my own pace.
* Finish or dismiss the cards explanation.
* Present the appropriate host action to proceed to the Wheel of Chaos.
* Do not unnecessarily return to the House Rules explanation.
* Do not automatically start the wheel without my instruction.

Preserve the established Wheel of Chaos introduction, power demonstrations and all subsequent opening ceremony steps.
This amendment concerns the opening ceremony progression only. Do not inadvertently change the behaviour of the general-purpose Clear TV functionality elsewhere in the show.
4. Implementation scope
These are three small, controlled amendments.
Please:

* Preserve the existing visual quality.
* Preserve the final ten-game running order and 3–4–3 act structure.
* Preserve existing scoring, gameplay and social mechanics.
* Preserve the current rehearsal session wherever compatible.
* Update relevant documentation.
* Run relevant unit tests, typecheck, production build and targeted browser verification.
* Do not run the entire full-show browser regression suite for these minor amendments.
* Commit locally and rebuild the rehearsal environment.
* Do not push without my approval.

Provide a concise completion report.
I am continuing my manual rehearsal and may identify further small refinements separately. Do not introduce speculative changes outside this brief.

## Implementation status

- [x] **Wheel pool and odds** — `src/shared/chaos.ts`: `WHEEL_ODDS` (immunity, partners, snitches, executive 5, silence, framed; 19 each otherwise; total 100), `WHEEL_POWERS`, `pickWheelPower(r)`, `wheelSlices()`. The server's `spin()` (`src/engine/chaos.ts`) picks with `pickWheelPower`, so Above the Law can never be newly won (live, rehearsal, sims, the `finishWheel` recovery spin). `POWER_KINDS` still lists all seven: saved tokens, the `aboveLaw` activation/trigger/announcement, its TV demo text and its tests are all kept. `test.givePower` (tests only) can still hand one out.
- [x] **Demos** — the first wheel demonstrates `WHEEL_POWERS` only (six; "POWER n OF 6", desk "The six powers ▶", explainer beat "Six powers"). `wheelDemo` refuses step ≥ 6.
- [x] **The picture matches the odds** — TV and phone wheels draw each slice in proportion (Executive Order's 5 % slice is the thin one, smaller emoji further out); the phone lands its pointer on the centre of the won power's slice. Each power keeps its old segment colour.
- [x] **The Above the Law award** (`production.ts`, most immunities redeemed) is untouched.
- [x] **Intro cards** — `CeremonyPerson.actualName` (contestants only). Hero type = the actual name; the nickname gets a bespoke piece per card: Alise — a gilt-framed black-lacquer plaque with an AKA seal ("✦ NICKNAME ✦"); Keisha — a "HELLO / my nickname is" sticker slapped across the polaroid, marker writing over a highlighter swipe; Keira — a Heathrow boarding pass ("NICKNAME", torn ONE WAY stub). The pieces below shift down to make room. No nickname (same as the actual name) → the card exactly as before. The host's card is unchanged. Timing, animations, applause untouched. Everywhere else the show still uses the nickname.
- [x] **Cards explainer → wheel** — while the explainer is held in the House Rules segment, the desk's main button is "🎡 The Wheel of Chaos ▶" (no "Continue ▶ (clear the TV)"); "Skip the wheel" stays a secondary. Leaving `houseRulesIntro` (`setPhase`) takes the explainer off the TV, so the TV goes straight to the wheel's own introduction — never back to the House Rules screen. The wheel still starts only on the Host's press. Clear TV elsewhere is unchanged.
- Rehearsal session compatibility: the rehearsal save is past the first wheel (no demo in progress), so nothing to migrate. A saved first wheel mid-demo would clamp to the last enabled power.

Verification (10 Dec): typecheck clean; 378 unit tests; production build; browser (Chromium + WebKit): `cards.spec` (explainer → wheel, no Clear TV), `phase3.spec` (six demos, weighted wheel, private spins), `phase21.spec` (actual name + nickname on all three contestant cards, none on the Host's). Not run: the full-show suite (`fullshow.spec` updated for six demos and the new step). Visual check of all three cards with short/16-character/no nicknames in a 1920×1080 harness (not committed). **Physical TV not yet seen.**
