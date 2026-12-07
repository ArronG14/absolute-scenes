/**
 * Game 03 — Out of Order. Implements docs/games/03-out-of-order.md.
 * Per set: ready (preview) → open (cards enter, then 60 s arrange) → revealed (automatic:
 * chronological reveal + results). Host starts each set and advances manually.
 */
import { reject } from '../../errors';
import type { GameContext, GameModule } from '../types';
import { isPermutation, type OooContent, type OooEvent, type OooSet } from './content';

export const OOO_ID = 'out-of-order';

export interface OrderSub {
  order: string[];
  touched: boolean;
  locked: boolean;
  lockedAt: number | null;
  /** Latest acknowledged draft submitted automatically at the deadline. */
  autoSubmitted: boolean;
}

export interface OrderResult {
  positions: boolean[];
  correct: number;
  base: number;
  bonus: number;
  total: number;
}

export interface OooRun {
  sid: string;
  status: 'ready' | 'open' | 'revealed';
  startedAt: number | null;
  opensAt: number | null;
  deadline: number | null;
  closedAt: number | null;
  closeReason: 'allLocked' | 'timeout' | null;
  subs: Record<string, OrderSub>;
  results: Record<string, OrderResult>;
  revealedAt: number | null;
}

export interface OooState {
  cursor: number;
  run: OooRun | null;
}

/** Locked scoring: exact positions only. 0→0, 1→1, 2→2, 3→3+1, 5→5+5. (4 is impossible.) */
export function scoreOrder(order: string[], answer: string[], settings: OooContent['settings']): OrderResult {
  const positions = answer.map((id, i) => order[i] === id);
  const correct = positions.filter(Boolean).length;
  const base = correct * settings.basePointsPerCorrectPosition;
  const bonus = settings.bonusByCorrectCount[String(correct)] ?? 0;
  return { positions, correct, base, bonus, total: base + bonus };
}

interface Base {
  kind: 'ooo';
  gameTitle: string;
  instruction: string;
  number: number;
  total: number;
  complete: boolean;
  arrangeSeconds: number;
}

type PublicEvent = Pick<OooEvent, 'id' | 'label' | 'text'>;

export interface OooHostView extends Base {
  viewer: 'host';
  set: OooSet | null;
  run: OooRun | null;
  canAdvance: boolean;
  isLast: boolean;
}

export interface OooTvView extends Base {
  viewer: 'tv';
  events: PublicEvent[] | null;
  run: {
    sid: string;
    status: OooRun['status'];
    startedAt: number | null;
    opensAt: number | null;
    deadline: number | null;
    revealedAt: number | null;
    locked: Record<string, boolean>;
  } | null;
  /** Only after the reveal. */
  reveal: { answer: string[]; dates: Record<string, string>; results: Record<string, OrderResult> } | null;
}

export interface OooPlayerView extends Base {
  viewer: 'player';
  sid: string | null;
  status: OooRun['status'] | null;
  events: PublicEvent[] | null;
  opensAt: number | null;
  deadline: number | null;
  order: string[] | null;
  locked: boolean;
  reveal: { answer: string[]; dates: Record<string, string>; result: OrderResult | null; submitted: string[] | null } | null;
}

export type OooView = OooHostView | OooTvView | OooPlayerView;

export function createOutOfOrder(content: OooContent): GameModule<OooState> {
  const s = content.settings;
  const total = content.sets.length;
  const setById = (sid: string) => content.sets.find((x) => x.id === sid)!;
  const ids = (set: OooSet) => set.events.map((e) => e.id);

  function newRun(cursor: number, ctx: GameContext): OooRun | null {
    const set = content.sets[cursor];
    if (!set) return null;
    return {
      sid: set.id,
      status: 'ready',
      startedAt: null,
      opensAt: null,
      deadline: null,
      closedAt: null,
      closeReason: null,
      subs: Object.fromEntries(
        ctx.contestantIds.map((id) => [id, { order: ids(set), touched: false, locked: false, lockedAt: null, autoSubmitted: false }]),
      ),
      results: {},
      revealedAt: null,
    };
  }

  /** Atomic close: auto-submit drafts, score, award base + bonus separately, reveal. Once per set. */
  function closeAndReveal(run: OooRun, reason: OooRun['closeReason'], ctx: GameContext) {
    if (run.status !== 'open') return;
    const set = setById(run.sid);
    for (const [cid, sub] of Object.entries(run.subs)) {
      if (!sub.locked) {
        sub.locked = true;
        sub.lockedAt = ctx.now;
        sub.autoSubmitted = true;
      }
      const r = scoreOrder(sub.order, set.answer, s);
      run.results[cid] = r;
      if (r.base > 0) ctx.award(`${OOO_ID}:${run.sid}:${cid}:base`, cid, r.base, `Out of Order ${run.sid} — ${r.correct} correct`);
      if (r.bonus > 0) ctx.award(`${OOO_ID}:${run.sid}:${cid}:bonus`, cid, r.bonus, `Out of Order ${run.sid} — ${r.correct === 5 ? 'perfect timeline' : 'bonus'}`);
    }
    run.closedAt = ctx.now;
    run.closeReason = reason;
    run.status = 'revealed';
    run.revealedAt = ctx.now;
  }

  const requireRun = (state: OooState, sid: unknown) => {
    const run = state.run;
    if (!run) reject('No set is active');
    if (sid !== run.sid) reject('Stale action: that set is no longer active');
    return run;
  };

  return {
    id: OOO_ID,
    create: (ctx) => ({ cursor: 0, run: newRun(0, ctx) }),
    live: (st) => st.run?.status === 'open', // voting/answer window running
    isComplete: (state) => state.cursor >= total,

    tick(state, ctx) {
      const run = state.run;
      if (run?.status === 'open' && run.deadline !== null && ctx.now >= run.deadline) {
        closeAndReveal(run, 'timeout', ctx);
        return true;
      }
      return false;
    },

    host(state, action, ctx) {
      if (action.type === 'start') {
        const run = requireRun(state, action.sid);
        if (run.status !== 'ready') reject('Set already started');
        run.status = 'open';
        run.startedAt = ctx.now;
        run.opensAt = ctx.now + s.entranceMs;
        run.deadline = run.opensAt + s.arrangeSeconds * 1000;
        return;
      }
      if (action.type === 'next') {
        if (action.from !== state.cursor) reject('Stale action: already advanced');
        if (state.cursor >= total) reject('Game is already complete');
        if (state.run?.status !== 'revealed') reject('Wait for the reveal before moving on');
        state.cursor += 1;
        state.run = newRun(state.cursor, ctx);
        return;
      }
      reject(`Unknown action ${action.type}`);
    },

    player(state, cid, action, ctx) {
      const run = requireRun(state, action.sid);
      const sub = run.subs[cid];
      if (!sub) reject('Not a contestant in this set');
      if (run.status !== 'open') reject('This set is closed');
      if (run.opensAt === null || ctx.now < run.opensAt) reject('Wait for the countdown to start');
      if (sub.locked) reject('Timeline already locked in');
      const set = setById(run.sid);
      if (!isPermutation(action.order, ids(set))) reject('Invalid order: every event must appear exactly once');
      sub.order = [...(action.order as string[])];
      sub.touched = true;
      if (action.type === 'reorder') return { silent: true };
      if (action.type === 'lock') {
        sub.locked = true;
        sub.lockedAt = ctx.now;
        if (Object.values(run.subs).every((x) => x.locked)) closeAndReveal(run, 'allLocked', ctx);
        return;
      }
      reject(`Unknown action ${action.type}`);
    },

    view(state, viewer) {
      const run = state.run;
      const set = run ? setById(run.sid) : null;
      const base: Base = {
        kind: 'ooo',
        gameTitle: content.gameTitle,
        instruction: content.instruction,
        number: Math.min(state.cursor + 1, total),
        total,
        complete: state.cursor >= total,
        arrangeSeconds: s.arrangeSeconds,
      };
      const publicEvents = set ? set.events.map(({ id, label, text }) => ({ id, label, text })) : null;
      const revealed = run?.status === 'revealed';
      const dates = set ? Object.fromEntries(set.events.map((e) => [e.id, e.date])) : {};

      if (viewer.role === 'host') {
        const v: OooHostView = { ...base, viewer: 'host', set, run, canAdvance: revealed && state.cursor < total, isLast: state.cursor === total - 1 };
        return v;
      }
      if (viewer.role === 'tv') {
        const v: OooTvView = {
          ...base,
          viewer: 'tv',
          events: run && run.status !== 'ready' ? publicEvents : null,
          run: run
            ? {
                sid: run.sid,
                status: run.status,
                startedAt: run.startedAt,
                opensAt: run.opensAt,
                deadline: run.deadline,
                revealedAt: run.revealedAt,
                locked: Object.fromEntries(Object.entries(run.subs).map(([id, x]) => [id, x.locked])),
              }
            : null,
          reveal: revealed && set ? { answer: set.answer, dates, results: run!.results } : null,
        };
        return v;
      }
      const sub = run && viewer.role === 'player' ? run.subs[viewer.contestantId] : undefined;
      const v: OooPlayerView = {
        ...base,
        viewer: 'player',
        sid: run?.sid ?? null,
        status: run?.status ?? null,
        events: run && run.status !== 'ready' ? publicEvents : null,
        opensAt: run?.opensAt ?? null,
        deadline: run?.deadline ?? null,
        order: sub?.order ?? null,
        locked: !!sub?.locked,
        reveal:
          revealed && set && viewer.role === 'player'
            ? { answer: set.answer, dates, result: run!.results[viewer.contestantId] ?? null, submitted: sub?.order ?? null }
            : null,
      };
      return v;
    },
  };
}
