/** Content schema for Game 03. Sets live in content/games/03-out-of-order.json. */
export type DateStatus = 'verified' | 'host-confirmed' | 'provisional' | 'pending' | 'recheck';

export interface OooEvent {
  /** Stable id: drives server validation, submissions and reorder animations. */
  id: string;
  /** Authored display letter (A–E). */
  label: string;
  text: string;
  /** Date label revealed on the TV, e.g. "11 Apr" or "Feb". */
  date: string;
  dateStatus: DateStatus;
}

export interface OooSet {
  id: string;
  /** 'blocked' = answer key not safe for live use yet. */
  status: 'provisional' | 'verified' | 'blocked';
  /** In authored (shuffled) display order — the same initial order on every device. */
  events: OooEvent[];
  /** Event ids, earliest → latest. */
  answer: string[];
  sources: string[];
  notes: string;
}

export interface OooContent {
  gameTitle: string;
  instruction: string;
  settings: {
    /** Agreed: 60 seconds. */
    arrangeSeconds: number;
    /** Card entrance animation before the countdown and phones start together. */
    entranceMs: number;
    /** Locked scoring: base 1 per exact position, bonus 3→+1, 5→+5 (replaces, never stacks). */
    basePointsPerCorrectPosition: number;
    bonusByCorrectCount: Record<string, number>;
  };
  sets: OooSet[];
}

export function isPermutation(order: unknown, ids: readonly string[]): order is string[] {
  return (
    Array.isArray(order) &&
    order.length === ids.length &&
    order.every((x) => typeof x === 'string') &&
    new Set(order).size === ids.length &&
    ids.every((id) => order.includes(id))
  );
}

export function validateOooContent(c: OooContent): string[] {
  const errors: string[] = [];
  const all = new Set<string>();
  for (const set of c.sets ?? []) {
    if (set.events?.length !== 5) errors.push(`${set.id}: needs exactly 5 events`);
    const ids = set.events.map((e) => e.id);
    for (const id of ids) {
      if (all.has(id)) errors.push(`${set.id}: duplicate event id ${id}`);
      all.add(id);
    }
    if (!isPermutation(set.answer, ids)) errors.push(`${set.id}: answer must be a permutation of its event ids`);
    if (set.answer.every((id, i) => ids[i] === id)) errors.push(`${set.id}: display order must differ from the answer`);
  }
  if ((c.sets ?? []).length === 0) errors.push('No sets');
  if (!(c.settings?.arrangeSeconds > 0)) errors.push('settings.arrangeSeconds missing');
  return errors;
}
