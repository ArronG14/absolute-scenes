# Your six show media files (Phase 2 §11)

Drop these files **into this folder** (`media/show/`) with **exactly these names**. They are git-ignored (never committed — the repo is public). Restart the server after adding or replacing a file; the host desk's **Scores, devices & recovery → Show media** card shows ✓ and the file size for each one it can see.

| # | File | What it is | Format | Plays |
|---|---|---|---|---|
| 1 | `opening-trailer.mp4` | The opening trailer, **including the opening announcer narration** | MP4 (H.264 video + AAC audio), 1920×1080 or 1280×720, 16:9 | On the TV when you press **▶ Roll the opening trailer**. When it ends, the TV moves straight to the host entrance by itself. |
| 2 | `host-entrance.mp3` | ElevenLabs: “Please welcome your host… ARRON GILLLLLLL!” | MP3 (or M4A — then change the path in the config) | Automatically as the host-entrance graphic starts, over the entrance music (ducked). |
| 3 | `introduce-alise.mp3` | ElevenLabs: Alise’s introduction (actual name) | MP3 | ~1.2 s into Alise’s intro, over the intro sting. |
| 4 | `introduce-keisha.mp3` | ElevenLabs: Keisha’s introduction (actual name) | MP3 | ~1.2 s into Keisha’s intro. |
| 5 | `introduce-keira.mp3` | ElevenLabs: Keira’s introduction (actual name) | MP3 | ~1.2 s into Keira’s intro. |
| 6 | `finale-trailer.mp4` | The AI-generated cinematic grand-finale trailer (**results-independent**) | MP4 (H.264 + AAC), 16:9 | Automatically after the retrospective → CLACK → 2 s silence → bass impact. When it ends, the TV moves to the hidden podium by itself. |

Optional: a host portrait (`media/show/host.jpg`, square-ish JPEG) — set `"hostPortrait": "show/host.jpg"` in `content/show/whole-show.json` → `media`. Without it the host entrance uses type only.

## If the host entrance voice is already inside the trailer

Set `"hostEntranceInTrailer": true` in `content/show/whole-show.json` → `media`, so it isn’t played twice.

## Different file names or formats?

Edit the paths in `content/show/whole-show.json` → `media` (paths are relative to `media/`). Any format the TV’s browser can play works (MP4/MOV/WebM video; MP3/M4A/WAV audio). Large videos are streamed with HTTP range requests, so seeking and Safari playback work.

## If a file is missing or broken

Nothing blocks the show:
- **Opening trailer missing/fails:** a short native teaser plays (~9 s), then the host entrance follows automatically. You can also tap **Skip to host entrance** at any time.
- **Voices missing:** the graphics and music play without the voice.
- **Finale trailer missing/fails:** a ~7 s native “The Championship” beat plays, then the podium. If the TV disconnects mid-trailer, tap **Skip to the podium** on the desk.

## Checking

1. Put the files here, restart the server (`npm start`).
2. Host desk → **Scores, devices & recovery** → **Show media**: all six ✓.
3. Rehearse on the real TV (rehearsal mode → *Awards & finale* jump for the finale trailer) and listen through the venue speakers.
