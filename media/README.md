# Music media (Games 06A Name That Tune, 06B Finish That Lyric)

Served by the show server at `/media/<path>`. The TV plays it (laptop → venue speakers).

- `placeholder/` — **generated test tones** (committed). `npm run media:placeholders` rebuilds them. They are synthetic beeps, labelled PLACEHOLDER on the host panel and in `npm run media:check`.
- Everything else in this folder is **git-ignored**: real recordings stay on the laptop (copyright; the repo is public).

One continuous audio file per track/challenge. The app seeks and stops itself (sample-accurate), so never cut clips by hand.

## Replacing placeholders with real recordings (future session)

1. **Get an audio file per item**, named by its stable id (never by title — file names reach the TV):
   - Already audio (m4a/mp3/wav): copy to `media/ntt-01.m4a`, `media/ftl-04.m4a`, …
   - Screen recording (MP4/MOV): `npm run media:extract -- ~/Desktop/clip.mov media/ntt-01.m4a`
     (ffmpeg if installed, else macOS `afconvert`). DRM-protected streaming captures may be silent — listen to the result.
2. **Edit the content JSON** (no code changes):
   - `content/games/06a-name-that-tune.json` → each track's `media.src` (e.g. `"ntt-01.m4a"`), `media.startSeconds` (skip a silent/giveaway intro; all 1/2/3/5-second clips start here), `"placeholder": false`. Check `mainArtist` / `features` against the actual recording's credits (each feature = +2).
   - `content/games/06b-finish-that-lyric.json` → each challenge's `contestantName` (Alise/Keisha/Keira, three each), `title`, `artist`, `media.src`, `cueStartSeconds`, `cuePauseSeconds` (the cut, just before the target line), `revealEndSeconds` (8–12 s after the pause), `precedingLineReminder` (last line heard), `expectedNextLine` (the answer), `"placeholder": false`.
3. **Check**: `npm run media:check` (files present, long enough), then restart the server, open the game in **rehearsal**, and look at the host panel's Audio badge: `REAL · TV ✓ 213.4s` means the TV's browser decoded it. Listen to every clip and cut on the real TV/speakers.

The server validates the content on start-up (exact counts, timings in order, clue 2 must not contain the title) and refuses to start with a clear error if something's wrong.

## Phase 3.1: the owner's 06A recordings

`npm run media:import-06a -- "/Users/ag14/Desktop/bfqoty media/6a media"` reads `06a_01 … 06a_10` (any extension macOS can decode), levels them consistently (−18 dB RMS, peak ≤ −1 dBFS), writes `media/ntt-01…10.m4a` and updates the content JSON (`startSeconds: 0`, `durationSeconds`, `placeholder: false`). The source files are only read. Excerpts longer than 5 s get an optional full-clip button on the host (max 20 s).

`placeholder/bc-sim-*.wav` are rehearsal-only Back Chat fixtures (synthesised speech) used by simulated contestants.
