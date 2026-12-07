/**
 * Sound cues. Synthesised with Web Audio for now so there are no asset
 * dependencies; final sound design is deferred. To swap in real files later,
 * put them in /public/sfx/<cue>.mp3 and list the cue in FILE_CUES.
 */
export type Cue =
  | 'buzz' | 'correct' | 'incorrect' | 'tick' | 'lock' | 'reveal' | 'whoosh' | 'timeup'
  // Game 02
  | 'newsflash' | 'stamp' | 'chaching'
  // Game 03
  | 'shuffle' | 'cardslide' | 'datestamp' | 'perfect'
  // Game 04
  | 'drumroll' | 'reel' | 'nice' | 'impressive' | 'ridiculous' | 'bullseye'
  // Game 05
  | 'flip' | 'freeze' | 'shatter' | 'string'
  // Game 07
  | 'specCorrect' | 'specWrong' | 'specPass' | 'horn' | 'spotlight' | 'fanfare'
  // Game 08
  | 'bidPop' | 'betFlash' | 'betWin' | 'betLose' | 'eliminate';

const FILE_CUES: Partial<Record<Cue, string>> = {};

let ctx: AudioContext | null = null;
let muted = false;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export function unlockAudio(): Promise<void> {
  const a = audio();
  return a && a.state !== 'running' ? a.resume() : Promise.resolve();
}

export function audioReady(): boolean {
  return audio()?.state === 'running';
}

export function setMuted(m: boolean) {
  muted = m;
}

/** Short burst of filtered noise (thumps, shuffles, drum hits). */
function noise(start: number, dur: number, gain = 0.25, freq = 800) {
  const a = audio()!;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start(a.currentTime + start);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain = 0.2, slideTo?: number) {
  const a = audio()!;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, a.currentTime + start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, a.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, a.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, a.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  osc.connect(g).connect(a.destination);
  osc.start(a.currentTime + start);
  osc.stop(a.currentTime + start + dur + 0.05);
}

export function play(cue: Cue) {
  if (muted) return;
  const a = audio();
  if (!a || a.state !== 'running') return;
  const file = FILE_CUES[cue];
  if (file) {
    void new Audio(file).play().catch(() => undefined);
    return;
  }
  switch (cue) {
    case 'buzz':
      tone(220, 0, 0.45, 'square', 0.18);
      tone(277, 0, 0.45, 'square', 0.12);
      break;
    case 'correct':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35, 'triangle', 0.22));
      break;
    case 'incorrect':
      tone(196, 0, 0.32, 'sawtooth', 0.16, 150);
      tone(147, 0.3, 0.5, 'sawtooth', 0.16, 98);
      break;
    case 'tick':
      tone(1200, 0, 0.05, 'square', 0.05);
      break;
    case 'lock':
      tone(880, 0, 0.08, 'triangle', 0.12);
      tone(1320, 0.07, 0.1, 'triangle', 0.1);
      break;
    case 'reveal':
      tone(392, 0, 0.12, 'triangle', 0.14);
      tone(587, 0.1, 0.25, 'triangle', 0.14);
      break;
    case 'whoosh':
      tone(300, 0, 0.25, 'sine', 0.08, 1200);
      break;
    case 'timeup':
      tone(440, 0, 0.18, 'square', 0.12);
      tone(330, 0.2, 0.4, 'square', 0.12);
      break;
    case 'newsflash':
      [784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.16, 'square', 0.09));
      break;
    case 'stamp':
      noise(0, 0.25, 0.6, 300);
      tone(90, 0, 0.3, 'sine', 0.5, 50);
      break;
    case 'chaching':
      tone(1568, 0, 0.12, 'triangle', 0.15);
      tone(2093, 0.08, 0.3, 'triangle', 0.15);
      break;
    case 'shuffle':
      for (let i = 0; i < 5; i++) noise(i * 0.06, 0.05, 0.15, 3000);
      break;
    case 'cardslide':
      noise(0, 0.18, 0.2, 2000);
      break;
    case 'datestamp':
      noise(0, 0.08, 0.4, 600);
      tone(220, 0, 0.1, 'triangle', 0.15);
      break;
    case 'perfect':
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.5, 'triangle', 0.2));
      tone(1047, 0.45, 0.8, 'sine', 0.15);
      break;
    case 'drumroll':
      for (let i = 0; i < 24; i++) noise(i * 0.05, 0.05, 0.12 + i * 0.006, 1200);
      break;
    case 'reel':
      tone(1400, 0, 0.03, 'square', 0.04);
      break;
    case 'nice':
      tone(660, 0, 0.12, 'triangle', 0.18);
      tone(880, 0.1, 0.22, 'triangle', 0.18);
      break;
    case 'impressive':
      [523, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.35, 'triangle', 0.2));
      break;
    case 'ridiculous':
      [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.07, 0.4, 'square', 0.1));
      noise(0.45, 0.4, 0.25, 4000);
      break;
    case 'flip':
      noise(0, 0.07, 0.35, 2500);
      noise(0.08, 0.05, 0.25, 1200);
      break;
    case 'freeze':
      [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, i * 0.05, 0.6, 'sine', 0.05));
      noise(0, 0.5, 0.06, 6000);
      break;
    case 'shatter':
      noise(0, 0.05, 0.6, 7000);
      for (let i = 0; i < 7; i++) tone(2500 + Math.random() * 3000, 0.03 + i * 0.03, 0.12, 'triangle', 0.06);
      noise(0.05, 0.35, 0.18, 3500);
      break;
    case 'string':
      tone(196, 0, 0.5, 'triangle', 0.12, 392);
      break;
    case 'specCorrect':
      tone(880, 0, 0.09, 'triangle', 0.16);
      tone(1320, 0.06, 0.12, 'triangle', 0.14);
      break;
    case 'specWrong':
      tone(220, 0, 0.14, 'square', 0.09, 170);
      break;
    case 'specPass':
      tone(520, 0, 0.1, 'sine', 0.1);
      break;
    case 'horn':
      tone(196, 0, 1.1, 'sawtooth', 0.22);
      tone(247, 0, 1.1, 'sawtooth', 0.16);
      tone(98, 0, 1.1, 'square', 0.1);
      break;
    case 'spotlight':
      noise(0, 0.12, 0.35, 900);
      tone(110, 0, 0.6, 'sine', 0.25, 90);
      break;
    case 'fanfare':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.5, 'square', 0.1));
      [1047, 1319, 1568].forEach((f) => tone(f, 0.55, 1.1, 'triangle', 0.12));
      break;
    case 'bidPop':
      tone(660, 0, 0.07, 'square', 0.07, 990);
      noise(0, 0.04, 0.12, 2500);
      break;
    case 'betFlash':
      noise(0, 0.35, 0.55, 500);
      tone(110, 0, 0.7, 'sawtooth', 0.18, 55);
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.05 + i * 0.05, 0.6, 'square', 0.07));
      break;
    case 'betWin':
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.45, 'square', 0.09));
      [1047, 1319, 1568, 2093].forEach((f) => tone(f, 0.5, 1.2, 'triangle', 0.1));
      noise(0.5, 0.6, 0.12, 6000);
      break;
    case 'betLose':
      [392, 370, 349, 262].forEach((f, i) => tone(f, i * 0.28, i === 3 ? 0.9 : 0.3, 'sawtooth', 0.14, i === 3 ? 196 : undefined));
      break;
    case 'eliminate':
      noise(0, 0.2, 0.5, 900);
      tone(330, 0, 0.5, 'sawtooth', 0.15, 82);
      break;
    case 'bullseye':
      noise(0, 0.3, 0.5, 400);
      [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.15 + i * 0.09, 0.45, 'square', 0.11));
      [1047, 1319, 1568].forEach((f) => tone(f, 0.95, 1.2, 'triangle', 0.12));
      for (let i = 0; i < 8; i++) tone(2500 + Math.random() * 2000, 1 + i * 0.07, 0.06, 'sine', 0.05);
      break;
  }
}

/** Small haptic on phones that support it (Android; iOS Safari ignores). */
export function buzzHaptic(pattern: number | number[] = 40) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}
