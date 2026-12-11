/** Content schema for Game 04. Questions live in content/games/04-a-shot-in-the-dark.json. */
export interface SitdQuestion {
  id: string;
  text: string;
  /** Positive integer. */
  answer: number;
  unit: string;
  /**
   * confirmed = canonical answer approved by the producer (may still need independent
   * source verification — see the spec); verified = independently checked against the source.
   */
  answerStatus: 'confirmed' | 'working' | 'calculated' | 'verified' | 'placeholder';
  notes: string;
  sources: string[];
}

export interface SitdSettings {
  /** Agreed: 45 seconds. */
  guessSeconds: number;
  /** Final amendment (11 Dec): closest +10, second +5, furthest 0. */
  placementPoints: number[];
  /** Locked: absolute error ≤ 1 earns exactPoints (+30). */
  exactWindow: number;
  exactPoints: number;
  /** Locked: inclusive percentage tiers, best first (1% → +15, 3% → +10, 5% → +5). */
  precisionTiers: { maxPercent: number; points: number }[];
}

export interface SitdContent {
  gameTitle: string;
  contentVersion?: string;
  settings: SitdSettings;
  questions: SitdQuestion[];
}

export function validateSitdContent(c: SitdContent): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const q of c.questions ?? []) {
    if (!q.id || ids.has(q.id)) errors.push(`Missing or duplicate id ${q.id}`);
    ids.add(q.id);
    if (!q.text?.trim()) errors.push(`${q.id}: empty text`);
    if (!Number.isSafeInteger(q.answer) || q.answer <= 0) errors.push(`${q.id}: answer must be a positive integer`);
  }
  if (!c.questions?.length) errors.push('No questions');
  if (!(c.settings?.guessSeconds > 0)) errors.push('settings.guessSeconds missing');
  return errors;
}

/**
 * Parses a contestant guess. Accepts a non-negative whole number (number or
 * digit string; separators stripped). Rejects negatives, decimals, empty,
 * non-finite and unsafe integers. Zero is allowed.
 */
export function parseGuess(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isSafeInteger(raw) && raw >= 0 ? raw : null;
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/[,\s_]/g, '');
  if (!/^\d{1,16}$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
}
