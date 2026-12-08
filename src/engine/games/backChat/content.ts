/** Game 09 — Back Chat content (content/games/09-back-chat.json + the private family file). */

export type BcTier = 'easy' | 'medium' | 'hard' | 'family';

export interface BcContent {
  gameTitle: string;
  tagline: string;
  settings: {
    turnsPerContestant: number;
    ordinaryPoints: number;
    familyPoints: number;
    betSeconds: number;
    maxStake: number;
    stakePresets: number[];
    maxRecordSeconds: number;
  };
  names: { easy: string[]; medium: string[]; hard: string[] };
  pronunciations: Record<string, string>;
  family: { count: number; rehearsalStandIns: string[] };
  demoExample: { name: string; reversed: string };
}

export function validateBcContent(c: BcContent): string[] {
  const e: string[] = [];
  const s = c?.settings;
  if (!s) return ['settings missing'];
  if (s.turnsPerContestant !== 4) e.push('turnsPerContestant must be 4 (one easy, medium, hard and family name each)');
  if (s.ordinaryPoints !== 10 || s.familyPoints !== 20) e.push('points are locked: 10 ordinary, 20 family');
  if (!(s.betSeconds > 0)) e.push('betSeconds must be positive');
  if (s.maxStake !== 20) e.push('maxStake is locked at 20');
  if (!s.stakePresets?.length || s.stakePresets.some((p) => !Number.isInteger(p) || p < 1 || p > s.maxStake)) e.push('stakePresets must be whole numbers within the cap');
  for (const g of ['easy', 'medium', 'hard'] as const) if (c.names?.[g]?.length !== 3) e.push(`names.${g} needs exactly 3 names`);
  const all = [...(c.names?.easy ?? []), ...(c.names?.medium ?? []), ...(c.names?.hard ?? [])];
  if (new Set(all.map((n) => n.toLowerCase())).size !== all.length) e.push('duplicate names');
  if (c.family?.count !== 3 || c.family.rehearsalStandIns?.length !== 3) e.push('family: count 3 with 3 rehearsal stand-ins');
  return e;
}

/** The private family file: exactly three names, none clashing with the celebrities. */
export function validateFamily(names: unknown, c: BcContent): string[] {
  if (!Array.isArray(names) || names.length !== c.family.count || names.some((n) => typeof n !== 'string' || !n.trim())) return [`expected ${c.family.count} names`];
  const celebs = new Set([...c.names.easy, ...c.names.medium, ...c.names.hard].map((n) => n.toLowerCase()));
  if (names.some((n) => celebs.has(n.toLowerCase()))) return ['a family name duplicates a celebrity'];
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return ['duplicate family names'];
  return [];
}
