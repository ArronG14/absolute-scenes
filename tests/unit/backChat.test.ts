import fs from 'node:fs';
import { lineupIndex } from '../../src/config/show';
import { describe, expect, it } from 'vitest';
import { bcContent, harness, TEST_FAMILY } from './helpers';
import { buildSchedule, canHear, type BcState } from '../../src/engine/games/backChat/engine';
import { encodeWav, parseWav, processRecording, reverseAudio } from '../../src/shared/wav';
import { championshipTotals } from '../../src/engine/production';
import { totals } from '../../src/engine/show';

/** Phase 3.1 — Game 09 Back Chat (docs/15-phase-3-1.md). */

const BC = lineupIndex('back-chat');
const IDS = ['alise', 'keisha', 'keira'];

function rng(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function game(opts: { seed?: number; rehearsal?: boolean; family?: string[] | null } = {}) {
  const h = harness({}, { random: rng(opts.seed ?? 7), rehearsal: opts.rehearsal, family: opts.family });
  const [a, b, d] = h.startAt(BC);
  const st = () => h.state.game as BcState;
  const t = () => st().turn;
  const g = (action: Record<string, unknown>) => h.game({ turn: t().index, ...action } as never);
  const p = (cid: string, action: Record<string, unknown>) => h.player(cid, { turn: t().index, ...action } as never);
  const guesser = () => st().slots[t().index].guesserId;
  const others = () => IDS.filter((x) => x !== guesser());
  const clip = (n: string) => ({ clipId: `clip-${n}-${t().index}`, durationMs: 1400 });
  /** Runs a turn up to the reveal: champion = host or a contestant; both bettors act. */
  const toReveal = (opts2: { champion?: string; bets?: [string, string, number][] } = {}) => {
    const champion = opts2.champion ?? others()[0];
    p(guesser(), { type: 'chooseChampion', championId: champion });
    g({ type: 'seatReady' });
    if (champion === 'host') g({ type: 'recorded', ...clip('o') });
    else p(champion, { type: 'recorded', ...clip('o') });
    p(guesser(), { type: 'submitImitation', ...clip('i') });
    for (const [who, prediction, stake] of opts2.bets ?? []) p(who, { type: 'bet', prediction, stake });
    for (const who of others()) if (st().turn.betting!.bets[who].status === 'deciding') p(who, { type: 'skipBet' });
    p(guesser(), { type: 'ready' });
    g({ type: 'playReveal' });
  };
  return { h, a, b, d, st, t, g, p, guesser, others, toReveal };
}

describe('Back Chat — schedule', () => {
  it('twelve unique names, four turns each, one easy/medium/hard/family per contestant, family names in three different cycles', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { order, slots } = buildSchedule(bcContent, IDS, TEST_FAMILY, rng(seed));
      expect(slots).toHaveLength(12);
      expect(new Set(slots.map((x) => x.name)).size).toBe(12);
      for (const id of IDS) {
        const mine = slots.filter((x) => x.guesserId === id);
        expect(mine).toHaveLength(4);
        expect(mine.map((x) => x.tier).sort()).toEqual(['easy', 'family', 'hard', 'medium']);
        expect(mine.reduce((s, x) => s + x.points, 0)).toBe(50); // the maximum individual round score
      }
      // Order: the starting order cycled four times.
      slots.forEach((x, i) => expect(x.guesserId).toBe(order[i % 3]));
      const famCycles = slots.filter((x) => x.tier === 'family').map((x) => Math.floor(x.index / 3));
      expect(new Set(famCycles).size).toBe(3);
      expect(slots.filter((x) => x.tier === 'family').map((x) => x.points)).toEqual([20, 20, 20]);
    }
  });

  it('randomises the order, the names and the family cycles', () => {
    const a = buildSchedule(bcContent, IDS, TEST_FAMILY, rng(1));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) seen.add(JSON.stringify(buildSchedule(bcContent, IDS, TEST_FAMILY, rng(seed)).slots.map((x) => x.name)));
    expect(seen.size).toBeGreaterThan(40);
    expect(a.order.sort()).toEqual([...IDS].sort());
  });

  it('live uses the private family names; rehearsal always uses stand-ins', () => {
    expect(game().st().slots.filter((x) => x.tier === 'family').map((x) => x.name).sort()).toEqual([...TEST_FAMILY].sort());
    const reh = game({ rehearsal: true }).st();
    expect(reh.slots.filter((x) => x.tier === 'family').map((x) => x.name).sort()).toEqual([...bcContent.family.rehearsalStandIns].sort());
    expect(reh.usesStandIns).toBe(true);
    expect(game({ family: null }).st().usesStandIns).toBe(true);
  });
});

describe('Back Chat — a turn', () => {
  it('champion choice (contestant or host, never themself), seat → secret only to the champion, recording, listen, one imitation', () => {
    const x = game();
    const gz = x.guesser();
    expect(() => x.p(gz, { type: 'chooseChampion', championId: gz })).toThrow(/someone else/);
    expect(() => x.p(x.others()[0], { type: 'chooseChampion', championId: 'host' })).toThrow(/not your turn/);
    x.p(gz, { type: 'chooseChampion', championId: x.others()[1] });
    const champ = x.others()[1];
    expect(x.t().stage).toBe('seat');
    // Nobody sees the name before the host confirms the seat.
    expect(JSON.stringify(x.h.view({ role: 'player', contestantId: champ }))).not.toContain(x.st().slots[0].name);
    x.g({ type: 'seatReady' });
    const champView = x.h.view({ role: 'player', contestantId: champ }).game;
    expect(champView.secret.name).toBe(x.st().slots[0].name);
    for (const v of [x.h.view({ role: 'tv' }), x.h.view({ role: 'player', contestantId: gz }), x.h.view({ role: 'player', contestantId: x.others()[0] })]) expect(JSON.stringify(v)).not.toContain(x.st().slots[0].name);
    expect(() => x.p(x.others()[0], { type: 'recorded', clipId: 'clip-zz-0', durationMs: 900 })).toThrow(/Only the champion/);
    x.p(champ, { type: 'recorded', clipId: 'clip-o-0', durationMs: 1200 });
    expect(x.t().stage).toBe('listen');
    expect(x.h.view({ role: 'player', contestantId: gz }).game.clips).toEqual({ original: null }); // nothing private on the guesser's phone
    // Producer's flow (9 Dec): the guesser plays it backwards out of the TV, as often as they like; only the guesser (or the host).
    expect(() => x.p(x.others()[0], { type: 'playBackwards' })).toThrow(/not your turn/);
    x.p(gz, { type: 'playBackwards' });
    expect(x.h.view({ role: 'tv' }).game.turn.tvPlay).toMatchObject({ kind: 'play', clip: 'originalRev', clipId: 'clip-o-0' });
    x.p(gz, { type: 'playBackwards' });
    x.g({ type: 'playBackwards' });
    expect(x.t().tvPlay!.seq).toBe(3);
    x.p(gz, { type: 'submitImitation', clipId: 'clip-i-0', durationMs: 1300 });
    expect(x.t().tvPlay!.kind).toBe('stop'); // the attempt stops any backwards playback
    expect(x.t().guesserReady).toBe(true); // already in the seat: no separate "ready" step
    expect(() => x.p(gz, { type: 'playBackwards' })).toThrow(/already recorded/);
    expect(() => x.p(gz, { type: 'submitImitation', clipId: 'clip-j-0', durationMs: 1300 })).toThrow(/already recorded/);
    expect(x.t().stage).toBe('betting');
    expect(x.t().betting!.deadline - x.t().betting!.openedAt).toBe(20_000);
  });

  it('ordinary correct = 10 round points; family correct = 20, revealed only by the verdict; incorrect = 0 and the original plays', () => {
    const x = game();
    const slots = x.st().slots;
    let famSeen = false;
    for (let i = 0; i < 12; i++) {
      const slot = slots[i];
      const before = JSON.stringify([x.h.view({ role: 'tv' }).game, ...IDS.map((id) => x.h.view({ role: 'player', contestantId: id }).game)]);
      // Before any verdict nothing tells anyone (but the champion) the name, let alone its value.
      expect(before).not.toContain(slot.name);
      expect(before).not.toMatch(/family/i);
      for (const v of [x.h.view({ role: 'tv' }), ...IDS.map((id) => x.h.view({ role: 'player', contestantId: id }))]) expect(JSON.stringify(v.game.turn)).not.toMatch(/"points"/);
      x.toReveal({ champion: i % 4 === 0 ? 'host' : undefined });
      const correct = i % 3 !== 2;
      const before2 = totals(x.h.state)[slot.guesserId] ?? 0;
      x.g({ type: 'verdict', correct });
      expect((totals(x.h.state)[slot.guesserId] ?? 0) - before2).toBe(correct ? slot.points : 0);
      const tv = x.h.view({ role: 'tv' }).game.turn;
      expect(tv.verdict).toMatchObject({ correct, name: slot.name, points: correct ? slot.points : 0 });
      if (correct && slot.tier === 'family') famSeen = true;
      if (!correct) expect(x.t().tvPlay).toMatchObject({ kind: 'play', clip: 'original' });
      x.g({ type: 'nextTurn' });
    }
    expect(famSeen).toBe(true);
    expect(x.st().complete).toBe(true);
  });

  it('no champion points; the host can be champion (records from the desk)', () => {
    const x = game();
    const champ = x.others()[0];
    x.toReveal({ champion: champ });
    x.g({ type: 'verdict', correct: true });
    expect(totals(x.h.state)[champ] ?? 0).toBe(0);
    x.g({ type: 'nextTurn' });
    x.p(x.guesser(), { type: 'chooseChampion', championId: 'host' });
    x.g({ type: 'seatReady' });
    expect(x.h.view({ role: 'host' }).game.answer).toBe(x.st().slots[1].name);
    x.g({ type: 'recorded', clipId: 'clip-host-1', durationMs: 1500 });
    expect(x.t().stage).toBe('listen');
  });
});

describe('Back Chat — betting', () => {
  it('both non-guessers (the champion included) bet 1–20 privately; settlement is championship-only, exactly once, and undoable', () => {
    const x = game();
    const [c1, c2] = x.others();
    x.p(x.guesser(), { type: 'chooseChampion', championId: c1 });
    x.g({ type: 'seatReady' });
    x.p(c1, { type: 'recorded', clipId: 'clip-o', durationMs: 1000 });
    x.p(x.guesser(), { type: 'submitImitation', clipId: 'clip-i', durationMs: 1000 });
    expect(() => x.p(x.guesser(), { type: 'bet', prediction: 'correct', stake: 5 })).toThrow(/own guess/);
    expect(() => x.p(c1, { type: 'bet', prediction: 'correct', stake: 21 })).toThrow(/1 to 20/);
    expect(() => x.p(c1, { type: 'bet', prediction: 'correct', stake: 2.5 })).toThrow(/whole number/);
    expect(() => x.p(c1, { type: 'bet', prediction: 'maybe', stake: 5 })).toThrow();
    x.p(c1, { type: 'bet', prediction: 'correct', stake: 20 });
    expect(() => x.p(c1, { type: 'bet', prediction: 'incorrect', stake: 3 })).toThrow(/already locked/);
    // Privacy before settlement: status only for the TV / guesser / other bettor.
    for (const v of [x.h.view({ role: 'tv' }), x.h.view({ role: 'player', contestantId: x.guesser() }), x.h.view({ role: 'player', contestantId: c2 })]) {
      expect(JSON.stringify(v.game)).not.toMatch(/"stake":20|"prediction":"correct"/);
      expect(v.game.turn.betting.status[c1]).toBe('locked');
    }
    expect(x.h.view({ role: 'player', contestantId: c1 }).game.myBet).toMatchObject({ prediction: 'correct', stake: 20 });
    x.p(c2, { type: 'bet', prediction: 'correct', stake: 7 });
    expect(x.t().betting!.closedAt).not.toBeNull(); // everyone resolved → closed early
    x.p(x.guesser(), { type: 'ready' });
    x.g({ type: 'playReveal' });
    const ledgerBefore = x.h.state.ledger.length;
    x.g({ type: 'verdict', correct: false });
    const champ = championshipTotals(x.h.state);
    expect(champ[c1]).toBe(-20);
    expect(champ[c2]).toBe(-7);
    expect(x.h.state.ledger.length).toBe(ledgerBefore); // round scores untouched (an incorrect guess, bets only)
    expect(x.h.state.production!.adjustments.filter((a) => a.id.includes('bet:'))).toHaveLength(2);
    // Undo the verdict: bets unsettled; re-judge correct: settled once, the other way.
    x.h.host({ type: 'show.undo', rev: x.h.state.rev });
    expect(x.h.state.production!.adjustments.filter((a) => a.id.includes('bet:'))).toHaveLength(0);
    x.g({ type: 'verdict', correct: true });
    expect(championshipTotals(x.h.state)[c1]).toBe(20);
    expect(() => x.g({ type: 'verdict', correct: true })).toThrow(/Already judged/);
    expect(x.h.state.production!.adjustments.filter((a) => a.id.includes('bet:'))).toHaveLength(2);
  });

  it('20-second authoritative deadline; an unfinished bet is no bet; skip; host close; negative totals allowed; no balance shown', () => {
    const x = game();
    const [c1, c2] = x.others();
    x.p(x.guesser(), { type: 'chooseChampion', championId: 'host' });
    x.g({ type: 'seatReady' });
    x.g({ type: 'recorded', clipId: 'clip-o', durationMs: 1000 });
    x.p(x.guesser(), { type: 'submitImitation', clipId: 'clip-i', durationMs: 1000 });
    expect(x.h.state.phase).toBe('game');
    x.p(c1, { type: 'skipBet' });
    x.h.advance(19_000);
    expect(x.t().betting!.closedAt).toBeNull();
    x.h.advance(1_100);
    expect(x.t().betting!.closedAt).not.toBeNull();
    expect(x.t().betting!.bets[c2].status).toBe('none');
    expect(() => x.p(c2, { type: 'bet', prediction: 'correct', stake: 5 })).toThrow(/closed/);
    x.p(x.guesser(), { type: 'ready' });
    x.g({ type: 'playReveal' });
    x.g({ type: 'verdict', correct: true });
    expect(x.h.state.production!.adjustments).toHaveLength(0);
    // Next turn: a losing bet takes a contestant below zero.
    x.g({ type: 'nextTurn' });
    x.toReveal({ bets: [[x.others()[0], 'correct', 13]] });
    x.g({ type: 'verdict', correct: false });
    expect(championshipTotals(x.h.state)[x.st().history.length ? x.others()[0] : '']).toBeLessThan(0);
    expect(JSON.stringify(x.h.view({ role: 'tv' }).game)).not.toMatch(/totals|championship/i);
    // Host recovery close.
    x.g({ type: 'nextTurn' });
    x.p(x.guesser(), { type: 'chooseChampion', championId: 'host' });
    x.g({ type: 'seatReady' });
    x.g({ type: 'recorded', clipId: 'clip-o2', durationMs: 1000 });
    x.p(x.guesser(), { type: 'submitImitation', clipId: 'clip-i2', durationMs: 1000 });
    x.g({ type: 'closeBetting' });
    expect(x.t().betting!.closedAt).not.toBeNull();
  });

  it('the reconstruction never reaches the TV before betting closes and the guesser is ready; verdict needs it played', () => {
    const x = game();
    x.p(x.guesser(), { type: 'chooseChampion', championId: 'host' });
    x.g({ type: 'seatReady' });
    x.g({ type: 'recorded', clipId: 'clip-o', durationMs: 1000 });
    x.p(x.guesser(), { type: 'submitImitation', clipId: 'clip-i', durationMs: 1000 });
    expect(() => x.g({ type: 'playReveal' })).toThrow(/still open/);
    expect(canHear(x.st(), { role: 'tv' }, 'clip-i', 'imitationRev')).toBe(false);
    expect(canHear(x.st(), { role: 'player', contestantId: x.guesser() }, 'clip-i', 'imitationRev')).toBe(false); // no private listening
    for (const o of x.others()) x.p(o, { type: 'skipBet' });
    expect(x.t().stage).toBe('reveal'); // bets in → straight back to the game screen for the host
    expect(() => x.g({ type: 'verdict', correct: true })).toThrow(/Play the reconstruction/);
    x.g({ type: 'playReveal' });
    expect(canHear(x.st(), { role: 'tv' }, 'clip-i', 'imitationRev')).toBe(true);
    expect(x.h.state.production && x.h.view({ role: 'tv' }).game.turn.tvPlay).toMatchObject({ kind: 'play', clip: 'imitationRev', clipId: 'clip-i' });
  });
});

describe('Back Chat — audio access, recovery, rehearsal', () => {
  it('canHear: the guesser never gets the original before the verdict; the champion only their original; others nothing', () => {
    const x = game();
    const [c1, c2] = x.others();
    x.p(x.guesser(), { type: 'chooseChampion', championId: c1 });
    x.g({ type: 'seatReady' });
    x.p(c1, { type: 'recorded', clipId: 'clip-o', durationMs: 1000 });
    const gz = { role: 'player' as const, contestantId: x.guesser() };
    expect(canHear(x.st(), gz, 'clip-o', 'original')).toBe(false);
    expect(canHear(x.st(), gz, 'clip-o', 'originalRev')).toBe(false); // it plays on the TV, not privately
    expect(canHear(x.st(), { role: 'tv' }, 'clip-o', 'originalRev')).toBe(true);
    expect(canHear(x.st(), { role: 'player', contestantId: c1 }, 'clip-o', 'original')).toBe(true);
    expect(canHear(x.st(), { role: 'player', contestantId: c1 }, 'clip-o', 'originalRev')).toBe(false);
    expect(canHear(x.st(), { role: 'player', contestantId: c2 }, 'clip-o', 'originalRev')).toBe(false);
    expect(canHear(x.st(), { role: 'tv' }, 'clip-o', 'original')).toBe(false);
    expect(canHear(x.st(), { role: 'host' }, 'clip-o', 'original')).toBe(true);
    expect(canHear(x.st(), { role: 'host' }, 'clip-OTHER', 'original')).toBe(false); // only the current turn's clips
  });

  it('skip voids bets (never settled) and awards nothing; re-record and reset imitation; stale turns refused', () => {
    const x = game();
    x.p(x.guesser(), { type: 'chooseChampion', championId: 'host' });
    x.g({ type: 'seatReady' });
    x.g({ type: 'recorded', clipId: 'clip-o', durationMs: 1000 });
    x.g({ type: 'rerecord' });
    expect(x.t().stage).toBe('record');
    x.g({ type: 'recorded', clipId: 'clip-o2', durationMs: 1000 });
    x.p(x.guesser(), { type: 'submitImitation', clipId: 'clip-i', durationMs: 1000 });
    x.p(x.others()[0], { type: 'bet', prediction: 'correct', stake: 10 });
    x.g({ type: 'resetImitation' });
    expect(x.t()).toMatchObject({ stage: 'listen', imitation: null, betting: null });
    x.p(x.guesser(), { type: 'submitImitation', clipId: 'clip-i2', durationMs: 1000 });
    x.p(x.others()[0], { type: 'bet', prediction: 'correct', stake: 10 });
    x.g({ type: 'skipTurn' });
    expect(x.t().stage).toBe('skipped');
    x.g({ type: 'nextTurn' });
    expect(x.h.state.production!.adjustments).toHaveLength(0);
    expect(x.h.state.ledger).toHaveLength(0);
    expect(x.st().history[0]).toMatchObject({ correct: null, points: 0 });
    expect(() => x.h.game({ type: 'seatReady', turn: 0 })).toThrow(/Stale/);
  });

  it('forged recordings: sim clip ids only in rehearsal; bad ids refused', () => {
    const live = game();
    live.p(live.guesser(), { type: 'chooseChampion', championId: 'host' });
    live.g({ type: 'seatReady' });
    expect(() => live.g({ type: 'recorded', clipId: 'sim-champion', durationMs: 1000 })).toThrow(/Unknown recording/);
    expect(() => live.g({ type: 'recorded', clipId: '../../etc', durationMs: 1000 })).toThrow(/Unknown recording/);
    const reh = game({ rehearsal: true });
    reh.p(reh.guesser(), { type: 'chooseChampion', championId: 'host' });
    reh.g({ type: 'seatReady' });
    reh.g({ type: 'recorded', clipId: 'sim-champion', durationMs: 1000 });
    expect(reh.t().stage).toBe('listen');
  });

  it('betting is live (no takeovers or pauses mid-countdown); waiting on people is not', () => {
    const x = game();
    expect(x.h.view({ role: 'host' }).social.safe).toBe(true);
    x.p(x.guesser(), { type: 'chooseChampion', championId: 'host' });
    x.g({ type: 'seatReady' });
    x.g({ type: 'recorded', clipId: 'clip-o', durationMs: 1000 });
    x.p(x.guesser(), { type: 'submitImitation', clipId: 'clip-i', durationMs: 1000 });
    expect(x.h.view({ role: 'host' }).social.safe).toBe(false);
    expect(() => x.h.host({ type: 'social', action: { type: 'pause', kind: 'intermission' } } as never)).toThrow();
  });
});

describe('Back Chat — real audio reversal', () => {
  const speech = new Uint8Array(fs.readFileSync('tests/fixtures/audio/speech-justin-bieber.wav'));
  const stereo = new Uint8Array(fs.readFileSync('tests/fixtures/audio/speech-stereo-44k.wav'));

  it('decodes a real recording (mono 22 kHz; stereo 44.1 kHz with extra chunks) and reverses it sample by sample', () => {
    const a = parseWav(speech);
    expect(a.sampleRate).toBe(22050);
    expect(a.samples.length / a.sampleRate).toBeGreaterThan(0.5);
    const s = parseWav(stereo);
    expect(s.sampleRate).toBe(44100);
    const out = processRecording(speech);
    const orig = parseWav(out.original);
    const rev = parseWav(out.reversed);
    expect(rev.samples.length).toBe(orig.samples.length);
    const n = orig.samples.length;
    for (const i of [0, 1, 1000, Math.floor(n / 2), n - 1]) expect(rev.samples[i]).toBeCloseTo(orig.samples[n - 1 - i], 4);
    // Reversing twice gives the original back.
    const twice = reverseAudio(reverseAudio(orig));
    expect(Array.from(twice.samples.slice(500, 520))).toEqual(Array.from(orig.samples.slice(500, 520)));
    expect(out.durationMs).toBeGreaterThan(500);
  });

  it('refuses silence, too-short, non-WAV and oversized recordings', () => {
    const silent = encodeWav({ sampleRate: 22050, samples: new Float32Array(22050) });
    expect(() => processRecording(silent)).toThrow(/silent/);
    expect(() => processRecording(encodeWav({ sampleRate: 22050, samples: new Float32Array(1000).fill(0.2) }))).toThrow(/too short/);
    expect(() => processRecording(new Uint8Array(100))).toThrow();
    expect(() => processRecording(encodeWav({ sampleRate: 8000, samples: new Float32Array(8000 * 25).fill(0.1) }))).toThrow(/too long/);
  });
});

describe('Back Chat — statistics', () => {
  it('Night in Numbers (Director’s Cut): turns played count as challenges; bets never count as accusations, powers or host decisions', async () => {
    const { computeRetro } = await import('../../src/engine/production');
    const x = game();
    x.toReveal({ bets: [[x.others()[0], 'correct', 12], [x.others()[1], 'incorrect', 5]] });
    x.g({ type: 'verdict', correct: true });
    const r = computeRetro(x.h.state, x.h.now, x.h.env().whole);
    expect(r.map((s) => s.id)).toEqual(['rounds', 'challenges', 'correct', 'buzzes', 'offences', 'detentions', 'accusations', 'bounties', 'powers', 'duration']);
    const v = (id: string) => r.find((s) => s.id === id)?.value;
    expect(v('challenges')).toBe('1'); // one Back Chat turn played
    expect(v('correct')).toBe('1');
    expect(v('accusations')).toBe('0');
    expect(v('powers')).toBe('0');
  });
});
