# The 2026 Game Show (working title)

Live gameshow app: TV display, host iPad (iPhone backup), three contestant phones, all synced in real time from a server on the show laptop.

## Run the show (on the laptop)

```bash
npm install          # first time only
npm start            # builds and starts on port 3000; prints the host PIN and URLs
```

- **TV**: open `http://localhost:3000/tv` on the laptop (HDMI to TV), enter the PIN, click "Enable sound & fullscreen".
- **Host phone**: open `http://<laptop-ip>:3000/host` (printed at startup), enter the PIN.
- **Contestants**: scan the QR code on the TV, pick their name and build their profile (TV name, colour, photo, opening quote). When all three are registered the TV says so and waits for you.
- **Your six media files** (opening trailer, entrance voice, three intro voices, finale trailer): drop them into `media/show/` — see [media/show/README.md](media/show/README.md). Everything works without them (placeholders).
- **The iPad desk** always shows what's on, your cue, what's next and one big button for the next step.
- **Network check**: `npm run netcheck`, then open `/check` on each phone.

**Game 07 Arsenal questions (for Alise):** host panel → **Scores, devices & recovery** → **Private Arsenal bank → Import** (paste or choose the JSON file), or on the laptop run `npm run import:arsenal -- path/to/arsenal.json`. Format: `docs/games/07-arsenal-bank.example.json` (exactly 30 questions with `id`, `question`, `answer`, optional `accept` list). It's saved to `data/private/` and never committed.

To rehearse: from the live lobby, host panel → **Scores, devices & recovery** → **Enter rehearsal mode**. It's a separate practice session (own join code and scores) where you can jump to any game (or straight to the awards & grand finale); **Back to live show** returns everyone to the untouched live session. Rehearsal is locked once the live show starts.

The Mac is kept awake automatically while the server runs. State is saved after every action in `data/`; restart the server and everyone picks up where they left off. Set a fixed PIN with `HOST_PIN=123456 npm start`.

## Develop

```bash
npm run dev          # server + Vite on :5173 (also reachable from phones on the LAN)
npm run test:all     # typecheck + unit + 5-browser e2e
```

Project context and conventions: [CLAUDE.md](CLAUDE.md). Status: [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).
