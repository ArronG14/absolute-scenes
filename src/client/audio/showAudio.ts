/**
 * TV audio manager (Phase 2 §5). All broadcast audio comes from the TV:
 * phones and the host never play show audio.
 *
 *   master ─┬─ music bus  (beds: one at a time, crossfaded, ducked under voices/stings)
 *           ├─ sfx bus    (stings and effects, overlapping allowed but de-duplicated)
 *           └─ voice bus  (owner announcer recordings)
 *
 * Files: the generated library in /audio/show (manifest.json) plus owner
 * media under /media. Buffers are decoded once after the browser's audio
 * unlock click; a missing or broken file is simply skipped (never an error
 * on screen). Volumes and Stop All come from the host (server state).
 */
import manifest from './manifest.json';
import { audioContext } from '../design/sound';

export type ShowCue = keyof typeof manifest;
const MANIFEST = manifest as Record<string, { file: string; kind: 'sfx' | 'music'; loop: boolean; seconds: number; gain: number }>;

let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let duckNode: GainNode | null = null;
let sfxBus: GainNode | null = null;
let voiceBus: GainNode | null = null;
const mix = { master: 0.9, music: 0.8, sfx: 0.9, muted: false };

function graph(): AudioContext | null {
  const ctx = audioContext();
  if (!ctx) return null;
  if (!master) {
    master = ctx.createGain();
    master.connect(ctx.destination);
    duckNode = ctx.createGain();
    duckNode.connect(master);
    musicBus = ctx.createGain();
    musicBus.connect(duckNode);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    voiceBus = ctx.createGain();
    voiceBus.connect(master);
    applyMix();
    // Fix (9 Dec): a bed chosen while sound was still locked (e.g. the lobby loop on a freshly loaded TV) never started,
    // because the director only calls setBed when the bed CHANGES. When the context starts running, start it now.
    ctx.addEventListener('statechange', () => {
      if (ctx.state !== 'running' || bed || !wanted || wanted.key !== wantedKey) return;
      const w = wanted;
      wantedKey = null; // let setBed run again for the same key
      const offset = w.opts.offset !== undefined ? w.opts.offset + (performance.now() - w.at) / 1000 : undefined;
      setBed(w.key, w.name, { ...w.opts, offset });
    });
  }
  return ctx;
}

/** Everything else (game sound cues, music-game clips) routes through the master too. */
export function masterOut(): AudioNode | null {
  graph();
  return master;
}

function applyMix() {
  if (!master) return;
  master.gain.value = mix.muted ? 0 : mix.master;
  musicBus!.gain.value = mix.music;
  sfxBus!.gain.value = mix.sfx;
  voiceBus!.gain.value = 1;
}

export function setMix(m: Partial<typeof mix>) {
  Object.assign(mix, m);
  applyMix();
}

// ---------------------------------------------------------------- loading

const buffers = new Map<string, Promise<AudioBuffer | null>>();

function load(url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url);
  if (!p) {
    p = (async () => {
      const ctx = graph();
      if (!ctx) return null;
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        return await ctx.decodeAudioData(await res.arrayBuffer());
      } catch {
        return null;
      }
    })();
    void p.then((b) => {
      if (!b) buffers.delete(url); // allow a retry
    });
    buffers.set(url, p);
  }
  return p;
}

const cueUrl = (name: string) => `/audio/show/${MANIFEST[name]?.file ?? `${name}.m4a`}`;
const ready = new Map<string, AudioBuffer>();

/** Decode the whole library (after the unlock click). */
export function preloadShowAudio() {
  for (const name of Object.keys(MANIFEST)) void load(cueUrl(name)).then((b) => b && ready.set(name, b));
}

export const isCueLoaded = (name: string) => ready.has(name);

// ---------------------------------------------------------------- one-shots

const lastPlayed = new Map<string, number>();

/** Plays a sting/effect. Re-triggers of the same cue within 150 ms are ignored (no stacked doubles). */
export function playCue(name: ShowCue | string, opts: { gain?: number; duck?: boolean; offset?: number } = {}): boolean {
  const ctx = graph();
  const buf = ready.get(name);
  if (!ctx || !buf || ctx.state !== 'running') {
    if (!buf) void load(cueUrl(name)).then((b) => b && ready.set(name, b));
    return false;
  }
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? 0) < 150) return true;
  lastPlayed.set(name, now);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = (opts.gain ?? 1) * (MANIFEST[name]?.gain ?? 1);
  src.connect(g).connect(sfxBus!);
  src.start(0, opts.offset ?? 0);
  oneShots.add(src);
  src.onended = () => oneShots.delete(src);
  if (opts.duck) duck(0.35, buf.duration * 1000);
  return true;
}
const oneShots = new Set<AudioBufferSourceNode>();

/** Briefly lowers the music bed (under a sting or a voice), then restores it. */
export function duck(level: number, ms: number) {
  const ctx = graph();
  if (!ctx || !duckNode) return;
  const g = duckNode.gain;
  const t = ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(level, t + 0.15);
  g.setValueAtTime(level, t + ms / 1000);
  g.linearRampToValueAtTime(1, t + ms / 1000 + 0.6);
}

// ---------------------------------------------------------------- music beds (one at a time)

interface Bed {
  key: string;
  src: AudioBufferSourceNode;
  gain: GainNode;
}
let bed: Bed | null = null;
let wantedKey: string | null = null;
/** The bed the TV wants right now (so it can start once sound is unlocked — see onstatechange in graph()). */
let wanted: { key: string; name: string; opts: { offset?: number; fade?: number; gain?: number }; at: number } | null = null;

/**
 * Declarative: set the bed that should be playing now. Same key → keep
 * playing (no retrigger); different → crossfade. `offset` seeks into the
 * file (e.g. a reconnecting TV joins a bed part-way through).
 */
export function setBed(key: string | null, name: string | null, opts: { offset?: number; fade?: number; gain?: number } = {}) {
  if (key === wantedKey) return;
  wantedKey = key;
  wanted = key && name ? { key, name, opts, at: performance.now() } : null;
  const ctx = graph();
  const fade = opts.fade ?? 0.8;
  if (bed && ctx) {
    const old = bed;
    old.gain.gain.cancelScheduledValues(ctx.currentTime);
    old.gain.gain.setValueAtTime(old.gain.gain.value, ctx.currentTime);
    old.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
    try {
      old.src.stop(ctx.currentTime + fade + 0.05);
    } catch {
      /* already stopped */
    }
    bed = null;
  }
  if (!key || !name || !ctx) return;
  const start = (buf: AudioBuffer) => {
    if (wantedKey !== key || ctx.state !== 'running' || bed?.key === key) return; // never the same bed twice
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = !!MANIFEST[name]?.loop;
    const g = ctx.createGain();
    const target = (opts.gain ?? 1) * (MANIFEST[name]?.gain ?? 1);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(target, ctx.currentTime + Math.min(fade, 0.6));
    src.connect(g).connect(musicBus!);
    const off = Math.max(0, opts.offset ?? 0);
    if (!src.loop && off >= buf.duration) return;
    src.start(0, src.loop ? off % buf.duration : off);
    bed = { key, src, gain: g };
  };
  const b = ready.get(name);
  if (b) start(b);
  else void load(cueUrl(name)).then((x) => x && (ready.set(name, x), start(x)));
}

/** A custom bed from a /media file (e.g. owner intermission music). */
export function setMediaBed(key: string | null, url: string) {
  if (key === wantedKey) return;
  const name = `media:${url}`;
  MANIFEST[name] = { file: '', kind: 'music', loop: true, seconds: 0, gain: 0.8 };
  void load(url).then((b) => b && ready.set(name, b));
  setBed(key, name);
}

// ---------------------------------------------------------------- voices (owner recordings)

let voice: AudioBufferSourceNode | null = null;
/** Where the current narration sits on the AudioContext clock (Phase 2.1: cues follow actual playback). */
let voiceAnchor: { ctxTime: number; offset: number; duration: number; url: string; token: number } | null = null;
let voiceToken = 0;

/**
 * Plays an owner voice file once (ducking the bed). Resolves false if it's
 * missing, undecodable, or audio is still locked. `duckTo` = music level under
 * the voice (default 0.3; the ceremony keeps its build-ups audible).
 */
export async function playVoice(url: string, offset = 0, opts: { duckTo?: number } = {}): Promise<boolean> {
  const ctx = graph();
  if (!ctx) return false;
  const token = ++voiceToken;
  const buf = await load(url);
  if (token !== voiceToken) return false; // superseded (replay / next person) while decoding
  if (!buf || ctx.state !== 'running') return false;
  stopVoice();
  voiceToken = token;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(voiceBus!);
  if (offset >= buf.duration) return false;
  const at = ctx.currentTime + 0.02;
  src.start(at, offset);
  voice = src;
  voiceAnchor = { ctxTime: at, offset, duration: buf.duration, url, token };
  duck(opts.duckTo ?? 0.3, (buf.duration - offset) * 1000);
  return true;
}

/**
 * The narration's actual playback position in seconds (keeps counting after
 * the file ends, so applause cues can be timed from the same clock), or null
 * if no narration is playing on this TV.
 */
export function voiceClock(url?: string): { position: number; duration: number } | null {
  const ctx = audioContext();
  if (!ctx || !voiceAnchor || (url && voiceAnchor.url !== url)) return null;
  return { position: Math.max(0, ctx.currentTime - voiceAnchor.ctxTime + voiceAnchor.offset), duration: voiceAnchor.duration };
}

/** Decoded duration of a voice file (null until loaded / if missing). */
export async function voiceDuration(url: string): Promise<number | null> {
  const b = await load(url);
  return b?.duration ?? null;
}

export function stopVoice() {
  voiceToken++;
  try {
    voice?.stop();
  } catch {
    /* ignore */
  }
  voice = null;
  voiceAnchor = null;
}

/** Master output level (0–1) for media elements that can't route through Web Audio (the trailer videos). */
export function masterLevel(): number {
  return mix.muted ? 0 : mix.master;
}

/** Cancels any ducking (the music should come straight back up). */
export function unduck(fade = 0.4) {
  const ctx = graph();
  if (!ctx || !duckNode) return;
  const g = duckNode.gain;
  g.cancelScheduledValues(ctx.currentTime);
  g.setValueAtTime(g.value, ctx.currentTime);
  g.linearRampToValueAtTime(1, ctx.currentTime + fade);
}

/** Host STOP ALL: beds, stings and voices stop at once. */
export function stopAll() {
  setBed(null, null, { fade: 0.15 });
  wantedKey = '__stopped__';
  for (const s of oneShots) {
    try {
      s.stop();
    } catch {
      /* ignore */
    }
  }
  oneShots.clear();
  stopVoice();
}

/** After a Stop All, the next scene's bed may start again. */
export function releaseStop() {
  if (wantedKey === '__stopped__') wantedKey = null;
}
