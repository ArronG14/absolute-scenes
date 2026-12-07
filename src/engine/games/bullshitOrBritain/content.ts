/** Content schema for Game 02. Headlines live in content/games/02-bullshit-or-britain.json. */
export type Verdict = 'bullshit' | 'britain';
export const VERDICTS: readonly Verdict[] = ['bullshit', 'britain'];

export interface BobHeadline {
  id: string;
  headline: string;
  answer: Verdict;
  /** Points for this headline; null = use settings.defaultPoints (values not yet agreed). */
  points: number | null;
  explanation: string;
  /** Genuine stories only: shown on the TV after the reveal. */
  attribution: { month: string; publication: string; via?: string } | null;
  /** Host-only. */
  sourceUrl: string | null;
  verification: 'pending' | 'verified' | 'fabricated';
  verificationNote?: string;
}

export interface BobContent {
  gameTitle: string;
  introPlaceholder: string;
  settings: {
    revealMsPerWord: number;
    /** Agreed: 30 seconds. */
    votingSeconds: number;
    /** Proposed default: unconfirmed selection submitted at timeout. */
    autoLockSelectionOnTimeout: boolean;
    /** PLACEHOLDER points per headline until global scoring is agreed. */
    defaultPoints: number;
  };
  headlines: BobHeadline[];
}

export function validateBobContent(c: BobContent): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  if (!c.headlines?.length) errors.push('No headlines');
  for (const h of c.headlines ?? []) {
    if (!h.id || ids.has(h.id)) errors.push(`Missing or duplicate id ${h.id}`);
    ids.add(h.id);
    if (!h.headline?.trim()) errors.push(`${h.id}: empty headline`);
    if (!VERDICTS.includes(h.answer)) errors.push(`${h.id}: answer must be bullshit or britain`);
    if (h.answer === 'bullshit' && h.attribution) errors.push(`${h.id}: fabricated stories must not carry a publication`);
    if (h.points !== null && !(typeof h.points === 'number' && h.points >= 0)) errors.push(`${h.id}: bad points`);
    if (!h.explanation?.trim()) errors.push(`${h.id}: missing explanation`);
  }
  if (!(c.settings?.votingSeconds > 0)) errors.push('settings.votingSeconds missing');
  if (typeof c.settings?.defaultPoints !== 'number') errors.push('settings.defaultPoints missing');
  return errors;
}
