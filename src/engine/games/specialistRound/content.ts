/** Content schema for Game 07. Banks live in content/games/07-specialist-round.json. */
export interface SpecQuestion {
  id: string;
  question: string;
  /** Canonical answer exactly as approved (may include "(accept …)" notes). */
  answer: string;
  /** Optional acceptable alternatives (used by the private guest bank). */
  accept?: string[];
}

export interface SpecBank {
  id: string;
  subject: string;
  /** Auto-assignment hint: a contestant with this name gets this bank. */
  defaultContestantName?: string | null;
  contentStatus: string;
  questions: SpecQuestion[];
}

export interface SpecContent {
  gameTitle: string;
  settings: {
    /** Locked: 120 seconds per turn. */
    turnSeconds: number;
    /** Locked: 30 questions per participant. */
    questionsPerTurn: number;
    /** Whole-show amendment (7 Dec 2026): 5 points per correct answer. */
    pointsPerCorrect: number;
    /** Stacking bonuses when the correct count reaches each threshold (10/15/20/25/30 → +10/+15/+20/+25/+30). */
    milestones: { correct: number; bonus: number }[];
    /** +10 for a finished turn with ≥1 correct and no incorrect answers or passes. */
    perfectRoundBonus: number;
    guest: { name: string; preferredColour: string; bankId: string; subject: string };
    /** Final gameplay (12 Dec): the contestant-selection wheel. */
    wheel?: { spinMs: number; lastMs: number };
    /** Final gameplay: Back Your Boy / Calling Bullshit on each contestant's turn (≥ threshold correct = success). */
    prediction?: { threshold: number; correct: number; wrong: number; revealMs: number };
    /** Final gameplay: the surprise Host Challenge — +N to each contestant whose performance beats the Host's; who reads his questions. */
    hostChallenge?: { beatHostPoints: number; questionmasterId: string };
  };
  hostReminder: string;
  /** The three main-contestant banks (approved, in approved order). */
  banks: SpecBank[];
  /** Clearly labelled dummy guest bank for development and rehearsal. Never the real one. */
  dummyGuestBank: SpecBank;
}

function validateQuestions(qs: unknown, expected: number, label: string): string[] {
  const errors: string[] = [];
  if (!Array.isArray(qs)) return [`${label}: "questions" must be a list`];
  if (qs.length !== expected) errors.push(`${label}: needs exactly ${expected} questions (found ${qs.length})`);
  const ids = new Set<string>();
  qs.forEach((q, i) => {
    const n = `${label} question ${i + 1}`;
    if (!q || typeof q !== 'object') {
      errors.push(`${n}: must be an object`);
      return;
    }
    const { id, question, answer, accept } = q as Record<string, unknown>;
    if (typeof id !== 'string' || !id.trim()) errors.push(`${n}: missing "id"`);
    else if (ids.has(id)) errors.push(`${n}: duplicate id "${id}"`);
    else ids.add(id);
    if (typeof question !== 'string' || !question.trim()) errors.push(`${n}: missing "question" text`);
    else if (question.length > 400) errors.push(`${n}: question is too long (max 400 characters)`);
    if (typeof answer !== 'string' || !answer.trim()) errors.push(`${n}: missing "answer"`);
    if (accept !== undefined && (!Array.isArray(accept) || accept.some((a) => typeof a !== 'string' || !a.trim())))
      errors.push(`${n}: "accept" must be a list of non-empty strings`);
  });
  return errors;
}

export function validateSpecContent(c: SpecContent): string[] {
  const errors: string[] = [];
  const n = c.settings?.questionsPerTurn;
  if (!(n > 0)) errors.push('settings.questionsPerTurn missing');
  if (!(c.settings?.turnSeconds > 0)) errors.push('settings.turnSeconds missing');
  if (!(c.settings?.pointsPerCorrect > 0)) errors.push('settings.pointsPerCorrect missing');
  if (!Array.isArray(c.settings?.milestones) || c.settings.milestones.some((m) => !(m.correct > 0) || !(m.bonus > 0))) errors.push('settings.milestones must be a list of { correct, bonus }');
  if (!(c.settings?.perfectRoundBonus >= 0)) errors.push('settings.perfectRoundBonus missing');
  if (c.banks?.length !== 3) errors.push('Need exactly three main banks');
  for (const b of c.banks ?? []) errors.push(...validateQuestions(b.questions, n, b.subject));
  errors.push(...validateQuestions(c.dummyGuestBank?.questions, n, 'Dummy guest bank'));
  return errors;
}

/**
 * Validates a privately imported guest (Arsenal) bank. Accepts either
 * `{ "questions": [...] }` or a bare list. Returns the parsed bank or errors.
 */
export function parseGuestBank(raw: string, expected: number): { ok: true; questions: SpecQuestion[] } | { ok: false; errors: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, errors: [`Not valid JSON: ${(e as Error).message}`] };
  }
  const qs = Array.isArray(data) ? data : (data as { questions?: unknown })?.questions;
  if (qs === undefined) return { ok: false, errors: ['Expected an object with a "questions" list'] };
  const errors = validateQuestions(qs, expected, 'Bank');
  if (errors.length) return { ok: false, errors };
  const questions = (qs as SpecQuestion[]).map((q) => ({
    id: q.id.trim(),
    question: q.question.trim(),
    answer: q.answer.trim(),
    accept: (q.accept ?? []).map((a) => a.trim()),
  }));
  return { ok: true, questions };
}
