# Opening Ceremony — Keira's Cinematic Introduction (11 Dec 2026)

Third bespoke introduction (after Alise's `docs/24-alise-intro.md` and Keisha's `docs/25-keisha-intro.md`). The
Host's introduction is unchanged.

## The brief (verbatim)

Once Keisha's introduction is complete, proceed directly to Keira's. You don't need to wait for my approval between the two.
Unfortunately, I don't have Keira's original written commentary, so please transcribe her existing narration recording locally and establish the appropriate phrase-level timestamps yourself.
Her theme is Barely Surviving, and she's representing Hounslow.
For additional context, her commentary revolves around:

* Getting 50% in her Year 9 Latin test.
* Winning an Olympic gold medal for taking a shit anywhere.
* Constantly daydreaming and living in her own world.

Existing recording cues:

* Total duration: 58 seconds.
* Final dramatic build-up: 39 seconds.
* Ladies and gentlemen: 48 seconds.
* Name announcement: 56–58 seconds.

Use the actual recording as the authority for the commentary and synchronisation.
Give her an entirely bespoke cinematic introduction with the same exceptional production quality as Alise's. Embrace the absurdity of her commentary and be as creative as you like with the visual storytelling and grand reveal.
Save the recovered transcript in the project documentation for future reference.
Leave my introduction untouched for now. No unrelated engineering or extended regression testing.

## Recovered transcript (from media/show/introduce-keira.mp3)

Transcribed **locally** on this laptop (the audio never left it) with faster-whisper 1.2.1, model `small.en`, word
timestamps; macOS on-device recognition was unavailable (Siri/Dictation off). The model heard her name as "Kira" —
corrected to Keira. The file is **55.80 s** (the brief's 58 s predates the 8 Dec cue check: reveal 54, name end 55.6).
Note: the recording does not mention an Olympic gold medal — the toilet line is "a rather extraordinary penchant for
defecating in absolutely any geographical location" (the visuals nod to the gold medal from the questionnaire).

| Seconds | Commentary |
|---|---|
| 0.00–7.42 | And finally, contestant number three, representing the magnificent borough of Hounslow, |
| 7.96–12.40 | the Duchess of Delusion, the Queen of Questionable Priorities, |
| 12.92–16.40 | an academic powerhouse whose crowning intellectual achievement |
| 16.40–21.16 | remains an astonishing 50% in her Year 9 Latin test. |
| 21.78–27.38 | A woman with a rather extraordinary penchant for defecating in absolutely any geographical |
| 27.38–32.42 | location, because when a girl needs to shit, a girl is going to shit. |
| 33.12–35.62 | A woman who spends so much time daydreaming, |
| 35.78–39.58 | her presence in the physical world is largely considered a part-time commitment. |
| 40.28–44.70 | The Princess of Procrastination, the ambassador of absentmindedness, |
| 45.00–48.04 | the undisputed queen of barely surviving. |
| 49.36–54.56 | Ladies and gentlemen, make some noise for the one, the only, Keira! |

Word timings (seconds):

- And 0.00 · finally, 0.40 · contestant 1.58 · number 1.90 · three, 2.62 · representing 4.28 · the 4.48 · magnificent 5.08 · borough 5.84 · of 6.30 · Hounslow, 6.78
- the 7.96 · Duchess 8.14 · of 8.62 · Delusion, 8.96 · the 10.00 · Queen 10.06 · of 10.42 · Questionable 10.94 · Priorities, 11.54
- an 12.92 · academic 13.04 · powerhouse 13.58 · whose 14.24 · crowning 14.62 · intellectual 15.34 · achievement 15.82
- remains 16.40 · an 16.98 · astonishing 17.26 · 50 17.92 · % 18.62 · in 18.90 · her 19.48 · Year 19.68 · 9 20.00 · Latin 20.30 · test. 20.66
- A 21.78 · woman 22.00 · with 22.20 · a 22.50 · rather 22.64 · extraordinary 22.84 · penchant 23.86 · for 24.20 · defecating 24.62 · in 25.26 · absolutely 25.50 · any 26.12 · geographical 26.86
- location, 27.38 · because 28.38 · when 28.92 · a 29.10 · girl 29.26 · needs 29.40 · to 29.62 · shit, 29.90 · a 30.56 · girl 30.72 · is 31.04 · going 31.38 · to 31.74 · shit. 32.08
- A 33.12 · woman 33.24 · who 33.42 · spends 33.70 · so 33.94 · much 34.36 · time 34.54 · daydreaming, 34.92
- her 35.78 · presence 35.92 · in 36.24 · the 36.46 · physical 36.58 · world 36.88 · is 37.28 · largely 37.52 · considered 37.96 · a 38.40 · part 38.62 · -time 38.82 · commitment. 39.14
- The 40.28 · Princess 40.30 · of 40.72 · Procrastination, 41.12 · the 42.44 · ambassador 42.54 · of 43.00 · absentmindedness, 43.44
- the 45.00 · undisputed 45.12 · queen 45.94 · of 46.34 · barely 46.78 · surviving. 47.30
- Ladies 49.36 · and 49.64 · gentlemen, 50.12 · make 51.08 · some 51.34 · noise 51.62 · for 51.94 · the 52.26 · one, 52.42 · the 53.14 · only, 53.28 · Keira! 54.44

## Implementation status

- [x] **Her own visual language** — a dreamy, pastel, slightly delirious in-flight daydream over Hounslow, with a
  1 % battery in the corner all the way through: a plane skywrites a giant contrail "3" across a lilac dawn
  ("And finally… contestant number three") · a grand "Welcome to the *magnificent* London Borough of HOUNSLOW —
  Twinned with the 05:50 from Heathrow" sign over approach lights, a jet roaring in low on "Hounslow" · "The Duchess
  of *Delusion*" in iridescent script → "Questionable Priorities: 1. Nap 2. Snacks 3. Nap (again) 4. Watch one episode
  (six) 5. Plan to be productive … 47. Survive" · marble columns, a laurelled bust, "An academic POWERHOUSE —
  crowning intellectual achievement:", then her Year 9 Latin paper ("Veni, vidi, vici → I came, I saw, I had a little
  sit down"; "Decline ‘mensa’ → No thank you") with **L %** circled in red pen on "50" (L = 50 in Roman numerals),
  decoding to 50 %, "Satis." (= enough) · a spinning globe filling with loo-roll map pins on "geographical location",
  a GOLD · ANY LOCATION medal, then a motivational poster: DETERMINATION — "When a girl needs to [BLEEP]… a girl is going
  to [BLEEP]" (bleeps on the two swear words) · soft-focus daydream bubbles orbiting "daydreaming…" and a CONTRACT
  OF PRESENCE stamped PART-TIME · "The Princess of Procrastination" (a progress bar stuck at 99 % — Remind me later
  ×n) · "The Ambassador of Absentmindedness" (keys, phone, purse… drifting away from a LOST & FOUND) · caution tape,
  an ECG going faint, "VITALS: TECHNICALLY PRESENT · WILL TO LIVE: LOW · SNACKS: CRITICAL", **BARELY SURVIVING** ·
  **the reveal**: an aircraft cabin — window, FASTEN SEATBELTS glowing, a cabin-announcement screen (Flight QB003 ·
  Hounslow · Final approach), dusk clouds rushing past, "Ladies & Gentlemen… make some noise for…", the blind comes
  down for landing on "the one…", "THE ONLY…" — and on "KEIRA" the blind snaps up onto her card, sunlight floods in,
  paper planes burst out and the camera flies through the window; then the existing applause.
- [x] Her name never appears before the payoff (checked by the spec). Same engine as the other two: a pure function of
  the narration clock, only with her real recording; cues, music, reactions, Replay, handover unchanged
  (`KeiraSequence` in `CINEMATICS`, `tv/Ceremony.tsx`).
- [x] Headlines in Keisha's and Keira's intros use `inkOutline` (no -webkit-text-stroke contour artefacts).

Verification (11 Dec): typecheck, unit tests, build; `cinematicIntros.spec` (all three contestants' intros with the
real recordings, Chromium + WebKit) and `phase21.spec`; every shot reviewed frame by frame at 1920×1080. Not yet seen
on the real TV.
