# Opening Ceremony — Keisha's Cinematic Introduction (11 Dec 2026)

Second of the bespoke introductions (after Alise's, `docs/24-alise-intro.md`); Keira's and the Host's are unchanged.
Producer: "As with Alise, you have complete creative freedom… Give Keisha an entirely bespoke introduction, not a
reskin of Alise's."

## Final recorded commentary (as supplied)

Keisha — Final Recorded Commentary
Theme: Organised Mess
Representing: The Big Apple, New York City
[booming announcer voice] And now... contestant NUMBER TWO!
[proudly] Representing... THE BIG APPLE... NEW YORK CITY!
The queen of dramatics! The master of making a mountain out of a molehill!
[short pause]
[triumphantly] Having successfully survived a twelve-month battle with unemployment, she enters tonight's competition as the UNDISPUTED world champion of overreacting!
[dramatic tone] Capable of turning two plus two...
Into a NATIONAL EMERGENCY!
[short pause]
[deadpan] A woman whose relationship with artificial intelligence has reached the point where even washing her hair...
[dramatic pause]
Requires technological intervention.
[building excitement] The princess of panic!
The duchess of overthinking!
The undisputed queen of ORGANISED MESS!
[long dramatic pause]
[booming, euphoric announcer voice] LADIES AND GENTLEMEN... MAKE SOME NOISE FOR THE ONE... THE ONLY...
[shouts, drawn out] KEISHAAAAAAA!
Existing recording cues: total 00:51 · build 00:36 · ladies and gentlemen / lighting 00:43 · name 00:49–00:51.

## Timing (measured, 11 Dec — `afconvert` + speech-energy phrases; `AT` in `src/client/tv/intros/KeishaIntro.tsx`)

And now 0.16 · contestant 1.2 · NUMBER TWO 2.5 · Representing 3.42 · BIG APPLE 4.56 · NEW YORK CITY 5.86 ·
dramatics 7.66 (hit 8.3) · mountain 9.6 (erupts 10.6) · molehill 11.4 · survived 13.36 · twelve-month 15.8 ·
enters 17.92 · UNDISPUTED 19.64 · world champion 20.8 · overreacting 21.46 · two plus two 23.54 · NATIONAL EMERGENCY
25.82 · AI 28.2 · washing her hair 31.32 · (pause) · technological intervention 34.24 · princess of panic 36.7 (37.3) ·
duchess of overthinking 38.36 (39.3) · queen of 40.34 · ORGANISED MESS 42.34 · LADIES AND GENTLEMEN 44.44 · make
some noise 46.38 · THE ONE 47.44 · THE ONLY 48.4 · KEISHAAA 49.54–50.86 (file 51.41 s). Cue sheet unchanged.

## Implementation status

- [x] **Her own visual language** — New York signage and tabloid energy crossed with her card's planner world:
  label-maker tape types "AND NOW… / CONTESTANT", then the red 2-line subway bullet rolls in (and rides in the corner
  like a station sign until the platform) · a glossy red apple rises over a lit Manhattan skyline like a harvest moon,
  "THE BIG APPLE", a green street sign swings in: New York City · a Broadway programme drops: "The Queen of Dramatics —
  Now playing · Indefinitely · ★★★★★ ‘Exhausting.’ — Everyone" · a mole pops out of a 2 cm molehill, which erupts
  into a snow-capped peak with a flag (ACTUAL PROBLEM: 2 cm / PERCEIVED: 8,849 m) · a fight-night poster "Contestant
  Nº 2 vs Unemployment — 12 rounds, one a month — Madison Square Sofa", a wall calendar flipping JAN→DEC and a
  SURVIVED stamp · boxing-ring ropes, "she enters tonight's competition as…", a gold championship belt (WORLD
  CHAMPION Nº 2), "OF OVERREACTING!" and a seismograph going off the scale · a calm whiteboard "2 + 2 =" → an
  emergency broadcast: soft amber beacons (two slow sweeps), NATIONAL EMERGENCY chyron, ticker "2 + 2 STILL EQUALS 4 ·
  OFFICIALS URGE CALM" · deadpan: a generic assistant chat, MESSAGES TODAY counting to 1,284, history scrolling, "how
  do I wash my hair", a long "Thinking…" through the pause, then "Here's a simple 47-step plan — Step 1: Locate your
  hair…" · a tiara'd PANIC button pressed on the beat · an overthinking mind-map exploding out of one "ok." text ·
  a perfect colour-coded TO DO / DOING / PANIC sticky-note board that bursts on "ORGANISED MESS" (label-maker tape
  titles, sticky-note confetti) · **the reveal**: a tiled subway platform (mosaic band lettering: LADIES & GENTLEMEN →
  MAKE SOME NOISE FOR → THE ONE… → THE ONLY…, "Contestant Nº 2 · All stops"), headlights washing along the tiles, the
  2 train roars in and stops dead on THE ONLY…, and on "KEISHAAA" its doors slide open on her card — sticky notes
  burst out and the camera pushes through the doors; then the existing applause.
- [x] Her name never appears before the payoff (checked by the spec).
- [x] Same engine as Alise's: a pure function of the narration clock; only with her real recording; cues, music,
  reactions, Replay and handover unchanged. Ceremony now registers cinematics per contestant (`CINEMATICS` in
  `tv/Ceremony.tsx`); shared timing maths in `tv/intros/motion.ts`.

Verification (11 Dec): typecheck, unit tests, build; `cinematicIntros.spec` (both intros with the real recordings,
Chromium + WebKit) and `phase21.spec`; every shot reviewed frame by frame at 1920×1080. Not yet seen on the real TV.
