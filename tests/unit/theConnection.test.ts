import { describe, expect, it } from 'vitest';
import { connContent, harness } from './helpers';
import { totals } from '../../src/engine/show';
import { isFrozen } from '../../src/engine/games/theConnection/engine';
import { validateConnContent } from '../../src/engine/games/theConnection/content';

function setup() {
  const h = harness();
  const ids = h.startAt(4);
  const g = () => h.hostGame();
  const qid = () => g().question.id as string;
  const run = () => g().run;
  const act = (type: string, extra: Record<string, unknown> = {}) => h.game({ type, qid: qid(), ...extra });
  const start = () => act('start');
  const clue = () => act('revealClue', { clue: run().clues + 1 });
  const hint = () => act('revealHint', { hint: run().hints + 1 });
  const buzz = (cid: string) => h.player(cid, { type: 'buzz', qid: qid() });
  const judge = (correct: boolean) => act('judge', { correct });
  const reopen = () => act('reopen');
  const frozen = (cid: string) => isFrozen(run().freezes[cid], run().clues, h.now);
  const undo = () => h.host({ type: 'show.undo', rev: h.view({ role: 'host' }).undo.rev });
  return { h, ids, g, qid, run, act, start, clue, hint, buzz, judge, reopen, frozen, undo };
}

describe('Game 05 — content', () => {
  it('eleven approved connections, exact clue order preserved, unverified', () => {
    expect(validateConnContent(connContent)).toEqual([]);
    expect(connContent.questions).toHaveLength(11);
    expect(connContent.questions[0].clues).toEqual(["Piano's white keys", 'Deck of cards', 'Weeks in a year']);
    expect(connContent.questions[10].answer).toBe('Glass');
    expect(connContent.questions.every((q) => q.verification === 'unverified')).toBe(true);
  });
});

describe('Game 05 — buzzing and scoring', () => {
  it('buzzers open on clue 1; exactly one winner under simultaneous presses; progression disabled while judging', () => {
    const t = setup();
    expect(() => t.buzz(t.ids[0])).toThrow(/locked/);
    t.start();
    expect(t.run()).toMatchObject({ clues: 1, buzzerOpen: true, status: 'live' });
    t.buzz(t.ids[1]);
    expect(() => t.buzz(t.ids[0])).toThrow(/Too late/);
    expect(() => t.buzz(t.ids[2])).toThrow(/Too late/);
    expect(() => t.buzz(t.ids[1])).toThrow(/already answering/);
    expect(t.run()).toMatchObject({ winner: t.ids[1], buzzPoints: 10, status: 'buzzed' });
    expect(() => t.clue()).toThrow(/Judge/);
    expect(() => t.act('revealAnswer')).toThrow(/Judge/);
  });

  it.each([
    [1, 0, 10],
    [2, 0, 7],
    [3, 0, 5],
    [3, 1, 3],
    [3, 2, 2],
  ])('correct at clues=%i hints=%i → +%i (captured at buzz)', (clues, hints, pts) => {
    const t = setup();
    t.start();
    while (t.run().clues < clues) t.clue();
    while (t.run().hints < hints) t.hint();
    t.buzz(t.ids[0]);
    expect(t.run().buzzPoints).toBe(pts);
    t.judge(true);
    expect(() => t.judge(true)).toThrow(); // retried host action
    expect(totals(t.h.state)[t.ids[0]]).toBe(pts);
    expect(t.h.state.ledger).toHaveLength(1);
    expect(t.run().status).toBe('resolved');
  });

  it('hints are sequential and only after all three clues; host-only reveal gives no points', () => {
    const t = setup();
    t.start();
    expect(() => t.act('revealHint', { hint: 1 })).toThrow(/after all three clues/);
    t.clue();
    t.clue();
    expect(() => t.act('revealHint', { hint: 2 })).toThrow(/Stale/);
    t.hint();
    t.hint();
    expect(() => t.act('revealHint', { hint: 3 })).toThrow(/Both hints/);
    expect(() => t.act('revealClue', { clue: 4 })).toThrow(/All three/);
    t.act('revealAnswer');
    expect(t.run().resolution).toMatchObject({ type: 'revealed' });
    expect(t.h.state.ledger).toHaveLength(0);
    expect(t.h.view({ role: 'tv' }).game.run.answer).toBe(connContent.questions[0].answer);
  });

  it('a duplicated clue reveal (double tap) cannot skip a clue', () => {
    const t = setup();
    t.start();
    t.act('revealClue', { clue: 2 });
    expect(() => t.act('revealClue', { clue: 2 })).toThrow(/Stale/);
    expect(t.run().clues).toBe(2);
  });
});

describe('Game 05 — freezing (locked rules)', () => {
  it('wrong after clue 1 → frozen until clue 2; the others reopen automatically (final amendment)', () => {
    const t = setup();
    t.start();
    t.buzz(t.ids[0]);
    t.judge(false);
    expect(t.run().freezes[t.ids[0]]).toMatchObject({ type: 'clue', untilClue: 2 });
    expect(t.run()).toMatchObject({ status: 'live', buzzerOpen: true, awaitingReopen: false });
    expect(() => t.reopen()).toThrow(/not waiting/); // no Reopen step any more
    t.h.advance(60_000);
    expect(t.frozen(t.ids[0])).toBe(true); // clue freezes don't time out
    expect(() => t.buzz(t.ids[0])).toThrow(/frozen/);
    t.buzz(t.ids[1]);
    t.judge(false);
    // Two contestants frozen simultaneously; the third reopens at once.
    expect(t.frozen(t.ids[0]) && t.frozen(t.ids[1])).toBe(true);
    expect(t.run().buzzerOpen).toBe(true);
    t.buzz(t.ids[2]);
    t.judge(false);
    // Nobody eligible: buzzers stay shut until the next clue (existing progression).
    expect(t.run()).toMatchObject({ buzzerOpen: false, awaitingReopen: false });
    expect(() => t.buzz(t.ids[2])).toThrow(/frozen/);
    t.clue(); // clue 2 thaws both and opens buzzers
    expect(t.frozen(t.ids[0]) || t.frozen(t.ids[1])).toBe(false);
    expect(t.run().buzzerOpen).toBe(true);
    t.buzz(t.ids[0]);
    expect(t.run().buzzPoints).toBe(7);
  });

  it('wrong after clue 2 → frozen until clue 3', () => {
    const t = setup();
    t.start();
    t.clue();
    t.buzz(t.ids[2]);
    t.judge(false);
    expect(t.run().freezes[t.ids[2]]).toMatchObject({ type: 'clue', untilClue: 3 });
    expect(() => t.buzz(t.ids[2])).toThrow(/frozen/);
    t.clue();
    expect(t.frozen(t.ids[2])).toBe(false);
    t.buzz(t.ids[2]);
    t.judge(true);
    expect(totals(t.h.state)[t.ids[2]]).toBe(5);
  });

  it('wrong after clue 3 or a hint → 10-second freeze that hints never clear; unlimited attempts', () => {
    const t = setup();
    t.start();
    t.clue();
    t.clue();
    t.buzz(t.ids[0]);
    t.judge(false);
    const f = t.run().freezes[t.ids[0]];
    expect(f).toMatchObject({ type: 'timed' });
    expect(f.until - f.at).toBe(10_000);
    t.hint(); // hint during a timed freeze
    expect(t.frozen(t.ids[0])).toBe(true);
    expect(() => t.buzz(t.ids[0])).toThrow(/frozen/);
    t.h.advance(9_999);
    expect(() => t.buzz(t.ids[0])).toThrow(/frozen/);
    t.h.advance(1);
    expect(t.frozen(t.ids[0])).toBe(false);
    t.buzz(t.ids[0]); // second attempt
    expect(t.run().buzzPoints).toBe(3);
    t.judge(false); // wrong again at hint 1 → another 10 s
    expect(t.run().freezes[t.ids[0]]).toMatchObject({ type: 'timed' });
    t.buzz(t.ids[1]);
    t.judge(false);
    t.buzz(t.ids[2]);
    t.judge(false);
    // Everyone frozen (timed): the window stays open, so play resumes as each freeze lapses.
    expect(t.ids.every((id) => t.frozen(id))).toBe(true);
    expect(t.run().buzzerOpen).toBe(true);
    t.h.advance(10_000);
    t.buzz(t.ids[1]);
    t.judge(true);
    expect(totals(t.h.state)[t.ids[1]]).toBe(3); // captured at hint 1
    expect(t.run().attempts).toHaveLength(5);
    expect(t.h.state.ledger.every((e) => e.points > 0)).toBe(true); // no deductions
  });

  it('timed freezes expire independently; a thawed contestant still needs the buzzer free', () => {
    const t = setup();
    t.start();
    t.clue();
    t.clue();
    t.buzz(t.ids[0]);
    t.judge(false);
    expect(t.run().buzzerOpen).toBe(true); // reopened automatically for the others
    t.h.advance(11_000);
    expect(t.frozen(t.ids[0])).toBe(false);
    t.buzz(t.ids[1]);
    expect(() => t.buzz(t.ids[0])).toThrow(/Too late/); // someone else holds it
  });
});

describe('Game 05 — undo, privacy, progression', () => {
  it('undo a wrong INCORRECT removes the freeze and restores the buzz', () => {
    const t = setup();
    t.start();
    t.clue();
    t.clue();
    t.buzz(t.ids[0]);
    t.judge(false);
    t.undo();
    expect(t.run()).toMatchObject({ status: 'buzzed', winner: t.ids[0], buzzPoints: 5 });
    expect(t.run().freezes[t.ids[0]]).toBeNull();
    t.judge(true);
    expect(totals(t.h.state)[t.ids[0]]).toBe(5);
  });

  it('undo a wrong CORRECT reverses the points exactly once', () => {
    const t = setup();
    t.start();
    t.buzz(t.ids[1]);
    t.judge(true);
    expect(totals(t.h.state)[t.ids[1]]).toBe(10);
    const rev = t.h.view({ role: 'host' }).undo.rev;
    t.undo();
    expect(totals(t.h.state)[t.ids[1]]).toBe(0);
    expect(() => t.h.host({ type: 'show.undo', rev })).toThrow();
    t.judge(false);
    expect(t.run().freezes[t.ids[1]]).toMatchObject({ type: 'clue', untilClue: 2 });
    expect(totals(t.h.state)[t.ids[1]]).toBe(0);
  });

  it('undo unavailable once play moves on', () => {
    const t = setup();
    t.start();
    t.buzz(t.ids[0]);
    t.judge(false);
    t.clue();
    expect(t.h.view({ role: 'host' }).undo).toBeNull();
  });

  it('concealed clues, hints and the answer are never sent to TV or phones', () => {
    const t = setup();
    const q = connContent.questions[0];
    t.start();
    for (const v of [t.h.view({ role: 'tv' }), t.h.view({ role: 'player', contestantId: t.ids[0] })]) {
      const json = JSON.stringify(v);
      expect(json).toContain(q.clues[0]);
      expect(json).not.toContain(q.clues[1]);
      expect(json).not.toContain(q.clues[2]);
      for (const hint of q.hints) expect(json).not.toContain(hint);
      expect(json).not.toContain(q.explanation);
      expect(v.game.run.answer).toBeNull();
    }
  });

  it('manual progression across all eleven connections; stale next rejected', () => {
    const t = setup();
    for (let i = 0; i < 11; i++) {
      t.start();
      expect(() => t.h.game({ type: 'next', from: i })).toThrow(/Resolve/);
      t.buzz(t.ids[i % 3]);
      t.judge(true);
      t.h.advance(60_000);
      expect(t.g().number).toBe(i + 1); // never auto-advances
      t.h.game({ type: 'next', from: i });
      expect(() => t.h.game({ type: 'next', from: i })).toThrow(/Stale/);
    }
    expect(t.g().complete).toBe(true);
    expect(Object.values(totals(t.h.state)).reduce((a, b) => a + b, 0)).toBe(110);
  });
});
