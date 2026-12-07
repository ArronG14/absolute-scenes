/**
 * Reusable "pick an option, then lock it in" submission mechanic.
 * Used by Game 02. (Game 01's choice stages predate it and have the same
 * semantics; migrate them only if they need changing.)
 */
import { reject } from '../errors';

export interface SelectionSub {
  selection: string | null;
  locked: boolean;
  lockedAt: number | null;
  /** Locked automatically at timeout from an unconfirmed selection. */
  autoLocked: boolean;
  correct: boolean | null;
}

export function emptySelections(ids: string[]): Record<string, SelectionSub> {
  return Object.fromEntries(
    ids.map((id) => [id, { selection: null, locked: false, lockedAt: null, autoLocked: false, correct: null }]),
  );
}

export function selectOption(sub: SelectionSub | undefined, option: unknown, valid: readonly string[]) {
  if (!sub) reject('Not a contestant in this round');
  if (sub.locked) reject('Answer already locked in');
  if (typeof option !== 'string' || !valid.includes(option)) reject('Invalid option');
  sub.selection = option;
}

export function lockSelection(sub: SelectionSub | undefined, option: unknown, valid: readonly string[], now: number) {
  if (!sub) reject('Not a contestant in this round');
  if (sub.locked) reject('Answer already locked in');
  if (option !== undefined) selectOption(sub, option, valid);
  if (!sub.selection) reject('Choose an option first');
  sub.locked = true;
  sub.lockedAt = now;
}

export const allLocked = (subs: Record<string, { locked: boolean }>) => Object.values(subs).every((s) => s.locked);

/** Closes the window: optionally auto-locks unconfirmed selections, then grades. Unanswered = incorrect. */
export function closeSelections(subs: Record<string, SelectionSub>, correct: string, autoLock: boolean, now: number) {
  for (const sub of Object.values(subs)) {
    if (!sub.locked && sub.selection && autoLock) {
      sub.locked = true;
      sub.lockedAt = now;
      sub.autoLocked = true;
    }
    sub.correct = sub.locked && sub.selection === correct;
  }
}
