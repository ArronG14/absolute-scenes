import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { harness, specContent } from './helpers';
import { wholeShow } from './helpers';
import { totals } from '../../src/engine/show';
import { GUEST_ID, performanceTitle, rankRows, summarise } from '../../src/engine/games/specialistRound/engine';
import { parseGuestBank, validateSpecContent, type SpecQuestion } from '../../src/engine/games/specialistRound/content';

const TOTAL = 30;

const REVEAL = specContent.settings.prediction!.revealMs;

function setup(opts: { rehearsal?: boolean; privateBank?: SpecQuestion[] | null; names?: [string, string][]; random?: () => number } = {}) {
  const h = harness({}, { rehearsal: opts.rehearsal, privateGuestBank: () => opts.privateBank ?? null, random: opts.random });
  const names = opts.names ?? [
    ['Alice', 'tomato'],
    ['Bob', 'cobalt'],
    ['Dee', 'mint'],
  ];
  const ids = names.map(([n, c]) => h.join(n, c).id);
  h.state = { ...h.state, phase: 'gameIntro', gameIndex: lineupIndex('specialist-round') };
  h.host({ type: 'show.startGame' });
  const g = () => h.hostGame();
  const tv = () => h.view({ role: 'tv' }).game;
  /** Puts a contestant in the chair (recovery path, no wheel), settles both predictions as "no call", reveals them and lets them land. */
  const pick = (pid: string) => {
    h.game({ type: 'select', pid });
    for (const p of g().predictions?.predictors ?? []) h.game({ type: 'adminPredict', target: pid, pid: p, pick: null });
    if (g().predictions) {
      h.game({ type: 'revealPredictions', pid });
      h.advance(REVEAL);
    }
  };
  const start = (pid: string) => h.game({ type: 'startTurn', pid });
  const judge = (pid: string, result: string, index = g().turn.index) => h.game({ type: 'judge', pid, index, result });
  const undo = () => h.host({ type: 'show.undo', rev: h.view({ role: 'host' }).undo.rev });
  const run = (pid: string, results: string[]) => {
    pick(pid);
    start(pid);
    for (const r of results) judge(pid, r);
  };
  return { h, ids, g, tv, pick, start, judge, undo, run };
}

const hist = (c: number, i: number, p = 0) =>
  [...Array(c).fill('correct'), ...Array(i).fill('incorrect'), ...Array(p).fill('pass')].map((result, index) => ({ qid: `q${index}`, index, result, at: 0, afterExpiry: false }));

describe('Game 07 — content', () => {
  it('all 90 approved questions load in the approved order and wording', () => {
    expect(validateSpecContent(specContent)).toEqual([]);
    const [friends, kuwtk, vic] = specContent.banks;
    expect([friends.subject, kuwtk.subject, vic.subject]).toEqual(['Friends', 'Keeping Up with the Kardashians', 'Victorious']);
    for (const b of specContent.banks) {
      expect(b.questions).toHaveLength(30);
      expect(b.questions.map((q) => q.id)).toEqual(Array.from({ length: 30 }, (_, i) => `${b.id}-${String(i + 1).padStart(2, '0')}`));
    }
    expect(friends.questions[0]).toMatchObject({ question: "What is the name of Ross's pet monkey?", answer: 'Marcel' });
    expect(friends.questions[29].answer).toBe('Jack and Erica (either order)');
    expect(kuwtk.questions[11].question).toBe("What magazine was Kim posing for when Kris said, ‘You're doing amazing, sweetie’?");
    expect(kuwtk.questions[18].answer).toBe('A $100 bill');
    expect(kuwtk.questions[27]).toMatchObject({ question: 'In which month of 2025 did Kim Kardashian publicly announce that she had failed the California bar exam?', answer: 'November' });
    expect(vic.questions[4].question).toBe('What fruit do André and Robbie dress up as when trying to win a PearPad?');
    expect(vic.questions[18].answer).toBe('Ke$ha');
    expect(vic.questions[29].answer).toBe('A zombie');
    // Dummy guest bank only — never the real Arsenal questions.
    expect(specContent.dummyGuestBank.questions.every((q) => q.question.startsWith('DUMMY ARSENAL QUESTION'))).toBe(true);
  });
});

describe('Game 07 — performance titles and achievements (cosmetic)', () => {
  it.each([
    [25, 2, 'MASTER SPECIALIST'],
    [30, 0, 'MASTER SPECIALIST'],
    [25, 3, 'SUPERFAN'],
    [24, 2, 'SPECIALIST'],
    [18, 2, 'SPECIALIST'],
    [18, 3, 'SUPERFAN'],
    [17, 0, 'SUPERFAN'],
    [15, 9, 'SUPERFAN'],
    [14, 0, 'DEDICATED FAN'],
    [10, 5, 'DEDICATED FAN'],
    [9, 0, 'CASUAL VIEWER'],
    [5, 1, 'CASUAL VIEWER'],
    [4, 0, 'QUESTIONABLE SPECIALISM'],
    [0, 0, 'QUESTIONABLE SPECIALISM'],
  ])('%i correct, %i incorrect → %s', (c, i, title) => expect(performanceTitle(c, i)).toBe(title));

  it('Perfect Round (amended): ≥1 correct and no incorrect answers or passes, however many answered; +10 once finished', () => {
    expect(summarise(hist(1, 0) as never, TOTAL).achievements).toEqual(['PERFECT ROUND']);
    expect(summarise(hist(3, 0) as never, TOTAL)).toMatchObject({ achievements: ['PERFECT ROUND'], points: 15 + 10, perfectBonus: 10 });
    expect(summarise(hist(3, 0, 5) as never, TOTAL).achievements).toEqual([]); // passes break it now
    expect(summarise(hist(0, 0, 4) as never, TOTAL).achievements).toEqual([]);
    expect(summarise(hist(10, 1) as never, TOTAL).achievements).toEqual([]);
    expect(summarise(hist(3, 0) as never, TOTAL, false).perfectBonus).toBe(0); // only when the turn is over
  });
  it('approved scoring: 5 per correct + stacking milestones at 10/15/20/25/30 (+10/+15/+20/+25/+30)', () => {
    const pts = (c: number, i = 1) => summarise(hist(c, i) as never, TOTAL).points;
    expect(pts(9)).toBe(45);
    expect(pts(10)).toBe(60);
    expect(pts(15)).toBe(100);
    expect(pts(20)).toBe(145);
    expect(pts(25)).toBe(195);
    expect(summarise(hist(30, 0) as never, TOTAL).points).toBe(260); // 150 + 100 milestones + 10 perfect
  });
  it('Clean Sweep: all 30 correct, listed first (supersedes the Perfect Round celebration); cosmetic', () => {
    const s = summarise(hist(30, 0) as never, TOTAL);
    expect(s.achievements[0]).toBe('CLEAN SWEEP');
    expect(s.points).toBe(260);
    expect(s.title).toBe('MASTER SPECIALIST');
  });
  it('accuracy excludes passes and is null when nothing was answered', () => {
    expect(summarise(hist(6, 2, 10) as never, TOTAL)).toMatchObject({ accuracy: 75, resolved: 18, passed: 10 });
    expect(summarise(hist(0, 0, 3) as never, TOTAL).accuracy).toBeNull();
    expect(summarise([], TOTAL).accuracy).toBeNull();
  });
  it('leaderboard ranks share ties (1, 1, 3)', () => {
    expect(rankRows([{ score: 10 }, { score: 22 }, { score: 22 }, { score: 4 }]).map((r) => [r.score, r.rank])).toEqual([
      [22, 1],
      [22, 1],
      [10, 3],
      [4, 4],
    ]);
  });
});

describe('Game 07 — participants and setup', () => {
  it('three contestants (the Host never listed); Alise gets Friends by name; the hidden Host wears his reserved colour', () => {
    const t = setup({ names: [['Keisha', 'tomato'], ['Alise', 'cobalt'], ['Sam', 'mint']] });
    const ps = t.g().participants;
    expect(ps.map((p: { name: string; subject: string }) => `${p.name}:${p.subject}`)).toEqual([
      'Keisha:Keeping Up with the Kardashians',
      'Alise:Friends',
      'Sam:Victorious',
    ]);
    const guest = (t.h.state.game as any).participants.find((p: { guest: boolean }) => p.guest);
    expect(guest.id).toBe(GUEST_ID);
    expect(guest.colour).toBe('host'); // final amendment §1: reserved for him, so it can never clash
  });
  it('host can swap subjects before the first turn only', () => {
    const t = setup();
    t.h.game({ type: 'assign', pid: t.ids[2], bankId: 'friends' });
    const ps = t.g().participants;
    expect(ps.find((p: { id: string }) => p.id === t.ids[2]).bankId).toBe('friends');
    expect(ps.find((p: { id: string }) => p.id === t.ids[0]).bankId).toBe('victorious');
    t.pick(t.ids[0]);
    t.start(t.ids[0]);
    expect(() => t.h.game({ type: 'assign', pid: t.ids[1], bankId: 'friends' })).toThrow(/locked/);
  });
});

describe('Game 07 — turns', () => {
  it('Correct / Incorrect / Pass each advance immediately; +5 only for correct; host sees the next Q at once', () => {
    const t = setup();
    const a = t.ids[0];
    t.pick(a);
    expect(t.g().turn.status).toBe('preview');
    expect(t.g().question.id).toBe('friends-01'); // preview of the first question
    t.start(a);
    expect(t.g().turn.deadline - t.g().turn.startedAt).toBe(120_000);
    t.judge(a, 'correct');
    expect(t.g().question.id).toBe('friends-02');
    t.judge(a, 'incorrect');
    t.judge(a, 'pass');
    expect(t.g().questionNumber).toBe(4);
    expect(t.g().turn.summary).toMatchObject({ correct: 1, incorrect: 1, passed: 1 });
    expect(totals(t.h.state)[a]).toBe(5);
    expect(t.h.state.ledger).toHaveLength(1);
  });

  it('milestones and the perfect bonus enter the ledger exactly once; undo removes a milestone with its judgement', () => {
    const t = setup();
    const a = t.ids[0];
    t.pick(a);
    t.start(a);
    for (let i = 0; i < 10; i++) t.judge(a, 'correct');
    expect(totals(t.h.state)[a]).toBe(60);
    expect(t.h.state.ledger.filter((e) => e.key.endsWith(':milestone:10'))).toHaveLength(1);
    t.undo();
    expect(totals(t.h.state)[a]).toBe(45);
    expect(t.h.state.ledger.some((e) => e.key.includes('milestone'))).toBe(false);
    t.judge(a, 'correct');
    expect(totals(t.h.state)[a]).toBe(60);
    t.h.advance(120_000);
    t.judge(a, 'correct'); // final question after the horn: 11 correct, no wrong/pass → perfect
    expect(totals(t.h.state)[a]).toBe(55 + 10 + 10);
    expect(t.h.state.ledger.filter((e) => e.key.endsWith(':perfect'))).toHaveLength(1);
    expect(t.g().turn.summary).toMatchObject({ points: 75, perfectBonus: 10 });
  });

  it('rapid duplicate / stale judgements cannot advance twice', () => {
    const t = setup();
    const a = t.ids[0];
    t.pick(a);
    t.start(a);
    t.judge(a, 'correct', 0);
    expect(() => t.judge(a, 'correct', 0)).toThrow(/Stale/); // the double tap
    expect(() => t.judge(t.ids[1], 'correct', 1)).toThrow(/not in the chair/);
    expect(t.g().turn.index).toBe(1);
    expect(t.h.state.ledger).toHaveLength(1);
  });

  it('all 30 resolved before time stops the clock and ends the turn', () => {
    const t = setup();
    const a = t.ids[0];
    t.pick(a);
    t.start(a);
    t.h.advance(30_000);
    for (let i = 0; i < 30; i++) t.judge(a, 'correct');
    const turn = t.g().turn;
    expect(turn).toMatchObject({ status: 'done', endReason: 'exhausted', remainingMs: 90_000 });
    expect(turn.summary.achievements[0]).toBe('CLEAN SWEEP');
    expect(() => t.judge(a, 'correct', 30)).toThrow(/not running/); // never repeats or invents questions
    expect(totals(t.h.state)[a]).toBe(260);
  });

  it('at expiry one final answer may be judged; no further question starts', () => {
    const t = setup();
    const a = t.ids[0];
    t.pick(a);
    t.start(a);
    t.judge(a, 'correct');
    t.h.advance(119_999);
    t.judge(a, 'pass'); // just before the horn: advances to Q3
    t.h.advance(1); // horn
    expect(t.tv().turn.status).toBe('active');
    expect(() => t.h.game({ type: 'finishNoFinal', pid: 'nobody' })).toThrow();
    t.judge(a, 'correct'); // the final question already being answered
    const turn = t.g().turn;
    expect(turn).toMatchObject({ status: 'done', endReason: 'time', index: 2 });
    expect(turn.summary).toMatchObject({ correct: 2, passed: 1, resolved: 3 });
    expect(() => t.judge(a, 'correct', 2)).toThrow(/not running/); // at most one post-expiry credit
    expect(totals(t.h.state)[a]).toBe(10); // a pass means no perfect bonus
  });

  it('finish without a final answer only after expiry, and awards nothing', () => {
    const t = setup();
    const a = t.ids[0];
    t.pick(a);
    t.start(a);
    expect(() => t.h.game({ type: 'finishNoFinal', pid: a })).toThrow(/not run out/);
    t.h.advance(120_000);
    t.h.game({ type: 'finishNoFinal', pid: a });
    expect(t.g().turn).toMatchObject({ status: 'done', endReason: 'time' });
    expect(t.g().turn.summary.resolved).toBe(0);
    expect(t.h.state.ledger).toHaveLength(0);
  });

  it('undo corrects the latest judgement, reverses the point and never adds time', () => {
    const t = setup();
    const a = t.ids[0];
    t.pick(a);
    t.start(a);
    const deadline = t.g().turn.deadline;
    t.judge(a, 'correct');
    t.h.advance(5_000);
    t.undo();
    expect(t.g().turn.index).toBe(0);
    expect(t.g().turn.deadline).toBe(deadline);
    expect(t.h.state.ledger).toHaveLength(0);
    t.judge(a, 'incorrect');
    expect(t.g().turn.summary).toMatchObject({ correct: 0, incorrect: 1 });
  });

  it('undoing the final post-expiry judgement reopens only that final question', () => {
    const t = setup();
    const a = t.ids[0];
    t.pick(a);
    t.start(a);
    t.h.advance(120_000);
    t.judge(a, 'correct');
    expect(t.g().turn.status).toBe('done');
    t.undo();
    expect(t.g().turn).toMatchObject({ status: 'active', index: 0 });
    t.judge(a, 'incorrect');
    expect(t.g().turn).toMatchObject({ status: 'done', endReason: 'time' });
    expect(totals(t.h.state)[a]).toBe(0);
  });

  it('undo is unavailable once the host moves to the next participant (completed turns stay closed)', () => {
    const t = setup();
    const a = t.ids[0];
    t.run(a, Array(30).fill('pass'));
    t.h.game({ type: 'nextParticipant', pid: a });
    expect(t.h.view({ role: 'host' }).undo).toBeNull();
    expect(() => t.pick(a)).toThrow(/already had their turn/);
  });

  it('TV and phones never receive question or answer text', () => {
    const t = setup();
    t.pick(t.ids[0]);
    t.start(t.ids[0]);
    t.judge(t.ids[0], 'correct');
    for (const v of [t.h.view({ role: 'tv' }), t.h.view({ role: 'player', contestantId: t.ids[1] }), t.h.view({ role: 'player', contestantId: t.ids[0] })]) {
      const json = JSON.stringify(v);
      for (const q of specContent.banks[0].questions.slice(0, 3)) {
        expect(json).not.toContain(q.question);
        expect(json).not.toContain(`"${q.answer}"`);
      }
    }
  });
});

describe('Game 07 — private guest bank', () => {
  const good = Array.from({ length: 30 }, (_, i) => ({ id: `a${i + 1}`, question: `Test Arsenal question ${i + 1}?`, answer: `Answer ${i + 1}`, accept: ['alt'] }));

  it('validates the import format with clear errors', () => {
    expect(parseGuestBank(JSON.stringify({ questions: good }), 30)).toMatchObject({ ok: true });
    expect(parseGuestBank(JSON.stringify(good), 30)).toMatchObject({ ok: true }); // bare list allowed
    const bad = (x: unknown) => {
      const r = parseGuestBank(typeof x === 'string' ? x : JSON.stringify(x), 30);
      return r.ok ? [] : r.errors;
    };
    expect(bad('{oops')[0]).toMatch(/Not valid JSON/);
    expect(bad({ nope: [] })[0]).toMatch(/"questions" list/);
    expect(bad({ questions: good.slice(0, 29) })[0]).toMatch(/exactly 30 questions \(found 29\)/);
    expect(bad({ questions: [...good.slice(0, 29), { id: 'a1', question: 'x', answer: 'y' }] }).join()).toMatch(/duplicate id "a1"/);
    expect(bad({ questions: [...good.slice(0, 29), { id: 'z', question: '', answer: 'y' }] }).join()).toMatch(/question 30: missing "question"/);
    expect(bad({ questions: [...good.slice(0, 29), { id: 'z', question: 'q', answer: ' ' }] }).join()).toMatch(/missing "answer"/);
    expect(bad({ questions: [...good.slice(0, 29), { id: 'z', question: 'q', answer: 'a', accept: 'nope' }] }).join()).toMatch(/"accept" must be a list/);
  });

  it('live show uses the private bank; rehearsal always uses the dummy bank; no bank = no Host Challenge live', () => {
    const priv = parseGuestBank(JSON.stringify({ questions: good }), 30);
    const qs = priv.ok ? priv.questions : [];
    const toHost = (t: ReturnType<typeof setup>) => {
      for (const id of t.ids) finishQuick(t, id);
      t.h.game({ type: 'revealSurprise' });
      t.h.game({ type: 'startHostChallenge' });
    };
    const live = setup({ privateBank: qs });
    toHost(live);
    expect(live.g().question).toBeNull(); // the Host is answering: never on his desk
    expect(live.g().usesDummy).toBe(false);
    const qmView = live.h.view({ role: 'player', contestantId: live.ids[0] }).game;
    expect(qmView.qm.question.question).toBe('Test Arsenal question 1?');
    expect(JSON.stringify(live.h.view({ role: 'tv' }))).not.toContain('Test Arsenal');
    expect(JSON.stringify(live.h.view({ role: 'host' }))).not.toContain('Test Arsenal');
    const reh = setup({ privateBank: qs, rehearsal: true });
    toHost(reh);
    expect(reh.h.view({ role: 'player', contestantId: reh.ids[0] }).game.qm.question.question).toMatch(/^DUMMY ARSENAL QUESTION 01/);
    expect(reh.g().usesDummy).toBe(true);
    const none = setup({ privateBank: null });
    for (const id of none.ids) finishQuick(none, id);
    expect(none.g().hostBank.ready).toBe(false);
    expect(() => none.h.game({ type: 'revealSurprise' })).toThrow(/isn’t imported/);
    none.h.game({ type: 'skipHostChallenge' });
    none.h.game({ type: 'showLeaderboard' });
    expect(none.tv().leaderboard).toHaveLength(3);
  });
});

/** Plays one contestant's turn with no answers (time runs out) and returns to the wheel. */
function finishQuick(t: ReturnType<typeof setup>, pid: string, results: string[] = []) {
  t.pick(pid);
  t.start(pid);
  for (const r of results) t.judge(pid, r);
  if (t.g().turn.status !== 'done') {
    t.h.advance(120_000);
    t.h.game({ type: 'finishNoFinal', pid });
  }
  t.h.game({ type: 'nextParticipant', pid });
}

describe('Show lineup: ten enabled games, Back Chat and 06B kept but off', () => {
  it('display codes 1–10 enabled; Back Chat (11) and 06B disabled but kept; restoring them is configuration only', () => {
    const h = harness();
    const lineup = h.view({ role: 'host' }).lineup as { id: string; code: string; implemented: boolean; disabled: boolean }[];
    expect(lineup.map((g) => `${g.code}:${g.id}`)).toEqual([
      '1:big-fat-quiz', '2:bullshit-or-britain', '3:out-of-order', '4:shot-in-the-dark', '5:the-connection',
      '6:outlasted', '7:name-that-tune', '8:perfect-timing', '9:specialist-round', '10:blind-bet', '11:back-chat', '6B:finish-that-lyric',
    ]);
    expect(lineup.some((g) => g.id === 'jeopardy')).toBe(false);
    expect(lineup.filter((g) => g.implemented).map((g) => g.code)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(lineup.find((g) => g.id === 'finish-that-lyric')).toMatchObject({ disabled: true, implemented: false });
    expect(lineup.find((g) => g.id === 'back-chat')).toMatchObject({ disabled: true, implemented: false });
    // Restoring Back Chat and 06B is configuration only.
    const on = harness({}, { whole: { ...wholeShow, disabledGames: [] } });
    expect((on.view({ role: 'host' }).lineup as { implemented: boolean; code: string }[]).filter((g) => g.implemented).map((g) => g.code)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '6B']);
  });
});
