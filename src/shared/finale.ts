/**
 * The Grand Finale (12 Dec, docs/30-grand-finale.md): narration-driven closing
 * ceremony. Shared by the engine (how long the host's controls hold while a
 * narration plays, which personalised recording applies) and the TV (the
 * choreography). Every time here is SECONDS FROM THE START OF THAT RECORDING,
 * measured from the actual files (energy analysis, 10 ms resolution) — each
 * recording has its own sheet; nothing assumes the three are alike.
 */
import type { PodiumEntry } from './production';

/** One recording's cue sheet. */
export interface FinaleCue {
  /** File length (s). */
  duration: number;
  /** Phrase onsets (s) — the visual "hits" (lights, cuts) follow the actual delivery. */
  beats: number[];
  /** Placement files: the short word before the pause (s) — music drops out from here (the uncomfortable silence). */
  hush?: number;
  /** Placement files: the ONSET of the spoken name (s). The decisive visual reveal fires here. */
  name?: number;
  /** Placement files: the end of the spoken name (s). */
  nameEnd?: number;
  /** Where the delivery steps up (louder, faster) — the build-up escalates visually and musically. */
  escalate?: number;
  /** Finale intro: where the three portraits rise (s). */
  triptych?: number;
}

export interface FinaleNarrationConfig {
  intro: string | null;
  third: Record<string, string>;
  winner: Record<string, string>;
  cues: { intro: FinaleCue; third: Record<string, FinaleCue>; winner: Record<string, FinaleCue> };
}

/** Black before each narration starts (ms after the host's tap) — the TV and the desk use the same number. */
export const FINALE_LEAD_MS = 1600;

/** Native fallbacks when a recording is missing or can't play: short, so the ceremony always progresses. */
export const FALLBACK_CUES: { intro: FinaleCue; third: FinaleCue; winner: FinaleCue } = {
  intro: { duration: 9, beats: [0, 2, 4, 6], triptych: 3 },
  third: { duration: 10, beats: [0, 2, 4, 6], hush: 6, name: 8.4, nameEnd: 9.4, escalate: 4 },
  winner: { duration: 13, beats: [0, 2, 3.5, 5, 6.5], hush: 8.6, name: 11.6, nameEnd: 12.8, escalate: 5 },
};

/** After the name: how long the celebration runs before the TV settles into its held composition (s). */
export const AFTER_NAME = { third: 8, winner: 14 };

/**
 * Night in Numbers: an opener, one scene per statistic, then a held "that was the night" summary.
 * The TV runs it from the server's startedAt, so a reconnecting TV lands in the right place.
 */
export const NIN = {
  opener: 5200,
  perStat: 6200,
  closing: 4200,
  total(n: number) {
    return this.opener + n * this.perStat;
  },
};

/**
 * Which personalised recording applies: the contestant in that place, ONLY when the place is unambiguous
 * (no unresolved tie). Otherwise null → the native reveal without narration. Never re-ranks anybody.
 */
export function narrationTarget(podium: (PodiumEntry | null)[], which: 'third' | 'winner'): string | null {
  const all = podium.filter((e): e is PodiumEntry => !!e);
  if (all.length < 3) return null;
  const e = which === 'third' ? all[all.length - 1] : all[0];
  const rank = which === 'third' ? all.length : 1;
  if (!e || e.rank !== rank) return null;
  return all.filter((x) => x.rank === e.rank).length === 1 ? e.id : null;
}

/** Seconds of the recording (or fallback) for a step, plus the settle time after the name. */
export function stepSeconds(cue: FinaleCue, which: 'intro' | 'third' | 'winner') {
  if (which === 'intro') return cue.duration + 1.5;
  return Math.max(cue.duration, (cue.nameEnd ?? cue.duration) + AFTER_NAME[which]);
}
