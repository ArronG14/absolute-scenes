import { describe, expect, it } from 'vitest';
import { harness, sitdContent } from './helpers';
import { totals } from '../../src/engine/show';
import { precisionFor, scoreShot } from '../../src/engine/games/shotInTheDark/engine';
import { parseGuess, validateSitdContent } from '../../src/engine/games/shotInTheDark/content';

const S = sitdContent.settings;
const p = (answer: number, guess: number) => precisionFor(answer, guess, S).points;

describe('Game 04 — precision bonus (locked, inclusive, exact integer comparisons)', () => {
  it('exact and ±1 earn +30 before any percentage rule', () => {
    expect(p(2618, 2618)).toBe(30);
    expect(p(2618, 2617)).toBe(30);
    expect(p(2618, 2619)).toBe(30);
    expect(p(2618, 2616)).toBe(15); // error 2 → 0.076%
    expect(p(1, 0)).toBe(30); // ±1 even when that is 100%
    expect(p(1, 2)).toBe(30);
    expect(p(1, 3)).toBe(0); // 200%
  });
  it('1% / 3% / 5% boundaries are inclusive; just outside drops a tier', () => {
    const A = 10_000; // 1% = 100, 3% = 300, 5% = 500
    expect(p(A, A + 100)).toBe(15);
    expect(p(A, A + 101)).toBe(10);
    expect(p(A, A - 300)).toBe(10);
    expect(p(A, A - 301)).toBe(5);
    expect(p(A, A + 500)).toBe(5);
    expect(p(A, A + 501)).toBe(0);
  });
  it('uses exact comparisons, not rounded displayed percentages', () => {
    // 2,618: 1% = 26.18 → error 26 is ≤1%, 27 is not (27/2618 = 1.031%, displays as "1.03%").
    expect(p(2618, 2618 + 26)).toBe(15);
    expect(p(2618, 2618 + 27)).toBe(10);
    // 3% of 2618 = 78.54 → 78 in, 79 out.
    expect(p(2618, 2618 - 78)).toBe(10);
    expect(p(2618, 2618 - 79)).toBe(5);
    // 5% = 130.9 → 130 in, 131 out.
    expect(p(2618, 2618 + 130)).toBe(5);
    expect(p(2618, 2618 + 131)).toBe(0);
  });
  it('handles huge safe integers without floating point error', () => {
    const A = 1_084_170;
    expect(p(A, Number.MAX_SAFE_INTEGER)).toBe(0);
    expect(p(9_007_199_254_740_000, 9_007_199_254_740_991)).toBe(15);
  });
});

describe('Game 04 — placement and totals (locked)', () => {
  it('spec example: answer 2,618', () => {
    const r = scoreShot(2618, { a: 2617, b: 2600, c: 2700 }, S);
    expect(r.a).toMatchObject({ absError: 1, placement: 10, precision: 30, total: 40, tier: 'bullseye' });
    expect(r.b).toMatchObject({ absError: 18, placement: 5, precision: 15, total: 20, tier: 'ridiculous' });
    expect(r.c).toMatchObject({ absError: 82, placement: 0, precision: 5, total: 5, tier: 'nice' });
    expect(r.b.pctError!.toFixed(2)).toBe('0.69');
    expect(r.c.pctError!.toFixed(2)).toBe('3.13');
  });
  it('ties share placement and skip occupied ranks', () => {
    expect(Object.values(scoreShot(100, { a: 90, b: 110, c: 150 }, S)).map((x) => x.placement)).toEqual([10, 10, 0]);
    expect(Object.values(scoreShot(100, { a: 90, b: 120, c: 80 }, S)).map((x) => x.placement)).toEqual([10, 5, 5]);
    expect(Object.values(scoreShot(100, { a: 50, b: 50, c: 50 }, S)).map((x) => x.placement)).toEqual([10, 10, 10]);
  });
  it('missing guesses score zero and are excluded from ranking; zero guess is valid', () => {
    const r = scoreShot(100, { a: null, b: 0, c: 400 }, S);
    expect(r.a).toMatchObject({ guess: null, placement: 0, precision: 0, total: 0, rank: null });
    expect(r.b).toMatchObject({ guess: 0, rank: 1, placement: 10 });
    expect(r.c).toMatchObject({ rank: 2, placement: 5 });
  });
  it('multiple bullseyes; maximum 40 per question', () => {
    // Exact beats ±1 on placement, but all three earn the +30 bullseye.
    const r = scoreShot(500, { a: 500, b: 501, c: 499 }, S);
    expect(Object.values(r).map((x) => x.tier)).toEqual(['bullseye', 'bullseye', 'bullseye']);
    expect(Object.values(r).map((x) => x.total)).toEqual([40, 35, 35]);
    const tied = scoreShot(500, { a: 501, b: 499, c: 501 }, S);
    expect(Object.values(tied).map((x) => x.total)).toEqual([40, 40, 40]);
  });
});

describe('Game 04 — input validation', () => {
  it.each([
    ['0', 0],
    ['2618', 2618],
    ['2,618', 2618],
    ['007', 7],
    [42, 42],
  ])('accepts %j', (raw, n) => expect(parseGuess(raw)).toBe(n));
  it.each([['-5'], [-5], ['12.5'], [12.5], [''], ['abc'], [NaN], [Infinity], ['99999999999999999'], [Number.MAX_SAFE_INTEGER + 1], [null], [undefined], ['1e5']])(
    'rejects %j',
    (raw) => expect(parseGuess(raw)).toBeNull(),
  );
  it('content: the producer-approved bank (7 Dec 2026) in the exact order with canonical answers', () => {
    expect(validateSitdContent(sitdContent)).toEqual([]);
    expect(sitdContent.questions.map((q) => q.answer)).toEqual([2618, 181, 80072, 70726, 4182, 45356, 1084625, 2857, 585396, 130855]);
    expect(sitdContent.questions.every((q) => q.answerStatus === 'confirmed')).toBe(true);
    expect(sitdContent.questions.some((q) => q.answerStatus === 'placeholder')).toBe(false);
    expect(sitdContent.questions[0].text).not.toMatch(/urinal/i);
    expect(sitdContent.questions[2].text).toContain('Kailan');
    expect(JSON.stringify(sitdContent)).not.toMatch(/PLACEHOLDER|pending the actual weigh-in|293,?01[12]/);
  });

  it('calculated answers match their stated fixed assumptions (no system clock)', () => {
    const utc = (y: number, m: number, d: number, h: number) => Date.UTC(y, m - 1, d, h);
    expect(Math.ceil(330 / (6 * 0.3048))).toBe(181); // Q2: 6 ft, 330 m, round up
    expect((utc(2026, 12, 12, 19) - utc(2017, 10, 24, 11)) / 3_600_000).toBe(80072); // Q3: 12:00 BST → 19:00 GMT
    expect((utc(2026, 12, 12, 0) - utc(2015, 7, 1, 0)) / 86_400_000).toBe(4182); // Q5
    expect(Math.round(25_000 / 8.75)).toBe(2857); // Q8: 25 kg, 8.75 g, nearest coin
    expect(Math.ceil((365 * 86_400) / 241)).toBe(130855); // Q10: 4:01, round up
  });
});

describe('Game 04 — lifecycle', () => {
  function setup() {
    const h = harness({}, { sitd: { guessSeconds: 45 } });
    const ids = h.startAt(3);
    const g = () => h.hostGame();
    const qid = () => g().question.id as string;
    return { h, ids, g, qid };
  }

  it('guesses closed when all lock; TV sees guesses but not the answer until the host reveals', () => {
    const { h, ids, g, qid } = setup();
    h.game({ type: 'start', qid: qid() });
    expect(g().run.deadline - g().run.startedAt).toBe(45_000);
    expect(() => h.player(ids[0], { type: 'lock', qid: qid(), value: '-3' })).toThrow(/whole number/);
    expect(() => h.player(ids[0], { type: 'lock', qid: qid(), value: '2.5' })).toThrow(/whole number/);
    h.player(ids[0], { type: 'lock', qid: qid(), value: '2617' });
    expect(() => h.player(ids[0], { type: 'lock', qid: qid(), value: '1' })).toThrow(/already/);
    expect(h.view({ role: 'tv' }).game.guesses).toBeNull(); // never before close
    expect(JSON.stringify(h.view({ role: 'player', contestantId: ids[1] }).game)).not.toContain('2617');
    h.player(ids[1], { type: 'lock', qid: qid(), value: 2600 });
    h.player(ids[2], { type: 'lock', qid: qid(), value: '2,700' });
    expect(g().run.status).toBe('guesses');
    const tv = h.view({ role: 'tv' }).game;
    expect(tv.guesses).toEqual({ [ids[0]]: 2617, [ids[1]]: 2600, [ids[2]]: 2700 });
    expect(tv.answer).toBeNull();
    expect(JSON.stringify(tv)).not.toContain('2618');
    expect(JSON.stringify(h.view({ role: 'player', contestantId: ids[0] }).game)).not.toContain('2618');
    expect(h.state.ledger).toHaveLength(0);
    h.advance(120_000);
    expect(g().run.status).toBe('guesses'); // never auto-reveals the answer
    h.game({ type: 'revealAnswer', qid: qid() });
    expect(() => h.game({ type: 'revealAnswer', qid: qid() })).toThrow(/already/);
    expect(totals(h.state)).toEqual({ [ids[0]]: 40, [ids[1]]: 20, [ids[2]]: 5 });
    expect(h.state.ledger.filter((e) => e.contestantId === ids[0]).map((e) => e.key.split(':').pop())).toEqual(['placement', 'precision']);
    expect(h.view({ role: 'player', contestantId: ids[0] }).game.result).toMatchObject({ total: 40, tier: 'bullseye' });
  });

  it('timeout submits the latest valid draft, otherwise no guess; late submissions rejected', () => {
    const { h, ids, g, qid } = setup();
    h.game({ type: 'start', qid: qid() });
    h.player(ids[0], { type: 'draft', qid: qid(), value: '2000' });
    expect(() => h.player(ids[0], { type: 'draft', qid: qid(), value: 'oops' })).toThrow();
    h.player(ids[1], { type: 'draft', qid: qid(), value: '0' });
    h.advance(44_999);
    expect(g().run.status).toBe('open');
    h.advance(1);
    const run = g().run;
    expect(run.status).toBe('guesses');
    expect(run.subs[ids[0]]).toMatchObject({ guess: 2000, autoSubmitted: true });
    expect(run.subs[ids[1]]).toMatchObject({ guess: 0, autoSubmitted: true });
    expect(run.subs[ids[2]]).toMatchObject({ guess: null, locked: false });
    expect(() => h.player(ids[2], { type: 'lock', qid: qid(), value: '1' })).toThrow(/closed/);
    h.game({ type: 'revealAnswer', qid: qid() });
    expect(g().run.results[ids[2]].total).toBe(0);
  });

  it('manual next only after results; stale/duplicate rejected; plays all ten', () => {
    const { h, ids, g, qid } = setup();
    expect(() => h.game({ type: 'next', from: 0 })).toThrow();
    for (let i = 0; i < 10; i++) {
      h.game({ type: 'start', qid: qid() });
      const ans = h.view({ role: 'host' }).game.question.answer as number;
      h.player(ids[0], { type: 'lock', qid: qid(), value: ans });
      h.player(ids[1], { type: 'lock', qid: qid(), value: ans * 2 });
      h.player(ids[2], { type: 'lock', qid: qid(), value: 0 });
      expect(() => h.game({ type: 'next', from: i })).toThrow(/Reveal/);
      h.game({ type: 'revealAnswer', qid: qid() });
      h.game({ type: 'next', from: i });
      expect(() => h.game({ type: 'next', from: i })).toThrow(/Stale/);
    }
    expect(g().complete).toBe(true);
    expect(totals(h.state)[ids[0]]).toBe(400);
  });
});
