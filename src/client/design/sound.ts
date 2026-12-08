/**
 * Sound cues. Synthesised with Web Audio for now so there are no asset
 * dependencies; final sound design is deferred. To swap in real files later,
 * put them in /public/sfx/<cue>.mp3 and list the cue in FILE_CUES.
 */
import { isCueLoaded, masterOut, playCue } from '../audio/showAudio';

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
  | 'bidPop' | 'betFlash' | 'betWin' | 'betLose' | 'eliminate'
  // Games 06A/06B
  | 'sting' | 'tuneWin' | 'nope' | 'cut' | 'trapdoor' | 'boing' | 'floorOpen' | 'stealWin'
  // Whole show (placeholders until final assets are chosen)
  | 'siren' | 'headmaster' | 'gavel' | 'repeal' | 'powerUp' | 'waived' | 'shotTime' | 'varCheck' | 'decision' | 'news' | 'message'
  | 'roundWin' | 'wheelTick' | 'wheelStop' | 'milestone'
  // Soundboard
  | 'crickets' | 'applause' | 'booing' | 'sadTrombone' | 'gasp' | 'drumRoll' | 'airHorn' | 'suspense' | 'awkwardSilence';

/**
 * Cues that use the generated show library (public/audio/show) once it is
 * decoded; anything else (or anything not loaded yet) falls back to the
 * Web Audio synthesis below.
 */
const SHOW_CUES: Partial<Record<Cue, string>> = {
  correct: 'correct',
  incorrect: 'incorrect',
  siren: 'siren',
  headmaster: 'schoolBell',
  gavel: 'gavel',
  repeal: 'stamp',
  powerUp: 'immunityUnlock',
  waived: 'immunityRedeem',
  shotTime: 'shotTime',
  varCheck: 'varSting',
  news: 'newsSting',
  crickets: 'crickets',
  applause: 'applause',
  booing: 'booing',
  sadTrombone: 'sadTrombone',
  gasp: 'gasp',
  drumRoll: 'drumRoll',
  airHorn: 'airHorn',
  suspense: 'suspense',
  awkwardSilence: 'awkwardSilence',
  fanfare: 'trophyReveal',
};

let ctx: AudioContext | null = null;
let muted = false;
let sfxGain: GainNode | null = null;
let sfxVolume = 0.8;

/** Sound effects go through their own volume (separate from music). */
function sfxOut(): AudioNode {
  const a = audio()!;
  if (!sfxGain) {
    sfxGain = a.createGain();
    sfxGain.gain.value = sfxVolume;
    // Through the show master (host master volume / mute), see src/client/audio/showAudio.ts.
    sfxGain.connect(masterOut() ?? a.destination);
  }
  return sfxGain;
}

export function setSfxVolume(v: number) {
  sfxVolume = Math.max(0, Math.min(1, v));
  if (sfxGain) sfxGain.gain.value = sfxVolume;
}

/** The shared Web Audio context (also used by the music clip player). */
export function audioContext(): AudioContext | null {
  return audio();
}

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
  src.connect(f).connect(g).connect(sfxOut());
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
  osc.connect(g).connect(sfxOut());
  osc.start(a.currentTime + start);
  osc.stop(a.currentTime + start + dur + 0.05);
}

export function play(cue: Cue) {
  if (muted) return;
  const a = audio();
  if (!a || a.state !== 'running') return;
  const show = SHOW_CUES[cue];
  if (show && isCueLoaded(show) && playCue(show)) return;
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
    case 'sting':
      [880, 1175, 1568].forEach((f, i) => tone(f, i * 0.05, 0.25, 'square', 0.1));
      noise(0, 0.12, 0.3, 3000);
      break;
    case 'tuneWin':
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.35, 'triangle', 0.16));
      noise(0.55, 0.5, 0.1, 7000);
      break;
    case 'nope':
      tone(330, 0, 0.12, 'square', 0.12);
      tone(247, 0.13, 0.25, 'square', 0.12);
      break;
    case 'cut':
      noise(0, 0.08, 0.45, 1500);
      tone(150, 0, 0.18, 'sine', 0.3, 60);
      break;
    case 'trapdoor':
      noise(0, 0.15, 0.5, 700);
      tone(120, 0, 0.25, 'square', 0.18, 70);
      tone(900, 0.18, 0.55, 'sine', 0.12, 120); // the slide-whistle fall
      break;
    case 'boing':
      tone(180, 0, 0.5, 'sine', 0.3, 520);
      tone(360, 0.05, 0.4, 'triangle', 0.12, 700);
      break;
    case 'floorOpen':
      [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.4, 'sawtooth', 0.09));
      noise(0, 0.4, 0.25, 900);
      break;
    case 'stealWin':
      [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.07, 0.4, 'square', 0.1));
      [1319, 1568].forEach((f) => tone(f, 0.35, 0.9, 'triangle', 0.12));
      break;
    case 'siren':
      for (let i = 0; i < 4; i++) {
        tone(660, i * 0.5, 0.25, 'square', 0.12, 990);
        tone(990, i * 0.5 + 0.25, 0.25, 'square', 0.12, 660);
      }
      break;
    case 'headmaster':
      tone(1568, 0, 0.12, 'square', 0.12);
      tone(1568, 0.16, 0.12, 'square', 0.12);
      tone(1046, 0.32, 0.6, 'square', 0.12);
      break;
    case 'gavel':
      noise(0, 0.06, 0.7, 500);
      noise(0.22, 0.06, 0.7, 500);
      tone(110, 0, 0.2, 'sine', 0.4, 60);
      break;
    case 'repeal':
      noise(0, 0.3, 0.6, 300);
      tone(180, 0, 0.4, 'sawtooth', 0.15, 70);
      break;
    case 'powerUp':
      for (let i = 0; i < 10; i++) tone(330 * Math.pow(2, i / 6), i * 0.05, 0.12, 'square', 0.08);
      [1047, 1319, 1568].forEach((f) => tone(f, 0.55, 0.9, 'triangle', 0.12));
      break;
    case 'waived':
      [784, 988, 1175].forEach((f, i) => tone(f, i * 0.1, 0.5, 'sine', 0.14));
      break;
    case 'shotTime':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3, 'square', 0.1));
      for (let i = 0; i < 6; i++) noise(0.4 + i * 0.12, 0.08, 0.25, 4000);
      break;
    case 'varCheck':
      for (let i = 0; i < 6; i++) tone(880, i * 0.35, 0.12, 'sine', 0.12);
      break;
    case 'decision':
      tone(392, 0, 0.18, 'square', 0.12);
      tone(523, 0.2, 0.5, 'square', 0.12);
      break;
    case 'news':
      [659, 784, 659, 523].forEach((f, i) => tone(f, i * 0.13, 0.2, 'square', 0.1));
      tone(1047, 0.55, 0.6, 'triangle', 0.12);
      break;
    case 'message':
      tone(988, 0, 0.12, 'triangle', 0.12);
      tone(1319, 0.12, 0.25, 'triangle', 0.12);
      break;
    case 'roundWin':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.45, 'square', 0.1));
      [1047, 1319, 1568].forEach((f) => tone(f, 0.5, 1.2, 'triangle', 0.12));
      noise(0.5, 0.8, 0.1, 6000);
      break;
    case 'wheelTick':
      tone(1800, 0, 0.03, 'square', 0.06);
      break;
    case 'wheelStop':
      noise(0, 0.12, 0.4, 900);
      [784, 1047, 1319].forEach((f, i) => tone(f, 0.05 + i * 0.08, 0.5, 'triangle', 0.14));
      break;
    case 'milestone':
      [784, 988, 1319].forEach((f, i) => tone(f, i * 0.06, 0.25, 'triangle', 0.13));
      break;
    // ---- Soundboard (synthesised placeholders)
    case 'crickets':
      for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) tone(4200, i * 0.45 + k * 0.05, 0.03, 'sine', 0.06);
      break;
    case 'applause':
      for (let i = 0; i < 60; i++) noise(i * 0.04 + Math.random() * 0.02, 0.03, 0.1 + Math.random() * 0.1, 2500 + Math.random() * 3000);
      break;
    case 'booing':
      tone(150, 0, 1.6, 'sawtooth', 0.12, 110);
      tone(185, 0.1, 1.5, 'sawtooth', 0.08, 130);
      noise(0, 1.6, 0.08, 500);
      break;
    case 'sadTrombone':
      [[392, 0], [370, 0.45], [349, 0.9]].forEach(([f, t]) => tone(f, t, 0.4, 'sawtooth', 0.12));
      tone(330, 1.35, 1.2, 'sawtooth', 0.12, 300);
      break;
    case 'gasp':
      noise(0, 0.5, 0.35, 1800);
      break;
    case 'drumRoll':
      for (let i = 0; i < 40; i++) noise(i * 0.04, 0.04, 0.12 + i * 0.004, 1200);
      noise(1.65, 0.4, 0.6, 600);
      break;
    case 'airHorn':
      [0, 0.45, 0.9].forEach((t) => {
        tone(466, t, 0.38, 'sawtooth', 0.14);
        tone(587, t, 0.38, 'sawtooth', 0.1);
      });
      break;
    case 'suspense':
      for (let i = 0; i < 16; i++) tone(i % 2 ? 147 : 156, i * 0.12, 0.12, 'triangle', 0.12);
      break;
    case 'awkwardSilence':
      tone(4200, 0, 0.03, 'sine', 0.04); // one lonely chirp… then nothing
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
