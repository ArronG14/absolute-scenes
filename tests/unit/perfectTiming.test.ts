import { describe, expect, it } from 'vitest';
import { actOf, lineupIndex } from '../../src/config/show';
import { harness, ptContent, wholeShow } from './helpers';
import { playerAction, totals } from '../../src/engine/show';
import { seedSims, simActions } from '../../src/engine/sims';
import { validatePtContent } from '../../src/engine/games/perfectTiming/content';
import { decimalsFor, formatTarget, parseTarget, pointsFor, revealWarp } from '../../src/shared/perfectTiming';
import { leaderboardGames } from '../../src/engine/lineup';
import { reachedChallenges } from '../../src/engine/challenges';

/** Perfect Timing (docs/games/10-perfect-timing.md). */
const GAME_INDEX = lineupIndex('perfect-timing');

function setup(opts: { random?: () => number; rehearsal?: boolean; hostPlays?: boolean } = {}) {
  const h = harness({}, { random: opts.random ?? (() => 0), rehearsal: opts.rehearsal });
  const [a, b, d] = h.startAt(GAME_INDEX);
  const g = () => h.hostGame();
  // Final amendment §5: the Host now plays too (Beat the Host). The original tests are about the contestants'
  // game, so unless a test plays the Host itself, he sits out each reveal with an INVALID result (false start /
  // skipped attempt) — which, by the rules, awards no Beat the Host bonus and leaves their totals untouched.
  const rawGame = h.game.bind(h);
  const hostPlays = opts.hostPlays ?? false;
  h.game = (action) => {
    if (!hostPlays && action.type === 'ffReveal') {
      const at = g().ff.attempt;
      if (at?.hostPlays && g().hostReact === 'waiting') rawGame({ type: 'ffFalse', n: at.n });
    }
    if (!hostPlays && action.type === 'swReveal' && g().challenge?.hostLocked === false) rawGame({ type: 'swNoAttempt', n: g().challenge.n, pid: 'host' });
    return rawGame(action);
  };
  const tv = () => h.view({ role: 'tv' }).game;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id }).game;
  const n = () => g().ff.attempt?.n;
  const cn = () => g().challenge?.n;
  const tap = (id: string, ms: number) => h.player(id, { type: 'ffTap', n: n(), ms });
  const early = (id: string) => h.player(id, { type: 'ffFalse', n: n() });
  const toGo = () => h.advance(Math.max(0, (h.state.game as { attempts: { goAt: number }[] }).attempts.at(-1)!.goAt - h.now));
  const sw = (id: string, status: 'running' | 'paused', ms: number) => h.player(id, { type: 'sw', n: cn(), status, ms });
  const lock = (id: string, ms: number) => h.player(id, { type: 'swLock', n: cn(), ms });
  const open = () => h.advance(Math.max(0, g().challenge.openAt - h.now));
  /** A whole challenge: everyone starts, stops at the given ms and locks. */
  const play = (times: [number, number, number]) => {
    open();
    [a, b, d].forEach((id, i) => {
      sw(id, 'running', 0);
      sw(id, 'paused', times[i]);
      lock(id, times[i]);
    });
    h.game({ type: 'swReveal', n: cn() });
  };
  /** Fastest Finger with a single winner (a), straight to challenge 1. */
  const quickReaction = () => {
    h.game({ type: 'ffArm' });
    toGo();
    tap(a, 200);
    tap(b, 300);
    tap(d, 400);
    h.game({ type: 'ffReveal', n: n() });
    h.game({ type: 'ffRule' });
    h.game({ type: 'next' });
  };
  const undo = () => h.host({ type: 'show.undo', rev: h.view({ role: 'host' }).undo.rev });
  return { h, a, b, d, g, tv, pv, n, cn, tap, early, toGo, sw, lock, open, play, quickReaction, undo, score: () => totals(h.state) };
}

describe('Perfect Timing — helpers and content', () => {
  it('targets: 1–30 s, up to two decimals, exact; points round UP', () => {
    expect(parseTarget('26.59')).toEqual({ ok: true, hundredths: 2659 });
    expect(parseTarget('12,5')).toEqual({ ok: true, hundredths: 1250 });
    expect(parseTarget(7)).toEqual({ ok: true, hundredths: 700 });
    expect(parseTarget('30')).toEqual({ ok: true, hundredths: 3000 });
    for (const bad of ['0.99', '30.01', '12.345', 'abc', '', '-3', '1e1']) expect(parseTarget(bad).ok).toBe(false);
    expect([100, 700, 1225, 2659, 3000, 1201].map(pointsFor)).toEqual([1, 7, 13, 27, 30, 13]);
    expect(formatTarget(2659)).toBe('26.59');
    expect(formatTarget(700)).toBe('7');
    expect(formatTarget(1250)).toBe('12.50');
  });

  it('display precision never implies a false tie', () => {
    expect(decimalsFor([130, 420, 1090])).toBe(2);
    expect(decimalsFor([131, 134])).toBe(3); // both "0.13" at 2 dp
    expect(decimalsFor([130, 130])).toBe(2); // a genuine tie
  });

  it('reveal pacing: real time around the target, fast far from it', () => {
    const w = revealWarp(26590, [26480, 27100, 35000]);
    expect(w.end).toBe(35000);
    expect(w.duration).toBeLessThan(13000);
    // The 2.5 s either side of the target play in real time.
    const t0 = w.when(24090);
    expect(w.at(t0 + 1000)).toBeCloseTo(25090, 0);
    expect(w.at(w.when(26590))).toBeCloseTo(26590, 0);
    const short = revealWarp(1000, [870, 1420, 950]);
    expect(short.duration).toBe(1420); // a 1-second target plays entirely in real time
  });

  it('content validates; the agreed five-second minimum is enforced', () => {
    expect(validatePtContent(ptContent)).toEqual([]);
    expect(validatePtContent({ ...ptContent, settings: { ...ptContent.settings, reactionMinDelayMs: 3000 } })).toContain('settings.reactionMinDelayMs must be at least 5000 (the agreed minimum wait)');
  });
});

describe('Perfect Timing — lineup', () => {
  it('Perfect Timing is Game 8, opening Act III after Name That Tune; no scheduled leaderboard follows it', () => {
    const h = harness();
    const lineup = h.view({ role: 'host' }).lineup as { id: string; code: string; implemented: boolean; disabled: boolean }[];
    expect(lineup[GAME_INDEX]).toMatchObject({ id: 'perfect-timing', code: '8', implemented: true });
    expect(lineup[GAME_INDEX - 1].id).toBe('name-that-tune');
    expect(lineup.find((x) => x.id === 'finish-that-lyric')).toMatchObject({ disabled: true, implemented: false });
    expect(leaderboardGames(wholeShow)).toEqual(['out-of-order', 'name-that-tune']);
    expect(actOf('perfect-timing')?.id).toBe('act3');
  });
});

describe('Perfect Timing — Fastest Finger', () => {
  it('GO comes 5–10 s after the phones turn red, chosen by the server', () => {
    for (const r of [0, 0.37, 0.999999]) {
      const t = setup({ random: () => r });
      t.h.game({ type: 'ffArm' });
      const att = (t.h.state.game as { attempts: { armedAt: number; goAt: number }[] }).attempts[0];
      expect(att.goAt - att.armedAt).toBeGreaterThanOrEqual(5000);
      expect(att.goAt - att.armedAt).toBeLessThanOrEqual(10000);
    }
  });

  it('only the waiting phone gets its GO time; the TV and the host never do; results stay private until everyone is in', () => {
    const t = setup();
    t.h.game({ type: 'ffArm' });
    expect(t.pv(t.a).myReact.goAt).toBeGreaterThan(t.h.now);
    expect(JSON.stringify(t.tv())).not.toContain('goAt');
    // Beat the Host: the Host's desk gets HIS OWN GO (he plays too) — never anyone else's, never a result.
    expect(t.g().myReact.goAt).toBe(t.pv(t.a).myReact.goAt);
    expect(JSON.stringify({ ...t.g(), myReact: null })).not.toContain('goAt');
    // Live: nothing may interrupt.
    expect(t.g().ff.attempt.allIn).toBe(false);
    t.toGo();
    const o = t.h.playerOutcome(t.a, { type: 'ffTap', n: t.n(), ms: 241 });
    expect(o.privateTo).toBe(t.a);
    // A false start is private: the TV, the host and the others learn nothing about it.
    const f = t.h.playerOutcome(t.b, { type: 'ffFalse', n: t.n() });
    expect(f.privateTo).toBe(t.b);
    expect(t.pv(t.b).myReact.result).toMatchObject({ falseStart: true });
    expect(t.pv(t.d).myReact.result).toBeNull();
    expect(t.pv(t.d).ff.attempt.results).toBeNull();
    expect(t.tv().ff.attempt.results).toBeNull();
    expect(t.g().reactStatus).toEqual({ [t.a]: 'in', [t.b]: 'in', [t.d]: 'waiting' });
    // Further taps have no effect.
    t.tap(t.a, 100);
    expect(t.h.state.game).toMatchObject({ attempts: [{ results: { [t.a]: { ms: 241 } } }] });
    expect(() => t.h.game({ type: 'ffReveal', n: t.n() })).toThrow(/Not everyone/);
    t.tap(t.d, 260);
    t.h.game({ type: 'ffReveal', n: t.n() });
    expect(t.tv().ff.attempt.results[t.b]).toMatchObject({ falseStart: true });
    expect(t.tv().ff.attempt.winners).toEqual([t.a]);
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 0, [t.d]: 0 });
    expect(t.g().ff.ruleHolder).toBe(t.a);
  });

  it('a tap that reaches the server well before GO is a false start (never a fabricated time)', () => {
    const t = setup();
    t.h.game({ type: 'ffArm' });
    t.h.advance(1000);
    t.tap(t.a, 150);
    expect(t.pv(t.a).myReact.result).toMatchObject({ falseStart: true, ms: null });
  });

  it('all three false-start → shown, no reveal, rerun with a new random wait', () => {
    let r = 0.2;
    const t = setup({ random: () => r });
    t.h.game({ type: 'ffArm' });
    const first = t.n();
    for (const id of [t.a, t.b, t.d]) t.early(id);
    expect(t.tv().ff.attempt).toMatchObject({ allIn: true, allFalse: true });
    expect(() => t.h.game({ type: 'ffReveal', n: first })).toThrow(/false-started/);
    r = 0.8;
    t.h.game({ type: 'ffArm' });
    expect(t.n()).not.toBe(first);
    const att = (t.h.state.game as { attempts: { armedAt: number; goAt: number }[] }).attempts[1];
    expect(att.goAt - att.armedAt).toBe(5000 + Math.floor(0.8 * 5001));
    expect(t.pv(t.a).myReact.result).toBeNull();
    expect(t.score()).toEqual({ [t.a]: 0, [t.b]: 0, [t.d]: 0 });
  });

  it('ties: every tied winner scores 10; a tie-breaker (no points) decides the ONE bonus House Rule; repeatable; draw as recovery', () => {
    const t = setup();
    t.h.game({ type: 'ffArm' });
    t.toGo();
    t.tap(t.a, 250);
    t.tap(t.b, 250);
    t.tap(t.d, 300);
    t.h.game({ type: 'ffReveal', n: t.n() });
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 10, [t.d]: 0 });
    expect(t.g().ff.ruleHolder).toBeNull();
    expect(() => t.h.game({ type: 'ffRule' })).toThrow();
    expect(() => t.h.game({ type: 'next' })).toThrow(/tie/);
    expect(() => t.h.game({ type: 'ffArm' })).toThrow(/already been scored/);
    // Tie-breaker 1: only the tied two; both false start.
    t.h.game({ type: 'ffArm', kind: 'tiebreak' });
    expect(t.g().ff.attempt.players).toEqual([t.a, t.b]);
    expect(t.pv(t.d).myReact.eligible).toBe(false);
    expect(() => t.h.player(t.d, { type: 'ffTap', n: t.n(), ms: 100 })).toThrow(/tied/);
    t.early(t.a);
    t.early(t.b);
    expect(t.g().ff.ruleHolder).toBeNull();
    // Tie-breaker 2: tied again.
    t.h.game({ type: 'ffArm', kind: 'tiebreak' });
    t.toGo();
    t.tap(t.a, 222);
    t.tap(t.b, 222);
    t.h.game({ type: 'ffReveal', n: t.n() });
    expect(t.g().ff.ruleHolder).toBeNull();
    // Tie-breaker 3: decided — still no extra points.
    t.h.game({ type: 'ffArm', kind: 'tiebreak' });
    t.toGo();
    t.tap(t.a, 301);
    t.tap(t.b, 199);
    t.h.game({ type: 'ffReveal', n: t.n() });
    expect(t.g().ff).toMatchObject({ ruleHolder: t.b, ruleHolderBy: 'tiebreak' });
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 10, [t.d]: 0 });
    t.h.game({ type: 'ffRule' });
    expect(t.h.state.social!.privileges.filter((p) => p.bonus)).toHaveLength(1);
    expect(t.h.state.social!.privileges[0]).toMatchObject({ holderId: t.b, status: 'open', bonus: 'perfect-timing:ff' });
  });

  it('host recovery: close an unresponsive test (no score for the missing), draw a stuck tie, skip the bonus', () => {
    const t = setup({ random: () => 0.4 });
    t.h.game({ type: 'ffArm' });
    expect(() => t.h.game({ type: 'ffClose', n: t.n() })).toThrow(/GO/);
    t.toGo();
    t.tap(t.a, 280);
    t.tap(t.b, 280);
    t.h.game({ type: 'ffClose', n: t.n() });
    t.h.game({ type: 'ffReveal', n: t.n() });
    expect(t.tv().ff.attempt.results[t.d]).toMatchObject({ missing: true, ms: null });
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 10, [t.d]: 0 });
    t.h.game({ type: 'ffDraw' });
    expect([t.a, t.b]).toContain(t.g().ff.ruleHolder);
    expect(t.g().ff.ruleHolderBy).toBe('draw');

    const s = setup();
    s.h.game({ type: 'ffArm' });
    s.h.game({ type: 'ffSkip' });
    expect(s.g()).toMatchObject({ stage: 'sw', challenge: { n: 1 }, ff: { skipped: true } });
    expect(s.h.state.social!.privileges).toHaveLength(0);
  });

  it('the bonus House Rule is written mid-game only at its moment, through the ordinary approval flow; it can be deferred', () => {
    const t = setup();
    t.h.game({ type: 'ffArm' });
    t.toGo();
    t.tap(t.a, 200);
    t.tap(t.b, 300);
    t.tap(t.d, 400);
    t.h.game({ type: 'ffReveal', n: t.n() });
    t.h.game({ type: 'ffRule' });
    const p = t.h.view({ role: 'player', contestantId: t.a }).social;
    expect(p.ruleWindow).toBe(true);
    expect(p.privilege).toMatchObject({ bonus: 'perfect-timing:ff', gameTitle: 'Perfect Timing — Fastest Finger' });
    t.h.playerSocial(t.a, { type: 'submitRule', privilegeId: p.privilege.id, title: 'NO BLINKING', text: 'No blinking while the host talks.' });
    t.h.host({ type: 'social', action: { type: 'approveRule', privilegeId: p.privilege.id } } as never);
    expect(t.h.state.social!.rules.map((r) => r.title)).toContain('NO BLINKING');
    // The proclamation is on the TV: the first stopwatch can't open underneath it.
    t.h.advance(500);
    expect(t.h.view({ role: 'tv' }).social.overlay?.kind).toBe('ruleAnnounce');
    expect(() => t.h.game({ type: 'next' })).toThrow(/TV to clear/);
    t.h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: t.h.state.social!.overlays.find((o) => o.shownAt)!.id } } as never);
    t.h.game({ type: 'next' });
    expect(t.g()).toMatchObject({ stage: 'sw', challenge: { n: 1, targetMs: 1000, points: 10 } });

    // Deferred: the winner can't write it while the stopwatches are on.
    const u = setup();
    u.h.game({ type: 'ffArm' });
    u.toGo();
    u.tap(u.a, 200);
    u.tap(u.b, 300);
    u.tap(u.d, 400);
    u.h.game({ type: 'ffReveal', n: u.n() });
    u.h.game({ type: 'ffRule' });
    u.h.game({ type: 'next' });
    const q = u.h.view({ role: 'player', contestantId: u.a }).social;
    expect(q.ruleWindow).toBe(false);
    expect(q.privilege.status).toBe('open');
    expect(() => u.h.playerSocial(u.a, { type: 'submitRule', privilegeId: q.privilege.id, title: 'X', text: 'Y' })).toThrow(/between games/);
  });
});

describe('Perfect Timing — the hidden cumulative stopwatch', () => {
  it('independent starts; cumulative pause/resume; no subtraction; lock needs a start; everything hidden', () => {
    const t = setup();
    t.quickReaction();
    expect(t.g().challenge).toMatchObject({ n: 1, targetMs: 1000, points: 10 });
    // Not open until the target announcement has played.
    expect(() => t.sw(t.a, 'running', 0)).toThrow(/not open/);
    t.open();
    t.sw(t.a, 'running', 0);
    t.sw(t.a, 'paused', 7500);
    t.sw(t.a, 'running', 7500);
    expect(() => t.sw(t.a, 'paused', 7000)).toThrow(/only be added/);
    t.sw(t.a, 'paused', 9800);
    expect(() => t.lock(t.b, 900)).toThrow(/Start your stopwatch/);
    // Host: statuses only. TV and other phones: locked flags only. Nobody sees a measurement.
    expect(t.g().watchStatus[t.a]).toMatchObject({ status: 'paused' });
    expect(t.g().watchStatus[t.b]).toMatchObject({ status: 'idle' });
    expect(JSON.stringify(t.g())).not.toContain('9800');
    expect(JSON.stringify(t.tv())).not.toContain('9800');
    expect(JSON.stringify(t.pv(t.b))).not.toContain('9800');
    expect(t.tv().challenge.locked).toEqual({ [t.a]: false, [t.b]: false, [t.d]: false });
    // Status changes are private to the actor (only the host + that phone are told).
    expect(t.h.playerOutcome(t.b, { type: 'sw', n: 1, status: 'running', ms: 0 }).privateTo).toBe(t.b);
    t.lock(t.a, 9800);
    expect(t.pv(t.a).myWatch).toMatchObject({ status: 'locked', accMs: null });
    expect(() => t.sw(t.a, 'running', 9800)).toThrow(/locked in/);
    expect(t.tv().challenge.locked[t.a]).toBe(true);
    expect(() => t.h.game({ type: 'swReveal', n: 1 })).toThrow(/Not everyone/);
  });

  it('closest absolute difference wins 10 (early = late), ties both score in full, exactly once; undo is safe', () => {
    const t = setup();
    t.quickReaction();
    t.play([870, 1130, 1420]); // 0.13 early, 0.13 late, 0.42 late → a and b tie
    expect(t.tv().challenge.winners).toEqual([t.a, t.b]);
    expect(t.tv().challenge.results).toEqual([
      { pid: t.a, ms: 870, diff: 130 },
      { pid: t.b, ms: 1130, diff: 130 },
      { pid: t.d, ms: 1420, diff: 420 },
    ]);
    expect(t.score()).toEqual({ [t.a]: 20, [t.b]: 10, [t.d]: 0 });
    expect(() => t.h.game({ type: 'swReveal', n: 1 })).toThrow(/Already revealed/);
    t.undo();
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 0, [t.d]: 0 });
    t.h.game({ type: 'swReveal', n: 1 });
    expect(t.score()).toEqual({ [t.a]: 20, [t.b]: 10, [t.d]: 0 });
    // One millisecond is a genuine difference.
    t.h.game({ type: 'next' });
    expect(t.g().challenge).toMatchObject({ n: 2, targetMs: 2000, points: 10 });
    t.play([1999, 2002, 2500]);
    expect(t.tv().challenge.winners).toEqual([t.a]);
    t.h.game({ type: 'next' });
    expect(t.g().challenge).toMatchObject({ n: 3, targetMs: 3000, points: 10 });
  });

  it('host recovery: restart a contestant’s attempt (technical failure) or mark no attempt (no points)', () => {
    const t = setup();
    t.quickReaction();
    t.open();
    t.sw(t.a, 'running', 0);
    t.sw(t.a, 'paused', 400);
    t.h.game({ type: 'swRestart', n: 1, pid: t.a });
    expect(t.pv(t.a).myWatch).toMatchObject({ status: 'idle', accMs: 0, restarts: 1 });
    t.sw(t.a, 'running', 0);
    t.lock(t.a, 990);
    t.sw(t.b, 'running', 0);
    t.lock(t.b, 1500);
    t.h.game({ type: 'swNoAttempt', n: 1, pid: t.d });
    t.h.game({ type: 'swReveal', n: 1 });
    expect(t.tv().challenge.results[2]).toEqual({ pid: t.d, ms: null, diff: null });
    expect(t.score()[t.d]).toBe(0);
  });

  it('a reload keeps a locked or paused stopwatch (state survives JSON round-trips)', () => {
    const t = setup();
    t.quickReaction();
    t.open();
    t.sw(t.a, 'running', 0);
    t.sw(t.a, 'paused', 640);
    t.h.state = JSON.parse(JSON.stringify(t.h.state));
    expect(t.pv(t.a).myWatch).toMatchObject({ status: 'paused', accMs: 640 });
  });
});

describe("Perfect Timing — Act II: let's up the odds", () => {
  const throughIntro = (t: ReturnType<typeof setup>) => {
    t.quickReaction();
    t.play([900, 1100, 1300]);
    t.h.game({ type: 'next' });
    t.play([1900, 2100, 2300]);
    t.h.game({ type: 'next' });
    t.play([2900, 3100, 3300]);
    t.h.game({ type: 'next' });
  };

  it('private targets (decimals, points round up), the Host’s own, a secret persisted random order, Host last', () => {
    const t = setup({ random: () => 0.6 });
    throughIntro(t);
    expect(t.g().stage).toBe('oddsIntro');
    expect(() => t.h.player(t.a, { type: 'target', value: '5' })).toThrow(/not being chosen/);
    t.h.game({ type: 'next' });
    expect(t.g().stage).toBe('choosing');
    t.h.player(t.a, { type: 'target', value: '26.59' });
    expect(() => t.h.player(t.a, { type: 'target', value: '3' })).toThrow(/locked/);
    expect(() => t.h.player(t.b, { type: 'target', value: '31' })).toThrow(/between 1 and 30/);
    t.h.player(t.b, { type: 'target', value: '12.25' });
    t.h.player(t.d, { type: 'target', value: 7 });
    // Nobody else learns a value: not the host, not the TV, not the other phones.
    for (const v of [t.g(), t.tv(), t.pv(t.b), t.pv(t.d)]) expect(JSON.stringify(v)).not.toContain('2659');
    expect(t.pv(t.a).myTarget).toEqual({ hundredths: 2659 });
    expect(t.tv().odds.locked).toEqual({ [t.a]: true, [t.b]: true, [t.d]: true });
    expect(t.g().odds.allLocked).toBe(false);
    expect(() => t.h.game({ type: 'next' })).toThrow(/Waiting/);
    t.h.game({ type: 'hostTarget', value: '30' });
    expect(t.g().odds.allLocked).toBe(true);
    // The order exists only on the server.
    const order = (t.h.state.game as { order: string[] }).order;
    expect([...order].sort()).toEqual([t.a, t.b, t.d].sort());
    for (const v of [t.g(), t.tv(), t.pv(t.a)]) expect(JSON.stringify(v)).not.toContain('"order"');
    t.h.state = JSON.parse(JSON.stringify(t.h.state));
    expect((t.h.state.game as { order: string[] }).order).toEqual(order);

    const target: Record<string, number> = { [t.a]: 2659, [t.b]: 1225, [t.d]: 700 };
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      t.h.game({ type: 'next' });
      const c = t.tv().challenge;
      expect(c.kind).toBe('contestant');
      expect(c.chooser).toBe(order[i]);
      expect(c.hundredths).toBe(target[c.chooser]);
      expect(c.points).toBe(pointsFor(c.hundredths));
      seen.push(c.chooser);
      // Upcoming targets stay hidden while this one plays.
      const rest = Object.values(target).filter((x) => !seen.some((s) => target[s] === x));
      for (const x of rest) expect(JSON.stringify(t.g())).not.toContain(`"hundredths":${x}`);
      t.play([c.targetMs - 110, c.targetMs + 240, c.targetMs + 510]);
    }
    expect(seen.sort()).toEqual([t.a, t.b, t.d].sort());
    t.h.game({ type: 'next' });
    expect(t.tv().challenge).toMatchObject({ n: 7, kind: 'host', chooser: 'host', hundredths: 3000, points: 30 });
    t.play([29000, 30800, 30000]);
    expect(t.tv().challenge.winners).toEqual([t.d]);
    expect(t.g().complete).toBe(true);
    // Totals: a = reaction 10 + three tied intros 30 + Act II 27 + 13 + 7; b = the three tied intros; d = the Host's Special.
    expect(t.score()).toEqual({ [t.a]: 10 + 30 + 27 + 13 + 7, [t.b]: 30, [t.d]: 30 });
  });

  it('host recovery target for an unresponsive phone; the Host must lock once', () => {
    const t = setup();
    throughIntro(t);
    t.h.game({ type: 'next' });
    t.h.game({ type: 'hostTarget', value: 30 });
    expect(() => t.h.game({ type: 'hostTarget', value: 20 })).toThrow(/already locked/);
    t.h.player(t.a, { type: 'target', value: 1 });
    t.h.player(t.b, { type: 'target', value: 2 });
    t.h.game({ type: 'adminTarget', pid: t.d, value: '9.99' });
    expect(t.g().odds.allLocked).toBe(true);
  });
});

describe('Perfect Timing — round end, both House Rules, safe checkpoints', () => {
  it('the round winner gets the ordinary privilege; the Fastest Finger bonus is separate (both possible)', () => {
    const t = setup({ random: () => 0 });
    t.quickReaction(); // a wins the reaction + writes later (deferred)
    for (let k = 0; k < 7; k++) {
      if (k === 3) {
        t.h.game({ type: 'next' });
        t.h.game({ type: 'next' });
        t.h.player(t.a, { type: 'target', value: 5 });
        t.h.player(t.b, { type: 'target', value: 5 });
        t.h.player(t.d, { type: 'target', value: 5 });
        t.h.game({ type: 'hostTarget', value: 5 });
      }
      if (k > 0) t.h.game({ type: 'next' });
      const target = t.tv().challenge.targetMs;
      t.play([target, target + 900, target + 1000]);
    }
    t.h.host({ type: 'show.finishGame' });
    t.h.host({ type: 'show.revealRound' });
    t.h.host({ type: 'show.roundRule' });
    const privs = t.h.state.social!.privileges;
    expect(privs.map((p) => [p.holderId, p.bonus ?? null])).toEqual([[t.a, 'perfect-timing:ff'], [t.a, null]]);
    // The phone offers the oldest one still to write first.
    expect(t.h.view({ role: 'player', contestantId: t.a }).social.privilege.bonus).toBe('perfect-timing:ff');
    t.h.host({ type: 'show.endRound' });
    expect(t.h.state.production!.leaderboardDue).toBeNull(); // the second leaderboard follows Name That Tune
    expect(reachedChallenges('perfect-timing', { attempts: [{}], challenges: [{ n: 1 }, { n: 2 }] })).toEqual(['perfect-timing:fastest-finger', 'perfect-timing:challenge1', 'perfect-timing:challenge2']);
  });

  it('no interruption during a reaction test or an attempt: a Headmaster call-out waits for everyone to lock and the reveal to finish', () => {
    const t = setup();
    t.h.game({ type: 'ffArm' });
    t.h.host({ type: 'social', action: { type: 'headmaster', loserId: t.b } } as never);
    t.h.advance(1000);
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull();
    t.toGo();
    t.tap(t.a, 200);
    t.tap(t.b, 300);
    t.tap(t.d, 400);
    t.h.advance(500);
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull(); // the Host is still to tap: still live
    t.h.game({ type: 'ffTap', n: t.n(), ms: 450 });
    t.h.advance(500);
    expect(t.h.view({ role: 'tv' }).social.overlay?.kind).toBe('headmaster'); // all in, not revealed: a safe moment
    t.h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: t.h.state.social!.overlays[0].id } } as never);
    t.h.game({ type: 'ffReveal', n: t.n() });
    t.h.game({ type: 'ffRule' });
    t.h.game({ type: 'next' });
    t.open();
    t.sw(t.a, 'running', 0);
    t.h.host({ type: 'social', action: { type: 'headmaster', loserId: t.d } } as never);
    t.h.advance(3000);
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull();
    expect(t.h.state.social!.freeze ?? null).toBeNull();
    for (const id of [t.a, t.b, t.d]) {
      if (id !== t.a) t.sw(id, 'running', 0);
      t.lock(id, 1000);
    }
    t.h.advance(500);
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull(); // the Host's own attempt is still running
    t.h.game({ type: 'sw', n: 1, status: 'running', ms: 0 });
    t.h.game({ type: 'swLock', n: 1, ms: 1100 });
    // Everyone locked = a safe moment: the call-out plays now, and the reveal can't start underneath it.
    t.h.advance(500);
    expect(t.h.view({ role: 'tv' }).social.overlay?.kind).toBe('headmaster');
    expect(() => t.h.game({ type: 'swReveal', n: 1 })).toThrow(/TV to clear/);
    t.h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: t.h.state.social!.overlays[0].id } } as never);
    t.h.game({ type: 'swReveal', n: 1 });
    // Anything called during the reveal waits until it has finished.
    t.h.host({ type: 'social', action: { type: 'headmaster', loserId: t.a } } as never);
    t.h.advance(2000);
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull();
    t.h.advance(20000);
    expect(t.h.view({ role: 'tv' }).social.overlay?.kind).toBe('headmaster');
  });
});

describe('Perfect Timing — simulated contestants', () => {
  it('three sims complete all eight opportunities with believable (not perfect) results', () => {
    let x = 11;
    const random = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
    const h = harness({}, { rehearsal: true, random });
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
    const run = (ms: number) => {
      for (let t = 0; t < ms; t += 250) {
        h.advance(250);
        step();
      }
    };
    step();
    h.jump(GAME_INDEX);
    h.host({ type: 'show.startGame' });
    const g = () => h.hostGame();
    let guard = 0;
    while (!g().complete && guard++ < 80) {
      const st = g().stage;
      const a = g().ff.attempt;
      if (st === 'ffIntro') h.game({ type: 'ffArm' });
      else if (st === 'ff') {
        run(11000);
        const att = g().ff.attempt;
        if (att.allFalse) h.game({ type: 'ffArm', kind: att.kind });
        else if (!att.revealedAt) {
          if (g().hostReact === 'waiting') h.game({ type: 'ffTap', n: att.n, ms: 330 }); // the Host plays (Beat the Host)
          h.game({ type: 'ffReveal', n: att.n });
        }
        else if (g().ff.ruleHolder) h.game({ type: 'ffRule' });
        else if (g().ff.awarded && g().ff.winners.length > 1) h.game({ type: 'ffArm', kind: 'tiebreak' });
        else h.game({ type: 'next' });
        void a;
      } else if (st === 'ffRule') h.game({ type: 'next' });
      else if (st === 'oddsIntro') h.game({ type: 'next' });
      else if (st === 'choosing') {
        if (!g().hostTarget) h.game({ type: 'hostTarget', value: 30 });
        run(6000);
        h.game({ type: 'next' });
      } else if (st === 'sw') {
        const c = g().challenge;
        if (c.revealedAt) h.game({ type: 'next' });
        else {
          run(Math.max(0, c.openAt - h.now) + Math.min(c.targetMs, 4000) + 8000);
          h.game({ type: 'sw', n: c.n, status: 'running', ms: 0 });
          h.game({ type: 'swLock', n: c.n, ms: c.targetMs + 300 });
          h.game({ type: 'swReveal', n: c.n });
        }
      }
    }
    expect(g().complete).toBe(true);
    expect(g().history).toHaveLength(7);
    const results = (h.state.game as { challenges: { results: { diff: number }[] }[] }).challenges.flatMap((c) => c.results.map((r) => r.diff));
    expect(results.every((d) => d !== null)).toBe(true);
    expect(results.some((d) => d > 0)).toBe(true); // not perfect
    expect(Object.values(totals(h.state)).reduce((s, v) => s + v, 0)).toBeGreaterThan(0);
  });
});

describe('Perfect Timing — Beat the Host (final amendment §5)', () => {
  const host = (t: ReturnType<typeof setup>) => ({
    tap: (ms: number) => t.h.game({ type: 'ffTap', n: t.n(), ms }),
    early: () => t.h.game({ type: 'ffFalse', n: t.n() }),
    run: (ms: number) => {
      t.h.game({ type: 'sw', n: t.cn(), status: 'running', ms: 0 });
      t.h.game({ type: 'sw', n: t.cn(), status: 'paused', ms });
      t.h.game({ type: 'swLock', n: t.cn(), ms });
    },
  });
  const keys = (t: ReturnType<typeof setup>) => t.h.state.ledger.map((e) => `${e.key}=${e.points}`);

  it('Fastest Finger: every contestant strictly faster than his VALID time gets +5; the ordinary winner is unchanged', () => {
    const t = setup({ hostPlays: true });
    const H = host(t);
    t.h.game({ type: 'ffArm' });
    t.toGo();
    t.tap(t.a, 200);
    t.tap(t.b, 240);
    t.tap(t.d, 250);
    expect(() => t.h.game({ type: 'ffReveal', n: t.n() })).toThrow(/your own screen/);
    expect(t.tv().ff.attempt.hostIn).toBe(false);
    H.tap(250); // equal to Dee: matching him doesn't count
    expect(t.g().hostReact).toBe('in');
    expect(t.g().myReact.result).toMatchObject({ ms: 250 }); // his own (the desk shows "in", never the number)
    t.h.game({ type: 'ffReveal', n: t.n() });
    expect(t.tv().ff.attempt.beatHost).toEqual([t.a, t.b]);
    expect(t.tv().ff.attempt.results.host).toMatchObject({ ms: 250 });
    expect(t.tv().ff.attempt.winners).toEqual([t.a]); // he never wins or blocks the ordinary points
    expect(t.g().ff.ruleHolder).toBe(t.a);
    expect(t.score()).toEqual({ [t.a]: 15, [t.b]: 5, [t.d]: 0 });
    expect(keys(t)).toContain(`perfect-timing:bth:ff:${t.a}=5`);
    expect(t.h.state.ledger.some((e) => e.contestantId === 'host')).toBe(false); // the Host never scores
    expect(() => t.h.game({ type: 'ffReveal', n: t.n() })).toThrow(/Already/);
  });

  it('a Host false start or missing tap awards NO bonus; contestants still play normally', () => {
    const t = setup({ hostPlays: true });
    t.h.game({ type: 'ffArm' });
    host(t).early(); // before GO
    t.toGo();
    t.tap(t.a, 300);
    t.tap(t.b, 200);
    t.tap(t.d, 400);
    t.h.game({ type: 'ffReveal', n: t.n() });
    expect(t.tv().ff.attempt.results.host).toMatchObject({ falseStart: true });
    expect(t.score()).toEqual({ [t.a]: 0, [t.b]: 10, [t.d]: 0 });

    const u = setup({ hostPlays: true });
    u.h.game({ type: 'ffArm' });
    u.toGo();
    u.tap(u.a, 300);
    u.tap(u.b, 200);
    u.tap(u.d, 400);
    u.h.game({ type: 'ffClose', n: u.n() }); // recovery: his screen failed — closes him as missing
    u.h.game({ type: 'ffReveal', n: u.n() });
    expect(u.tv().ff.attempt.results.host).toMatchObject({ missing: true, ms: null });
    expect(u.score()).toEqual({ [u.a]: 0, [u.b]: 10, [u.d]: 0 });
  });

  it('stopwatch example: 1 s target — Host 1.250, A 1.100 (+10 +5), B 0.800 (+5), C 1.400 (0); exactly once; undo-safe', () => {
    const t = setup({ hostPlays: true });
    const H = host(t);
    t.h.game({ type: 'ffArm' });
    t.toGo();
    t.tap(t.a, 200);
    t.tap(t.b, 300);
    t.tap(t.d, 400);
    H.early(); // invalid → no Fastest Finger bonus
    t.h.game({ type: 'ffReveal', n: t.n() });
    t.h.game({ type: 'ffRule' });
    t.h.game({ type: 'next' });
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 0, [t.d]: 0 });
    t.open();
    [[t.a, 1100], [t.b, 800], [t.d, 1400]].forEach(([id, ms]) => {
      t.sw(id as string, 'running', 0);
      t.lock(id as string, ms as number);
    });
    expect(t.tv().challenge.hostLocked).toBe(false);
    expect(() => t.h.game({ type: 'swReveal', n: t.cn() })).toThrow(/your own stopwatch/);
    H.run(1250);
    expect(t.tv().challenge.hostLocked).toBe(true);
    expect(JSON.stringify(t.tv())).not.toContain('1250'); // hidden until the reveal
    expect(t.g().myWatch.status).toBe('locked');
    t.h.game({ type: 'swReveal', n: t.cn() });
    const c = t.tv().challenge;
    expect(c.winners).toEqual([t.a]);
    expect(c.host).toMatchObject({ pid: 'host', ms: 1250, diff: 250 });
    expect(c.beatHost).toEqual([t.a, t.b]);
    expect(t.score()).toEqual({ [t.a]: 25, [t.b]: 5, [t.d]: 0 });
    expect(() => t.h.game({ type: 'swReveal', n: t.cn() })).toThrow(/Already/);
    t.undo();
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 0, [t.d]: 0 });
    t.h.game({ type: 'swReveal', n: t.cn() });
    expect(t.score()).toEqual({ [t.a]: 25, [t.b]: 5, [t.d]: 0 });
    expect(keys(t).filter((k) => k.includes(':bth:'))).toEqual([`perfect-timing:bth:c1:${t.a}=5`, `perfect-timing:bth:c1:${t.b}=5`]);
  });

  it('matching his difference does not qualify; a skipped Host attempt awards nothing', () => {
    const t = setup({ hostPlays: true });
    t.h.game({ type: 'ffArm' });
    t.toGo();
    t.tap(t.a, 200);
    t.tap(t.b, 300);
    t.tap(t.d, 400);
    t.h.game({ type: 'ffClose', n: t.n() });
    t.h.game({ type: 'ffReveal', n: t.n() });
    t.h.game({ type: 'ffRule' });
    t.h.game({ type: 'next' });
    t.open();
    [[t.a, 900], [t.b, 1100], [t.d, 1300]].forEach(([id, ms]) => {
      t.sw(id as string, 'running', 0);
      t.lock(id as string, ms as number);
    });
    host(t).run(1100); // diff 100 = A's and B's diff
    t.h.game({ type: 'swReveal', n: t.cn() });
    expect(t.tv().challenge.beatHost).toEqual([]);
    expect(t.tv().challenge.winners).toEqual([t.a, t.b]);
    t.h.game({ type: 'next' });
    t.open();
    [[t.a, 2000], [t.b, 2100], [t.d, 2200]].forEach(([id, ms]) => {
      t.sw(id as string, 'running', 0);
      t.lock(id as string, ms as number);
    });
    t.h.game({ type: 'swNoAttempt', n: t.cn(), pid: 'host' }); // recovery: he couldn't play
    t.h.game({ type: 'swReveal', n: t.cn() });
    expect(t.tv().challenge.host).toMatchObject({ ms: null, diff: null });
    expect(t.tv().challenge.beatHost).toEqual([]);
    expect(t.h.state.ledger.filter((e) => e.key.includes(':bth:'))).toHaveLength(0);
  });
});
