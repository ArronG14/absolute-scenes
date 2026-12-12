/**
 * Grand Finale narration clock (12 Dec). The TV is the only surface that plays
 * the announcer. Visuals read the recording's ACTUAL playback position (Web
 * Audio clock) every frame, so the decisive reveal lands on the spoken name.
 *
 *  - Plays once per step instance (keyed by the server timestamp): a refresh
 *    mid-narration joins at the right offset; a refresh after it ended never
 *    replays it (the held composition appears instead).
 *  - Missing file, locked audio or a decode failure → a short native fallback
 *    sheet on the wall clock, so the ceremony always progresses.
 *  - A small store publishes the musical stage for the audio director.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FinaleCue } from '../../../shared/finale';
import type { TvFinaleNarration } from '../../../shared/types';
import { playVoice, stopVoice, voiceClock, voiceDuration } from '../../audio/showAudio';
import { mediaUrl } from '../../media/clips';
import type { ShowClient } from '../../net/client';

export type FinaleMusicStage = 'lead' | 'build' | 'escalate' | 'hush' | 'reveal' | 'hold';

let current: { key: string; stage: FinaleMusicStage } | null = null;
const listeners = new Set<() => void>();
export function setFinaleStage(s: { key: string; stage: FinaleMusicStage } | null) {
  if (s?.key === current?.key && s?.stage === current?.stage) return;
  current = s;
  for (const l of listeners) l();
}
export const getFinaleStage = () => current;
export function subscribeFinaleStage(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Musical stage for a position on a cue sheet. */
export function musicStage(pos: number, cue: FinaleCue): FinaleMusicStage {
  if (pos < 0) return 'lead';
  if (cue.name !== undefined) {
    if (pos >= cue.name) return pos >= (cue.nameEnd ?? cue.name) + 10 ? 'hold' : 'reveal';
    if (cue.hush !== undefined && pos >= cue.hush) return 'hush';
  } else if (pos >= cue.duration) return 'hold';
  if (cue.escalate !== undefined && pos >= cue.escalate) return 'escalate';
  return 'build';
}

/** Preload every configured narration (all three of each placement, so nothing hints at anyone). */
export function preloadNarrations(srcs: string[]) {
  for (const s of srcs) void voiceDuration(mediaUrl(s));
}

/**
 * @param narr  the recording for this step (null = none configured / tie → fallback)
 * @param at    server time the step started; narration begins at at + leadMs
 */
export function useFinaleNarration(narr: TvFinaleNarration | null, fallback: FinaleCue, at: number, leadMs: number, client: ShowClient) {
  const url = narr?.exists && narr.src && narr.cue ? mediaUrl(narr.src) : null;
  const [failed, setFailed] = useState(false);
  const usingAudio = useRef(false);
  const cue = url && !failed ? narr!.cue! : fallback;
  const startAt = at + leadMs;
  useEffect(() => {
    usingAudio.current = false;
    setFailed(false);
    if (!url) return;
    let cancelled = false;
    const go = async () => {
      const late = Math.max(0, (client.now() - startAt) / 1000);
      if (late >= narr!.cue!.duration - 0.25) return; // joined after it ended: never replay, the held scene shows
      const ok = await playVoice(url, late, { duckTo: 0.45 });
      if (cancelled) return;
      usingAudio.current = ok;
      if (!ok) setFailed(true);
    };
    const t = setTimeout(() => void go(), Math.max(0, startAt - client.now()));
    return () => {
      cancelled = true;
      clearTimeout(t);
      stopVoice();
      usingAudio.current = false;
    };
  }, [url, at]); // eslint-disable-line react-hooks/exhaustive-deps
  // Re-render ~20 fps for the choreography.
  const [, setFrame] = useState(0);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      if (ts - last > 48) {
        last = ts;
        setFrame((n) => n + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [at]);
  const read = useRef<() => number>(() => 0);
  read.current = () => {
    const audio = usingAudio.current && url ? voiceClock(url) : null;
    return audio ? audio.position : (client.now() - startAt) / 1000;
  };
  const getPos = useCallback(() => read.current(), []);
  return { pos: read.current(), getPos, cue, audio: usingAudio.current };
}

/** Fires `fn` once when `pos` crosses `t` while this TV is watching (never on a late join or a reconnect). */
export function useCrossing(pos: number, marks: Record<string, number | undefined>, fn: (name: string) => void) {
  const prev = useRef<number | null>(null);
  useEffect(() => {
    const p = prev.current;
    prev.current = pos;
    if (p === null) return;
    for (const [name, t] of Object.entries(marks)) if (t !== undefined && p < t && pos >= t && pos - t < 1.5) fn(name);
  });
}
