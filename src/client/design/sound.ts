/**
 * Sound cues. Synthesised with Web Audio for now so there are no asset
 * dependencies; final sound design is deferred. To swap in real files later,
 * put them in /public/sfx/<cue>.mp3 and list the cue in FILE_CUES.
 */
export type Cue = 'buzz' | 'correct' | 'incorrect' | 'tick' | 'lock' | 'reveal' | 'whoosh' | 'timeup';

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
