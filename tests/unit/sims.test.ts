import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { harness, wholeShow } from './helpers';
import { join, playerAction } from '../../src/engine/show';
import { seedSims, simActions } from '../../src/engine/sims';

/** Phase 2.2 quick rehearsal: simulated contestants fill empty seats through the ordinary player actions. */

function lcg(seed = 7) {
  let x = seed;
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
}

function rehearsal(random = lcg(), whole?: typeof wholeShow) {
  const h = harness({ revealMsPerWord: 50, typedSeconds: 30 }, { rehearsal: true, random, ...(whole ? { whole } : {}) });
  /** One server sim step: seed the lobby, then apply what the simulated phones would send (refusals ignored). */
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
  return { h, step, run };
}

describe('Quick rehearsal: simulated seats', () => {
  it('never exist in the live show', () => {
    const h = harness();
    const s = structuredClone(h.state);
    expect(seedSims(s, h.env())).toBe(false);
    expect(s.contestants).toEqual([]);
    expect(() => h.host({ type: 'show.simSeat', contestantId: 'alise', sim: true })).toThrow(/rehearsal/);
    expect(() => h.host({ type: 'show.rehearsalReset' })).toThrow(/rehearsal/);
    expect(h.view({ role: 'host' }).sim).toBeNull();
  });

  it('default: all three seats simulated and registered; one seat can be made real for a phone', () => {
    const { h, step } = rehearsal();
    step();
    expect(h.state.contestants.map((c) => [c.id, c.sim, !!c.profileAt])).toEqual([['alise', true, true], ['keisha', true, true], ['keira', true, true]]);
    expect(new Set(h.state.contestants.map((c) => c.colour)).size).toBe(3);
    expect(h.view({ role: 'host' }).sim).toEqual({ seats: ['alise', 'keisha', 'keira'], seated: ['alise', 'keisha', 'keira'] });
    // A real phone can't take a simulated seat…
    expect(() => join(h.state, { sessionId: h.state.sessionId, rosterId: 'alise' }, h.env())).toThrow(/simulated/);
    // …until the host makes it real.
    h.host({ type: 'show.simSeat', contestantId: 'alise', sim: false });
    step();
    expect(h.state.contestants.map((c) => c.id)).toEqual(['keisha', 'keira']);
    const me = h.join('Arron', 'tomato');
    expect(me.id).toBe('alise');
    expect(() => h.host({ type: 'show.simSeat', contestantId: 'alise', sim: true })).toThrow(/real phone/);
    // Nothing about simulation reaches the TV or phones.
    expect(JSON.stringify(h.view({ role: 'tv' }))).not.toContain('"sim"');
    expect(JSON.stringify(h.view({ role: 'player', contestantId: 'alise' }))).not.toContain('"sim"');
  });

  it('simulated contestants hand over in the opening ceremony; the real one still taps her own button', () => {
    const { h, step, run } = rehearsal();
    h.host({ type: 'show.simSeat', contestantId: 'keisha', sim: false });
    step();
    h.join('Me', 'tomato'); // takes keisha's seat (the free one)
    h.host({ type: 'show.startTrailer' });
    h.host({ type: 'show.skipTrailer' });
    const cue = () => h.tv({ type: 'tv.introCue', instance: h.instance, cue: 'applauseDone' });
    cue();
    run(3500);
    expect(h.state.production!.ceremony).toMatchObject({ index: 1, step: 'playing' }); // Alise (sim) handed over
    cue();
    run(6000);
    expect(h.state.production!.ceremony!.index).toBe(1); // a real contestant is never handed over for
    h.ceremony('keisha', { type: 'handover', instance: h.instance });
    cue();
    run(3500);
    expect(h.state.production!.ceremony!.step).toBe('hostReady');
  });

  it('Game 1: simulated contestants answer typed, multiple choice and true/false — a mixture of right and wrong', () => {
    const { h, step, run } = rehearsal();
    step();
    h.jump(0);
    h.host({ type: 'show.startGame' });
    const g = () => h.hostGame();
    // Fastest finger: the host moves past it (buzzers are covered separately).
    while (g().stage.kind === 'fastestFinger') {
      if (g().stepType === 'question') {
        h.game({ type: 'startQuestion', qid: g().question.id });
        h.game({ type: 'revealAnswer', qid: g().question.id });
      }
      h.next();
    }
    let typedLocked = 0;
    let choiceLocked = 0;
    const answers = new Set<string>();
    while (!g().complete && g().stepType !== undefined) {
      if (g().stepType === 'question') {
        const qid = g().question.id;
        const kind = g().stage.kind;
        h.game({ type: 'startQuestion', qid });
        run(12_000);
        const subs = g().run.subs;
        for (const id of ['alise', 'keisha', 'keira']) {
          if (kind === 'typed' && subs[id]?.text) {
            typedLocked++;
            answers.add(subs[id].text);
            h.game({ type: 'grade', qid, contestantId: id, correct: subs[id].text === g().question.answer });
          }
          if (kind !== 'typed' && subs[id]?.locked) choiceLocked++;
        }
        if (kind === 'typed') {
          try {
            h.game({ type: 'endSubmissions', qid });
          } catch {
            /* everyone already locked → closed */
          }
        }
        try {
          h.game({ type: 'reveal', qid });
        } catch {
          /* closes by itself */
        }
      }
      if (g().cursor >= g().totalSteps - 1) break;
      h.next();
    }
    expect(typedLocked).toBeGreaterThanOrEqual(12); // everyone answers well before the deadline
    expect(answers.size).toBeGreaterThan(1); // right and wrong
    expect(choiceLocked).toBe(30);
  });

  it('Phase 3: simulated seats spin the Wheel of Chaos by themselves (and never report anyone)', () => {
    const { h, step, run } = rehearsal();
    step();
    h.state = { ...h.state, phase: 'transition', gameIndex: 1, production: { ...h.state.production!, introsDone: true } };
    h.host({ type: 'show.wheel' });
    h.host({ type: 'show.wheelOpen' });
    run(6000);
    expect(Object.keys(h.state.social!.chaos!.wheel!.spins).sort()).toEqual(['alise', 'keira', 'keisha']);
    expect(h.state.social!.chaos!.cases).toEqual([]);
  });

  it('Blind Bet: simulated bids lock as the host raises, so bidding always closes', () => {
    const { h, step } = rehearsal();
    step();
    h.jump(lineupIndex('blind-bet'));
    h.host({ type: 'show.startGame' });
    h.game({ type: 'reveal', index: h.hostGame().index });
    for (let i = 0; i < 12 && h.hostGame().phase === 'bidding'; i++) {
      step();
      if (h.hostGame().phase !== 'bidding') break;
      h.game({ type: 'raise', index: h.hostGame().index, from: h.hostGame().bid });
    }
    expect(h.hostGame().phase).not.toBe('bidding');
  });

  it('Back Chat (re-enabled by configuration): simulated seats pick champions, record (fixtures), bet or skip and get ready — the host only drives', () => {
    // Back Chat is off in the default show (10 Dec amendment); this keeps its rehearsal path working for re-enabling.
    const { h, step, run } = rehearsal(lcg(), { ...wholeShow, disabledGames: ['finish-that-lyric'] });
    step();
    h.jump(lineupIndex('back-chat'));
    h.host({ type: 'show.startGame' });
    const g = () => h.hostGame();
    const turn = () => g().turn;
    let bets = 0;
    for (let i = 0; i < 12; i++) {
      run(4000); // champion chosen
      expect(turn().stage).toBe('seat');
      h.game({ type: 'seatReady', turn: turn().index });
      if (turn().championId === 'host') h.game({ type: 'recorded', turn: turn().index, clipId: 'sim-champion', durationMs: 1960 });
      run(11_000); // champion records, guesser submits the imitation → bets open
      expect(['betting', 'reveal']).toContain(turn().stage);
      run(21_000); // bets close (or everyone resolved) and the guesser is ready
      expect(turn().stage).toBe('reveal');
      bets += Object.values(g().bets ?? {}).filter((b: any) => b.status === 'locked').length;
      h.game({ type: 'playReveal', turn: turn().index });
      h.game({ type: 'verdict', turn: turn().index, correct: i % 2 === 0 });
      h.game({ type: 'nextTurn', turn: turn().index });
    }
    expect(g().complete).toBe(true);
    expect(bets).toBeGreaterThan(5);
    // Rehearsal stand-ins only; sim fixtures never allowed live (engine test covers that).
    expect(g().history.map((x: any) => x.name)).toEqual(expect.arrayContaining(['Rehearsal Name One']));
  });
});
