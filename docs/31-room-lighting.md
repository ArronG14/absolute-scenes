# 31 — Immersive room lighting (show day, 12 Dec 2026)

The final production enhancement before the hard feature freeze. Four Govee controllers are driven over the **official LAN protocol**: no cloud, no keys, no packages. The transport is adapted from the physically verified diagnostic (`/Users/ag14/Documents/ChatGPT/Big fat quiz of the year 26/govee-lan-test`).

Lighting is an enhancement, never a dependency. The service only *watches* committed show states and never blocks, changes or waits for anything in the show.

**Philosophy (producer):**
- **Ordinary gameplay is visual feedback**, so it uses the light bars only.
- **Major events take the whole room:** round winners, the rule-break alarm, the Headmaster.
- **Cinematic sequences are a full lighting production:** the four introductions and the closing ceremony.

## Zones (fresh discovery, 12 Dec)

| Zone | Device | Model | IP at discovery | State at discovery |
|---|---|---|---|---|
| `bars` (light bars) | `D4:7D:D3:37:36:39:0F:7C` | H6046 | 192.168.1.106 | on |
| `downs` (string downlights) | `0B:01:CE:39:32:35:38:47` | H608A | 192.168.1.249 | on |
| `kitchen` | `30:0C:D1:2D:05:46:30:25` | H618A | 192.168.1.238 | off, white 4000 K |
| `table` | `2A:DA:D5:33:C1:C6:5B:4D` | H618A | 192.168.1.187 | on, pink |

- **Kitchen vs table:** the two H618A strips are identical models, so which is which was **assigned, not known**. Confirm with **Identify** (host panel); if they're the wrong way round, **Swap kitchen ⇄ table** (persisted; each device keeps its own captured state).
- **Config:** `content/show/whole-show.json → lighting`. Devices are found by id via discovery; the IPs are only fallbacks.
- **Re-discovery:** only every 90 s while a zone is missing, never per event.
- **Whole controllers only:** the protocol can't address individual segments.

## Files

| File | Purpose |
|---|---|
| `server/lighting/govee.ts` | UDP transport: discovery, `devStatus`, and fire-and-forget `colorwc` / `brightness` / `turn`. Each device has an outbox (one packet per 120 ms; a newer command of a kind replaces a queued older one). |
| `server/lighting/cues.ts` | Pure choreography: the triggers between two states, the scene for a state, and the effect builders (chase, aurora, rainbow without yellow, burst, hits). |
| `server/lighting/service.ts` | Baselines (`data/lighting.json`), the effect engine (single owner, priorities, generation-guarded timers), host controls, identify, swap, reset and shutdown. |
| `server/index.ts` | Wiring: `setState` → `lighting.observe(prev, next)`; a mode switch → reset; `lighting.*` host actions; restore on SIGINT / SIGTERM / **SIGHUP** (closing the terminal window). Off under `QB_TEST_TIMINGS` unless `QB_LIGHTING=1`. |
| `src/client/host/Lighting.tsx` | The header chip and the **Room Lighting Effects** panel. |

## Baselines

**When they're captured:**
- Per device: power, brightness, RGB colour and colour temperature.
- Immediately before the first effect of a show session, with a pre-capture as the show leaves the lobby.
- On **Recapture Default Lighting**, which is refused while an effect is running unless effects are switched off.
- A zone added later (kitchen and table) is read on its own and merged in. Zones we may be controlling at that moment are never re-read.

**Safety rules:**
- A device that doesn't answer is never touched.
- If none answer, automated lighting stays inactive and the panel says why.

**What persists or restores:**
- The baselines are saved per session, so a restart mid-show still restores correctly.
- A different session forgets them; rehearsal reset, a mode switch and shutdown restore the room.

**What it can't capture:** scenes and segment patterns.

## Priorities and ownership

From highest to lowest: test / identify 60 > alarm 50 > Headmaster 40 > round winner 35 > scene 30 > buzz = answer 10.

- **Replacing:** an effect replaces the current one unless the current one has a higher priority.
- **Stale timers:** every timer checks its generation, so a stale reset can never clobber a newer look.
- **Ordinary gameplay:** these effects only ever address `bars`.
- **When effects end:** an event effect, or a scene giving way to ordinary play, ends on the baselines.
- **Latency:** decisive hits are sent 60 ms early.

## Triggers

| Trigger (authoritative) | Zones | Lighting |
|---|---|---|
| Accepted buzz (a new production `buzz` event) | **bars** | The contestant's colour, held while the answer is considered. Released by the judgement, a change of game or phase, or after 45 s. |
| That buzzer's own `correct` / `incorrect` | **bars** | Green or red for 2 s, then the baseline. No buzz (rapid-fire / phone rounds) means no lights. |
| Round winner revealed (the Host's Reveal or Replay; `revealAt` / `roundReplayAt`) | **whole room** | 2.2 s drumroll (room dimmed, the bars pulsing neutral white), then on the TV's winner reveal the room explodes in the winner's colour (joint winners: their colours split across the room), a flash burst, ~5 s of pulses, then the baselines. No scorer: a dim, sad fade. |
| Rule-break siren (`ruleBreak` / `accusation` overlay *presented*: deferred reports wait) | **whole room** | Hard red flashes with the siren (100 % / 6 % every 0.3 s for 2.7 s), heavy pulses, then back (~4.5 s). |
| Headmaster bell (`headmaster` overlay presented) | **whole room** | The room dips, an electric-blue wave travels round it, one huge blue swell, a fade, then back (~2.8 s). |

## Cinematic choreography (whole room)

**Tools:**
- **Chase:** colours travelling bars → downs → table → kitchen.
- **Aurora:** greens, teals and violets drifting, each zone on its own phase.
- **Rainbow:** with no yellow or orange.
- **Flash bursts:** brief and controlled (≤ ~1.5 s, ≥ 0.18 s per flash).
- **Darkness:** a low glow, never black.
- **Punchline hits:** one zone at a time flashes white.

**Contestant introductions:** each has its own palette and flavour, timed to the narration word times copied from `*Intro.tsx` `AT`.

- **Alise:** empress purples and magentas. "Queen… Empress… CHAOS" crowns the build with a magenta/white burst.
- **Keisha:** New York subway red, sky and royal blue. "PANIC" and "OVERTHINKING" hit as red/white and blue/red bursts.
- **Keira:** a lilac, sky, pink and aqua daydream drifting round the room.
- **Shared ending:**
  1. "Ladies and gentlemen": the room drops and one cold spotlight comes on.
  2. "Make some NOISE": a rainbow tears round the room.
  3. "The one": all violet. "The only": a royal/white burst.
  4. A breath of darkness, then **the whole room explodes in their colour on the name** (never before it).
  5. A flash burst, then their colour chasing white through the applause.
  6. The room stays theirs during the speech.

**The Host (the headline act):** all times are verified against `HostIntro.tsx` (10.58 representing / 12.98 Jamaica, 45.7 master, 51.48 trend, 61.04 hero, 70.44 supreme, 75.6 ladies, 77.24 noise, 83.02 ARRON, 83.96 GILL).

- **Opening:** darkness and a turquoise heartbeat on the bars. The kitchen and table wake in blue, then a whole-room white flash on "MASTERMIND".
- **Jamaica:** green and dark racing round the room.
- **The CV:** a rolling aurora, every punchline landing on a different zone, red on the swear, a red/white Arsenal burst.
- **The builds:** "Master of ceremonies" raises the aurora; "Trend setter" brings a rainbow lap; "KING" gets a burst; "Your hero" makes the rainbow faster and brighter.
- **"SUPREME AUTHORITY":** turquoise against magenta, the room split in two and swapping for 5 s.
- **The run-in:** "Ladies and gentlemen" drops to a spotlight; "MAKE SOME NOISE" is a rainbow storm, then white, magenta, purple. "Unrivalled" goes dark; "ARRON…" is a turquoise glimmer.
- **"GILL":** **the whole room turquoise at full**, an 8-flash turquoise/white storm, a turquoise/magenta/violet/cyan victory chase, a white burst, a final rainbow lap, then it settles in turquoise.

**Closing ceremony:**
- **End of Games:** a white flash on the whistle, a chase as the games are stamped, a royal hit on "THE GAMES ARE OVER", a burst, then purple.
- **Awards:**
  - **Opening titles:** a chase.
  - **Each award:** purple anticipation.
  - **On Reveal:** a drumroll build, the envelope's white flash, then the room in the winner's colour (joint winners split), a burst, held.
- **DECLASSIFIED:** a cyan/teal spy room, with a white flash per dossier.
- **Night in Numbers:** a rainbow opener, then each chapter repaints the room zone by zone; held at the end.
- **Finale introduction:** every phrase pulses on the bars and one more zone in turn, cool-white downlights at the triptych, a rising aurora as it escalates, a white explosion on the final impact, then held purple.
- **Third place:**
  - **Before the name:** a neutral royal/violet light jumping between zones (result-blind), racing as it escalates, then near-darkness on the hush.
  - **The name:** the whole room in their colour, a burst, a celebration chase.
  - **After:** "two contenders" in neutral blue.
- **Champion:**
  - **Build:** neutral royal/violet alternating halves of the room, then a neutral blue storm getting brighter and faster towards the hush, then near-black silence.
  - **The name:** the room goes **WHITE**, then **the champion's colour everywhere**, an 8-flash burst, a colour/white chase, a rainbow lap and a final burst, settling in their colour.
- **Standings:** a chase into the champion's colour.
- **Credits:** an aurora, then the baselines at the sign-off.

**Never:** gold, mustard, amber or orange on the lights; a contestant colour before a placing's name (unit-tested); total darkness; sustained strobing.

## Host controls

- **Header chip `💡 on / off / not found`:** one tap switches all effects off, cancelling everything pending and restoring every device. Another tap switches them back on, without replaying anything.
- **Scores, devices & recovery → Room Lighting Effects:**
  - the toggle, and each zone's status (found, IP, default captured) with an **Identify** button
  - **Swap kitchen ⇄ table**
  - **Restore Default Lighting**
  - **Recapture Default Lighting**
  - in rehearsal or the live lobby, a **test pad**: Buzz per contestant, Correct, Incorrect, Round winner, Rule-break alarm, Headmaster, a contestant intro and your intro (lights only)

## Verification (12 Dec, real devices)

- **Discovery:** found all four controllers.
- **Baselines:** captured independently.
- **Buzz:** changed only the light bars; the other three read back unchanged.
- **Correct and incorrect:** both ran.
- **Whole room:** the round winner and the alarm changed all four zones. The Headmaster ran.
- **Restore:** afterwards all four devices read back **exactly** as captured (including the kitchen returning to off).
- **Show server:** on start it discovered 4 devices and added the kitchen and table baselines.
- **Unit tests:** `tests/unit/lighting.test.ts`, 16 tests.
- **Not yet done:** the intros and closing scenes seen with the TV in a physical rehearsal, and kitchen/table confirmed by Identify.
