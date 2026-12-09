/** Content schema for Game 06A. Bank lives in content/games/06a-name-that-tune.json. */
export interface MusicMedia {
  /** Path under /media (e.g. "placeholder/ntt-01.wav" or "ntt-01.m4a"). Name files by stable id, never by title. */
  src: string;
  /** True for the generated test-tone placeholders. */
  placeholder: boolean;
}

export interface NttTrack {
  /** Stable id (ntt-01 … ntt-23) = the owner's file 06a_NN. The playing order is settings.order, never the id. */
  id: string;
  title: string;
  mainArtist: string;
  /** Credited featured/second artists, each worth the feature bonus. */
  features: string[];
  /** Clue 1: factual 2026 music/culture fact (never a title riddle). */
  clue1: string;
  clue1Source: string;
  /** Clue 2: the artist reveal text shown on TV (never contains the title). */
  clue2: string;
  /**
   * startSeconds: where every tier starts. durationSeconds (Phase 3.1): the real file's length — a track
   * longer than the longest tier gets an optional full-clip button (capped at FULL_CLIP_MAX_SECONDS).
   */
  media: MusicMedia & { startSeconds: number; durationSeconds?: number };
}

/** Phase 3.1: the optional full-clip playback never runs longer than this. */
export const FULL_CLIP_MAX_SECONDS = 20;

/** Seconds the optional full clip plays (null when the recording isn't longer than the longest tier). */
export function fullClipSeconds(t: NttTrack, durations: number[]): number | null {
  const d = t.media.durationSeconds;
  if (typeof d !== 'number' || t.media.placeholder) return null;
  const available = d - t.media.startSeconds;
  return available > Math.max(...durations) + 0.05 ? Math.min(available, FULL_CLIP_MAX_SECONDS) : null;
}

export interface NttContent {
  gameTitle: string;
  settings: {
    /** Locked clip lengths in seconds. */
    durations: number[];
    /** Locked: longest clip revealed → title points (0.5:15, 1:10, 2:7, 3:5, 5:2 — final pass, 9 Dec). */
    tierPoints: Record<string, number>;
    /** Final pass: the curated playing order (stable ids); defaults to the bank order. */
    order?: string[];
    /** Locked: any clue → 1 point for the title. */
    cluePoints: number;
    artistBonus: number;
    featureBonus: number;
  };
  creditsStatus: string;
  tracks: NttTrack[];
}

export const NTT_TRACK_COUNT = 23;

/** The tracks in playing order (settings.order), so reordering never touches audio, metadata or scoring. */
export function orderedTracks(c: NttContent): NttTrack[] {
  const order = c.settings.order;
  if (!order?.length) return c.tracks;
  return order.map((id) => c.tracks.find((t) => t.id === id)!);
}

/** Seconds of audio actually available from startSeconds (Infinity when unknown, e.g. placeholders). */
export function availableSeconds(t: NttTrack): number {
  const d = t.media.durationSeconds;
  return typeof d === 'number' && !t.media.placeholder ? Math.max(0, d - t.media.startSeconds) : Infinity;
}

export function validateMedia(m: unknown, label: string, needStart = false): string[] {
  const errors: string[] = [];
  const x = m as Record<string, unknown> | null;
  if (!x || typeof x !== 'object') return [`${label}: missing "media"`];
  if (typeof x.src !== 'string' || !x.src.trim() || x.src.includes('..') || x.src.startsWith('/')) errors.push(`${label}: media.src must be a relative path under /media`);
  if (typeof x.placeholder !== 'boolean') errors.push(`${label}: media.placeholder must be true or false`);
  if (needStart && !(typeof x.startSeconds === 'number' && x.startSeconds >= 0)) errors.push(`${label}: media.startSeconds must be ≥ 0`);
  if (x.durationSeconds !== undefined && !(typeof x.durationSeconds === 'number' && x.durationSeconds > 0)) errors.push(`${label}: media.durationSeconds must be a positive number`);
  return errors;
}

export function validateNttContent(c: NttContent): string[] {
  const errors: string[] = [];
  const s = c.settings;
  if (!s) return ['settings missing'];
  if (!Array.isArray(s.durations) || !s.durations.length) errors.push('settings.durations missing');
  for (const d of s.durations ?? []) if (!(s.tierPoints?.[String(d)] > 0)) errors.push(`settings.tierPoints missing for ${d}s`);
  if (!(s.cluePoints > 0)) errors.push('settings.cluePoints missing');
  if (!Array.isArray(c.tracks)) return [...errors, '"tracks" must be a list'];
  if (c.tracks.length !== NTT_TRACK_COUNT) errors.push(`Need exactly ${NTT_TRACK_COUNT} tracks (found ${c.tracks.length})`);
  if (s.order !== undefined) {
    const ids = c.tracks.map((t) => t.id);
    if (!Array.isArray(s.order) || s.order.length !== ids.length || new Set(s.order).size !== ids.length || s.order.some((id) => !ids.includes(id))) errors.push('settings.order must list every track id exactly once');
  }
  const ids = new Set<string>();
  c.tracks.forEach((t, i) => {
    const n = `Track ${i + 1}`;
    if (typeof t.id !== 'string' || !t.id) errors.push(`${n}: missing id`);
    else if (ids.has(t.id)) errors.push(`${n}: duplicate id ${t.id}`);
    else ids.add(t.id);
    for (const k of ['title', 'mainArtist', 'clue1', 'clue2'] as const) if (typeof t[k] !== 'string' || !t[k].trim()) errors.push(`${n}: missing "${k}"`);
    if (!Array.isArray(t.features) || t.features.some((f) => typeof f !== 'string' || !f.trim())) errors.push(`${n}: "features" must be a list of names`);
    if (typeof t.clue2 === 'string' && typeof t.title === 'string' && t.clue2.toLowerCase().includes(t.title.toLowerCase())) errors.push(`${n}: clue 2 must not contain the title`);
    errors.push(...validateMedia(t.media, n, true));
  });
  return errors;
}
