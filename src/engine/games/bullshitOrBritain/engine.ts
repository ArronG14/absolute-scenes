/**
 * Game 02 — Bullshit or Britain. Implements docs/games/02-bullshit-or-britain.md.
 * Lifecycle per headline: ready → open (word reveal, then 30 s voting) → revealed (automatic).
 * The host activates the first headline; "next" advances AND starts the following headline.
 */
import { reject } from '../../errors';
import {
  allLocked,
  closeSelections,
  emptySelections,
  lockSelection,
  selectOption,
  type SelectionSub,
} from '../../mechanics/selection';
import { completeReveal, createReveal, revealEndsAt, startReveal, type RevealTimeline } from '../../../shared/reveal';
import type { GameContext, GameModule } from '../types';
import { VERDICTS, type BobContent, type BobHeadline, type Verdict } from './content';

export const BOB_ID = 'bullshit-or-britain';

export interface BobRun {
  hid: string;
  status: 'ready' | 'open' | 'revealed';
  reveal: RevealTimeline;
  opensAt: number | null;
  deadline: number | null;
  openNotified: boolean;
  closedAt: number | null;
  closeReason: 'allLocked' | 'timeout' | null;
  subs: Record<string, SelectionSub>;
  awarded: Record<string, number>;
  revealedAt: number | null;
}

export interface BobState {
  cursor: number;
  run: BobRun | null;
}

interface BaseView {
  kind: 'bob';
  gameTitle: string;
  number: number;
  total: number;
  complete: boolean;
  points: number;
  votingSeconds: number;
}

export interface BobHostView extends BaseView {
  viewer: 'host';
  headline: (BobHeadline & { pointsValue: number }) | null;
  run: BobRun | null;
  canAdvance: boolean;
  isLast: boolean;
}

export interface BobTvView extends BaseView {
  viewer: 'tv';
  headline: string | null;
  run: {
    hid: string;
    status: BobRun['status'];
    reveal: RevealTimeline;
    opensAt: number | null;
    deadline: number | null;
    revealedAt: number | null;
    locked: Record<string, boolean>;
  } | null;
  /** Only after the reveal. */
  result: {
    answer: Verdict;
    winners: { contestantId: string; points: number }[];
    explanation: string;
    attribution: BobHeadline['attribution'];
  } | null;
}

export interface BobPlayerView extends BaseView {
  viewer: 'player';
  hid: string | null;
  headline: string | null;
  reveal: RevealTimeline | null;
  status: BobRun['status'] | null;
  opensAt: number | null;
  deadline: number | null;
  selection: string | null;
  locked: boolean;
  result: { answer: Verdict; correct: boolean; points: number; yourAnswer: string | null } | null;
}

export type BobView = BobHostView | BobTvView | BobPlayerView;

export function createBullshitOrBritain(content: BobContent): GameModule<BobState> {
  const s = content.settings;
  const total = content.headlines.length;
  const pointsFor = (h: BobHeadline) => h.points ?? s.defaultPoints;

  function newRun(cursor: number, ctx: GameContext): BobRun | null {
    const h = content.headlines[cursor];
    if (!h) return null;
    return {
      hid: h.id,
      status: 'ready',
      reveal: createReveal(h.headline, s.revealMsPerWord),
      opensAt: null,
      deadline: null,
      openNotified: false,
      closedAt: null,
      closeReason: null,
      subs: emptySelections(ctx.contestantIds),
      awarded: {},
      revealedAt: null,
    };
  }

  function start(run: BobRun, now: number) {
    run.status = 'open';
    run.reveal = startReveal(run.reveal, now);
    // Voting stays disabled until the headline animation finishes (plus one beat).
    run.opensAt = (revealEndsAt(run.reveal) ?? now) + run.reveal.msPerWord;
    run.deadline = run.opensAt + s.votingSeconds * 1000;
  }

  /** Atomic close → grade → award → reveal. Runs at most once per headline (status guard). */
  function closeAndReveal(run: BobRun, reason: BobRun['closeReason'], ctx: GameContext) {
    if (run.status !== 'open') return;
    const h = content.headlines.find((x) => x.id === run.hid)!;
    closeSelections(run.subs, h.answer, s.autoLockSelectionOnTimeout, ctx.now);
    run.closedAt = ctx.now;
    run.closeReason = reason;
    run.reveal = completeReveal(run.reveal);
    const pts = pointsFor(h);
    for (const [cid, sub] of Object.entries(run.subs)) {
      if (sub.correct && ctx.award(`${BOB_ID}:${run.hid}:${cid}`, cid, pts, `Bullshit or Britain ${run.hid}`)) {
        run.awarded[cid] = pts;
      }
      if (sub.selection !== null) ctx.track(`${run.hid}:${cid}`, cid, sub.correct ? 'correct' : 'incorrect');
    }
    run.status = 'revealed';
    run.revealedAt = ctx.now;
  }

  const requireRun = (state: BobState, hid: unknown): BobRun => {
    const run = state.run;
    if (!run) reject('No headline is active');
    if (hid !== run.hid) reject('Stale action: that headline is no longer active');
    return run;
  };

  return {
    id: BOB_ID,
    create(ctx) {
      return { cursor: 0, run: newRun(0, ctx) };
    },
    live: (st) => st.run?.status === 'open', // voting/answer window running
    isComplete: (state) => state.cursor >= total,

    tick(state, ctx) {
      const run = state.run;
      if (!run || run.status !== 'open') return false;
      if (run.deadline !== null && ctx.now >= run.deadline) {
        closeAndReveal(run, 'timeout', ctx);
        return true;
      }
      if (!run.openNotified && run.opensAt !== null && ctx.now >= run.opensAt) {
        run.openNotified = true;
        return true;
      }
      return false;
    },

    host(state, action, ctx) {
      if (action.type === 'start') {
        const run = requireRun(state, action.hid);
        if (run.status !== 'ready') reject('Headline already started');
        start(run, ctx.now);
        return;
      }
      if (action.type === 'next') {
        if (action.from !== state.cursor) reject('Stale action: already advanced');
        if (state.cursor >= total) reject('Game is already complete');
        if (state.run?.status !== 'revealed') reject('Wait for the verdict before moving on');
        state.cursor += 1;
        state.run = newRun(state.cursor, ctx);
        if (state.run) start(state.run, ctx.now); // advancing activates the next headline
        return;
      }
      reject(`Unknown action ${action.type}`);
    },

    player(state, cid, action, ctx) {
      const run = requireRun(state, action.hid);
      if (run.status !== 'open') reject('Voting is closed');
      if (run.opensAt === null || ctx.now < run.opensAt) reject('Voting opens when the headline is finished');
      if (action.type === 'select') {
        selectOption(run.subs[cid], action.option, VERDICTS);
        return;
      }
      if (action.type === 'lock') {
        lockSelection(run.subs[cid], action.option, VERDICTS, ctx.now);
        if (allLocked(run.subs)) closeAndReveal(run, 'allLocked', ctx);
        return;
      }
      reject(`Unknown action ${action.type}`);
    },

    view(state, viewer, ctx) {
      const run = state.run;
      const h = run ? content.headlines.find((x) => x.id === run.hid)! : null;
      const base: BaseView = {
        kind: 'bob',
        gameTitle: content.gameTitle,
        number: Math.min(state.cursor + 1, total),
        total,
        complete: state.cursor >= total,
        points: h ? pointsFor(h) : s.defaultPoints,
        votingSeconds: s.votingSeconds,
      };
      const revealed = run?.status === 'revealed';

      if (viewer.role === 'host') {
        const v: BobHostView = {
          ...base,
          viewer: 'host',
          headline: h ? { ...h, pointsValue: pointsFor(h) } : null,
          run,
          canAdvance: revealed && state.cursor < total,
          isLast: state.cursor === total - 1,
        };
        return v;
      }
      if (viewer.role === 'tv') {
        const v: BobTvView = {
          ...base,
          viewer: 'tv',
          headline: h?.headline ?? null,
          run: run
            ? {
                hid: run.hid,
                status: run.status,
                reveal: run.reveal,
                opensAt: run.opensAt,
                deadline: run.deadline,
                revealedAt: run.revealedAt,
                locked: Object.fromEntries(Object.entries(run.subs).map(([id, x]) => [id, x.locked])),
              }
            : null,
          result:
            revealed && h
              ? {
                  answer: h.answer,
                  winners: ctx.contestantIds.filter((id) => run!.subs[id]?.correct).map((id) => ({ contestantId: id, points: run!.awarded[id] ?? 0 })),
                  explanation: h.explanation,
                  attribution: h.answer === 'britain' ? h.attribution : null,
                }
              : null,
        };
        return v;
      }
      const sub = run && viewer.role === 'player' ? run.subs[viewer.contestantId] : undefined;
      const v: BobPlayerView = {
        ...base,
        viewer: 'player',
        hid: run?.hid ?? null,
        headline: run && run.status !== 'ready' ? h!.headline : null,
        reveal: run && run.status !== 'ready' ? run.reveal : null,
        status: run?.status ?? null,
        opensAt: run?.opensAt ?? null,
        deadline: run?.deadline ?? null,
        selection: sub?.selection ?? null,
        locked: !!sub?.locked,
        result:
          revealed && h && sub && viewer.role === 'player'
            ? { answer: h.answer, correct: !!sub.correct, points: run!.awarded[viewer.contestantId] ?? 0, yourAnswer: sub.locked ? sub.selection : null }
            : null,
      };
      return v;
    },
  };
}
