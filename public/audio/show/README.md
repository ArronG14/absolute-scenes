# Show audio library (Phase 2 §5)

Every file in this folder is **original audio generated in this repository** by `scripts/make-show-audio.ts` (oscillators, noise, filters and a small reverb — `scripts/audio/dsp.ts`). No samples, recordings, downloads or third-party assets are used, so there is **no external licence**: it is project-owned and free to use. Rebuild with `npm run audio:build` (deterministic; macOS `afconvert` produces the AAC `.m4a` files, elsewhere it keeps WAVs). `manifest.json` lists every cue (kind, loop, length, gain); the client imports a copy from `src/client/audio/manifest.json`.

| Cue | Kind | Used for |
|---|---|---|
| lobbyLoop | music loop | Registration lobby, between games |
| entrance | music | Host entrance (drum roll → fanfare → applause) |
| introSting / introBed | sting / loop | Contestant intros and the Headmaster |
| actTitle | music | Act I/II/III title cards (timpani roll → orchestral hit) |
| gameTitle / demoBed | sting / loop | Game title sequences; demos and ready holds |
| suspenseLoop / victory / drumrollShort | loop / music / sting | ROUND COMPLETE hold; round-winner reveal |
| leaderboardRace / lockIn | music / sting | Leaderboard bar-chart race and final lock-ins |
| siren | sting | RULE BREAK! (~2 s) |
| schoolBell / stamp | sting | Headmaster detention (~2 s bell) + GUILTY |
| royalFanfare / gavel | sting | House Rule proclamation |
| immunityUnlock / immunityRedeem | sting | Diplomatic Immunity unlocked / invoked |
| varSting / varLoop / verdictStands / verdictOverturned | sting / loop | VAR check |
| shotTime | sting | Shot Time (party horn, clinks, fill) |
| newsSting / newsLoop | sting / loop | Breaking News |
| intermissionLoop | loop | Intermission |
| pointsUp / pointsDown | sting | Host’s discretionary points |
| correct / incorrect | sting | Game correct/incorrect feedback (replaces the synth beeps) |
| awardsLoop / trophyReveal / drumRoll / applause | loop / sting | Awards ceremony |
| retroMusic | music | Finale retrospective (escalating; climax lands on “And it all comes down to this”) |
| clack / bassImpact | sting | Theatre lights off → silence → impact |
| podiumSuspense / thirdReveal | loop / sting | Concealed podium; third place |
| championCrescendo / fireworks / applauseHuge / confettiPop | music / sting | The champion celebration |
| creditsMusic | music loop | Closing credits (also the Shot Time party bed) |
| crickets, booing, sadTrombone, gasp, airHorn, awkwardSilence, suspense | sting | Soundboard |
| registered, slam, whooshUp, whooshDown, tick, techBeep | sting | UI moments |
| ceremonyDrone / ceremonyBuild1–5 | loops | Phase 2.1 introductions: restrained bed under each narration, then build-ups of rising intensity (same tempo/key, crossfaded on the narration's cue points) |
| ceremonyCelebrate / applause | music / sting | A contestant's name lands (≥5 s applause) |
| hostTriumph / stadiumCheer / fireworks | music / sting | The host's name lands (~18 s stadium cheering and whistles) |
| spotlightOn | sting | Theatre spotlights snap on |

`npm run audio:build -- --ceremony-only` re-renders just the ten Phase 2.1 cues.

To swap any cue for a different file, replace the `.m4a` with the same name (keep the length similar for loops) — no code change.
