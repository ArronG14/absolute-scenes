# Owner show media (Phase 2 §11 / Phase 2.1)

These files live **in this folder** (`media/show/`). They are git-ignored (never committed — the repo is public). Restart the server after adding or replacing a file; the host drawer **Scores, devices & recovery → Show media** shows ✓ and the size of each file it can see.

## Status (8 Dec 2026)

| Slot | File here | Source supplied | Verified | Plays |
|---|---|---|---|---|
| Opening trailer | `opening-trailer.mp4` (H.264 + AAC, 1920×1080, 45.4 s, fast-start) | `bfqoty_intro.MOV` (HEVC/H.265 + AAC, 45.5 s) — kept untouched as `opening-trailer-original.mov` | Converted with macOS `avconvert` (same pictures and sound, H.264 so every browser can play it) | When you press **▶ Roll the opening trailer**. Its own audio, at the desk's master volume. When it ends: 2 s black, then Alise's introduction — no click. |
| Alise narration | `introduce-alise.mp3` (byte-identical copy) | `Bfqoty_alise.mp3` — mono 44.1 kHz MP3, **47.49 s** | Cues match the locked sheet | Automatically, 2 s after the trailer ends. |
| Keisha narration | `introduce-keisha.mp3` (byte-identical) | `Bfqoty_keisha.mp3` — **51.41 s** | Cues match | 2 s after Alise hands over. |
| Keira narration | `introduce-keira.mp3` (byte-identical) | `Bfqoty_keira.mp3` — **55.80 s** | ⚠ see below | 2 s after Keisha hands over. |
| Host entrance | `host-entrance.mp3` (byte-identical) | `Bfqoty_arron.mp3` — **85.63 s** | Cues match | When you tap **🎤 Start my introduction** (after Keira's Continue). |
| Finale trailer | `finale-trailer.mp4` | **retired 12 Dec** | — | No longer played — the narrated Grand Finale replaced it (`docs/30-grand-finale.md`). |
| Grand Finale narrations | `finale/bfqoty_finale_intro.mp3`, `finale/bfqoty_3_<alise\|keisha\|keira>.mp3`, `finale/bfqoty_winner_<…>.mp3` | supplied 12 Dec | per-file cue sheets in `whole-show.json → media.finaleNarration.cues` | Intro, third-place and champion announcements. Missing → a short native fallback. |
| Logo artwork | (optional) `logo` in the config | **not supplied** | — | Not needed: the app draws its own logo (`src/client/components/ShowLogo.tsx`). |
| Host portrait | (optional) `host.jpg` + `"hostPortrait": "show/host.jpg"` | not supplied | — | Centre of Arron's introduction card; without it a gold "AG" monogram is used. |

### Cue sheets (seconds from the narration's actual playback start)

Configured in `content/show/whole-show.json → media.introCues`, checked against the files by measuring speech energy:

| Person | Build-up | Spotlights | Name reveal | Name ends → applause | Min applause |
|---|---|---|---|---|---|
| Alise | 33 | 40 | 45 | 47 | 5 s |
| Keisha | 36 | 43 | 49 | 51 | 5 s |
| Keira | 39 | 48 | **54** (sheet said 56) | **55.6** (sheet said 58) | 5 s |
| Arron | 10 · 45 · 51 · 61 · 70 | 75 (converge 77) | 83 | 85.6 | 18 s |

⚠ **Keira**: the locked sheet says reveal 00:56 and name-end 00:58, but her recording is only 55.8 s long and "KEIRA" is shouted at ~54.2–55.5 s. Using 56/58 would reveal her card after the recording had finished. The configured values follow the actual audio; please listen at rehearsal and adjust the two numbers if you prefer.

## Different files later?

Drop a replacement with the same name, restart the server, and check the drawer. To use different names or formats, edit the paths in `content/show/whole-show.json → media` (paths are relative to `media/`). If a narration changes length, update its cue sheet too. A new HEVC/`.mov` trailer should be converted the same way:

```bash
avconvert -s new-trailer.mov -p Preset1920x1080 -o media/show/opening-trailer.mp4 --replace
```

## If something is missing or fails

Nothing blocks the show:
- **Opening trailer missing/fails:** a short native teaser (~9 s), then the introductions. **Skip trailer → introductions** on the desk at any time.
- **A narration missing:** that person's introduction runs a short native version (spotlights → reveal → applause) so nobody waits in silence. If the TV's sound was never enabled, the cue sheet runs on the clock (silent).
- **TV frozen / disconnected mid-introduction:** the desk has **End applause** (unlocks the live speech), **Replay**, and **Hand over for …** (if a contestant's phone dies).
- **Finale trailer missing/fails:** a ~7 s native "The Championship" beat, then the podium. If the TV disconnects mid-trailer, tap **Skip to the podium**.
