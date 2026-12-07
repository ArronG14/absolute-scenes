import { describe, expect, it } from 'vitest';
import { harness, oooContent } from './helpers';
import { totals } from '../../src/engine/show';
import { scoreOrder } from '../../src/engine/games/outOfOrder/engine';
import { isPermutation, validateOooContent } from '../../src/engine/games/outOfOrder/content';

const S = oooContent.settings;

function setup() {
  const h = harness({}, { ooo: { entranceMs: 1000, arrangeSeconds: 60 } });
  const ids = h.startAt(2);
  const g = () => h.hostGame();
  const sid = () => g().set.id as string;
  const answer = () => g().set.answer as string[];
  const display = () => (g().set.events as { id: string }[]).map((e) => e.id);
  const start = () => {
    h.game({ type: 'start', sid: sid() });
    h.advance(1000);
  };
  return { h, ids, g, sid, answer, display, start };
}

describe('Game 03 — scoring (locked)', () => {
  const ans = ['a', 'b', 'c', 'd', 'e'];
  it.each([
    [['a', 'b', 'c', 'd', 'e'], 5, 5, 5, 10],
    [['a', 'b', 'c', 'e', 'd'], 3, 3, 1, 4],
    [['a', 'b', 'd', 'e', 'c'], 2, 2, 0, 2],
    [['a', 'c', 'd', 'e', 'b'], 1, 1, 0, 1],
    [['b', 'c', 'd', 'e', 'a'], 0, 0, 0, 0],
  ])('%j → %i correct, base %i + bonus %i = %i', (order, correct, base, bonus, total) => {
    expect(scoreOrder(order, ans, S)).toMatchObject({ correct, base, bonus, total });
  });
  it('four correct positions are impossible for any permutation', () => {
    const perms = (xs: string[]): string[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
    const counts = new Set(perms(ans).map((p) => scoreOrder(p, ans, S).correct));
    expect([...counts].sort()).toEqual([0, 1, 2, 3, 5]);
  });
  it('permutation validation', () => {
    expect(isPermutation(['a', 'b', 'c', 'd', 'e'], ans)).toBe(true);
    expect(isPermutation(['a', 'a', 'c', 'd', 'e'], ans)).toBe(false);
    expect(isPermutation(['a', 'b', 'c', 'd'], ans)).toBe(false);
    expect(isPermutation(['a', 'b', 'c', 'd', 'z'], ans)).toBe(false);
    expect(isPermutation('abcde', ans)).toBe(false);
    expect(isPermutation(['a', 'b', 'c', 'd', 'e', 'e'], ans)).toBe(false);
  });
  it('content: five sets of five, valid, set 5 marked blocked', () => {
    expect(validateOooContent(oooContent)).toEqual([]);
    expect(oooContent.sets.map((s) => s.events.length)).toEqual([5, 5, 5, 5, 5]);
    expect(oooContent.sets[4].status).toBe('blocked');
    expect(oooContent.sets.some((s) => s.status === 'verified')).toBe(false);
  });
});

describe('Game 03 — lifecycle', () => {
  it('interaction opens with the countdown after the card entrance; invalid orders rejected', () => {
    const { h, ids, g, sid, answer, display } = setup();
    expect(() => h.player(ids[0], { type: 'reorder', sid: sid(), order: answer() })).toThrow(/closed/);
    h.game({ type: 'start', sid: sid() });
    expect(g().run.deadline - g().run.opensAt).toBe(60_000);
    expect(() => h.player(ids[0], { type: 'reorder', sid: sid(), order: answer() })).toThrow(/countdown/);
    h.advance(1000);
    expect(() => h.player(ids[0], { type: 'reorder', sid: sid(), order: [...answer().slice(0, 4), answer()[0]] })).toThrow(/Invalid order/);
    expect(() => h.player(ids[0], { type: 'reorder', sid: sid(), order: answer().slice(0, 4) })).toThrow(/Invalid order/);
    h.player(ids[0], { type: 'reorder', sid: sid(), order: answer() });
    expect(g().run.subs[ids[0]].order).toEqual(answer());
    // Same initial order on every device; no dates/answer before reveal.
    const tv = h.view({ role: 'tv' }).game;
    expect(tv.events.map((e: { id: string }) => e.id)).toEqual(display());
    expect(tv.reveal).toBeNull();
    const pv = h.view({ role: 'player', contestantId: ids[1] }).game;
    expect(pv.order).toEqual(display());
    expect(JSON.stringify(tv)).not.toContain('"date"');
    expect(JSON.stringify(pv)).not.toContain('19 Nov');
  });

  it('all locked → automatic reveal; base and bonus stored separately; multiple perfect timelines', () => {
    const { h, ids, g, sid, answer, display, start } = setup();
    start();
    h.player(ids[0], { type: 'lock', sid: sid(), order: answer() });
    expect(() => h.player(ids[0], { type: 'reorder', sid: sid(), order: display() })).toThrow(/locked/);
    h.player(ids[1], { type: 'lock', sid: sid(), order: answer() });
    const three = [...answer()];
    [three[3], three[4]] = [three[4], three[3]];
    h.player(ids[2], { type: 'lock', sid: sid(), order: three });
    expect(g().run.status).toBe('revealed');
    expect(totals(h.state)).toEqual({ [ids[0]]: 10, [ids[1]]: 10, [ids[2]]: 4 });
    const entries = h.state.ledger.filter((e) => e.contestantId === ids[0]);
    expect(entries.map((e) => [e.key.split(':').pop(), e.points])).toEqual([['base', 5], ['bonus', 5]]);
    expect(h.state.ledger.filter((e) => e.contestantId === ids[2]).map((e) => e.points)).toEqual([3, 1]);
    const tv = h.view({ role: 'tv' }).game;
    expect(tv.reveal.answer).toEqual(answer());
    expect(Object.values(tv.reveal.results).filter((r: any) => r.correct === 5)).toHaveLength(2);
  });

  it('timeout auto-submits the latest draft, including an untouched initial order', () => {
    const { h, ids, g, sid, answer, display, start } = setup();
    start();
    h.player(ids[0], { type: 'reorder', sid: sid(), order: answer() });
    h.advance(59_999);
    expect(g().run.status).toBe('open');
    h.advance(1);
    const run = g().run;
    expect(run.status).toBe('revealed');
    expect(run.closeReason).toBe('timeout');
    expect(run.subs[ids[0]]).toMatchObject({ locked: true, autoSubmitted: true, order: answer() });
    expect(run.subs[ids[1]]).toMatchObject({ locked: true, autoSubmitted: true, touched: false, order: display() });
    expect(run.results[ids[0]].total).toBe(10);
    expect(() => h.player(ids[1], { type: 'lock', sid: sid(), order: answer() })).toThrow(/closed/);
  });

  it('no replayed points; stale set ids rejected; manual next only; double advance prevented', () => {
    const { h, ids, g, sid, answer, start } = setup();
    expect(() => h.game({ type: 'next', from: 0 })).toThrow(/reveal/);
    start();
    ids.forEach((id) => h.player(id, { type: 'lock', sid: sid(), order: answer() }));
    const ledger = h.state.ledger.length;
    h.advance(120_000);
    expect(h.state.ledger.length).toBe(ledger);
    expect(g().number).toBe(1);
    const old = sid();
    h.game({ type: 'next', from: 0 });
    expect(() => h.game({ type: 'next', from: 0 })).toThrow(/Stale/);
    expect(g().run.status).toBe('ready'); // host starts each set
    expect(() => h.player(ids[0], { type: 'reorder', sid: old, order: answer() })).toThrow(/Stale/);
  });

  it('plays all five sets', () => {
    const { h, ids, g, sid, answer, display, start } = setup();
    for (let i = 0; i < 5; i++) {
      start();
      ids.forEach((id, k) => h.player(id, { type: 'lock', sid: sid(), order: k === 0 ? answer() : display() }));
      h.game({ type: 'next', from: i });
    }
    expect(g().complete).toBe(true);
    expect(totals(h.state)[ids[0]]).toBe(50);
  });
});
