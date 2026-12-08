import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { harness, wholeShow } from './helpers';
import { readJsonWithFallback, writeJsonAtomic } from '../../server/persist';
import { createReveal, freezeReveal, startReveal, visibleWords, revealEndsAt } from '../../src/shared/reveal';
import { validateBfqContent } from '../../src/engine/games/bigFatQuiz/content';

describe('Lobby and joining', () => {
  it('enforces unique colours, unique names, capacity and session code', () => {
    const h = harness();
    h.join('Alice', 'tomato');
    expect(() => h.join('Bob', 'tomato')).toThrow(/colour/);
    expect(() => h.join('alice', 'cobalt')).toThrow(/name/);
    h.join('Bob', 'cobalt');
    expect(() => h.host({ type: 'show.startTrailer' })).toThrow(/Waiting/);
    h.join('Dee', 'mint');
    expect(() => h.join('Eve', 'plum')).toThrow(/Pick your name/); // only three roster identities
    expect(h.view({ role: 'guest' }).joinOpen).toBe(false);
  });

  it('rejects joins for an old session code and after the show starts', async () => {
    const h = harness();
    const { join } = await import('../../src/engine/show');
    expect(() =>
      join(h.state, { sessionId: 'OLD', rosterId: 'alise' }, { now: 0, modules: {}, token: () => 't', code: () => 'c', whole: wholeShow }),
    ).toThrow(/old session/);
    h.startGame();
    expect(() => h.join('Late', 'plum')).toThrow(/started|Pick your name/);
  });

  it('trims and caps names', () => {
    const h = harness();
    const c = h.join('   A very very long contestant name   ', 'tomato');
    expect(c.name.length).toBeLessThanOrEqual(16);
    expect(c.name.startsWith('A very')).toBe(true);
  });

  it('does not start the show automatically when all contestants join', () => {
    const h = harness();
    h.join('A', 'tomato');
    h.join('B', 'cobalt');
    h.join('C', 'mint');
    h.advance(60_000);
    expect(h.state.phase).toBe('lobby');
  });

  it('views never leak contestant tokens', () => {
    const h = harness();
    const ids = h.startGame();
    const tokens = h.state.contestants.map((c) => c.token);
    for (const v of [h.view({ role: 'host' }), h.view({ role: 'tv' }), h.view({ role: 'player', contestantId: ids[0] }), h.view({ role: 'guest' })]) {
      const json = JSON.stringify(v);
      for (const t of tokens) expect(json).not.toContain(t);
    }
  });

  it('host-controlled show flow: trailer → entrance → intros → Headmaster → Act I → game, each step only once', () => {
    const h = harness();
    h.join('A', 'tomato');
    h.join('B', 'cobalt');
    h.join('C', 'mint');
    expect(() => h.host({ type: 'show.startGame' })).toThrow();
    h.host({ type: 'show.startTrailer' });
    expect(() => h.host({ type: 'show.startTrailer' })).toThrow();
    expect(() => h.host({ type: 'show.introduceGame' })).toThrow();
    h.host({ type: 'show.skipTrailer' });
    expect(() => h.host({ type: 'show.headmaster' })).toThrow(/host welcome/);
    h.runIntros();
    expect(() => h.host({ type: 'show.nextIntro' })).toThrow(/Everyone/);
    expect(() => h.host({ type: 'show.continueShow' })).toThrow(/Start your introduction/);
    h.runHostIntro();
    h.host({ type: 'show.headmaster' });
    h.host({ type: 'show.introduceGame' });
    expect(h.state.phase).toBe('actTitle');
    h.host({ type: 'show.introduceGame' });
    expect(h.state.phase).toBe('gameIntro');
    h.host({ type: 'show.startGame' });
    expect(h.state.phase).toBe('game');
    expect(() => h.host({ type: 'show.finishGame' })).toThrow(/not finished/);
  });
});

describe('Seat release (reconnect from a new device)', () => {
  it('rotates the token so the old device loses access', async () => {
    const h = harness();
    const [a] = h.startGame();
    const oldToken = h.state.contestants[0].token;
    const { claimSeat } = await import('../../src/engine/show');
    const env = { now: 0, modules: {}, token: () => 'newtoken', code: () => 'c', whole: wholeShow };
    expect(() => claimSeat(h.state, { sessionId: h.state.sessionId, contestantId: a }, env)).toThrow();
    h.host({ type: 'show.releaseSeat', contestantId: a });
    const r = claimSeat(h.state, { sessionId: h.state.sessionId, contestantId: a }, env);
    expect(r.contestant.token).toBe('newtoken');
    expect(r.contestant.token).not.toBe(oldToken);
    expect(r.state.contestants[0].seatReleased).toBe(false);
  });
});

describe('Reveal timeline', () => {
  it('computes, freezes and resumes deterministically', () => {
    let r = createReveal('one two three four five', 100);
    expect(visibleWords(r, 0)).toBe(0);
    r = startReveal(r, 1000);
    expect(visibleWords(r, 1000)).toBe(1);
    expect(visibleWords(r, 1250)).toBe(3);
    expect(revealEndsAt(r)).toBe(1400);
    r = freezeReveal(r, 1250);
    expect(visibleWords(r, 9999)).toBe(3);
    r = startReveal(r, 5000);
    expect(visibleWords(r, 5000)).toBe(4);
    expect(visibleWords(r, 99999)).toBe(5);
  });
});

describe('Atomic persistence', () => {
  it('writes via temp+rename and falls back to .bak when the main file is corrupt', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qb-'));
    const file = path.join(dir, 'state.json');
    const isObj = (v: unknown): v is { n: number } => typeof (v as { n?: unknown })?.n === 'number';
    writeJsonAtomic(file, { n: 1 });
    writeJsonAtomic(file, { n: 2 });
    expect(readJsonWithFallback(file, isObj)).toEqual({ n: 2 });
    expect(fs.readdirSync(dir).filter((f) => f.endsWith('.tmp'))).toHaveLength(0);
    fs.writeFileSync(file, '{"n": 3'); // simulate a torn write by something else
    expect(readJsonWithFallback(file, isObj)).toEqual({ n: 1 });
  });

  it('a saved state round-trips and resumes mid-question', () => {
    const h = harness({ typedSeconds: 30 });
    h.startGame();
    h.next();
    const saved = JSON.parse(JSON.stringify(h.state));
    const h2 = harness();
    h2.state = saved;
    expect(h2.hostGame().stepType).toBe('question');
    expect(h2.hostGame().cursor).toBe(1);
  });
});

describe('Content', () => {
  it('Game 01 placeholder content is valid and has 4 stages x 5 questions', () => {
    const h = harness();
    expect(validateBfqContent(h.content)).toEqual([]);
    expect(h.content.stages.map((s) => s.questions.length)).toEqual([5, 5, 5, 5]);
  });
});

describe('Rehearsal: jump to game', () => {
  it('is refused on the live show (only rehearsal mode may jump)', () => {
    const h = harness();
    h.startGame();
    expect(() => h.host({ type: 'show.jumpToGame', gameIndex: 2 })).toThrow(/rehearsal mode/);
    expect(h.state.phase).toBe('game');
  });

  it('jumps to any implemented game intro, keeping contestants and (optionally) scores', () => {
    const h = harness({ revealMsPerWord: 10 }, { rehearsal: true });
    const ids = h.startGame();
    h.next();
    const qid = h.qid();
    h.game({ type: 'startQuestion', qid });
    h.player(ids[0], { type: 'buzz', qid });
    h.game({ type: 'judge', qid, correct: true });
    expect(h.state.ledger).toHaveLength(1);
    h.host({ type: 'show.jumpToGame', gameIndex: 3 });
    expect(h.state).toMatchObject({ phase: 'gameIntro', gameIndex: 3, game: null });
    expect(h.state.contestants).toHaveLength(3);
    expect(h.state.ledger).toHaveLength(1);
    expect(h.view({ role: 'host' }).undo).toBeNull();
    h.host({ type: 'show.startGame' });
    expect(h.view({ role: 'host' }).game.kind).toBe('sitd');
    h.host({ type: 'show.jumpToGame', gameIndex: 0, resetScores: true });
    expect(h.state.ledger).toHaveLength(0);
    expect(h.state.phase).toBe('gameIntro');
  });
  it('rejects unimplemented or unknown games', () => {
    const h = harness({}, { rehearsal: true });
    h.startGame();
    expect(() => h.host({ type: 'show.jumpToGame', gameIndex: 6 })).toThrow(/switched off/); // 06B is off by default (Phase 3.1)
    expect(() => h.host({ type: 'show.jumpToGame', gameIndex: 99 })).toThrow(/No such game/);
    expect(h.state.phase).toBe('game');
  });
});
