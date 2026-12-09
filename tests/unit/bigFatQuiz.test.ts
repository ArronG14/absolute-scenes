import { describe, expect, it } from 'vitest';
import { harness } from './helpers';
import { totals } from '../../src/engine/show';

const PTS = 10; // placeholder points from content JSON

describe('Stage 1 — Fastest Finger First', () => {
  function toFirstQuestion() {
    const h = harness({ revealMsPerWord: 100 });
    const ids = h.startGame();
    expect(h.hostGame().stepType).toBe('stageIntro');
    h.next();
    expect(h.hostGame().stepType).toBe('question');
    return { h, ids };
  }

  it('buzzers are disabled until Start Question', () => {
    const { h, ids } = toFirstQuestion();
    expect(() => h.player(ids[0], { type: 'buzz', qid: h.qid() })).toThrow(/locked/i);
    expect(h.view({ role: 'player', contestantId: ids[0] }).game.control.state).toBe('locked');
  });

  it('exactly one winner under near-simultaneous presses; all others rejected', () => {
    const { h, ids } = toFirstQuestion();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[1], { type: 'buzz', qid });
    expect(() => h.player(ids[0], { type: 'buzz', qid })).toThrow();
    expect(() => h.player(ids[2], { type: 'buzz', qid })).toThrow();
    expect(() => h.player(ids[1], { type: 'buzz', qid })).toThrow(); // repeated press
    const run = h.hostGame().run;
    expect(run.status).toBe('buzzed');
    expect(run.buzzer.winner).toBe(ids[1]);
    for (const id of ids) {
      const st = h.view({ role: 'player', contestantId: id }).game.control.state;
      expect(st).toBe(id === ids[1] ? 'won' : 'lost');
    }
  });

  it('an early buzz freezes the reveal at the current word', () => {
    const { h, ids } = toFirstQuestion();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.advance(250); // words 1 + floor(250/100) = 3
    h.player(ids[0], { type: 'buzz', qid });
    const r1 = h.hostGame().run.reveal;
    expect(r1.startedAt).toBeNull();
    expect(r1.base).toBe(3);
    h.advance(5000);
    expect(h.hostGame().run.reveal.base).toBe(3); // still frozen
  });

  it('correct awards points once and reveals the full question', () => {
    const { h, ids } = toFirstQuestion();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: true });
    expect(() => h.game({ type: 'judge', qid, correct: true })).toThrow(); // retried host action
    const run = h.hostGame().run;
    expect(run.status).toBe('correct');
    expect(run.reveal.base).toBe(run.reveal.totalWords);
    expect(totals(h.state)[ids[0]]).toBe(PTS);
    expect(h.state.ledger).toHaveLength(1);
  });

  it('Correction 04: incorrect locks that contestant out and reopens the buzzers at once for the others (no steal step)', () => {
    const { h, ids } = toFirstQuestion();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.advance(150);
    h.player(ids[0], { type: 'buzz', qid });
    const frozenAt = h.hostGame().run.reveal.base;
    expect(() => h.player(ids[1], { type: 'buzz', qid })).toThrow(); // atomic: buzzers closed while answering
    h.game({ type: 'judge', qid, correct: false });
    const run = h.hostGame().run;
    expect(run.status).toBe('live');
    expect(run.buzzer.open).toBe(true);
    expect(run.buzzer.eligible).toEqual([ids[1], ids[2]]);
    expect(run.reveal.base).toBe(frozenAt); // resumes where it froze
    expect(run.reveal.startedAt).not.toBeNull();
    expect(h.view({ role: 'player', contestantId: ids[0] }).game.control.state).toBe('excluded');
    expect(h.view({ role: 'player', contestantId: ids[1] }).game.control.state).toBe('active');
    expect(() => h.player(ids[0], { type: 'buzz', qid })).toThrow(/out/i);
    h.player(ids[2], { type: 'buzz', qid });
    expect(() => h.player(ids[1], { type: 'buzz', qid })).toThrow(); // first press still wins atomically
    h.game({ type: 'judge', qid, correct: true });
    expect(totals(h.state)).toMatchObject({ [ids[0]]: 0, [ids[1]]: 0, [ids[2]]: PTS });
    expect(h.state.ledger).toHaveLength(1);
  });

  it('Correction 04: all three wrong → lockouts clear and all buzzers reopen; repeats until correct or the Host reveals', () => {
    const { h, ids } = toFirstQuestion();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    for (let cycle = 0; cycle < 2; cycle++) {
      for (let i = 0; i < 3; i++) {
        h.player(ids[i], { type: 'buzz', qid });
        h.game({ type: 'judge', qid, correct: false });
      }
      const run = h.hostGame().run;
      expect(run.status).toBe('live');
      expect(run.buzzer.open).toBe(true);
      expect([...run.buzzer.eligible].sort()).toEqual([...ids].sort());
      ids.forEach((id) => expect(h.view({ role: 'player', contestantId: id }).game.control.state).toBe('active'));
    }
    expect(h.state.ledger).toHaveLength(0); // wrong answers never score
    // The Host can end the question at any point.
    h.game({ type: 'revealAnswer', qid });
    expect(h.hostGame().run.status).toBe('unanswered');
    expect(h.view({ role: 'tv' }).game.question.answer).toBeTruthy();
    expect(() => h.player(ids[0], { type: 'buzz', qid })).toThrow();
    h.next();
    const qid2 = h.qid();
    expect(qid2).not.toBe(qid);
    h.game({ type: 'startQuestion', qid: qid2 });
    h.player(ids[0], { type: 'buzz', qid: qid2 });
    expect(h.hostGame().run.buzzer.winner).toBe(ids[0]); // eligibility resets for the next question
  });

  it('stale actions for a previous question are rejected', () => {
    const { h, ids } = toFirstQuestion();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: true });
    const cursor = h.hostGame().cursor;
    h.next();
    expect(() => h.game({ type: 'next', from: cursor })).toThrow(/stale/i); // double-tap Next
    const qid2 = h.qid();
    h.game({ type: 'startQuestion', qid: qid2 });
    expect(() => h.player(ids[1], { type: 'buzz', qid })).toThrow(/stale/i);
  });

  it('TV and players never see the answer before judgement; TV sees question text', () => {
    const { h, ids } = toFirstQuestion();
    const qid = h.qid();
    const answer = h.hostGame().question.answer;
    h.game({ type: 'startQuestion', qid });
    const tv = JSON.stringify(h.view({ role: 'tv' }));
    const pl = JSON.stringify(h.view({ role: 'player', contestantId: ids[0] }));
    expect(tv).not.toContain(answer);
    expect(pl).not.toContain(answer);
    expect(pl).not.toContain(h.hostGame().question.text); // phones do not get FFF text
    expect(h.view({ role: 'tv' }).game.question.text).toContain('celebrity son');
  });
});

describe('Stage 2 — Typed Answers', () => {
  function toTyped(seconds = 30) {
    const h = harness({ typedSeconds: seconds, revealMsPerWord: 100 });
    const ids = h.startGame();
    while (h.hostGame().stage.kind !== 'typed') {
      const g = h.hostGame();
      if (g.stepType === 'question') {
        h.game({ type: 'startQuestion', qid: g.question.id });
        h.game({ type: 'revealAnswer', qid: g.question.id });
      }
      h.next();
    }
    h.next(); // past stage intro
    return { h, ids };
  }

  it('inputs open immediately with a 30s deadline; lock is final; drafts are private', () => {
    const { h, ids } = toTyped();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    const run = h.hostGame().run;
    expect(run.deadline - run.startedAt).toBe(30_000);
    h.player(ids[0], { type: 'draft', qid, text: 'Sydn' });
    expect(h.hostGame().run.subs[ids[0]].text).toBeNull();
    expect(h.hostGame().run.subs[ids[0]].typing).toBe(true);
    expect(JSON.stringify(h.view({ role: 'tv' }))).not.toContain('Sydn');
    h.player(ids[0], { type: 'lock', qid, text: 'Canberra' });
    expect(() => h.player(ids[0], { type: 'lock', qid, text: 'Other' })).toThrow(/already/i);
    expect(h.hostGame().run.subs[ids[0]].text).toBe('Canberra');
    // Grading can happen as answers arrive, and can be changed before reveal.
    h.game({ type: 'grade', qid, contestantId: ids[0], correct: false });
    h.game({ type: 'grade', qid, contestantId: ids[0], correct: true });
    expect(() => h.game({ type: 'grade', qid, contestantId: ids[1], correct: true })).toThrow(/not been locked/);
    expect(JSON.stringify(h.view({ role: 'tv' }))).not.toContain('Canberra');
    expect(JSON.stringify(h.view({ role: 'player', contestantId: ids[1] }))).not.toContain('Canberra');
  });

  it('timeout locks drafts, marks empty answers incorrect, reveal waits for grades', () => {
    const { h, ids } = toTyped(30);
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'lock', qid, text: 'Canberra' });
    h.player(ids[1], { type: 'draft', qid, text: 'Sydney ' });
    expect(() => h.game({ type: 'reveal', qid })).toThrow(/closed/);
    h.advance(29_999);
    expect(h.hostGame().run.status).toBe('open');
    h.advance(1);
    const run = h.hostGame().run;
    expect(run.status).toBe('closed');
    expect(run.closeReason).toBe('timeout');
    expect(run.subs[ids[1]].text).toBe('Sydney');
    expect(run.subs[ids[2]]).toMatchObject({ text: '', grade: false, autoGraded: true });
    expect(() => h.player(ids[1], { type: 'lock', qid, text: 'late' })).toThrow(/closed/);
    h.game({ type: 'grade', qid, contestantId: ids[0], correct: true });
    expect(() => h.game({ type: 'reveal', qid })).toThrow(/grade/i);
    h.game({ type: 'grade', qid, contestantId: ids[1], correct: false });
    expect(h.state.ledger).toHaveLength(0); // no points before the public reveal
    h.game({ type: 'reveal', qid });
    expect(() => h.game({ type: 'reveal', qid })).toThrow(); // retried
    expect(totals(h.state)).toMatchObject({ [ids[0]]: PTS, [ids[1]]: 0, [ids[2]]: 0 });
    const tv = h.view({ role: 'tv' }).game;
    expect(tv.run.subs[ids[0]]).toMatchObject({ answer: 'Canberra', correct: true, points: PTS });
    expect(tv.question.answer).toBe('Spain');
    expect(h.view({ role: 'player', contestantId: ids[0] }).game.result).toMatchObject({ correct: true, points: PTS });
  });

  it('all three locked submissions stop the timer early', () => {
    const { h, ids } = toTyped();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    ids.forEach((id) => h.player(id, { type: 'lock', qid, text: 'x' }));
    expect(h.hostGame().run).toMatchObject({ status: 'closed', closeReason: 'allLocked' });
  });

  it('host can end submissions early', () => {
    const { h, ids } = toTyped();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'draft', qid, text: 'abc' });
    h.game({ type: 'endSubmissions', qid });
    expect(h.hostGame().run).toMatchObject({ status: 'closed', closeReason: 'host' });
    expect(h.hostGame().run.subs[ids[0]].text).toBe('abc');
  });
});

describe('Stages 3 & 4 — Multiple Choice and True/False', () => {
  function toKind(kind: 'multipleChoice' | 'trueFalse', autoLock = true) {
    const h = harness({ revealMsPerWord: 100, autoLockSelectionOnTimeout: autoLock });
    const ids = h.startGame();
    while (h.hostGame().stage.kind !== kind) {
      const g = h.hostGame();
      if (g.stepType === 'question') {
        const qid = g.question.id;
        h.game({ type: 'startQuestion', qid });
        if (g.stage.kind === 'fastestFinger') h.game({ type: 'revealAnswer', qid });
        else if (g.stage.kind === 'typed') {
          h.game({ type: 'endSubmissions', qid });
          h.game({ type: 'reveal', qid });
        } else {
          h.advance(60_000);
          h.game({ type: 'reveal', qid });
        }
      }
      h.next();
    }
    h.next();
    return { h, ids };
  }

  it('options and countdown open only after the reveal; auto-graded; reveal awards points', () => {
    const { h, ids } = toKind('multipleChoice');
    const qid = h.qid();
    const correct = h.hostGame().question.correct;
    h.game({ type: 'startQuestion', qid });
    const run = h.hostGame().run;
    expect(run.deadline - run.opensAt).toBe(15_000);
    expect(() => h.player(ids[0], { type: 'select', qid, option: 'A' })).toThrow(/not open/);
    expect(h.view({ role: 'player', contestantId: ids[0] }).game.control.options).toBeNull();
    h.advance(run.opensAt - h.now);
    expect(h.view({ role: 'player', contestantId: ids[0] }).game.control.options).toHaveLength(4);
    const wrong = correct === 'A' ? 'B' : 'A';
    h.player(ids[0], { type: 'select', qid, option: wrong });
    h.player(ids[0], { type: 'select', qid, option: correct }); // can change before lock
    h.player(ids[0], { type: 'lock', qid });
    expect(() => h.player(ids[0], { type: 'select', qid, option: wrong })).toThrow(/locked/);
    h.player(ids[1], { type: 'lock', qid, option: wrong });
    expect(() => h.player(ids[2], { type: 'lock', qid, option: 'Z' })).toThrow(/invalid/i);
    h.player(ids[2], { type: 'lock', qid, option: correct });
    expect(h.hostGame().run.status).toBe('closed');
    expect(JSON.stringify(h.view({ role: 'tv' }).game.run.subs)).not.toContain(correct + ':');
    expect(h.view({ role: 'tv' }).game.question.correct).toBeNull();
    expect(h.state.ledger).toHaveLength(0);
    h.game({ type: 'reveal', qid });
    expect(totals(h.state)).toMatchObject({ [ids[0]]: PTS, [ids[1]]: 0, [ids[2]]: PTS });
    expect(h.view({ role: 'tv' }).game.question.correct).toBe(correct);
  });

  it('timeout auto-locks current selection (proposed default) and unanswered is incorrect', () => {
    const { h, ids } = toKind('trueFalse');
    const qid = h.qid();
    const correct = h.hostGame().question.correct;
    h.game({ type: 'startQuestion', qid });
    const run = h.hostGame().run;
    expect(run.deadline - run.opensAt).toBe(10_000);
    h.advance(run.opensAt - h.now);
    h.player(ids[0], { type: 'select', qid, option: correct });
    h.advance(10_000);
    const closed = h.hostGame().run;
    expect(closed.status).toBe('closed');
    expect(closed.subs[ids[0]]).toMatchObject({ locked: true, autoLocked: true, correct: true });
    expect(closed.subs[ids[1]]).toMatchObject({ locked: false, correct: false });
    h.game({ type: 'reveal', qid });
    expect(totals(h.state)[ids[0]]).toBe(PTS);
  });

  it('with auto-lock disabled, an unconfirmed selection counts as unanswered', () => {
    const { h, ids } = toKind('trueFalse', false);
    const qid = h.qid();
    const correct = h.hostGame().question.correct;
    h.game({ type: 'startQuestion', qid });
    h.advance(h.hostGame().run.opensAt - h.now);
    h.player(ids[0], { type: 'select', qid, option: correct });
    h.advance(60_000);
    expect(h.hostGame().run.subs[ids[0]]).toMatchObject({ locked: false, correct: false });
  });
});

describe('Full game', () => {
  it('plays all 20 questions across four stages and reaches the next-game transition', () => {
    const h = harness({ revealMsPerWord: 10 });
    const ids = h.startGame();
    let questions = 0;
    const stagesSeen: string[] = [];
    while (h.hostGame().stepType !== 'complete') {
      const g = h.hostGame();
      if (g.stepType === 'stageIntro') stagesSeen.push(g.stage.kind);
      if (g.stepType === 'question') {
        questions++;
        const qid = g.question.id;
        h.game({ type: 'startQuestion', qid });
        if (g.stage.kind === 'fastestFinger') {
          h.player(ids[0], { type: 'buzz', qid });
          h.game({ type: 'judge', qid, correct: true });
        } else if (g.stage.kind === 'typed') {
          ids.forEach((id) => h.player(id, { type: 'lock', qid, text: id === ids[1] ? g.question.answer : 'nope' }));
          ids.forEach((id) => h.game({ type: 'grade', qid, contestantId: id, correct: id === ids[1] }));
          h.game({ type: 'reveal', qid });
        } else {
          h.advance(h.hostGame().run.opensAt - h.now);
          ids.forEach((id) => h.player(id, { type: 'lock', qid, option: id === ids[2] ? g.question.correct : g.stage.kind === 'trueFalse' ? (g.question.correct === 'true' ? 'false' : 'true') : g.question.correct === 'A' ? 'B' : 'A' }));
          h.game({ type: 'reveal', qid });
        }
      }
      h.next();
    }
    expect(questions).toBe(20);
    expect(stagesSeen).toEqual(['fastestFinger', 'typed', 'multipleChoice', 'trueFalse']);
    expect(totals(h.state)).toEqual({ [ids[0]]: 5 * PTS, [ids[1]]: 5 * PTS, [ids[2]]: 10 * PTS });
    h.host({ type: 'show.finishGame' });
    h.host({ type: 'show.revealRound' });
    expect(h.state.phase).toBe('roundEnd'); // round-winner celebration first
    h.host({ type: 'show.endRound' });
    expect(h.state.phase).toBe('transition');
    expect(h.state.gameIndex).toBe(1);
    h.host({ type: 'show.introduceGame' }); // Game 02 follows, scores carried over
    expect(h.state.phase).toBe('gameIntro');
    expect(totals(h.state)[ids[2]]).toBe(10 * PTS);
  });
});

describe('Undo of host grading (Game 01)', () => {
  function toFff() {
    const h = harness({ revealMsPerWord: 100 });
    const ids = h.startGame();
    h.next();
    return { h, ids };
  }
  const undo = (h: ReturnType<typeof harness>) => h.host({ type: 'show.undo', rev: h.view({ role: 'host' }).undo.rev });

  it('undoes a wrong CORRECT judgement including the points', () => {
    const { h, ids } = toFff();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: true });
    expect(totals(h.state)[ids[0]]).toBe(PTS);
    expect(h.view({ role: 'host' }).undo.label).toBe('Marked Alice correct');
    undo(h);
    expect(totals(h.state)[ids[0]]).toBe(0);
    expect(h.state.ledger).toHaveLength(0);
    const run = h.hostGame().run;
    expect(run.status).toBe('buzzed');
    expect(run.buzzer.winner).toBe(ids[0]);
    expect(run.attempts).toHaveLength(0);
    expect(h.view({ role: 'host' }).undo).toBeNull(); // one step only
    h.game({ type: 'judge', qid, correct: false });
    expect(h.hostGame().run.buzzer.eligible).toEqual([ids[1], ids[2]]);
  });

  it('undoes a wrong INCORRECT judgement and restores eligibility', () => {
    const { h, ids } = toFff();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[1], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: false });
    expect(h.hostGame().run.buzzer.eligible).not.toContain(ids[1]);
    undo(h);
    expect(h.hostGame().run.buzzer.eligible).toContain(ids[1]);
    h.game({ type: 'judge', qid, correct: true });
    expect(totals(h.state)[ids[1]]).toBe(PTS);
  });

  it('refuses to undo once the game has moved on (next buzz, next question)', () => {
    const { h, ids } = toFff();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: false });
    const staleRev = h.view({ role: 'host' }).undo.rev;
    h.player(ids[1], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: true });
    expect(() => h.host({ type: 'show.undo', rev: staleRev })).toThrow(/Nothing to undo|Too late/);
    h.next();
    expect(() => h.host({ type: 'show.undo', rev: h.state.rev })).toThrow(/Nothing to undo/);
    expect(totals(h.state)[ids[1]]).toBe(PTS);
  });

  it('a stale or duplicated undo request cannot apply twice', () => {
    const { h, ids } = toFff();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: true });
    const rev = h.view({ role: 'host' }).undo.rev;
    h.host({ type: 'show.undo', rev });
    expect(() => h.host({ type: 'show.undo', rev })).toThrow();
  });

  it('undoes a typed reveal so grades can be corrected, then re-reveal scores once', () => {
    const h = harness({ revealMsPerWord: 10 });
    const ids = h.startGame();
    while (h.hostGame().stage?.kind !== 'typed') {
      const g = h.hostGame();
      if (g.stepType === 'question') {
        h.game({ type: 'startQuestion', qid: g.question.id });
        h.game({ type: 'revealAnswer', qid: g.question.id });
      }
      h.next();
    }
    h.next();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    ids.forEach((id) => h.player(id, { type: 'lock', qid, text: 'x' }));
    ids.forEach((id) => h.game({ type: 'grade', qid, contestantId: id, correct: id === ids[0] }));
    h.game({ type: 'reveal', qid });
    expect(totals(h.state)[ids[0]]).toBe(PTS);
    undo(h);
    expect(h.hostGame().run.status).toBe('closed');
    expect(totals(h.state)[ids[0]]).toBe(0);
    h.game({ type: 'grade', qid, contestantId: ids[1], correct: true });
    h.game({ type: 'reveal', qid });
    expect(totals(h.state)).toMatchObject({ [ids[0]]: PTS, [ids[1]]: PTS, [ids[2]]: 0 });
  });

  it('an incorrect judgement can be undone back to the buzzed state', () => {
    const { h, ids } = toFff();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: false });
    expect(h.hostGame().run.status).toBe('live');
    undo(h);
    expect(h.hostGame().run.status).toBe('buzzed');
    h.game({ type: 'judge', qid, correct: true });
    expect(totals(h.state)[ids[0]]).toBe(PTS);
  });
});
