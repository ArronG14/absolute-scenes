/**
 * Game 07 — The Specialist Round. Implements docs/games/07-specialist-round.md.
 *
 * Three contestant turns of 120 seconds, in an order the WHEEL picks (final
 * gameplay, 12 Dec). Before each turn the other two predict privately — Back
 * Your Boy (≥ 15 correct) or Calling Bullshit — revealed on the TV before the
 * Host starts the clock; settled ±20 when the turn ends. Then the SURPRISE:
 * the Host's own Arsenal turn (questions only on the questionmaster's phone),
 * +20 to every contestant whose performance beat his, and the final results.
 * The Host never appears to the TV or phones before the surprise is revealed,
 * never enters the ledger and can't win the round.
 *
 * Expiry is derived from the absolute deadline rather than a server tick, so
 * a judgement racing the clock is resolved atomically when it arrives: before
 * the deadline it advances normally; at/after it, it resolves the one final
 * question and ends the turn. No grace timer; at most one post-expiry credit.
 */
import { CONTESTANT_COLOURS } from '../../../shared/palette';
import { reject } from '../../errors';
import type { GameContext, GameModule } from '../types';
import type { SpecContent, SpecQuestion } from './content';

export const SPEC_ID = 'specialist-round';
export const GUEST_ID = 'guest';

export type Judgement = 'correct' | 'incorrect' | 'pass';

export interface SpecParticipant {
  id: string;
  name: string;
  colour: string;
  guest: boolean;
  bankId: string;
  subject: string;
}

export interface SpecTurn {
  pid: string;
  bankId: string;
  status: 'preview' | 'active' | 'done';
  /** Snapshot of the bank at selection (guest: private or dummy). Host-only. */
  questions: SpecQuestion[];
  usesDummy: boolean;
  startedAt: number | null;
  deadline: number | null;
  /** Index of the question currently being asked. */
  index: number;
  history: { qid: string; index: number; result: Judgement; at: number; afterExpiry: boolean }[];
  endReason: 'time' | 'exhausted' | null;
  finishedAt: number | null;
  /** Remaining time when the bank was exhausted (clock stopped). */
  remainingMs: number | null;
  /** Final gameplay: the two other contestants predicting this turn (absent for the Host / older saves). */
  predictors?: string[];
  predictions?: Record<string, SpecPrediction>;
  /** Host pressed Reveal predictions: the TV flips the calls from here. */
  predRevealAt?: number | null;
}

export type SpecPick = 'back' | 'bs';
export interface SpecPrediction {
  /** null = the Host settled a missing prediction as "no prediction" (recovery: no points). */
  pick: SpecPick | null;
  at: number;
  admin: boolean;
}

/** One wheel spin: the pool it spun over and where it landed (decided on the server, never rerolled). */
export interface SpecSpin {
  seq: number;
  at: number;
  pool: string[];
  pick: string;
  /** Only one name was left: no spin, a "last but not least" landing. */
  auto: boolean;
}

export interface SpecState {
  participants: SpecParticipant[];
  turns: Record<string, SpecTurn>;
  current: string | null;
  leaderboard: boolean;
  spin?: SpecSpin | null;
  /** The surprise Host Challenge was revealed on the TV. */
  surpriseAt?: number | null;
  /** The contestant reading the Host's questions (temporary questionmaster). */
  qm?: string | null;
  /** Host Challenge results revealed — the beat-the-Host bonuses were applied here. */
  bthAt?: number | null;
  /** Recovery: the Host Challenge was skipped (no bank / no time). */
  hostSkipped?: boolean;
}

// ---------------------------------------------------------------- results (pure)

export interface TurnSummary {
  correct: number;
  incorrect: number;
  passed: number;
  resolved: number;
  /** Correct ÷ (correct + incorrect), 0–100; null when nothing was answered. */
  accuracy: number | null;
  title: string;
  achievements: ('PERFECT ROUND' | 'CLEAN SWEEP')[];
  /** Base (per correct) + milestone bonuses so far + perfect-round bonus (finished turns only). */
  points: number;
  base: number;
  milestones: { correct: number; bonus: number }[];
  perfectBonus: number;
}

export interface SpecScoring {
  pointsPerCorrect: number;
  milestones: { correct: number; bonus: number }[];
  perfectRoundBonus: number;
}

/** Approved whole-show scoring (7 Dec 2026). The engine passes the content settings; this mirrors them. */
export const DEFAULT_SPEC_SCORING: SpecScoring = {
  pointsPerCorrect: 5,
  milestones: [10, 15, 20, 25, 30].map((n) => ({ correct: n, bonus: n })),
  perfectRoundBonus: 10,
};

/** Performance titles, evaluated in descending priority (locked). */
export function performanceTitle(correct: number, incorrect: number): string {
  if (correct >= 25 && incorrect <= 2) return 'MASTER SPECIALIST';
  if (correct >= 18 && incorrect <= 2) return 'SPECIALIST';
  if (correct >= 15) return 'SUPERFAN';
  if (correct >= 10) return 'DEDICATED FAN';
  if (correct >= 5) return 'CASUAL VIEWER';
  return 'QUESTIONABLE SPECIALISM';
}

/** Perfect Round (amended): at least one correct and no incorrect answers or passes. */
export const isPerfect = (correct: number, incorrect: number, passed: number) => correct >= 1 && incorrect === 0 && passed === 0;

export function summarise(history: SpecTurn['history'], total: number, done = true, scoring: SpecScoring = DEFAULT_SPEC_SCORING): TurnSummary {
  const correct = history.filter((h) => h.result === 'correct').length;
  const incorrect = history.filter((h) => h.result === 'incorrect').length;
  const passed = history.filter((h) => h.result === 'pass').length;
  const answered = correct + incorrect;
  const achievements: TurnSummary['achievements'] = [];
  // Clean Sweep (cosmetic) supersedes the Perfect Round celebration (it's listed first).
  if (correct === total) achievements.push('CLEAN SWEEP');
  if (isPerfect(correct, incorrect, passed)) achievements.push('PERFECT ROUND');
  const base = correct * scoring.pointsPerCorrect;
  const milestones = scoring.milestones.filter((m) => correct >= m.correct);
  const perfectBonus = done && isPerfect(correct, incorrect, passed) ? scoring.perfectRoundBonus : 0;
  return {
    correct,
    incorrect,
    passed,
    resolved: history.length,
    accuracy: answered ? Math.round((correct / answered) * 100) : null,
    title: performanceTitle(correct, incorrect),
    achievements,
    points: base + milestones.reduce((a, m) => a + m.bonus, 0) + perfectBonus,
    base,
    milestones,
    perfectBonus,
  };
}

/** Descending by score; tied scores share a rank (1, 1, 3). */
export function rankRows<T extends { score: number }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.score - a.score);
  return sorted.map((r) => ({ ...r, rank: 1 + sorted.filter((x) => x.score > r.score).length }));
}


/** Fixed prediction points: a correct call +correct, a wrong call `wrong` (symmetrical). No call: 0. */
export function specPredictionPoints(pick: SpecPick | null, success: boolean, p: { correct: number; wrong: number }): number {
  if (!pick) return 0;
  return (pick === 'back') === success ? p.correct : p.wrong;
}

export const DEFAULT_SPEC_PREDICTION = { threshold: 15, correct: 20, wrong: -20, revealMs: 7000 };
export const DEFAULT_SPEC_WHEEL = { spinMs: 7000, lastMs: 3500 };
export const DEFAULT_HOST_CHALLENGE = { beatHostPoints: 20, questionmasterId: 'alise' };

// ---------------------------------------------------------------- views

export interface PublicTurn {
  pid: string;
  status: SpecTurn['status'];
  startedAt: number | null;
  deadline: number | null;
  index: number;
  total: number;
  endReason: SpecTurn['endReason'];
  finishedAt: number | null;
  remainingMs: number | null;
  lastResult: { result: Judgement; at: number; seq: number } | null;
  summary: TurnSummary;
  /** Settled predictions on this turn — only once it is done. */
  predictionResults: { pid: string; pick: SpecPick | null; points: number }[] | null;
}

/** The prediction stage as anyone may see it: who predicts and who has locked — picks only once revealed. */
export interface SpecPublicPredictions {
  target: string;
  predictors: string[];
  locked: Record<string, boolean>;
  allLocked: boolean;
  revealAt: number | null;
  revealEndsAt: number | null;
  picks: Record<string, SpecPick | null> | null;
}

export interface SpecStanding {
  pid: string;
  name: string;
  colour: string;
  subject: string;
  done: boolean;
  /** Answers + milestone + perfect-round bonuses (the figure compared with the Host). */
  performance: number;
  predictions: number;
  hostBonus: number;
  total: number;
  title: string;
}

export interface SpecHostChallengeView {
  revealedAt: number;
  name: string;
  subject: string;
  colour: string;
  questionmaster: { id: string; name: string } | null;
  started: boolean;
  done: boolean;
  /** The Host's performance once his turn is over. */
  summary: TurnSummary | null;
  beatHostPoints: number;
  results: { at: number; rows: { pid: string; performance: number; beat: boolean; points: number }[] } | null;
}

interface Base {
  kind: 'spec';
  gameTitle: string;
  turnSeconds: number;
  total: number;
  /** The three contestants only — the Host never appears here. */
  participants: (SpecParticipant & { done: boolean; summary: TurnSummary | null })[];
  current: string | null;
  /** The participant in the chair (a contestant, or the Host once the surprise is out). */
  chair: (SpecParticipant & { done: boolean }) | null;
  turn: PublicTurn | null;
  spin: (SpecSpin & { landAt: number }) | null;
  /** Contestants still to be picked by the wheel. */
  remaining: string[];
  predictions: SpecPublicPredictions | null;
  stakes: { threshold: number; correct: number; wrong: number; revealMs: number };
  standings: SpecStanding[];
  hostChallenge: SpecHostChallengeView | null;
  leaderboard: (SpecStanding & { score: number; rank: number })[] | null;
  /** All three CONTESTANTS have played. */
  allDone: boolean;
  complete: boolean;
  /** Step key so the TV wipes between turns. */
  number: number;
}

export interface SpecHostView extends Base {
  viewer: 'host';
  /** The current question — never for the Host's own turn (he is answering it). */
  question: SpecQuestion | null;
  questionNumber: number | null;
  usesDummy: boolean;
  bankStatus: Record<string, string>;
  hostReminder: string;
  canAssign: boolean;
  /** Host Challenge readiness (rehearsal uses the dummy bank; the live show needs the private one). */
  hostBank: { ready: boolean; dummy: boolean; count: number };
  hostSkipped: boolean;
  /** Every contestant's own prediction calls (host recovery desk) — the host may see them. */
  predictionCalls: Record<string, SpecPick | null> | null;
}
export interface SpecTvView extends Base {
  viewer: 'tv';
}
export interface SpecPlayerView extends Base {
  viewer: 'player';
  me: string;
  /** Only this contestant's own call on the current turn. */
  myPrediction: { pick: SpecPick | null } | null;
  /** Only for the temporary questionmaster, only during the Host's turn. */
  qm: { question: SpecQuestion | null; questionNumber: number | null; usesDummy: boolean; reminder: string } | null;
}
export type SpecView = SpecHostView | SpecTvView | SpecPlayerView;

// ---------------------------------------------------------------- module

export function createSpecialistRound(content: SpecContent, getPrivateGuestBank: () => SpecQuestion[] | null = () => null): GameModule<SpecState> {
  const s = content.settings;
  const total = s.questionsPerTurn;
  const scoring: SpecScoring = { pointsPerCorrect: s.pointsPerCorrect, milestones: s.milestones, perfectRoundBonus: s.perfectRoundBonus };
  const pred = s.prediction ?? DEFAULT_SPEC_PREDICTION;
  const wheel = s.wheel ?? DEFAULT_SPEC_WHEEL;
  const hc = s.hostChallenge ?? DEFAULT_HOST_CHALLENGE;
  const bankById = (id: string) => content.banks.find((b) => b.id === id);

  function participantsFor(ctx: GameContext): SpecParticipant[] {
    const free = [...content.banks];
    const out: SpecParticipant[] = [];
    // 1) Name matches (e.g. Alise → Friends). 2) Remaining banks by join order.
    for (const c of ctx.contestants) {
      const i = free.findIndex((b) => b.defaultContestantName && b.defaultContestantName.toLowerCase() === c.name.trim().toLowerCase());
      if (i >= 0) {
        out.push({ id: c.id, name: c.name, colour: c.colour, guest: false, bankId: free[i].id, subject: free[i].subject });
        free.splice(i, 1);
      }
    }
    for (const c of ctx.contestants) {
      if (out.some((p) => p.id === c.id) || !free.length) continue;
      const b = free.shift()!;
      out.push({ id: c.id, name: c.name, colour: c.colour, guest: false, bankId: b.id, subject: b.subject });
    }
    out.sort((a, b) => ctx.contestants.findIndex((c) => c.id === a.id) - ctx.contestants.findIndex((c) => c.id === b.id));
    // The Host: his reserved colour (never a contestant's), kept out of every view until the surprise.
    out.push({ id: GUEST_ID, name: s.guest.name, colour: s.guest.preferredColour, guest: true, bankId: s.guest.bankId, subject: s.guest.subject });
    return out;
  }

  const mains = (st: SpecState) => st.participants.filter((p) => !p.guest);
  const guestOf = (st: SpecState) => st.participants.find((p) => p.guest) ?? null;
  const mainsDone = (st: SpecState) => mains(st).every((p) => st.turns[p.id]?.status === 'done');
  const remainingOf = (st: SpecState) => mains(st).filter((p) => st.turns[p.id]?.status !== 'done' && st.current !== p.id).map((p) => p.id);
  const anyStarted = (st: SpecState) => Object.values(st.turns).some((t) => t.status !== 'preview');
  const expired = (t: SpecTurn, now: number) => t.status === 'active' && t.deadline !== null && now >= t.deadline;
  const landAt = (sp: SpecSpin) => sp.at + (sp.auto ? wheel.lastMs : wheel.spinMs);
  const perfOf = (st: SpecState, pid: string) => (st.turns[pid]?.status === 'done' ? summarise(st.turns[pid].history, total, true, scoring).points : 0);
  const success = (t: SpecTurn) => t.history.filter((h) => h.result === 'correct').length >= pred.threshold;
  const privateBank = (ctx: GameContext) => (ctx.rehearsal ? null : getPrivateGuestBank());
  const qmDefault = (ctx: GameContext) => ctx.contestants.find((c) => c.id === hc.questionmasterId)?.id ?? ctx.contestants[0]?.id ?? null;

  function predictionResults(t: SpecTurn): { pid: string; pick: SpecPick | null; points: number }[] {
    const ok = success(t);
    return (t.predictors ?? []).map((pid) => {
      const pick = t.predictions?.[pid]?.pick ?? null;
      return { pid, pick, points: specPredictionPoints(pick, ok, pred) };
    });
  }

  /** Ends a turn; a perfect round earns its bonus exactly once; predictions on it settle exactly once. */
  function endTurn(st: SpecState, t: SpecTurn, reason: 'time' | 'exhausted', now: number, ctx: GameContext) {
    t.status = 'done';
    t.endReason = reason;
    t.finishedAt = now;
    const sum = summarise(t.history, total, true, scoring);
    const p = st.participants.find((x) => x.id === t.pid);
    if (!p || p.guest) return; // the Host never enters the ledger
    if (sum.perfectBonus) ctx.award(`${SPEC_ID}:${t.pid}:perfect`, t.pid, sum.perfectBonus, 'Specialist Round — perfect round');
    for (const r of predictionResults(t)) {
      if (r.points !== 0) ctx.award(`${SPEC_ID}:${t.pid}:predict:${r.pid}`, r.pid, r.points, `Specialist Round — ${r.pick === 'back' ? 'Back Your Boy' : 'Calling Bullshit'} on ${p.name}`);
    }
  }

  function requireTurn(st: SpecState, pid: unknown): SpecTurn {
    if (typeof pid !== 'string' || pid !== st.current) reject('Stale action: that participant is not in the chair');
    const t = st.turns[pid];
    if (!t) reject('No turn in progress');
    return t;
  }

  /** Puts a participant in the chair (preview). Contestants get their two predictors. */
  function beginTurn(st: SpecState, p: SpecParticipant, ctx: GameContext) {
    let questions: SpecQuestion[];
    let usesDummy = false;
    if (p.guest) {
      // Rehearsal always uses dummy content; the live show only ever uses the private bank.
      const priv = privateBank(ctx);
      if (!priv && !ctx.rehearsal) reject('The private Arsenal bank isn’t imported — import it (Scores, devices & recovery) or skip the Host Challenge');
      questions = priv ?? content.dummyGuestBank.questions;
      usesDummy = !priv;
    } else questions = bankById(p.bankId)!.questions;
    const predictors = p.guest ? [] : mains(st).filter((x) => x.id !== p.id).map((x) => x.id);
    st.turns[p.id] = { pid: p.id, bankId: p.bankId, status: 'preview', questions: structuredClone(questions), usesDummy, startedAt: null, deadline: null, index: 0, history: [], endReason: null, finishedAt: null, remainingMs: null, predictors, predictions: {}, predRevealAt: null };
    st.current = p.id;
  }

  function startTurn(st: SpecState, t: SpecTurn, now: number) {
    if (t.status !== 'preview') reject('Turn already started');
    if (t.predictors?.length) {
      if (t.predRevealAt == null) reject('Reveal the predictions first');
      if (now < t.predRevealAt + pred.revealMs) reject('Let the predictions land first');
    }
    t.status = 'active';
    t.startedAt = now;
    t.deadline = now + s.turnSeconds * 1000;
  }

  function judge(st: SpecState, t: SpecTurn, result: Judgement, index: unknown, ctx: GameContext) {
    const now = ctx.now;
    if (!['correct', 'incorrect', 'pass'].includes(result)) reject('Unknown judgement');
    if (t.status !== 'active') reject('The turn is not running');
    if (index !== t.index) reject('Stale action: that question has already been judged');
    const q = t.questions[t.index];
    const p = st.participants.find((x) => x.id === t.pid)!;
    const late = expired(t, now); // atomic: decided here, when the judgement is processed
    t.history.push({ qid: q.id, index: t.index, result, at: now, afterExpiry: late });
    if (!p.guest) ctx.track(`${t.pid}:${q.id}`, t.pid, result);
    // The Host never enters the show ledger. Exactly-once ledger keys: per correct question, per milestone reached, and the perfect-round bonus.
    if (result === 'correct' && !p.guest) {
      ctx.award(`${SPEC_ID}:${t.pid}:${q.id}`, t.pid, s.pointsPerCorrect, `Specialist Round — ${p.subject}`);
      const n = t.history.filter((h) => h.result === 'correct').length;
      const m = s.milestones.find((x) => x.correct === n);
      if (m) ctx.award(`${SPEC_ID}:${t.pid}:milestone:${m.correct}`, t.pid, m.bonus, `Specialist Round — ${m.correct} correct milestone`);
    }
    const label = `Q${t.index + 1} marked ${result === 'pass' ? 'pass' : result}`;
    if (late) {
      endTurn(st, t, 'time', now, ctx);
      return { undoLabel: `${label} (final question)` };
    }
    t.index += 1;
    if (t.index >= t.questions.length) {
      t.remainingMs = Math.max(0, (t.deadline ?? now) - now); // clock stops
      endTurn(st, t, 'exhausted', now, ctx);
    }
    return { undoLabel: label };
  }

  function finishNoFinal(st: SpecState, t: SpecTurn, now: number, ctx: GameContext) {
    if (!expired(t, now)) reject('Time has not run out');
    endTurn(st, t, 'time', now, ctx);
  }

  function publicTurn(t: SpecTurn): PublicTurn {
    const last = t.history[t.history.length - 1];
    return {
      pid: t.pid,
      status: t.status,
      startedAt: t.startedAt,
      deadline: t.deadline,
      index: t.index,
      total,
      endReason: t.endReason,
      finishedAt: t.finishedAt,
      remainingMs: t.remainingMs,
      lastResult: last ? { result: last.result, at: last.at, seq: t.history.length } : null,
      summary: summarise(t.history, total, t.status === 'done', scoring),
      predictionResults: t.status === 'done' && t.predictors?.length ? predictionResults(t) : null,
    };
  }

  function standingsOf(st: SpecState): SpecStanding[] {
    const bonus = bthRows(st);
    return mains(st).map((p) => {
      const t = st.turns[p.id];
      const done = t?.status === 'done';
      const performance = perfOf(st, p.id);
      let predictions = 0;
      for (const x of Object.values(st.turns)) if (x.status === 'done') for (const r of x.predictors?.length ? predictionResults(x) : []) if (r.pid === p.id) predictions += r.points;
      const hostBonus = st.bthAt ? (bonus.find((r) => r.pid === p.id)?.points ?? 0) : 0;
      return { pid: p.id, name: p.name, colour: p.colour, subject: p.subject, done, performance, predictions, hostBonus, total: performance + predictions + hostBonus, title: done ? summarise(t.history, total, true, scoring).title : '' };
    });
  }

  /** Beat the Host: strictly better PERFORMANCE than his (predictions and bonuses excluded). */
  function bthRows(st: SpecState) {
    const host = perfOf(st, GUEST_ID);
    return mains(st).map((p) => {
      const performance = perfOf(st, p.id);
      const beat = performance > host;
      return { pid: p.id, performance, beat, points: beat ? hc.beatHostPoints : 0 };
    });
  }

  const isQm = (st: SpecState, cid: string) => st.current === GUEST_ID && !!st.surpriseAt && st.qm === cid;

  return {
    id: SPEC_ID,
    create: (ctx) => ({ participants: participantsFor(ctx), turns: {}, current: null, leaderboard: false, spin: null, surpriseAt: null, qm: null, bthAt: null, hostSkipped: false }),
    live: (st) => !!st.current && st.turns[st.current]?.status === 'active', // the 120 s chair
    // The Host is a benchmark, never a round participant (no round score, no win, no award).
    roundExtras: () => [],
    isComplete: (st) => st.leaderboard,
    tick: () => false, // expiry is derived from the absolute deadline

    host(st, action, ctx) {
      const now = ctx.now;
      switch (action.type) {
        case 'assign': {
          // Swap specialist subjects between two main contestants, before any turn has started.
          if (anyStarted(st) || st.spin) reject('Subjects are locked once the wheel has spun');
          const p = st.participants.find((x) => x.id === action.pid && !x.guest);
          const bank = bankById(String(action.bankId));
          if (!p || !bank) reject('Unknown contestant or subject');
          const other = st.participants.find((x) => x.bankId === bank.id && !x.guest);
          if (other && other.id !== p.id) {
            other.bankId = p.bankId;
            other.subject = bankById(p.bankId)!.subject;
          }
          p.bankId = bank.id;
          p.subject = bank.subject;
          return;
        }
        case 'spin': {
          // The wheel: equal odds over the contestants still to play; the result is decided here once and saved.
          if (st.leaderboard) reject('The round is over');
          if (st.current) reject('Finish the current turn first');
          const pool = remainingOf(st);
          if (!pool.length) reject('Everyone has had their turn');
          const pick = pool[Math.min(pool.length - 1, Math.floor(ctx.random() * pool.length))];
          st.spin = { seq: (st.spin?.seq ?? 0) + 1, at: now, pool, pick, auto: pool.length === 1 };
          beginTurn(st, st.participants.find((x) => x.id === pick)!, ctx);
          return;
        }
        case 'select': {
          // Recovery / tests: put a contestant in the chair without the wheel.
          if (st.leaderboard) reject('The round is over');
          const cur = st.current ? st.turns[st.current] : null;
          if (cur && cur.status !== 'preview') reject('Finish the current turn first');
          const p = st.participants.find((x) => x.id === action.pid && !x.guest);
          if (!p) reject('Unknown participant');
          if (st.turns[p.id]?.status === 'done') reject(`${p.name} has already had their turn`);
          if (cur) delete st.turns[cur.pid];
          beginTurn(st, p, ctx);
          return;
        }
        case 'adminPredict': {
          const t = requireTurn(st, action.target);
          const pid = String(action.pid);
          if (t.status !== 'preview' || t.predRevealAt != null) reject('Predictions are closed');
          if (!t.predictors?.includes(pid)) reject('That contestant is not predicting');
          if (t.predictions![pid]) reject(`${ctx.nameOf(pid)} has already locked a prediction`);
          const pick = action.pick === 'back' || action.pick === 'bs' ? action.pick : action.pick === null ? null : reject('Unknown prediction');
          t.predictions![pid] = { pick, at: now, admin: true };
          return { undoLabel: `Host prediction for ${ctx.nameOf(pid)}: ${pick === 'back' ? 'Back Your Boy' : pick === 'bs' ? 'Calling Bullshit' : 'none'}` };
        }
        case 'revealPredictions': {
          const t = requireTurn(st, action.pid);
          if (t.status !== 'preview') reject('The turn has already started');
          if (!t.predictors?.length) reject('No predictions on this turn');
          if (t.predRevealAt != null) reject('Already revealed');
          if (!t.predictors.every((p) => t.predictions?.[p])) reject('Waiting for both predictions (or settle a missing one on the desk)');
          t.predRevealAt = now;
          return;
        }
        case 'startTurn': {
          const t = requireTurn(st, action.pid);
          startTurn(st, t, now);
          return;
        }
        case 'judge': {
          const t = requireTurn(st, action.pid);
          return judge(st, t, action.result as Judgement, action.index, ctx);
        }
        case 'finishNoFinal': {
          const t = requireTurn(st, action.pid);
          finishNoFinal(st, t, now, ctx);
          return { undoLabel: 'Finished without a final answer' };
        }
        case 'nextParticipant': {
          const t = requireTurn(st, action.pid);
          if (t.status !== 'done') reject('This turn is still in progress');
          st.current = null;
          return;
        }
        // ---- the surprise Host Challenge
        case 'revealSurprise': {
          if (st.current || !mainsDone(st)) reject('All three contestants need to play first');
          if (st.surpriseAt || st.hostSkipped) reject('Already done');
          if (!ctx.rehearsal && !getPrivateGuestBank()) reject('The private Arsenal bank isn’t imported — import it first, or skip the Host Challenge');
          st.surpriseAt = now;
          st.qm = st.qm ?? qmDefault(ctx);
          return;
        }
        case 'skipHostChallenge': {
          if (st.current || !mainsDone(st)) reject('All three contestants need to play first');
          if (st.turns[GUEST_ID] && st.turns[GUEST_ID].status !== 'preview') reject('The Host Challenge has already started');
          delete st.turns[GUEST_ID];
          st.hostSkipped = true;
          return { undoLabel: 'Skipped the Host Challenge' };
        }
        case 'startHostChallenge': {
          if (!st.surpriseAt) reject('Reveal the surprise first');
          if (st.current) reject('Finish the current turn first');
          if (st.turns[GUEST_ID]) reject('The Host has already played');
          beginTurn(st, guestOf(st)!, ctx);
          st.qm = st.qm ?? qmDefault(ctx);
          return;
        }
        case 'setQuestionmaster': {
          if (!st.surpriseAt || st.turns[GUEST_ID]?.status === 'done') reject('No Host Challenge in progress');
          const pid = String(action.pid);
          if (!mains(st).some((p) => p.id === pid)) reject('Unknown contestant');
          st.qm = pid;
          return;
        }
        case 'revealHostResults': {
          if (st.current) reject('Finish the current turn first');
          if (st.turns[GUEST_ID]?.status !== 'done') reject('The Host hasn’t played yet');
          if (st.bthAt) reject('Already revealed');
          st.bthAt = now;
          for (const r of bthRows(st)) if (r.beat) ctx.award(`${SPEC_ID}:bth:${r.pid}`, r.pid, r.points, 'Specialist Round — beat the Host');
          return;
        }
        case 'showLeaderboard': {
          if (st.current) reject('Finish the current turn first');
          if (!mainsDone(st)) reject('Everyone needs a turn first');
          if (!st.bthAt && !st.hostSkipped) reject('Finish the Host Challenge first (or skip it)');
          st.leaderboard = true;
          return;
        }
      }
      reject(`Unknown action ${action.type}`);
    },

    player(st, cid, action, ctx) {
      const now = ctx.now;
      switch (action.type) {
        case 'predict': {
          const t = st.current ? st.turns[st.current] : null;
          if (!t || action.target !== t.pid) reject('No prediction to make right now');
          if (t.pid === cid) reject('You can’t predict your own round');
          if (!t.predictors?.includes(cid)) reject('No prediction to make right now');
          if (t.status !== 'preview' || t.predRevealAt != null) reject('Predictions are closed');
          if (st.spin?.pick === t.pid && now < landAt(st.spin)) reject('The wheel is still spinning');
          if (t.predictions![cid]) reject('Your prediction is locked');
          if (action.pick !== 'back' && action.pick !== 'bs') reject('Pick Back Your Boy or Calling Bullshit');
          t.predictions![cid] = { pick: action.pick, at: now, admin: false };
          return;
        }
        // ---- the temporary questionmaster (Host Challenge only)
        case 'qmStart':
        case 'qmJudge':
        case 'qmFinish':
        case 'qmUndo': {
          if (!isQm(st, cid)) reject('Only the questionmaster can do that');
          const t = st.turns[GUEST_ID];
          if (!t) reject('No turn in progress');
          if (action.type === 'qmStart') startTurn(st, t, now);
          else if (action.type === 'qmJudge') judge(st, t, action.result as Judgement, action.index, ctx);
          else if (action.type === 'qmFinish') finishNoFinal(st, t, now, ctx);
          else {
            // Undo the last judgement (the Host is never in the ledger, so nothing else to reverse). Time never comes back.
            if (!t.history.length || t.history.length !== action.seq) reject('Nothing to undo');
            const last = t.history.pop()!;
            t.index = last.index;
            t.status = 'active';
            t.endReason = null;
            t.finishedAt = null;
            t.remainingMs = null;
          }
          return;
        }
      }
      reject('Unknown action');
    },

    view(st, viewer, ctx) {
      const surprise = !!st.surpriseAt;
      const cur = st.current ? st.turns[st.current] : null;
      const curP = st.current ? st.participants.find((p) => p.id === st.current) ?? null : null;
      // Concealment: before the surprise the Host's chair can't exist (and never on a preview the TV may not see).
      const chairVisible = !!curP && (!curP.guest || surprise);
      const participants = mains(st).map((p) => {
        const t = st.turns[p.id];
        return { ...p, done: t?.status === 'done', summary: t?.status === 'done' ? summarise(t.history, total, true, scoring) : null };
      });
      const standings = standingsOf(st);
      const leaderboard = st.leaderboard ? rankRows(standings.map((r) => ({ ...r, score: r.total }))) : null;
      const gT = st.turns[GUEST_ID];
      const guest = guestOf(st)!;
      const qmC = st.qm ? ctx.contestants.find((c) => c.id === st.qm) : null;
      const hostChallenge: SpecHostChallengeView | null = surprise
        ? {
            revealedAt: st.surpriseAt!,
            name: guest.name,
            subject: guest.subject,
            colour: guest.colour,
            questionmaster: qmC ? { id: qmC.id, name: qmC.name } : null,
            started: !!gT && gT.status !== 'preview',
            done: gT?.status === 'done',
            summary: gT?.status === 'done' ? summarise(gT.history, total, true, scoring) : null,
            beatHostPoints: hc.beatHostPoints,
            results: st.bthAt ? { at: st.bthAt, rows: bthRows(st) } : null,
          }
        : null;
      const predictions: SpecPublicPredictions | null =
        chairVisible && cur && cur.predictors?.length
          ? {
              target: cur.pid,
              predictors: cur.predictors,
              locked: Object.fromEntries(cur.predictors.map((p) => [p, !!cur.predictions?.[p]])),
              allLocked: cur.predictors.every((p) => cur.predictions?.[p]),
              revealAt: cur.predRevealAt ?? null,
              revealEndsAt: cur.predRevealAt != null ? cur.predRevealAt + pred.revealMs : null,
              picks: cur.predRevealAt != null ? Object.fromEntries(cur.predictors.map((p) => [p, cur.predictions?.[p]?.pick ?? null])) : null,
            }
          : null;
      const spin = st.spin ? { ...st.spin, landAt: landAt(st.spin) } : null;
      const base: Base = {
        kind: 'spec',
        gameTitle: content.gameTitle,
        turnSeconds: s.turnSeconds,
        total,
        participants,
        current: chairVisible ? st.current : null,
        chair: chairVisible ? { ...curP!, done: cur?.status === 'done' } : null,
        turn: chairVisible && cur ? publicTurn(cur) : null,
        spin,
        remaining: remainingOf(st),
        predictions,
        stakes: { ...pred },
        standings,
        hostChallenge,
        leaderboard,
        allDone: mainsDone(st),
        complete: st.leaderboard,
        number:
          Object.values(st.turns).filter((t) => t.status !== 'preview').length * 10 +
          (cur?.status === 'done' ? 1 : 0) +
          (st.current ? 2 : 0) +
          (surprise ? 100 : 0) +
          (st.bthAt ? 200 : 0),
      };
      if (viewer.role === 'host') {
        // The Host is ANSWERING his own turn: his desk never gets its questions or answers.
        const q = cur && cur.status !== 'done' && !curP?.guest ? (cur.questions[cur.index] ?? null) : null;
        const priv = ctx.rehearsal ? null : getPrivateGuestBank();
        const v: SpecHostView = {
          ...base,
          // The Host's own desk follows his chair from the moment it exists (preview included).
          current: st.current,
          chair: curP ? { ...curP, done: cur?.status === 'done' } : null,
          turn: cur ? publicTurn(cur) : null,
          viewer: 'host',
          question: q,
          questionNumber: q ? cur!.index + 1 : null,
          usesDummy: !!cur?.usesDummy,
          bankStatus: Object.fromEntries(content.banks.map((b) => [b.id, b.contentStatus])),
          hostReminder: content.hostReminder,
          canAssign: !anyStarted(st) && !st.spin,
          hostBank: { ready: ctx.rehearsal || !!priv, dummy: ctx.rehearsal || !priv, count: priv?.length ?? 0 },
          hostSkipped: !!st.hostSkipped,
          predictionCalls: cur?.predictors?.length ? Object.fromEntries(cur.predictors.filter((p) => cur.predictions?.[p]).map((p) => [p, cur.predictions![p].pick])) : null,
        };
        return v;
      }
      if (viewer.role === 'tv') return { ...base, viewer: 'tv' } satisfies SpecTvView;
      const me = viewer.contestantId;
      const mine = chairVisible && cur ? cur.predictions?.[me] : undefined;
      const qmOn = isQm(st, me) && !!gT;
      const qq = qmOn && gT!.status !== 'done' ? (gT!.questions[gT!.index] ?? null) : null;
      return {
        ...base,
        viewer: 'player',
        me,
        myPrediction: mine ? { pick: mine.pick } : null,
        qm: qmOn ? { question: qq, questionNumber: qq ? gT!.index + 1 : null, usesDummy: gT!.usesDummy, reminder: content.hostReminder } : null,
      } satisfies SpecPlayerView;
    },
  };
}
