/**
 * Final gameplay (12 Dec): Specialist Subjects wheel, Back Your Boy / Calling Bullshit predictions,
 * the surprise Host Challenge with a temporary questionmaster, and Blind Bet's symmetrical ±5.
 * Uses only the DUMMY guest bank or test stand-ins — never the real Arsenal questions.
 */
import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { GUEST_ID } from '../../src/engine/games/specialistRound/engine';
import { simActions } from '../../src/engine/sims';
import { playerAction, totals } from '../../src/engine/show';
import { harness, specContent } from './helpers';

const REVEAL = specContent.settings.prediction!.revealMs;
const SPIN = specContent.settings.wheel!.spinMs;
const BANK = Array.from({ length: 30 }, (_, i) => ({ id: `t${i + 1}`, question: `Stand-in host question ${i + 1}?`, answer: `Stand-in answer ${i + 1}` }));

function setup(opts: { rehearsal?: boolean; bank?: boolean; random?: () => number; sims?: boolean } = {}) {
  let r = 0;
  const h = harness({}, { rehearsal: opts.rehearsal, privateGuestBank: () => (opts.bank === false ? null : BANK), random: opts.random ?? (() => (r++ % 3) / 3) });
  const ids = [h.join('Alise', 'tomato').id, h.join('Keisha', 'cobalt').id, h.join('Keira', 'lime').id];
  if (opts.sims) h.state = { ...h.state, contestants: h.state.contestants.map((c) => ({ ...c, sim: c.id !== ids[0] })) };
  h.state = { ...h.state, phase: 'gameIntro', gameIndex: lineupIndex('specialist-round') };
  h.host({ type: 'show.startGame' });
  const g = () => h.hostGame();
  const tv = () => h.view({ role: 'tv' }).game;
  const phone = (cid: string) => h.view({ role: 'player', contestantId: cid }).game;
  const spin = () => {
    h.game({ type: 'spin' });
    return g().current as string;
  };
  const predictAll = (pick: 'back' | 'bs' | ((pid: string) => 'back' | 'bs')) => {
    h.advance(SPIN);
    const target = g().current;
    for (const p of g().predictions.predictors) h.player(p, { type: 'predict', target, pick: typeof pick === 'function' ? pick(p) : pick });
  };
  const reveal = () => {
    h.game({ type: 'revealPredictions', pid: g().current });
    h.advance(REVEAL);
  };
  const play = (correct: number, wrong = 0) => {
    const pid = g().current;
    h.game({ type: 'startTurn', pid });
    for (let i = 0; i < correct; i++) h.game({ type: 'judge', pid, index: g().turn.index, result: 'correct' });
    for (let i = 0; i < wrong; i++) h.game({ type: 'judge', pid, index: g().turn.index, result: 'incorrect' });
    if (g().turn.status !== 'done') {
      h.advance(120_000);
      h.game({ type: 'finishNoFinal', pid });
    }
    h.game({ type: 'nextParticipant', pid });
    return pid;
  };
  const fullTurn = (correct: number, pick: 'back' | 'bs' | ((pid: string) => 'back' | 'bs') = 'back') => {
    const pid = spin();
    predictAll(pick);
    reveal();
    play(correct);
    return pid;
  };
  const qmJudge = (cid: string, result: string) => h.player(cid, { type: 'qmJudge', index: g().turn.index, result });
  return { h, ids, g, tv, phone, spin, predictAll, reveal, play, fullTurn, qmJudge };
}

const gameJson = (v: any) => JSON.stringify(v.game);

describe('Specialist Subjects — the wheel', () => {
  it('equal odds over the contestants still to play; each is picked once; the last is automatic; the Host is never on it', () => {
    const t = setup({ random: () => 0.99 });
    const first = t.spin();
    expect(t.tv().spin.pool).toEqual(t.ids);
    expect(first).toBe(t.ids[2]); // 0.99 → the last of three
    expect(t.tv().spin.auto).toBe(false);
    expect(() => t.h.game({ type: 'spin' })).toThrow(/Finish the current turn/); // a reload / double tap can't reroll
    t.predictAll('back');
    t.reveal();
    t.play(3);
    const second = t.spin();
    expect(t.tv().spin.pool).toEqual([t.ids[0], t.ids[1]]);
    expect(second).toBe(t.ids[1]);
    t.predictAll('back');
    t.reveal();
    t.play(3);
    const third = t.spin();
    expect(third).toBe(t.ids[0]);
    expect(t.tv().spin).toMatchObject({ pool: [t.ids[0]], auto: true });
    for (const v of [t.tv(), t.g()]) expect(v.spin.pool).not.toContain(GUEST_ID);
  });

  it('a done contestant can never come back; the result is saved (not rerolled on reconnect)', () => {
    const t = setup({ random: () => 0 });
    const a = t.fullTurn(2);
    const saved = (t.h.state.game as any).spin;
    expect(t.g().remaining).not.toContain(a);
    const b = t.spin();
    expect(b).not.toBe(a);
    expect((t.h.state.game as any).spin.seq).toBe(saved.seq + 1);
    // Views are pure: building them again never changes the pick.
    expect(t.tv().spin.pick).toBe(b);
    expect(t.tv().spin.pick).toBe(b);
  });
});

describe('Specialist Subjects — predictions', () => {
  it('private until both lock; locked is final; no self-prediction; reveal then the Host starts the clock', () => {
    const t = setup();
    const target = t.spin();
    const [p1, p2] = t.g().predictions.predictors;
    expect([p1, p2]).not.toContain(target);
    expect(() => t.h.player(p1, { type: 'predict', target, pick: 'back' })).toThrow(/still spinning/);
    t.h.advance(SPIN);
    expect(() => t.h.player(target, { type: 'predict', target, pick: 'back' })).toThrow(/own round/);
    t.h.player(p1, { type: 'predict', target, pick: 'bs' });
    expect(() => t.h.player(p1, { type: 'predict', target, pick: 'back' })).toThrow(/locked/);
    // Nobody else learns the pick — only "locked".
    expect(t.tv().predictions).toMatchObject({ locked: { [p1]: true, [p2]: false }, picks: null });
    expect(t.phone(p2).myPrediction).toBeNull();
    expect(t.phone(target).myPrediction).toBeNull();
    expect(t.phone(p1).myPrediction).toEqual({ pick: 'bs' });
    expect(gameJson(t.h.view({ role: 'tv' }))).not.toContain('"bs"');
    expect(() => t.h.game({ type: 'revealPredictions', pid: target })).toThrow(/Waiting for both/);
    expect(() => t.h.game({ type: 'startTurn', pid: target })).toThrow(/Reveal the predictions/);
    t.h.player(p2, { type: 'predict', target, pick: 'back' });
    t.h.game({ type: 'revealPredictions', pid: target });
    expect(t.tv().predictions.picks).toEqual({ [p1]: 'bs', [p2]: 'back' });
    expect(() => t.h.game({ type: 'startTurn', pid: target })).toThrow(/land/);
    t.h.advance(REVEAL);
    t.h.game({ type: 'startTurn', pid: target }); // manual: the Host enjoys the moment first
    expect(t.g().turn.status).toBe('active');
  });

  it('15+ correct = success: right calls +20, wrong calls −20, exactly once; undo reverses them', () => {
    const t = setup({ random: () => 0 });
    const target = t.spin();
    const [p1, p2] = t.g().predictions.predictors;
    t.predictAll((p) => (p === p1 ? 'back' : 'bs'));
    t.reveal();
    t.h.game({ type: 'startTurn', pid: target });
    for (let i = 0; i < 15; i++) t.h.game({ type: 'judge', pid: target, index: t.g().turn.index, result: 'correct' });
    t.h.advance(120_000);
    t.h.game({ type: 'judge', pid: target, index: t.g().turn.index, result: 'incorrect' }); // final question: ends the turn
    expect(t.g().turn.predictionResults).toEqual([{ pid: p1, pick: 'back', points: 20 }, { pid: p2, pick: 'bs', points: -20 }]);
    const tot = totals(t.h.state);
    expect(tot[p1]).toBe(20);
    expect(tot[p2]).toBe(-20);
    expect(t.h.state.ledger.filter((e) => e.key.includes(':predict:'))).toHaveLength(2);
    t.h.host({ type: 'show.undo', rev: t.h.view({ role: 'host' }).undo.rev });
    expect(t.h.state.ledger.filter((e) => e.key.includes(':predict:'))).toHaveLength(0);
    t.h.game({ type: 'judge', pid: target, index: t.g().turn.index, result: 'correct' });
    expect(t.h.state.ledger.filter((e) => e.key.includes(':predict:'))).toHaveLength(2);
    t.h.game({ type: 'nextParticipant', pid: target });
    expect(t.h.state.ledger.filter((e) => e.key.includes(':predict:'))).toHaveLength(2);
  });

  it('14 correct = failure; prediction points never touch the performance score; a dead phone is settled by the Host', () => {
    const t = setup({ random: () => 0 });
    const target = t.spin();
    const [p1, p2] = t.g().predictions.predictors;
    t.h.advance(SPIN);
    t.h.player(p1, { type: 'predict', target, pick: 'back' });
    t.h.game({ type: 'adminPredict', target, pid: p2, pick: 'bs' }); // phone died: told the Host
    expect(() => t.h.game({ type: 'adminPredict', target, pid: p1, pick: 'bs' })).toThrow(/already locked/);
    t.reveal();
    t.play(14);
    const st = t.g().standings;
    expect(st.find((r: any) => r.pid === p1)).toMatchObject({ predictions: -20, performance: 0 });
    expect(st.find((r: any) => r.pid === p2)).toMatchObject({ predictions: 20 });
    expect(st.find((r: any) => r.pid === target)).toMatchObject({ performance: 70 + 10 + 10, predictions: 0 }); // 14 × 5 + the 10-correct milestone + perfect round
  });
});

describe('Specialist Subjects — the surprise Host Challenge', () => {
  it('stays concealed from the TV and phones until revealed; never in rules, standings or the wheel', () => {
    const t = setup();
    for (let i = 0; i < 3; i++) {
      for (const v of [t.h.view({ role: 'tv' }), ...t.ids.map((id) => t.h.view({ role: 'player', contestantId: id }))]) {
        const json = gameJson(v);
        expect(json).not.toContain('"guest":true');
        expect(json).not.toContain('Arsenal');
        expect(json).not.toContain('"The Host"');
        expect(json).not.toContain('Stand-in');
      }
      t.fullTurn(2);
    }
    expect(t.tv()).toMatchObject({ allDone: true, hostChallenge: null, leaderboard: null });
    expect(t.tv().participants).toHaveLength(3);
    expect(() => t.h.game({ type: 'showLeaderboard' })).toThrow(/Host Challenge/); // no winner declared yet
    t.h.game({ type: 'revealSurprise' });
    expect(t.tv().hostChallenge).toMatchObject({ subject: 'Arsenal', name: 'The Host', beatHostPoints: 20, questionmaster: { id: t.ids[0] }, started: false });
  });

  it('Alise runs the Host’s round from her phone; questions go only to her; permissions end with the round', () => {
    const t = setup();
    const [alise, keisha] = t.ids;
    for (let i = 0; i < 3; i++) t.fullTurn(2);
    t.h.game({ type: 'revealSurprise' });
    expect(() => t.h.player(alise, { type: 'qmStart' })).toThrow(/questionmaster/); // not in the chair yet
    t.h.game({ type: 'startHostChallenge' });
    expect(t.phone(alise).qm.question.question).toBe('Stand-in host question 1?');
    expect(t.phone(keisha).qm).toBeNull();
    for (const v of [t.h.view({ role: 'tv' }), t.h.view({ role: 'host' }), t.h.view({ role: 'player', contestantId: keisha })]) expect(JSON.stringify(v)).not.toContain('Stand-in');
    expect(() => t.h.player(keisha, { type: 'qmStart' })).toThrow(/Only the questionmaster/);
    t.h.player(alise, { type: 'qmStart' });
    t.qmJudge(alise, 'correct');
    t.qmJudge(alise, 'correct');
    expect(() => t.h.player(alise, { type: 'qmJudge', index: 0, result: 'correct' })).toThrow(/Stale/); // double tap
    t.qmJudge(alise, 'pass');
    t.h.player(alise, { type: 'qmUndo', seq: 3 });
    expect(t.g().turn.summary).toMatchObject({ correct: 2, passed: 0 });
    expect(t.phone(alise).qm.question.question).toBe('Stand-in host question 3?');
    // A reconnect is just a fresh view: same question, same clock (deadline never moves).
    const deadline = t.g().turn.deadline;
    expect(t.phone(alise).turn.deadline).toBe(deadline);
    t.h.advance(120_000);
    t.h.player(alise, { type: 'qmFinish' });
    expect(t.g().turn.status).toBe('done');
    expect(t.h.state.ledger.some((e) => e.contestantId === GUEST_ID)).toBe(false);
    t.h.game({ type: 'nextParticipant', pid: GUEST_ID });
    expect(t.phone(alise).qm).toBeNull(); // revoked with the round
    expect(() => t.h.player(alise, { type: 'qmUndo', seq: 2 })).toThrow(/questionmaster/);
  });

  it('beat the Host: +20 to each strictly better performance, ties and lower get nothing, exactly once; round winner includes everything', () => {
    const t = setup({ random: () => 0 });
    const [alise, keisha, keira] = t.ids;
    // Perfect rounds (+10): Alise 12 correct = 80, Keisha 10 = 70, Keira 8 = 50. Everyone calls bullshit.
    const order: Record<string, number> = { [alise]: 12, [keisha]: 10, [keira]: 8 };
    for (let i = 0; i < 3; i++) {
      const pid = t.spin();
      t.predictAll('bs'); // nobody reaches 15 → every call right: +20 each, twice
      t.reveal();
      t.play(order[pid]);
    }
    t.h.game({ type: 'revealSurprise' });
    t.h.game({ type: 'startHostChallenge' });
    t.h.player(alise, { type: 'qmStart' });
    for (let i = 0; i < 10; i++) t.qmJudge(alise, 'correct'); // the Host: 10 correct, perfect = 70 — Keisha ties
    t.h.advance(120_000);
    t.h.player(alise, { type: 'qmFinish' });
    t.h.game({ type: 'nextParticipant', pid: GUEST_ID });
    t.h.game({ type: 'revealHostResults' });
    expect(t.tv().hostChallenge.results.rows).toEqual([
      { pid: alise, performance: 80, beat: true, points: 20 },
      { pid: keisha, performance: 70, beat: false, points: 0 },
      { pid: keira, performance: 50, beat: false, points: 0 },
    ]);
    expect(() => t.h.game({ type: 'revealHostResults' })).toThrow(/Already/);
    expect(t.h.state.ledger.filter((e) => e.key.includes(':bth:'))).toHaveLength(1);
    t.h.game({ type: 'showLeaderboard' });
    const lb = t.tv().leaderboard;
    expect(lb.map((r: any) => [r.pid, r.performance, r.predictions, r.hostBonus, r.score])).toEqual([
      [alise, 80, 40, 20, 140],
      [keisha, 70, 40, 0, 110],
      [keira, 50, 40, 0, 90],
    ]);
    expect(lb.some((r: any) => r.pid === GUEST_ID)).toBe(false);
    t.h.host({ type: 'show.finishGame' });
    const round = t.h.state.social!.rounds.find((r) => r.gameId === 'specialist-round')!;
    expect(round.scores.map((x) => x.id).sort()).toEqual([...t.ids].sort()); // the Host is never a round participant
    expect(round.winners).toEqual([alise]);
    expect(round.scores.find((x) => x.id === alise)!.score).toBe(140);
  });
});

describe('Specialist Subjects — rehearsal sims', () => {
  it('simulated seats predict, and a simulated questionmaster runs the Host’s round to the end', () => {
    const t = setup({ rehearsal: true, sims: true });
    const runSims = (ms: number) => {
      for (let i = 0; i < ms / 500; i++) {
        t.h.advance(500);
        for (const a of simActions(t.h.state, t.h.env())) {
          try {
            t.h.state = playerAction(t.h.state, a.contestantId, a.action, t.h.env(), a.channel as never).state;
          } catch {
            /* a stale sim action is simply refused, as on a real phone */
          }
        }
      }
    };
    for (let i = 0; i < 3; i++) {
      const pid = t.spin();
      runSims(SPIN + 8000);
      for (const p of t.g().predictions.predictors) if (!t.g().predictions.locked[p]) t.h.player(p, { type: 'predict', target: pid, pick: 'back' });
      t.reveal();
      t.play(1);
    }
    // Make Alise's seat simulated for the questionmaster flow.
    t.h.state = { ...t.h.state, contestants: t.h.state.contestants.map((c) => ({ ...c, sim: true })) };
    t.h.game({ type: 'revealSurprise' });
    t.h.game({ type: 'startHostChallenge' });
    runSims(130_000);
    expect(t.g().turn.status).toBe('done');
    expect(t.g().turn.summary.resolved).toBeGreaterThan(5);
  });
});

describe('Blind Bet — symmetrical ±5 predictions', () => {
  it('content: right call +5, wrong call −5 for both picks', () => {
    // Exercised end-to-end in blindBet.test.ts; pinned here so the values can't drift.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const bb = require('../../content/games/08-the-blind-bet.json');
    expect(bb.settings.prediction).toMatchObject({ backPass: 5, backFail: -5, bsPass: -5, bsFail: 5 });
  });
});
