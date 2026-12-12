/**
 * Game 08 — The Blind Bet. Implements docs/games/08-the-blind-bet.md.
 *
 * Thirteen categories in a fixed order (11 Dec). For each: the host reveals the category,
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
 *
 * Final amendment §6 (11 Dec): stakes are DOUBLED (±bid × stakeMultiplier; the bid
 * is still the number to name). With a single winning bidder, the other two privately
 * predict BACK YOUR BOY or CALLING BULLSHIT (final gameplay 12 Dec: symmetrical ±5 — a right call +5, a wrong one −5) before the Host can
 * press Start; Start starts the clock at once, and the calls stay secret until the clock runs out or the Host judges (12 Dec)
 * begins only after it (an absolute timestamp). Picks stay server-side (each phone
 * sees its own; the Host and TV only "locked") until that reveal. A tie still goes to
 * sudden death (doubled stakes, no predictions — there's no single bidder to back).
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

export type BbPick = 'back' | 'bs';

export interface BbPrediction {
  /** null = the Host settled a missing prediction as "no prediction" (recovery: no points either way). */
  pick: BbPick | null;
  at: number;
  /** Entered by the Host (the contestant told him, or their phone failed). */
  admin: boolean;
}

export interface BbChallenge {
  pid: string;
  target: number;
  seconds: number;
  /** When the challenge clock starts (after the prediction reveal, if there is one). */
  startedAt: number | null;
  deadline: number | null;
  /** Final amendment §6.2: the other contestants (absent in older saves = no predictions). */
  predictors?: string[];
  predictions?: Record<string, BbPrediction>;
  /** When the predictions became public: the clock running out (tick) or the Host's verdict — never at Start (12 Dec). */
  predRevealAt?: number | null;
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
  /** Every championship change this category made (bidder first, then predictions). */
  deltas: { pid: string; points: number }[];
  /** Final amendment §6.3: each prediction and what it earned. */
  predictions?: { pid: string; pick: BbPick | null; points: number }[];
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

/** The prediction stage as anyone may see it: who must predict and who has locked — picks only once revealed. */
export interface BbPublicPredictions {
  predictors: string[];
  locked: Record<string, boolean>;
  allLocked: boolean;
  revealAt: number | null;
  /** Null until Start (the reveal). */
  picks: Record<string, BbPick | null> | null;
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
  challenge: (Omit<BbChallenge, 'predictions'> & { text: string }) | null;
  predictions: BbPublicPredictions | null;
  /** Stakes and prediction points, for every screen's explanations. */
  stakes: { multiplier: number; backPass: number; backFail: number; bsPass: number; bsFail: number };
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
  /** Only this contestant's own prediction. */
  myPrediction: { pick: BbPick | null } | null;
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

/** Fixed prediction points (never scaled by the bid). */
export function predictionPoints(pick: BbPick | null, passed: boolean, p: BbContent['settings']['prediction']): number {
  if (pick === 'back') return passed ? p.backPass : p.backFail;
  if (pick === 'bs') return passed ? p.bsPass : p.bsFail;
  return 0;
}

export function createBlindBet(content: BbContent): GameModule<BbState> {
  const s = content.settings;
  const cats = content.categories;
  const mult = s.stakeMultiplier ?? 1;
  const pred = s.prediction;
  const predictionsIn = (ch: BbChallenge) => (ch.predictors ?? []).every((p) => ch.predictions?.[p]);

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
      const predictors = ctx.contestantIds.filter((id) => id !== r.leaders[0]);
      r.challenge = { pid: r.leaders[0], target: top, seconds: top * s.secondsPerBid, startedAt: null, deadline: null, predictors, predictions: {}, predRevealAt: null };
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
    // Expiry never scores. It only reveals the predictions once the clock has run out (the Host still judges).
    tick(st, ctx) {
      const r = st.round;
      const ch = r?.phase === 'challenge' ? r.challenge : null;
      if (!ch?.predictors?.length || ch.deadline === null || ch.predRevealAt != null || ctx.now < ch.deadline) return false;
      ch.predRevealAt = ch.deadline;
      return true;
    },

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
        case 'adminPredict': {
          // Recovery for a disconnected phone: the contestant tells the Host their call, or he settles it as none.
          if (r.phase !== 'challenge' || !r.challenge) reject('No prediction to make');
          const ch = r.challenge;
          if (ch.startedAt !== null) reject('Predictions are closed');
          const pid = String(action.pid);
          if (!ch.predictors?.includes(pid)) reject('That contestant is not predicting');
          if (ch.predictions![pid]) reject(`${ctx.nameOf(pid)} has already locked a prediction`);
          const pick = action.pick === 'back' || action.pick === 'bs' ? action.pick : action.pick === null ? null : reject('Unknown prediction');
          ch.predictions![pid] = { pick, at: now, admin: true };
          return { undoLabel: `Host prediction for ${ctx.nameOf(pid)}: ${pick === 'back' ? 'Back Your Boy' : pick === 'bs' ? 'Calling Bullshit' : 'none'}` };
        }
        case 'startTimer': {
          if (r.phase !== 'challenge' || !r.challenge) reject('No challenge to start');
          const ch = r.challenge;
          if (ch.startedAt !== null) reject('The timer is already running');
          if (!predictionsIn(ch)) reject('Waiting for both predictions (or settle a missing one on the desk)');
          // Producer, 12 Dec: Start starts the clock at once. The calls stay secret until the clock runs out (tick) or the
          // Host judges — only then does the TV reveal who backed and who called bullshit.
          ch.predRevealAt = null;
          ch.startedAt = now;
          ch.deadline = ch.startedAt + ch.seconds * 1000;
          return;
        }
        case 'judge': {
          if (r.phase !== 'challenge' || !r.challenge) reject('No challenge to judge');
          const ch = r.challenge;
          if (ch.startedAt === null || ch.deadline === null) reject('Start the timer first');
          if (now < ch.startedAt) reject('The clock hasn’t started yet');
          if (ch.predictors?.length) ch.predRevealAt ??= now; // the calls are revealed with the verdict
          const result = action.result;
          if (result !== 'pass' && result !== 'fail') reject('Unknown judgement');
          const stake = ch.target * mult;
          const points = result === 'pass' ? stake : -stake;
          ctx.award(key(r, ch.pid), ch.pid, points, `The Blind Bet — ${c.title} (${result === 'pass' ? 'pass' : 'fail'}, bid ${ch.target} × ${mult})`);
          // Predictions: fixed points, each awarded exactly once (zero changes nothing, so it isn't written).
          const predictions = (ch.predictors ?? []).map((pid) => {
            const pick = ch.predictions?.[pid]?.pick ?? null;
            const pts = predictionPoints(pick, result === 'pass', pred);
            if (pts !== 0) ctx.award(`${key(r, pid)}:predict`, pid, pts, `The Blind Bet — ${c.title} (${pick === 'back' ? 'Back Your Boy' : 'Calling Bullshit'})`);
            return { pid, pick, points: pts };
          });
          const afterExpiry = now >= ch.deadline;
          finish(st, r, { kind: result, at: now, winner: result === 'pass' ? ch.pid : null, deltas: [{ pid: ch.pid, points }, ...predictions.map((x) => ({ pid: x.pid, points: x.points }))], predictions, remainingMs: Math.max(0, ch.deadline - now), afterExpiry });
          return { undoLabel: `${result === 'pass' ? 'Pass' : 'Fail'}: ${ctx.nameOf(ch.pid)} ${points > 0 ? '+' : '−'}${stake}` };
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
          ctx.award(key(r, pid), pid, -sd.bid * mult, `The Blind Bet — ${c.title} (sudden death, eliminated, bid ${sd.bid} × ${mult})`);
          const next = nextAlive(sd.order, sd.alive, pid);
          sd.alive = sd.alive.filter((x) => x !== pid);
          sd.deadline = null;
          sd.turnStartedAt = null;
          if (sd.alive.length === 1) {
            const winner = sd.alive[0];
            sd.current = null;
            ctx.award(key(r, winner), winner, sd.bid * mult, `The Blind Bet — ${c.title} (sudden death, winner, bid ${sd.bid} × ${mult})`);
            finish(st, r, {
              kind: 'suddenDeath',
              at: now,
              winner,
              deltas: [{ pid: winner, points: sd.bid * mult }, ...sd.eliminated.map((e) => ({ pid: e.pid, points: -sd.bid * mult }))],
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
      if (st.complete) reject('The Blind Bet is over');
      if (action.type === 'predict') {
        const r = st.round;
        if (action.index !== r.index) reject('That prediction was for a different category');
        const ch = r.phase === 'challenge' ? r.challenge : null;
        if (!ch?.predictors?.includes(pid)) reject(ch?.pid === pid ? 'You can’t predict your own challenge' : 'No prediction to make right now');
        if (ch.startedAt !== null) reject('Predictions are closed');
        if (ch.predictions![pid]) reject('Your prediction is locked');
        if (action.pick !== 'back' && action.pick !== 'bs') reject('Pick Back Your Boy or Calling Bullshit');
        ch.predictions![pid] = { pick: action.pick, at: ctx.now, admin: false };
        // Everyone may learn THAT it's locked (the TV shows it); the pick itself stays in this phone's view until Start.
        return;
      }
      if (action.type !== 'lock') reject('Unknown action');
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
        challenge: r.challenge ? { ...(({ predictions: _p, ...rest }) => rest)(r.challenge), text: challengeText(c, r.challenge.target) } : null,
        predictions: r.challenge?.predictors?.length
          ? {
              predictors: r.challenge.predictors,
              locked: Object.fromEntries(r.challenge.predictors.map((p) => [p, !!r.challenge!.predictions?.[p]])),
              allLocked: predictionsIn(r.challenge),
              revealAt: r.challenge.predRevealAt ?? null,
              picks: r.challenge.predRevealAt != null ? Object.fromEntries(r.challenge.predictors.map((p) => [p, r.challenge!.predictions?.[p]?.pick ?? null])) : null,
            }
          : null,
        stakes: { multiplier: mult, backPass: pred.backPass, backFail: pred.backFail, bsPass: pred.bsPass, bsFail: pred.bsFail },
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
      const myPred = r.challenge?.predictions?.[viewer.contestantId];
      return { ...base, viewer: 'player', me: viewer.contestantId, myLock: mine ? { bid: mine.bid } : null, myPrediction: myPred ? { pick: myPred.pick } : null } satisfies BbPlayerView;
    },
  };
}
