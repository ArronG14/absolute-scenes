# 30 — The Grand Finale (show day, 12 Dec 2026)

The final production implementation before the hard feature freeze. The producer brief ("FINAL PRODUCTION IMPLEMENTATION — THE GRAND FINALE") asked for the whole closing ceremony to be rebuilt as native motion graphics, choreographed around seven new announcer recordings. **It replaces the prerecorded finale trailer**, which is no longer played. The trailer slot and its `tv.mediaEnded` handling are kept so older saves still load.

**What hasn't changed:** awards (definitions, eligibility, recipients), DECLASSIFIED, the Night in Numbers statistics, the scoring, `computePodium` with its tie handling (`show.tiebreak` only reorders exactly tied scores), role-filtered views and credits.

## Running order (every major stage is the Host's tap)

| Stage | TV | Host desk primary (`desk.ts`) |
|---|---|---|
| End of Games (`transition`, no next game) | `finale/EndOfGames.tsx`. Each of the ten games is stamped FULL TIME, then "The games are over", then "…far from over". No standings. | 🏆 Begin the awards ▶ |
| Awards (`awards`) | `Awards.tsx`. Opening titles on the first award, then a colour identity per award: the citation typed out, a 3D trophy and THE NOMINEES. On Reveal: the envelope opens, a spotlight roams the nominees, then a flash, the winners and the statistic. | Reveal: … ▶ / Next award ▶ |
| DECLASSIFIED | unchanged | as before |
| Night in Numbers (`finale.step = 'retro'`) | `finale/NightInNumbers.tsx`. A slot-machine opener, then one chapter per statistic: odometers, the running order, head-to-head bars, a clock, the cards. It holds on a "That was the night" wall. | 👑 Begin the Grand Finale ▶ (holds until the numbers end) |
| Introduction (`'intro'`) | `bfqoty_finale_intro.mp3`. The gold hairline, light shafts igniting on each phrase, the title forged letter by letter, the three contestants rising on identical plinths. It holds. | 🥉 Reveal third place ▶ (holds for the narration) |
| Third place (`'third'`) | `bfqoty_3_<id>.mp3`. A spotlight roulette over all three (driven by phrase count, not the result). On the hush: CLACK, darkness, silence and heartbeat rings. On the name onset: a bronze flash, a shockwave and the medal. Then TWO CONTENDERS REMAIN, held. | 🏆 Crown the champion ▶ (holds) |
| Champion (`'champion'`) | `bfqoty_winner_<id>.mp3`. The two contenders are lit alternately, phrase by phrase, with the trophy between them. A tension fuse runs, and the delivery escalates. On the hush: black, silence and heartbeats. On the name onset: white flash, shockwave, crown, trophy, fireworks and cannons. The runner-up appears alongside. | 📊 Final standings ▶ (holds) |
| Final standings (`'standings'`) | Metal podium, scores rolling in on odometers, a crown on the champion. | 🎬 Roll the credits ▶ |
| Credits | The roll (55 s), then a sign-off that stays on screen. Nothing closes or returns to the lobby. | — |

**Holds and recovery.** Each step stores `finale.holdUntil`, the server time when its narration or animation ends. Until then `show.finaleStep` refuses with "Still playing — N s", and the desk dims its primary with a countdown.

- **Skip ahead:** "⏭ Skip ahead (narration or animation stuck)" sends the same step with `force: true`.
- **Duplicate taps:** a repeated tap gets "Already done"; a step out of sequence gets "Out of order".
- **Missing audio:** when a recording isn't on the laptop (`env.finaleAudio`, from `showMediaStatus`), the hold uses the short native fallback.

## Recordings and cue points

The seven files live in `media/show/finale/` (git-ignored) and are configured in `content/show/whole-show.json → media.finaleNarration`. Each file has **its own** cue sheet under `cues`.

**How the cues were measured:**
- **Method:** 10 ms RMS-energy analysis of each file (macOS `afconvert`, Python).
- **No transcript:** no speech-to-text tool was available. The system recogniser needed a permission prompt, which was cancelled.
- **The pattern:** every placement file has the same shape: a short common word (~0.6 s, the same length in all six), then a hard silence of 1.2–3.3 s, then a loud ~1–1.5 s burst. The burst is the name: it is the only segment whose position differs per contestant.
- **Recheck:** confirm the cues by ear on the TV speakers.

| File | Duration (s) | Hush: word before the pause (s) | **Name onset (s)** | Name end (s) | Escalates (s) |
|---|---|---|---|---|---|
| `bfqoty_finale_intro.mp3` | 48.43 | — | — | — | 39.02 (triptych at 18.88) |
| `bfqoty_3_alise.mp3` | 40.52 | 36.42 | **38.69** | 39.85 | 20.13 |
| `bfqoty_3_keisha.mp3` | 41.25 | 37.25 | **39.95** | 41.04 | 20.68 |
| `bfqoty_3_keira.mp3` | 39.47 | 36.15 | **38.38** | 39.32 | 20.85 |
| `bfqoty_winner_alise.mp3` | 87.80 | 82.51 | **86.05** | 87.47 | 56.17 |
| `bfqoty_winner_keisha.mp3` | 85.24 | 79.53 | **83.42** | 84.96 | 54.38 |
| `bfqoty_winner_keira.mp3` | 82.60 | 79.41 | **81.19** | 82.37 | 53.16 |

- Keisha's third-place file has a faint breath (about −50 dB) at 39.25 s. The voiced name starts at 39.95 s.
- `beats` holds the phrase onsets (pauses of 0.3 s or more). The lights, roulette hops and camera hits follow them.
- **To retime one:** edit its entry in `whole-show.json`. No code change is needed; the server reads it at start-up.

## Synchronisation rules (`src/client/tv/finale/narration.ts`)

- **Playback:** only the TV plays the narration (`playVoice`, Web Audio). Phones and the host play nothing.
- **Sync:** each scene is a pure function of the recording's actual playback position (`voiceClock`), read about 20 times a second. The decisive reveal is the first frame at or after `name`. In the browser test it landed within one frame of the measured onset.
- **Start:** the narration begins `FINALE_LEAD_MS` (1.6 s of black) after the tap.
- **Reload mid-narration:** a TV that reloads joins at the right offset.
- **Reload after the end:** a TV that reloads never replays; it shows the held scene.
- **Duplicates:** a new step stops the previous voice, so two narrations never overlap.
- **Failure:** if the file is missing, can't be decoded or audio is locked, a short `FALLBACK_CUES` sheet runs on the wall clock, so the ceremony always progresses.
- **Music** (`AudioDirector` + `setFinaleStage`): the lead-in is silent, a bed runs under the announcer (ducked by the voice), a stronger bed takes over when the delivery escalates, and there is **no music at all from the hush until the name**. The name triggers the celebration stings, then a bed for the held scene.
- **Diagnostics:** the scene root carries `data-narration`, `data-audio` (`file` or `fallback`) and `data-pos`, for tests and devtools.

## Privacy

- **Before each reveal:** the TV view's `podium` stays masked until its reveal step (unchanged).
- **Personalised recordings:** `finale.voice.third` and `.winner` (file plus cue sheet, whose timings differ per person) are sent only from the step that reveals that person, via `narrationTarget`.
- **Preloading:** `voice.preload` lists all seven files, so preloading hints at nobody.
- **Phones:** they never receive finale data.
- **Ties:** `narrationTarget` returns null for an unresolved tie. The reveal then runs natively without narration, and the desk shows "⚠ That place is TIED — resolve the tie-break below first". It never re-ranks anyone.
- **Night in Numbers:** it may show genuine per-person splits (buzzes, offences, detentions, successful reports). It never shows points, accuracy or standings.
- **Award nominees:** the nominees shown before a reveal are everyone eligible, plus the Host for Most Wanted.

## Rehearsal

On the rehearsal bar (with all three seats registered): **🏆 Finale scenario…** offers all six orders (for example "Alise 1st · Keisha 2nd · Keira 3rd").
- **What it does:** `show.rehearseFinale` clears that rehearsal's scores and gives them `300 / 263 / 226` as adjustments, then goes to End of Games. The real `computePodium` does the ranking.
- **Where it works:** rehearsal and test mode only.
- **After the scenario:** go through the desk. Skip DECLASSIFIED, then use Skip ahead to cut Night in Numbers short.

## Files

- `src/shared/finale.ts`: cue types, `FINALE_LEAD_MS`, `FALLBACK_CUES`, `AFTER_NAME`, `NIN`, `narrationTarget` and `stepSeconds`.
- **Engine:**
  - `show.ts`: `show.finaleStep` (order, hold, force), `show.rehearseFinale`, `finaleHoldUntil`, `finaleVoiceView`, `awardNominees`.
  - `production.ts`: retro splits.
  - `desk.ts`: labels, hold and Skip ahead.
  - `server/content.ts`: slots. `server/index.ts`: `env.finaleAudio`.
- **TV:**
  - `finale/stage.tsx`: GoldRoom, Beam, FramedPortrait, Plinth, Odometer, Medal, Flash, Shockwave.
  - `finale/narration.ts`, `finale/GrandFinale.tsx`, `finale/NightInNumbers.tsx`, `finale/EndOfGames.tsx`.
  - `Awards.tsx`, `Finale.tsx` (router and credits), `AudioDirector.tsx`.
  - `finaleTiming.ts` was removed.
- **Host:** `HostApp.tsx` (dimmed primary with countdown; the finale-scenario picker).
- **Tests:**
  - `tests/unit/grandFinale.test.ts`: three outcomes, holds and force, fallback, ties, rehearsal.
  - `tests/e2e/grandFinale.spec.ts`: the three outcomes with the real recordings (reveal-on-name check), plus missing audio with reloads.
  - Older specs moved to `runGrandFinale` (`fixtures.ts`).

## Status

- [x] Seven recordings imported, measured and mapped (per-file cue sheets).
- [x] End of Games, awards staging, Night in Numbers, introduction, third place, champion, standings and held credits.
- [x] Manual progression with holds and Skip ahead; duplicates refused; ties fall back to no narration.
- [x] Missing or failed audio falls back; reloads never replay or reveal early (browser-tested).
- [x] Real recordings in Chromium: the three producer outcomes pass; the first revealed frame lands within 0.35 s after each measured name onset (audio clock).
- [ ] Heard on the real TV speakers: levels of narration vs beds vs stings, and the name cue points by ear.
- [ ] Physical rehearsal on the TV laptop and iPad.
