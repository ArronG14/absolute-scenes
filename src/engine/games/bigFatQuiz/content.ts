/** Content schema for Game 01. Question content lives in content/games/01-big-fat-quiz.json. */
export type StageKind = 'fastestFinger' | 'typed' | 'multipleChoice' | 'trueFalse';

export interface BfqQuestion {
  id: string;
  /** Question (or statement, for true/false) text revealed word by word on the TV. */
  text: string;
  /** Official answer shown to the host and on reveal. For choice stages, use `correct`. */
  answer?: string;
  /** Multiple choice: exactly four options, labelled A–D in order. */
  options?: string[];
  /** Multiple choice: 'A'|'B'|'C'|'D'. True/false: 'true'|'false'. */
  correct?: string;
  /** Optional host-only note (accepted variants, pronunciation…). */
  hostNote?: string;
}

export interface BfqStage {
  kind: StageKind;
  title: string;
  /** Short stage introduction shown on the TV before the first question. */
  intro: string;
  questions: BfqQuestion[];
}

export interface BfqSettings {
  /** Proposed default reading pace for the word reveal. */
  revealMsPerWord: number;
  /** Agreed: 30-second shared countdown for typed answers. */
  typedSeconds: number;
  /** Proposed default. */
  multipleChoiceSeconds: number;
  /** Proposed default. */
  trueFalseSeconds: number;
  /** Proposed default (spec §8 recommendation, awaiting confirmation). */
  autoLockSelectionOnTimeout: boolean;
  /** PLACEHOLDER points – global scoring is a deferred decision. */
  points: Record<StageKind, number>;
}

export interface BfqContent {
  gameTitle: string;
  rulesPlaceholder: string;
  settings: BfqSettings;
  stages: BfqStage[];
}

export const CHOICE_LABELS = ['A', 'B', 'C', 'D'] as const;

/** Validates content at load time so mistakes fail loudly before the show, not during it. */
export function validateBfqContent(c: BfqContent): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const kinds: StageKind[] = ['fastestFinger', 'typed', 'multipleChoice', 'trueFalse'];
  if (!Array.isArray(c.stages) || c.stages.length === 0) errors.push('No stages defined');
  c.stages?.forEach((s, si) => {
    if (!kinds.includes(s.kind)) errors.push(`Stage ${si + 1}: unknown kind ${s.kind}`);
    if (!s.questions?.length) errors.push(`Stage ${si + 1}: no questions`);
    s.questions?.forEach((q) => {
      if (!q.id) errors.push(`Stage ${si + 1}: question without id`);
      if (ids.has(q.id)) errors.push(`Duplicate question id ${q.id}`);
      ids.add(q.id);
      if (!q.text?.trim()) errors.push(`${q.id}: empty text`);
      if ((s.kind === 'fastestFinger' || s.kind === 'typed') && !q.answer) errors.push(`${q.id}: missing answer`);
      if (s.kind === 'multipleChoice') {
        if (q.options?.length !== 4) errors.push(`${q.id}: needs exactly 4 options`);
        if (!CHOICE_LABELS.includes(q.correct as never)) errors.push(`${q.id}: correct must be A–D`);
      }
      if (s.kind === 'trueFalse' && q.correct !== 'true' && q.correct !== 'false')
        errors.push(`${q.id}: correct must be "true" or "false"`);
    });
  });
  for (const k of kinds) {
    if (typeof c.settings?.points?.[k] !== 'number') errors.push(`settings.points.${k} missing`);
  }
  return errors;
}
