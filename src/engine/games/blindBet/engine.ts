/**
 * Game 08 — The Blind Bet. Implements docs/games/08-the-blind-bet.md.
 *
 * Ten categories in a fixed order. For each: the host reveals the category,
 * raises a shared bid one step at a time, and each contestant privately locks
 * the number on their phone. When everyone has locked, bidding closes on the
 * server (atomically, so a racing +1 is refused) and the highest bidder is
 * revealed. A unique top bidder must name `bid` answers in `bid × 3` seconds;
 * the host starts the clock and judges Pass (+bid) / Fail (−bid). A tie at
 * the top goes to sudden death: tied bidders alternate answers, five seconds
 * each, until one survives (+bid; each eliminated tied bidder −bid).
 *
 * Bid integrity: the bid only moves in +1 steps, so the bid number is its own
 * revision. A lock names the category and the number the phone displayed;
 * it's honoured at exactly that number when it is current, or when it is one
 * step behind and the +1 happened within `lockGraceMs` (the phone hadn't
 * caught up yet). Future, older, duplicate and wrong-category locks are refused.
 * A lock never silently becomes a higher bid.
 *
 * Privacy: until bidding closes, lock status and bids exist only in the host
 * view and in the locking contestant's own view; a lock is broadcast to the
 * host and that phone only (see PlayerActionResult.privateToActor).
 *
 * Timers derive from absolute deadlines (no tick). Expiry never scores.
 */
import { reject } from '../../errors';
import type { GameContext, GameModule } from '../types';
import { BB_CATEGORY_COUNT, challengeText, type BbCategory, type BbContent } from './content';

export const BB_ID = 'blind-bet';

export type BbPhase = 'preview' | 'bidding' | 'challenge' | 'suddenDeath' | 'result';

export interface BbLock {
  bid: number;
  at: number;
  /** Locked by the host on the contestant's behalf (recovery). */
  admin: boolean;
}

export interface BbChallenge {
  pid: string;
  target: number;
  seconds: number;
  startedAt: number | null;
  deadline: number | null;
}

export interface BbSuddenDeath {
  bid: number;
  /** Tied bidders in turn order (first = who starts). */
  order: string[];
  /** Survivors, in turn order. */
  alive: string[];
  started: boolean;
  /** Contestant whose answer is due (null before the first turn). */
  current: string | null;
  /** Sequence number of the active turn: judgements must name it. */
  turn: number;
  turnStartedAt: number | null;
  /** Null between turns (before the first, and after an elimination). */
  deadline: number | null;
  /** Host-only notes of accepted answers (optional). */
  accepted: { pid: string; note: string | null; at: number; afterExpiry: boolean }[];
  eliminated: { pid: string; at: number; afterExpiry: boolean }[];
  /** Last judgement, for one-off TV/phone animations. */
  last: { kind: 'valid' | 'eliminated'; pid: string; at: number; seq: number } | null;
}

export interface BbResult {
  kind: 'pass' | 'fail' | 'suddenDeath';
  at: number;
  winner: string | null;
  deltas: { pid: string; points: number }[];
  /** Challenge: clock left when judged (0 if judged after expiry). */
  remainingMs: number | null;
  afterExpiry: boolean;
}

export interface BbRound {
  index: number;
  categoryId: string;
  phase: BbPhase;
  revealedAt: number | null;
  bid: number | null;
  /** When the current bid value became current (grace window for stale locks). */
  bidAt: number | null;
  locks: Record<string, BbLock>;
  closedAt: number | null;
  topBid: number | null;
  leaders: string[];
  challenge: BbChallenge | null;
  sd: BbSuddenDeath | null;
  result: BbResult | null;
}

export interface BbRecapEntry {
  index: number;
  title: string;
  topBid: number;
  kind: BbResult['kind'];
  winner: string | null;
  deltas: BbResult['deltas'];
}

export interface BbState {
  round: BbRound;
  recap: BbRecapEntry[];
  complete: boolean;
}

// ---------------------------------------------------------------- views

export interface BbPublicCategory {
  id: string;
  title: string;
  prompt: string;
}

export interface BbPublicSuddenDeath {
  bid: number;
  order: string[];
  alive: string[];
  started: boolean;
  current: string | null;
  turn: number;
  turnStartedAt: number | null;
  deadline: number | null;
  validCount: number;
  eliminated: { pid: string; at: number }[];
  last: BbSuddenDeath['last'];
}

interface Base {
  kind: 'bb';
  gameTitle: string;
  total: number;
  index: number;
  /** Step key: the TV wipes from the category teaser into each category. */
  number: number;
  complete: boolean;
  phase: BbPhase;
  /** Null until the host reveals it. */
  category: BbPublicCategory | null;
  revealedAt: number | null;
  bid: number | null;
  bidAt: number | null;
  secondsPerBid: number;
  suddenDeathSeconds: number;
  /** Everything below is null/empty until bidding closes. */
  closedAt: number | null;
  topBid: number | null;
  leaders: string[];
  challenge: (BbChallenge & { text: string }) | null;
  sd: BbPublicSuddenDeath | null;
  result: BbResult | null;
  recap: BbRecapEntry[];
}

export interface BbHostView extends Base {
  viewer: 'host';
  /** Host-only category preview with eligibility and optional reference answers. */
  hostCategory: BbCategory;
  /** Private bids: a contestant's lock or null. */
  locks: Record<string, BbLock | null>;
  accepted: BbSuddenDeath['accepted'];
  referenceStatus: string;
  hostReminder: string;
  categoryTitles: string[];
}
export interface BbTvView extends Base {
  viewer: 'tv';
}
export interface BbPlayerView extends Base {
  viewer: 'player';
  me: string;
  /** Only this contestant's own lock. */
  myLock: { bid: number } | null;
}
export type BbView = BbHostView | BbTvView | BbPlayerView;

// ---------------------------------------------------------------- helpers (pure)

/** Delegated default: tied bidders in join order, rotated by category so the start alternates. */
export function defaultOrder(leaders: string[], joinOrder: string[], index: number): string[] {
  const sorted = [...leaders].sort((a, b) => joinOrder.indexOf(a) - joinOrder.indexOf(b));
  const k = sorted.length ? index % sorted.length : 0;
  return [...sorted.slice(k), ...sorted.slice(0, k)];
}

/** Next survivor after `from` in cyclic turn order. */
export function nextAlive(order: string[], alive: string[], from: string): string | null {
  const i = order.indexOf(from);
  for (let k = 1; k <= order.length; k++) {
    const p = order[(i + k) % order.length];
    if (p !== from && alive.includes(p)) return p;
  }
  return null;
}

// ---------------------------------------------------------------- module

export function createBlindBet(content: BbContent): GameModule<BbState> {
  const s = content.settings;
  const cats = content.categories;

  const freshRound = (index: number): BbRound => ({
    index,
    categoryId: cats[index].id,
    phase: 'preview',
    revealedAt: null,
    bid: null,
    bidAt: null,
    locks: {},
    closedAt: null,
    topBid: null,
    leaders: [],
    challenge: null,
    sd: null,
    result: null,
  });

  const cat = (r: BbRound) => cats[r.index];

  function requireRound(st: BbState, index: unknown): BbRound {
    if (st.complete) reject('The Blind Bet is over');
    if (index !== st.round.index) reject('Stale action: that category has moved on');
    return st.round;
  }

  /** Records a lock; closes bidding atomically once every contestant has locked. Returns true if closed. */
  function lockIn(r: BbRound, pid: string, bid: number, admin: boolean, ctx: GameContext): boolean {
    r.locks[pid] = { bid, at: ctx.now, admin };
    if (!ctx.contestantIds.every((id) => r.locks[id])) return false;
    r.closedAt = ctx.now;
    const top = Math.max(...ctx.contestantIds.map((id) => r.locks[id].bid));
    r.topBid = top;
    r.leaders = ctx.contestantIds.filter((id) => r.locks[id].bid === top);
    if (r.leaders.length === 1) {
      r.phase = 'challenge';
      r.challenge = { pid: r.leaders[0], target: top, seconds: top * s.secondsPerBid, startedAt: null, deadline: null };
    } else {
      r.phase = 'suddenDeath';
      const order = defaultOrder(r.leaders, ctx.contestantIds, r.index);
      r.sd = { bid: top, order, alive: [...order], started: false, current: null, turn: 0, turnStartedAt: null, deadline: null, accepted: [], eliminated: [], last: null };
    }
    return true;
  }

  function finish(st: BbState, r: BbRound, result: BbResult) {
    r.phase = 'result';
    r.result = result;
    st.recap.push({ index: r.index, title: cat(r).title, topBid: r.topBid!, kind: result.kind, winner: result.winner, deltas: result.deltas });
  }

  const key = (r: BbRound, pid: string) => `${BB_ID}:${r.categoryId}:${pid}`;

  function requireSdTurn(r: BbRound, turn: unknown): BbSuddenDeath {
    if (r.phase !== 'suddenDeath' || !r.sd) reject('Not in sudden death');
    const sd = r.sd;
    if (!sd.current || sd.deadline === null) reject('No sudden-death turn is running');
    if (turn !== sd.turn) reject('Stale action: that turn has already been judged');
    return sd;
  }

  return {
    id: BB_ID,
    create: () => ({ round: freshRound(0), recap: [], complete: false }),
    // A running challenge or sudden-death clock is live (bidding has no clock).
    live: (st, now) => {
      const r = st.round;
      if (r.phase === 'challenge') return !!r.challenge?.deadline && now < r.challenge.deadline;
      if (r.phase === 'suddenDeath') return !!r.sd?.deadline && now < r.sd.deadline;
      return false;
    },
    isComplete: (st) => st.complete,
    tick: () => false, // deadlines are absolute; expiry never changes state or scores

    host(st, action, ctx) {
      const now = ctx.now;
      const r = requireRound(st, action.index);
      const c = cat(r);
      switch (action.type) {
        case 'reveal': {
          if (r.phase !== 'preview') reject('The category is already revealed');
          r.phase = 'bidding';
          r.revealedAt = now;
          r.bid = s.startingBid;
          r.bidAt = now;
          return;
        }
        case 'raise': {
          // Serialised with locks: once the last lock closes bidding, this is refused.
          if (r.phase !== 'bidding') reject('Bidding is closed');
          if (action.from !== r.bid) reject(`Stale tap: the bid is already ${r.bid}`);
          if (r.bid! >= s.maxBid) reject(`The bid can't go above ${s.maxBid}`);
          r.bid = r.bid! + 1;
          r.bidAt = now;
          return;
        }
        case 'adminLock': {
          // Recovery for a lost/unresponsive phone: the host locks a bid the contestant has confirmed out loud.
          if (r.phase !== 'bidding') reject('Bidding is closed');
          const pid = String(action.pid);
          if (!ctx.contestantIds.includes(pid)) reject('Unknown contestant');
          if (r.locks[pid]) reject(`${ctx.nameOf(pid)} has already locked in`);
          const bid = action.bid;
          if (typeof bid !== 'number' || !Number.isInteger(bid)) reject('Enter a whole-number bid');
          if (bid < s.startingBid || bid > r.bid!) reject(`The bid must be between ${s.startingBid} and ${r.bid}`);
          lockIn(r, pid, bid, true, ctx);
          return { undoLabel: `Host lock: ${ctx.nameOf(pid)} at ${bid}` };
        }
        case 'startTimer': {
          if (r.phase !== 'challenge' || !r.challenge) reject('No challenge to start');
          if (r.challenge.startedAt !== null) reject('The timer is already running');
          r.challenge.startedAt = now;
          r.challenge.deadline = now + r.challenge.seconds * 1000;
          return;
        }
        case 'judge': {
          if (r.phase !== 'challenge' || !r.challenge) reject('No challenge to judge');
          const ch = r.challenge;
          if (ch.startedAt === null || ch.deadline === null) reject('Start the timer first');
          const result = action.result;
          if (result !== 'pass' && result !== 'fail') reject('Unknown judgement');
          const points = result === 'pass' ? ch.target : -ch.target;
          ctx.award(key(r, ch.pid), ch.pid, points, `The Blind Bet — ${c.title} (${result === 'pass' ? 'pass' : 'fail'}, bid ${ch.target})`);
          const afterExpiry = now >= ch.deadline;
          finish(st, r, { kind: result, at: now, winner: result === 'pass' ? ch.pid : null, deltas: [{ pid: ch.pid, points }], remainingMs: Math.max(0, ch.deadline - now), afterExpiry });
          return { undoLabel: `${result === 'pass' ? 'Pass' : 'Fail'}: ${ctx.nameOf(ch.pid)} ${points > 0 ? '+' : '−'}${ch.target}` };
        }
        case 'sdFirst': {
          if (r.phase !== 'suddenDeath' || !r.sd) reject('Not in sudden death');
          const sd = r.sd;
          if (sd.started) reject('Sudden death has already started');
          const i = sd.order.indexOf(String(action.pid));
          if (i < 0) reject('That contestant is not in the tie');
          sd.order = [...sd.order.slice(i), ...sd.order.slice(0, i)];
          sd.alive = [...sd.order];
          return;
        }
        case 'sdStartTurn': {
          if (r.phase !== 'suddenDeath' || !r.sd) reject('Not in sudden death');
          const sd = r.sd;
          if (sd.deadline !== null) reject('A turn is already running');
          if (!sd.started) {
            sd.started = true;
            sd.current = sd.alive[0];
          }
          sd.turn += 1;
          sd.turnStartedAt = now;
          sd.deadline = now + s.suddenDeathSeconds * 1000;
          return;
        }
        case 'sdValid': {
          const sd = requireSdTurn(r, action.turn);
          const pid = sd.current!;
          const note = typeof action.note === 'string' && action.note.trim() ? action.note.trim().slice(0, 80) : null;
          sd.accepted.push({ pid, note, at: now, afterExpiry: now >= sd.deadline! });
          sd.last = { kind: 'valid', pid, at: now, seq: (sd.last?.seq ?? 0) + 1 };
          // Correct advances immediately to the next survivor with a fresh five seconds.
          sd.current = nextAlive(sd.order, sd.alive, pid);
          sd.turn += 1;
          sd.turnStartedAt = now;
          sd.deadline = now + s.suddenDeathSeconds * 1000;
          return { undoLabel: `Valid answer: ${ctx.nameOf(pid)}${note ? ` (${note})` : ''}` };
        }
        case 'sdEliminate': {
          const sd = requireSdTurn(r, action.turn);
          const pid = sd.current!;
          const afterExpiry = now >= sd.deadline!;
          sd.eliminated.push({ pid, at: now, afterExpiry });
          sd.last = { kind: 'eliminated', pid, at: now, seq: (sd.last?.seq ?? 0) + 1 };
          ctx.award(key(r, pid), pid, -sd.bid, `The Blind Bet — ${c.title} (sudden death, eliminated, bid ${sd.bid})`);
          const next = nextAlive(sd.order, sd.alive, pid);
          sd.alive = sd.alive.filter((x) => x !== pid);
          sd.deadline = null;
          sd.turnStartedAt = null;
          if (sd.alive.length === 1) {
            const winner = sd.alive[0];
            sd.current = null;
            ctx.award(key(r, winner), winner, sd.bid, `The Blind Bet — ${c.title} (sudden death, winner, bid ${sd.bid})`);
            finish(st, r, {
              kind: 'suddenDeath',
              at: now,
              winner,
              deltas: [{ pid: winner, points: sd.bid }, ...sd.eliminated.map((e) => ({ pid: e.pid, points: -sd.bid }))],
              remainingMs: null,
              afterExpiry,
            });
            return { undoLabel: `Eliminated ${ctx.nameOf(pid)} — ${ctx.nameOf(winner)} wins` };
          }
          sd.current = next; // the host starts the next turn when ready
          return { undoLabel: `Eliminated ${ctx.nameOf(pid)}` };
        }
        case 'next': {
          if (r.phase !== 'result') reject('Judge this category first');
          if (r.index + 1 >= BB_CATEGORY_COUNT) st.complete = true;
          else st.round = freshRound(r.index + 1);
          return;
        }
      }
      reject(`Unknown action ${action.type}`);
    },

    player(st, pid, action, ctx) {
      if (action.type !== 'lock') reject('Unknown action');
      if (st.complete) reject('The Blind Bet is over');
      const r = st.round;
      if (action.categoryId !== r.categoryId) reject('That bid was for a different category');
      if (r.phase === 'preview') reject('Bidding has not opened yet');
      if (r.phase !== 'bidding') reject('Bidding is closed');
      if (r.locks[pid]) reject(`You already locked in at ${r.locks[pid].bid}`);
      const bid = action.bid;
      if (typeof bid !== 'number' || !Number.isInteger(bid)) reject('Invalid bid');
      const cur = r.bid!;
      if (bid > cur || bid < s.startingBid) reject('Invalid bid');
      // Honour the number the phone displayed: the current bid, or the previous one if the +1 only just happened.
      const justRaised = bid === cur - 1 && r.bidAt !== null && ctx.now - r.bidAt <= s.lockGraceMs;
      if (bid !== cur && !justRaised) reject(`The bid has moved to ${cur} — tap Lock In again to lock ${cur}`);
      const closed = lockIn(r, pid, bid, false, ctx);
      // Until bidding closes, nobody but the host and this phone may learn that a lock happened.
      return { privateToActor: !closed };
    },

    view(st, viewer, ctx) {
      const r = st.round;
      const c = cat(r);
      const closed = r.closedAt !== null;
      const sd = r.sd;
      const base: Base = {
        kind: 'bb',
        gameTitle: content.gameTitle,
        total: BB_CATEGORY_COUNT,
        index: r.index,
        number: r.index * 10 + (r.phase === 'preview' ? 0 : 1),
        complete: st.complete,
        phase: r.phase,
        category: r.phase === 'preview' ? null : { id: c.id, title: c.title, prompt: c.prompt },
        revealedAt: r.revealedAt,
        bid: r.bid,
        bidAt: r.bidAt,
        secondsPerBid: s.secondsPerBid,
        suddenDeathSeconds: s.suddenDeathSeconds,
        closedAt: r.closedAt,
        topBid: closed ? r.topBid : null,
        leaders: closed ? r.leaders : [],
        challenge: r.challenge ? { ...r.challenge, text: challengeText(c, r.challenge.target) } : null,
        sd: sd
          ? {
              bid: sd.bid,
              order: sd.order,
              alive: sd.alive,
              started: sd.started,
              current: sd.current,
              turn: sd.turn,
              turnStartedAt: sd.turnStartedAt,
              deadline: sd.deadline,
              validCount: sd.accepted.length,
              eliminated: sd.eliminated.map((e) => ({ pid: e.pid, at: e.at })),
              last: sd.last,
            }
          : null,
        result: r.result,
        recap: st.recap,
      };
      if (viewer.role === 'host') {
        const v: BbHostView = {
          ...base,
          viewer: 'host',
          hostCategory: c,
          locks: Object.fromEntries(ctx.contestantIds.map((id) => [id, r.locks[id] ?? null])),
          accepted: sd?.accepted ?? [],
          referenceStatus: content.referenceStatus,
          hostReminder: content.hostReminder,
          categoryTitles: cats.map((x) => x.title),
        };
        return v;
      }
      if (viewer.role === 'tv') return { ...base, viewer: 'tv' } satisfies BbTvView;
      const mine = r.locks[viewer.contestantId];
      return { ...base, viewer: 'player', me: viewer.contestantId, myLock: mine ? { bid: mine.bid } : null } satisfies BbPlayerView;
    },
  };
}
