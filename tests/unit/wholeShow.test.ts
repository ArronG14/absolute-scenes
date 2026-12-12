import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { harness, wholeShow } from './helpers';
import { totals } from '../../src/engine/show';
import { computeRound } from '../../src/engine/social';
import type { ShowState } from '../../src/shared/types';

const FTL = lineupIndex('finish-that-lyric'); // Game 6B (switched off, kept last): quick to play through in tests

function lobby(opts: Parameters<typeof harness>[1] = {}) {
  const h = harness({}, opts);
  const a = h.join('Alise', 'tomato').id;
  const b = h.join('Keisha', 'cobalt').id;
  const d = h.join('Keira', 'mint').id;
  const soc = () => h.view({ role: 'host' }).social;
  const tvSoc = () => h.view({ role: 'tv' }).social;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id });
  const social = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  return { h, a, b, d, soc, tvSoc, pv, social, phone };
}

/** Lobby → opening → first rule → straight to a game index (rules already in force). */
function opened(index = FTL, opts: Parameters<typeof harness>[1] = {}) {
  const t = lobby(opts);
  const { h } = t;
  h.openShow();
  h.host({ type: 'show.houseRules' });
  h.host({ type: 'show.announceFirstRule' });
  // The proclamation holds until the host dismisses it (Phase 2 §4.3).
  h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: h.state.social!.overlays[0].id } });
  h.state = { ...h.state, phase: 'gameIntro', gameIndex: index };
  h.host({ type: 'show.startGame' });
  return t;
}

/** Plays Game 6B with the given original-correct pattern (true = original gets +5). */
function playFtl(t: ReturnType<typeof opened>, wins: boolean[]) {
  const { h } = t;
  for (let i = 0; i < 9; i++) {
    const idx = h.hostGame().index;
    h.game({ type: 'playCue', index: idx });
    if (wins[i]) h.game({ type: 'originalCorrect', index: idx });
    else {
      h.game({ type: 'originalWrong', index: idx });
      h.game({ type: 'openSteal', index: idx });
      h.game({ type: 'noWinner', index: idx });
    }
    h.game({ type: 'next', index: idx });
  }
}

const ruleIds = (t: { soc: () => { rules: { id: string }[] } }) => t.soc().rules.map((r) => r.id);

describe('Opening order and the first House Rule', () => {
  it('lobby has no rules; trailer → host entrance → intros → Headmaster → Act I → Game 1 title/demo → House Rules → LEFT HAND ONLY → ready → Game 1', () => {
    const { h, soc, tvSoc } = lobby();
    expect(soc().rules).toEqual([]);
    h.host({ type: 'show.startTrailer' });
    h.host({ type: 'show.playTrailer' });
    expect(soc().trailerAt).toBe(h.now);
    h.host({ type: 'show.skipTrailer' });
    h.runIntros();
    h.runHostIntro();
    // Director's Cut opening: the welcome holds (no auto-advance) → Headmaster Rule → House Rules → LEFT HAND ONLY
    // → the wheel explainer → all seven power demos → first wheel → Act I → Game 1 title/demo → Game 1.
    expect(h.state.phase).toBe('hostEntrance');
    h.advance(10 * 60_000);
    expect(h.state.phase).toBe('hostEntrance');
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-headmaster-rule');
    h.host({ type: 'show.headmaster' });
    expect(h.state.phase).toBe('headmaster');
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-house-rules');
    expect(() => h.host({ type: 'show.announceFirstRule' })).toThrow(/Explain the House Rules first/);
    h.host({ type: 'show.houseRules' });
    expect(h.state.phase).toBe('houseRulesIntro');
    expect(soc().rules).toEqual([]); // not active until announced
    h.host({ type: 'show.announceFirstRule' });
    expect(soc().rules).toEqual([expect.objectContaining({ title: 'LEFT HAND ONLY', text: wholeShow.firstRule.text, authorName: 'The Host' })]);
    expect(tvSoc().overlay).toMatchObject({ kind: 'ruleAnnounce', data: { title: 'LEFT HAND ONLY' } });
    expect(() => h.host({ type: 'show.announceFirstRule' })).toThrow(/already in force/);
    h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: soc().overlays[0].id } } as never);
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-disciplinary-powers');
    h.host({ type: 'show.disciplinaryPowers' });
    expect(h.view({ role: 'tv' }).social.overlay).toMatchObject({ kind: 'cardsIntro' });
    h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: soc().overlays[0].id } } as never);
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-wheel');
    h.host({ type: 'show.wheel' });
    expect(h.view({ role: 'tv' }).social.chaos.wheel).toMatchObject({ stage: 'intro', first: true });
    for (let i = 0; i < 6; i++) h.host({ type: 'show.wheelDemo', step: i }); // six enabled powers (Above the Law is off)
    h.host({ type: 'show.wheelOpen' });
    h.host({ type: 'show.wheelFinish' });
    expect(h.view({ role: 'tv' }).social.chaos.wheel.stage).toBe('done');
    h.host({ type: 'show.introduceGame' });
    expect(h.state.phase).toBe('actTitle');
    expect(h.view({ role: 'host' }).production.primary.label).toMatch(/Game 1/); // its wheel is done: straight on
    h.host({ type: 'show.introduceGame' });
    expect(h.state).toMatchObject({ phase: 'gameIntro', gameIndex: 0 });
    expect(h.state.production!.gameIntro.stage).toBe('title');
    h.host({ type: 'show.introStage', stage: 'demo' });
    for (let i = 1; i < 4; i++) h.host({ type: 'show.demoStep', step: i });
    // No second House Rules / power introduction inside Game 1.
    expect(h.view({ role: 'host' }).production.primary.testid).toBe('host-ready');
    expect(() => h.host({ type: 'show.houseRules' })).toThrow();
    h.host({ type: 'show.introStage', stage: 'ready' });
    expect(h.state.production!.gameIntro.stage).toBe('ready');
    void tvSoc;
    h.host({ type: 'show.startGame' });
    expect(h.state.phase).toBe('game');
  });
});

describe('Round winners (round points only)', () => {
  const state = (ledger: [string, string, number][]): ShowState =>
    ({
      contestants: [
        { id: 'a', name: 'A', colour: 'tomato' },
        { id: 'b', name: 'B', colour: 'cobalt' },
        { id: 'c', name: 'C', colour: 'mint' },
      ],
      ledger: ledger.map(([cid, gameId, points], i) => ({ key: `k${i}`, contestantId: cid, gameId, points, reason: '', at: 0 })),
    }) as unknown as ShowState;
  const round = (s: ShowState, extras: never[] = [], r = 0) => computeRound(s, { gameIndex: 2, gameId: 'g', title: 'G', extras }, { now: 1, random: () => r });

  it('uses only points earned in that game, not the cumulative leader', () => {
    const r = round(state([['a', 'other', 100], ['a', 'g', 5], ['b', 'g', 8]]));
    expect(r.winners).toEqual(['b']);
    expect(r.ruleMaker).toBe('b');
    expect(r.scores.find((x) => x.id === 'a')!.score).toBe(5);
  });

  it('joint winners on a tie; one rule-maker drawn at random; all-zero → no privilege; highest negative still wins', () => {
    const tie = state([['a', 'g', 7], ['c', 'g', 7], ['b', 'g', 2]]);
    expect(round(tie, [], 0).winners).toEqual(['a', 'c']);
    expect(round(tie, [], 0).ruleMaker).toBe('a');
    expect(round(tie, [], 0.99).ruleMaker).toBe('c');
    const zero = round(state([]));
    expect(zero).toMatchObject({ allZero: true, winners: [], ruleMaker: null });
    const neg = round(state([['a', 'g', -3], ['b', 'g', -8], ['c', 'g', -5]]));
    expect(neg).toMatchObject({ winners: ['a'], ruleMaker: 'a', allZero: false });
  });

  it('end of a game → roundEnd celebration with a persisted draw and a privilege; the guest can win Game 7', () => {
    const t = opened(FTL, { random: () => 0.6 });
    playFtl(t, [true, true, false, false, false, false, false, false, false]); // Alise 5, Keisha 5, Keira 0 → tie
    expect(t.h.state.phase).toBe('game'); // the game's own recap stays up
    t.h.host({ type: 'show.finishGame' }); // ROUND COMPLETE
    expect(t.h.state.phase).toBe('roundEnd');
    expect(t.soc().round.stage).toBe('holding');
    // Nothing is revealed during the ROUND COMPLETE hold (TV and phones).
    expect(t.tvSoc().round).toMatchObject({ stage: 'holding', winners: [], scores: [] });
    expect(t.pv(t.a).social.round).toMatchObject({ holding: true, winners: [], myScore: null });
    expect(() => t.h.host({ type: 'show.endRound' })).toThrow(/Reveal/);
    t.h.host({ type: 'show.revealRound' });
    const r = t.soc().round;
    expect(r).toMatchObject({ winners: [t.a, t.b], ruleMaker: t.b, stage: 'celebrate' });
    expect(t.pv(t.b).social.privilege).toBeNull(); // no privilege before the spin
    // Phones don't learn the draw before the spin; the TV gets the round (to animate it).
    expect(t.pv(t.a).social.round.ruleMaker).toBeNull();
    expect(() => t.h.host({ type: 'show.roundRule' })).toThrow(/Spin/);
    t.h.host({ type: 'show.roundDraw' });
    expect(t.soc().round).toMatchObject({ stage: 'draw', ruleMaker: t.b });
    t.h.state = JSON.parse(JSON.stringify(t.h.state)); // restart: the draw is not re-rolled
    expect(t.soc().round.ruleMaker).toBe(t.b);
    t.h.host({ type: 'show.roundRule' });
    expect(t.pv(t.b).social.privilege).toMatchObject({ status: 'open', holderId: t.b, gameTitle: 'Finish That Lyric' });
    expect(t.pv(t.a).social.privilege).toBeNull();
    // Round-only scores never expose cumulative standings to phones.
    expect(t.pv(t.a)).not.toHaveProperty('totals');
    t.h.host({ type: 'show.endRound' });
    expect(t.h.state).toMatchObject({ phase: 'transition', gameIndex: FTL + 1 });
  });

  it('Game 7: the Host is a benchmark only — never a round participant, never the winner, never the ledger (final gameplay 12 Dec)', () => {
    const t = opened(lineupIndex('specialist-round'));
    const { h } = t;
    const run = (pid: string, results: string[]) => {
      h.game({ type: 'select', pid });
      for (const p of h.hostGame().predictions.predictors) h.game({ type: 'adminPredict', target: pid, pid: p, pick: null });
      h.game({ type: 'revealPredictions', pid });
      h.advance(10_000);
      h.game({ type: 'startTurn', pid });
      for (const r of results) h.game({ type: 'judge', pid, index: h.hostGame().turn.index, result: r });
      if (h.hostGame().turn.status !== 'done') {
        h.advance(120_000);
        h.game({ type: 'finishNoFinal', pid });
      }
      h.game({ type: 'nextParticipant', pid });
    };
    run(t.a, ['correct', 'incorrect']);
    run(t.b, []);
    run(t.d, []);
    h.game({ type: 'skipHostChallenge' }); // no private bank in this harness
    h.game({ type: 'showLeaderboard' });
    h.host({ type: 'show.finishGame' });
    h.host({ type: 'show.revealRound' });
    h.host({ type: 'show.roundRule' });
    const r = t.soc().round;
    expect(r.winners).toEqual([t.a]);
    expect(r.scores.some((x: { id: string }) => x.id === 'guest')).toBe(false);
    expect(Object.keys(totals(h.state))).not.toContain('guest');
    expect(t.soc().privileges.at(-1)).toMatchObject({ holderKind: 'contestant', holderId: t.a });
  });
});

describe('House Rules', () => {
  function withPrivilege(winner: 'a' | 'b' | 'd' = 'a') {
    const t = opened(FTL);
    const pattern = [winner === 'a', winner === 'b', winner === 'd', false, false, false, false, false, false];
    playFtl(t, pattern);
    t.h.host({ type: 'show.finishGame' });
    t.h.host({ type: 'show.revealRound' });
    t.h.host({ type: 'show.roundRule' });
    const id = t[winner];
    const pid = t.soc().privileges.at(-1).id;
    return { ...t, id, pid };
  }

  it('winner submits privately on their phone; host approves (with an edit); TV proclaims it', () => {
    const t = withPrivilege('a');
    expect(() => t.phone(t.b, { type: 'submitRule', privilegeId: t.pid, title: 'X', text: 'Y' })).toThrow(/not your House Rule/);
    t.phone(t.a, { type: 'submitRule', privilegeId: t.pid, title: 'No phones', text: 'No phones at the table' });
    expect(t.soc().privileges.at(-1)).toMatchObject({ status: 'submitted', proposal: { title: 'No phones' } });
    // Private until approved: not on the TV, not on other phones, not active.
    expect(JSON.stringify(t.h.view({ role: 'tv' }))).not.toContain('No phones');
    expect(JSON.stringify(t.pv(t.b))).not.toContain('No phones');
    expect(t.soc().rules).toHaveLength(1);
    t.social({ type: 'approveRule', privilegeId: t.pid, text: 'No phones at the table, ever' });
    expect(t.soc().rules.map((r: { title: string }) => r.title)).toEqual(['LEFT HAND ONLY', 'No phones']);
    expect(t.soc().rules[1]).toMatchObject({ authorName: 'Alise', originTitle: 'Finish That Lyric', text: 'No phones at the table, ever' });
    expect(t.pv(t.b).social.rules).toHaveLength(2); // everyone's Rules button updates
    expect(t.pv(t.a).social.privilege.status).toBe('approved');
  });

  it('revise / reject / decline; rules can only be written between games', () => {
    const t = withPrivilege('b');
    t.phone(t.b, { type: 'submitRule', privilegeId: t.pid, title: 'Bad', text: 'Something mean' });
    t.social({ type: 'reviseRule', privilegeId: t.pid, note: 'Kinder please' });
    expect(t.pv(t.b).social.privilege).toMatchObject({ status: 'revise', note: 'Kinder please' });
    t.phone(t.b, { type: 'submitRule', privilegeId: t.pid, title: 'Nice', text: 'Compliment the host' });
    t.social({ type: 'rejectRule', privilegeId: t.pid });
    expect(t.pv(t.b).social.privilege.status).toBe('rejected');
    expect(() => t.phone(t.b, { type: 'submitRule', privilegeId: t.pid, title: 'Again', text: 'Again' })).toThrow(/closed/);
    expect(t.soc().rules).toHaveLength(1);
  });

  it('max THREE ordinary rules (Phase 4.1): a fourth winner chooses which to replace (incl. the host rule); the Headmaster Rule is never a slot; REPEALED; log kept; host can repeal any', () => {
    const t = opened(FTL);
    const soc = t.h.state.social!;
    const first = soc.rules[0].id;
    const give = (holderId: string, title: string, replaceRuleId: string | null = null) => {
      const sx = t.h.state.social!;
      sx.privileges.push({ id: `p-${title}`, holderId, holderName: 'X', holderColour: 'tomato', holderKind: 'contestant', gameIndex: 2, gameTitle: 'Out of Order', status: 'open', proposal: null, note: null, createdAt: 0, resolvedAt: null, ruleId: null });
      t.h.state = { ...t.h.state, phase: 'transition' };
      t.phone(holderId, { type: 'submitRule', privilegeId: `p-${title}`, title, text: `${title} text`, replaceRuleId });
      t.social({ type: 'approveRule', privilegeId: `p-${title}` });
    };
    give(t.a, 'Two');
    give(t.b, 'Three'); // the third slot needs no replacement
    expect(ruleIds(t)).toHaveLength(3);
    expect(t.soc().rules.some((r: { title: string }) => /headmaster/i.test(r.title))).toBe(false); // separate, never a slot
    expect(() => give(t.d, 'Four')).toThrow(/choose the rule to replace/);
    t.h.state.social!.privileges = t.h.state.social!.privileges.filter((p) => p.id !== 'p-Four');
    give(t.d, 'Four', first);
    expect(() => give(t.a, 'Five')).toThrow(/choose the rule to replace/);
    t.h.state.social!.privileges = t.h.state.social!.privileges.filter((p) => p.id !== 'p-Five');
    give(t.a, 'Five', t.soc().rules.find((r: { title: string }) => r.title === 'Three').id);
    expect(t.soc().rules.map((r: { title: string }) => r.title)).toEqual(['Two', 'Four', 'Five']);
    expect(t.soc().ruleLog.filter((l: { type: string }) => l.type === 'replaced')).toEqual([expect.objectContaining({ title: 'LEFT HAND ONLY' }), expect.objectContaining({ title: 'Three' })]);
    expect(t.soc().overlays.find((o: { kind: string; data: { title: string } }) => o.kind === 'ruleAnnounce' && o.data.title === 'Four').data.repealed).toMatchObject({ title: 'LEFT HAND ONLY' });
    t.social({ type: 'repealRule', ruleId: t.soc().rules[0].id });
    expect(t.soc().rules).toHaveLength(2);
    expect(t.soc().ruleLog.at(-1)).toMatchObject({ type: 'repealed', title: 'Two' });
  });

  it('the guest writes through the host panel', () => {
    const t = opened(FTL);
    t.h.state.social!.privileges.push({ id: 'pg', holderId: 'guest', holderName: 'Arron', holderColour: 'tangerine', holderKind: 'guest', gameIndex: 7, gameTitle: 'The Specialist Round', status: 'open', proposal: null, note: null, createdAt: 0, resolvedAt: null, ruleId: null });
    t.social({ type: 'submitForGuest', privilegeId: 'pg', title: 'Arsenal chant', text: 'Sing before drinking' });
    t.social({ type: 'approveRule', privilegeId: 'pg' });
    expect(t.soc().rules.at(-1)).toMatchObject({ authorName: 'Arron', title: 'Arsenal chant' });
  });
});

describe('RULE BREAK!, the Headmaster and Diplomatic Immunity', () => {
  it('records at once (host can offend); deduplicates; undo; never touches scores; offences outlive their rule', () => {
    const t = opened(FTL);
    const rule = t.soc().rules[0].id;
    const before = JSON.stringify(t.h.state.ledger);
    t.social({ type: 'ruleBreak', offenderId: 'host', ruleId: rule, requestId: 'q1' });
    expect(t.soc().incidents.at(-1)).toMatchObject({ offenderName: 'The Host', ruleTitle: 'LEFT HAND ONLY', voided: false });
    expect(() => t.social({ type: 'ruleBreak', offenderId: 'host', ruleId: rule, requestId: 'q1' })).toThrow(/Already recorded/);
    expect(() => t.social({ type: 'ruleBreak', offenderId: 'host', ruleId: rule, requestId: 'q2' })).toThrow(/Already recorded/); // within 2.5 s
    t.social({ type: 'ruleBreak', offenderId: t.a, ruleId: rule, requestId: 'q3' });
    t.social({ type: 'voidIncident', incidentId: t.soc().incidents.at(-1).id });
    expect(t.soc().incidents.filter((i: { voided: boolean }) => !i.voided)).toHaveLength(1);
    expect(JSON.stringify(t.h.state.ledger)).toBe(before);
    t.social({ type: 'repealRule', ruleId: rule });
    expect(t.soc().incidents[0]).toMatchObject({ ruleTitle: 'LEFT HAND ONLY', ruleText: wholeShow.firstRule.text });
    expect(() => t.social({ type: 'ruleBreak', offenderId: t.a, ruleId: rule, requestId: 'q4' })).toThrow(/no longer active/);
  });

  it('the TV alarm waits while something is live (music) and shows at the next safe moment', () => {
    const t = opened(FTL);
    t.h.advance(10_000); // first-rule proclamation finished
    t.h.game({ type: 'playCue', index: 0 }); // 8 s cue playing
    t.social({ type: 'ruleBreak', offenderId: t.b, ruleId: t.soc().rules[0].id, requestId: 'r' });
    expect(t.soc().incidents).toHaveLength(1); // recorded immediately
    expect(t.tvSoc().overlay).toBeNull(); // but not on top of the music
    t.h.advance(8_100);
    expect(t.tvSoc().overlay).toMatchObject({ kind: 'ruleBreak', data: { name: 'Keisha', ruleTitle: 'LEFT HAND ONLY' } });
    expect(JSON.stringify(t.tvSoc().overlay)).not.toMatch(/"count"/); // never a running offence count on screen
    t.h.advance(60_000);
    expect(t.tvSoc().overlay).toMatchObject({ kind: 'ruleBreak' }); // held until the Host clears it (10 Dec)
    t.h.clearTv();
    expect(t.tvSoc().overlay).toBeNull(); // then the previous screen, exactly as it was
  });

  it('Phase 2.2: a rule break interrupts a running game — clocks freeze while it plays, then carry on unchanged', () => {
    const t = opened(0, { startNow: 1_796_000_000_000 }); // Game 1, real-epoch clock
    const g = () => t.h.hostGame();
    while (g().stage.kind !== 'typed') {
      if (g().stepType === 'question') {
        t.h.game({ type: 'startQuestion', qid: g().question.id });
        t.h.game({ type: 'revealAnswer', qid: g().question.id });
      }
      t.h.next();
    }
    t.h.next();
    const qid = g().question.id;
    t.h.game({ type: 'startQuestion', qid });
    t.h.advance(5000);
    const deadline = g().run.deadline;
    t.social({ type: 'ruleBreak', offenderId: t.b, ruleId: t.soc().rules[0].id, requestId: 'fz' });
    expect(t.tvSoc().overlay).toMatchObject({ kind: 'ruleBreak' }); // straight on screen, not queued
    expect(t.soc().freeze).toBeTruthy();
    expect(() => t.h.player(t.a, { type: 'lock', qid, text: 'x' })).toThrow(/Hold on/);
    expect(() => t.h.game({ type: 'endSubmissions', qid })).toThrow(/One moment/);
    t.h.advance(30_000); // longer than the 25 s left: the timer must NOT expire while frozen
    expect(g().run.status).not.toBe('closed');
    expect(t.soc().freeze).toBeTruthy(); // held (10 Dec): frozen until the Host resumes
    expect(t.h.view({ role: 'host' }).production.primary).toMatchObject({ testid: 'host-overlay-continue', label: '▶ Resume the game' });
    t.h.clearTv();
    expect(t.soc().freeze).toBeFalsy();
    expect(g().run.deadline).toBeGreaterThanOrEqual(deadline + 30_000); // shifted by the whole frozen time
    t.h.player(t.a, { type: 'lock', qid, text: 'Spain' });
  });

  it('question-based immunity is a PRIVATE acquisition: a notice on the winner’s phone only — nothing on the TV, ever', () => {
    const t = opened(FTL);
    t.h.state.ledger.push({ key: `big-fat-quiz:typed-3:${t.a}`, contestantId: t.a, points: 10, gameId: 'big-fat-quiz', reason: '', at: 0 });
    t.social({ type: 'sfx', cue: 'applause' });
    expect(t.soc().overlays.filter((o: { kind: string }) => o.kind === 'immunityUnlocked')).toHaveLength(0);
    expect(JSON.stringify(t.h.view({ role: 'tv' }))).not.toMatch(/immunityUnlocked/);
    expect(t.pv(t.a).social.moment).toMatchObject({ kind: 'immunityUnlocked' });
    expect(t.pv(t.b).social.moment).toBeNull();
    expect(JSON.stringify(t.pv(t.b))).not.toMatch(/immunityUnlocked/);
    t.h.advance(6000);
    expect(t.pv(t.a).social.moment).toBeNull();
    expect(t.pv(t.a).social.immunity).toBe(1);
  });

  it('Headmaster losses are a separate statistic', () => {
    const t = opened(FTL);
    t.social({ type: 'headmaster', loserId: t.d, requestId: 'h1' });
    t.h.advance(3000);
    t.social({ type: 'headmaster', loserId: t.d, requestId: 'h2' });
    expect(t.soc().headmaster.filter((x: { voided: boolean }) => !x.voided)).toHaveLength(2);
    expect(t.soc().incidents).toHaveLength(0);
    expect(() => t.social({ type: 'headmaster', loserId: 'host' })).toThrow(/Pick the contestant/);
  });

  it('Question 01 bug (Director’s Cut): Game 01 Q01 never awards immunity — live or rehearsal; only Q08 and Q14 do in Game 01', () => {
    for (const rehearsal of [false, true]) {
      const t = opened(FTL, { rehearsal });
      const push = (key: string, cid: string) => t.h.state.ledger.push({ key, contestantId: cid, points: 10, gameId: 'big-fat-quiz', reason: '', at: t.h.now });
      push('big-fat-quiz:fff-1', t.a); // Q01 — the old rehearsal-only TEST slot that caused the stray immunity
      t.social({ type: 'sfx', cue: 'applause' });
      expect(t.soc().immunity[t.a].earned).toBe(0);
      expect(t.pv(t.a).social.moment).toBeNull();
      // Every other Game 01 question except Q08 (typed-3) and Q14 (mc-4) earns nothing.
      const ids = ['fff-1', 'fff-2', 'fff-3', 'fff-4', 'fff-5', 'typed-1', 'typed-2', 'typed-4', 'typed-5', 'mc-1', 'mc-2', 'mc-3', 'mc-5', 'tf-1', 'tf-2', 'tf-3', 'tf-4', 'tf-5'];
      for (const q of ids) push(`big-fat-quiz:${q}:${t.b}`, t.b);
      expect(t.soc().immunity[t.b].earned).toBe(0);
      push(`big-fat-quiz:typed-3:${t.b}`, t.b);
      push(`big-fat-quiz:mc-4:${t.d}`, t.d);
      expect(t.soc().immunity[t.b].earned).toBe(1);
      expect(t.soc().immunity[t.d].earned).toBe(1);
    }
  });

  it('immunity: exactly once from the ledger, accumulates, redeem waives the forfeit but keeps the offence; never on a Headmaster detention', () => {
    const t = opened(FTL, { rehearsal: true });
    const push = (key: string, cid: string, points = 10) => t.h.state.ledger.push({ key, contestantId: cid, points, gameId: 'x', reason: '', at: t.h.now });
    push('big-fat-quiz:typed-3:' + t.a, t.a);
    push('big-fat-quiz:mc-4:' + t.a, t.a);
    push('the-connection:conn-02', t.d); // not designated
    t.social({ type: 'audio', music: 1, sfx: 1 }); // any action → announcements
    expect(t.soc().immunity[t.a]).toMatchObject({ earned: 2, balance: 2 });
    expect(t.soc().immunity[t.d].earned).toBe(0);
    expect(t.pv(t.a).social.immunity).toBe(2);
    expect(t.pv(t.b).social).not.toHaveProperty('designations');
    const rule = t.soc().rules[0].id;
    t.social({ type: 'ruleBreak', offenderId: t.a, ruleId: rule, requestId: 'i1' });
    const inc = t.soc().incidents.at(-1).id;
    t.social({ type: 'redeemImmunity', incidentId: inc });
    expect(() => t.social({ type: 'redeemImmunity', incidentId: inc })).toThrow(/already used/);
    expect(t.soc().immunity[t.a]).toMatchObject({ earned: 2, redeemed: 1, balance: 1 });
    expect(t.soc().incidents.at(-1)).toMatchObject({ waived: true, voided: false }); // still counts
    expect(() => t.social({ type: 'voidIncident', incidentId: inc })).toThrow(/stays on the record/);
    t.social({ type: 'ruleBreak', offenderId: t.d, ruleId: rule, requestId: 'i2' });
    expect(() => t.social({ type: 'redeemImmunity', incidentId: t.soc().incidents.at(-1).id })).toThrow(/no Diplomatic Immunity/i);
    // An undone award removes the derived grant.
    t.h.state.ledger = t.h.state.ledger.filter((e) => !e.key.startsWith('big-fat-quiz:mc-4'));
    expect(t.soc().immunity[t.a]).toMatchObject({ earned: 1, balance: 0 });
  });

  it('live show: eleven designated opportunities (Game 01: Q08 and Q14 only); every correct answerer of a designated question earns one', () => {
    const t = opened(FTL);
    expect(wholeShow.immunity.live).toHaveLength(11);
    expect(wholeShow.immunity.live.filter((d) => d.match.startsWith('big-fat-quiz:')).map((d) => d.match)).toEqual(['big-fat-quiz:typed-3', 'big-fat-quiz:mc-4']);
    expect(wholeShow.immunity.rehearsal).toEqual(wholeShow.immunity.live); // rehearsal behaves exactly like the show
    t.h.state.ledger.push({ key: `big-fat-quiz:typed-3:${t.a}`, contestantId: t.a, points: 10, gameId: 'x', reason: '', at: 0 });
    t.h.state.ledger.push({ key: `big-fat-quiz:typed-3:${t.b}`, contestantId: t.b, points: 10, gameId: 'x', reason: '', at: 0 });
    expect(t.soc().immunity[t.a].earned).toBe(1);
    expect(t.soc().immunity[t.b].earned).toBe(1);
    expect(t.soc().immunity[t.d].earned).toBe(0);
  });
});

describe('TV takeovers, leaderboard and pause', () => {
  it('leaderboard reveal: host-triggered snapshot of the three contestants only; counted; never on phones', () => {
    const t = opened(lineupIndex('specialist-round'));
    t.h.state.ledger.push({ key: 'k', contestantId: t.b, points: 30, gameId: 'x', reason: '', at: 0 });
    expect(JSON.stringify(t.h.view({ role: 'tv' }))).not.toContain('"rows"');
    t.social({ type: 'overlay', kind: 'leaderboard' });
    expect(t.tvSoc().overlay).toMatchObject({ kind: 'leaderboard', data: { rows: [expect.objectContaining({ name: 'Keisha', score: 30, rank: 1 }), expect.anything(), expect.anything()], reveal: 1 } });
    expect(t.tvSoc().overlay.data.rows).toHaveLength(3);
    expect(t.soc().leaderboardReveals).toBe(1);
    for (const id of [t.a, t.b, t.d]) expect(JSON.stringify(t.pv(id))).not.toContain('"rows"');
    t.social({ type: 'dismissOverlay', overlayId: t.tvSoc().overlay.id });
    expect(t.tvSoc().overlay).toBeNull();
  });

  it('VAR check: verdict holds until the host resumes; cancel; logged; no score change; breaking news needs text; queued overlays stay off the TV payload', () => {
    const t = opened(FTL);
    const before = JSON.stringify(t.h.state.ledger);
    t.social({ type: 'overlay', kind: 'var' });
    const id = t.tvSoc().overlay.id;
    t.social({ type: 'varDecision', overlayId: id, decision: 'overturned' });
    expect(t.tvSoc().overlay.data.decision).toBe('overturned');
    t.h.advance(30_000);
    expect(t.tvSoc().overlay.kind).toBe('var'); // manual resume
    t.social({ type: 'dismissOverlay', overlayId: id });
    expect(t.tvSoc().overlay).toBeNull();
    t.social({ type: 'overlay', kind: 'var' });
    t.social({ type: 'varDecision', overlayId: t.tvSoc().overlay.id, decision: 'cancel' });
    expect(t.tvSoc().overlay).toBeNull();
    expect(t.soc().varLog.map((v: { outcome: string }) => v.outcome)).toEqual(['overturned', 'cancelled']);
    expect(JSON.stringify(t.h.state.ledger)).toBe(before);
    expect(() => t.social({ type: 'overlay', kind: 'breakingNews', text: '  ' })).toThrow(/Enter the message/);
    t.h.game({ type: 'playCue', index: 0 });
    t.social({ type: 'overlay', kind: 'breakingNews', text: 'Keira spilt her drink' });
    expect(t.tvSoc().overlay).toBeNull();
    expect(JSON.stringify(t.h.view({ role: 'tv' }))).not.toContain('spilt');
  });

  it('pause/intermission only at a safe moment; game actions are refused while paused; resume restores', () => {
    const t = opened(FTL);
    t.h.game({ type: 'playCue', index: 0 });
    expect(() => t.social({ type: 'pause' })).toThrow(/live/);
    t.h.advance(9_000); // cue over
    t.social({ type: 'pause', intermission: true });
    expect(t.tvSoc().overlay).toMatchObject({ kind: 'intermission' });
    expect(t.pv(t.a).social.paused).toBe(true);
    expect(() => t.h.game({ type: 'originalCorrect', index: 0 })).toThrow(/paused/);
    expect(() => t.h.host({ type: 'show.finishGame' })).toThrow(/Resume first|not finished/);
    t.social({ type: 'resume' });
    t.h.game({ type: 'originalCorrect', index: 0 });
    expect(t.tvSoc().overlay).toBeNull();
  });
});
