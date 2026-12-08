/**
 * Phase 3.1 Back Chat audio on the devices.
 *
 * Recording: getUserMedia → MediaRecorder (Safari/iOS records AAC in MP4,
 * Chromium Opus in WebM) → decode with Web Audio → mono, 22.05 kHz → 16-bit
 * PCM WAV (src/shared/wav.ts) → POST to the laptop, which validates it and
 * stores the original + its genuine reversal. Nothing leaves the local network.
 *
 * Playback: recordings are fetched with this device's token (the server only
 * hands out what the game lets this device hear right now), decoded once and
 * played through Web Audio — one sound at a time, never while recording.
 */
import { useEffect, useRef, useState } from 'react';
import { encodeWav } from '../../../shared/wav';
import { audioContext } from '../../design/sound';
import { masterOut } from '../../audio/showAudio';
import type { ShowClient } from '../../net/client';

export type ClipKind = 'original' | 'originalRev' | 'imitation' | 'imitationRev';

/** Why this device can't record (null = it can). */
export function micProblem(): string | null {
  if (typeof window === 'undefined') return 'No browser';
  if (!window.isSecureContext) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia) return 'This browser can’t use the microphone';
  if (typeof MediaRecorder === 'undefined') return 'This browser can’t record audio';
  return null;
}

/** The secure (https) address of this same page, for phones opened over plain http. */
export function secureUrl(httpsPort: number | null | undefined): string | null {
  if (!httpsPort || location.protocol === 'https:') return null;
  return `https://${location.hostname}:${httpsPort}${location.pathname}${location.search}`;
}

const preferredType = () => {
  for (const t of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'])
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(t)) return t;
  return '';
};

/** Decodes any recording the browser made (MP4/AAC, WebM/Opus, WAV) to a mono 22.05 kHz WAV. */
export async function toWav(blob: Blob): Promise<Uint8Array> {
  const ctx = audioContext();
  if (!ctx) throw new Error('No Web Audio');
  const decoded = await new Promise<AudioBuffer>((resolve, reject) => {
    void blob.arrayBuffer().then((buf) => {
      // Safari still has the callback form; the promise form may never settle on old versions.
      const p = ctx.decodeAudioData(buf, resolve, reject);
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    }, reject);
  });
  const rate = 22050;
  const frames = Math.max(1, Math.ceil(decoded.duration * rate));
  const OAC = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const off = new OAC(1, frames, rate);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination); // mono destination: channels are mixed down
  src.start();
  const rendered = await off.startRendering();
  return encodeWav({ sampleRate: rate, samples: rendered.getChannelData(0) });
}

export type RecState = 'idle' | 'asking' | 'recording' | 'processing' | 'ready' | 'error';

/**
 * Microphone recorder for one take. `maxSeconds` stops it automatically.
 * Errors never block the show: the take can be retried and the host has recovery buttons.
 */
export function useRecorder(maxSeconds: number) {
  const [state, setState] = useState<RecState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [wav, setWav] = useState<Uint8Array | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fakeTake = useRef<Blob | null>(null);

  const release = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => () => {
    try {
      rec.current?.state === 'recording' && rec.current.stop();
    } catch {
      /* gone */
    }
    release();
  }, []);

  async function start() {
    // e2e: a real recorded file (e.g. AAC/MP4 as iPhones make) stands in for the microphone,
    // and goes through exactly the same decode → WAV → upload path. Never set in the show.
    const fake = (globalThis as { __qbTestTake?: Blob }).__qbTestTake;
    if (fake) {
      stopPlayback();
      setError(null);
      setWav(null);
      fakeTake.current = fake;
      setStartedAt(Date.now());
      setState('recording');
      return;
    }
    const problem = micProblem();
    if (problem) {
      setError(problem === 'insecure' ? 'Open the secure link to use the microphone' : problem);
      setState('error');
      return;
    }
    stopPlayback();
    setError(null);
    setWav(null);
    setState('asking');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      release();
      setError((e as Error)?.name === 'NotAllowedError' ? 'Microphone blocked — allow it in Settings › Safari › Microphone, then try again' : 'No microphone available');
      setState('error');
      return;
    }
    // Wake Web Audio inside this tap so decoding and playback work on iOS.
    void audioContext()?.resume().catch(() => undefined);
    const type = preferredType();
    const chunks: Blob[] = [];
    const r = type ? new MediaRecorder(stream.current, { mimeType: type }) : new MediaRecorder(stream.current);
    rec.current = r;
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = async () => {
      release();
      setState('processing');
      try {
        const out = await toWav(new Blob(chunks, { type: r.mimeType || type || 'audio/mp4' }));
        setWav(out);
        setState('ready');
      } catch {
        setError('That recording didn’t work — record it again');
        setState('error');
      }
    };
    r.start(250);
    setStartedAt(Date.now());
    setState('recording');
    timer.current = setTimeout(() => stop(), maxSeconds * 1000);
  }

  function stop() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (fakeTake.current) {
      const f = fakeTake.current;
      fakeTake.current = null;
      setState('processing');
      void toWav(f).then(
        (out) => {
          setWav(out);
          setState('ready');
        },
        () => {
          setError('That recording didn’t work — record it again');
          setState('error');
        },
      );
      return;
    }
    try {
      if (rec.current?.state === 'recording') rec.current.stop();
    } catch {
      release();
      setState('error');
      setError('That recording didn’t work — record it again');
    }
  }

  function reset() {
    setWav(null);
    setError(null);
    setState('idle');
  }

  return { state, error, startedAt, wav, start, stop, reset, setError };
}

/** Uploads a take for this turn. Resolves to an error message, or null when the server accepted it. */
export async function uploadTake(client: ShowClient, mode: 'live' | 'rehearsal' | undefined, kind: 'champion' | 'imitation', turn: number, wav: Uint8Array): Promise<string | null> {
  try {
    const res = await fetch(`/api/backchat/upload?kind=${kind}&turn=${turn}`, { method: 'POST', headers: { 'x-qb-token': client.tokenFor(mode) ?? '', 'content-type': 'audio/wav' }, body: new Blob([wav as BlobPart], { type: 'audio/wav' }) });
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return json.ok ? null : (json.error ?? 'Upload failed — try again');
  } catch {
    return 'Upload failed — check the Wi-Fi and try again';
  }
}

// ---------------------------------------------------------------- playback

const cache = new Map<string, Promise<AudioBuffer>>();
let current: AudioBufferSourceNode | null = null;
let currentKey: string | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

export function fetchClip(client: ShowClient, mode: 'live' | 'rehearsal' | undefined, clipId: string, kind: ClipKind): Promise<AudioBuffer> {
  const key = `${clipId}:${kind}`;
  let p = cache.get(key);
  if (!p) {
    p = (async () => {
      const ctx = audioContext();
      if (!ctx) throw new Error('No Web Audio');
      const res = await fetch(`/api/backchat/audio?clip=${encodeURIComponent(clipId)}&kind=${kind}`, { headers: { 'x-qb-token': client.tokenFor(mode) ?? '' }, cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      return await new Promise<AudioBuffer>((resolve, reject) => {
        const d = ctx.decodeAudioData(buf, resolve, reject);
        if (d && typeof d.then === 'function') d.then(resolve, reject);
      });
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

export function stopPlayback() {
  if (current) {
    try {
      current.stop();
    } catch {
      /* already stopped */
    }
    current.disconnect();
  }
  current = null;
  currentKey = null;
  notify();
}

/** Plays a recording (cutting off anything else). `offsetSec` lets a late TV catch up. */
export async function playBuffer(buf: AudioBuffer, key: string, offsetSec = 0, toMaster = false) {
  const ctx = audioContext();
  if (!ctx) return;
  stopPlayback();
  if (ctx.state !== 'running') await ctx.resume().catch(() => undefined);
  const node = ctx.createBufferSource();
  node.buffer = buf;
  node.connect(toMaster ? (masterOut() ?? ctx.destination) : ctx.destination);
  node.onended = () => {
    if (current === node) {
      current = null;
      currentKey = null;
      notify();
    }
  };
  node.start(0, Math.max(0, Math.min(offsetSec, buf.duration - 0.05)));
  current = node;
  currentKey = key;
  notify();
  const log = (globalThis as { __qbBackChat?: unknown[] }).__qbBackChat;
  if (Array.isArray(log)) log.push({ key, duration: buf.duration, offset: offsetSec, frames: buf.length, rate: buf.sampleRate, first: Array.from(buf.getChannelData(0).slice(0, 4)) });
}

/** Which clip key is playing on this device (re-renders on change). */
export function usePlaying(): string | null {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  return currentKey;
}
