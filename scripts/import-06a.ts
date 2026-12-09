/**
 * Phase 3.1 (+ final pass, 9 Dec): imports the owner's 23 Game 06A recordings.
 *
 *   npm run media:import-06a -- "/Users/ag14/Desktop/bfqoty media/6a media"
 *
 * For each 06a_01 … 06a_23 (stem NN always → stable id ntt-NN, whatever the playing order; any extension macOS can read — .mov, .m4a, .mp3, .wav):
 *  1. decodes it with macOS `afconvert` into a temporary 16-bit WAV (the source
 *     file is only ever READ — never modified, moved or deleted);
 *  2. measures its loudness (RMS) and peak, and applies one gain so every
 *     track sits at the same level, capped so the peak never exceeds −1 dBFS
 *     (no clipping, no compression — the music is otherwise untouched);
 *  3. encodes media/ntt-NN.m4a (AAC 256 kbps, 44.1 kHz, plays on every
 *     browser the show uses) — git-ignored, like all real recordings;
 *  4. updates content/games/06a-name-that-tune.json: media.src, startSeconds 0
 *     (each excerpt starts where the owner cut it), durationSeconds (actual
 *     length, which decides the optional full-clip button) and placeholder false.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { encodeWav } from '../src/shared/wav';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = process.argv[2];
if (!SRC || !fs.existsSync(SRC)) {
  console.error('Usage: npm run media:import-06a -- "<folder containing 06a_01 … 06a_23>"');
  process.exit(1);
}
const CONTENT = path.join(ROOT, 'content/games/06a-name-that-tune.json');
const TARGET_RMS_DB = -18;
const PEAK_CEILING_DB = -1;

const db = (x: number) => 20 * Math.log10(Math.max(x, 1e-9));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bfqoty-06a-'));

/** Reads a 16-bit PCM WAV (any channel count) to interleaved floats. */
function readPcm16(file: string) {
  const b = fs.readFileSync(file);
  let p = 12;
  let channels = 2;
  let rate = 44100;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4);
    const size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') {
      channels = b.readUInt16LE(p + 10);
      rate = b.readUInt32LE(p + 12);
    } else if (id === 'data') {
      const n = Math.floor(Math.min(size, b.length - p - 8) / 2);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = b.readInt16LE(p + 8 + i * 2) / 32768;
      return { channels, rate, samples: out };
    }
    p += 8 + size + (size % 2);
  }
  throw new Error(`${file}: no audio data`);
}

function writeStereoWav(file: string, rate: number, channels: number, samples: Float32Array) {
  // encodeWav writes mono; build a proper multi-channel 16-bit file here instead.
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * channels * 2, 28);
  buf.writeUInt16LE(channels * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(v < 0 ? Math.round(v * 32768) : Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, buf);
}
void encodeWav;

const content = JSON.parse(fs.readFileSync(CONTENT, 'utf8'));
const report: string[] = [];
const COUNT = content.tracks.length;
const problems: string[] = [];
const maxTier = Math.max(...content.settings.durations);
for (let n = 1; n <= COUNT; n++) {
  const stem = `06a_${String(n).padStart(2, '0')}`;
  const matches = fs.readdirSync(SRC).filter((f) => f.toLowerCase().startsWith(stem + '.'));
  if (matches.length !== 1) {
    console.error(`✗ ${stem}: expected exactly one file, found ${matches.length} (${matches.join(', ')})`);
    process.exit(1);
  }
  const source = path.join(SRC, matches[0]);
  const id = `ntt-${String(n).padStart(2, '0')}`;
  const raw = path.join(tmp, `${id}-raw.wav`);
  const levelled = path.join(tmp, `${id}.wav`);
  const out = path.join(ROOT, 'media', `${id}.m4a`);
  execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@44100', source, raw], { stdio: 'pipe' });
  const pcm = readPcm16(raw);
  let sum = 0;
  let pk = 0;
  for (const v of pcm.samples) {
    sum += v * v;
    pk = Math.max(pk, Math.abs(v));
  }
  const rms = Math.sqrt(sum / pcm.samples.length);
  const gainDb = Math.min(TARGET_RMS_DB - db(rms), PEAK_CEILING_DB - db(pk));
  const g = 10 ** (gainDb / 20);
  for (let i = 0; i < pcm.samples.length; i++) pcm.samples[i] *= g;
  writeStereoWav(levelled, pcm.rate, pcm.channels, pcm.samples);
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '256000', levelled, out], { stdio: 'pipe' });
  const seconds = pcm.samples.length / pcm.channels / pcm.rate;
  const track = content.tracks.find((x: { id: string }) => x.id === id);
  if (!track) throw new Error(`no content entry for ${id}`);
  // Health checks: silent, clipped-to-nothing or too short for the longest tier.
  if (db(rms) < -50) problems.push(`${id}: nearly silent (rms ${db(rms).toFixed(1)} dB)`);
  if (seconds < maxTier) problems.push(`${id}: only ${seconds.toFixed(2)} s — shorter than the ${maxTier}-second clip`);
  track.media = { src: `${id}.m4a`, startSeconds: 0, durationSeconds: Math.round(seconds * 100) / 100, placeholder: false };
  report.push(`${id} ← ${matches[0]}  ${seconds.toFixed(2)} s  ${track.title}  (rms ${db(rms).toFixed(1)} dB, peak ${db(pk).toFixed(1)} dB, gain ${gainDb >= 0 ? '+' : ''}${gainDb.toFixed(1)} dB)`);
}
fs.writeFileSync(CONTENT, JSON.stringify(content, null, 2) + '\n');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(report.join('\n'));
console.log(problems.length ? `\n⚠ ${problems.join('\n⚠ ')}` : '\n✓ no silent or too-short recordings');
console.log(`\n✓ ${COUNT} tracks → media/ntt-01…${String(COUNT).padStart(2, '0')}.m4a; content updated (sources untouched in ${SRC})`);
