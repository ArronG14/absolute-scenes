/**
 * Generates the clearly labelled PLACEHOLDER audio for Games 06A/06B:
 * synthetic test tones, never mistakable for real music.
 *
 *   06A  media/placeholder/ntt-01.wav … ntt-10.wav — 8 s each. A tick on every
 *        whole second and a rising note per second, so 1/2/3/5-second clips are
 *        audibly different. Each track has its own base pitch.
 *   06B  media/placeholder/ftl-01.wav … ftl-09.wav — 20 s each. A repeating
 *        arpeggio up to 8 s (the cue), then a clearly different two-note
 *        "continuation" pattern until 18 s (the reveal), then silence.
 *
 * Run: npm run media:placeholders   (files are committed; re-run only to change them)
 */
import fs from 'node:fs';
import path from 'node:path';

const RATE = 11025;
const OUT = path.join(process.cwd(), 'media', 'placeholder');

function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

function note(buf: Float32Array, start: number, dur: number, freq: number, gain: number) {
  const a = Math.floor(start * RATE);
  const n = Math.floor(dur * RATE);
  for (let i = 0; i < n && a + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.01) * Math.max(0, 1 - t / dur);
    buf[a + i] += Math.sin(2 * Math.PI * freq * t) * gain * env;
  }
}

const tick = (buf: Float32Array, at: number) => note(buf, at, 0.03, 2000, 0.35);

fs.mkdirSync(OUT, { recursive: true });

for (let k = 1; k <= 10; k++) {
  const buf = new Float32Array(8 * RATE);
  const base = 220 * Math.pow(2, (k - 1) / 12);
  for (let s = 0; s < 8; s++) {
    tick(buf, s);
    note(buf, s + 0.05, 0.8, base * Math.pow(2, (s % 5) / 5), 0.3);
  }
  fs.writeFileSync(path.join(OUT, `ntt-${String(k).padStart(2, '0')}.wav`), wav(buf));
}

for (let k = 1; k <= 9; k++) {
  const buf = new Float32Array(20 * RATE);
  const base = 262 * Math.pow(2, (k - 1) / 12);
  const arp = [1, 1.25, 1.5, 2];
  for (let i = 0; i < 32; i++) note(buf, i * 0.25, 0.22, base * arp[i % 4], 0.25); // 0–8 s cue
  for (let i = 0; i < 20; i++) note(buf, 8 + i * 0.5, 0.45, base * (i % 2 ? 0.75 : 1.5), 0.3); // 8–18 s continuation
  fs.writeFileSync(path.join(OUT, `ftl-${String(k).padStart(2, '0')}.wav`), wav(buf));
}

console.log(`Placeholder audio written to ${OUT}`);
