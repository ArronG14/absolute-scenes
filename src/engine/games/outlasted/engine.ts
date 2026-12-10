/**
 * Outlasted — implements docs/games/11-outlasted.md.
 *
 * Four independent heats. Every heat: all three contestants back in, then up to eight regular
 * categories (2 Easy, 2 Medium, 2 Hard, 2 Brutal), then Sudden Death 50/50s until one remains.
 * Everyone alive AND the Host answer privately; anyone who says the same thing as the Host is out.
 *
 * Flow (one button at a time): answers lock → Reveal (contestants, then the Host, then SAFE/OUT —
 * automatic, provisional) → optional one-tap SAFE/OUT toggles → Next commits: +5 per regular
 * survivor, eliminations, and the next step (next category, Sudden Death, or the heat winner:
 * +20, or +10 once the heat has had a TOTAL WIPEOUT). A wipeout restores only those who entered
 * that category and goes straight to Sudden Death (never back to regular categories).
 *
 * Privacy: answers exist only in the state; views show lock flags until the reveal (the Host sees
 * his own answer, a phone sees its own). Category choice is random, persisted and never reused in
 * the round (Sudden Death pairs reshuffle when exhausted). Scoring via ctx.award (exactly once;
 * Next is undoable).
 */
import { reject } from '../../errors';
import type { GameContext, GameModule } from '../types';
import { OL_TIERS, type OlCategory, type OlContent, type OlTier } from './content';
import { isAnswer, resolve, sameAnswer } from './match';

export const OL_ID = 'outlasted';
/** Reveal choreography (TV): contestants at 0, the Host at 1.6 s, SAFE/OUT at 2.3 s; settled by 3.4 s. */
export const OL_REVEAL = { hostAt: 1600, verdictAt: 2300, doneAt: 3400 } as const;

export type Verdict = 'safe' | 'out';

export interface OlSub {
  text: string | null;
  option: 0 | 1 | null;
  at: number;
}

export interface OlRound {
  n: number;
  heat: number;
  /** 0–7 regular (two per tier), 8+ Sudden Death. */
  step: number;
  kind: 'regular' | 'sudden';
  tier: OlTier | 'sudden';
  categoryId: string;
  text: string;
  options: [string, string] | null;
  /** Alive when the category opened: the only people it can eliminate or restore. */
  players: string[];
  openedAt: number;
  answers: Record<string, OlSub>;
  host: OlSub | null;
  revealedAt: number | null;
  auto: Record<string, Verdict> | null;
  outcome: Record<string, Verdict> | null;
  committedAt: number | null;
}

export interface OlHeat {
  n: number;
  alive: string[];
  /** A total wipeout happened in this heat: the victory bonus is reduced for the rest of it. */
  wipeout: boolean;
  wipeoutAt: number | null;
  suddenAt: number | null;
  winner: string | null;
  wonAt: number | null;
  bonus: number | null;
}

export interface OlState {
  stage: 'round' | 'heatWon';
  heat: OlHeat;
  round: OlRound;
  /** Regular category ids used this round (never reused). */
  used: string[];
  /** Sudden Death pair ids used since the deck was last reshuffled. */
  sdUsed: string[];
  lastPair: string | null;
  results: { heat: number; winner: string; bonus: number; wipeout: boolean }[];
  complete: boolean;
  seq: number;
}

// ---------------------------------------------------------------- views

export interface OlPublicRound {
  n: number;
  heat: number;
  step: number;
  kind: OlRound['kind'];
  tier: OlRound['tier'];
  categoryId: string;
  text: string;
  options: [string, string] | null;
  players: string[];
  openedAt: number;
  locked: Record<string, boolean>;
  hostLocked: boolean;
  revealedAt: number | null;
  /** Only once revealed. */
  answers: Record<string, string> | null;
  hostAnswer: string | null;
  outcome: Record<string, Verdict> | null;
  committed: boolean;
}

interface Base {
  kind: 'ol';
  gameTitle: string;
  stage: OlState['stage'];
  complete: boolean;
  heats: number;
  heat: OlHeat & { reduced: boolean };
  round: OlPublicRound;
  results: OlState['results'];
  settings: OlContent['settings'];
  /** Step key for scene changes. */
  number: number;
}

export interface OlHostView extends Base {
  viewer: 'host';
  /** The Host's own answer before the reveal. */
  myAnswer: string | null;
  /** After the reveal: answers a finite category doesn't recognise (a hint for the toggles; never automatic). */
  unknown: string[];
  hostUnknown: boolean;
  /** Example answers (rehearsal "random answer", simulated seats). */
  suggestions: string[];
  rehearsal: boolean;
}
export interface OlTvView extends Base {
  viewer: 'tv';
}
export interface OlPlayerView extends Base {
  viewer: 'player';
  me: string;
  myAnswer: string | null;
  /** Still in the heat (or entered the current category). */
  inRound: boolean;
}
export type OlView = OlHostView | OlTvView | OlPlayerView;

// ---------------------------------------------------------------- module

const shown = (r: OlRound, s: OlSub | null | undefined) => (!s ? null : r.options ? r.options[s.option ?? 0] : s.text);

export function createOutlasted(content: OlContent): GameModule<OlState> {
  const s = content.settings;
  const byId = new Map<string, OlCategory>();
  for (const t of OL_TIERS) for (const c of content.tiers[t]) byId.set(c.id, c);
  const tierOf = (step: number): OlTier => OL_TIERS[Math.min(OL_TIERS.length - 1, Math.floor(step / s.perTier))];
  const regularSteps = OL_TIERS.length * s.perTier;

  function draw(st: OlState, step: number, players: string[], ctx: GameContext): OlRound {
    const base = { n: ++st.seq, heat: st.heat.n, step, players: [...players], openedAt: ctx.now, answers: {}, host: null, revealedAt: null, auto: null, outcome: null, committedAt: null };
    if (step < regularSteps) {
      const tier = tierOf(step);
      const pool = content.tiers[tier].filter((c) => !st.used.includes(c.id));
      if (!pool.length) reject(`No ${tier} categories left`);
      const cat = pool[Math.min(pool.length - 1, Math.floor(ctx.random() * pool.length))];
      st.used.push(cat.id);
      return { ...base, kind: 'regular', tier, categoryId: cat.id, text: cat.text, options: null };
    }
    let pool = content.suddenDeath.filter((p) => !st.sdUsed.includes(p.id));
    if (!pool.length) {
      st.sdUsed = [];
      pool = content.suddenDeath.filter((p) => p.id !== st.lastPair);
    }
    const pair = pool[Math.min(pool.length - 1, Math.floor(ctx.random() * pool.length))];
    st.sdUsed.push(pair.id);
    st.lastPair = pair.id;
    return { ...base, kind: 'sudden', tier: 'sudden', categoryId: pair.id, text: `${pair.options[0]} or ${pair.options[1]}?`, options: [...pair.options] as [string, string] };
  }

  const freshHeat = (n: number, players: string[]): OlHeat => ({ n, alive: [...players], wipeout: false, wipeoutAt: null, suddenAt: null, winner: null, wonAt: null, bonus: null });

  function requireRound(st: OlState, n: unknown): OlRound {
    if (st.complete) reject('Outlasted is over');
    if (st.stage !== 'round') reject('The heat is over — next heat');
    if (n !== st.round.n) reject('Stale action: that category has moved on');
    return st.round;
  }

  function parseSub(r: OlRound, action: { text?: unknown; option?: unknown }, now: number): OlSub {
    if (r.options) {
      if (action.option !== 0 && action.option !== 1) reject('Pick one of the two');
      return { text: null, option: action.option, at: now };
    }
    if (typeof action.text !== 'string') reject('Type an answer');
    const text = action.text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!text) reject('Type an answer');
    if (!isAnswer(byId.get(r.categoryId)!, text)) reject('That isn’t an answer yet');
    return { text, option: null, at: now };
  }

  const allIn = (r: OlRound) => !!r.host && r.players.every((p) => r.answers[p]);

  function judge(r: OlRound): Record<string, Verdict> {
    const out: Record<string, Verdict> = {};
    const cat = byId.get(r.categoryId);
    for (const p of r.players) {
      const a = r.answers[p];
      const same = r.options ? a.option === r.host!.option : sameAnswer(cat!, a.text!, r.host!.text!);
      out[p] = same ? 'out' : 'safe';
    }
    return out;
  }

  return {
    id: OL_ID,
    create(ctx) {
      const st: OlState = { stage: 'round', heat: freshHeat(1, ctx.contestantIds), round: null as unknown as OlRound, used: [], sdUsed: [], lastPair: null, results: [], complete: false, seq: 0 };
      // The first category is on screen the moment the Host starts the game.
      st.round = draw(st, 0, ctx.contestantIds, ctx);
      return st;
    },
    // Private answers being written, and the short signature reveal, are never interrupted.
    live: (st, now) => st.stage === 'round' && !st.complete && (st.round.revealedAt === null || now < st.round.revealedAt + OL_REVEAL.doneAt),
    needsClearTv: (action) => ['reveal', 'next', 'nextHeat'].includes(action.type),
    isComplete: (st) => st.complete,
    tick: () => false,

    host(st, action, ctx) {
      const now = ctx.now;
      switch (action.type) {
        case 'hostAnswer': {
          const r = requireRound(st, action.n);
          if (r.revealedAt !== null) reject('Already revealed');
          if (r.host) reject('Your answer is locked');
          r.host = parseSub(r, action as { text?: unknown; option?: unknown }, now);
          return;
        }
        case 'hostRandom': {
          // Rehearsal aid: the Host's answer drawn for him (simulated seats rehearse without typing).
          if (!ctx.rehearsal) reject('Rehearsal only');
          const r = requireRound(st, action.n);
          if (r.revealedAt !== null || r.host) reject('Your answer is locked');
          if (r.options) r.host = { text: null, option: ctx.random() < 0.5 ? 0 : 1, at: now };
          else {
            const list = byId.get(r.categoryId)!.answers;
            r.host = { text: list[Math.floor(ctx.random() * list.length)].answer, option: null, at: now };
          }
          return;
        }
        case 'clearAnswer': {
          // Recovery: a phone (or the Host) locked something by mistake / a glitch — that one answer re-opens.
          const r = requireRound(st, action.n);
          if (r.revealedAt !== null) reject('Already revealed — use the SAFE/OUT toggle or replay the category');
          if (action.pid === 'host') r.host = null;
          else {
            const pid = String(action.pid);
            if (!r.answers[pid]) reject('Nothing to clear');
            delete r.answers[pid];
          }
          return { undoLabel: `Cleared ${action.pid === 'host' ? 'your' : `${ctx.nameOf(String(action.pid))}'s`} answer` };
        }
        case 'replay': {
          // Recovery: an invalid Host answer / technical problem — the same category again, everyone re-answers.
          const r = requireRound(st, action.n);
          if (r.committedAt !== null) reject('Already decided');
          Object.assign(r, { answers: {}, host: null, revealedAt: null, auto: null, outcome: null, openedAt: now });
          return { undoLabel: 'Replayed the category' };
        }
        case 'reveal': {
          const r = requireRound(st, action.n);
          if (r.revealedAt !== null) reject('Already revealed');
          if (!allIn(r)) reject('Waiting for answers');
          r.auto = judge(r);
          r.outcome = { ...r.auto };
          r.revealedAt = now;
          return { undoLabel: 'Revealed the answers' };
        }
        case 'toggle': {
          // One tap, provisional until Next: SAFE ↔ OUT for anyone who entered this category.
          const r = requireRound(st, action.n);
          if (r.revealedAt === null || !r.outcome) reject('Reveal first');
          if (r.committedAt !== null) reject('Already decided');
          const pid = String(action.pid);
          if (!r.players.includes(pid)) reject('They were not in this category');
          r.outcome[pid] = r.outcome[pid] === 'out' ? 'safe' : 'out';
          return;
        }
        case 'next': {
          const r = requireRound(st, action.n);
          if (r.revealedAt === null || !r.outcome) reject('Reveal first');
          if (r.committedAt !== null) reject('Already decided');
          r.committedAt = now;
          const safe = r.players.filter((p) => r.outcome![p] === 'safe');
          const h = st.heat;
          if (!safe.length) {
            // TOTAL WIPEOUT: only those who entered come back; straight to (more) Sudden Death; bonus reduced.
            h.wipeout = true;
            h.wipeoutAt = now;
            h.alive = [...r.players];
            if (h.suddenAt === null) h.suddenAt = now;
            st.round = draw(st, Math.max(regularSteps, r.step + 1), h.alive, ctx);
            return { undoLabel: 'Total wipeout' };
          }
          if (r.kind === 'regular') for (const p of safe) ctx.award(`${OL_ID}:h${h.n}:${r.categoryId}:${p}`, p, s.survivePoints, `${content.gameTitle} — heat ${h.n}, survived ${r.categoryId}`);
          h.alive = safe;
          if (safe.length === 1) {
            const w = safe[0];
            const bonus = h.wipeout ? s.reducedBonus : s.winBonus;
            ctx.award(`${OL_ID}:h${h.n}:win:${w}`, w, bonus, `${content.gameTitle} — heat ${h.n} winner${h.wipeout ? ' (after a wipeout)' : ''}`);
            h.winner = w;
            h.wonAt = now;
            h.bonus = bonus;
            st.results.push({ heat: h.n, winner: w, bonus, wipeout: h.wipeout });
            st.stage = 'heatWon';
            if (h.n >= s.heats) st.complete = true;
            return { undoLabel: `Heat ${h.n}: ${ctx.nameOf(w)} wins` };
          }
          const nextStep = r.step + 1;
          if (nextStep >= regularSteps && h.suddenAt === null) h.suddenAt = now;
          st.round = draw(st, nextStep, safe, ctx);
          return { undoLabel: `Next: ${safe.length} survive` };
        }
        case 'nextHeat': {
          if (st.stage !== 'heatWon') reject('The heat is still going');
          if (st.complete) reject('That was the last heat — ROUND COMPLETE');
          st.heat = freshHeat(st.heat.n + 1, ctx.contestantIds);
          st.round = draw(st, 0, st.heat.alive, ctx);
          st.stage = 'round';
          return;
        }
      }
      reject(`Unknown action ${action.type}`);
    },

    player(st, pid, action, ctx) {
      if (action.type !== 'answer') reject('Unknown action');
      const r = requireRound(st, action.n);
      if (!r.players.includes(pid)) reject('You’re out of this heat — back in the next one');
      if (r.revealedAt !== null) reject('Already revealed');
      if (r.answers[pid]) reject('Your answer is locked');
      r.answers[pid] = parseSub(r, action as { text?: unknown; option?: unknown }, ctx.now);
    },

    view(st, viewer, ctx) {
      const r = st.round;
      const revealed = r.revealedAt !== null;
      const round: OlPublicRound = {
        n: r.n,
        heat: r.heat,
        step: r.step,
        kind: r.kind,
        tier: r.tier,
        categoryId: r.categoryId,
        text: r.text,
        options: r.options,
        players: r.players,
        openedAt: r.openedAt,
        locked: Object.fromEntries(r.players.map((p) => [p, !!r.answers[p]])),
        hostLocked: !!r.host,
        revealedAt: r.revealedAt,
        answers: revealed ? Object.fromEntries(r.players.map((p) => [p, shown(r, r.answers[p]) ?? ''])) : null,
        hostAnswer: revealed ? shown(r, r.host) : null,
        outcome: revealed ? r.outcome : null,
        committed: r.committedAt !== null,
      };
      const base: Base = {
        kind: 'ol',
        gameTitle: content.gameTitle,
        stage: st.stage,
        complete: st.complete,
        heats: s.heats,
        heat: { ...st.heat, reduced: st.heat.wipeout },
        round,
        results: st.results,
        settings: s,
        number: st.stage === 'heatWon' ? 1000 + st.heat.n : r.n,
      };
      if (viewer.role === 'host') {
        const cat = byId.get(r.categoryId);
        const unknown = revealed && cat?.closed ? r.players.filter((p) => !resolve(cat, r.answers[p].text ?? '').known) : [];
        return {
          ...base,
          viewer: 'host',
          myAnswer: shown(r, r.host),
          unknown,
          hostUnknown: revealed && !!cat?.closed && !resolve(cat, r.host?.text ?? '').known,
          suggestions: cat ? cat.answers.map((a) => a.answer) : [...(r.options ?? [])],
          rehearsal: ctx.rehearsal,
        } satisfies OlHostView;
      }
      if (viewer.role === 'tv') return { ...base, viewer: 'tv' } satisfies OlTvView;
      const me = viewer.contestantId;
      return { ...base, viewer: 'player', me, myAnswer: shown(r, r.answers[me]), inRound: r.players.includes(me) } satisfies OlPlayerView;
    },
  };
}
