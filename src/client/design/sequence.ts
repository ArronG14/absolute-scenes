import { useEffect, useRef } from 'react';
import { isRecent } from './motion';
import { play, type Cue } from './sound';

/**
 * Reveal choreography that survives reconnects: given when an event happened
 * (server time), returns how far into the sequence we already are. A TV that
 * reconnects mid-reveal skips ahead instead of replaying from the start; one
 * that reconnects long after shows the final state immediately.
 */
export function sequenceElapsed(eventAt: number | null | undefined, serverNow: number, windowMs = 12_000): number {
  if (!eventAt) return 0;
  return isRecent(eventAt, serverNow, windowMs) ? Math.max(0, (serverNow - eventAt) / 1000) : Infinity;
}

/** Delay (seconds) for a step planned at `at` seconds into a sequence, given elapsed seconds. */
export const stepDelay = (at: number, elapsed: number) => (elapsed === Infinity ? 0 : Math.max(0, at - elapsed));

/** Plays a cue when `key` changes, but only for recent events (never on reconnect/replay). */
export function useCue(cue: Cue, key: string | number | null | undefined, when: boolean, serverNow: number, at: number | null | undefined, delayMs = 0) {
  const last = useRef(key);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    if (key != null && key !== last.current && when && isRecent(at, serverNow)) {
      t = setTimeout(() => play(cue), delayMs);
    }
    last.current = key;
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/**
 * Plays a cue once for a timestamped event — including when the component
 * mounts for that event (useCue only fires on changes after mount) — but only
 * if the event is recent, so reconnects never replay it.
 */
export function useEventCue(cue: Cue, at: number | null | undefined, serverNow: number, delayMs = 0) {
  const played = useRef<number | null>(null);
  useEffect(() => {
    if (!at || played.current === at || !isRecent(at, serverNow)) return;
    const t = setTimeout(() => {
      played.current = at;
      play(cue);
    }, delayMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
}
