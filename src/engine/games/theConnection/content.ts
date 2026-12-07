/** Content schema for Game 05. Questions live in content/games/05-the-connection.json. */
export interface ConnQuestion {
  id: string;
  answer: string;
  /** Exactly three main clues, in the approved reveal order. */
  clues: string[];
  /** Exactly two optional hints, available only after all three clues. */
  hints: string[];
  explanation: string;
  verification: 'unverified' | 'verified';
  notes?: string;
}

export interface ConnContent {
  gameTitle: string;
  settings: {
    /** Locked: clue 1 +10, clue 2 +5, clue 3 +3, hint 1 +2, hint 2 +1. */
    pointsByStage: number[];
    /** Locked: 10 seconds after a wrong answer at clue 3 or a hint. */
    timedFreezeSeconds: number;
  };
  questions: ConnQuestion[];
}

export function validateConnContent(c: ConnContent): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const q of c.questions ?? []) {
    if (!q.id || ids.has(q.id)) errors.push(`Missing or duplicate id ${q.id}`);
    ids.add(q.id);
    if (q.clues?.length !== 3 || q.clues.some((x) => !x?.trim())) errors.push(`${q.id}: needs exactly 3 clues`);
    if (q.hints?.length !== 2 || q.hints.some((x) => !x?.trim())) errors.push(`${q.id}: needs exactly 2 hints`);
    if (!q.answer?.trim()) errors.push(`${q.id}: missing answer`);
  }
  if (!c.questions?.length) errors.push('No questions');
  if (c.settings?.pointsByStage?.length !== 5) errors.push('settings.pointsByStage needs 5 values');
  if (!(c.settings?.timedFreezeSeconds > 0)) errors.push('settings.timedFreezeSeconds missing');
  return errors;
}
