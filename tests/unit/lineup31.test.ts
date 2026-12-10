import { describe, expect, it } from 'vitest';
import { harness, wholeShow } from './helpers';
import { lineupIndex as at_ } from '../../src/config/show';

/** Phase 3.1: the nine-round default show (06B off), optional 06B restoration, leaderboards and wheels. */

function at(index: number, whole = wholeShow) {
  const h = harness({}, { whole });
  h.startAt(index);
  // Straight to the round end of game `index` (contents don't matter here).
  h.state = { ...h.state, phase: 'roundEnd', game: null, social: { ...h.state.social!, rounds: [] }, production: { ...h.state.production!, actsShown: ['act1', 'act2', 'act3'] } };
  return h;
}

describe('Final running order (10 Dec): eleven games, Outlasted and Perfect Timing in Act II', () => {
  const OL = at_('outlasted'), NTT = at_('name-that-tune'), PT = at_('perfect-timing'), SPEC = at_('specialist-round'), BB = at_('blind-bet'), BC = at_('back-chat'), FTL = at_('finish-that-lyric');

  it('The Connection → Outlasted → Name That Tune → Perfect Timing: no leaderboard until after Perfect Timing, then Act III', () => {
    expect([at_('the-connection'), OL, NTT, PT, SPEC]).toEqual([4, 5, 6, 7, 8]);
    for (const [from, to] of [[4, OL], [OL, NTT], [NTT, PT]]) {
      const h = at(from);
      h.host({ type: 'show.endRound' });
      expect(h.state).toMatchObject({ phase: 'transition', gameIndex: to });
      expect(h.state.production!.leaderboardDue).toBeNull();
    }
    const h2 = at(PT);
    h2.host({ type: 'show.endRound' });
    expect(h2.state).toMatchObject({ phase: 'transition', gameIndex: SPEC });
    expect(h2.state.production!.leaderboardDue).toBe('perfect-timing');
    expect(h2.view({ role: 'host' }).production.primary.testid).toBe('host-leaderboard-due');
    const h3 = at(2);
    h3.host({ type: 'show.endRound' });
    expect(h3.state.production!.leaderboardDue).toBe('out-of-order');
  });

  it('06B restored (kept last): Back Chat → Finish That Lyric → awards; the leaderboards don’t move', () => {
    const whole = { ...wholeShow, disabledGames: [] };
    const h = at(BC, whole);
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: FTL });
    const h2 = at(PT, whole);
    h2.host({ type: 'show.endRound' });
    expect(h2.state.production!.leaderboardDue).toBe('perfect-timing');
  });

  it('a Wheel of Chaos before every enabled round: 11 by default (33 spins), 12 with 06B', () => {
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
    expect(count(wholeShow)).toBe(11);
    expect(count(wholeShow) * 3).toBe(33);
    expect(count({ ...wholeShow, disabledGames: [] })).toBe(12);
  });

  it('Blind Bet → Back Chat (with its wheel) → awards; no wheel after the last round', () => {
    const h = at(BB);
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: BC });
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-wheel');
    const h2 = at(BC);
    h2.host({ type: 'show.endRound' });
    expect(h2.state).toMatchObject({ phase: 'transition', gameIndex: FTL + 1 }); // 06B is stepped over
    expect(() => h2.host({ type: 'show.wheel' })).toThrow();
    expect(h2.view({ role: 'host' }).production.primary.testid).toBe('host-start-awards');
    h2.host({ type: 'show.startAwards' });
    expect(h2.state.phase).toBe('awards');
  });

  it('act cards and rehearsal navigation: Act II = 4, 5, 6, 7, 8; Act III = 9, 10, 11; 06B never offered', () => {
    const h = harness({}, { rehearsal: true });
    h.startAt(4);
    h.state = { ...h.state, phase: 'transition', game: null, gameIndex: 5 };
    const lineup = h.view({ role: 'host' }).lineup as { id: string; implemented: boolean }[];
    expect(lineup.filter((g) => g.implemented).map((g) => g.id)).not.toContain('finish-that-lyric');
    const progress = h.view({ role: 'host' }).production.progress;
    expect(progress.find((a: { id: string }) => a.id === 'act2').games.map((g: { code: string }) => g.code)).toEqual(['4', '5', '6', '7', '8']);
    expect(progress.find((a: { id: string }) => a.id === 'act3').games.map((g: { code: string }) => g.code)).toEqual(['9', '10', '11']);
    expect(() => h.host({ type: 'show.jumpToGame', gameIndex: FTL })).toThrow(/switched off/);
    for (const i of [OL, PT, BC]) {
      h.jump(i);
      expect(h.state).toMatchObject({ phase: 'gameIntro', gameIndex: i });
    }
  });
});
