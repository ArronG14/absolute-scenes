import { describe, expect, it } from 'vitest';
import { harness } from './helpers';
import { totals } from '../../src/engine/show';
import { computeRetro } from '../../src/engine/production';
import { reachedChallenges } from '../../src/engine/challenges';

/** Director's Cut (docs/16-directors-cut.md): forfeits, Buy Your Freedom, power interruptions, statistics, recovery. */

function show(opts: { rehearsal?: boolean } = {}) {
  const h = harness({}, { rehearsal: opts.rehearsal, random: () => 0.1, startNow: 1_796_000_000_000 });
  const a = h.join('Lisey', 'tomato').id;
  const b = h.join('K-Dawg', 'cobalt').id;
  const d = h.join('Kiki', 'mint').id;
  h.openShow();
  h.host({ type: 'show.houseRules' });
  h.host({ type: 'show.announceFirstRule' });
  h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: h.state.social!.overlays[0].id } } as never);
  const host = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  const chaos = () => h.state.social!.chaos!;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id });
  const rule = () => h.state.social!.rules[0].id;
  const give = (owner: string, kind: string) => {
    const c = h.state.social!.chaos ?? (h.state.social!.chaos = { cases: [], bounty: null, bounties: [], tokens: [], effects: [], extras: [], discovered: [], wheel: null, wheelsDone: [] });
    const id = `t-${kind}-${owner}-${c.tokens.length}`;
    c.tokens.push({ id, ownerId: owner, kind: kind as never, gotAt: h.now, gameIndex: 0, usedAt: null, targetId: null, privilegeId: null });
    return id;
  };
  /** Into Game 1's typed stage with a question live (a running clock). */
  const liveQuestion = () => {
    h.state = { ...h.state, phase: 'gameIntro', gameIndex: 0 };
    h.host({ type: 'show.startGame' });
    const g = () => h.hostGame();
    while (g().stage.kind !== 'typed') {
      if (g().stepType === 'question') {
        h.game({ type: 'startQuestion', qid: g().question.id });
        h.game({ type: 'revealAnswer', qid: g().question.id });
      }
      h.next();
    }
    h.next();
    h.game({ type: 'startQuestion', qid: g().question.id });
    return g().question.id as string;
  };
  return { h, a, b, d, host, phone, chaos, pv, rule, give, liveQuestion };
}

describe('Outstanding forfeits and Buy Your Freedom', () => {
  it('only the host completes a shot; a contestant can’t self-certify; cancel ≠ done; closing the panel changes nothing', () => {
    const t = show();
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'r1' });
    t.h.clearTv(5000);
    const f = t.pv(t.a).social.forfeits;
    expect(f).toEqual([expect.objectContaining({ kind: 'rule', canBuy: true })]);
    expect(() => t.phone(t.a, { type: 'clearForfeit', kind: 'rule', id: f[0].id })).toThrow();
    expect(t.pv(t.a).social.forfeits).toHaveLength(1); // persists
    t.host({ type: 'cancelForfeit', kind: 'rule', id: f[0].id });
    expect(t.h.state.social!.incidents[0]).toMatchObject({ forfeit: 'cancelled', voided: false }); // the offence stays
    expect(t.pv(t.a).social.forfeits).toHaveLength(0);
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'r2' });
    t.h.clearTv(5000);
    t.host({ type: 'clearForfeit', kind: 'rule', id: t.h.state.social!.incidents[1].id });
    expect(t.h.state.social!.incidents[1].forfeit).toBe('cleared');
    expect(() => t.host({ type: 'clearForfeit', kind: 'rule', id: t.h.state.social!.incidents[1].id })).toThrow(/already resolved/);
  });

  it('Buy Your Freedom: −10 championship only, one obligation, atomic and once; never a detention; a held TV announcement', () => {
    const t = show();
    t.h.state.ledger.push({ key: 'g1', contestantId: t.a, points: 5, gameId: 'big-fat-quiz', reason: '', at: 0 });
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'r1' });
    t.h.clearTv(5000);
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'r2' });
    t.h.clearTv(5000);
    t.host({ type: 'headmaster', loserId: t.a, requestId: 'hm' });
    t.h.clearTv(5000);
    const [f1, f2, hm] = t.pv(t.a).social.forfeits;
    expect(hm).toMatchObject({ kind: 'headmaster', canBuy: false });
    const ledgerBefore = JSON.stringify(t.h.state.ledger);
    t.phone(t.a, { type: 'buyFreedom', kind: 'rule', id: f1.id });
    expect(totals(t.h.state)[t.a]).toBe(5 - 10); // negative is fine
    expect(JSON.stringify(t.h.state.ledger)).toBe(ledgerBefore); // round scores untouched
    expect(t.h.state.social!.incidents.find((i) => i.id === f1.id)).toMatchObject({ forfeit: 'bought', voided: false });
    expect(t.pv(t.a).social.forfeits.map((x: { id: string }) => x.id)).toEqual([f2.id, hm.id]); // the others stay
    expect(() => t.phone(t.a, { type: 'buyFreedom', kind: 'rule', id: f1.id })).toThrow(/already resolved/);
    expect(() => t.phone(t.a, { type: 'buyFreedom', kind: 'headmaster', id: hm.id })).toThrow(/Headmaster/);
    expect(() => t.phone(t.b, { type: 'buyFreedom', kind: 'rule', id: f2.id })).toThrow(/isn’t yours/);
    expect(t.h.state.production!.adjustments.filter((x) => x.id.startsWith('freedom:'))).toHaveLength(1);
    // Immunity and freedom can't both resolve one obligation.
    t.give(t.a, 'immunity');
    t.phone(t.a, { type: 'redeemImmunity', kind: 'rule', id: f2.id });
    expect(() => t.phone(t.a, { type: 'buyFreedom', kind: 'rule', id: f2.id })).toThrow(/already resolved/);
    // The TV: a major announcement (host experience amendment, 10 Dec), held until the Host clears it; no totals.
    t.h.advance(100);
    const tv = t.h.view({ role: 'tv' });
    expect(tv.social.overlay).toMatchObject({ kind: 'freedom', data: expect.objectContaining({ amount: -10, name: 'Lisey' }) });
    expect(JSON.stringify(tv.social.overlay)).not.toMatch(/total|score/i);
    t.h.advance(120_000);
    expect(t.h.view({ role: 'tv' }).social.overlay).toMatchObject({ kind: 'freedom' }); // still up after two minutes
    expect(t.h.view({ role: 'host' }).production.primary).toMatchObject({ testid: 'host-overlay-continue', label: '📺 Clear TV ▶' });
    const adj = t.h.state.production!.adjustments.length;
    t.h.clearTv();
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull();
    expect(t.h.state.production!.adjustments).toHaveLength(adj); // clearing never repeats the deduction
  });

  it('freedom on a shared (Partners) or redirected forfeit the contestant holds; never one the Host holds', () => {
    const t = show();
    t.phone(t.a, { type: 'usePower', tokenId: t.give(t.a, 'partners'), targetId: t.b });
    t.h.clearTv(6000);
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'p1' });
    t.h.clearTv(5000);
    const share = t.pv(t.b).social.forfeits.find((x: { kind: string }) => x.kind === 'extra');
    expect(share).toMatchObject({ reason: 'partner', canBuy: true });
    t.phone(t.b, { type: 'buyFreedom', kind: 'extra', id: share.id });
    expect(t.chaos().extras[0].status).toBe('bought');
    expect(totals(t.h.state)[t.b]).toBe(-10);
  });
});

describe('Power announcements interrupt like a real game show', () => {
  it('a power used mid-question freezes the clock and HOLDS until the host taps Resume; locked answers survive', () => {
    const t = show();
    const qid = t.liveQuestion();
    t.h.player(t.d, { type: 'lock', qid, text: 'Mars' });
    const run = () => (t.h.state.game as { run: { deadline: number; subs: Record<string, unknown> } }).run;
    const deadline = run().deadline;
    t.phone(t.a, { type: 'usePower', tokenId: t.give(t.a, 'silence'), targetId: t.b });
    t.h.advance(100);
    expect(t.h.state.social!.freeze).toBeTruthy();
    const ov = t.h.state.social!.overlays[0];
    expect(ov).toMatchObject({ kind: 'powerActivated', autoMs: null });
    expect(t.h.view({ role: 'host' }).production.primary).toMatchObject({ testid: 'host-overlay-continue', label: '▶ Resume the game' });
    t.h.advance(30_000); // the host chats for half a minute
    expect(t.h.state.social!.freeze).toBeTruthy();
    t.host({ type: 'dismissOverlay', overlayId: ov.id });
    t.h.advance(100);
    expect(t.h.state.social!.freeze).toBeFalsy();
    expect(run().deadline - deadline).toBeGreaterThanOrEqual(30_000); // the frozen time is handed back
    expect(run().subs[t.d]).toBeTruthy(); // the locked answer survived
  });

  it('between questions a power plays its entrance and HOLDS until the Host clears the TV (no game freeze)', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    t.phone(t.a, { type: 'usePower', tokenId: t.give(t.a, 'partners'), targetId: t.b });
    t.h.advance(100);
    expect(t.h.state.social!.overlays[0]).toMatchObject({ kind: 'powerActivated', autoMs: null });
    t.h.advance(60_000);
    expect(t.h.state.social!.overlays).toHaveLength(1);
    expect(t.h.state.social!.freeze).toBeFalsy();
    expect(t.h.view({ role: 'host' }).production.primary).toMatchObject({ testid: 'host-overlay-continue', label: '📺 Clear TV ▶' });
    t.h.clearTv();
    expect(t.h.state.social!.overlays).toHaveLength(0);
  });
});

describe('Night in Numbers (exactly ten)', () => {
  it('challenges count once each (replays/steals don’t inflate); accusations, bounties and powers from genuine events; duration frozen', () => {
    expect(reachedChallenges('big-fat-quiz', { run: { qid: 'fff-1' } })).toEqual(['big-fat-quiz:fff-1']);
    expect(reachedChallenges('name-that-tune', { round: { trackId: 'ntt-01', maxRevealed: 0, result: null } })).toEqual([]); // not played yet
    expect(reachedChallenges('back-chat', { history: [{ index: 0, correct: null }, { index: 1, correct: true }], turn: { index: 2, verdict: null } })).toEqual(['back-chat:turn1']); // skipped turns don't count
    const t = show();
    const qid = t.liveQuestion();
    t.h.player(t.a, { type: 'lock', qid, text: 'x' });
    expect(() => t.h.game({ type: 'startQuestion', qid })).toThrow(); // a repeat is refused anyway
    const c = t.h.state.production!.challenges!;
    expect(new Set(c).size).toBe(c.length);
    t.host({ type: 'placeBounty', targetId: t.b, reward: 10 });
    t.phone(t.a, { type: 'claimBounty', ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    t.phone(t.d, { type: 'usePower', tokenId: t.give(t.d, 'aboveLaw'), targetId: t.b }); // armed = used
    t.give(t.d, 'framed'); // acquired, never used
    t.host({ type: 'headmaster', loserId: t.d, requestId: 'h1' });
    const r = computeRetro(t.h.state, (t.h.state.production!.showStartedAt ?? 0) + 3_725_000, t.h.env().whole);
    const v = (id: string) => r.find((x) => x.id === id)!.value;
    expect(r).toHaveLength(10);
    expect(v('offences')).toBe('1');
    expect(v('detentions')).toBe('1');
    expect(v('accusations')).toBe('1');
    expect(v('bounties')).toBe('1');
    expect(v('powers')).toBe('1');
    expect(v('duration')).toBe('1:02:05');
    expect(Number(v('challenges'))).toBeGreaterThanOrEqual(6);
  });
});

describe('Rehearsal recovery', () => {
  it('a jump clears a stale freeze/pause and still gives the round its rule and its own wheel (straight to the spins)', () => {
    const t = show({ rehearsal: true });
    t.liveQuestion();
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'x' });
    t.h.advance(100);
    expect(t.h.state.social!.freeze).toBeTruthy();
    t.h.host({ type: 'show.jumpToGame', gameIndex: 3 });
    expect(t.h.state.social!.freeze).toBeNull();
    expect(t.h.state.phase).toBe('wheel');
    expect(t.h.view({ role: 'tv' }).social.chaos.wheel).toMatchObject({ stage: 'spinning', first: false });
    // Host recovery: seal spins for anyone missing — the TV never learns what anyone got.
    t.h.host({ type: 'show.wheelFinish' });
    expect(t.chaos().tokens.filter((x) => x.gameIndex === 3)).toHaveLength(3);
    expect(JSON.stringify(t.h.view({ role: 'tv' }).social)).not.toMatch(/"kind":"(immunity|partners|aboveLaw|snitches|executive|silence|framed)"/);
  });
});

describe('Terminology: Arron is the Host; the Headmaster is a rule', () => {
  it('no user-facing text calls the host "the Headmaster"', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const files: string[] = [];
    const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(tsx?|json)$/.test(e.name) && files.push(path.join(d, e.name))));
    walk('src');
    walk('content/show');
    const bad = /Headmaster[’']s (verdict|bounty)|by order of the Headmaster|Send to the Headmaster|the Headmaster (decides|approves|is on it|finds)|withdrawn by the Headmaster|with the Headmaster\b|copy the Headmaster\b/i;
    const hits = files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => bad.test(l) && !/^\s*(\/\/|\*)/.test(l)).map((l) => `${f}: ${l.trim().slice(0, 90)}`));
    expect(hits).toEqual([]);
  });
});

describe('One obligation at a time', () => {
  it('buying freedom (or cancelling) the offender’s forfeit leaves the partner’s shared forfeit outstanding', () => {
    const t = show();
    t.phone(t.a, { type: 'usePower', tokenId: t.give(t.a, 'partners'), targetId: t.b });
    t.h.clearTv(6000);
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'p1' });
    t.h.clearTv(5000);
    const own = t.pv(t.a).social.forfeits[0];
    t.phone(t.a, { type: 'buyFreedom', kind: 'rule', id: own.id });
    expect(t.chaos().extras[0]).toMatchObject({ holderId: t.b, status: 'outstanding' });
    expect(t.pv(t.b).social.forfeits).toHaveLength(1);
  });
});
