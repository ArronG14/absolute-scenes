/**
 * Reusable buzzer lock. Atomicity comes from the server processing one
 * message at a time: the first valid press flips `winner` and every later
 * press (including near-simultaneous or repeated ones) sees it already taken.
 */
export interface BuzzerLock {
  open: boolean;
  /** Contestants allowed to buzz for the current question. */
  eligible: string[];
  winner: string | null;
}

export type BuzzResult = 'won' | 'closed' | 'ineligible' | 'taken';

export function createBuzzer(eligible: string[]): BuzzerLock {
  return { open: false, eligible: [...eligible], winner: null };
}

export function tryBuzz(b: BuzzerLock, contestantId: string): BuzzResult {
  if (b.winner) return 'taken';
  if (!b.open) return 'closed';
  if (!b.eligible.includes(contestantId)) return 'ineligible';
  b.winner = contestantId;
  b.open = false;
  return 'won';
}

/** Removes the current winner from eligibility for this question. Buzzers stay locked. */
export function excludeWinner(b: BuzzerLock): void {
  if (b.winner) b.eligible = b.eligible.filter((id) => id !== b.winner);
  b.winner = null;
  b.open = false;
}

export function openBuzzers(b: BuzzerLock): void {
  b.winner = null;
  b.open = b.eligible.length > 0;
}
