/**
 * A tiny offline synthesiser for the show's original audio (Phase 2 §5).
 * Everything here is deterministic (seeded RNG) so `npm run audio:build`
 * always reproduces the same files. No samples, no downloads, no licences:
 * every sound is generated from oscillators, noise and filters.
 */
export const SR = 44100;

export class Buf {
  l: Float32Array;
  r: Float32Array;
  constructor(public seconds: number) {
    const n = Math.ceil(seconds * SR);
    this.l = new Float32Array(n);
    this.r = new Float32Array(n);
  }
  get length() {
    return this.l.length;
  }
  /** Mix a mono signal in at time t (s) with gain and pan (-1..1). */
  add(t: number, sig: Float32Array, gain = 1, pan = 0) {
    const start = Math.round(t * SR);
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < sig.length; i++) {
      const j = start + i;
      if (j < 0 || j >= this.l.length) continue;
      this.l[j] += sig[i] * gl;
      this.r[j] += sig[i] * gr;
    }
  }
  addStereo(t: number, o: Buf, gain = 1) {
    const start = Math.round(t * SR);
    for (let i = 0; i < o.length; i++) {
      const j = start + i;
      if (j < 0 || j >= this.l.length) continue;
      this.l[j] += o.l[i] * gain;
      this.r[j] += o.r[i] * gain;
    }
  }
}

let seed = 1;
export const reseed = (s: number) => (seed = s >>> 0 || 1);
export function rnd() {
  // mulberry32
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const N = (s: number) => Math.max(1, Math.round(s * SR));

/** Attack / decay / sustain / release envelope over `dur` (release happens after dur). */
export function env(dur: number, a = 0.01, d = 0.1, s = 0.7, r = 0.2): Float32Array {
  const n = N(dur + r);
  const out = new Float32Array(n);
  const nd = N(dur);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v: number;
    if (t < a) v = t / a;
    else if (t < a + d) v = 1 - ((t - a) / d) * (1 - s);
    else v = s;
    if (i >= nd) v = s * Math.max(0, 1 - (i - nd) / (r * SR));
    out[i] = v;
  }
  return out;
}

export function expDecay(dur: number, tau: number): Float32Array {
  const n = N(dur);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.exp(-i / SR / tau);
  return out;
}

export function mul(a: Float32Array, b: Float32Array): Float32Array {
  const n = Math.min(a.length, b.length);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = a[i] * b[i];
  return out;
}

type Freq = number | ((t: number) => number);
const fAt = (f: Freq, t: number) => (typeof f === 'number' ? f : f(t));

/** Band-limited-ish oscillators (polyBLEP for saw/square). */
export function osc(type: 'sine' | 'saw' | 'square' | 'tri', freq: Freq, dur: number, phase0 = 0): Float32Array {
  const n = N(dur);
  const out = new Float32Array(n);
  let ph = phase0;
  for (let i = 0; i < n; i++) {
    const f = fAt(freq, i / SR);
    const dt = f / SR;
    ph += dt;
    ph -= Math.floor(ph);
    let v: number;
    const blep = (t: number) => (t < dt ? (t / dt) * 2 - (t / dt) ** 2 - 1 : t > 1 - dt ? ((t - 1) / dt) ** 2 + ((t - 1) / dt) * 2 + 1 : 0);
    switch (type) {
      case 'sine':
        v = Math.sin(2 * Math.PI * ph);
        break;
      case 'saw':
        v = 2 * ph - 1 - blep(ph);
        break;
      case 'square':
        v = (ph < 0.5 ? 1 : -1) + blep(ph) - blep((ph + 0.5) % 1);
        break;
      default:
        v = 1 - 4 * Math.abs(ph - 0.5);
    }
    out[i] = v;
  }
  return out;
}

export function noise(dur: number): Float32Array {
  const out = new Float32Array(N(dur));
  for (let i = 0; i < out.length; i++) out[i] = rnd() * 2 - 1;
  return out;
}

/** RBJ biquad filter (time-varying cutoff allowed). */
export function biquad(x: Float32Array, type: 'lp' | 'hp' | 'bp', cutoff: Freq, q = 0.707): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  let lastF = -1;
  for (let i = 0; i < x.length; i++) {
    const f = Math.min(SR * 0.45, Math.max(20, fAt(cutoff, i / SR)));
    if (Math.abs(f - lastF) > 0.5 || i === 0) {
      lastF = f;
      const w = (2 * Math.PI * f) / SR;
      const cs = Math.cos(w), sn = Math.sin(w);
      const al = sn / (2 * q);
      const a0 = 1 + al;
      if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; }
      else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; }
      else { b0 = al; b1 = 0; b2 = -al; }
      a1 = -2 * cs; a2 = 1 - al;
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    }
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}

export function sum(...sigs: Float32Array[]): Float32Array {
  const n = Math.max(...sigs.map((s) => s.length));
  const out = new Float32Array(n);
  for (const s of sigs) for (let i = 0; i < s.length; i++) out[i] += s[i];
  return out;
}

export function gain(x: Float32Array, g: number): Float32Array {
  return x.map((v) => v * g);
}

export function drive(x: Float32Array, amount: number): Float32Array {
  return x.map((v) => Math.tanh(v * amount) / Math.tanh(amount));
}

// ---------------------------------------------------------------- instruments

export function kick(gainV = 1): Float32Array {
  const d = 0.45;
  const body = osc('sine', (t) => 45 + 120 * Math.exp(-t / 0.035), d);
  const click = biquad(noise(0.01), 'hp', 2000);
  return gain(sum(mul(body, expDecay(d, 0.12)), gain(click, 0.4)), gainV);
}

export function snare(gainV = 1): Float32Array {
  const d = 0.3;
  const n = mul(biquad(noise(d), 'bp', 2500, 0.8), expDecay(d, 0.06));
  const t = mul(osc('tri', (x) => 190 - 40 * x, d), expDecay(d, 0.05));
  return gain(sum(gain(n, 0.9), gain(t, 0.5)), gainV);
}

export function clap(gainV = 1): Float32Array {
  const d = 0.25;
  const n = biquad(noise(d), 'bp', 1400, 1.2);
  const e = new Float32Array(N(d));
  for (let i = 0; i < e.length; i++) {
    const t = i / SR;
    e[i] = Math.exp(-((t % 0.011) / 0.004)) * (t < 0.033 ? 1 : 0) + (t >= 0.033 ? Math.exp(-(t - 0.033) / 0.07) : 0);
  }
  return gain(mul(n, e), gainV);
}

export function hat(open = false, gainV = 1): Float32Array {
  const d = open ? 0.35 : 0.06;
  return gain(mul(biquad(noise(d), 'hp', 7500), expDecay(d, open ? 0.12 : 0.02)), gainV);
}

export function crash(gainV = 1, d = 2.5): Float32Array {
  return gain(mul(biquad(noise(d), 'hp', 4500), expDecay(d, 0.7)), gainV);
}

export function timpani(note: number, d = 1.6, gainV = 1): Float32Array {
  const f = midi(note);
  const body = sum(osc('sine', (t) => f * (1 + 0.04 * Math.exp(-t / 0.05)), d), gain(osc('sine', f * 1.5, d), 0.35), gain(osc('sine', f * 1.98, d), 0.2));
  const hit = mul(biquad(noise(0.08), 'lp', 900), expDecay(0.08, 0.02));
  return gain(sum(mul(body, expDecay(d, 0.45)), gain(hit, 0.8)), gainV);
}

/** A timpani roll building over `d` seconds. */
export function timpaniRoll(note: number, d: number, gainV = 1): Float32Array {
  const out = new Float32Array(N(d + 1.2));
  for (let t = 0, k = 0; t < d; t += 0.055, k++) {
    const g = 0.15 + 0.85 * (t / d) ** 1.6;
    const h = timpani(note, 0.5, g * (0.8 + rnd() * 0.3));
    const s = N(t);
    for (let i = 0; i < h.length && s + i < out.length; i++) out[s + i] += h[i] * 0.45;
  }
  return gain(out, gainV);
}

/** Brass-ish: detuned saws through an opening low-pass, with a little vibrato. */
export function brass(note: number, d: number, gainV = 1, bright = 1): Float32Array {
  const f = midi(note);
  const vib = (t: number) => 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t / 0.3);
  const raw = sum(osc('saw', (t) => f * vib(t), d + 0.3), gain(osc('saw', (t) => f * 1.004 * vib(t), d + 0.3), 0.8), gain(osc('square', (t) => f * 0.5 * vib(t), d + 0.3), 0.25));
  const filt = biquad(raw, 'lp', (t) => (400 + 3800 * bright * Math.min(1, t / 0.08) * (0.7 + 0.3 * Math.exp(-t / 0.4))) * (f > 400 ? 1.4 : 1), 1.1);
  return gain(mul(filt, env(d, 0.03, 0.15, 0.75, 0.25)), 0.22 * gainV);
}

/** String ensemble pad: many detuned saws, slow attack, soft low-pass. */
export function strings(note: number, d: number, gainV = 1, attack = 0.35): Float32Array {
  const f = midi(note);
  const voices: Float32Array[] = [];
  for (let k = 0; k < 5; k++) {
    const det = 1 + (k - 2) * 0.0035;
    const ph = rnd();
    voices.push(osc('saw', (t) => f * det * (1 + 0.003 * Math.sin(2 * Math.PI * (4.7 + k * 0.3) * t + k)), d + 0.6, ph));
  }
  const filt = biquad(sum(...voices), 'lp', 2600, 0.6);
  return gain(mul(filt, env(d, attack, 0.2, 0.85, 0.6)), 0.09 * gainV);
}

/** Electric-piano-ish FM tone. */
export function epiano(note: number, d: number, gainV = 1): Float32Array {
  const f = midi(note);
  const n = N(d + 0.5);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const idx = 1.8 * Math.exp(-t / 0.25);
    out[i] = Math.sin(2 * Math.PI * f * t + idx * Math.sin(2 * Math.PI * f * t)) * Math.exp(-t / 1.1);
  }
  return gain(mul(out, env(d, 0.005, 0.05, 1, 0.4)), 0.25 * gainV);
}

/** Bell / chime via inharmonic FM. */
export function bell(note: number, d = 2.5, gainV = 1, ratio = 3.5): Float32Array {
  const f = midi(note);
  const n = N(d);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const idx = 3 * Math.exp(-t / 0.6);
    out[i] = Math.sin(2 * Math.PI * f * t + idx * Math.sin(2 * Math.PI * f * ratio * t)) * Math.exp(-t / (d * 0.35));
  }
  return gain(out, 0.25 * gainV);
}

/** Plucked string (Karplus–Strong). */
export function pluck(note: number, d = 1, gainV = 1): Float32Array {
  const f = midi(note);
  const p = Math.max(2, Math.round(SR / f));
  const line = new Float32Array(p).map(() => rnd() * 2 - 1);
  const out = new Float32Array(N(d));
  let idx = 0;
  for (let i = 0; i < out.length; i++) {
    const a = line[idx];
    const b = line[(idx + 1) % p];
    line[idx] = (a + b) * 0.5 * 0.996;
    out[i] = a;
    idx = (idx + 1) % p;
  }
  return gain(out, 0.35 * gainV);
}

export function bass(note: number, d: number, gainV = 1): Float32Array {
  const f = midi(note);
  const raw = sum(osc('saw', f, d + 0.1), gain(osc('sine', f / 2, d + 0.1), 0.6));
  return gain(mul(biquad(raw, 'lp', (t) => 250 + 900 * Math.exp(-t / 0.12), 1.2), env(d, 0.005, 0.1, 0.8, 0.08)), 0.35 * gainV);
}

export function synthLead(note: number, d: number, gainV = 1): Float32Array {
  const f = midi(note);
  const raw = sum(osc('square', f, d + 0.1), gain(osc('saw', f * 1.007, d + 0.1), 0.6));
  return gain(mul(biquad(raw, 'lp', 3200, 0.9), env(d, 0.01, 0.1, 0.7, 0.12)), 0.12 * gainV);
}

export function whoosh(d = 0.9, up = true, gainV = 1): Float32Array {
  const n = noise(d);
  const f = biquad(n, 'bp', (t) => (up ? 300 + 5000 * (t / d) ** 1.5 : 5000 - 4600 * (t / d)), 1.4);
  const e = new Float32Array(f.length);
  for (let i = 0; i < e.length; i++) {
    const x = i / e.length;
    e[i] = Math.sin(Math.PI * x) ** (up ? 0.8 : 1.4) * (up ? 0.6 + 0.4 * x : 1);
  }
  return gain(mul(f, e), gainV);
}

export function impact(gainV = 1, d = 2.5): Float32Array {
  const sub = mul(osc('sine', (t) => 32 + 70 * Math.exp(-t / 0.08), d), expDecay(d, 0.6));
  const body = mul(biquad(noise(d), 'lp', (t) => 200 + 2400 * Math.exp(-t / 0.05)), expDecay(d, 0.35));
  return gain(drive(sum(gain(sub, 1.1), gain(body, 0.6)), 1.8), gainV);
}

/** Many short claps with random timing → applause. `swell` shapes intensity. */
export function applause(d: number, density = 40, swell: (x: number) => number = () => 1, gainV = 1): Buf {
  const b = new Buf(d + 0.5);
  const total = Math.round(d * density * 3);
  for (let k = 0; k < total; k++) {
    const t = rnd() * d;
    const s = swell(t / d);
    if (rnd() > s) continue;
    const dur = 0.03 + rnd() * 0.03;
    const c = mul(biquad(noise(dur), 'bp', 900 + rnd() * 2400, 0.9 + rnd()), expDecay(dur, 0.008 + rnd() * 0.01));
    b.add(t, c, 0.25 * (0.5 + rnd() * 0.5), rnd() * 1.6 - 0.8);
  }
  // Room rumble underneath
  const rumble = mul(biquad(noise(d), 'lp', 600), new Float32Array(N(d)).map((_, i) => swell(i / N(d)) * 0.12));
  b.add(0, rumble, 1, 0);
  return applyGain(b, gainV);
}

export function applyGain(b: Buf, g: number): Buf {
  for (let i = 0; i < b.length; i++) {
    b.l[i] *= g;
    b.r[i] *= g;
  }
  return b;
}

/** Simple stereo Schroeder reverb. */
export function reverb(b: Buf, mix = 0.25, size = 1): Buf {
  const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((x) => Math.round(x * size));
  const aps = [225, 556, 441];
  const process = (x: Float32Array, spread: number) => {
    const out = new Float32Array(x.length);
    for (const c0 of combs) {
      const c = c0 + spread;
      const buf = new Float32Array(c);
      let idx = 0;
      let lp = 0;
      for (let i = 0; i < x.length; i++) {
        const y = buf[idx];
        lp = y * 0.8 + lp * 0.2;
        buf[idx] = x[i] + lp * 0.82;
        out[i] += y;
        idx = (idx + 1) % c;
      }
    }
    let y = out.map((v) => v / combs.length);
    for (const a0 of aps) {
      const a = a0 + spread;
      const buf = new Float32Array(a);
      let idx = 0;
      const z = new Float32Array(y.length);
      for (let i = 0; i < y.length; i++) {
        const bv = buf[idx];
        const v = -y[i] * 0.5 + bv;
        buf[idx] = y[i] + bv * 0.5;
        z[i] = v;
        idx = (idx + 1) % a;
      }
      y = z;
    }
    return y;
  };
  const wl = process(b.l, 0);
  const wr = process(b.r, 23);
  for (let i = 0; i < b.length; i++) {
    b.l[i] = b.l[i] * (1 - mix) + wl[i] * mix * 2.2;
    b.r[i] = b.r[i] * (1 - mix) + wr[i] * mix * 2.2;
  }
  return b;
}

/** Normalise peak to `peak` and apply a gentle fade-out over the last `fade` seconds. */
export function finish(b: Buf, peak = 0.89, fade = 0.05, fadeIn = 0.002): Buf {
  let m = 1e-9;
  for (let i = 0; i < b.length; i++) m = Math.max(m, Math.abs(b.l[i]), Math.abs(b.r[i]));
  const g = peak / m;
  const nf = Math.round(fade * SR);
  const ni = Math.round(fadeIn * SR);
  for (let i = 0; i < b.length; i++) {
    let e = g;
    if (i > b.length - nf) e *= (b.length - i) / nf;
    if (i < ni) e *= i / ni;
    b.l[i] *= e;
    b.r[i] *= e;
  }
  return b;
}

/** For seamless loops: crossfade the tail (reverb spill) back into the head. */
export function loopify(b: Buf, loopSeconds: number): Buf {
  const n = Math.round(loopSeconds * SR);
  const out = new Buf(loopSeconds);
  for (let i = 0; i < b.length; i++) {
    const j = i % n;
    out.l[j] += b.l[i];
    out.r[j] += b.r[i];
  }
  return out;
}

export function toWav(b: Buf): Buffer {
  const n = b.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, b.l[i])) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, b.r[i])) * 32767), 46 + i * 4);
  }
  return buf;
}
