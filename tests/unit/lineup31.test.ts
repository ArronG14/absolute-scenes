import { describe, expect, it } from 'vitest';
import { harness, wholeShow } from './helpers';
import { lineupIndex as at_ } from '../../src/config/show';
import { needsSecureContext } from '../../src/engine/lineup';

/** The ten-game default show (Back Chat and 06B off), optional restoration, leaderboards and wheels. */

function at(index: number, whole = wholeShow) {
  const h = harness({}, { whole });
  h.startAt(index);
  // Straight to the round end of game `index` (contents don't matter here).
  h.state = { ...h.state, phase: 'roundEnd', game: null, social: { ...h.state.social!, rounds: [] }, production: { ...h.state.production!, actsShown: ['act1', 'act2', 'act3'] } };
  return h;
}

describe('Final running order (10 Dec, amended): ten games, 3–4–3 acts, Back Chat and 06B kept but off', () => {
  const OOO = at_('out-of-order'), OL = at_('outlasted'), NTT = at_('name-that-tune'), PT = at_('perfect-timing'), SPEC = at_('specialist-round'), BB = at_('blind-bet'), BC = at_('back-chat'), FTL = at_('finish-that-lyric');

  it('The Connection → Outlasted → Name That Tune: the second leaderboard follows Name That Tune, then Act III opens with Perfect Timing', () => {
    expect([at_('the-connection'), OL, NTT, PT, SPEC, BB]).toEqual([4, 5, 6, 7, 8, 9]);
    for (const [from, to] of [[4, OL], [OL, NTT]]) {
      const h = at(from);
      h.host({ type: 'show.endRound' });
      expect(h.state).toMatchObject({ phase: 'transition', gameIndex: to });
      expect(h.state.production!.leaderboardDue).toBeNull();
    }
    // Name That Tune → scheduled leaderboard → the Act III card → (wheel) → Perfect Timing.
    const h = at(NTT);
    h.state = { ...h.state, production: { ...h.state.production!, actsShown: ['act1', 'act2'] } };
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: PT });
    expect(h.state.production!.leaderboardDue).toBe('name-that-tune');
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-leaderboard-due');
    h.state = { ...h.state, production: { ...h.state.production!, leaderboardDue: null, leaderboardDone: ['out-of-order', 'name-that-tune'] } };
    const primary = h.view({ role: 'host' }).production.primary;
    expect(primary.label).toMatch(/Act Three: No Way Back/);
    h.host(primary.action);
    expect(h.state.phase).toBe('actTitle');
    expect(h.state.production!.actId).toBe('act3');
    expect(h.view({ role: 'tv' }).production.act.games.map((g: { code: string; title: string }) => `${g.code} ${g.title}`)).toEqual(['8 Perfect Timing', '9 The Specialist Round', '10 The Blind Bet']);
    // No scheduled leaderboard after Perfect Timing (or any other Act III game).
    for (const [from, to] of [[PT, SPEC], [SPEC, BB]]) {
      const h2 = at(from);
      h2.host({ type: 'show.endRound' });
      expect(h2.state).toMatchObject({ phase: 'transition', gameIndex: to });
      expect(h2.state.production!.leaderboardDue).toBeNull();
    }
    const h3 = at(OOO);
    h3.host({ type: 'show.endRound' });
    expect(h3.state.production!.leaderboardDue).toBe('out-of-order');
  });

  it('Blind Bet is the last game: straight to the awards (Back Chat and 06B stepped over, no wheel, no leaderboard)', () => {
    const h = at(BB);
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: FTL + 1 });
    expect(h.state.production!.leaderboardDue).toBeNull();
    expect(() => h.host({ type: 'show.wheel' })).toThrow();
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-start-awards');
    h.host({ type: 'show.startAwards' });
    expect(h.state.phase).toBe('awards');
  });

  it('restoring Back Chat and 06B is configuration only: Blind Bet → Back Chat → 06B → awards; the leaderboards don’t move', () => {
    const whole = { ...wholeShow, disabledGames: [] };
    const h = at(BB, whole);
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: BC });
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-wheel');
    const h1 = at(BC, whole);
    h1.host({ type: 'show.endRound' });
    expect(h1.state).toMatchObject({ phase: 'transition', gameIndex: FTL });
    const h2 = at(NTT, whole);
    h2.host({ type: 'show.endRound' });
    expect(h2.state.production!.leaderboardDue).toBe('name-that-tune');
  });

  it('a Wheel of Chaos before every enabled round: 10 by default (30 spins), 12 with Back Chat and 06B', () => {
    const count = (whole: typeof wholeShow) => {
      let wheels = 0;
      for (let i = 1; i <= FTL; i++) {
        const h = harness({}, { whole });
        h.startAt(0);
        h.state = { ...h.state, phase: 'transition', game: null, gameIndex: i };
        try {
          h.host({ type: 'show.wheel' });
          wheels += 1;
        } catch {
          /* disabled */
        }
      }
      return wheels + 1; // + Game 1's wheel after LEFT HAND ONLY
    };
    expect(count(wholeShow)).toBe(10);
    expect(count(wholeShow) * 3).toBe(30);
    expect(count({ ...wholeShow, disabledGames: [] })).toBe(12);
  });

  it('act cards and rehearsal navigation: Act I = 1–3, Act II = 4–7, Act III = 8–10; Back Chat and 06B never offered', () => {
    const h = harness({}, { rehearsal: true });
    h.startAt(4);
    h.state = { ...h.state, phase: 'transition', game: null, gameIndex: 5 };
    const lineup = h.view({ role: 'host' }).lineup as { id: string; implemented: boolean }[];
    expect(lineup.filter((g) => g.implemented).map((g) => g.id)).toEqual([
      'big-fat-quiz', 'bullshit-or-britain', 'out-of-order', 'shot-in-the-dark', 'the-connection', 'outlasted', 'name-that-tune', 'perfect-timing', 'specialist-round', 'blind-bet',
    ]);
    const progress = h.view({ role: 'host' }).production.progress;
    const codes = (id: string) => progress.find((a: { id: string }) => a.id === id).games.map((g: { code: string }) => g.code);
    expect(codes('act1')).toEqual(['1', '2', '3']);
    expect(codes('act2')).toEqual(['4', '5', '6', '7']);
    expect(codes('act3')).toEqual(['8', '9', '10']);
    expect(() => h.host({ type: 'show.jumpToGame', gameIndex: FTL })).toThrow(/switched off/);
    expect(() => h.host({ type: 'show.jumpToGame', gameIndex: BC })).toThrow(/switched off/);
    for (const i of [OL, PT, BB]) {
      h.jump(i);
      expect(h.state).toMatchObject({ phase: 'gameIntro', gameIndex: i });
    }
  });

  it('live mode: Back Chat can’t be introduced even if the show somehow lands on it', () => {
    const h = harness({}, {});
    h.startAt(0);
    h.state = { ...h.state, phase: 'transition', game: null, gameIndex: BC, production: { ...h.state.production!, actsShown: ['act1', 'act2', 'act3'] } };
    expect(() => h.host({ type: 'show.introduceGame' })).toThrow();
    expect(() => h.host({ type: 'show.wheel' })).toThrow();
  });

  it('HTTPS is only needed while Back Chat is on: the default show joins over plain http', () => {
    expect(needsSecureContext(wholeShow)).toBe(false);
    expect(needsSecureContext({ ...wholeShow, disabledGames: ['finish-that-lyric'] })).toBe(true);
    expect(needsSecureContext({ ...wholeShow, disabledGames: [] })).toBe(true);
  });
});
