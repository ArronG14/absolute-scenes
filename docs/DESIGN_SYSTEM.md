# Design system — Questionable Behaviour

Direction: contemporary, slightly retro British gameshow graphics. Flat colour, thick ink outlines, hard offset shadows, oversized condensed type, playful geometry. **Not** dark/neon/glass/gradient/HUD.

## Tokens (`src/client/design/tokens.css`)

- **Palette**: cream `#f6eedc`, paper `#fffaf0`, ink `#1a1714`, sunflower `#f5b700`, tomato `#e8513a`, cobalt `#2f4fd8`, mint `#36c28a`, bubblegum, sky. Semantic `--correct` (green `#18a35e`) / `--incorrect` (red `#e23b2e`) / `--locked`.
- **Theme slots**: `--theme-bg`, `--theme-surface`, `--theme-accent`, `--theme-accent-2`, `--theme-accent-3`. Games override these via `GAME_THEMES` (`design/themes.ts`), so each game can have its own personality while keeping type, outlines and motion.
- **Type**: `--font-display` Bricolage Grotesque Variable at weight 800, width ~78% (`.display`); `--font-serif` DM Serif Display Italic for editorial asides (`.serif`); body uses Bricolage at text weights. All bundled locally, so it works offline.
- **Shape**: `--line` 3px / `--line-thick` 5px outlines, small radii (6–12px, never pill cards), `--drop` / `--drop-l` hard offset shadows.
- **Spacing**: `--s1`…`--s8` (4 → 64px).
- **Motion**: `design/motion.ts` springs `pop`, `slam`, `soft`; `isRecent()` so one-off animations don't replay on reconnect. Reduced-motion is respected.
- **Texture**: `.halftone` dot pattern (printed-paper feel).

## Contestant colours (`src/shared/palette.ts`)

Eight colours: Tomato, Cobalt, Sunflower, Mint, Bubblegum, Tangerine, Teal, Plum. Each has a paired ink colour (dark or white) that keeps text ≥ 4.5:1. The colour becomes the whole phone background and the TV slab, so identity reads from across the room.

## Surfaces

- **TV**: design at 1920×1080 inside `<Stage>`; it scales and letterboxes to any screen. Each state is its own full-screen composition (lobby QR, trailer, game intro, stage intros in stage colours, question layouts, takeovers). No persistent chrome. Question text auto-sizes by length (`questionFontSize`). All words are laid out from the start so the reveal never reflows.
- **Host phone**: restrained. Ink header, cream body, one sticky action bar with only the valid controls, big touch targets, secondary controls (scores, devices, recovery) in a collapsible drawer.
- **Contestant phone**: a gadget in their colour. Giant buzzer, chunky option buttons, explicit locked/waiting states, celebratory result cards.

## Branding

All show strings come from `src/config/brand.ts` (name, wordmark line split, edition, tagline, date, join prompt). The running order is in `src/config/show.ts`. Game titles come from content/config, never hard-coded in components.

## Sound (`design/sound.ts`)

Named game cues (`buzz`, `correct`, `incorrect`, `tick`, `lock`, `reveal`, `whoosh`, `timeup`, …) live in `src/client/design/sound.ts`; those listed in `SHOW_CUES` play from the generated library in `public/audio/show/` (Phase 2), the rest are Web Audio synthesis. Music beds are chosen in `src/client/tv/AudioDirector.tsx`. The TV shows an "Enable sound & fullscreen" button when the browser blocks audio.

## Rules of thumb

- Colour serves composition: big flat fields, one accent per moment.
- Outline + offset shadow on anything "physical" (cards, buttons, slabs).
- Slight rotations (−4° to 3°) for energy; never on body text.
- Readability first: nothing decorative behind text.

## Game identities (segment graphics packages)

Shared DNA everywhere: Bricolage display type, DM Serif italic asides, ink outlines, hard offset shadows, halftone/paper textures, contestant nameplates, the 1920×1080 stage and the scene wipe. Each game then brings its own palette, motifs, composition, reveal and sound cues (`GAME_THEMES` in `design/themes.ts`).

| Game | Palette | Motifs | Signature moment |
|---|---|---|---|
| 01 Big Fat Quiz | cream, sunflower, cobalt, tomato | outlined Q numerals, stage-colour takeovers | buzz colour flood; CORRECT / INCORRECT stamps |
| 02 Bullshit or Britain | tabloid red `#c32626`, newsprint `#f5ecd7`, ink `#211c18` | red masthead + ears, dateline, EXCLUSIVE burst, serif title, bylines | rubber-stamp verdict slams on then settles onto the masthead; winners pop onto the verdict box |
| 03 Out of Order | coral, mustard, muted blue, mint, lavender on graph-paper cream | physical cards, letter discs, timeline arrow, position discs, date stamps | cards lift and travel into chronological order, then dates thud on; PERFECT TIMELINE banners |
| 04 A Shot in the Dark | forest green `#193b34`, gold `#f5b900`, cream, vermilion | concentric target rings, target emblem, guess "tickets" | held guesses → slot-machine answer reels → escalating precision ribbons → BULLSEYE jackpot |
| 05 The Connection | navy `#18263d`, cream `#f5ecd7`, mustard `#f5b900`, ink `#211c18`, frost `#bde9f5`, string red | pinned evidence cards with EVIDENCE tape backs, push pins, hint strips, red string | cards flip over; red string links the pins; frost creeps over frozen nameplates/buzzers and shatters on thaw (`IceLayer`) |

| 6A Name That Tune | cream `#f5ecd7`, hot pink `#ff4f8b`, blue `#2f4fd8`, yellow `#f5b700`, mint | giant outlined vinyl on a coloured sleeve, flat equaliser, tier ladder (1s/2s/3s/5s + clue), points tile | spinning record + bars while a clip plays; contestant-colour circle wipe + name slam on buzz; NOT QUITE stamp; ARTIST REVEALED! takeover; win splash with breakdown and confetti |
| 6B Finish That Lyric | ink-blue stage `#1d2340`, cream floorboards, pink/yellow/mint | contestant spotlight cone, microphone, chunky nameplates, blank word slots | FINISH THAT LYRIC! slam at the cut; THE FLOOR IS OPEN: plate wobble → trapdoor flaps → fall + BOING → pink sunburst takeover → stealers sweep in; STEALS! flash; words drop into the blanks on reveal |
| Whole show (overlays) | per moment: RULE BREAK! red + yellow/ink hazard stripes; Headmaster cobalt; New House Rule sunflower proclamation card; REPEALED red stamp on ink; immunity mint + shield; Shot Time pink; VAR dark navy scan line; Breaking News navy + red bar + ticker; technical difficulties colour bars | full-screen takeovers above the (still mounted) game scene; no exit fades (ghosting); 1 Hz pulses only, no strobing | round winner slabs in contestant colour; tie wheel lands on the persisted draw; welcome/Headmaster and House Rules explainer cards (native, host-paced) |
| 08 The Blind Bet | purple `#29183E`, gold `#F7CD68`, cream `#F5ECD7`, green/red stakes | flat rotating sunburst, cream category card, oversized gold numbers (24-step `inkOutline` above 200 px), ±stake tiles, contestant-colour slabs | bid punch on +1; "Bids are in" → colour flash with name + amount; final-10 s pulse and horn; NAILED IT / BUST takeovers; sudden-death face-off cards with OUT stamps; native animated rules screen (`RulesScreen`) |
| 07 The Specialist Round | dark ink `#121320`, cream, gold `#f5b900`, green/red/amber counters | flat spotlight cone in the contestant's colour, chair silhouette, enormous MM:SS, counter tiles | title card with the subject sign; counter punches; red pulse in the last 10 s; FINISH THE QUESTION bar; Clean Sweep colour takeover |

| Phase 2 production | per moment: lobby cobalt + bulbs; act titles red curtains/gold; chalkboard green (Headmaster/detention); royal purple + gold (House Rules); navy + gold (immunity); blue monitor (VAR); pink party (Shot Time); news navy/red; awards black + metallic gold; finale black/gold with light beams | `src/client/tv/kit.tsx` (Big, Sunburst, Spotlights, Bulbs, Stamp, NamePlate, Stripes, Halftone), glossy 3D objects (`Glossy3D`), canvas particles (`Particles`), portraits (`Portrait`) | game title sequences + host-stepped demos (mock phones/taps), round reveal with cannons, leaderboard race, OTT champion |

Phase 2 notes: gradients are allowed only for glossy/metallic objects and finale "gold" type (`goldText`), never as UI chrome. Every moment derives from server timestamps and only animates if recent (reconnects land on the final state). Finale cuts use no scene wipe.

Rehearsal mode styling: mustard + diagonal stripes (host banner), a mustard tab on the TV ("REHEARSAL — PRACTICE ONLY"), and an ink chip on phones. Never shown in live mode.

Rules learned in Batch 02:
- Use `inkOutline()` (shadow outline) instead of `-webkit-text-stroke` on the display font (stroke shows internal contour overlaps).
- One-off overlays fade themselves out with keyframes rather than exit animations (avoids ghosting when events arrive quickly).
- Reveal timings come from server timestamps via `sequence.ts`, so a reconnecting TV jumps to the right point instead of replaying.
