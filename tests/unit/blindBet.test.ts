import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { bbContent, harness } from './helpers';
import { totals } from '../../src/engine/show';
import { challengeText, validateBbContent } from '../../src/engine/games/blindBet/content';
import { defaultOrder, nextAlive } from '../../src/engine/games/blindBet/engine';

const GAME_INDEX = lineupIndex('blind-bet');

function setup(opts: { rehearsal?: boolean } = {}) {
  const h = harness({}, { rehearsal: opts.rehearsal });
  const [a, b, d] = h.startAt(GAME_INDEX);
  const g = () => h.hostGame();
  const tv = () => h.view({ role: 'tv' }).game;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id }).game;
  const idx = () => g().index;
  const reveal = () => h.game({ type: 'reveal', index: idx() });
  const raise = (n = 1) => {
    for (let i = 0; i < n; i++) h.game({ type: 'raise', index: idx(), from: g().bid });
  };
  const lock = (pid: string, bid: unknown = g().bid, categoryId: unknown = g().hostCategory.id) => h.player(pid, { type: 'lock', categoryId, bid });
  // Final amendment §6: the two predictors must be in before Start. These original tests are about the bidder, so
  // unless a test predicts itself, any missing prediction is settled by the Host as "none" (0 points either way),
  // (12 Dec: Start starts the clock at once; the calls are revealed at time's up or the verdict.)
  const startTimer = (opts: { settle?: boolean } = {}) => {
    const ch = g().challenge;
    if (opts.settle !== false && ch && ch.startedAt === null) for (const p of g().predictions?.predictors ?? []) if (!g().predictions.locked[p]) h.game({ type: 'adminPredict', index: idx(), pid: p, pick: null });
    h.game({ type: 'startTimer', index: idx() });
    const c2 = g().challenge;
    if (c2?.startedAt && c2.startedAt > h.now) h.advance(c2.startedAt - h.now);
  };
  const predict = (pid: string, pick: 'back' | 'bs') => h.player(pid, { type: 'predict', index: idx(), pick });
  const judge = (result: 'pass' | 'fail') => h.game({ type: 'judge', index: idx(), result });
  const next = () => h.game({ type: 'next', index: idx() });
  const sd = (type: string, extra: Record<string, unknown> = {}) => h.game({ type, index: idx(), turn: g().sd?.turn, ...extra });
  const undo = () => h.host({ type: 'show.undo', rev: h.view({ role: 'host' }).undo.rev });
  const score = () => totals(h.state);
  /** Reveal and get everyone locked at the given bids (in order a, b, d). */
  const bidRound = (bids: [number, number, number]) => {
    reveal();
    const order = [a, b, d].map((id, i) => ({ id, bid: bids[i] })).sort((x, y) => x.bid - y.bid);
    for (const { id, bid } of order) {
      while (g().bid < bid) raise();
      lock(id, bid);
    }
  };
  return { h, a, b, d, g, tv, pv, reveal, raise, lock, startTimer, predict, judge, next, sd, undo, score, bidRound };
}

describe('Game 08 — content', () => {
  it('all thirteen approved categories load in the agreed order with their eligibility boundaries (11 Dec)', () => {
    expect(validateBbContent(bbContent)).toEqual([]);
    expect(bbContent.categories.map((c) => c.prompt)).toEqual([
      'Name countries beginning with S',
      'Name London Underground stations',
      'Name chocolate bars sold in the UK',
      'Name fast-food chains',
      'Name former or current Love Island UK contestants',
      'Name Drake songs',
      'Name countries in Europe',
      'Name UK high-street clothing retailers',
      'Name cocktails',
      'Name British slang words for money',
      'Name former or current Arsenal players',
      'Name British slang words for arse',
      'Name female singers',
    ]);
    expect(bbContent.categories[3].eligibility).toBe('Recognised national or international fast-food chains.');
    expect(bbContent.categories[6].eligibility).toBe('Recognised sovereign countries wholly or partly within Europe.');
    expect(bbContent.categories[12].eligibility).toBe('Named female recording artists, including solo artists and individual members of groups.');
    expect(bbContent.categories[1].eligibility).toBe('Actual Underground stations; exclude DLR/Elizabeth-only stations.');
    expect(bbContent.categories[10].eligibility).toBe("Competitive senior men's first-team appearances.");
    expect(bbContent.settings).toMatchObject({ startingBid: 1, secondsPerBid: 3, suddenDeathSeconds: 5 });
    // Reference banks are outstanding and must be labelled as such, never claimed as verified.
    expect(bbContent.referenceStatus).toMatch(/NOT COMPILED/);
    expect(bbContent.referenceStatus).not.toMatch(/\bverified\b(?!.*unverified)/i);
  });

  it('phrases the challenge with the target', () => {
    const c = bbContent.categories[0];
    expect(challengeText(c, 8)).toBe('Name 8 countries beginning with S');
    expect(challengeText(c, 1)).toBe('Name 1 country beginning with S');
  });

  it('validator rejects a wrong category count and bad templates', () => {
    const bad = structuredClone(bbContent);
    bad.categories = bad.categories.slice(0, 9);
    bad.categories[0].challenge = 'Name countries';
    const errors = validateBbContent(bad);
    expect(errors.join('\n')).toMatch(/exactly 13 categories/);
    expect(errors.join('\n')).toMatch(/must contain \{n\}/);
  });

  it('turn-order helpers rotate and skip the eliminated', () => {
    expect(defaultOrder(['b', 'a'], ['a', 'b', 'c'], 0)).toEqual(['a', 'b']);
    expect(defaultOrder(['b', 'a'], ['a', 'b', 'c'], 1)).toEqual(['b', 'a']);
    expect(defaultOrder(['a', 'b', 'c'], ['a', 'b', 'c'], 4)).toEqual(['b', 'c', 'a']);
    expect(nextAlive(['a', 'b', 'c'], ['a', 'c'], 'a')).toBe('c');
    expect(nextAlive(['a', 'b', 'c'], ['a', 'c'], 'c')).toBe('a');
    expect(nextAlive(['a', 'b', 'c'], ['a', 'c'], 'b')).toBe('c');
  });
});

describe('Game 08 — category reveal and bidding', () => {
  it('category is hidden from TV and phones until the host reveals it; then bidding starts at 1', () => {
    const { a, g, tv, pv, reveal, lock } = setup();
    expect(g().phase).toBe('preview');
    expect(g().hostCategory.prompt).toBe('Name countries beginning with S'); // host preview
    expect(tv().category).toBeNull();
    expect(pv(a).category).toBeNull();
    expect(JSON.stringify(tv())).not.toContain('countries');
    expect(JSON.stringify(pv(a))).not.toContain('countries');
    expect(() => lock(a, 1, 'countries-s')).toThrow(/not opened/);
    reveal();
    expect(tv()).toMatchObject({ phase: 'bidding', bid: 1, category: { prompt: 'Name countries beginning with S' } });
    expect(pv(a)).toMatchObject({ phase: 'bidding', bid: 1, myLock: null });
    expect(() => reveal()).toThrow(/already revealed/);
  });

  it('+1 raises by exactly one per tap; a stale/double tap is refused; no automatic escalation', () => {
    const { h, g, reveal, raise } = setup();
    reveal();
    raise();
    expect(g().bid).toBe(2);
    expect(() => h.game({ type: 'raise', index: 0, from: 1 })).toThrow(/Stale tap/);
    expect(g().bid).toBe(2);
    h.advance(60_000); // time alone never changes the bid
    expect(g().bid).toBe(2);
    expect(g().phase).toBe('bidding');
  });

  it('locks are private: host sees them, the TV and other phones see nothing, and the broadcast is limited', () => {
    const { h, a, b, g, tv, pv, reveal, raise } = setup();
    reveal();
    raise(4);
    const tvBefore = tv();
    const bBefore = pv(b);
    const o = h.playerOutcome(a, { type: 'lock', categoryId: 'countries-s', bid: 5 });
    expect(o.privateTo).toBe(a); // the server sends this change to the host and A only
    expect(g().locks[a]).toMatchObject({ bid: 5, admin: false });
    expect(tv()).toEqual(tvBefore);
    expect(pv(b)).toEqual(bBefore);
    expect(pv(a).myLock).toEqual({ bid: 5 });
    for (const v of [tv(), pv(b)]) {
      expect(v).not.toHaveProperty('locks');
      expect(v).not.toHaveProperty('myLock.bid');
      expect(v.leaders).toEqual([]);
      expect(v.topBid).toBeNull();
    }
    // The revision is host-only, so rev gaps can't hint at private locks.
    expect(h.view({ role: 'tv' }).rev).toBe(0);
    expect(h.view({ role: 'player', contestantId: b }).rev).toBe(0);
    expect(h.view({ role: 'host' }).rev).toBeGreaterThan(0);
  });

  it('locked bids are immutable; duplicate locks are refused', () => {
    const { a, g, reveal, raise, lock } = setup();
    reveal();
    raise(2);
    lock(a, 3);
    raise();
    expect(() => lock(a, 4)).toThrow(/already locked in at 3/);
    expect(() => lock(a, 3)).toThrow(/already locked/);
    expect(g().locks[a].bid).toBe(3);
  });

  it('stale, future, fabricated and wrong-category locks are refused; never silently upgraded', () => {
    const { h, a, b, d, g, reveal, raise, lock } = setup();
    reveal();
    raise(2); // bid 3
    expect(() => lock(a, 4)).toThrow(/Invalid bid/); // future
    expect(() => lock(a, 0)).toThrow(/Invalid bid/);
    expect(() => lock(a, 2.5)).toThrow(/Invalid bid/);
    expect(() => lock(a, '3')).toThrow(/Invalid bid/);
    expect(() => lock(a, 3, 'tube-stations')).toThrow(/different category/);
    // One step behind, just after a +1: the number the phone showed is honoured exactly.
    lock(a, 2);
    expect(g().locks[a].bid).toBe(2);
    // One step behind but long after the +1: stale, refused with the new number.
    h.advance(2000);
    expect(() => lock(b, 2)).toThrow(/moved to 3/);
    // Two steps behind: refused even immediately after a +1.
    raise();
    expect(() => lock(b, 2)).toThrow(/moved to 4/);
    expect(g().locks[b]).toBeNull();
    lock(d, 4);
    expect(g().locks[d].bid).toBe(4);
  });

  it('race: last lock processed before a +1 closes bidding and the +1 is refused', () => {
    const { h, a, b, d, g, reveal, raise, lock } = setup();
    reveal();
    raise(); // 2
    lock(a, 2);
    lock(b, 2);
    const from = g().bid;
    lock(d, 2); // closes
    expect(g().phase).not.toBe('bidding');
    expect(() => h.game({ type: 'raise', index: 0, from })).toThrow(/Bidding is closed/);
    expect(g().bid).toBe(2);
  });

  it('race: a +1 processed just before the last lock — the lock keeps the number the phone displayed', () => {
    const { a, b, d, g, reveal, raise, lock } = setup();
    reveal();
    raise(); // 2
    lock(a, 1 + 1);
    lock(b, 2);
    raise(); // host taps +1 at the same moment D taps Lock In on 2
    lock(d, 2);
    expect(g().locks[d].bid).toBe(2); // not silently upgraded to 3
    expect(g().phase).toBe('suddenDeath'); // three-way tie at 2, closed atomically
    expect(g().topBid).toBe(2);
  });
});

describe('Game 08 — host recovery lock', () => {
  it('host locks a confirmed bid for a lost phone (≤ current bid), can undo it, and it can close bidding', () => {
    const { h, a, b, d, g, reveal, raise, lock, undo } = setup();
    reveal();
    raise(4); // 5
    lock(a, 5);
    lock(b, 5);
    expect(() => h.game({ type: 'adminLock', index: 0, pid: d, bid: 6 })).toThrow(/between 1 and 5/);
    expect(() => h.game({ type: 'adminLock', index: 0, pid: d, bid: 0 })).toThrow(/between/);
    expect(() => h.game({ type: 'adminLock', index: 0, pid: a, bid: 3 })).toThrow(/already locked/);
    expect(() => h.game({ type: 'adminLock', index: 0, pid: d })).toThrow(/whole-number/);
    h.game({ type: 'adminLock', index: 0, pid: d, bid: 3 });
    expect(g().locks[d]).toMatchObject({ bid: 3, admin: true });
    expect(g().phase).toBe('suddenDeath'); // A and B tied at 5
    undo();
    expect(g().phase).toBe('bidding');
    expect(g().locks[d]).toBeNull();
  });
});

describe('Game 08 — main challenge', () => {
  it('unique highest bidder: only name/amount revealed; lower bids stay private', () => {
    const { a, b, d, g, tv, pv, bidRound } = setup();
    bidRound([3, 8, 5]);
    expect(g().phase).toBe('challenge');
    expect(tv()).toMatchObject({ topBid: 8, leaders: [b], challenge: { pid: b, target: 8, seconds: 24, startedAt: null, text: 'Name 8 countries beginning with S' } });
    expect(tv()).not.toHaveProperty('locks');
    expect(pv(a).myLock).toEqual({ bid: 3 }); // own bid only
    expect(pv(d).myLock).toEqual({ bid: 5 });
    expect(JSON.stringify(pv(a))).not.toContain('"bid":5');
    expect(g().locks[d].bid).toBe(5); // host sees everything
  });

  it('timer waits for the host; duration is bid × 3 s; expiry freezes without scoring; host judges after expiry', () => {
    const { h, a, b, d, g, tv, startTimer, judge, score, bidRound } = setup();
    bidRound([3, 8, 5]);
    h.advance(30_000);
    expect(g().challenge.startedAt).toBeNull(); // never auto-starts
    expect(() => judge('pass')).toThrow(/Start the timer first/);
    startTimer();
    expect(g().challenge.deadline - g().challenge.startedAt).toBe(24_000);
    expect(() => startTimer()).toThrow(/already running/);
    h.advance(25_000); // past zero
    expect(g().phase).toBe('challenge');
    expect(h.state.ledger).toHaveLength(0); // no automatic failure or deduction
    judge('pass');
    expect(tv().result).toMatchObject({ kind: 'pass', winner: b, deltas: [{ pid: b, points: 16 }, { pid: a, points: 0 }, { pid: d, points: 0 }], afterExpiry: true, remainingMs: 0 });
    expect(score()[b]).toBe(16); // double stakes: 2 × bid
  });

  it('early Fail deducts double the bid (no partial credit, no second bidder); lower bidders get zero', () => {
    const { h, a, b, d, g, startTimer, judge, score, bidRound } = setup();
    bidRound([6, 2, 4]);
    startTimer();
    h.advance(5000);
    judge('fail');
    expect(g().result).toMatchObject({ kind: 'fail', winner: null, afterExpiry: false, remainingMs: 13_000 });
    expect(score()).toEqual({ [a]: -12, [b]: 0, [d]: 0 }); // negatives are not clamped
    expect(h.state.ledger).toHaveLength(1);
    expect(() => judge('pass')).toThrow(/No challenge to judge/);
    expect(() => startTimer()).toThrow(/No challenge/);
  });

  it('exactly-once scoring and safe undo: no double award, no timer resurrection', () => {
    const { h, b, g, startTimer, judge, undo, score, bidRound } = setup();
    bidRound([1, 4, 2]);
    startTimer();
    const deadline = g().challenge.deadline;
    h.advance(3000);
    judge('pass');
    expect(score()[b]).toBe(8);
    undo();
    expect(score()[b]).toBe(0);
    expect(g().phase).toBe('challenge');
    expect(g().challenge.deadline).toBe(deadline); // the original clock, not a new one
    judge('fail');
    expect(score()[b]).toBe(-8);
    expect(h.state.ledger.filter((e) => e.gameId === 'blind-bet')).toHaveLength(1);
  });

  it('host progression: holds on the result until Next; stale indexes refused; thirteen categories then complete', () => {
    const { h, a, g, tv, next, startTimer, judge, bidRound } = setup();
    expect(() => next()).toThrow(/Judge this category first/);
    for (let i = 0; i < 13; i++) {
      expect(g().index).toBe(i);
      expect(g().hostCategory.id).toBe(bbContent.categories[i].id);
      bidRound([2, 1, 1]);
      startTimer();
      judge(i % 2 ? 'fail' : 'pass');
      h.advance(60_000);
      expect(g().phase).toBe('result'); // never auto-advances
      if (i > 0) expect(() => h.game({ type: 'reveal', index: i - 1 })).toThrow(/Stale action/);
      next();
    }
    expect(tv().complete).toBe(true);
    expect(tv().total).toBe(13);
    expect(tv().recap).toHaveLength(13);
    expect(totals(h.state)[a]).toBe(4); // +4 ×7, −4 ×6
    expect(() => next()).toThrow(/over/);
    h.host({ type: 'show.finishGame' });
    h.host({ type: 'show.revealRound' });
    expect(h.state.phase).toBe('roundEnd'); // round-winner celebration first
    h.host({ type: 'show.endRound' });
    expect(h.state.phase).toBe('transition');
    // Blind Bet is the last enabled game (Back Chat and 06B are off): past the end of the lineup = the awards.
    expect(h.state.gameIndex).toBe(lineupIndex('finish-that-lyric') + 1);
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-start-awards');
  });
});

describe('Game 08 — sudden death', () => {
  it('two-way tie: host picks who starts, valid answers alternate with fresh 5 s, elimination ends it with signed awards', () => {
    const { h, a, b, d, g, tv, sd, score, bidRound } = setup();
    bidRound([6, 6, 2]);
    expect(g().phase).toBe('suddenDeath');
    expect(tv()).toMatchObject({ topBid: 6, leaders: [a, b], challenge: null });
    expect(tv().sd).toMatchObject({ order: [a, b], started: false, current: null, deadline: null });
    h.advance(10_000);
    expect(g().sd.started).toBe(false); // the host starts the first turn
    expect(() => sd('sdValid')).toThrow(/No sudden-death turn/);
    sd('sdFirst', { pid: b });
    expect(g().sd.order).toEqual([b, a]);
    expect(() => sd('sdFirst', { pid: d })).toThrow(/not in the tie/);
    sd('sdStartTurn');
    expect(g().sd).toMatchObject({ started: true, current: b });
    expect(g().sd.deadline - g().sd.turnStartedAt).toBe(5000);
    expect(() => sd('sdFirst', { pid: a })).toThrow(/already started/);
    const turn = g().sd.turn;
    h.advance(1500);
    sd('sdValid', { note: 'Spain' });
    expect(g().sd).toMatchObject({ current: a, validCount: 1 });
    expect(g().sd.deadline).toBe(h.now + 5000); // reset immediately
    expect(g().accepted).toEqual([expect.objectContaining({ pid: b, note: 'Spain' })]);
    expect(tv()).not.toHaveProperty('accepted');
    expect(JSON.stringify(tv())).not.toContain('Spain');
    expect(() => h.game({ type: 'sdValid', index: 0, turn })).toThrow(/Stale action/);
    h.advance(6000); // A times out: nothing happens until the host judges
    expect(g().phase).toBe('suddenDeath');
    expect(h.state.ledger).toHaveLength(0);
    sd('sdEliminate');
    expect(g().phase).toBe('result');
    expect(g().result).toMatchObject({ kind: 'suddenDeath', winner: b, afterExpiry: true });
    expect(score()).toEqual({ [a]: -12, [b]: 12, [d]: 0 });
    expect(h.state.ledger).toHaveLength(2);
  });

  it('three-way tie: eliminations pause for the host, play continues until one remains; each loser pays their bid once', () => {
    const { h, a, b, d, g, sd, undo, score, bidRound } = setup();
    bidRound([3, 3, 3]);
    expect(g().sd.order).toEqual([a, b, d]); // category 1: join order
    sd('sdStartTurn');
    sd('sdValid'); // a ✓ → b
    sd('sdEliminate'); // b ✗
    expect(score()[b]).toBe(-6);
    expect(g().sd).toMatchObject({ alive: [a, d], current: d, deadline: null });
    expect(() => sd('sdEliminate')).toThrow(/No sudden-death turn/);
    sd('sdStartTurn');
    expect(g().sd.current).toBe(d);
    sd('sdValid'); // d ✓ → a
    expect(g().sd.current).toBe(a);
    sd('sdValid'); // a ✓ → d (b skipped)
    expect(g().sd.current).toBe(d);
    sd('sdEliminate'); // d ✗ → a wins
    expect(g().result).toMatchObject({ winner: a, deltas: [{ pid: a, points: 6 }, { pid: b, points: -6 }, { pid: d, points: -6 }] });
    expect(score()).toEqual({ [a]: 6, [b]: -6, [d]: -6 });
    // Undo the final elimination: both awards are removed, D is back in the chair.
    undo();
    expect(score()).toEqual({ [a]: 0, [b]: -6, [d]: 0 });
    expect(g().sd).toMatchObject({ alive: [a, d], current: d });
    sd('sdEliminate');
    expect(score()).toEqual({ [a]: 6, [b]: -6, [d]: -6 });
    expect(h.state.ledger.filter((e) => e.gameId === 'blind-bet')).toHaveLength(3);
  });

  it('starting order rotates by category by default', () => {
    const { g, startTimer, judge, next, bidRound, a, b } = setup();
    bidRound([1, 2, 1]);
    startTimer();
    judge('pass');
    next(); // category 2 (index 1)
    bidRound([4, 4, 1]);
    expect(g().sd.order).toEqual([b, a]);
  });
});

describe('Game 08 — persistence and rehearsal', () => {
  it('state survives a JSON round-trip (crash/restart) mid-bid and mid-challenge', () => {
    const { h, a, b, g, reveal, raise, lock, startTimer } = setup();
    reveal();
    raise(3);
    lock(a, 4);
    h.state = JSON.parse(JSON.stringify(h.state));
    expect(g().locks[a].bid).toBe(4);
    expect(() => lock(a, 4)).toThrow(/already locked/);
    raise();
    lock(b, 5);
    h.state = JSON.parse(JSON.stringify(h.state));
    expect(g().phase).toBe('bidding');
  });

  it('jumping to Game 08 works in rehearsal only', () => {
    const live = harness();
    live.join('A', 'tomato');
    expect(() => live.host({ type: 'show.jumpToGame', gameIndex: GAME_INDEX })).toThrow(/rehearsal mode/);
    const reh = harness({}, { rehearsal: true });
    reh.join('A', 'tomato');
    reh.jump(GAME_INDEX);
    expect(reh.state).toMatchObject({ phase: 'gameIntro', gameIndex: GAME_INDEX });
    expect(reh.view({ role: 'tv' }).lineup[GAME_INDEX]).toMatchObject({ id: 'blind-bet', implemented: true });
  });
});

describe('Game 08 — final amendment: double stakes and predictions', () => {
  it('only the two non-bidders predict, privately; Start waits for both; the Host sees "locked" but never the pick', () => {
    const { h, a, b, d, g, tv, pv, predict, bidRound } = setup();
    bidRound([3, 8, 5]);
    expect(tv().predictions).toMatchObject({ predictors: [a, d], locked: { [a]: false, [d]: false }, allLocked: false, picks: null });
    expect(() => predict(b, 'back')).toThrow(/own challenge/);
    expect(() => h.game({ type: 'startTimer', index: 0 })).toThrow(/Waiting for both predictions/);
    h.player(a, { type: 'predict', index: 0, pick: 'bs' });
    expect(tv().predictions.locked[a]).toBe(true); // the lock is public; the call is not
    expect(() => predict(a, 'back')).toThrow(/locked/);
    expect(pv(a).myPrediction).toEqual({ pick: 'bs' });
    expect(pv(d).myPrediction).toBeNull();
    for (const v of [g(), tv(), pv(d), pv(b)]) expect(JSON.stringify(v)).not.toContain('"bs"');
    expect(g().predictions.locked).toEqual({ [a]: true, [d]: false });
    predict(d, 'back');
    expect(g().predictions.allLocked).toBe(true);
    expect(tv().predictions.picks).toBeNull(); // still secret until Start
    h.game({ type: 'startTimer', index: 0 });
    // Producer, 12 Dec: Start starts the clock at once, and the calls stay secret while it runs…
    const ch = g().challenge;
    expect(ch.startedAt).toBe(h.now);
    expect(ch.deadline - ch.startedAt).toBe(24_000);
    for (const v of [tv(), pv(b), g()]) expect(v.predictions.picks).toBeNull();
    expect(() => predict(a, 'back')).toThrow(/closed/);
    h.advance(23_000);
    expect(tv().predictions.picks).toBeNull();
    // …until the clock runs out (the Host still judges; expiry scores nothing).
    h.advance(1_100);
    expect(tv().predictions.picks).toEqual({ [a]: 'bs', [d]: 'back' });
    expect(h.state.ledger.filter((e) => e.gameId === 'blind-bet')).toHaveLength(0);
  });

  it.each([
    ['pass', 'back', 'bs', 16, 5, -5],
    ['fail', 'back', 'bs', -16, -5, 5],
    ['pass', 'bs', 'back', 16, -5, 5],
    ['fail', 'bs', 'back', -16, 5, -5],
  ] as const)('bidder %s: %s / %s → bidder %i, predictors %i / %i (fixed, independent of the bid)', (result, pa, pd, bidder, ra, rd) => {
    const { h, a, b, d, tv, predict, startTimer, judge, score, bidRound } = setup();
    bidRound([3, 8, 5]);
    predict(a, pa);
    predict(d, pd);
    startTimer();
    judge(result);
    expect(score()).toEqual({ [a]: ra, [b]: bidder, [d]: rd });
    expect(tv().result.predictions).toEqual([{ pid: a, pick: pa, points: ra }, { pid: d, pick: pd, points: rd }]);
    expect(h.state.ledger.filter((e) => e.gameId === 'blind-bet')).toHaveLength(3); // symmetrical ±5: every call scores
    expect(() => judge(result)).toThrow(/No challenge/);
  });

  it('both may make the same call; undo removes every award; a missing phone is settled by the Host', () => {
    const { h, a, b, d, g, predict, startTimer, judge, undo, score, bidRound } = setup();
    bidRound([20, 2, 1]);
    predict(b, 'bs');
    expect(() => h.game({ type: 'adminPredict', index: 0, pid: b, pick: 'back' })).toThrow(/already locked/);
    h.game({ type: 'adminPredict', index: 0, pid: d, pick: 'bs' }); // Dee's phone died: she tells the Host
    startTimer({ settle: false });
    judge('fail');
    expect(score()).toEqual({ [a]: -40, [b]: 5, [d]: 5 });
    undo();
    expect(score()).toEqual({ [a]: 0, [b]: 0, [d]: 0 });
    judge('pass');
    expect(score()).toEqual({ [a]: 40, [b]: -5, [d]: -5 });
    expect(g().result.deltas).toEqual([{ pid: a, points: 40 }, { pid: b, points: -5 }, { pid: d, points: -5 }]);
  });

  it('a tie still goes to sudden death at double stakes, with no predictions', () => {
    const { g, tv, bidRound } = setup();
    bidRound([5, 5, 1]);
    expect(g().phase).toBe('suddenDeath');
    expect(tv().predictions).toBeNull();
  });

  it('Blind Bet’s round winner is celebrated but earns no House Rule; the show goes on to the awards', () => {
    const { h, a, startTimer, judge, next, bidRound } = setup();
    for (let i = 0; i < bbContent.categories.length; i++) {
      bidRound([3, 1, 1]);
      startTimer();
      judge('pass');
      next();
    }
    h.host({ type: 'show.finishGame' });
    h.host({ type: 'show.revealRound' });
    const r = h.state.social!.rounds.at(-1)!;
    expect(r.winners).toEqual([a]);
    expect(r.ruleMaker).toBeNull();
    expect(() => h.host({ type: 'show.roundRule' })).toThrow(/Nobody earned/);
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-round-continue');
    h.host({ type: 'show.endRound' });
    expect(h.state.social!.privileges.filter((p) => p.gameTitle === 'The Blind Bet')).toHaveLength(0);
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-start-awards');
  });
});

describe('Game 08 — rehearsal sims predict too', () => {
  it('simulated predictors lock a call by themselves, so Start is never blocked in rehearsal', async () => {
    const { playerAction } = await import('../../src/engine/show');
    const { seedSims, simActions } = await import('../../src/engine/sims');
    let x = 7;
    const h = harness({}, { rehearsal: true, random: () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648) });
    const step = () => {
      const s = structuredClone(h.state);
      if (seedSims(s, h.env())) h.state = s;
      for (const a of simActions(h.state, h.env())) {
        try {
          h.state = playerAction(h.state, a.contestantId, a.action, h.env(), a.channel).state;
        } catch {
          /* refused */
        }
      }
    };
    step();
    h.jump(GAME_INDEX);
    h.host({ type: 'show.startGame' });
    const g = () => h.hostGame();
    h.game({ type: 'reveal', index: 0 });
    for (let i = 0; i < 400 && g().phase === 'bidding'; i++) {
      h.advance(250);
      step();
      if (g().phase === 'bidding' && i % 4 === 3) h.game({ type: 'raise', index: 0, from: g().bid });
    }
    if (g().phase !== 'challenge') return; // a tie → sudden death (no predictions); covered elsewhere
    for (let i = 0; i < 40 && !g().predictions.allLocked; i++) {
      h.advance(250);
      step();
    }
    expect(g().predictions.allLocked).toBe(true);
    h.game({ type: 'startTimer', index: 0 });
    expect(g().predictions.picks).toBeNull(); // secret while the clock runs
    h.game({ type: 'judge', index: 0, result: 'pass' });
    expect(g().result.predictions.map((x: { pick: string | null }) => x.pick).every((x: string | null) => x === 'back' || x === 'bs')).toBe(true);
  });
});
