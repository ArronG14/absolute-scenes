/** Content schema for Game 08. Categories live in content/games/08-the-blind-bet.json. */
export interface BbCategory {
  id: string;
  /** Short label (TV category card, host lists). */
  title: string;
  /** Category as read out, e.g. "Name countries beginning with S". */
  prompt: string;
  /** Challenge phrasing with the target: "{n}" is replaced by the bid. */
  challenge: string;
  /** Singular phrasing for a bid of 1. */
  challengeOne: string;
  /** Eligibility boundary (implementation default wording; host has discretion). */
  eligibility: string;
  /** Optional host reference answers. Never required for judging; not verified. */
  reference: string[];
}

export interface BbContent {
  gameTitle: string;
  settings: {
    /** Locked: bidding starts at 1. */
    startingBid: number;
    /** Locked: challenge time = bid × 3 seconds. */
    secondsPerBid: number;
    /** Agreed: five seconds per sudden-death answer. */
    suddenDeathSeconds: number;
    /**
     * Delegated default: a lock for the bid one step below the current bid is
     * honoured if the +1 happened less than this long ago (the phone was still
     * showing the old number). Anything older is rejected as stale.
     */
    lockGraceMs: number;
    /** Sanity cap on the +1 control (display limit). */
    maxBid: number;
    /** Final amendment §6.1: the winning bidder wins or loses bid × this (2). The bid is still the target. */
    stakeMultiplier: number;
    /**
     * Final amendment §6.2–6.3: the other two predict the winning bidder's challenge. Fixed points, independent of
     * the bid: Back Your Boy and Calling Bullshit, symmetrical ±5 (12 Dec). `revealMs` = the TV reveal played after Start and
     * BEFORE the challenge clock begins (none of the bidder's time is used).
     */
    prediction: { backPass: number; backFail: number; bsPass: number; bsFail: number; revealMs: number };
  };
  hostReminder: string;
  /** Status label for the reference banks (shown to the host). */
  referenceStatus: string;
  categories: BbCategory[];
}

/** Final amendment (11 Dec): thirteen categories — Female singers is the last competitive category of the show. */
export const BB_CATEGORY_COUNT = 13;

export function challengeText(c: BbCategory, n: number): string {
  return n === 1 ? c.challengeOne : c.challenge.replace('{n}', String(n));
}

export function validateBbContent(c: BbContent): string[] {
  const errors: string[] = [];
  const s = c.settings;
  if (!s) return ['settings missing'];
  if (!(Number.isInteger(s.startingBid) && s.startingBid >= 1)) errors.push('settings.startingBid must be a whole number ≥ 1');
  if (!(s.secondsPerBid > 0)) errors.push('settings.secondsPerBid missing');
  if (!(s.suddenDeathSeconds > 0)) errors.push('settings.suddenDeathSeconds missing');
  if (!(s.lockGraceMs >= 0)) errors.push('settings.lockGraceMs missing');
  if (!(Number.isInteger(s.maxBid) && s.maxBid > s.startingBid)) errors.push('settings.maxBid must be above the starting bid');
  if (!(Number.isInteger(s.stakeMultiplier) && s.stakeMultiplier >= 1)) errors.push('settings.stakeMultiplier must be a whole number ≥ 1');
  const p = s.prediction;
  if (!p || ![p.backPass, p.backFail, p.bsPass, p.bsFail].every(Number.isInteger) || !(p.revealMs >= 0)) errors.push('settings.prediction missing');
  if (!Array.isArray(c.categories)) return [...errors, '"categories" must be a list'];
  if (c.categories.length !== BB_CATEGORY_COUNT) errors.push(`Need exactly ${BB_CATEGORY_COUNT} categories (found ${c.categories.length})`);
  const ids = new Set<string>();
  c.categories.forEach((cat, i) => {
    const n = `Category ${i + 1}`;
    if (!cat || typeof cat !== 'object') return void errors.push(`${n}: must be an object`);
    if (typeof cat.id !== 'string' || !cat.id.trim()) errors.push(`${n}: missing "id"`);
    else if (ids.has(cat.id)) errors.push(`${n}: duplicate id "${cat.id}"`);
    else ids.add(cat.id);
    for (const k of ['title', 'prompt', 'challengeOne', 'eligibility'] as const)
      if (typeof cat[k] !== 'string' || !cat[k].trim()) errors.push(`${n}: missing "${k}"`);
    if (typeof cat.challenge !== 'string' || !cat.challenge.includes('{n}')) errors.push(`${n}: "challenge" must contain {n}`);
    if (!Array.isArray(cat.reference) || cat.reference.some((r) => typeof r !== 'string')) errors.push(`${n}: "reference" must be a list of strings`);
  });
  return errors;
}
