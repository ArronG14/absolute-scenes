import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { harness } from './helpers';
import { join, playerAction, totals, tvAction } from '../../src/engine/show';
import { accuracy, computeAwards, computePodium, leaderboardHistory } from '../../src/engine/production';
import type { ShowState } from '../../src/shared/types';
import { wholeShow } from './helpers';

const NTT = lineupIndex('name-that-tune');
const OOO = 2; // Game 3

function registered() {
  const h = harness();
  const a = h.join('Lisey', 'tomato', 'I came to win').id;
  const b = h.join('K-Dawg', 'cobalt').id;
  const d = h.join('Kiki', 'mint').id;
  const host = () => h.view({ role: 'host' });
  const tv = () => h.view({ role: 'tv' });
  const pv = (id: string) => h.view({ role: 'player', contestantId: id });
  const social = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  return { h, a, b, d, host, tv, pv, social, phone };
}

function atGame(index: number) {
  const t = registered();
  t.h.openShow();
  t.h.state = { ...t.h.state, phase: 'gameIntro', gameIndex: index };
  t.h.host({ type: 'show.startGame' });
  return t;
}

describe('Registration and stable identities (Phase 2 §1.1)', () => {
  it('preset roster: one claimant per identity, stable ids, profile validation', () => {
    const h = harness();
    const env = { now: 1, modules: {}, token: () => 'tok-x', code: () => 'c', whole: wholeShow };
    const r = join(h.state, { sessionId: h.state.sessionId, rosterId: 'keisha' }, env);
    expect(r.contestant).toMatchObject({ id: 'keisha', name: 'Keisha', actualName: 'Keisha', profileAt: null });
    expect(() => join(r.state, { sessionId: h.state.sessionId, rosterId: 'keisha' }, env)).toThrow(/already registered/);
    expect(() => join(r.state, { sessionId: h.state.sessionId, rosterId: 'bob' }, env)).toThrow(/Pick your name/);
    const sub = (input: Record<string, unknown>) => playerAction(r.state, 'keisha', { type: 'submit', name: 'KK', colour: 'plum', quote: 'Hi', portrait: null, ...input }, env, 'profile');
    expect(() => sub({ name: '  ' })).toThrow(/name/);
    expect(() => sub({ colour: 'neon' })).toThrow(/colour/);
    expect(() => sub({ quote: '' })).toThrow(/quote/);
    expect(() => sub({ portrait: '/portraits/live/alise-abcdef123.jpg' })).toThrow(/photo/); // someone else's file
    const ok = sub({ portrait: '/portraits/live/keisha-abcdef123.jpg', name: '  Kaycee   the  Great  ' });
    expect(ok.state.contestants[0]).toMatchObject({ name: 'Kaycee the Great', colour: 'plum', portrait: '/portraits/live/keisha-abcdef123.jpg' });
  });

  it('profiles are secret — from the TV, other phones AND the host — until that contestant’s intro; readiness is public', () => {
    const t = registered();
    const leak = (v: unknown) => JSON.stringify(v);
    for (const v of [t.tv(), t.host(), t.pv(t.b)]) {
      expect(leak(v)).not.toContain('Lisey');
      expect(leak(v)).not.toContain('I came to win');
    }
    expect(t.pv(t.a).profile).toMatchObject({ name: 'Lisey', quote: 'I came to win', submitted: true });
    expect(t.tv().production).toMatchObject({ allRegistered: true });
    expect(t.tv().contestants.map((c: { name: string; registered: boolean }) => [c.name, c.registered])).toEqual([['Alise', true], ['Keisha', true], ['Keira', true]]);
    t.h.host({ type: 'show.startTrailer' });
    t.h.host({ type: 'show.skipTrailer' });
    // Alise's introduction has begun: the TV holds her card for the reveal cue; phones and host don't have it yet.
    expect(t.tv().production.ceremony.person).toMatchObject({ name: 'Lisey', quote: 'I came to win', colour: 'tomato' });
    expect(leak(t.tv())).not.toContain('K-Dawg');
    expect(t.host().contestants[0].name).toBe('Alise');
    expect(leak(t.pv(t.b))).not.toContain('Lisey');
    t.h.tv({ type: 'tv.introCue', instance: t.h.instance, cue: 'reveal' });
    expect(t.host().contestants[0].name).toBe('Lisey');
    expect(t.pv(t.b).ceremony).toMatchObject({ activeName: 'Lisey', revealed: true });
    t.h.tv({ type: 'tv.introCue', instance: t.h.instance, cue: 'applauseDone' });
    t.h.ceremony(t.a, { type: 'handover', instance: t.h.instance });
    expect(leak(t.tv())).not.toContain('Kiki');
    t.h.host({ type: 'show.nextIntro', instance: t.h.instance });
    t.h.host({ type: 'show.nextIntro', instance: t.h.instance });
    t.h.runHostIntro();
    t.h.host({ type: 'show.headmaster' });
    expect(t.tv().contestants.map((c: { name: string }) => c.name)).toEqual(['Lisey', 'K-Dawg', 'Kiki']);
    // Actual names stay available privately to the host.
    expect(t.host().production.roster.map((r: { actualName: string }) => r.actualName)).toEqual(['Alise', 'Keisha', 'Keira']);
  });

  it('profiles lock when the show starts; host can reset one in the lobby', () => {
    const t = registered();
    t.h.host({ type: 'show.resetProfile', contestantId: t.b });
    expect(t.host().production.roster[1].registered).toBe(false);
    expect(() => t.h.host({ type: 'show.startTrailer' })).toThrow(/register/);
  });
});

describe('Opening ceremony and acts', () => {
  it('trailer end (TV report) moves to the host entrance with no host click; stale reports are refused', () => {
    const t = registered();
    t.h.host({ type: 'show.startTrailer' });
    t.h.host({ type: 'show.playTrailer' });
    const at = t.h.state.social!.trailerAt!;
    expect(() => tvAction(t.h.state, { type: 'tv.mediaEnded', slot: 'openingTrailer', startedAt: at - 1 }, { now: t.h.now, modules: {}, token: () => 'x', code: () => 'c', whole: wholeShow })).toThrow(/Stale/);
    t.h.state = tvAction(t.h.state, { type: 'tv.mediaEnded', slot: 'openingTrailer', startedAt: at }, { now: t.h.now, modules: {}, token: () => 'x', code: () => 'c', whole: wholeShow }).state;
    // Phase 2.1: straight into Alise's introduction (2 s TV blackout, then her narration).
    expect(t.h.state.phase).toBe('contestantIntros');
    expect(t.h.state.production!.ceremony).toMatchObject({ index: 0, step: 'playing', instance: 1 });
    expect(t.tv().production.ceremony).toMatchObject({ number: 1, blackoutMs: 2000, cues: { reveal: 45, nameEnd: 47, applause: 5 } });
  });

  it('act titles play once, before Games 1, 4 and 7', () => {
    const t = registered();
    t.h.openShow();
    t.h.host({ type: 'show.introduceGame' });
    expect(t.tv().production.act).toMatchObject({ numeral: 'I', subtitle: 'Questionable Beginnings' });
    t.h.host({ type: 'show.introduceGame' });
    expect(t.h.state.phase).toBe('gameIntro');
    t.h.state = { ...t.h.state, phase: 'transition', gameIndex: 1 };
    t.h.host({ type: 'show.introduceGame' });
    expect(t.h.state.phase).toBe('gameIntro'); // same act: no act title
    t.h.state = { ...t.h.state, phase: 'transition', gameIndex: 3 };
    t.h.host({ type: 'show.introduceGame' });
    expect(t.h.state.phase).toBe('actTitle');
    expect(t.tv().production.act.numeral).toBe('II');
  });

  it('host desk: one primary action follows the running order', () => {
    const t = registered();
    const primary = () => t.host().production.primary;
    expect(primary().action).toEqual({ type: 'show.startTrailer' });
    t.h.host(primary().action);
    expect(primary().action).toEqual({ type: 'show.playTrailer' });
    t.h.host({ type: 'show.skipTrailer' });
    // The contestants run their own handovers: no primary action for the host until host-ready.
    expect(primary()).toBeNull();
    t.h.runIntros();
    expect(primary()).toMatchObject({ label: '🎤 Start my introduction', action: { type: 'show.startHostIntro' } });
    t.h.host(primary().action);
    t.h.tv({ type: 'tv.introCue', instance: t.h.instance, cue: 'applauseDone' });
    expect(primary().action).toEqual({ type: 'show.continueShow' });
    for (let i = 0; i < 30 && t.h.state.phase !== 'game'; i++) {
      // Phase 3: the Wheel of Chaos before Game 1 — everyone spins on their phone, then the host seals it.
      if (t.h.state.phase === 'wheel' && t.h.state.social!.chaos!.wheel!.stage === 'spinning') for (const id of [t.a, t.b, t.d]) t.phone(id, { type: 'spin' });
      t.h.host(primary().action);
    }
    expect(t.h.state).toMatchObject({ phase: 'game', gameIndex: 0 });
    expect(t.h.state.social!.rules.map((r) => r.title)).toEqual(['LEFT HAND ONLY']);
  });
});

describe('Statistics (genuine, exactly once, undo-safe)', () => {
  it('records buzzes and graded answers in Game 1; undo removes them with the judgement', () => {
    const t = atGame(0);
    const g = () => t.h.hostGame();
    t.h.next(); // stage intro → first question
    const qid = g().question.id;
    t.h.game({ type: 'startQuestion', qid });
    t.h.player(t.a, { type: 'buzz', qid });
    t.h.game({ type: 'judge', qid, correct: false });
    expect(t.h.state.production!.events.map((e) => e.kind)).toEqual(['buzz', 'incorrect']);
    t.h.host({ type: 'show.undo', rev: t.h.state.rev });
    expect(t.h.state.production!.events.map((e) => e.kind)).toEqual(['buzz']);
    t.h.game({ type: 'judge', qid, correct: true });
    expect(accuracy(t.h.state)[t.a]).toEqual({ correct: 1, attempted: 1 });
  });
});

describe('Discretionary points (Phase 2 §9.1)', () => {
  it('championship only: never round scores, round winners or privileges; TV + targeted phone moment; default reason', () => {
    const t = atGame(OOO);
    t.social({ type: 'adjustPoints', contestantId: t.b, amount: 20, requestId: 'r1' });
    expect(() => t.social({ type: 'adjustPoints', contestantId: t.b, amount: 20, requestId: 'r1' })).toThrow(/Already/);
    expect(() => t.social({ type: 'adjustPoints', contestantId: t.b, amount: 1.5 })).toThrow(/whole number/);
    expect(() => t.social({ type: 'adjustPoints', contestantId: t.b, amount: 0 })).toThrow(/whole number/);
    expect(totals(t.h.state)[t.b]).toBe(20);
    expect(t.h.state.ledger).toHaveLength(0);
    expect(t.tv().social.overlay).toMatchObject({ kind: 'pointsAdjust', data: { amount: 20, reason: 'Because the host said so', name: 'K-Dawg' } });
    expect(JSON.stringify(t.tv().social.overlay)).not.toMatch(/total/i);
    expect(t.pv(t.b).social.moment).toMatchObject({ kind: 'pointsAdjust', amount: 20 });
    expect(t.pv(t.a).social.moment).toBeNull(); // targeted
    // Host experience amendment (10 Dec): the announcement holds; the game controls wait until the TV is cleared.
    expect(() => t.h.game({ type: 'start', sid: t.h.hostGame().set.id })).toThrow(/Clear TV/);
    t.h.clearTv();
    // Play Out of Order with nobody scoring: the +20 must not make Keisha the round winner.
    for (let i = 0; i < 5; i++) {
      t.h.game({ type: 'start', sid: t.h.hostGame().set.id });
      t.h.advance(70_000); // timeout → automatic reveal
      t.h.game({ type: 'next', from: i });
    }
    t.h.host({ type: 'show.finishGame' });
    const round = t.h.state.social!.rounds.at(-1)!;
    expect(round.scores.find((x) => x.id === t.b)!.score).toBeLessThan(20);
    t.social({ type: 'adjustPoints', contestantId: t.b, amount: -20, reason: 'Reversed' });
    expect(t.h.view({ role: 'host' }).production.split[t.b]).toEqual({ game: round.scores.find((x) => x.id === t.b)!.score, adjust: 0 });
  });
});

describe('Scheduled leaderboards with real history (Phase 2 §6)', () => {
  it('due after Game 3; replays genuine chronological deltas; second reveal starts at the checkpoint; never on phones', () => {
    const t = atGame(OOO);
    const push = (cid: string, points: number, at: number) => t.h.state.ledger.push({ key: `k${at}`, contestantId: cid, points, gameId: 'big-fat-quiz', reason: '', at });
    push(t.a, 10, 100);
    push(t.b, 30, 200);
    push(t.d, -5, 300);
    t.h.state = { ...t.h.state, phase: 'roundEnd', game: null };
    t.h.state.social!.rounds.push({ gameIndex: OOO, gameId: 'out-of-order', title: 'Out of Order', scores: [], winners: [], allZero: true, ruleMaker: null, stage: 'celebrate', drawAt: null, at: 0, privilegeId: null });
    t.h.host({ type: 'show.endRound' });
    expect(t.host().production.primary.action).toEqual({ type: 'show.leaderboard' });
    expect(JSON.stringify(t.tv())).not.toContain('"frames"');
    t.h.host({ type: 'show.leaderboard' });
    const o = t.tv().social.overlay;
    expect(o.kind).toBe('leaderboard');
    expect(o.data.frames.at(-1).totals).toEqual({ [t.a]: 10, [t.b]: 30, [t.d]: -5 });
    expect(o.data.rows.map((r: { name: string; rank: number }) => [r.name, r.rank])).toEqual([['K-Dawg', 1], ['Lisey', 2], ['Kiki', 3]]);
    for (const id of [t.a, t.b, t.d]) expect(JSON.stringify(t.pv(id))).not.toContain('"frames"');
    const cut = t.h.state.production!.checkpoints[0].at;
    push(t.a, 50, cut + 10);
    const second = leaderboardHistory(t.h.state, cut, cut + 100);
    expect(second.start).toEqual({ [t.a]: 10, [t.b]: 30, [t.d]: -5 });
    expect(second.frames).toHaveLength(1);
    expect(() => t.h.host({ type: 'show.leaderboard' })).toThrow(/No scheduled/);
  });
});

describe('Forfeits and Diplomatic Immunity on the phone (Phase 2 §4.4)', () => {
  it('offender sees BUSTED once the TV shows it; redeems once on their own phone; host clears others', () => {
    const t = registered();
    const h = harness({}, { rehearsal: true });
    void h;
    t.h.openShow();
    t.h.host({ type: 'show.houseRules' });
    t.h.host({ type: 'show.announceFirstRule' });
    t.social({ type: 'dismissOverlay', overlayId: t.h.state.social!.overlays[0].id });
    // Grant one immunity via a live designation.
    t.h.state.ledger.push({ key: `big-fat-quiz:typed-3:${t.a}`, contestantId: t.a, points: 10, gameId: 'big-fat-quiz', reason: '', at: 0 });
    t.social({ type: 'sfx', cue: 'applause' });
    expect(t.pv(t.a).social.immunity).toBe(1);
    expect(t.pv(t.a).social.moment).toMatchObject({ kind: 'immunityUnlocked' });
    expect(t.pv(t.b).social.moment).toBeNull(); // own balance/unlock only
    t.h.advance(16_000); // the first shield of the night plays its ~15 s how-to
    const rule = t.h.state.social!.rules[0].id;
    t.social({ type: 'ruleBreak', offenderId: t.a, ruleId: rule, requestId: 'x1' });
    expect(t.pv(t.a).social.moment).toMatchObject({ kind: 'ruleBreak', targetId: t.a, title: 'LEFT HAND ONLY' });
    expect(t.pv(t.b).social.moment).toMatchObject({ kind: 'ruleBreak', targetId: t.a }); // others see offender + rule
    const f = t.pv(t.a).social.forfeits;
    expect(f).toHaveLength(1);
    expect(() => t.phone(t.b, { type: 'redeemImmunity', kind: 'rule', id: f[0].id })).toThrow(/not yours/);
    t.phone(t.a, { type: 'redeemImmunity', kind: 'rule', id: f[0].id });
    expect(() => t.phone(t.a, { type: 'redeemImmunity', kind: 'rule', id: f[0].id })).toThrow(/already used/);
    expect(t.pv(t.a).social).toMatchObject({ immunity: 0, forfeits: [] });
    expect(t.h.state.social!.incidents[0]).toMatchObject({ waived: true, voided: false, forfeit: 'waived' });
    t.h.clearTv(5000); // the Host clears RULE BREAK! and then IMMUNITY INVOKED (both held)
    t.social({ type: 'headmaster', loserId: t.d, requestId: 'h1' });
    const hm = t.pv(t.d).social.forfeits[0];
    expect(hm.kind).toBe('headmaster');
    expect(() => t.phone(t.d, { type: 'redeemImmunity', kind: 'headmaster', id: hm.id })).toThrow(/Headmaster detentions/); // Director's Cut: no powers on the Headmaster Rule
    t.social({ type: 'clearForfeit', kind: 'headmaster', id: hm.id });
    expect(t.pv(t.d).social.forfeits).toEqual([]);
  });
});

describe('Awards from genuine statistics (Phase 2 §7)', () => {
  function base(): ShowState {
    const t = registered();
    t.h.openShow();
    return t.h.state;
  }
  it('computes all eight from real data; joint winners; host eligible for offences; skips with no activity', () => {
    const s = base();
    const soc = s.social!;
    const inc = (offenderId: string, i: number) => ({ id: `i${i}`, offenderId, offenderName: '', ruleId: 'r', ruleTitle: 'R', ruleText: '', at: i, gameIndex: 0, phase: 'game', voided: false, waived: false });
    soc.incidents = [inc('host', 1), inc('host', 2), inc('alise', 3), inc('alise', 4), { ...inc('keira', 5), voided: true }];
    soc.headmaster = [{ id: 'h1', loserId: 'keira', loserName: '', at: 1, gameIndex: 0, voided: false }];
    soc.rounds = [
      { gameIndex: 0, gameId: 'big-fat-quiz', title: '', scores: [{ id: 'alise', name: '', colour: '', score: 10, guest: false }, { id: 'keisha', name: '', colour: '', score: 0, guest: false }, { id: 'keira', name: '', colour: '', score: 5, guest: false }], winners: ['alise'], allZero: false, ruleMaker: 'alise', stage: 'rule', drawAt: null, at: 0, privilegeId: null },
      { gameIndex: 1, gameId: 'bullshit-or-britain', title: '', scores: [{ id: 'alise', name: '', colour: '', score: 0, guest: false }, { id: 'keisha', name: '', colour: '', score: 0, guest: false }, { id: 'keira', name: '', colour: '', score: 5, guest: false }], winners: ['keira'], allZero: false, ruleMaker: 'keira', stage: 'rule', drawAt: null, at: 0, privilegeId: null },
      { gameIndex: 7, gameId: 'specialist-round', title: '', scores: [{ id: 'alise', name: '', colour: '', score: 70, guest: false }, { id: 'keisha', name: '', colour: '', score: 5, guest: false }, { id: 'keira', name: '', colour: '', score: 0, guest: false }, { id: 'guest', name: 'Arron', colour: 'tangerine', score: 260, guest: true }], winners: ['guest'], allZero: false, ruleMaker: 'guest', stage: 'rule', drawAt: null, at: 0, privilegeId: null },
    ];
    s.ledger = [
      { key: 'b1', contestantId: 'keisha', points: 12, gameId: 'blind-bet', reason: '', at: 1 },
      { key: 'b2', contestantId: 'keira', points: -9, gameId: 'blind-bet', reason: '', at: 2 },
      { key: 'b3', contestantId: 'keira', points: -4, gameId: 'blind-bet', reason: '', at: 3 },
      // Specialist Subjects: performance counts; predictions and beat-the-Host bonuses don't (final gameplay 12 Dec).
      { key: 'specialist-round:alise:q1', contestantId: 'alise', points: 30, gameId: 'specialist-round', reason: '', at: 4 },
      { key: 'specialist-round:keisha:q1', contestantId: 'keisha', points: 25, gameId: 'specialist-round', reason: '', at: 5 },
      { key: 'specialist-round:alise:predict:keisha', contestantId: 'keisha', points: 20, gameId: 'specialist-round', reason: '', at: 6 },
      { key: 'specialist-round:bth:keisha', contestantId: 'keisha', points: 20, gameId: 'specialist-round', reason: '', at: 7 },
    ];
    s.production!.events = [
      { key: 'e1', gameId: 'big-fat-quiz', gameIndex: 0, contestantId: 'alise', kind: 'correct', at: 1 },
      { key: 'e2', gameId: 'big-fat-quiz', gameIndex: 0, contestantId: 'alise', kind: 'incorrect', at: 2 },
      { key: 'e3', gameId: 'big-fat-quiz', gameIndex: 0, contestantId: 'keisha', kind: 'correct', at: 3 },
      { key: 'e4', gameId: 'out-of-order', gameIndex: 2, contestantId: 'keira', kind: 'correct', at: 4 }, // not comparable
    ];
    const { list, skipped } = computeAwards(s, wholeShow);
    const by = (id: string) => list.find((x) => x.id === id)!;
    expect(by('most-wanted').winners.map((w) => w.id).sort()).toEqual(['alise', 'host']); // joint; voided excluded
    expect(by('most-wanted').stat).toBe('2 House Rule offences');
    expect(by('most-wanted').title).toBe('Most Wanted');
    expect(by('worst-student').winners.map((w) => w.id)).toEqual(['keira']);
    expect(by('sniper').winners.map((w) => w.id)).toEqual(['keisha']); // 1/1 beats 1/2; Keira has no graded answers
    expect(by('mastermind').winners).toEqual([expect.objectContaining({ id: 'alise' })]); // performance only; the Host is never eligible
    // Phase 3: High Roller and Financial Ruin are no longer ceremony awards.
    expect(list.map((x) => x.id)).not.toContain('high-roller');
    expect(list.map((x) => x.id)).not.toContain('financial-ruin');
    // Producer, 9 Dec: The Wooden Spoon is gone, however the rounds went.
    expect([...list, ...skipped].map((x) => x.id)).not.toContain('wooden-spoon');
    expect(skipped.map((x) => x.id)).toEqual(['bonnie-clyde', 'above-the-law', 'biggest-snitch', 'serial-accuser']);
    // Exactly these eight (the Director's Cut nine minus The Wooden Spoon).
    expect([...list, ...skipped].map((x) => x.id).sort()).toEqual(['above-the-law', 'biggest-snitch', 'bonnie-clyde', 'mastermind', 'most-wanted', 'serial-accuser', 'sniper', 'worst-student']);
  });

  it('finale: retrospective → TV trailer report → podium hidden until each reveal; ties resolved only by reordering', () => {
    const t = registered();
    t.h.openShow();
    t.h.state.ledger.push({ key: 'x1', contestantId: t.a, points: 40, gameId: 'big-fat-quiz', reason: '', at: 1 }, { key: 'x2', contestantId: t.b, points: 40, gameId: 'big-fat-quiz', reason: '', at: 2 });
    t.h.state.social!.headmaster.push({ id: 'h1', loserId: t.d, loserName: 'Kiki', at: 1, gameIndex: 0, voided: false });
    t.h.state = { ...t.h.state, phase: 'transition', gameIndex: lineupIndex('finish-that-lyric') + 1 }; // past the last lineup entry (06B, off)
    t.h.host({ type: 'show.startAwards' });
    expect(() => t.h.host({ type: 'show.startFinale' })).toThrow(/Finish the awards/);
    while (true) {
      t.h.host({ type: 'show.revealAward' });
      if (t.h.state.production!.awards!.index + 1 >= t.h.state.production!.awards!.list.length) break;
      t.h.host({ type: 'show.nextAward' });
    }
    t.h.host({ type: 'show.startFinale' });
    const f = t.h.state.production!.finale!;
    // Director's Cut: exactly ten locked statistics, in order; zero is a real value (never substituted).
    expect(f.retro.map((r) => r.id)).toEqual(['rounds', 'challenges', 'correct', 'buzzes', 'offences', 'detentions', 'accusations', 'bounties', 'powers', 'duration']);
    expect(f.retro.find((r) => r.id === 'detentions')).toMatchObject({ value: '1' });
    expect(f.retro.find((r) => r.id === 'rounds')).toMatchObject({ value: '0' });
    // No standings: names appear only in the genuine per-person comparison splits (never points).
    expect(JSON.stringify(f.retro.map(({ split, people, ...r }) => (void split, void people, r)))).not.toMatch(/Kiki|Lisey|K-Dawg|alise|keisha|keira/);
    expect(f.retro.find((r) => r.id === 'detentions')!.split!.map((x) => [x.name, x.value])).toEqual([['Lisey', 0], ['K-Dawg', 0], ['Kiki', 1]]);
    expect(t.host().production.ties).toMatch(/tied for 1st/);
    expect(() => t.h.host({ type: 'show.tiebreak', order: [t.d, t.a, t.b] })).toThrow(/same score/);
    t.h.host({ type: 'show.tiebreak', order: [t.b, t.a, t.d] });
    // 12 Dec: Night in Numbers holds for the Host (no trailer); then the narrated introduction.
    expect(() => t.h.host({ type: 'show.finaleStep', step: 'intro' })).toThrow(/Still playing/);
    t.h.advance(f.holdUntil! - t.h.now + 1);
    t.h.host({ type: 'show.finaleStep', step: 'intro' });
    expect(t.h.state.production!.finale!.step).toBe('intro');
    expect(t.tv().production.finale.podium).toEqual([null, null, null]);
    t.h.host({ type: 'show.finaleStep', step: 'third', force: true });
    expect(t.tv().production.finale.podium.map((p: { name: string } | null) => p?.name ?? null)).toEqual([null, null, 'Kiki']);
    expect(() => t.h.host({ type: 'show.tiebreak', order: null })).toThrow(/already been revealed/);
    t.h.host({ type: 'show.finaleStep', step: 'champion', force: true });
    expect(t.tv().production.finale.podium.map((p: { name: string; rank: number }) => [p.name, p.rank])).toEqual([['K-Dawg', 1], ['Lisey', 2], ['Kiki', 3]]);
    expect(computePodium(t.h.state, null).map((p) => p.rank)).toEqual([1, 1, 3]); // unresolved = joint
    t.h.host({ type: 'show.finaleStep', step: 'standings', force: true });
    t.h.host({ type: 'show.credits' });
    expect(t.tv().production.credits.contestants.map((c: { name: string }) => c.name)).toEqual(['Lisey', 'K-Dawg', 'Kiki']);
  });
});

describe('Round reveal and privilege timing', () => {
  it('privilege only after the reveal (and spin); replay never re-grants', () => {
    const t = atGame(NTT);
    const r = () => t.h.state.social!.rounds.at(-1)!;
    t.h.state.ledger.push({ key: 'name-that-tune:x', contestantId: t.a, points: 10, gameId: 'name-that-tune', reason: '', at: 1 });
    for (let i = 0; i < 23; i++) { // Name That Tune has 23 tracks (final pass)
      t.h.game({ type: 'unsolved', index: i });
      t.h.game({ type: 'next', index: i });
    }
    t.h.host({ type: 'show.finishGame' });
    expect(r().stage).toBe('holding');
    expect(t.pv(t.a).social.privilege).toBeNull();
    t.h.host({ type: 'show.revealRound' });
    t.h.host({ type: 'show.roundRule' });
    t.h.host({ type: 'show.replayRound' });
    t.h.host({ type: 'show.roundRule' });
    expect(t.h.state.social!.privileges).toHaveLength(1);
    expect(t.pv(t.a).social.privilege).toMatchObject({ status: 'open' });
  });
});

describe('Phase 2.1 contestant-led opening ceremony', () => {
  const cue = (t: ReturnType<typeof registered>, c: 'reveal' | 'applauseDone', instance = t.h.instance) => t.h.tv({ type: 'tv.introCue', instance, cue: c });
  const handover = (t: ReturnType<typeof registered>, cid: string, instance = t.h.instance) => t.h.ceremony(cid, { type: 'handover', instance });
  const started = () => {
    const t = registered();
    t.h.host({ type: 'show.startTrailer' });
    t.h.host({ type: 'show.playTrailer' });
    t.h.tv({ type: 'tv.mediaEnded', slot: 'openingTrailer', startedAt: t.h.state.social!.trailerAt! });
    return t;
  };

  it('runs Alise → Keisha → Keira → host-ready with no host action; only the active contestant, only once live', () => {
    const t = started();
    // No premature handover: not live yet, not her turn, wrong instance.
    expect(() => handover(t, t.a)).toThrow(/finished on the telly/);
    expect(() => handover(t, t.b)).toThrow(/isn’t your turn/);
    cue(t, 'reveal');
    expect(() => cue(t, 'reveal')).toThrow(/Already/);
    cue(t, 'applauseDone');
    expect(t.pv(t.a).ceremony).toMatchObject({ mine: true, step: 'live', number: 1, activeName: 'Lisey' });
    expect(t.pv(t.b).ceremony).toMatchObject({ mine: false, step: 'live', myNumber: 2 });
    expect(() => handover(t, t.a, t.h.instance - 1)).toThrow(/out of date/);
    handover(t, t.a);
    // Duplicate tap / retry after success never skips Keisha.
    expect(() => handover(t, t.a)).toThrow(/already handed over/);
    expect(() => handover(t, t.a, t.h.instance)).toThrow(/already handed over/);
    expect(t.h.state.production!.ceremony).toMatchObject({ index: 1, step: 'playing' });
    expect(t.pv(t.a).ceremony).toMatchObject({ done: true, mine: false });
    // Keisha isn't revealed to phones until the TV reaches her name.
    expect(JSON.stringify(t.pv(t.a))).not.toContain('K-Dawg');
    expect(JSON.stringify(t.host())).not.toContain('K-Dawg');
    // A stale TV report for Alise's instance is refused.
    expect(() => cue(t, 'applauseDone', t.h.instance - 1)).toThrow(/Stale/);
    cue(t, 'applauseDone'); // applause end implies the reveal
    expect(t.pv(t.d).ceremony).toMatchObject({ activeName: 'K-Dawg', step: 'live' });
    handover(t, t.b);
    cue(t, 'reveal');
    cue(t, 'applauseDone');
    handover(t, t.d);
    expect(t.h.state.production!.ceremony).toMatchObject({ index: 3, step: 'hostReady' });
    expect(t.tv().production.ceremony).toMatchObject({ step: 'hostReady', person: null });
    expect(t.pv(t.a).ceremony).toMatchObject({ step: 'hostReady', revealed: false, activeName: null });
    // Only the host starts his own introduction (twice from two devices = once).
    expect(t.host().production.primary).toMatchObject({ testid: 'host-start-my-intro' });
    t.h.host({ type: 'show.startHostIntro' });
    const inst = t.h.instance;
    expect(() => t.h.host({ type: 'show.startHostIntro' })).toThrow(/already started/);
    expect(t.h.instance).toBe(inst);
    expect(t.tv().production.ceremony.person.actualName).toBeUndefined();
    expect(t.tv().production.ceremony).toMatchObject({ number: null, person: { isHost: true, theme: 'Calculated Chaos', icks: ['Men wearing flip-flops', 'People running for buses'] }, cues: { reveal: 83, applause: 18 } });
    expect(() => t.h.host({ type: 'show.continueShow' })).toThrow(/still playing/);
    cue(t, 'reveal');
    cue(t, 'applauseDone');
    expect(t.h.state.production!.ceremony!.step).toBe('hold');
    t.h.host({ type: 'show.continueShow' });
    expect(t.h.state.phase).toBe('hostEntrance');
    expect(t.h.state.production!.introsDone).toBe(true);
    // No scoring, rules or registration side effects.
    expect(t.h.state.ledger).toEqual([]);
    expect(t.h.state.social!.rules).toEqual([]);
    expect(t.h.state.contestants.every((c) => c.profileAt)).toBe(true);
  });

  it('TV card details: theme, representation and Biggest Ick from config; phones never get another person’s card', () => {
    const t = started();
    // Production acceptance, 10 Dec: the card shows the actual name AND the chosen nickname.
    expect(t.tv().production.ceremony.person).toMatchObject({ name: 'Lisey', actualName: 'Alise', representing: 'The Reading Rastas', theme: 'Expensive Chaos', icks: [expect.stringContaining('Weaponised incompetence')] });
    // Introductions are a surprise: no phone ever gets card details, not even its own.
    expect(t.pv(t.a).profile.card).toBeNull();
    expect(JSON.stringify(t.pv(t.a))).not.toContain('Expensive Chaos');
    expect(JSON.stringify(t.pv(t.b))).not.toContain('Expensive Chaos');
    expect(JSON.stringify(t.pv(t.b))).not.toContain('Weaponised');
    expect(JSON.stringify(t.host())).not.toContain('Lisey');
  });

  it('host recovery: End applause, Replay (invalidates older taps), Hand over for a dead phone', () => {
    const t = started();
    const i1 = t.h.instance;
    t.h.host({ type: 'show.introEndApplause', instance: i1 });
    expect(t.h.state.production!.ceremony).toMatchObject({ step: 'live', index: 0 });
    // Replay restarts Alise from blackout; her old button is stale.
    t.h.host({ type: 'show.replayIntro', instance: i1 });
    expect(t.h.state.production!.ceremony).toMatchObject({ step: 'playing', index: 0, revealedAt: null });
    expect(() => handover(t, t.a, i1)).toThrow();
    // A host override aimed at an older instance (second device) is refused.
    expect(() => t.h.host({ type: 'show.nextIntro', instance: i1 })).toThrow(/moved on/);
    cue(t, 'applauseDone');
    // Alise's phone died: the host hands over for her.
    t.h.host({ type: 'show.nextIntro', instance: t.h.instance });
    expect(t.h.state.production!.ceremony).toMatchObject({ index: 1, step: 'playing', done: ['alise'] });
    t.h.host({ type: 'show.nextIntro', instance: t.h.instance });
    t.h.host({ type: 'show.nextIntro', instance: t.h.instance });
    expect(t.h.state.production!.ceremony!.step).toBe('hostReady');
    expect(() => t.h.host({ type: 'show.nextIntro', instance: t.h.instance })).toThrow(/Everyone/);
    expect(() => t.h.host({ type: 'show.replayIntro' })).toThrow(/start your introduction/);
    t.h.host({ type: 'show.startHostIntro' });
    t.h.host({ type: 'show.introEndApplause', instance: t.h.instance });
    t.h.host({ type: 'show.replayIntro', instance: t.h.instance });
    expect(t.h.state.production!.ceremony).toMatchObject({ index: 3, step: 'playing' });
  });

  it('the persisted ceremony survives a save/restore (reconnect resumes the same step and instance)', () => {
    const t = started();
    cue(t, 'applauseDone');
    const saved = JSON.parse(JSON.stringify(t.h.state)) as ShowState;
    t.h.state = saved;
    expect(t.pv(t.a).ceremony).toMatchObject({ mine: true, step: 'live', instance: 1 });
    handover(t, t.a);
    expect(t.h.state.production!.ceremony!.index).toBe(1);
  });

  it('intro reactions: only the others, only once revealed, rate-limited, reset per person, no score effect', () => {
    const t = started();
    const react = (cid: string, kind = 'heart', instance = t.h.instance) => t.h.ceremony(cid, { type: 'react', instance, kind });
    const before = JSON.stringify(t.h.state.ledger) + JSON.stringify(t.h.state.production!.adjustments);
    // Black screen / narration: no buttons, refused.
    expect(t.pv(t.b).ceremony!.canReact).toBe(false);
    expect(() => react(t.b)).toThrow(/once the card is revealed/);
    cue(t, 'reveal');
    expect(t.pv(t.b).ceremony!.canReact).toBe(true);
    expect(t.pv(t.a).ceremony!.canReact).toBe(false); // not to your own intro
    expect(() => react(t.a)).toThrow(/once the card is revealed/);
    react(t.b, 'heart');
    expect(() => react(t.b, 'confetti')).toThrow(/Slow down/);
    react(t.d, 'confetti'); // a different phone is not rate-limited by Keisha's tap
    t.h.advance(500);
    expect(() => react(t.b, 'confetti')).toThrow(/Slow down/); // one-second cooldown per phone
    t.h.advance(600);
    react(t.b, 'confetti');
    t.h.advance(1100);
    for (const k of ['fire', 'laugh', 'balloon']) expect(() => react(t.b, k)).toThrow(/Unknown reaction/);
    expect(() => react(t.b, 'heart', t.h.instance - 1)).toThrow(/Stale/);
    const tv = t.h.view({ role: 'tv' }) as { production: { ceremony: { reactions: { cid: string; kind: string }[] } } };
    expect(tv.production.ceremony.reactions.map((r) => [r.cid, r.kind])).toEqual([[t.b, 'heart'], [t.d, 'confetti'], [t.b, 'confetti']]);
    // Live speech: still open; the next person starts with a clean slate.
    cue(t, 'applauseDone');
    t.h.advance(1100);
    react(t.d, 'clap');
    handover(t, t.a);
    expect(t.h.state.production!.ceremony!.reactions ?? []).toEqual([]);
    expect(t.pv(t.a).ceremony!.canReact).toBe(false); // Keisha's card isn't revealed yet
    expect(JSON.stringify(t.h.state.ledger) + JSON.stringify(t.h.state.production!.adjustments)).toBe(before);
    // Not during the host's own entrance: contestant intros only.
    cue(t, 'applauseDone');
    handover(t, t.b);
    cue(t, 'applauseDone');
    handover(t, t.d);
    t.h.host({ type: 'show.startHostIntro' });
    cue(t, 'reveal');
    for (const id of [t.a, t.b, t.d]) expect(t.pv(id).ceremony!.canReact).toBe(false);
    expect(() => react(t.a)).toThrow(/once the card is revealed/);
  });
});

describe('Desk: a held moment on the TV is the main button (never looks frozen)', () => {
  it('after LEFT HAND ONLY the primary action clears the proclamation; the next step stays underneath', () => {
    const t = registered();
    t.h.openShow();
    t.h.host({ type: 'show.houseRules' });
    t.h.host({ type: 'show.announceFirstRule' });
    const d = t.host().production;
    expect(d.primary).toMatchObject({ testid: 'host-overlay-continue', action: { type: 'social', action: { type: 'dismissOverlay' } } });
    expect(d.secondary[0]).toMatchObject({ testid: 'host-disciplinary-powers-after' });
    t.h.host(d.primary.action);
    expect(t.host().production.primary).toMatchObject({ testid: 'host-disciplinary-powers' });
    // The explainer holds on the TV at the Host's pace; the main button goes straight on to the wheel
    // (production acceptance, 10 Dec — no "clear the TV" back to the House Rules screen).
    t.h.host({ type: 'show.disciplinaryPowers' });
    const d2 = t.host().production;
    expect(d2.primary).toMatchObject({ testid: 'host-wheel' });
    t.h.host(d2.primary.action);
    expect(t.h.state.phase).toBe('wheel');
    expect(t.h.state.social!.overlays.some((o) => o.kind === 'cardsIntro')).toBe(false);
  });
});
