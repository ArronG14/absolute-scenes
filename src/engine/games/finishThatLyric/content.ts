import { validateMedia, type MusicMedia } from '../nameThatTune/content';

/** Content schema for Game 06B. Challenges live in content/games/06b-finish-that-lyric.json. */
export interface FtlChallenge {
  /** Stable id (ftl-01 … ftl-09) — real recordings and lyrics are mapped onto these. */
  id: string;
  /** Contestant this song belongs to (matched by name, case-insensitive). */
  contestantName: string;
  /** Fallback seat (0–2, join order) if no contestant has that name, e.g. in tests/rehearsal. */
  slot: number;
  title: string;
  artist: string;
  /** One continuous recording: the cue plays cueStart→cuePause, the reveal continues cuePause→revealEnd. */
  media: MusicMedia;
  cueStartSeconds: number;
  cuePauseSeconds: number;
  revealEndSeconds: number;
  /** Last line actually heard before the cut (shown on TV at the cut). */
  precedingLineReminder: string;
  /** The answer: host-only until the host reveals it. */
  expectedNextLine: string;
}

export interface FtlContent {
  gameTitle: string;
  settings: { points: number };
  contentStatus: string;
  contestants: string[];
  challenges: FtlChallenge[];
}

export const FTL_PER_CONTESTANT = 3;

export function validateFtlContent(c: FtlContent): string[] {
  const errors: string[] = [];
  if (!(c.settings?.points > 0)) errors.push('settings.points missing');
  if (!Array.isArray(c.contestants) || c.contestants.length !== 3) errors.push('Need exactly three contestant names');
  if (!Array.isArray(c.challenges)) return [...errors, '"challenges" must be a list'];
  if (c.challenges.length !== 9) errors.push(`Need exactly 9 challenges (found ${c.challenges.length})`);
  const ids = new Set<string>();
  c.challenges.forEach((x, i) => {
    const n = `Challenge ${i + 1}`;
    if (typeof x.id !== 'string' || !x.id) errors.push(`${n}: missing id`);
    else if (ids.has(x.id)) errors.push(`${n}: duplicate id ${x.id}`);
    else ids.add(x.id);
    if (!c.contestants?.includes(x.contestantName)) errors.push(`${n}: contestantName must be one of ${c.contestants?.join(', ')}`);
    if (![0, 1, 2].includes(x.slot) || c.contestants?.[x.slot] !== x.contestantName) errors.push(`${n}: slot must match the contestant's position in "contestants"`);
    for (const k of ['title', 'artist', 'precedingLineReminder', 'expectedNextLine'] as const) if (typeof x[k] !== 'string' || !x[k].trim()) errors.push(`${n}: missing "${k}"`);
    if (!(x.cueStartSeconds >= 0 && x.cuePauseSeconds > x.cueStartSeconds && x.revealEndSeconds > x.cuePauseSeconds))
      errors.push(`${n}: needs cueStartSeconds < cuePauseSeconds < revealEndSeconds`);
    errors.push(...validateMedia(x.media, n));
  });
  for (const name of c.contestants ?? []) {
    const n = c.challenges.filter((x) => x.contestantName === name).length;
    if (n !== FTL_PER_CONTESTANT) errors.push(`${name} needs exactly ${FTL_PER_CONTESTANT} challenges (found ${n})`);
  }
  return errors;
}
