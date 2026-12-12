# 31 — Immersive room lighting (show day, 12 Dec 2026)

The final optional production enhancement before the hard feature freeze. Two Govee devices are driven over the **official LAN protocol**: no cloud, no keys, no packages. The transport is adapted from the physically verified standalone diagnostic (`/Users/ag14/Documents/ChatGPT/Big fat quiz of the year 26/govee-lan-test`).

Lighting is an enhancement, never a dependency. The service only *watches* committed show states and never blocks, changes or waits for anything in the show.

## Zones

| Zone | Device | Model | Fallback IP |
|---|---|---|---|
| `bars` (light bars) | `D4:7D:D3:37:36:39:0F:7C` | H6046 | 192.168.1.106 |
| `downs` (string downlights) | `0B:01:CE:39:32:35:38:47` | H608A | 192.168.1.249 |

- **Config:** `content/show/whole-show.json → lighting`. Delete that block to remove room lighting entirely.
- **Discovery:** devices are found by their ids via discovery when the server starts. The IPs are only a fallback. Discovery repeats every 90 s only while a zone is missing, never per event.
- **Whole devices only:** the protocol can't address individual segments, bars or downlights.

## Files

| File | Purpose |
|---|---|
| `server/lighting/govee.ts` | UDP transport: discovery, `devStatus`, and fire-and-forget `colorwc` / `brightness` / `turn`. Each device has an outbox (one packet per 120 ms, the newest command of a kind replaces a queued older one). |
| `server/lighting/cues.ts` | Pure choreography: the triggers between two states, and the scene for a state. |
| `server/lighting/service.ts` | Baseline capture and persistence (`data/lighting.json`), the effect engine (single owner, priorities, generation-guarded timers), host controls, reset and shutdown. |
| `server/index.ts` | Wiring: `setState` → `lighting.observe(prev, next)`; a mode switch → reset; `lighting.*` host actions; restore on shutdown. Off under `QB_TEST_TIMINGS` unless `QB_LIGHTING=1`; `QB_LIGHTING=0` disables it. |
| `src/client/host/Lighting.tsx` | The header chip and the **Room Lighting Effects** panel. |

## The baseline (the room as the Host set it)

**When it's captured:**
- Per zone, with `devStatus`: power, brightness, RGB colour and colour temperature.
- Immediately before the first effect of a show session. There's a pre-capture as the show leaves the lobby, so the first gameplay effect doesn't wait.
- On **Recapture Default Lighting**, which re-runs discovery if needed. It's refused while an effect is running (unless effects are off).

**Safety rules:**
- A zone that doesn't answer is never touched (so it can't be left changed).
- If neither zone answers, automated lighting stays inactive and the panel says why.

**What happens on a restart or reset:**
- The baseline is saved for the session, so a server restart mid-show still restores correctly.
- A different session (mode switch, new session) restores the room and forgets that session's baseline.
- A return to the lobby (rehearsal reset) or shutdown restores the room.

**What it can't capture:** scenes and segment patterns (a protocol limitation).

## Priorities and ownership

From highest to lowest: test pad 60 > alarm 50 > Headmaster 40 > scene 30 > buzz = answer 10.

- **Replacing:** a new effect replaces the current one unless the current one has a higher priority. A new buzz can replace an answer flash; nothing replaces an alarm.
- **Stale timers:** every timer checks its generation, so an old two-second reset can't fire over a newer look.
- **When effects end:** when an event effect ends, or a scene gives way to ordinary play, the room returns to the baseline.
- **Late joins:** a scene joined late (for example after a restart) applies the latest past look, then schedules the rest.
- **Latency:** decisive hits (names, flashes) are sent `LIGHT_LEAD_MS` (60 ms) early.

## What triggers lighting

| Trigger (authoritative) | Lighting |
|---|---|
| Accepted buzz (a new production `buzz` event: Big Fat Quiz buzzer questions, The Connection, Name That Tune, Finish That Lyric) | **Bars only** in that contestant's colour, held while the answer is considered. Released by the judgement, a change of game or phase, or after 45 s. |
| The judgement of **that buzzing contestant** (`correct` / `incorrect` event) | Bars green or red for 2 s, then the baseline. Rapid-fire rounds (Specialist Subjects, phone answers) have no buzz, so they get no lights. |
| Rule-break siren: a `ruleBreak` or `accusation` overlay **presented** (`shownAt`, the moment the TV plays the siren; queued reports wait like the siren does) | Both zones red, pulsing (100 % / 25 % every 0.6 s, not strobing) for ~4 s, then the baseline. |
| Headmaster: the `headmaster` overlay presented (the school bell) | Both zones: a dip, one electric-blue swell, a fade, then the baseline (~2.6 s). |

**Scenes:** each is timed from the same server timestamps and narration cue sheets the TV uses.
- **Opening trailer:** midnight blue, low.
- **The three introductions:** about the timings:
  - Times come from the narration word times copied from each `*Intro.tsx` `AT`, from the narration start (ceremony start + 2 s blackout).
  - Before the narration starts, the lights go down for the blackout.
  - **Look:** a low indigo glow, with violet pulses on the narration's punchlines.
  - **The build:** "ladies and gentlemen" brings in a cool-white spotlight on the downlights, then the build goes magenta → royal → violet.
  - **The name:** a breath of darkness, then sudden full illumination in the contestant's colour on the name (never before), white/colour alternation through the applause, and their colour held during the speech.
- **The Host's introduction:**
  - **Opening:** darkness, a faint turquoise.
  - **Build-up:** a five-stage build on the music cues, with a Jamaica-green beat, white on "champion" and violet on "king".
  - **Final run:** turquoise/violet alternation, then the spotlights.
  - **The name:** darkness on "unrivalled", a turquoise glimmer on "ARRON", **both zones turquoise at full on "GILL"** (the LED wall shattering), the downlights flaring white, then ~14 s of turquoise/white/violet celebration, settling in turquoise.
- **Live welcome:** turquoise and warm white.
- **End of Games:** a white flash on the final whistle, violet, royal on "THE GAMES ARE OVER", then purple.
- **Awards:**
  - **Title sequence:** violet and white for the opening titles.
  - **Each award:** purple anticipation.
  - **On Reveal:** the drumroll dims and builds, a white flash with the envelope, the winner's colour (alternating for joint winners), then held.
- **DECLASSIFIED:** teal, with a white flash on each dossier.
- **Night in Numbers:** a new colour for every chapter (royal, cyan, magenta, teal, violet, purple), then held.
- **Grand Finale introduction:** royal-blue pulses on every phrase, cool-white downlights at the triptych, violet as it escalates, white on the final impact, then held purple.
- **Third place:**
  - **Before the name:** a neutral royal/violet roulette by phrase, faster as it escalates, then near-darkness on the hush.
  - **The name:** the third-place contestant's colour, with the downlights white.
  - **Two contenders:** neutral royal.
- **Champion:**
  - **Build:** neutral royal/violet by phrase, brightening and quickening to the hush, then near-black on the hush (with the TV's silence).
  - **The name:** full white on the name, the champion's colour 0.35 s later, then 12 s of colour/white/violet celebration, settling in their colour.
- **Final standings:** violet into the champion's colour.
- **Credits:** a slow cycle (midnight, purple, turquoise, magenta). The room returns to the baseline at the sign-off.

**Rules followed:**
- **Colours:** no gold, mustard or amber on the lights (a unit test checks the finale looks).
- **Gameplay:** restrained, bars only.
- **Darkness:** never total; dark moments keep a low glow (warm white at ≥ 2 %).
- **Strobing:** none sustained.
- **Placings:** no contestant colour in the third-place or champion sequences before that name's onset (a unit test covers all three outcomes).

## Host controls

- **Header chip `💡 on / off / not found`:** one tap switches every effect off. Pending cues are cancelled, the room is restored and nothing else plays. Another tap switches effects back on for future events, without replaying anything already on screen.
- **Scores, devices & recovery → Room Lighting Effects:**
  - the toggle, each zone's found/captured status, and the reason when something is wrong
  - **Restore Default Lighting**
  - **Recapture Default Lighting**
  - in rehearsal (or the live lobby), a **test pad**: Buzz per contestant, Correct, Incorrect, Rule-break alarm, Headmaster, a contestant intro and your own intro (lights only, without the TV)

## Status

- [x] Service, transport, choreography, host controls; unit tests (`tests/unit/lighting.test.ts`).
- [x] Graceful when the devices are unreachable: the server ran with "0 devices answered" while the diagnostic panel held UDP 4002, and nothing in the show waits on the lights.
- [x] **Real devices (12 Dec):** discovery found both zones; baseline captured; buzz, correct, buzz, incorrect, alarm and Headmaster each dispatched in ≤ 1 ms; both zones read back exactly as captured afterwards. The show server then discovered both on start.
- [ ] Physical rehearsal of the cinematic scenes in sync with the TV.
