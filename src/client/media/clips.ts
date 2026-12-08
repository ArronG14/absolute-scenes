import { useEffect, useRef } from 'react';
import { audioContext } from '../design/sound';
import { masterOut } from '../audio/showAudio';
import type { ShowClient } from '../net/client';

/**
 * Music clip player for Games 06A/06B (runs on the TV, which drives the venue
 * speakers). Each file is fetched once and decoded into an AudioBuffer, so a
 * clip starts instantly at its offset and stops on the exact sample — no
 * hand-trimmed clips needed. Only one clip ever plays: starting a new one or
 * stopping cuts the previous one off. Placeholder and real files use the same
 * path: content JSON → /media/<src>.
 */
export interface Playback {
  seq: number;
  kind: 'play' | 'stop';
  src: string | null;
  /** Seconds into the source file. */
  from: number;
  to: number;
  /** Server time the clip started. */
  at: number;
}

const buffers = new Map<string, Promise<AudioBuffer>>();
let current: AudioBufferSourceNode | null = null;
let musicGain: GainNode | null = null;
let musicVolume = 1;

/** Music has its own volume (separate from sound effects). */
function musicOut(ctx: AudioContext): AudioNode {
  if (!musicGain) {
    musicGain = ctx.createGain();
    musicGain.gain.value = musicVolume;
    musicGain.connect(masterOut() ?? ctx.destination);
  }
  return musicGain;
}

export function setMusicVolume(v: number) {
  musicVolume = Math.max(0, Math.min(1, v));
  if (musicGain) musicGain.gain.value = musicVolume;
}
/** Which hook instance started the current clip (so a scene fading out can't stop its successor's clip). */
let owner: object | null = null;
let token = 0;

export const mediaUrl = (src: string) => `/media/${src.split('/').map(encodeURIComponent).join('/')}`;

export function loadClip(src: string): Promise<AudioBuffer> {
  let p = buffers.get(src);
  if (!p) {
    p = (async () => {
      const ctx = audioContext();
      if (!ctx) throw new Error('No Web Audio');
      const res = await fetch(mediaUrl(src));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await ctx.decodeAudioData(await res.arrayBuffer());
    })();
    p.catch(() => buffers.delete(src)); // allow a retry after a failure
    buffers.set(src, p);
  }
  return p;
}

export function stopClip(by?: object) {
  if (by && owner && by !== owner) return;
  token++;
  if (current) {
    try {
      current.stop();
    } catch {
      /* already stopped */
    }
    current.disconnect();
    current = null;
  }
}

/** Plays src from `from` to `to` seconds (sample-accurate), cutting off anything already playing. */
export async function playClip(src: string, from: number, to: number, by: object | null = null) {
  stopClip();
  owner = by;
  const mine = token;
  const ctx = audioContext();
  if (!ctx) return;
  const buf = await loadClip(src).catch(() => null);
  if (!buf || mine !== token) return; // a newer play/stop won
  if (ctx.state !== 'running') await ctx.resume().catch(() => undefined);
  const start = Math.max(0, Math.min(from, buf.duration));
  const dur = Math.max(0, Math.min(to, buf.duration) - start);
  if (dur <= 0) return;
  const node = ctx.createBufferSource();
  node.buffer = buf;
  node.connect(musicOut(ctx));
  node.onended = () => {
    if (current === node) current = null;
  };
  node.start(0, start, dur);
  current = node;
  // Test hook: e2e tests create window.__qbClips to check what the TV actually scheduled.
  const log = (globalThis as { __qbClips?: unknown[] }).__qbClips;
  if (Array.isArray(log)) log.push({ src, from: start, to: start + dur, ctx: ctx.state });
}

/**
 * Follows the server's playback command: plays each new clip once (catching up
 * if the TV received it slightly late), never replays old clips after a
 * reconnect, and stops on unmount (next track, game exit).
 */
export function useClipPlayback(playback: Playback | null | undefined, serverNow: number, clientNow: () => number) {
  const last = useRef<number | null>(playback?.seq ?? null);
  const me = useRef({});
  useEffect(() => {
    if (!playback || playback.seq === last.current) return;
    last.current = playback.seq;
    if (playback.kind === 'stop' || !playback.src) return stopClip(me.current);
    const late = Math.max(0, (clientNow() - playback.at) / 1000);
    // Only clips that are still running; a TV that reconnects long after stays silent.
    if (late < playback.to - playback.from - 0.05 && serverNow - playback.at < 15_000) void playClip(playback.src, playback.from + late, playback.to, me.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback?.seq]);
  useEffect(() => {
    const mine = me.current;
    return () => stopClip(mine);
  }, []);
}

/** TV: preload (decode) the current game's media and report readiness to the host. */
export function useMediaPreload(client: ShowClient, srcs: string[]) {
  const key = srcs.join('|');
  useEffect(() => {
    if (!srcs.length) return;
    let cancelled = false;
    void Promise.all(
      srcs.map(async (src) => {
        try {
          const b = await loadClip(src);
          return { src, ok: true, durationSec: b.duration, error: null };
        } catch (e) {
          return { src, ok: false, durationSec: null, error: (e as Error).message || 'Could not decode' };
        }
      }),
    ).then((reports) => {
      if (!cancelled) client.reportMedia(reports);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** True while a play command is still sounding (derived from server time). */
export const isPlaying = (p: Playback | null | undefined, now: number) => !!p && p.kind === 'play' && now < p.at + (p.to - p.from) * 1000;
