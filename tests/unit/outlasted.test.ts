import { describe, expect, it } from 'vitest';
import { harness, olContent, wholeShow } from './helpers';
import { lineupIndex } from '../../src/config/show';
import { playerAction, totals } from '../../src/engine/show';
import { seedSims, simActions } from '../../src/engine/sims';
import { validateOlContent } from '../../src/engine/games/outlasted/content';
import { normalise, resolve, sameAnswer } from '../../src/engine/games/outlasted/match';
import { leaderboardGames } from '../../src/engine/lineup';

/** Outlasted (docs/games/11-outlasted.md). */
const GAME_INDEX = lineupIndex('outlasted');
const cat = (id: string) => Object.values(olContent.tiers).flat().find((c) => c.id === id)!;

function setup(opts: { random?: () => number; rehearsal?: boolean } = {}) {
  const h = harness({}, { random: opts.random ?? (() => 0), rehearsal: opts.rehearsal });
  const [a, b, d] = h.startAt(GAME_INDEX);
  const g = () => h.hostGame();
  const tv = () => h.view({ role: 'tv' }).game;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id }).game;
  const n = () => g().round.n;
  const say = (id: string, text: string) => h.player(id, { type: 'answer', n: n(), text });
  const pick = (id: string, option: 0 | 1) => h.player(id, { type: 'answer', n: n(), option });
  const host = (x: string | 0 | 1) => h.game(typeof x === 'string' ? { type: 'hostAnswer', n: n(), text: x } : { type: 'hostAnswer', n: n(), option: x });
  const reveal = () => h.game({ type: 'reveal', n: n() });
  const next = () => h.game({ type: 'next', n: n() });
  /** One regular category: answers for the alive players (in a, b, d order), the Host's, reveal, next. */
  const play = (answers: Record<string, string>, hostAnswer: string, toggles: string[] = []) => {
    for (const [id, t] of Object.entries(answers)) say(id, t);
    host(hostAnswer);
    reveal();
    for (const t of toggles) h.game({ type: 'toggle', n: n(), pid: t });
    next();
  };
  const score = () => totals(h.state);
  return { h, a, b, d, g, tv, pv, n, say, pick, host, reveal, next, play, score };
}

describe('Outlasted — content and matching', () => {
  it('the locked bank: 32 regular categories (8 per tier) + 20 Sudden Death pairs, exactly as supplied', () => {
    expect(validateOlContent(olContent)).toEqual([]);
    expect(Object.fromEntries(Object.entries(olContent.tiers).map(([t, l]) => [t, l.map((c) => c.id)]))).toEqual({
      easy: ['E01', 'E02', 'E03', 'E04', 'E05', 'E06', 'E07', 'E08'],
      medium: ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08'],
      hard: ['H01', 'H02', 'H03', 'H04', 'H05', 'H06', 'H07', 'H08'],
      brutal: ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08'],
    });
    expect(cat('E02').text).toBe('Name a chocolate bar.');
    expect(cat('M02').text).toBe('Name a celebrity called Chris.');
    expect(cat('H08').text).toBe('Name a Kardashian-Jenner sister.');
    expect(cat('B08').text).toBe('Name a traffic light colour.');
    expect(olContent.suddenDeath.map((p) => p.options.join('/'))).toEqual([
      'Heads/Tails', 'Nike/Adidas', 'Beyoncé/Rihanna', 'Ant/Dec', 'Salt/Pepper', 'Mario/Luigi', 'Apple/Samsung', 'Tea/Coffee', 'Summer/Winter', 'Sweet/Savoury',
      'Left/Right', 'Sun/Moon', 'Coca-Cola/Pepsi', 'Odd/Even', 'Cats/Dogs', 'EastEnders/Coronation Street', 'Marvel/DC', "McDonald's/Burger King", 'Love/Money', 'True/False',
    ]);
  });

  it('normalises case, spaces, punctuation, apostrophes, accents and & — and resolves aliases', () => {
    expect(normalise('  The   McDonald’s!! ')).toBe('mcdonald');
    expect(sameAnswer(cat('E01'), "McDonald's", 'McDonalds')).toBe(true);
    expect(sameAnswer(cat('E01'), "McDonald's", 'Maccies')).toBe(true);
    expect(sameAnswer(cat('E08'), 'Beyoncé', 'beyonce')).toBe(true);
    expect(sameAnswer(cat('H08'), 'Kim', 'Kim Kardashian')).toBe(true);
    expect(sameAnswer(cat('H08'), 'Khloe', 'Khloé')).toBe(true);
    expect(sameAnswer(cat('M03'), 'salt & vinegar', 'Salt and Vinegar')).toBe(true);
    expect(sameAnswer(cat('M06'), 'Northern line', 'northern')).toBe(true);
    expect(sameAnswer(cat('H01'), 'Mel B', 'Scary Spice')).toBe(true);
    // A country category with aliases (spec example)
    const countries = { strip: [], answers: [{ answer: 'United States', aliases: ['usa', 'america', 'united states of america', 'us'] }, { answer: 'France', aliases: [] }] };
    expect(sameAnswer(countries, 'USA', 'America')).toBe(true);
    expect(sameAnswer(countries, 'United States', 'usa')).toBe(true);
  });

  it('tolerates obvious typos only — never merges different valid answers', () => {
    expect(sameAnswer(cat('E02'), 'Choclate', 'Chocolate')).toBe(true);
    expect(sameAnswer(cat('M01'), 'Swizerland', 'Switzerland')).toBe(true);
    expect(sameAnswer(cat('H08'), 'Kendal', 'Kendall')).toBe(true);
    expect(sameAnswer(cat('M02'), 'Chris Brown', 'Chris Rock')).toBe(false);
    expect(sameAnswer(cat('H08'), 'Kendall', 'Kylie')).toBe(false);
    expect(sameAnswer(cat('H01'), 'Mel B', 'Mel C')).toBe(false);
    expect(sameAnswer(cat('M01'), 'Slovakia', 'Slovenia')).toBe(false);
    expect(sameAnswer(cat('M01'), 'Sudan', 'South Sudan')).toBe(false);
    expect(sameAnswer(cat('E02'), 'Twix', 'Twirl')).toBe(false);
    expect(sameAnswer(cat('E02'), 'Mars', 'Mark')).toBe(false);
    expect(resolve(cat('M05'), 'Elsa').known).toBe(false); // flagged to the Host, never auto-eliminated for it
  });
});

describe('Outlasted — lineup', () => {
  it('eleven enabled games; Outlasted after The Connection; Act II ends with Perfect Timing; leaderboards after 3 and 8', () => {
    const h = harness();
    const lineup = h.view({ role: 'host' }).lineup as { id: string; code: string; implemented: boolean }[];
    expect(lineup.filter((x) => x.implemented).map((x) => `${x.code}:${x.id}`)).toEqual([
      '1:big-fat-quiz', '2:bullshit-or-britain', '3:out-of-order', '4:shot-in-the-dark', '5:the-connection', '6:outlasted',
      '7:name-that-tune', '8:perfect-timing', '9:specialist-round', '10:blind-bet', '11:back-chat',
    ]);
    expect(leaderboardGames(wholeShow)).toEqual(['out-of-order', 'perfect-timing']);
  });
});

describe('Outlasted — heats, eliminations and scoring', () => {
  it('the first category is on screen at once; private answers; contestants then the Host; automatic SAFE/OUT', () => {
    const t = setup();
    expect(t.tv().round).toMatchObject({ heat: 1, step: 0, tier: 'easy', categoryId: 'E01', text: 'Name a fast food restaurant.', players: [t.a, t.b, t.d] });
    expect(() => t.say(t.a, '   ')).toThrow(/Type an answer/);
    t.say(t.a, "McDonald's");
    expect(() => t.say(t.a, 'KFC')).toThrow(/locked/);
    t.say(t.b, 'KFC');
    t.host('Maccies');
    // Nobody but the author sees an answer before the reveal (the Host's panel lists example answers, so check the round).
    for (const v of [t.tv(), t.g().round, t.pv(t.b), t.pv(t.d)]) expect(JSON.stringify(v)).not.toMatch(/McDonald/);
    expect(JSON.stringify(t.pv(t.a))).not.toMatch(/Maccies|KFC/);
    expect(t.g().myAnswer).toBe('Maccies');
    expect(t.tv().round.locked).toEqual({ [t.a]: true, [t.b]: true, [t.d]: false });
    expect(t.tv().round.hostLocked).toBe(true);
    expect(() => t.reveal()).toThrow(/Waiting/);
    t.say(t.d, 'Greggs');
    t.reveal();
    expect(t.tv().round.answers).toEqual({ [t.a]: "McDonald's", [t.b]: 'KFC', [t.d]: 'Greggs' });
    expect(t.tv().round.hostAnswer).toBe('Maccies');
    expect(t.tv().round.outcome).toEqual({ [t.a]: 'out', [t.b]: 'safe', [t.d]: 'safe' });
    // Provisional: nothing scored yet.
    expect(t.score()).toEqual({ [t.a]: 0, [t.b]: 0, [t.d]: 0 });
    t.next();
    expect(t.score()).toEqual({ [t.a]: 0, [t.b]: 5, [t.d]: 5 });
    expect(t.tv().round).toMatchObject({ step: 1, tier: 'easy', categoryId: 'E02', players: [t.b, t.d] });
    expect(() => t.say(t.a, 'Twix')).toThrow(/out of this heat/);
    expect(t.pv(t.a).inRound).toBe(false);
  });

  it('one-tap overrides both ways, only for those in the category, committed only on Next (exactly once)', () => {
    const t = setup();
    t.say(t.a, 'Spain');
    t.say(t.b, 'Franse');
    t.say(t.d, 'Penguin');
    t.host('France');
    t.reveal();
    expect(t.g().round.outcome).toEqual({ [t.a]: 'safe', [t.b]: 'out', [t.d]: 'safe' });
    t.h.game({ type: 'toggle', n: t.n(), pid: t.d }); // Penguin isn't a restaurant
    expect(t.tv().round.outcome[t.d]).toBe('out');
    t.h.game({ type: 'toggle', n: t.n(), pid: t.b });
    t.h.game({ type: 'toggle', n: t.n(), pid: t.b });
    expect(t.tv().round.outcome[t.b]).toBe('out');
    t.h.game({ type: 'toggle', n: t.n(), pid: t.b });
    // Two SAFE → three back to two: the heat goes on; an override turning a heat win into two survivors is fine.
    t.next();
    expect(t.score()).toEqual({ [t.a]: 5, [t.b]: 5, [t.d]: 0 });
    expect(() => t.h.game({ type: 'next', n: t.n() - 1 })).toThrow(/Stale/);
    // A previously eliminated contestant can't be toggled back in a later category.
    t.say(t.a, 'Twix');
    t.say(t.b, 'Mars');
    t.host('Bounty');
    t.reveal();
    expect(() => t.h.game({ type: 'toggle', n: t.n(), pid: t.d })).toThrow(/not in this category/);
  });

  it('the spec’s scoring example: 20 / 10 / 45 with the heat won during Hard 1', () => {
    const t = setup();
    const all = (x: string, y: string, z: string) => ({ [t.a]: x, [t.b]: y, [t.d]: z });
    t.play(all('KFC', 'Subway', 'Greggs'), 'Wimpy'); // Easy 1
    t.play(all('Twix', 'Mars', 'Snickers'), 'Bounty'); // Easy 2
    t.play(all('Spain', 'Sweden', 'Serbia'), 'Sweden'); // Medium 1: Keisha-seat out
    t.play({ [t.a]: 'Chris Pratt', [t.d]: 'Chris Rock' }, 'Chris Evans'); // Medium 2
    expect(t.g().round.tier).toBe('hard');
    t.play({ [t.a]: 'Posh', [t.d]: 'Ginger' }, 'Victoria Beckham'); // Hard 1: Alise-seat out → winner
    expect(t.score()).toEqual({ [t.a]: 20, [t.b]: 10, [t.d]: 45 });
    expect(t.g()).toMatchObject({ stage: 'heatWon', heat: { winner: t.d, bonus: 20, reduced: false } });
    // Next heat: everyone back, fresh progression, unused categories still available, no reuse.
    t.h.game({ type: 'nextHeat' });
    expect(t.tv().round).toMatchObject({ heat: 2, step: 0, tier: 'easy', categoryId: 'E03', players: [t.a, t.b, t.d] });
  });

  it('two out in the first Easy category: the heat ends at once', () => {
    const t = setup();
    t.play({ [t.a]: 'KFC', [t.b]: 'kfc', [t.d]: 'Greggs' }, 'Kentucky Fried Chicken');
    expect(t.g()).toMatchObject({ stage: 'heatWon', heat: { winner: t.d, bonus: 20 } });
    expect(t.score()).toEqual({ [t.a]: 0, [t.b]: 0, [t.d]: 25 });
  });

  it('TOTAL WIPEOUT: only those who entered come back, straight to Sudden Death, bonus 10 for the rest of the heat, no survival points in 50/50s', () => {
    const t = setup();
    t.play({ [t.a]: 'KFC', [t.b]: 'Subway', [t.d]: 'Greggs' }, 'Wimpy'); // all +5
    t.play({ [t.a]: 'Twix', [t.b]: 'Mars', [t.d]: 'Bounty' }, 'Bounty'); // Keira-seat out
    t.play({ [t.a]: 'Spain', [t.b]: 'spain' }, 'SPAIN'); // both out → wipeout
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 10, [t.d]: 5 });
    expect(t.g().heat).toMatchObject({ wipeout: true, reduced: true, alive: [t.a, t.b] });
    expect(t.tv().round).toMatchObject({ kind: 'sudden', options: ['Heads', 'Tails'], players: [t.a, t.b] });
    // 50/50: both pick the Host's side again → another wipeout, another 50/50 (Keira-seat stays out).
    t.pick(t.a, 0);
    t.pick(t.b, 0);
    t.host(0);
    t.reveal();
    t.next();
    expect(t.tv().round).toMatchObject({ kind: 'sudden', options: ['Nike', 'Adidas'], players: [t.a, t.b] });
    // Both survive → another 50/50 (no points).
    t.pick(t.a, 1);
    t.pick(t.b, 1);
    t.host(0);
    t.reveal();
    t.next();
    expect(t.score()).toEqual({ [t.a]: 10, [t.b]: 10, [t.d]: 5 });
    t.pick(t.a, 1);
    t.pick(t.b, 0);
    t.host(0);
    t.reveal();
    t.next();
    expect(t.g().heat).toMatchObject({ winner: t.a, bonus: 10 });
    expect(t.score()).toEqual({ [t.a]: 20, [t.b]: 10, [t.d]: 5 });
    // The reduced bonus doesn't carry over.
    t.h.game({ type: 'nextHeat' });
    expect(t.g().heat).toMatchObject({ n: 2, wipeout: false, reduced: false, alive: [t.a, t.b, t.d] });
  });

  it('eight regular categories survived by several → Sudden Death, never back to regular; a normal 20 bonus', () => {
    const t = setup();
    const avoid = ['Wimpy', 'Bounty', 'Sweden', 'Chris Evans', 'Mel C', 'E', 'Silver', 'Hearts'];
    for (let i = 0; i < 8; i++) {
      const r = t.g().round;
      expect(r.kind).toBe('regular');
      const s = t.g().suggestions as string[];
      const options = s.filter((x) => !sameAnswer(cat(r.categoryId), x, avoid[i]));
      t.play({ [t.a]: options[0], [t.b]: options[1 % options.length], [t.d]: options[2 % options.length] }, avoid[i]);
    }
    expect(t.score()).toEqual({ [t.a]: 40, [t.b]: 40, [t.d]: 40 });
    expect(t.g().round.kind).toBe('sudden');
    t.pick(t.a, 0);
    t.pick(t.b, 1);
    t.pick(t.d, 1);
    t.host(1);
    t.reveal();
    t.next();
    expect(t.g()).toMatchObject({ stage: 'heatWon', heat: { winner: t.a, bonus: 20 } });
    expect(t.score()[t.a]).toBe(60); // the per-heat maximum
  });

  it('no regular category repeats across four heats; the round completes after heat 4', () => {
    let x = 3;
    const t = setup({ random: () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648) });
    const seen: string[] = [];
    for (let heat = 1; heat <= 4; heat++) {
      seen.push(t.g().round.categoryId);
      t.play({ [t.a]: 'zzz one', [t.b]: 'host says this', [t.d]: 'host says this' }, 'host says this'); // two out
      expect(t.g().heat.winner).toBe(t.a);
      if (heat < 4) t.h.game({ type: 'nextHeat' });
    }
    expect(new Set(seen).size).toBe(4);
    expect(t.g().complete).toBe(true);
    expect(() => t.h.game({ type: 'nextHeat' })).toThrow(/last heat/);
    expect(t.score()[t.a]).toBe(4 * 25);
    t.h.host({ type: 'show.finishGame' });
    expect(t.h.state.phase).toBe('roundEnd');
  });

  it('recovery: clear one answer, replay the category; undo of Next restores scores; state survives a reload', () => {
    const t = setup();
    t.say(t.a, 'KFC');
    t.h.game({ type: 'clearAnswer', n: t.n(), pid: t.a });
    t.say(t.a, 'Subway');
    t.say(t.b, 'Greggs');
    t.say(t.d, 'Wimpy');
    t.host('Nandos');
    t.reveal();
    t.h.game({ type: 'replay', n: t.n() });
    expect(t.tv().round).toMatchObject({ revealedAt: null, locked: { [t.a]: false } });
    t.play({ [t.a]: 'KFC', [t.b]: 'Subway', [t.d]: 'Greggs' }, 'Wimpy');
    expect(t.score()[t.a]).toBe(5);
    t.h.host({ type: 'show.undo', rev: t.h.view({ role: 'host' }).undo.rev });
    expect(t.score()[t.a]).toBe(0);
    expect(t.g().round.revealedAt).not.toBeNull();
    t.h.state = JSON.parse(JSON.stringify(t.h.state));
    t.next();
    expect(t.score()[t.a]).toBe(5);
  });

  it('live while answers are open and during the short reveal: a Headmaster call-out waits', () => {
    const t = setup();
    t.h.host({ type: 'social', action: { type: 'headmaster', loserId: t.b } } as never);
    t.h.advance(1500);
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull();
    t.say(t.a, 'KFC');
    t.say(t.b, 'Subway');
    t.say(t.d, 'Greggs');
    t.host('Wimpy');
    t.reveal();
    t.h.advance(1000);
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull();
    t.h.advance(4000);
    expect(t.h.view({ role: 'tv' }).social.overlay?.kind).toBe('headmaster');
    expect(() => t.next()).toThrow(/TV to clear/);
  });
});

describe('Outlasted — simulated contestants', () => {
  it('three sims (+ the Host’s rehearsal random answer) play all four heats to the end', () => {
    let x = 21;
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
    let sudden = 0;
    while (!g().complete && guard++ < 200) {
      if (g().stage === 'heatWon') {
        h.game({ type: 'nextHeat' });
        continue;
      }
      const r = g().round;
      if (r.kind === 'sudden') sudden++;
      h.game({ type: 'hostRandom', n: r.n });
      run(6000);
      h.game({ type: 'reveal', n: r.n });
      h.advance(4000);
      h.game({ type: 'next', n: r.n });
    }
    expect(g().complete).toBe(true);
    expect(g().results).toHaveLength(4);
    expect(guard).toBeLessThan(200);
    expect(Object.values(totals(h.state)).some((v) => v > 0)).toBe(true);
    void sudden;
  });
});
