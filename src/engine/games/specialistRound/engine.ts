/**
 * Game 07 — The Specialist Round. Implements docs/games/07-specialist-round.md.
 *
 * Four individual 120-second turns (three contestants + a guest). The host
 * picks who's next, previews their first question, starts the clock, and
 * judges Correct / Incorrect / Pass — each judgement immediately advances.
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
}

export interface SpecState {
  participants: SpecParticipant[];
  turns: Record<string, SpecTurn>;
  current: string | null;
  leaderboard: boolean;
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
  points: number;
}

/** Performance titles, evaluated in descending priority (locked). */
export function performanceTitle(correct: number, incorrect: number): string {
  if (correct >= 25 && incorrect <= 2) return 'MASTER SPECIALIST';
  if (correct >= 18 && incorrect <= 2) return 'SPECIALIST';
  if (correct >= 15) return 'SUPERFAN';
  if (correct >= 10) return 'DEDICATED FAN';
  if (correct >= 5) return 'CASUAL VIEWER';
  return 'QUESTIONABLE SPECIALISM';
}

export function summarise(history: SpecTurn['history'], total: number): TurnSummary {
  const correct = history.filter((h) => h.result === 'correct').length;
  const incorrect = history.filter((h) => h.result === 'incorrect').length;
  const passed = history.filter((h) => h.result === 'pass').length;
  const answered = correct + incorrect;
  const achievements: TurnSummary['achievements'] = [];
  // Clean Sweep supersedes the Perfect Round celebration (it's listed first).
  if (correct === total) achievements.push('CLEAN SWEEP');
  if (correct >= 1 && incorrect === 0) achievements.push('PERFECT ROUND');
  return {
    correct,
    incorrect,
    passed,
    resolved: history.length,
    accuracy: answered ? Math.round((correct / answered) * 100) : null,
    title: performanceTitle(correct, incorrect),
    achievements,
    points: correct, // cosmetic titles/achievements never add points
  };
}

/** Descending by score; tied scores share a rank (1, 1, 3). */
export function rankRows<T extends { score: number }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.score - a.score);
  return sorted.map((r) => ({ ...r, rank: 1 + sorted.filter((x) => x.score > r.score).length }));
}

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
}

interface Base {
  kind: 'spec';
  gameTitle: string;
  turnSeconds: number;
  total: number;
  participants: (SpecParticipant & { done: boolean; summary: TurnSummary | null })[];
  current: string | null;
  turn: PublicTurn | null;
  leaderboard: { pid: string; name: string; colour: string; subject: string; guest: boolean; score: number; rank: number; title: string }[] | null;
  allDone: boolean;
  complete: boolean;
  /** Step key so the TV wipes between turns. */
  number: number;
}

export interface SpecHostView extends Base {
  viewer: 'host';
  question: SpecQuestion | null;
  questionNumber: number | null;
  usesDummy: boolean;
  bankStatus: Record<string, string>;
  hostReminder: string;
  canAssign: boolean;
}
export interface SpecTvView extends Base {
  viewer: 'tv';
}
export interface SpecPlayerView extends Base {
  viewer: 'player';
  me: string;
}
export type SpecView = SpecHostView | SpecTvView | SpecPlayerView;

// ---------------------------------------------------------------- module

export function createSpecialistRound(content: SpecContent, getPrivateGuestBank: () => SpecQuestion[] | null = () => null): GameModule<SpecState> {
  const s = content.settings;
  const total = s.questionsPerTurn;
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
    const used = new Set(ctx.contestants.map((c) => c.colour));
    const colour = !used.has(s.guest.preferredColour) ? s.guest.preferredColour : (CONTESTANT_COLOURS.find((c) => !used.has(c.id))?.id ?? s.guest.preferredColour);
    out.push({ id: GUEST_ID, name: s.guest.name, colour, guest: true, bankId: s.guest.bankId, subject: s.guest.subject });
    return out;
  }

  const anyStarted = (st: SpecState) => Object.values(st.turns).some((t) => t.status !== 'preview');
  const expired = (t: SpecTurn, now: number) => t.status === 'active' && t.deadline !== null && now >= t.deadline;

  function requireTurn(st: SpecState, pid: unknown): SpecTurn {
    if (typeof pid !== 'string' || pid !== st.current) reject('Stale action: that participant is not in the chair');
    const t = st.turns[pid];
    if (!t) reject('No turn in progress');
    return t;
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
      summary: summarise(t.history, total),
    };
  }

  return {
    id: SPEC_ID,
    create: (ctx) => ({ participants: participantsFor(ctx), turns: {}, current: null, leaderboard: false }),
    isComplete: (st) => st.leaderboard,
    tick: () => false, // expiry is derived from the absolute deadline

    host(st, action, ctx) {
      const now = ctx.now;
      switch (action.type) {
        case 'assign': {
          // Swap specialist subjects between two main contestants, before any turn has started.
          if (anyStarted(st)) reject('Subjects are locked once the first turn has started');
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
          for (const t of Object.values(st.turns)) if (t.status === 'preview') delete st.turns[t.pid];
          if (st.current && !st.turns[st.current]) st.current = null;
          return;
        }
        case 'select': {
          if (st.leaderboard) reject('The round is over');
          const cur = st.current ? st.turns[st.current] : null;
          if (cur && cur.status !== 'preview') reject('Finish the current turn first');
          const p = st.participants.find((x) => x.id === action.pid);
          if (!p) reject('Unknown participant');
          if (st.turns[p.id]?.status === 'done') reject(`${p.name} has already had their turn`);
          if (cur) delete st.turns[cur.pid];
          let questions: SpecQuestion[];
          let usesDummy = false;
          if (p.guest) {
            // Rehearsal always uses dummy content; the live show uses the private bank if imported.
            const priv = ctx.rehearsal ? null : getPrivateGuestBank();
            questions = priv ?? content.dummyGuestBank.questions;
            usesDummy = !priv;
          } else questions = bankById(p.bankId)!.questions;
          st.turns[p.id] = { pid: p.id, bankId: p.bankId, status: 'preview', questions: structuredClone(questions), usesDummy, startedAt: null, deadline: null, index: 0, history: [], endReason: null, finishedAt: null, remainingMs: null };
          st.current = p.id;
          return;
        }
        case 'cancelSelect': {
          const t = requireTurn(st, action.pid);
          if (t.status !== 'preview') reject('The turn has already started');
          delete st.turns[t.pid];
          st.current = null;
          return;
        }
        case 'startTurn': {
          const t = requireTurn(st, action.pid);
          if (t.status !== 'preview') reject('Turn already started');
          t.status = 'active';
          t.startedAt = now;
          t.deadline = now + s.turnSeconds * 1000;
          return;
        }
        case 'judge': {
          const t = requireTurn(st, action.pid);
          const result = action.result as Judgement;
          if (!['correct', 'incorrect', 'pass'].includes(result)) reject('Unknown judgement');
          if (t.status !== 'active') reject('The turn is not running');
          if (action.index !== t.index) reject('Stale action: that question has already been judged');
          const q = t.questions[t.index];
          const p = st.participants.find((x) => x.id === t.pid)!;
          const late = expired(t, now); // atomic: decided here, when the judgement is processed
          t.history.push({ qid: q.id, index: t.index, result, at: now, afterExpiry: late });
          // Exactly once per accepted judgement; the guest never enters the show ledger.
          if (result === 'correct' && !p.guest) ctx.award(`${SPEC_ID}:${t.pid}:${q.id}`, t.pid, 1, `Specialist Round — ${p.subject}`);
          const label = `Q${t.index + 1} marked ${result === 'pass' ? 'pass' : result}`;
          if (late) {
            t.status = 'done';
            t.endReason = 'time';
            t.finishedAt = now;
            return { undoLabel: `${label} (final question)` };
          }
          t.index += 1;
          if (t.index >= t.questions.length) {
            t.status = 'done';
            t.endReason = 'exhausted';
            t.finishedAt = now;
            t.remainingMs = Math.max(0, (t.deadline ?? now) - now); // clock stops
          }
          return { undoLabel: label };
        }
        case 'finishNoFinal': {
          const t = requireTurn(st, action.pid);
          if (!expired(t, now)) reject('Time has not run out');
          t.status = 'done';
          t.endReason = 'time';
          t.finishedAt = now;
          return { undoLabel: 'Finished without a final answer' };
        }
        case 'nextParticipant': {
          const t = requireTurn(st, action.pid);
          if (t.status !== 'done') reject('This turn is still in progress');
          st.current = null;
          return;
        }
        case 'showLeaderboard': {
          if (st.current) reject('Finish the current turn first');
          if (!st.participants.every((p) => st.turns[p.id]?.status === 'done')) reject('Everyone needs a turn first');
          st.leaderboard = true;
          return;
        }
      }
      reject(`Unknown action ${action.type}`);
    },

    player() {
      reject('Phones are passive in the Specialist Round');
    },

    view(st, viewer, ctx) {
      const cur = st.current ? st.turns[st.current] : null;
      const allDone = st.participants.every((p) => st.turns[p.id]?.status === 'done');
      const participants = st.participants.map((p) => {
        const t = st.turns[p.id];
        return { ...p, done: t?.status === 'done', summary: t?.status === 'done' ? summarise(t.history, total) : null };
      });
      const leaderboard = st.leaderboard
        ? rankRows(participants.map((p) => ({ pid: p.id, name: p.name, colour: p.colour, subject: p.subject, guest: p.guest, score: p.summary?.correct ?? 0, title: p.summary?.title ?? '' })))
        : null;
      const base: Base = {
        kind: 'spec',
        gameTitle: content.gameTitle,
        turnSeconds: s.turnSeconds,
        total,
        participants,
        current: st.current,
        turn: cur ? publicTurn(cur) : null,
        leaderboard,
        allDone,
        complete: st.leaderboard,
        number: Object.values(st.turns).filter((t) => t.status !== 'preview').length * 10 + (cur?.status === 'done' ? 1 : 0) + (st.current ? 2 : 0),
      };
      if (viewer.role === 'host') {
        const q = cur && cur.status !== 'done' ? (cur.questions[cur.index] ?? null) : null;
        const v: SpecHostView = {
          ...base,
          viewer: 'host',
          question: q,
          questionNumber: q ? cur!.index + 1 : null,
          usesDummy: !!cur?.usesDummy,
          bankStatus: Object.fromEntries(content.banks.map((b) => [b.id, b.contentStatus])),
          hostReminder: content.hostReminder,
          canAssign: !anyStarted(st),
        };
        void ctx;
        return v;
      }
      if (viewer.role === 'tv') return { ...base, viewer: 'tv' } satisfies SpecTvView;
      return { ...base, viewer: 'player', me: viewer.contestantId } satisfies SpecPlayerView;
    },
  };
}
