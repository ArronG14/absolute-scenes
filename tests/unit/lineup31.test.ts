import { describe, expect, it } from 'vitest';
import { harness, wholeShow } from './helpers';

/** Phase 3.1: the nine-round default show (06B off), optional 06B restoration, leaderboards and wheels. */

function at(index: number, whole = wholeShow) {
  const h = harness({}, { whole });
  h.startAt(index);
  // Straight to the round end of game `index` (contents don't matter here).
  h.state = { ...h.state, phase: 'roundEnd', game: null, social: { ...h.state.social!, rounds: [] }, production: { ...h.state.production!, actsShown: ['act1', 'act2', 'act3'] } };
  return h;
}

describe('Lineup (Phase 3.1, Perfect Timing 10 Dec)', () => {
  it('default: Name That Tune → Perfect Timing (no leaderboard) → leaderboard → Specialist Round', () => {
    const h = at(5);
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: 6 });
    expect(h.state.production!.leaderboardDue).toBeNull();
    const h2 = at(6);
    h2.host({ type: 'show.endRound' });
    expect(h2.state).toMatchObject({ phase: 'transition', gameIndex: 7 });
    expect(h2.state.production!.leaderboardDue).toBe('perfect-timing');
    expect(h2.view({ role: 'host' }).production.primary.testid).toBe('host-leaderboard-due');
  });

  it('06B restored (kept last): Back Chat → Finish That Lyric → awards; the leaderboards don’t move', () => {
    const whole = { ...wholeShow, disabledGames: [] };
    const h = at(9, whole);
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: 10 });
    const h2 = at(6, whole);
    h2.host({ type: 'show.endRound' });
    expect(h2.state.production!.leaderboardDue).toBe('perfect-timing');
  });

  it('a Wheel of Chaos before every enabled round: 10 by default (30 spins), 11 with 06B', () => {
    const count = (whole: typeof wholeShow) => {
      let wheels = 0;
      for (let i = 1; i < 11; i++) {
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
    expect(count({ ...wholeShow, disabledGames: [] })).toBe(11);
  });

  it('Blind Bet → Back Chat (with its wheel) → awards and finale; no wheel after the last round', () => {
    const h = at(8);
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: 9 });
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-wheel');
    const h2 = at(9);
    h2.host({ type: 'show.endRound' });
    expect(h2.state).toMatchObject({ phase: 'transition', gameIndex: 11 }); // 06B (10) is stepped over
    expect(() => h2.host({ type: 'show.wheel' })).toThrow();
    expect(h2.view({ role: 'host' }).production.primary.testid).toBe('host-start-awards');
    h2.host({ type: 'show.startAwards' });
    expect(h2.state.phase).toBe('awards');
  });

  it('act cards and rehearsal navigation leave 06B out unless it is enabled; Perfect Timing closes Act II', () => {
    const h = harness({}, { rehearsal: true });
    h.startAt(4);
    h.state = { ...h.state, phase: 'transition', game: null, gameIndex: 5 };
    const lineup = h.view({ role: 'host' }).lineup as { id: string; implemented: boolean }[];
    expect(lineup.filter((g) => g.implemented).map((g) => g.id)).not.toContain('finish-that-lyric');
    const progress = h.view({ role: 'host' }).production.progress;
    expect(progress.find((a: { id: string }) => a.id === 'act2').games.map((g: { code: string }) => g.code)).toEqual(['4', '5', '6', '7']);
    expect(progress.find((a: { id: string }) => a.id === 'act3').games.map((g: { code: string }) => g.code)).toEqual(['8', '9', '10']);
    expect(() => h.host({ type: 'show.jumpToGame', gameIndex: 10 })).toThrow(/switched off/);
    h.jump(9);
    expect(h.state).toMatchObject({ phase: 'gameIntro', gameIndex: 9 });
    h.jump(6);
    expect(h.state).toMatchObject({ phase: 'gameIntro', gameIndex: 6 });
  });
});
