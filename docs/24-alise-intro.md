# Opening Ceremony — Alise's Cinematic Introduction (11 Dec 2026)

Authority for Alise's introduction visuals and the champion title wording. The other three introductions are
unchanged (to follow if this one is approved).

## The brief (verbatim)

Opening Ceremony — Alise's Cinematic Introduction
Once you have completed the current host experience refinements, I want you to undertake a purely creative production enhancement.
We are going to start with Alise's introduction. If we love the result, we will subsequently enhance the other three introductions.
Creative ambition
I want to transform Alise's existing introduction into an absolutely spectacular, bespoke motion graphics sequence, choreographed around the announcer's commentary.
Think professional television production, international sporting events, Hollywood title sequences and extravagant award ceremonies.
I am giving you extensive creative freedom here. I want you to freestyle.
This should go considerably beyond animated typography, basic transitions and generic illustrations. I want genuine visual storytelling, cinematic composition, beautiful motion design, depth, atmosphere and exceptional attention to detail.
The commentary is intentionally ridiculous, but the production should treat it with almost absurd levels of prestige and seriousness. That contrast is part of what makes it funny.
Alise's creative identity

* Theme: Expensive Chaos.
* Representing: The Reading Rastas.
* Personality: Extravagance, intelligence, authority, luxury and controlled chaos.

Interpret these however you see fit.
Final recorded commentary
Contestant... NUMBER ONE!
Representing... THE READING RASTAS!
The hostess with the mostess! The Mother of Dragons!
A woman with a Reading postcode... and the spending habits of a Dubai MILLIONAIRE!
An Olympic gold medallist in uncovering information she was NEVER supposed to know.
A FIRST-CLASS law graduate who has dedicated her legal expertise exclusively to winning family arguments!
A woman who insists she doesn't care...
Despite OVERWHELMING evidence to the contrary.
The queen of cross-examination!
The undisputed empress of EXPENSIVE CHAOS!
LADIES AND GENTLEMEN... MAKE SOME NOISE FOR THE ONE... THE ONLY...
ALIIIIIIIISE!
Synchronisation and choreography
Inspect the actual supplied narration recording and establish accurate timestamps for the relevant phrases, punchlines, pauses and dramatic emphasis.
Use local transcription or audio alignment tooling if useful.
The animation should feel deliberately choreographed around the announcer's performance, rather than like an unrelated visual sequence playing alongside it.
You have complete creative freedom over which moments deserve visual treatment and which benefit from darkness, restraint or anticipation.
There is no requirement to animate every sentence, nor is there a fixed 15-second animation window.
Use the existing narration duration as your canvas.
The Grand Reveal
Alise's existing introduction is approximately 47 seconds long:

* Final dramatic build-up begins around 00:33.
* Ladies and gentlemen begins around 00:40.
* Name announcement occurs around 00:45–00:47.

Use the actual recording and existing configured cues as your timing reference.
You are also encouraged to enhance the grand reveal itself.
If you believe theatrical curtains opening, sweeping spotlights, cinematic camera movements, extravagant stage effects, atmospheric particles, dramatic transitions or an entirely more ambitious reveal choreography would improve the experience, absolutely pursue it.
You are not restricted to the existing visual implementation.
Retain the personalised contestant card and its information, but feel free to significantly elevate how it is presented and revealed.
The final name announcement and applause should feel like a genuine event.
I want the introduction to build towards an unforgettable payoff, rather than simply ending with another animation.
Technical and production requirements

* Preserve the existing narration recording and duration.
* Synchronise the visuals accurately to the audio.
* Preserve existing host-controlled ceremony progression.
* Maintain smooth playback at television resolution.
* Preserve reliable replay behaviour.
* Avoid excessive flashing and aggressive strobing.
* Keep everything compatible with the existing local show environment.
* Do not require additional media assets or paid generation from me.

Use whatever appropriate rendering techniques you believe will produce the strongest result, whether that involves Canvas, SVG, WebGL, sophisticated layered compositions, procedural effects or other suitable approaches.
Minor championship wording correction
Separately, remove the phrase "Overall Grand Motherfucking Winner" wherever it appears in the application. The overall championship winner should simply be celebrated as the Grand Champion.
This is a wording correction only; do not otherwise modify the finale or championship presentation.
Scope
Alise's introduction only, alongside the minor championship wording correction above.
Do not modify the other three introductions yet.
Do not create comparison modes, preview systems, additional configuration controls or unnecessary rehearsal features.
Do not modify gameplay or unrelated application functionality.
Simply deliver the best possible version of Alise's introduction using the existing ceremony and rehearsal infrastructure.
Perform proportionate targeted verification, typecheck and production build, create a local checkpoint and make it available for me to experience.
No full-show regression is required for this isolated creative enhancement.
Do not push without my approval.
Final direction
You have seen the production quality we have achieved throughout this application.
I want this introduction to meet or exceed that standard.
Approach this as a creative director, motion designer and theatrical production specialist.
Do not play it safe creatively. Do not feel constrained by the existing animations.
Be imaginative, extravagant, ambitious and theatrical.
Surprise me.

## Timing (measured from the recording, 11 Dec)

No transcription tools on this laptop (and none downloaded): the file was decoded with macOS `afconvert` and split
into phrases by speech energy, then matched to the script in order. Seconds from the narration's start
(`AT` in `src/client/tv/intros/AliseIntro.tsx`):

Contestant 0.14 · NUMBER ONE 1.2 · Representing 2.84 · READING RASTAS 4.0 · hostess 5.96 · mostess 7.16 ·
Mother of Dragons 8.06 (hit 8.9) · Reading postcode 10.2 · spending habits 12.36 · Dubai 13.46 · MILLIONAIRE 14.08 ·
Olympic 15.46 · gold 16.24 · uncovering 17.06 · NEVER 18.8 · FIRST-CLASS 20.64/20.92 · legal expertise 22.3 (beat
22.74) · family arguments 24.9 / 26.2 · insists 27.86 · doesn't care 29.16 · Despite 30.58 · OVERWHELMING 31.0 ·
queen 33.54 · empress 35.96 · EXPENSIVE CHAOS 38.22 · LADIES AND GENTLEMEN 40.38 · make some noise 42.44 ·
THE ONE 43.52 · THE ONLY 44.46 · ALIIIISE 45.68–47.14 (file 47.49 s). The configured cue sheet (build 33,
spotlights 40, reveal 45, name end 47) is unchanged and still drives the server, the music and the applause.

## Implementation status

- [x] **The sequence** (`src/client/tv/intros/AliseIntro.tsx`), black lacquer and gold throughout, each line its own
  world: a gold light-line → a monumental gold **Nº 1** with a shockwave · a gilded laurel crest assembling leaf by
  leaf (RR monogram, a tiny red-gold-green bar) → a crimson ribbon unfurling **THE READING RASTAS** · a silver cloche
  lifting on champagne bubbles: **The hostess with the MOSTESS** · a fire-lit dragon silhouette sweeping through
  embers: **DRAGONS** · deliberately humble: a council street sign, "Reading RG" · a whip to a gold Dubai skyline
  rising, a SPENT TODAY meter racing to £9,999,999 and a coin-and-banknote shower on **MILLIONAIRE!** · a gold medal
  swinging in ("Olympic champion · information retrieval"), four classified files un-redacting ("the surprise party",
  "the other group chat"…), **NEVER SUPPOSED TO KNOW** stamped on the beat · a First Class Honours certificate
  ("awarded to Contestant Nº 1"), the gavel striking exactly on the beat, FAMILY ARGUMENTS WON 247 LOST 0, the scales
  tipping, **CASE CLOSED** · restraint: everything drains to a single grey line, “I don’t care.” · an evidence board
  exploding with exhibits and red string, **OVERWHELMING EVIDENCE** hazard tape · red velvet, light shafts and a
  descending 3D crown: **The Queen of Cross-Examination** · a vortex of coins, notes and documents, then **EXPENSIVE
  CHAOS** in chrome with a burst · one held breath of black · **the theatre**: red velvet curtains, a valance with
  chasing marquee bulbs, footlights, three spotlights sweeping the velvet ("Ladies & Gentlemen" → "Make some noise
  for" → "The One…" → "The Only…"), converging and the curtains trembling → on "ALIIIISE" the curtains fly apart on a
  gold bloom and confetti cannons, onto her card already mid-entrance; then the existing applause.
- [x] Her name never appears before the payoff (checked).
- [x] Clock: a pure function of the narration position, read every frame from the ceremony's own clock (the playing
  file's Web Audio position, else the server-synced wall clock) — frame-accurate to the voice, exact on Replay, and a
  reconnecting TV joins at the right shot. One-shot bursts never replay on a late join. Soft blooms only, no strobing.
- [x] Integration (`tv/Ceremony.tsx`): only for Alise, only with her real recording (≥ 47.14 s); the server cues
  (reveal 45, applause), the music beds, stings, reactions, the Host's End applause / Replay and the handover are
  unchanged. Without the file (or under shortened test timings) the original black → spotlights → card plays.
- [x] **Grand Champion**: the finale's champion title (`tv/Finale.tsx`) now reads "Grand Champion"; nothing else in the
  finale changed.

Verification (11 Dec): typecheck clean; 384 unit tests; production build; new `aliseIntro.spec` (Chromium + WebKit:
the real recording and cue sheet, the sequence in place of the black screen, no name before the reveal, the card
hidden until the curtains part, the layer giving way to her card with actual name + nickname, the handover after the
applause); `phase21.spec` (the other intros and the ceremony unchanged), both browsers; every shot reviewed frame by
frame at 1920×1080. **Not yet seen on the real TV with the real audio levels.**
