/** Content schema for Outlasted (content/games/11-outlasted.json). */
export type OlTier = 'easy' | 'medium' | 'hard' | 'brutal';
export const OL_TIERS: OlTier[] = ['easy', 'medium', 'hard', 'brutal'];

export interface OlAnswer {
  answer: string;
  aliases: string[];
}

export interface OlCategory {
  id: string;
  text: string;
  /** A finite category: an answer not on the list is flagged to the Host (never auto-eliminated for it). */
  closed: boolean;
  /** Words ignored when comparing ("Chris", "line", "ocean"). */
  strip: string[];
  /** Known answers + aliases: matching aid and simulated contestants' answers. */
  answers: OlAnswer[];
}

export interface OlPair {
  id: string;
  options: [string, string];
}

export interface OlContent {
  gameTitle: string;
  settings: {
    heats: number;
    /** Regular categories per difficulty per heat (8 regular categories, then Sudden Death). */
    perTier: number;
    survivePoints: number;
    winBonus: number;
    /** Victory bonus once a heat has had a total wipeout. */
    reducedBonus: number;
  };
  tiers: Record<OlTier, OlCategory[]>;
  suddenDeath: OlPair[];
}

export function validateOlContent(c: OlContent): string[] {
  const e: string[] = [];
  const s = c?.settings;
  if (!s) return ['settings missing'];
  for (const k of ['heats', 'perTier', 'survivePoints', 'winBonus', 'reducedBonus'] as const) if (!(Number.isInteger(s[k]) && s[k] > 0)) e.push(`settings.${k} must be a positive whole number`);
  const ids = new Set<string>();
  for (const t of OL_TIERS) {
    const list = c.tiers?.[t];
    if (!Array.isArray(list)) {
      e.push(`tiers.${t} missing`);
      continue;
    }
    // Every heat may use perTier categories of each tier, and a category is never reused in the round.
    if (list.length < s.heats * s.perTier) e.push(`tiers.${t} needs at least ${s.heats * s.perTier} categories (found ${list.length})`);
    for (const cat of list) {
      if (!cat.id || ids.has(cat.id)) e.push(`duplicate or missing category id ${cat.id}`);
      ids.add(cat.id);
      if (!cat.text?.trim()) e.push(`${cat.id}: text missing`);
      if (!Array.isArray(cat.answers) || !cat.answers.length) e.push(`${cat.id}: answers missing`);
    }
  }
  if (!Array.isArray(c.suddenDeath) || c.suddenDeath.length < 2) e.push('suddenDeath needs at least two pairs');
  for (const p of c.suddenDeath ?? []) if (!Array.isArray(p.options) || p.options.length !== 2 || !p.options.every((o) => o?.trim())) e.push(`${p.id}: needs exactly two options`);
  return e;
}
