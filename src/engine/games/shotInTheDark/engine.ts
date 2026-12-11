/**
 * Game 04 — A Shot in the Dark. Implements docs/games/04-a-shot-in-the-dark.md.
 * Per question: ready (preview) → open (45 s guesses) → guesses (all guesses on TV,
 * answer hidden, held for banter) → results (host reveals answer; automatic scoring).
 */
import { reject } from '../../errors';
import type { GameContext, GameModule } from '../types';
import { parseGuess, type SitdContent, type SitdQuestion, type SitdSettings } from './content';

export const SITD_ID = 'shot-in-the-dark';

export type PrecisionTier = 'bullseye' | 'ridiculous' | 'impressive' | 'nice' | null;

export interface ShotResult {
  guess: number | null;
  absError: number | null;
  /** For display only — scoring uses exact integer comparisons. */
  pctError: number | null;
  rank: number | null;
  placement: number;
  precision: number;
  tier: PrecisionTier;
  total: number;
}

export interface GuessSub {
  draft: number | null;
  guess: number | null;
  locked: boolean;
  lockedAt: number | null;
  autoSubmitted: boolean;
}

export interface SitdRun {
  qid: string;
  status: 'ready' | 'open' | 'guesses' | 'results';
  startedAt: number | null;
  deadline: number | null;
  closedAt: number | null;
  closeReason: 'allLocked' | 'timeout' | null;
  subs: Record<string, GuessSub>;
  results: Record<string, ShotResult> | null;
  guessesAt: number | null;
  resultsAt: number | null;
}

export interface SitdState {
  cursor: number;
  run: SitdRun | null;
}

/** Tier identity is positional (1% / 3% / 5%), never keyed by a point value. */
const TIER_BY_INDEX: PrecisionTier[] = ['ridiculous', 'impressive', 'nice'];

/** Precision bonus, independent of rank, highest only. Exact integer maths (BigInt), inclusive thresholds. */
export function precisionFor(answer: number, guess: number, s: SitdSettings): { points: number; tier: PrecisionTier } {
  const err = BigInt(Math.abs(guess - answer));
  if (err <= BigInt(s.exactWindow)) return { points: s.exactPoints, tier: 'bullseye' };
  const a = BigInt(answer);
  for (const [i, t] of s.precisionTiers.entries()) {
    // err / answer × 100 ≤ maxPercent  ⇔  err × 100 ≤ maxPercent × answer   (maxPercent is an integer)
    if (err * 100n <= BigInt(t.maxPercent) * a) return { points: t.points, tier: TIER_BY_INDEX[i] ?? 'nice' };
  }
  return { points: 0, tier: null };
}

/**
 * Locked scoring. Rank valid guesses by absolute error (smallest first).
 * Proposed tie rule: equal errors share a placement and skip occupied ranks
 * (competition ranking: 1, 1, 3). Missing guesses score 0 and are not ranked.
 */
export function scoreShot(answer: number, guesses: Record<string, number | null>, s: SitdSettings): Record<string, ShotResult> {
  const errors = Object.fromEntries(Object.entries(guesses).map(([id, g]) => [id, g === null ? null : Math.abs(g - answer)]));
  const valid = Object.values(errors).filter((e): e is number => e !== null);
  const out: Record<string, ShotResult> = {};
  for (const [id, g] of Object.entries(guesses)) {
    const e = errors[id];
    if (g === null || e === null) {
      out[id] = { guess: null, absError: null, pctError: null, rank: null, placement: 0, precision: 0, tier: null, total: 0 };
      continue;
    }
    const rank = 1 + valid.filter((x) => x < e).length;
    const placement = s.placementPoints[rank - 1] ?? 0;
    const p = precisionFor(answer, g, s);
    out[id] = { guess: g, absError: e, pctError: (e / answer) * 100, rank, placement, precision: p.points, tier: p.tier, total: placement + p.points };
  }
  return out;
}

interface Base {
  kind: 'sitd';
  gameTitle: string;
  number: number;
  total: number;
  complete: boolean;
  guessSeconds: number;
}

export interface SitdHostView extends Base {
  viewer: 'host';
  question: SitdQuestion | null;
  run: SitdRun | null;
  canAdvance: boolean;
  isLast: boolean;
}

export interface SitdTvView extends Base {
  viewer: 'tv';
  question: { id: string; text: string; unit: string } | null;
  run: {
    qid: string;
    status: SitdRun['status'];
    startedAt: number | null;
    deadline: number | null;
    guessesAt: number | null;
    resultsAt: number | null;
    locked: Record<string, boolean>;
  } | null;
  /** From the guesses phase onwards. */
  guesses: Record<string, number | null> | null;
  /** Only once the host reveals the answer. */
  answer: number | null;
  results: Record<string, ShotResult> | null;
}

export interface SitdPlayerView extends Base {
  viewer: 'player';
  qid: string | null;
  question: { text: string; unit: string } | null;
  status: SitdRun['status'] | null;
  deadline: number | null;
  draft: number | null;
  guess: number | null;
  locked: boolean;
  answer: number | null;
  result: ShotResult | null;
}

export type SitdView = SitdHostView | SitdTvView | SitdPlayerView;

export function createShotInTheDark(content: SitdContent): GameModule<SitdState> {
  const s = content.settings;
  const total = content.questions.length;
  const qById = (qid: string) => content.questions.find((q) => q.id === qid)!;

  function newRun(cursor: number, ctx: GameContext): SitdRun | null {
    const q = content.questions[cursor];
    if (!q) return null;
    return {
      qid: q.id,
      status: 'ready',
      startedAt: null,
      deadline: null,
      closedAt: null,
      closeReason: null,
      subs: Object.fromEntries(ctx.contestantIds.map((id) => [id, { draft: null, guess: null, locked: false, lockedAt: null, autoSubmitted: false }])),
      results: null,
      guessesAt: null,
      resultsAt: null,
    };
  }

  /** Atomic close (all locked or deadline): latest valid acknowledged draft is submitted, else no guess. */
  function close(run: SitdRun, reason: SitdRun['closeReason'], now: number) {
    if (run.status !== 'open') return;
    for (const sub of Object.values(run.subs)) {
      if (!sub.locked) {
        sub.guess = sub.draft;
        sub.locked = sub.draft !== null;
        sub.lockedAt = now;
        sub.autoSubmitted = sub.draft !== null;
      }
    }
    run.status = 'guesses';
    run.closedAt = now;
    run.closeReason = reason;
    run.guessesAt = now;
  }

  const requireRun = (state: SitdState, qid: unknown) => {
    const run = state.run;
    if (!run) reject('No question is active');
    if (qid !== run.qid) reject('Stale action: that question is no longer active');
    return run;
  };

  return {
    id: SITD_ID,
    create: (ctx) => ({ cursor: 0, run: newRun(0, ctx) }),
    live: (st) => st.run?.status === 'open', // voting/answer window running
    isComplete: (state) => state.cursor >= total,

    tick(state, ctx) {
      const run = state.run;
      if (run?.status === 'open' && run.deadline !== null && ctx.now >= run.deadline) {
        close(run, 'timeout', ctx.now);
        return true;
      }
      return false;
    },

    host(state, action, ctx) {
      if (action.type === 'start') {
        const run = requireRun(state, action.qid);
        if (run.status !== 'ready') reject('Question already started');
        run.status = 'open';
        run.startedAt = ctx.now;
        run.deadline = ctx.now + s.guessSeconds * 1000;
        return;
      }
      if (action.type === 'revealAnswer') {
        const run = requireRun(state, action.qid);
        if (run.status !== 'guesses') reject(run.status === 'results' ? 'Answer already revealed' : 'Wait for the guesses to close');
        const q = qById(run.qid);
        const results = scoreShot(q.answer, Object.fromEntries(Object.entries(run.subs).map(([id, x]) => [id, x.guess])), s);
        for (const [cid, r] of Object.entries(results)) {
          if (r.placement > 0) ctx.award(`${SITD_ID}:${run.qid}:${cid}:placement`, cid, r.placement, `Shot in the Dark ${run.qid} — placement #${r.rank}`);
          if (r.precision > 0) ctx.award(`${SITD_ID}:${run.qid}:${cid}:precision`, cid, r.precision, `Shot in the Dark ${run.qid} — ${r.tier}`);
        }
        run.results = results;
        run.status = 'results';
        run.resultsAt = ctx.now;
        return;
      }
      if (action.type === 'next') {
        if (action.from !== state.cursor) reject('Stale action: already advanced');
        if (state.cursor >= total) reject('Game is already complete');
        if (state.run?.status !== 'results') reject('Reveal the answer before moving on');
        state.cursor += 1;
        state.run = newRun(state.cursor, ctx);
        return;
      }
      reject(`Unknown action ${action.type}`);
    },

    player(state, cid, action, ctx) {
      const run = requireRun(state, action.qid);
      const sub = run.subs[cid];
      if (!sub) reject('Not a contestant in this question');
      if (run.status !== 'open') reject('Guesses are closed');
      if (sub.locked) reject('Guess already locked in');
      const value = parseGuess(action.value);
      if (value === null) reject('Enter a whole number (0 or more)');
      if (action.type === 'draft') {
        sub.draft = value;
        return { silent: true };
      }
      if (action.type === 'lock') {
        sub.draft = value;
        sub.guess = value;
        sub.locked = true;
        sub.lockedAt = ctx.now;
        if (Object.values(run.subs).every((x) => x.locked)) close(run, 'allLocked', ctx.now);
        return;
      }
      reject(`Unknown action ${action.type}`);
    },

    view(state, viewer) {
      const run = state.run;
      const q = run ? qById(run.qid) : null;
      const base: Base = {
        kind: 'sitd',
        gameTitle: content.gameTitle,
        number: Math.min(state.cursor + 1, total),
        total,
        complete: state.cursor >= total,
        guessSeconds: s.guessSeconds,
      };
      const showGuesses = run?.status === 'guesses' || run?.status === 'results';
      const showAnswer = run?.status === 'results';

      if (viewer.role === 'host') {
        const v: SitdHostView = { ...base, viewer: 'host', question: q, run, canAdvance: showAnswer && state.cursor < total, isLast: state.cursor === total - 1 };
        return v;
      }
      if (viewer.role === 'tv') {
        const v: SitdTvView = {
          ...base,
          viewer: 'tv',
          question: q && run!.status !== 'ready' ? { id: q.id, text: q.text, unit: q.unit } : null,
          run: run
            ? {
                qid: run.qid,
                status: run.status,
                startedAt: run.startedAt,
                deadline: run.deadline,
                guessesAt: run.guessesAt,
                resultsAt: run.resultsAt,
                locked: Object.fromEntries(Object.entries(run.subs).map(([id, x]) => [id, x.locked])),
              }
            : null,
          guesses: showGuesses ? Object.fromEntries(Object.entries(run!.subs).map(([id, x]) => [id, x.guess])) : null,
          answer: showAnswer ? q!.answer : null,
          results: showAnswer ? run!.results : null,
        };
        return v;
      }
      const sub = run && viewer.role === 'player' ? run.subs[viewer.contestantId] : undefined;
      const v: SitdPlayerView = {
        ...base,
        viewer: 'player',
        qid: run?.qid ?? null,
        question: q && run!.status !== 'ready' ? { text: q.text, unit: q.unit } : null,
        status: run?.status ?? null,
        deadline: run?.deadline ?? null,
        draft: sub?.draft ?? null,
        guess: sub?.guess ?? null,
        locked: !!sub?.locked,
        answer: showAnswer ? q!.answer : null,
        result: showAnswer && viewer.role === 'player' ? (run!.results?.[viewer.contestantId] ?? null) : null,
      };
      return v;
    },
  };
}
