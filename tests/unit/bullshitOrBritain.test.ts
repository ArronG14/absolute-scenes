import { describe, expect, it } from 'vitest';
import { harness, bobContent } from './helpers';
import { totals } from '../../src/engine/show';
import { validateBobContent } from '../../src/engine/games/bullshitOrBritain/content';

const PTS = bobContent.settings.defaultPoints;

function setup(bob: Record<string, unknown> = {}) {
  const h = harness({}, { bob: { revealMsPerWord: 100, ...bob } });
  const ids = h.startAt(1);
  const g = () => h.hostGame();
  const hid = () => g().headline.id as string;
  const answer = () => g().headline.answer as string;
  const wrong = () => (answer() === 'britain' ? 'bullshit' : 'britain');
  const toOpen = () => h.advance(g().run.opensAt - h.now);
  return { h, ids, g, hid, answer, wrong, toOpen };
}

describe('Game 02 — Bullshit or Britain', () => {
  it('content: ten approved headlines, seven Britain and three Bullshit, valid', () => {
    expect(validateBobContent(bobContent)).toEqual([]);
    expect(bobContent.headlines).toHaveLength(10);
    expect(bobContent.headlines.filter((x) => x.answer === 'britain')).toHaveLength(7);
    expect(bobContent.headlines.every((x) => x.verification !== 'verified')).toBe(true); // not prematurely verified
  });

  it('host must activate the first headline; voting disabled until the reveal finishes', () => {
    const { h, ids, g, hid, answer } = setup();
    expect(g().run.status).toBe('ready');
    expect(() => h.player(ids[0], { type: 'select', hid: hid(), option: 'britain' })).toThrow(/closed/);
    h.game({ type: 'start', hid: hid() });
    const run = g().run;
    expect(run.deadline - run.opensAt).toBe(30_000);
    expect(() => h.player(ids[0], { type: 'select', hid: hid(), option: answer() })).toThrow(/headline is finished/);
    // Phones mirror the headline word by word (text + timeline), but never the answer.
    const pv = h.view({ role: 'player', contestantId: ids[0] }).game;
    expect(pv.headline).toBe(g().headline.headline);
    expect(JSON.stringify(pv)).not.toContain(g().headline.explanation);
    expect(JSON.stringify(h.view({ role: 'tv' }).game)).not.toContain(g().headline.explanation);
  });

  it('selection can change before lock; lock is immutable; all locked → automatic grade + reveal', () => {
    const { h, ids, g, hid, answer, wrong, toOpen } = setup();
    h.game({ type: 'start', hid: hid() });
    toOpen();
    h.player(ids[0], { type: 'select', hid: hid(), option: wrong() });
    h.player(ids[0], { type: 'select', hid: hid(), option: answer() });
    h.player(ids[0], { type: 'lock', hid: hid() });
    expect(() => h.player(ids[0], { type: 'select', hid: hid(), option: wrong() })).toThrow(/locked/);
    expect(() => h.player(ids[1], { type: 'lock', hid: hid(), option: 'maybe' })).toThrow(/Invalid/);
    h.player(ids[1], { type: 'lock', hid: hid(), option: wrong() });
    expect(h.state.ledger).toHaveLength(0);
    // Other contestants' choices are private before close.
    expect(JSON.stringify(h.view({ role: 'player', contestantId: ids[2] }).game)).not.toContain(`"selection":"${answer()}"`);
    h.player(ids[2], { type: 'lock', hid: hid(), option: answer() });
    expect(g().run.status).toBe('revealed');
    expect(g().run.closeReason).toBe('allLocked');
    expect(totals(h.state)).toMatchObject({ [ids[0]]: PTS, [ids[1]]: 0, [ids[2]]: PTS });
    const tv = h.view({ role: 'tv' }).game;
    expect(tv.result.winners.map((w: { contestantId: string }) => w.contestantId)).toEqual([ids[0], ids[2]]);
    expect(tv.result.explanation).toBe(g().headline.explanation);
    expect(tv.result.attribution).toEqual(g().headline.attribution); // headline 1 is genuine
    expect(h.view({ role: 'player', contestantId: ids[1] }).game.result).toMatchObject({ correct: false, points: 0 });
  });

  it('timeout auto-submits unconfirmed selections; no selection scores zero; late votes rejected', () => {
    const { h, ids, g, hid, answer, toOpen } = setup();
    h.game({ type: 'start', hid: hid() });
    toOpen();
    h.player(ids[0], { type: 'select', hid: hid(), option: answer() });
    h.advance(29_999);
    expect(g().run.status).toBe('open');
    h.advance(1);
    expect(g().run.status).toBe('revealed');
    expect(g().run.closeReason).toBe('timeout');
    expect(g().run.subs[ids[0]]).toMatchObject({ locked: true, autoLocked: true, correct: true });
    expect(g().run.subs[ids[1]]).toMatchObject({ locked: false, correct: false });
    expect(() => h.player(ids[1], { type: 'lock', hid: hid(), option: answer() })).toThrow(/closed/);
    expect(totals(h.state)).toMatchObject({ [ids[0]]: PTS, [ids[1]]: 0, [ids[2]]: 0 });
  });

  it('nobody correct and everybody correct; fabricated stories carry no attribution', () => {
    const { h, ids, g, hid, answer, wrong, toOpen } = setup();
    h.game({ type: 'start', hid: hid() });
    toOpen();
    ids.forEach((id) => h.player(id, { type: 'lock', hid: hid(), option: wrong() }));
    expect(h.view({ role: 'tv' }).game.result.winners).toEqual([]);
    h.game({ type: 'next', from: 0 });
    // Headline 2 is fabricated and starts immediately on advance.
    expect(g().run.status).toBe('open');
    expect(answer()).toBe('bullshit');
    toOpen();
    ids.forEach((id) => h.player(id, { type: 'lock', hid: hid(), option: 'bullshit' }));
    const tv = h.view({ role: 'tv' }).game;
    expect(tv.result.winners).toHaveLength(3);
    expect(tv.result.attribution).toBeNull();
  });

  it('host progression: no auto-advance, stale/duplicate next rejected, per-headline points configurable', () => {
    const { h, ids, g, hid, answer, toOpen } = setup();
    expect(() => h.game({ type: 'next', from: 0 })).toThrow(/verdict/);
    h.game({ type: 'start', hid: hid() });
    expect(() => h.game({ type: 'start', hid: hid() })).toThrow(/already/);
    toOpen();
    ids.forEach((id) => h.player(id, { type: 'lock', hid: hid(), option: answer() }));
    h.advance(120_000);
    expect(g().number).toBe(1); // never auto-advances
    h.game({ type: 'next', from: 0 });
    expect(() => h.game({ type: 'next', from: 0 })).toThrow(/Stale/);
    expect(() => h.player(ids[0], { type: 'select', hid: 'bob-01', option: 'britain' })).toThrow(/Stale/);
  });

  it('plays all ten headlines and completes', () => {
    const { h, ids, g, hid, answer, toOpen } = setup({ revealMsPerWord: 10 });
    h.game({ type: 'start', hid: hid() });
    for (let i = 0; i < 10; i++) {
      toOpen();
      ids.forEach((id, k) => h.player(id, { type: 'lock', hid: hid(), option: k === 0 ? answer() : answer() === 'britain' ? 'bullshit' : 'britain' }));
      expect(g().run.status).toBe('revealed');
      h.game({ type: 'next', from: g().cursor ?? i });
    }
    expect(g().complete).toBe(true);
    expect(totals(h.state)[ids[0]]).toBe(10 * PTS);
    h.host({ type: 'show.finishGame' });
    h.host({ type: 'show.revealRound' });
    expect(h.state.phase).toBe('roundEnd'); // round-winner celebration first
    h.host({ type: 'show.endRound' });
    expect(h.state.gameIndex).toBe(2);
  });
});
