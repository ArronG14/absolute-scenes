/**
 * Renders the show's original audio cue library (Phase 2 §5) into
 * public/audio/show/*.m4a (+ a manifest). Every sound and music bed is
 * synthesised here from scratch — no samples, no downloads, no licences —
 * and is deterministic, so `npm run audio:build` reproduces it exactly.
 *
 * Needs macOS `afconvert` for AAC; elsewhere it keeps the WAV files.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  Buf, SR, applause, bass, bell, biquad, brass, clap, crash, drive, env, epiano, expDecay, finish, gain, hat, impact, kick, loopify, midi,
  mul, noise, osc, pluck, reseed, reverb, rnd, snare, strings, sum, synthLead, timpani, timpaniRoll, toWav, whoosh,
} from './audio/dsp';

const OUT = path.resolve('public/audio/show');
fs.mkdirSync(OUT, { recursive: true });

type Kind = 'sfx' | 'music';
const manifest: Record<string, { file: string; kind: Kind; loop: boolean; seconds: number; gain: number }> = {};

function save(name: string, b: Buf, kind: Kind, opts: { loop?: boolean; gain?: number; peak?: number } = {}) {
  finish(b, opts.peak ?? (kind === 'music' ? 0.8 : 0.9), opts.loop ? 0 : 0.04);
  const wav = path.join(OUT, `${name}.wav`);
  fs.writeFileSync(wav, toWav(b));
  let file = `${name}.wav`;
  try {
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', kind === 'music' ? '160000' : '128000', wav, path.join(OUT, `${name}.m4a`)], { stdio: 'ignore' });
    fs.unlinkSync(wav);
    file = `${name}.m4a`;
  } catch {
    /* no afconvert: keep WAV */
  }
  manifest[name] = { file, kind, loop: !!opts.loop, seconds: Math.round((b.length / SR) * 100) / 100, gain: opts.gain ?? 1 };
  process.stdout.write(`  ${name.padEnd(22)} ${(b.length / SR).toFixed(1)}s ${opts.loop ? '(loop)' : ''}\n`);
}

// ---------------------------------------------------------------- music helpers

const beat = (bpm: number) => 60 / bpm;
/** 16-step drum pattern per bar. k kick, s snare, c clap, h hat, o open hat, x crash. */
function drums(b: Buf, t0: number, bars: number, bpm: number, pat: Partial<Record<'k' | 's' | 'c' | 'h' | 'o' | 'x', string>>, g = 1) {
  const step = beat(bpm) / 4;
  for (let bar = 0; bar < bars; bar++)
    for (const [inst, p] of Object.entries(pat))
      for (let i = 0; i < 16; i++) {
        const ch = p![i];
        if (!ch || ch === '.') continue;
        const vel = ch === 'X' || ch === 'K' ? 1 : 0.7;
        const t = t0 + (bar * 16 + i) * step;
        const sig = inst === 'k' ? kick() : inst === 's' ? snare() : inst === 'c' ? clap() : inst === 'h' ? hat(false) : inst === 'o' ? hat(true) : crash(1, 2);
        b.add(t, sig, g * vel * (inst === 'h' ? 0.35 : inst === 'o' ? 0.3 : inst === 'x' ? 0.5 : 0.8), inst === 'h' ? 0.2 : 0);
      }
}

/** Chord tones (MIDI) for a root + quality. */
const chord = (root: number, q: 'maj' | 'min' | 'maj7' | 'min7' | 'sus' | 'dom7' = 'maj') =>
  ({ maj: [0, 4, 7], min: [0, 3, 7], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], sus: [0, 5, 7], dom7: [0, 4, 7, 10] })[q].map((x) => root + x);

function padChords(b: Buf, t0: number, prog: [number, Parameters<typeof chord>[1]][], dur: number, inst: (n: number, d: number) => Float32Array, g = 1, oct = 0) {
  prog.forEach(([r, q], i) => chord(r + oct, q).forEach((n, k) => b.add(t0 + i * dur, inst(n, dur), g, (k - 1) * 0.3)));
}

// ---------------------------------------------------------------- music beds

function lobbyLoop() {
  reseed(11);
  const bpm = 112, bars = 8, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 2);
  drums(b, 0, bars, bpm, { k: 'K..k..K...K..k..', s: '....S.......S...', h: 'h.hhh.hhh.hhh.hh', o: '..............o.' });
  const prog: [number, 'maj' | 'min'][] = [[58, 'maj'], [55, 'min'], [51, 'maj'], [53, 'maj']]; // Bb Gm Eb F
  for (let i = 0; i < bars; i++) {
    const [r, q] = prog[i % 4];
    // Bass: syncopated roots.
    [0, 0.75, 1.5, 2.5, 3].forEach((x, k) => b.add(i * bar + x * beat(bpm), bass(r - 24 + (k === 3 ? 7 : 0), beat(bpm) * 0.45), 0.9));
    // EP stabs on the offbeats.
    [0.5, 1.5, 2.5, 3.5].forEach((x) => chord(r + 12, q).forEach((n, k) => b.add(i * bar + x * beat(bpm), epiano(n, 0.22), 0.55, (k - 1) * 0.4)));
    // Plucky hook.
    const hook = [0, 4, 7, 12, 7, 4, 9, 7];
    hook.forEach((d, k) => b.add(i * bar + k * beat(bpm) * 0.5, pluck(r + 24 + d - (q === 'min' && d === 4 ? 1 : 0), 0.4), 0.28, 0.35));
  }
  return save('lobbyLoop', loopify(reverb(b, 0.18), bar * bars), 'music', { loop: true, gain: 0.8 });
}

function introBed() {
  reseed(12);
  const bpm = 96, bars = 8, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 2.5);
  drums(b, 0, bars, bpm, { k: 'K.......K.k.....', c: '....C.......C...', h: 'h.h.h.h.h.h.h.hh' }, 0.8);
  const prog: [number, 'maj7' | 'min7'][] = [[60, 'maj7'], [57, 'min7'], [65, 'maj7'], [62, 'min7']];
  for (let i = 0; i < bars; i++) {
    const [r, q] = prog[i % 4];
    chord(r, q).forEach((n, k) => b.add(i * bar, epiano(n, bar * 0.9), 0.5, (k - 1.5) * 0.3));
    b.add(i * bar, bass(r - 24, bar * 0.45), 0.8);
    b.add(i * bar + bar / 2, bass(r - 24 + 7, bar * 0.4), 0.6);
  }
  return save('introBed', loopify(reverb(b, 0.25), bar * bars), 'music', { loop: true, gain: 0.7 });
}

function demoBed() {
  reseed(13);
  const bpm = 104, bars = 8, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 2);
  drums(b, 0, bars, bpm, { k: 'K.....K...K.....', h: '..h...h...h...h.', c: '....c.......c...' }, 0.6);
  const prog: [number, 'maj' | 'min'][] = [[60, 'maj'], [64, 'min'], [65, 'maj'], [67, 'maj']];
  for (let i = 0; i < bars; i++) {
    const [r, q] = prog[i % 4];
    const tones = chord(r, q);
    for (let k = 0; k < 8; k++) b.add(i * bar + k * beat(bpm) * 0.5, pluck(tones[k % 3] + 12 + (k >= 4 ? 12 : 0), 0.5), 0.3, k % 2 ? 0.4 : -0.4);
    b.add(i * bar, bass(r - 24, bar * 0.8), 0.6);
  }
  return save('demoBed', loopify(reverb(b, 0.2), bar * bars), 'music', { loop: true, gain: 0.55 });
}

function suspenseLoop(name = 'suspenseLoop', root = 38) {
  reseed(14);
  const bpm = 120, bars = 4, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 2);
  for (let i = 0; i < bars * 8; i++) b.add(i * beat(bpm) / 2, bass(root + (i % 8 === 7 ? 1 : 0), 0.18), 0.7);
  for (let i = 0; i < bars * 4; i++) b.add(i * beat(bpm), hat(false), 0.25);
  for (let i = 0; i < bars; i++) b.add(i * bar, kick(), 0.7);
  [root + 24, root + 25, root + 31].forEach((n, k) => b.add(0, strings(n, bar * bars - 0.5, 0.8, 1.2), 0.6, (k - 1) * 0.5));
  // tremolo high string
  const trem = mul(strings(root + 43, bar * bars, 0.5, 0.5), new Float32Array(Math.ceil((bar * bars + 0.6) * SR)).map((_, i) => 0.6 + 0.4 * Math.sin((2 * Math.PI * 12 * i) / SR)));
  b.add(0, trem, 0.4, 0.3);
  return save(name, loopify(reverb(b, 0.3), bar * bars), 'music', { loop: true, gain: 0.75 });
}

function podiumSuspense() {
  reseed(15);
  const len = 8;
  const b = new Buf(len + 3);
  b.add(0, mul(sum(osc('saw', midi(26), len + 1), osc('saw', midi(26) * 1.006, len + 1)), env(len, 1, 0.2, 1, 1)).map((v) => v * 0.12), 1);
  for (let t = 0; t < len; t += 1) {
    b.add(t, kick(0.9), 0.8);
    b.add(t + 0.22, kick(0.6), 0.5);
  }
  [50, 53, 57].forEach((n, k) => b.add(0, strings(n, len, 0.7, 2), 0.5, (k - 1) * 0.5));
  b.add(0, strings(81, len, 0.3, 3), 0.35, 0.4);
  return save('podiumSuspense', loopify(reverb(b, 0.35, 1.3), len), 'music', { loop: true, gain: 0.8 });
}

function intermissionLoop() {
  reseed(16);
  const bpm = 82, bars = 8, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 3);
  drums(b, 0, bars, bpm, { k: 'K......k..K.....', s: '....s.......s...', h: 'h.h.h.h.h.h.h.h.' }, 0.55);
  const prog: [number, 'maj7' | 'min7'][] = [[62, 'min7'], [67, 'maj7'], [60, 'maj7'], [69, 'min7']];
  for (let i = 0; i < bars; i++) {
    const [r, q] = prog[i % 4];
    chord(r, q).forEach((n, k) => b.add(i * bar + k * 0.03, epiano(n, bar * 0.95, 0.9), 0.55, (k - 1.5) * 0.35));
    b.add(i * bar, bass(r - 24, beat(bpm) * 1.5), 0.7);
    b.add(i * bar + beat(bpm) * 2.5, bass(r - 24 + 7, beat(bpm)), 0.5);
    if (i % 2 === 1) [0, 3, 7, 10].forEach((d, k) => b.add(i * bar + (2 + k * 0.5) * beat(bpm), bell(r + 24 + d, 1.5, 0.4, 2), 0.25, 0.5));
  }
  return save('intermissionLoop', loopify(reverb(b, 0.3, 1.2), bar * bars), 'music', { loop: true, gain: 0.7 });
}

function awardsLoop() {
  reseed(17);
  const bpm = 70, bars = 8, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 4);
  const prog: [number, 'maj' | 'min' | 'maj7'][] = [[60, 'maj'], [57, 'min'], [65, 'maj7'], [67, 'maj'], [60, 'maj'], [64, 'min'], [65, 'maj'], [67, 'maj']];
  prog.forEach(([r, q], i) => {
    chord(r - 12, q).forEach((n, k) => b.add(i * bar, strings(n, bar, 1, 0.6), 0.9, (k - 1) * 0.5));
    b.add(i * bar, strings(r - 24, bar, 0.8, 0.5), 0.6);
    const tones = chord(r + 12, q);
    for (let k = 0; k < 8; k++) b.add(i * bar + k * beat(bpm) * 0.5, pluck(tones[k % tones.length] + (k > 3 ? 12 : 0), 1.2), 0.22, Math.sin(k) * 0.6);
    if (i % 4 === 0) b.add(i * bar, timpani(36 + (r % 12), 1.5, 0.5), 0.5);
  });
  return save('awardsLoop', loopify(reverb(b, 0.4, 1.4), bar * bars), 'music', { loop: true, gain: 0.7 });
}

function creditsMusic() {
  reseed(18);
  const bpm = 124, bars = 16, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 2);
  drums(b, 0, bars, bpm, { k: 'K...K...K...K...', c: '....C.......C...', h: 'h.h.h.h.h.h.h.h.', o: '..o...o...o...o.' });
  drums(b, 0, 1, bpm, { x: 'X...............' });
  drums(b, bar * 8, 1, bpm, { x: 'X...............' });
  const prog: [number, 'maj' | 'min'][] = [[60, 'maj'], [67, 'maj'], [57, 'min'], [65, 'maj']];
  const mel = [72, 74, 76, 79, 76, 74, 72, 74, 76, 76, 74, 72, 74, 72, 69, 67];
  for (let i = 0; i < bars; i++) {
    const [r, q] = prog[i % 4];
    for (let k = 0; k < 8; k++) b.add(i * bar + k * beat(bpm) * 0.5, bass(r - 24 + (k % 2 ? 12 : 0), beat(bpm) * 0.4), 0.7);
    chord(r, q).forEach((n, k) => b.add(i * bar, brass(n, bar * 0.45, 0.5), 0.6, (k - 1) * 0.4));
    chord(r, q).forEach((n, k) => b.add(i * bar + bar / 2, brass(n, bar * 0.4, 0.4), 0.5, (k - 1) * 0.4));
    if (i >= 4) for (let k = 0; k < 4; k++) b.add(i * bar + k * beat(bpm), synthLead(mel[(i * 4 + k) % 16], beat(bpm) * 0.9), 0.6, 0.2);
  }
  return save('creditsMusic', loopify(reverb(b, 0.2), bar * bars), 'music', { loop: true, gain: 0.75 });
}

function varLoop() {
  reseed(19);
  const bpm = 120, bars = 4, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 2);
  for (let i = 0; i < bars * 16; i++) b.add((i * beat(bpm)) / 4, mul(osc('square', i % 4 === 0 ? 1760 : 1320, 0.03), expDecay(0.03, 0.01)), 0.12, i % 2 ? 0.5 : -0.5);
  for (let i = 0; i < bars * 2; i++) b.add(i * bar / 2, mul(osc('sine', 55, 0.6), expDecay(0.6, 0.2)), 0.7);
  [45, 48, 52].forEach((n, k) => b.add(0, mul(biquad(sum(osc('saw', midi(n), bar * bars), osc('saw', midi(n) * 1.005, bar * bars)), 'lp', (t) => 500 + 400 * Math.sin(t * 0.8)), env(bar * bars - 0.3, 0.8, 0.1, 1, 0.3)), 0.05, (k - 1) * 0.6));
  return save('varLoop', loopify(reverb(b, 0.2), bar * bars), 'music', { loop: true, gain: 0.7 });
}

function newsLoop() {
  reseed(20);
  const bpm = 120, bars = 8, bar = beat(bpm) * 4;
  const b = new Buf(bar * bars + 2);
  drums(b, 0, bars, bpm, { k: 'K.......K.......', h: 'h.h.h.h.h.h.h.h.' }, 0.5);
  for (let i = 0; i < bars * 8; i++) b.add((i * beat(bpm)) / 2, mul(osc('sine', 880, 0.04), expDecay(0.04, 0.012)), 0.15, 0.5);
  const prog = [57, 53, 55, 52];
  for (let i = 0; i < bars; i++) {
    const r = prog[i % 4];
    chord(r, i % 4 === 0 ? 'min' : 'maj').forEach((n, k) => b.add(i * bar, strings(n, bar, 0.7, 0.3), 0.6, (k - 1) * 0.5));
    for (let k = 0; k < 8; k++) b.add(i * bar + k * beat(bpm) / 2, bass(r - 24, 0.15), 0.6);
  }
  return save('newsLoop', loopify(reverb(b, 0.2), bar * bars), 'music', { loop: true, gain: 0.6 });
}

// ---------------------------------------------------------------- one-shot music / stings

function fanfare(b: Buf, t0: number, notes: [number, number, number][], g = 1) {
  for (const [n, at, d] of notes) {
    b.add(t0 + at, brass(n, d, 1, 1.2), g, -0.2);
    b.add(t0 + at, brass(n + 12, d, 0.5, 1.2), g * 0.6, 0.2);
  }
}

function entrance() {
  reseed(21);
  const b = new Buf(14);
  // Drum roll → hit → fanfare over big chords, with applause throughout.
  for (let t = 0; t < 2; t += 0.04) b.add(t, snare(0.25 + 0.75 * (t / 2)), 0.5);
  b.add(2, impact(1.2), 1);
  b.add(2, crash(1, 3), 0.8);
  const notes: [number, number, number][] = [[67, 2, 0.3], [67, 2.35, 0.15], [67, 2.55, 0.15], [72, 2.75, 0.9], [71, 3.7, 0.3], [72, 4.05, 0.3], [74, 4.4, 0.3], [76, 4.75, 1.6]];
  fanfare(b, 0, notes, 1.1);
  [[48, 'maj'], [53, 'maj'], [55, 'maj'], [48, 'maj']].forEach(([r, q], i) => chord(r as number, q as 'maj').forEach((n, k) => b.add(2 + i * 1.6, strings(n, 1.6, 1.3, 0.1), 0.9, (k - 1) * 0.5)));
  b.add(2, timpani(36, 2, 1), 0.8);
  b.add(6.8, timpani(43, 1.5, 1), 0.7);
  b.add(8.2, impact(0.9), 0.7);
  chord(60, 'maj').forEach((n) => b.add(8.2, brass(n, 3, 1, 1.4), 0.9));
  b.add(8.2, crash(1, 4), 0.7);
  b.addStereo(1.8, applause(11, 60, (x) => Math.min(1, x * 3) * (1 - Math.max(0, x - 0.75) * 2)), 0.9);
  return save('entrance', reverb(b, 0.25, 1.2), 'music', { gain: 1 });
}

function introSting() {
  reseed(22);
  const b = new Buf(5);
  b.add(0, whoosh(0.7, true, 0.8), 1);
  b.add(0.7, impact(1), 1);
  b.add(0.7, crash(1, 3), 0.6);
  chord(55, 'maj').forEach((n, k) => b.add(0.7, brass(n, 0.35, 1, 1.4), 1, (k - 1) * 0.4));
  chord(60, 'maj').forEach((n, k) => b.add(1.15, brass(n + 12, 1.6, 1, 1.4), 1, (k - 1) * 0.4));
  b.add(1.15, timpani(36, 2, 1), 0.8);
  return save('introSting', reverb(b, 0.25), 'sfx', { gain: 0.9 });
}

function actTitle() {
  reseed(23);
  const b = new Buf(8);
  b.add(0, timpaniRoll(38, 2.2, 1), 1);
  b.add(0, whoosh(2.2, true, 0.7), 0.8);
  b.add(2.2, impact(1.3), 1);
  b.add(2.2, crash(1, 4), 0.8);
  chord(50, 'min').forEach((n, k) => b.add(2.2, brass(n, 1.6, 1, 1.3), 1, (k - 1) * 0.5));
  chord(38, 'min').forEach((n) => b.add(2.2, strings(n, 4.5, 1.6, 0.05), 1));
  chord(53, 'maj').forEach((n, k) => b.add(3.9, brass(n, 2.6, 1, 1.2), 0.9, (k - 1) * 0.5));
  b.add(3.9, timpani(41, 2.5, 1), 0.8);
  return save('actTitle', reverb(b, 0.35, 1.3), 'music');
}

function gameTitle() {
  reseed(24);
  const b = new Buf(4.5);
  b.add(0, whoosh(0.8, true), 1);
  b.add(0.8, impact(0.9), 0.9);
  chord(60, 'maj').forEach((n, k) => b.add(0.8, brass(n + 12, 0.25, 1, 1.5), 0.9, (k - 1) * 0.4));
  chord(65, 'maj').forEach((n, k) => b.add(1.1, brass(n + 12, 0.25, 1, 1.5), 0.9, (k - 1) * 0.4));
  chord(67, 'maj').forEach((n, k) => b.add(1.4, brass(n + 12, 1.8, 1, 1.5), 1, (k - 1) * 0.4));
  b.add(1.4, crash(1, 2.5), 0.6);
  drums(b, 0.8, 1, 200, { k: 'K..K..K.........', s: '................' });
  return save('gameTitle', reverb(b, 0.25), 'sfx');
}

function victory() {
  reseed(25);
  const b = new Buf(10);
  const bpm = 132;
  drums(b, 0, 4, bpm, { k: 'K...K...K...K...', s: '....S.......S...', h: 'hhhhhhhhhhhhhhhh' }, 0.8);
  b.add(0, crash(1, 3), 0.8);
  const q = beat(bpm);
  const mel: [number, number, number][] = [[72, 0, q * 0.5], [76, q * 0.5, q * 0.5], [79, q, q], [84, q * 2, q * 2], [83, q * 4, q * 0.5], [84, q * 4.5, q * 0.5], [86, q * 5, q], [88, q * 6, q * 3]];
  fanfare(b, 0, mel, 1);
  [[60, 'maj'], [65, 'maj'], [67, 'maj'], [60, 'maj']].forEach(([r, qq], i) => chord(r as number, qq as 'maj').forEach((n, k) => b.add(i * q * 2.5, strings(n - 12, q * 2.5, 1.2, 0.05), 1, (k - 1) * 0.5)));
  b.add(q * 6, impact(0.8), 0.7);
  b.add(q * 6, crash(1, 4), 0.7);
  chord(60, 'maj').forEach((n) => b.add(q * 9, brass(n, 2.5, 0.8, 1.2), 0.8));
  b.add(q * 9, timpani(36, 2.5), 0.8);
  return save('victory', reverb(b, 0.25, 1.2), 'music');
}

function leaderboardRace() {
  reseed(26);
  const bpm = 130, bar = beat(bpm) * 4, bars = 7;
  const b = new Buf(bar * bars + 4);
  drums(b, 0, bars, bpm, { k: 'K...K...K...K...', h: '..h...h...h...h.', c: '....C.......C...' }, 0.9);
  drums(b, bar * 4, 3, bpm, { s: 'S.S.S.S.SSSSSSSS' }, 0.5);
  for (let i = 0; i < bars * 8; i++) {
    const r = [45, 45, 48, 50][Math.floor(i / 8) % 4] + Math.floor(i / 16) * 2;
    b.add(i * beat(bpm) / 2, bass(r - 12, 0.2), 0.8);
    b.add(i * beat(bpm) / 2, synthLead(r + 24 + [0, 7, 12, 7][i % 4], 0.18), 0.5, i % 2 ? 0.5 : -0.5);
  }
  b.add(bar * (bars - 2), whoosh(bar * 2, true, 1), 1);
  const end = bar * bars;
  b.add(end, impact(1.4), 1);
  b.add(end, crash(1, 4), 0.9);
  chord(57, 'maj').forEach((n, k) => b.add(end, brass(n, 3, 1, 1.4), 1, (k - 1) * 0.5));
  return save('leaderboardRace', reverb(b, 0.2), 'music');
}

function retroMusic() {
  // ~80 s of slow, escalating cinematic music. The TV starts it so the climax lands on "AND IT ALL COMES DOWN TO THIS".
  reseed(27);
  const len = 80;
  const b = new Buf(len + 4);
  const prog: [number, 'min' | 'maj'][] = [[45, 'min'], [41, 'maj'], [48, 'maj'], [43, 'maj']];
  const seg = 5;
  for (let i = 0; i * seg < len; i++) {
    const [r, q] = prog[i % 4];
    const x = (i * seg) / len; // 0 → 1 intensity
    chord(r, q).forEach((n, k) => b.add(i * seg, strings(n, seg, 0.6 + x * 1.4, 1.5 - x), 1, (k - 1) * 0.6));
    b.add(i * seg, strings(r - 12, seg, 0.5 + x, 1), 0.8);
    if (x > 0.25) for (let k = 0; k < seg * 4; k++) b.add(i * seg + k * 0.25, bass(r - 12, 0.12), 0.25 + x * 0.6);
    if (x > 0.45) chord(r + 12, q).forEach((n, k) => b.add(i * seg, strings(n, seg, x * 1.2, 0.8), 0.8, (k - 1) * 0.7));
    if (x > 0.55) for (let k = 0; k < 4; k++) b.add(i * seg + k * 1.25, timpani(r - 12 + 12, 1, x), 0.6);
    if (x > 0.7) chord(r + 12, q).forEach((n, k) => b.add(i * seg, brass(n, seg * 0.9, x, 1), 0.7, (k - 1) * 0.5));
    if (x > 0.8) for (let k = 0; k < seg * 2; k++) b.add(i * seg + k * 0.5, kick(1), 0.6);
  }
  b.add(len - 4, timpaniRoll(45, 4, 1.2), 1);
  b.add(len - 4, whoosh(4, true, 1), 0.8);
  b.add(len, impact(1.5, 3.5), 1);
  chord(45, 'min').forEach((n) => b.add(len, brass(n, 3, 1.3, 1.4), 1));
  return save('retroMusic', reverb(b, 0.4, 1.4), 'music');
}

function championCrescendo() {
  reseed(28);
  const b = new Buf(16);
  b.add(0, timpaniRoll(36, 2.5, 1.3), 1);
  b.add(0, whoosh(2.5, true, 1), 1);
  b.add(2.5, impact(1.6, 3.5), 1);
  b.add(2.5, crash(1, 5), 1);
  const q = 0.42;
  const mel: [number, number, number][] = [[60, 0, q], [64, q, q], [67, q * 2, q], [72, q * 3, q * 3], [71, q * 6, q], [72, q * 7, q], [74, q * 8, q], [76, q * 9, q * 4], [79, q * 13, q * 6]];
  fanfare(b, 2.5, mel, 1.2);
  [[48, 'maj'], [53, 'maj'], [55, 'maj'], [57, 'min'], [53, 'maj'], [55, 'maj'], [48, 'maj']].forEach(([r, qq], i) =>
    chord(r as number, qq as 'maj').forEach((n, k) => {
      b.add(2.5 + i * 1.4, strings(n, 1.4 + (i === 6 ? 3 : 0), 1.6, 0.05), 1, (k - 1) * 0.6);
      b.add(2.5 + i * 1.4, strings(n + 12, 1.4 + (i === 6 ? 3 : 0), 1.2, 0.05), 0.8, (1 - k) * 0.6);
    }),
  );
  for (let i = 0; i < 7; i++) b.add(2.5 + i * 1.4, timpani(36 + (i % 2 ? 7 : 0), 1.4, 1), 0.8);
  b.add(10.9, impact(1.3, 3), 0.9);
  b.add(10.9, crash(1, 5), 0.9);
  chord(48, 'maj').forEach((n) => b.add(10.9, brass(n + 12, 4, 1.2, 1.4), 1));
  return save('championCrescendo', reverb(b, 0.35, 1.4), 'music');
}

// ---------------------------------------------------------------- sound effects

function siren() {
  reseed(31);
  const d = 2.2;
  const wail = osc('saw', (t) => 620 + 380 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 1.6 * t - Math.PI / 2)), d);
  const wail2 = osc('square', (t) => 1.5 * (620 + 380 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 1.6 * t - Math.PI / 2))), d);
  const sig = drive(biquad(sum(wail, gain(wail2, 0.4)), 'bp', 1400, 0.7), 2);
  const b = new Buf(d + 0.3);
  b.add(0, mul(sig, env(d, 0.03, 0.1, 1, 0.2)), 0.6, -0.3);
  b.add(0.02, mul(sig, env(d, 0.03, 0.1, 1, 0.2)), 0.5, 0.3);
  b.add(0, impact(0.7, 1), 0.6);
  return save('siren', reverb(b, 0.15), 'sfx');
}

/** A referee's pea whistle: a ~2.9 kHz tone with the pea's fast rattle (FM + AM) and breath noise. */
function whistleBlast(dur: number, pitch = 2900): Float32Array {
  const tone = osc('sine', (t) => pitch + 140 * Math.sin(2 * Math.PI * 34 * t) + 60 * Math.sin(2 * Math.PI * 7 * t), dur);
  const am = new Float32Array(tone.length);
  for (let i = 0; i < am.length; i++) am[i] = 0.75 + 0.25 * Math.sin((2 * Math.PI * 34 * i) / SR);
  const breath = biquad(noise(dur), 'bp', pitch, 2.5);
  const over = osc('sine', (t) => 2 * pitch + 280 * Math.sin(2 * Math.PI * 34 * t), dur);
  return mul(sum(mul(tone, am), gain(breath, 0.35), gain(over, 0.12)), env(dur, 0.015, 0.05, 0.9, 0.06));
}

/** Disciplinary cards: yellow = a sharp double blast; red = short-short-LONG with a low hit underneath. */
function refWhistles() {
  reseed(61);
  const y = new Buf(1.6);
  y.add(0, whistleBlast(0.22), 0.55);
  y.add(0.34, whistleBlast(0.6), 0.6);
  save('refWhistle', reverb(y, 0.18), 'sfx');
  reseed(62);
  const r = new Buf(2.9);
  r.add(0, whistleBlast(0.18, 3000), 0.55);
  r.add(0.28, whistleBlast(0.18, 3000), 0.55);
  r.add(0.58, whistleBlast(1.35, 3050), 0.68);
  r.add(0.58, impact(0.55, 1.6), 0.7);
  save('refWhistleRed', reverb(r, 0.22), 'sfx');
}

function schoolBell() {
  reseed(32);
  const d = 2.2;
  const b = new Buf(d + 1);
  for (let t = 0; t < d; t += 1 / 22) {
    const s = mul(bell(88, 0.35, 1, 1.47), expDecay(0.35, 0.08));
    b.add(t, s, 0.5 * (0.8 + rnd() * 0.2), Math.sin(t * 20) * 0.2);
    b.add(t, mul(biquad(noise(0.01), 'hp', 3000), expDecay(0.01, 0.003)), 0.2);
  }
  b.add(0, bell(76, 2.5, 0.6, 1.47), 0.5);
  return save('schoolBell', reverb(b, 0.2), 'sfx');
}

function guiltyStamp() {
  reseed(33);
  const b = new Buf(1.2);
  b.add(0, impact(1, 1), 1);
  b.add(0, mul(biquad(noise(0.2), 'lp', 1500), expDecay(0.2, 0.04)), 0.8);
  return save('stamp', b, 'sfx');
}

function royalFanfare() {
  reseed(34);
  const b = new Buf(5);
  b.add(0, timpani(38, 1), 0.9);
  const q = 0.16;
  fanfare(b, 0, [[62, 0, q], [62, q, q], [62, q * 2, q], [69, q * 3, q * 3], [67, q * 6, q], [69, q * 7, q], [71, q * 8, q], [74, q * 9, q * 8]], 1);
  chord(50, 'maj').forEach((n) => b.add(q * 9, strings(n, 2.5, 1.2, 0.05), 1));
  b.add(q * 9, timpani(38, 2), 0.9);
  b.add(q * 9, crash(1, 2.5), 0.5);
  // Gavel knocks at the end.
  [3.4, 3.75].forEach((t) => {
    b.add(t, mul(biquad(noise(0.08), 'bp', 900, 2), expDecay(0.08, 0.015)), 1.2);
    b.add(t, mul(osc('sine', (x) => 180 - 60 * x, 0.15), expDecay(0.15, 0.04)), 0.9);
  });
  return save('royalFanfare', reverb(b, 0.25), 'sfx');
}

function gavel() {
  reseed(35);
  const b = new Buf(1);
  [0, 0.28].forEach((t) => {
    b.add(t, mul(biquad(noise(0.08), 'bp', 900, 2), expDecay(0.08, 0.015)), 1.2);
    b.add(t, mul(osc('sine', (x) => 180 - 60 * x, 0.15), expDecay(0.15, 0.04)), 0.9);
  });
  return save('gavel', reverb(b, 0.12), 'sfx');
}

function immunityUnlock() {
  reseed(36);
  const b = new Buf(3.5);
  b.add(0, whoosh(1, true, 0.7), 1);
  [60, 64, 67, 72, 76, 79, 84, 88].forEach((n, i) => b.add(i * 0.07, bell(n + 12, 1.4, 0.8, 2), 0.6, (i % 2 ? 0.4 : -0.4)));
  chord(72, 'maj').forEach((n, k) => b.add(0.6, brass(n, 1.6, 0.9, 1.5), 0.9, (k - 1) * 0.5));
  b.add(0.6, impact(0.7, 1.5), 0.6);
  b.add(0.6, mul(biquad(noise(2.5), 'hp', 6000), expDecay(2.5, 0.6)), 0.25);
  return save('immunityUnlock', reverb(b, 0.35, 1.2), 'sfx');
}

function immunityRedeem() {
  reseed(37);
  const b = new Buf(3.5);
  b.add(0, bell(64, 2.5, 1.2, 1.41), 0.8); // metallic shield clang
  b.add(0, impact(0.8, 1.5), 0.8);
  fanfare(b, 0.25, [[67, 0, 0.15], [72, 0.15, 0.15], [76, 0.3, 0.15], [79, 0.45, 1.4]], 1);
  chord(60, 'maj').forEach((n) => b.add(0.7, strings(n, 2, 1, 0.05), 0.8));
  return save('immunityRedeem', reverb(b, 0.3), 'sfx');
}

function varSting() {
  reseed(38);
  const b = new Buf(2);
  [1760, 2093, 2637, 3136].forEach((f, i) => b.add(i * 0.08, mul(osc('square', f, 0.06), expDecay(0.06, 0.02)), 0.25, i % 2 ? 0.5 : -0.5));
  b.add(0.35, impact(0.8, 1.5), 0.9);
  b.add(0.35, mul(osc('saw', (t) => 220 - 100 * t, 0.8), expDecay(0.8, 0.3)), 0.2);
  return save('varSting', reverb(b, 0.2), 'sfx');
}

function verdict(name: string, good: boolean) {
  reseed(good ? 39 : 40);
  const b = new Buf(2.2);
  b.add(0, impact(0.8, 1.5), 0.8);
  if (good) {
    [67, 72, 76, 79].forEach((n, i) => b.add(i * 0.06, brass(n, 1.2 - i * 0.06, 1, 1.5), 0.8));
    b.add(0.2, bell(91, 1.5, 0.8), 0.4);
  } else {
    chord(43, 'min').forEach((n) => b.add(0, brass(n, 1.3, 1.2, 0.7), 1));
    b.add(0, timpani(31, 1.5), 1);
  }
  return save(name, reverb(b, 0.25), 'sfx');
}

function shotTime() {
  reseed(41);
  const b = new Buf(4);
  b.add(0, mul(osc('saw', (t) => 300 + 500 * Math.min(1, t / 0.4), 0.9), env(0.8, 0.02, 0.1, 0.8, 0.1)), 0.18); // party horn
  [0.9, 1.05].forEach((t) => b.add(t, bell(100, 0.6, 1, 2.76), 0.7, t > 1 ? 0.4 : -0.4)); // glass clinks
  drums(b, 1.2, 1, 180, { k: 'K.K.K.K.K.K.K.K.', s: '..S...S.S.S.SSSS' }, 0.8);
  b.add(2.55, crash(1, 2.5), 0.8);
  chord(72, 'maj').forEach((n, k) => b.add(2.55, brass(n, 1.2, 1, 1.5), 0.8, (k - 1) * 0.4));
  // confetti pop
  b.add(2.55, mul(biquad(noise(0.1), 'hp', 1500), expDecay(0.1, 0.02)), 1);
  return save('shotTime', reverb(b, 0.2), 'sfx');
}

function newsSting() {
  reseed(42);
  const b = new Buf(4);
  [0, 0.25, 0.5].forEach((t) => b.add(t, timpani(38, 0.6), 0.8));
  fanfare(b, 0.75, [[62, 0, 0.18], [65, 0.2, 0.18], [69, 0.4, 0.18], [74, 0.6, 1.6]], 0.9);
  chord(50, 'min').forEach((n) => b.add(1.35, strings(n, 2, 1, 0.05), 0.8));
  b.add(1.35, impact(0.8), 0.7);
  return save('newsSting', reverb(b, 0.25), 'sfx');
}

function correctSfx() {
  reseed(43);
  const b = new Buf(1);
  [76, 83, 88].forEach((n, i) => b.add(i * 0.07, bell(n, 0.8, 1, 2), 0.7, (i - 1) * 0.3));
  b.add(0.14, mul(biquad(noise(0.5), 'hp', 7000), expDecay(0.5, 0.15)), 0.2);
  return save('correct', reverb(b, 0.2), 'sfx');
}

function incorrectSfx() {
  reseed(44);
  const b = new Buf(0.9);
  b.add(0, mul(biquad(sum(osc('saw', 110, 0.55), osc('saw', 116.5, 0.55), osc('square', 55, 0.55)), 'lp', 1400), env(0.45, 0.005, 0.05, 0.9, 0.08)), 0.5);
  return save('incorrect', b, 'sfx');
}

function points(name: string, up: boolean) {
  reseed(up ? 45 : 46);
  const b = new Buf(1.8);
  if (up) {
    [72, 76, 79, 84, 88, 91].forEach((n, i) => b.add(i * 0.06, mul(osc('square', midi(n), 0.12), expDecay(0.12, 0.05)), 0.18, (i % 2 ? 0.3 : -0.3)));
    b.add(0.36, bell(96, 1.2, 0.8, 2), 0.4);
    b.add(0.36, mul(biquad(noise(1), 'hp', 7000), expDecay(1, 0.3)), 0.25);
  } else {
    b.add(0, mul(biquad(osc('saw', (t) => 440 * Math.pow(0.35, t / 1.1), 1.2), 'lp', (t) => 2500 - 1800 * t), env(1.1, 0.01, 0.1, 0.9, 0.1)), 0.35);
    b.add(1.0, timpani(31, 0.7), 0.6);
  }
  return save(name, reverb(b, 0.2), 'sfx');
}

function simple(name: string, b: Buf, kind: Kind = 'sfx', g = 1) {
  return save(name, b, kind, { gain: g });
}

function fireworks() {
  reseed(47);
  const d = 9;
  const b = new Buf(d + 2);
  for (let k = 0; k < 9; k++) {
    const t = k * 0.85 + rnd() * 0.4;
    const pan = rnd() * 1.6 - 0.8;
    // launch whistle
    b.add(t, mul(osc('sine', (x) => 900 + 1800 * x, 0.6), env(0.5, 0.05, 0.1, 0.6, 0.1)), 0.06, pan);
    b.add(t, mul(biquad(noise(0.6), 'hp', 3000), env(0.5, 0.05, 0.1, 0.4, 0.1)), 0.08, pan);
    // boom
    b.add(t + 0.6, impact(0.8 + rnd() * 0.4, 2), 0.7, pan);
    // crackle
    for (let c = 0; c < 40; c++) b.add(t + 0.7 + rnd() * 1.4, mul(biquad(noise(0.006), 'hp', 4000), expDecay(0.006, 0.002)), 0.4 * rnd(), pan + rnd() * 0.4 - 0.2);
  }
  return save('fireworks', reverb(b, 0.35, 1.4), 'sfx');
}

function soundboard() {
  // crickets
  reseed(51);
  let b = new Buf(3.5);
  for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) b.add(i * 0.48 + k * 0.045, mul(osc('sine', 4300 + rnd() * 200, 0.03), expDecay(0.03, 0.01)), 0.3, Math.sin(i) * 0.6);
  simple('crickets', reverb(b, 0.3));
  // booing: many vowel-ish voices
  reseed(52);
  b = new Buf(3.2);
  for (let v = 0; v < 14; v++) {
    const f = 110 + rnd() * 90;
    const sig = mul(biquad(osc('saw', (t) => f * (1 - 0.08 * t), 2.6), 'bp', 450 + rnd() * 150, 3), env(2.4, 0.3 + rnd() * 0.4, 0.2, 0.9, 0.4));
    b.add(rnd() * 0.3, sig, 0.25, rnd() * 1.6 - 0.8);
  }
  simple('booing', reverb(b, 0.3));
  // sad trombone
  reseed(53);
  b = new Buf(3);
  [[67, 0], [66, 0.45], [65, 0.9]].forEach(([n, t]) => b.add(t, brass(n - 12, 0.38, 1, 0.7), 1));
  b.add(1.35, mul(biquad(sum(osc('saw', (t) => midi(52) * (1 + 0.03 * Math.sin(2 * Math.PI * 6 * t)) * (1 - 0.06 * t), 1.5)), 'lp', 1100), env(1.3, 0.03, 0.2, 0.8, 0.2)), 0.35);
  simple('sadTrombone', reverb(b, 0.2));
  // gasp
  reseed(54);
  b = new Buf(1.4);
  for (let v = 0; v < 6; v++) b.add(rnd() * 0.08, mul(biquad(noise(0.7), 'bp', (t) => 900 + 1400 * t + rnd() * 300, 1.5), env(0.5, 0.15, 0.1, 0.6, 0.2)), 0.35, rnd() * 1.4 - 0.7);
  simple('gasp', reverb(b, 0.3));
  // air horn
  reseed(55);
  b = new Buf(2.4);
  [0, 0.5, 1.0].forEach((t, i) => b.add(t, drive(mul(sum(osc('saw', 466, i === 2 ? 0.9 : 0.4), osc('saw', 587, i === 2 ? 0.9 : 0.4), osc('saw', 698, i === 2 ? 0.9 : 0.4)), env(i === 2 ? 0.85 : 0.35, 0.01, 0.05, 1, 0.05)), 2), 0.25));
  simple('airHorn', b);
  // awkward silence: one cough-ish clear of the throat, then nothing
  reseed(56);
  b = new Buf(2.5);
  b.add(0.2, mul(biquad(noise(0.18), 'bp', 700, 1.5), env(0.15, 0.01, 0.05, 0.6, 0.05)), 0.4);
  b.add(1.6, mul(osc('sine', 4300, 0.03), expDecay(0.03, 0.01)), 0.15, 0.5);
  simple('awkwardSilence', reverb(b, 0.3));
  // suspense stab
  reseed(57);
  b = new Buf(3);
  [48, 49, 55].forEach((n, k) => b.add(0, strings(n, 2.2, 1.6, 0.02), 1, (k - 1) * 0.5));
  b.add(0, impact(0.7), 0.6);
  simple('suspense', reverb(b, 0.3));
  // drum roll + cymbal
  reseed(58);
  b = new Buf(4.5);
  for (let t = 0; t < 3; t += 0.035) b.add(t, snare(0.2 + 0.8 * (t / 3) ** 1.5), 0.45, Math.sin(t * 30) * 0.2);
  b.add(3, crash(1, 1.4), 0.9);
  b.add(3, kick(), 0.9);
  simple('drumRoll', reverb(b, 0.15));
  // applause
  reseed(59);
  simple('applause', reverb(applause(6, 45, (x) => Math.min(1, x * 6) * (1 - Math.max(0, x - 0.6) * 2.4)), 0.25));
  reseed(60);
  simple('applauseHuge', reverb(applause(12, 80, (x) => Math.min(1, x * 4) * (1 - Math.max(0, x - 0.75) * 3.5)), 0.3, 1.2));
}

function misc() {
  reseed(61);
  let b = new Buf(1.1);
  b.add(0, whoosh(1, true), 1);
  simple('whooshUp', b);
  b = new Buf(1.1);
  b.add(0, whoosh(1, false), 1);
  simple('whooshDown', b);
  reseed(62);
  b = new Buf(3);
  b.add(0, impact(1.5, 3), 1);
  simple('bassImpact', reverb(b, 0.3, 1.4));
  reseed(63);
  b = new Buf(0.5);
  // the theatre-light CLACK: a sharp mechanical relay click + metallic body
  b.add(0, mul(biquad(noise(0.02), 'hp', 2500), expDecay(0.02, 0.003)), 1.4);
  b.add(0.012, mul(biquad(noise(0.05), 'bp', 1200, 4), expDecay(0.05, 0.01)), 0.9);
  b.add(0, mul(osc('sine', 120, 0.12), expDecay(0.12, 0.025)), 0.8);
  simple('clack', b);
  reseed(64);
  b = new Buf(3);
  b.add(0, impact(1.2, 2.5), 1);
  b.add(0, crash(1, 2.5), 0.7);
  chord(57, 'min').forEach((n, k) => b.add(0, brass(n, 1.6, 1, 1.2), 0.9, (k - 1) * 0.5));
  simple('thirdReveal', reverb(b, 0.3));
  reseed(65);
  b = new Buf(4);
  b.add(0, impact(1.1, 2), 1);
  b.add(0, crash(1, 3.5), 0.8);
  chord(60, 'maj').forEach((n, k) => {
    b.add(0, brass(n, 2.2, 1, 1.5), 0.9, (k - 1) * 0.5);
    b.add(0, strings(n + 12, 2.6, 1.2, 0.03), 0.8);
  });
  [84, 88, 91, 96].forEach((n, i) => b.add(0.2 + i * 0.08, bell(n, 2, 0.6, 2), 0.5, (i % 2 ? 0.5 : -0.5)));
  simple('trophyReveal', reverb(b, 0.35, 1.3));
  reseed(66);
  b = new Buf(1.2);
  b.add(0, mul(biquad(noise(0.08), 'hp', 1200), expDecay(0.08, 0.02)), 1.2);
  for (let i = 0; i < 18; i++) b.add(0.05 + rnd() * 0.6, mul(osc('sine', 3000 + rnd() * 4000, 0.05), expDecay(0.05, 0.02)), 0.12, rnd() * 1.6 - 0.8);
  simple('confettiPop', reverb(b, 0.2));
  reseed(67);
  b = new Buf(0.9);
  b.add(0, impact(0.7, 0.8), 1);
  b.add(0, mul(biquad(noise(0.15), 'bp', 2500, 2), expDecay(0.15, 0.04)), 0.6);
  simple('lockIn', b);
  reseed(68);
  b = new Buf(0.15);
  b.add(0, mul(osc('square', 1800, 0.04), expDecay(0.04, 0.01)), 0.25);
  simple('tick', b);
  reseed(69);
  b = new Buf(1.6);
  [72, 79, 84].forEach((n, i) => b.add(i * 0.09, bell(n, 1.2, 1, 2), 0.6, (i - 1) * 0.4));
  simple('registered', reverb(b, 0.25));
  reseed(70);
  b = new Buf(2.2);
  [0, 0.5, 1.0].forEach((t) => b.add(t, mul(osc('sine', 1000, 0.35), env(0.33, 0.005, 0.01, 1, 0.01)), 0.35));
  simple('techBeep', b);
  reseed(71);
  b = new Buf(1.5);
  b.add(0, whoosh(0.6, true, 0.8), 1);
  b.add(0.55, impact(0.7, 0.9), 0.8);
  simple('slam', b);
  reseed(72);
  b = new Buf(2.5);
  b.add(0, timpaniRoll(41, 1.8, 0.8), 1);
  b.add(1.8, impact(0.9, 0.8), 0.9);
  b.add(1.8, crash(1, 1.5), 0.6);
  simple('drumrollShort', reverb(b, 0.2));
}


// ---------------------------------------------------------------- Phase 2.1 opening ceremony

/** Restrained suspense bed under the narrations (low drone, slow pulse, distant shimmer). */
function ceremonyDrone() {
  reseed(81);
  const bpm = 90, bars = 4, bar = beat(bpm) * 4;
  const len = bar * bars;
  const b = new Buf(len + 3);
  b.add(0, mul(sum(osc('saw', midi(33), len + 1), osc('saw', midi(33) * 1.004, len + 1)), env(len, 1.5, 0.2, 1, 1.5)).map((v) => v * 0.07), 1);
  [45, 52, 57].forEach((n, k) => b.add(0, strings(n, len, 0.45, 2.5), 0.5, (k - 1) * 0.6));
  for (let i = 0; i < bars * 2; i++) b.add(i * bar / 2, kick(0.5), 0.35);
  b.add(0, strings(81, len, 0.18, 3), 0.25, 0.5);
  return save('ceremonyDrone', loopify(reverb(b, 0.4, 1.3), len), 'music', { loop: true, gain: 0.6 });
}

/** Five loops of the same 4-bar build at rising intensity (same tempo/key, so crossfades are seamless). */
function ceremonyBuild(level: number) {
  reseed(90 + level);
  const bpm = 120, bars = 4, bar = beat(bpm) * 4;
  const len = bar * bars;
  const b = new Buf(len + 3);
  const x = level / 5;
  const prog: [number, 'min' | 'maj'][] = [[45, 'min'], [41, 'maj'], [43, 'maj'], [40, 'maj']];
  for (let i = 0; i < bars; i++) {
    const [r, q] = prog[i];
    chord(r + 12, q).forEach((n, k) => b.add(i * bar, strings(n, bar, 0.5 + x, 0.4), 0.8, (k - 1) * 0.6));
    for (let k = 0; k < 8; k++) b.add(i * bar + k * beat(bpm) / 2, bass(r - 12, 0.2), 0.45 + x * 0.4);
    if (level >= 2) for (let k = 0; k < 4; k++) b.add(i * bar + k * beat(bpm), kick(1), 0.5 + x * 0.3);
    if (level >= 3) drums(b, i * bar, 1, bpm, { s: '....S.......S..S', h: 'h.h.h.h.h.h.h.h.' }, 0.5 + x * 0.3);
    if (level >= 4) chord(r + 24, q).forEach((n, k) => b.add(i * bar, brass(n, bar * 0.9, 0.5 + x * 0.5, 1), 0.45, (k - 1) * 0.5));
    if (level >= 4) for (let k = 0; k < 4; k++) b.add(i * bar + k * beat(bpm), timpani(r - 12 + 12, 0.8, x), 0.5);
    if (level >= 5) for (let k = 0; k < 16; k++) b.add(i * bar + k * beat(bpm) / 4, snare(0.35 + 0.4 * (k / 16)), 0.25);
  }
  b.add(0, strings(69 + (level >= 3 ? 12 : 0), len, 0.2 + x * 0.5, 2), 0.35, 0.3);
  return save(`ceremonyBuild${level}`, loopify(reverb(b, 0.3, 1.2), len), 'music', { loop: true, gain: 0.45 + x * 0.35 });
}

/** A contestant's name lands: impact, short fanfare, warm settle (~9 s, then the bed fades). */
function ceremonyCelebrate() {
  reseed(97);
  const b = new Buf(10);
  b.add(0, impact(1.3, 3), 1);
  b.add(0, crash(1, 4), 0.8);
  const q = 0.36;
  fanfare(b, 0, [[67, 0, q], [72, q, q], [76, q * 2, q], [79, q * 3, q * 4], [77, q * 7, q], [79, q * 8, q * 6]], 1);
  [[60, 'maj'], [65, 'maj'], [67, 'maj'], [60, 'maj']].forEach(([r, qq], i) => chord(r as number, qq as 'maj').forEach((n, k) => b.add(i * 1.6, strings(n, 1.6 + (i === 3 ? 3 : 0), 1.2, 0.05), 0.9, (k - 1) * 0.5)));
  for (let i = 0; i < 4; i++) b.add(i * 1.6, timpani(36 + (i % 2 ? 7 : 0), 1.4, 1), 0.7);
  return save('ceremonyCelebrate', reverb(b, 0.3, 1.3), 'music', { gain: 0.9 });
}

/** The host's name lands: a bigger, longer triumphal theme (~20 s). */
function hostTriumph() {
  reseed(98);
  const len = 20;
  const b = new Buf(len + 3);
  b.add(0, impact(1.6, 3.5), 1);
  b.add(0, crash(1, 5), 1);
  const q = 0.4;
  const mel: [number, number, number][] = [[60, 0, q], [64, q, q], [67, q * 2, q], [72, q * 3, q * 3], [71, q * 6, q], [72, q * 7, q], [74, q * 8, q], [76, q * 9, q * 4], [74, q * 13, q], [76, q * 14, q], [79, q * 15, q * 3], [84, q * 18, q * 8]];
  fanfare(b, 0, mel, 1.2);
  fanfare(b, 11, mel.map(([n, t, d]) => [n + 2, t, d] as [number, number, number]), 1.1);
  const prog: [number, 'maj' | 'min'][] = [[48, 'maj'], [53, 'maj'], [55, 'maj'], [57, 'min'], [53, 'maj'], [55, 'maj'], [48, 'maj'], [50, 'maj'], [55, 'maj'], [57, 'min'], [55, 'maj'], [50, 'maj'], [55, 'maj']];
  prog.forEach(([r, qq], i) => chord(r, qq).forEach((n, k) => {
    b.add(i * 1.5, strings(n, 1.5 + (i === prog.length - 1 ? 2.5 : 0), 1.5, 0.05), 1, (k - 1) * 0.6);
    b.add(i * 1.5, strings(n + 12, 1.5, 1, 0.05), 0.7, (1 - k) * 0.6);
  }));
  drums(b, 0, 9, 120, { k: 'K...K...K...K...', s: '....S.......S...', o: '..o...o...o...o.' }, 0.7);
  for (let i = 0; i < 13; i++) b.add(i * 1.5, timpani(36 + (i % 2 ? 7 : 0), 1.4, 1), 0.7);
  b.add(10.8, impact(1.2, 3), 0.9);
  b.add(10.8, crash(1, 4), 0.8);
  return save('hostTriumph', reverb(b, 0.35, 1.4), 'music', { gain: 0.95 });
}

/** Stadium crowd: applause, cheering voices and fingers-in-mouth whistles (~18 s). */
function stadiumCheer() {
  reseed(99);
  const d = 18;
  const swell = (x: number) => Math.min(1, x * 5) * (1 - Math.max(0, x - 0.8) * 4);
  const b = applause(d, 90, swell, 1);
  // Cheering: many rising "wooo" voices.
  for (let v = 0; v < 40; v++) {
    const t = rnd() * (d - 3);
    const f = 220 + rnd() * 260;
    const dur = 1 + rnd() * 1.6;
    const sig = mul(biquad(osc('saw', (x) => f * (1 + 0.25 * Math.sin(Math.min(1, x / dur) * Math.PI * 0.6)), dur), 'bp', 700 + rnd() * 600, 2.5), env(dur, 0.15, 0.2, 0.8, 0.4));
    b.add(t, sig, 0.07 * swell(t / d), rnd() * 1.6 - 0.8);
  }
  // Whistles: two-tone wolf/finger whistles.
  for (let w = 0; w < 14; w++) {
    const t = 0.5 + rnd() * (d - 3);
    const base = 1900 + rnd() * 900;
    const dur = 0.5 + rnd() * 0.5;
    const sig = mul(osc('sine', (x) => base * (1 + 0.35 * Math.min(1, x / (dur * 0.4))) * (x > dur * 0.6 ? 0.85 : 1), dur), env(dur, 0.03, 0.05, 0.9, 0.1));
    b.add(t, sig, 0.09 * swell(t / d), rnd() * 1.4 - 0.7);
  }
  return save('stadiumCheer', reverb(b, 0.3, 1.3), 'sfx', { gain: 0.85 });
}

/** Theatre spotlights snapping on (two clunks + hum). */
function spotlightOn() {
  reseed(100);
  const b = new Buf(2);
  [0, 0.35].forEach((t) => {
    b.add(t, mul(biquad(noise(0.04), 'bp', 900, 3), expDecay(0.04, 0.008)), 1);
    b.add(t, mul(osc('sine', 70, 0.4), expDecay(0.4, 0.12)), 0.7);
  });
  b.add(0.4, mul(osc('saw', 100, 1.4), env(1.4, 0.05, 0.2, 0.3, 0.6)).map((v) => v * 0.06), 1);
  return save('spotlightOn', reverb(b, 0.35, 1.3), 'sfx', { gain: 0.9 });
}

const CEREMONY = () => {
  ceremonyDrone();
  for (let l = 1; l <= 5; l++) ceremonyBuild(l);
  ceremonyCelebrate();
  hostTriumph();
  stadiumCheer();
  spotlightOn();
};

// ---------------------------------------------------------------- build

const only = process.argv.includes('--ceremony-only');
console.log(`Rendering show audio → public/audio/show${only ? ' (Phase 2.1 ceremony cues only)' : ''}`);
const t0 = Date.now();
if (only) {
  // Re-render just the ceremony cues and merge them into the existing manifest.
  Object.assign(manifest, JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8')));
  CEREMONY();
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.resolve('src/client/audio/manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s — ${Object.keys(manifest).length} cues.`);
  process.exit(0);
}
// `QB_AUDIO_ONLY=refWhistles` renders only the named new cues and merges them into the existing manifest (other files untouched).
const ONLY = process.env.QB_AUDIO_ONLY ? new Set(process.env.QB_AUDIO_ONLY.split(',')) : null;
if (!ONLY) {
  lobbyLoop();
  introBed();
  demoBed();
  suspenseLoop();
  podiumSuspense();
  intermissionLoop();
  awardsLoop();
  creditsMusic();
  varLoop();
  newsLoop();
  entrance();
  introSting();
  actTitle();
  gameTitle();
  victory();
  leaderboardRace();
  retroMusic();
  championCrescendo();
  siren();
  schoolBell();
  guiltyStamp();
  royalFanfare();
  gavel();
  immunityUnlock();
  immunityRedeem();
  varSting();
  verdict('verdictOverturned', true);
  verdict('verdictStands', false);
  shotTime();
  newsSting();
  correctSfx();
  incorrectSfx();
  points('pointsUp', true);
  points('pointsDown', false);
  fireworks();
  soundboard();
  misc();
  CEREMONY();
}
if (!ONLY || ONLY.has('refWhistles')) refWhistles();
if (ONLY) Object.assign(manifest, { ...JSON.parse(fs.readFileSync(path.resolve('src/client/audio/manifest.json'), 'utf8')), ...manifest });
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
// The client imports the manifest from src (Vite shouldn't import from public/).
fs.writeFileSync(path.resolve('src/client/audio/manifest.json'), JSON.stringify(manifest, null, 2));
void env;
console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s — ${Object.keys(manifest).length} cues.`);
