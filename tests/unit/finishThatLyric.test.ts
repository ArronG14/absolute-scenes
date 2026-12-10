import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { ftlContent, harness } from './helpers';
import { totals } from '../../src/engine/show';
import { validateFtlContent } from '../../src/engine/games/finishThatLyric/content';
import { assignContestants, wordCount } from '../../src/engine/games/finishThatLyric/engine';

const GAME_INDEX = lineupIndex('finish-that-lyric'); // switched off, kept last

function setup(names: [string, string][] = [['Alice', 'tomato'], ['Bob', 'cobalt'], ['Dee', 'mint']]) {
  const h = harness();
  const ids = names.map(([n, c]) => h.join(n, c).id);
  h.state = { ...h.state, phase: 'gameIntro', gameIndex: GAME_INDEX };
  h.host({ type: 'show.startGame' });
  const g = () => h.hostGame();
  const tv = () => h.view({ role: 'tv' }).game;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id }).game;
  const act = (type: string, extra: Record<string, unknown> = {}) => h.game({ type, index: g().index, ...extra });
  const buzz = (pid: string) => h.player(pid, { type: 'buzz', index: g().index });
  const undo = () => h.host({ type: 'show.undo', rev: h.view({ role: 'host' }).undo.rev });
  return { h, ids, g, tv, pv, act, buzz, undo, score: () => totals(h.state) };
}

describe('Game 06B — content and turn distribution', () => {
  it('nine clearly labelled placeholder challenges, three each for Alise, Keisha, Keira, interleaved', () => {
    expect(validateFtlContent(ftlContent)).toEqual([]);
    expect(ftlContent.challenges.map((c) => c.contestantName)).toEqual(['Alise', 'Keisha', 'Keira', 'Alise', 'Keisha', 'Keira', 'Alise', 'Keisha', 'Keira']);
    for (const c of ftlContent.challenges) {
      expect(c.title).toMatch(/^PLACEHOLDER/);
      expect(c.media.placeholder).toBe(true);
      expect(c.expectedNextLine).toMatch(/^Placeholder/);
      expect(c.cueStartSeconds).toBeLessThan(c.cuePauseSeconds);
      expect(c.cuePauseSeconds).toBeLessThan(c.revealEndSeconds);
    }
    expect(ftlContent.contentStatus).toMatch(/PLACEHOLDER/);
  });

  it('assigns by name (any join order), falling back to join order for unknown names', () => {
    const named = [{ id: 'k2', name: 'Keira' }, { id: 'a', name: 'alise' }, { id: 'k1', name: 'Keisha' }];
    expect(assignContestants(ftlContent, named).slice(0, 3)).toEqual(['a', 'k1', 'k2']);
    const other = [{ id: 'x', name: 'Xan' }, { id: 'y', name: 'Yas' }, { id: 'z', name: 'Zed' }];
    const all = assignContestants(ftlContent, other);
    expect(all).toEqual(['x', 'y', 'z', 'x', 'y', 'z', 'x', 'y', 'z']);
    const mixed = [{ id: 'x', name: 'Xan' }, { id: 'k', name: 'Keira' }, { id: 'z', name: 'Zed' }];
    expect(assignContestants(ftlContent, mixed).slice(0, 3)).toEqual(['x', 'z', 'k']);
  });

  it('game state uses the real names when the contestants are Alise, Keisha and Keira', () => {
    const { ids, g } = setup([['Keisha', 'cobalt'], ['Alise', 'tomato'], ['Keira', 'mint']]);
    expect(g().assigned).toEqual([ids[1], ids[0], ids[2], ids[1], ids[0], ids[2], ids[1], ids[0], ids[2]]);
  });
});

describe('Game 06B — cue, cut and privacy', () => {
  it('the cue plays cueStart→cuePause from one recording; reminder appears only once played; answer host-only', () => {
    const { ids, g, tv, pv, act } = setup();
    const c = ftlContent.challenges[0];
    expect(g().challenge.expectedNextLine).toBe(c.expectedNextLine); // host sees it before playback
    expect(tv().precedingLine).toBeNull();
    expect(() => act('originalCorrect')).toThrow(/Play the clip first/);
    act('playCue');
    expect(tv().playback).toMatchObject({ kind: 'play', part: 'cue', src: c.media.src, from: c.cueStartSeconds, to: c.cuePauseSeconds });
    expect(tv().precedingLine).toBe(c.precedingLineReminder);
    expect(tv().blankWords).toBe(wordCount(c.expectedNextLine));
    for (const v of [tv(), ...ids.map(pv)]) {
      const j = JSON.stringify(v);
      expect(j).not.toContain(c.expectedNextLine);
      expect(j).not.toContain(c.title);
      expect(v.nextLine).toBeNull();
    }
    expect(JSON.stringify(pv(ids[0]))).not.toContain(c.media.src); // phones get timing only
    expect(pv(ids[0]).playing).toMatchObject({ part: 'cue' });
    act('playCue'); // replay
    expect(g().playback.seq).toBe(2);
  });
});

describe('Game 06B — scoring paths', () => {
  it('original correct → +5, resolved; reveal shows the line and plays cuePause→revealEnd', () => {
    const { h, ids, tv, act, score } = setup();
    const c = ftlContent.challenges[0];
    act('playCue');
    act('originalCorrect');
    expect(score()[ids[0]]).toBe(5);
    expect(tv()).toMatchObject({ stage: 'resolved', result: { winner: ids[0], how: 'original' }, nextLine: null });
    expect(() => act('originalCorrect')).toThrow(/original turn is over/);
    act('reveal');
    expect(tv()).toMatchObject({ nextLine: c.expectedNextLine, song: { title: c.title, artist: c.artist } });
    expect(tv().playback).toMatchObject({ part: 'reveal', from: c.cuePauseSeconds, to: c.revealEndSeconds });
    expect(() => act('reveal')).toThrow(/Already revealed/);
    expect(h.state.ledger).toHaveLength(1);
  });

  it('wrong → floor opens; only the two opponents may steal, after the host opens buzzers; first buzz wins', () => {
    const { h, ids, g, tv, act, buzz, score } = setup();
    const [orig, s1, s2] = ids;
    act('playCue');
    act('originalWrong');
    expect(tv()).toMatchObject({ stage: 'floor', stealers: [s1, s2] });
    expect(tv().floorAt).not.toBeNull();
    expect(() => buzz(s1)).toThrow(/closed/); // the host waits for the trapdoor moment
    h.advance(10_000);
    expect(g().stage).toBe('floor'); // never auto-opens
    act('openSteal');
    expect(() => buzz(orig)).toThrow(/can't steal/);
    buzz(s2);
    expect(() => buzz(s1)).toThrow(/first/);
    expect(tv().stealBuzz).toMatchObject({ pid: s2 });
    expect(JSON.stringify(tv())).not.toContain(ftlContent.challenges[0].expectedNextLine);
    act('stealCorrect', { pid: s2 });
    expect(score()).toEqual({ [orig]: 0, [s1]: 0, [s2]: 5 });
    expect(tv().result).toMatchObject({ winner: s2, how: 'steal' });
  });

  it('failed first steal → final chance for the last contestant, no buzzer; correct +5', () => {
    const { ids, tv, act, buzz, score } = setup();
    const [orig, s1, s2] = ids;
    act('playCue');
    act('originalWrong');
    act('openSteal');
    buzz(s1);
    expect(() => act('stealWrong', { pid: s2 })).toThrow(/Stale action/);
    act('stealWrong', { pid: s1 });
    expect(tv()).toMatchObject({ stage: 'final', finalPid: s2, failedStealer: s1 });
    expect(() => buzz(s2)).toThrow(/closed/); // no buzzer race
    expect(() => buzz(s1)).toThrow(/closed/);
    act('finalCorrect');
    expect(score()).toEqual({ [orig]: 0, [s1]: 0, [s2]: 5 });
    expect(tv().result).toMatchObject({ winner: s2, how: 'final' });
  });

  it('everybody fails or declines → zero, no deductions; reveal still available', () => {
    const { h, ids, tv, act, buzz, score } = setup();
    act('playCue');
    act('originalWrong');
    act('openSteal');
    buzz(ids[1]);
    act('stealWrong', { pid: ids[1] });
    act('finalDeclined');
    expect(tv().result).toMatchObject({ winner: null, outcome: 'declined' });
    expect(score()).toEqual({ [ids[0]]: 0, [ids[1]]: 0, [ids[2]]: 0 });
    expect(h.state.ledger).toHaveLength(0);
    act('reveal');
    expect(tv().nextLine).toBe(ftlContent.challenges[0].expectedNextLine);
  });

  it('host can end with no winner while the floor is open (nobody buzzes)', () => {
    const { tv, act } = setup();
    act('playCue');
    act('originalWrong');
    act('openSteal');
    act('noWinner');
    expect(tv().result).toMatchObject({ winner: null, outcome: 'nobody' });
  });

  it('exactly one award per song; undo is safe', () => {
    const { h, ids, g, act, buzz, undo, score } = setup();
    act('playCue');
    act('originalWrong');
    undo(); // accidental Incorrect
    expect(g().stage).toBe('turn');
    act('originalWrong');
    act('openSteal');
    buzz(ids[1]);
    act('stealCorrect', { pid: ids[1] });
    undo();
    expect(score()[ids[1]]).toBe(0);
    expect(g().stage).toBe('steal');
    act('stealCorrect', { pid: ids[1] });
    expect(() => act('stealCorrect', { pid: ids[1] })).toThrow(/Nobody is stealing/);
    expect(h.state.ledger.filter((e) => e.gameId === 'finish-that-lyric')).toHaveLength(1);
  });
});

describe('Game 06B — progression and recovery', () => {
  it('nine host-advanced challenges, three own songs each, then complete', () => {
    const { h, ids, g, act, score } = setup();
    expect(() => act('next')).toThrow(/Resolve/);
    const owners: string[] = [];
    for (let i = 0; i < 9; i++) {
      owners.push(g().pid);
      expect(g().cycle).toBe(Math.floor(i / 3) + 1);
      act('playCue');
      act('originalCorrect');
      h.advance(60_000);
      expect(g().stage).toBe('resolved'); // never auto-advances
      act('next');
    }
    expect(owners).toEqual([ids[0], ids[1], ids[2], ids[0], ids[1], ids[2], ids[0], ids[1], ids[2]]);
    for (const id of ids) expect(score()[id]).toBe(15);
    expect(h.view({ role: 'tv' }).game.complete).toBe(true);
    h.host({ type: 'show.finishGame' });
    h.host({ type: 'show.revealRound' });
    expect(h.state.phase).toBe('roundEnd'); // round-winner celebration first
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: GAME_INDEX + 1 }); // 06B is last: then the awards
  });

  it('restart mid-steal keeps eligibility and the accepted stealer', () => {
    const { h, ids, g, act, buzz } = setup();
    act('playCue');
    act('originalWrong');
    act('openSteal');
    buzz(ids[2]);
    h.state = JSON.parse(JSON.stringify(h.state));
    expect(g()).toMatchObject({ stage: 'steal', stealBuzz: { pid: ids[2] }, stealers: [ids[1], ids[2]] });
    expect(() => buzz(ids[1])).toThrow(/first/);
  });
});
