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

Named cues: `buzz`, `correct`, `incorrect`, `tick`, `lock`, `reveal`, `whoosh`, `timeup`. They're synthesised with Web Audio for now. To use real files, add them to `public/sfx/` and map them in `FILE_CUES`. The TV shows an "Enable sound & fullscreen" button when the browser blocks audio.

## Rules of thumb

- Colour serves composition: big flat fields, one accent per moment.
- Outline + offset shadow on anything "physical" (cards, buttons, slabs).
- Slight rotations (−4° to 3°) for energy; never on body text.
- Readability first: nothing decorative behind text.
