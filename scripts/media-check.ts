/**
 * Pre-show audio check for Games 06A/06B: lists every track/challenge, its
 * file, whether it exists, size, duration (via macOS `afinfo` when available)
 * and whether it is still a PLACEHOLDER. Also sanity-checks 06B timings
 * against the file length and 06A start offsets.
 *
 *   npm run media:check
 *
 * The TV's own decode check is shown live in each game's host panel ("TV ✓").
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const media = path.join(root, 'media');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(root, 'content/games', f), 'utf8'));
const ntt = read('06a-name-that-tune.json');
const ftl = read('06b-finish-that-lyric.json');

function duration(file: string): number | null {
  try {
    const out = execFileSync('afinfo', [file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const m = out.match(/estimated duration:\s*([\d.]+)/);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}

let problems = 0;
function row(id: string, src: string, placeholder: boolean, needs: number, extra = '', shortOk = false) {
  const file = path.join(media, src);
  const exists = fs.existsSync(file);
  const dur = exists ? duration(file) : null;
  // Phase 3.1: a real 06A excerpt may be shorter than 5 s (the 5-second tier then plays all of it) — a note, not a problem.
  const short = dur !== null && dur < needs && !shortOk;
  if (!exists || short) problems++;
  if (dur !== null && dur < needs && shortOk) extra += `  (shorter than ${needs}s: the ${needs}s tier plays all ${dur.toFixed(2)}s)`;
  const status = !exists ? 'MISSING    ' : placeholder ? 'PLACEHOLDER' : 'REAL       ';
  console.log(
    `${id.padEnd(7)} ${status} ${src.padEnd(32)} ${exists ? `${(fs.statSync(file).size / 1024).toFixed(0).padStart(6)} KB` : '         '} ${dur !== null ? `${dur.toFixed(1).padStart(6)} s` : '       '}${short ? `  ✗ needs ≥ ${needs}s` : ''}${extra}`,
  );
}

console.log('\nGame 06A — Name That Tune');
for (const t of ntt.tracks) row(t.id, t.media.src, t.media.placeholder, t.media.startSeconds + Math.max(...ntt.settings.durations), `  start ${t.media.startSeconds}s${t.media.durationSeconds && t.media.durationSeconds > 5 ? ` · full clip ${Math.min(20, t.media.durationSeconds).toFixed(1)}s` : ''}`, !t.media.placeholder);
console.log('\nGame 06B — Finish That Lyric');
for (const c of ftl.challenges) row(c.id, c.media.src, c.media.placeholder, c.revealEndSeconds, `  ${c.contestantName}: cue ${c.cueStartSeconds}–${c.cuePauseSeconds}s, reveal to ${c.revealEndSeconds}s`);

const placeholders = [...ntt.tracks.map((t: { media: { placeholder: boolean } }) => t.media), ...ftl.challenges.map((c: { media: { placeholder: boolean } }) => c.media)].filter((m) => m.placeholder).length;
console.log(`\n${problems ? `✗ ${problems} problem(s)` : '✓ all files present and long enough'} · ${placeholders} of 19 still placeholder${placeholders === 1 ? '' : 's'}\n`);
process.exitCode = problems ? 1 : 0;
