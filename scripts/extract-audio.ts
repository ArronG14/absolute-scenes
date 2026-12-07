/**
 * Extracts the audio track from a screen recording (MP4/MOV) into an .m4a the
 * browser can decode, e.g.
 *
 *   npm run media:extract -- ~/Desktop/raindance.mov media/ntt-02.m4a
 *
 * Uses ffmpeg if installed (brew install ffmpeg), otherwise macOS's built-in
 * afconvert. DRM-protected streaming captures may contain silence — always
 * listen to the result and run `npm run media:check`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('Usage: npm run media:extract -- <recording.mov|mp4> <media/ntt-01.m4a>');
  process.exit(1);
}
if (!fs.existsSync(input)) {
  console.error(`Not found: ${input}`);
  process.exit(1);
}
fs.mkdirSync(path.dirname(output), { recursive: true });

const has = (cmd: string) => {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

if (has('ffmpeg')) {
  execFileSync('ffmpeg', ['-y', '-i', input, '-vn', '-c:a', 'aac', '-b:a', '192k', output], { stdio: 'inherit' });
} else if (has('afconvert')) {
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '192000', input, output], { stdio: 'inherit' });
} else {
  console.error('Neither ffmpeg nor afconvert is available. Install ffmpeg: brew install ffmpeg');
  process.exit(1);
}
console.log(`✓ Wrote ${output} — now point the track's "media.src" at it (relative to media/) and set "placeholder": false.`);
