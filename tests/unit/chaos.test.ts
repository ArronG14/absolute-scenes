import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { harness } from './helpers';
import { totals } from '../../src/engine/show';
import { computeAwards } from '../../src/engine/production';
import { EFFECT_MS, PARTNERS_MS, POWER_KINDS, WHEEL_ODDS, WHEEL_POWERS, pickWheelPower, wheelSlices } from '../../src/shared/chaos';
import { wholeShow } from './helpers';

/** Phase 3 — The Chaos Expansion (docs/14-phase-3.md): accusations, bounty, the wheel, the seven powers. */

const FTL = lineupIndex('finish-that-lyric');

function show(random?: () => number) {
  const h = harness({}, { random });
  const a = h.join('Lisey', 'tomato').id;
  const b = h.join('K-Dawg', 'cobalt').id;
  const d = h.join('Kiki', 'mint').id;
  h.openShow();
  h.host({ type: 'show.houseRules' });
  h.host({ type: 'show.announceFirstRule' });
  h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: h.state.social!.overlays[0].id } });
  const host = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  const chaos = () => h.state.social!.chaos!;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id });
  const rule = () => h.state.social!.rules[0].id;
  const clearTv = () => {
    for (let i = 0; i < 10 && h.state.social!.overlays.length; i++) {
      const o = h.state.social!.overlays[0];
      if (o.shownAt !== null && o.autoMs === null) host({ type: 'dismissOverlay', overlayId: o.id });
      else h.advance(8000);
    }
  };
  /** Give a contestant a power directly (the wheel is tested separately). */
  const give = (owner: string, kind: string) => {
    const c = h.state.social!.chaos ?? (h.state.social!.chaos = { cases: [], bounty: null, bounties: [], tokens: [], effects: [], extras: [], discovered: [], wheel: null, wheelsDone: [] });
    const id = `t-${kind}-${owner}-${c.tokens.length}`;
    c.tokens.push({ id, ownerId: owner, kind: kind as never, gotAt: h.now, gameIndex: 0, usedAt: null, targetId: null, privilegeId: null });
    return id;
  };
  return { h, a, b, d, host, phone, chaos, pv, rule, clearTv, give };
}

describe('Accusations and verdicts', () => {
  it('guilty: one offence on the accused, forfeit, Certified Grass +5 for the reporter (championship only); duplicates refused', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    const before = totals(t.h.state);
    t.phone(t.a, { type: 'accuse', accusedId: t.b, ruleId: t.rule() });
    expect(() => t.phone(t.a, { type: 'accuse', accusedId: t.d, ruleId: t.rule() })).toThrow(/still waiting/);
    expect(() => t.phone(t.d, { type: 'accuse', accusedId: t.b, ruleId: t.rule() })).toThrow(/already reported/);
    expect(() => t.phone(t.d, { type: 'accuse', accusedId: t.d, ruleId: t.rule() })).toThrow(/yourself/);
    const k = t.chaos().cases[0];
    expect(t.h.state.social!.overlays.at(-1)).toMatchObject({ kind: 'accusation', autoMs: null, data: { caseId: k.id, verdict: null } });
    expect(t.h.view({ role: 'host' }).production.primary).toBeNull(); // the desk waits for the verdict
    t.host({ type: 'verdict', caseId: k.id, guilty: true });
    expect(() => t.host({ type: 'verdict', caseId: k.id, guilty: false })).toThrow(/already/);
    const offences = t.h.state.social!.incidents.filter((i) => !i.voided);
    expect(offences).toHaveLength(1);
    expect(offences[0]).toMatchObject({ offenderId: t.b, source: 'accusation', reporterId: t.a, forfeit: 'outstanding' });
    expect(totals(t.h.state)).toEqual({ ...before, [t.a]: before[t.a] + 5 }); // producer, 9 Dec: +5 to the reporter (championship only)
    expect(t.h.state.ledger.some((e) => e.reason.includes('Certified'))).toBe(false); // never round points
    expect(t.h.state.social!.overlays.find((o) => o.data.caseId === k.id)).toMatchObject({ autoMs: null, data: { verdict: 'guilty' } }); // Correction 01: held until the Host clears it
  });

  it('not guilty: reporter −5 (Contempt of Quiz, championship only), accused gets nothing; round scores untouched', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    t.h.state.ledger.push({ key: 'x', contestantId: t.a, points: 10, gameId: 'big-fat-quiz', reason: '', at: 0 });
    t.phone(t.a, { type: 'accuse', accusedId: t.b, ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: false });
    expect(totals(t.h.state)[t.a]).toBe(5);
    expect(t.h.state.ledger.filter((e) => e.contestantId === t.a).reduce((x, e) => x + e.points, 0)).toBe(10); // game ledger unchanged
    expect(t.h.state.social!.incidents).toHaveLength(0);
    expect(t.h.state.production!.adjustments.at(-1)).toMatchObject({ contestantId: t.a, amount: -5, reason: 'Contempt of Quiz' });
  });

  it('awards: Biggest Snitch and Serial Accuser from contestants’ reports only; High Roller / Financial Ruin gone', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    t.phone(t.a, { type: 'accuse', accusedId: t.b, ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    t.phone(t.d, { type: 'accuse', accusedId: t.a, ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[1].id, guilty: false });
    t.host({ type: 'ruleBreak', offenderId: t.d, ruleId: t.rule(), requestId: 'h1' }); // host-originated: no commendation
    const { list } = computeAwards(t.h.state, wholeShow);
    expect(list.map((x) => x.id)).toEqual(expect.arrayContaining(['biggest-snitch', 'serial-accuser']));
    expect(list.map((x) => x.id)).not.toContain('high-roller');
    expect(list.find((x) => x.id === 'biggest-snitch')!.winners.map((w) => w.id)).toEqual([t.a]);
    expect(list.find((x) => x.id === 'serial-accuser')!.winners.map((w) => w.id)).toEqual([t.d]);
  });

  it('a report interrupts a running game: frozen until the verdict, then the clock carries on', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'gameIntro', gameIndex: 0 };
    t.h.host({ type: 'show.startGame' });
    const g = () => t.h.hostGame();
    while (g().stage.kind !== 'typed') {
      if (g().stepType === 'question') {
        t.h.game({ type: 'startQuestion', qid: g().question.id });
        t.h.game({ type: 'revealAnswer', qid: g().question.id });
      }
      t.h.next();
    }
    t.h.next();
    t.h.game({ type: 'startQuestion', qid: g().question.id });
    t.phone(t.a, { type: 'accuse', accusedId: t.b, ruleId: t.rule() });
    expect(t.h.state.social!.freeze).toBeTruthy();
    expect(() => t.h.player(t.b, { type: 'lock', qid: g().question.id, text: 'x' })).toThrow(/Hold on/);
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    t.h.advance(6500);
    expect(t.h.state.social!.freeze).toBeTruthy(); // the verdict holds (Correction 01)…
    t.host({ type: 'dismissOverlay', overlayId: t.h.state.social!.overlays[0].id });
    expect(t.h.state.social!.freeze).toBeFalsy(); // …until the Host resumes
  });
});

describe('The Headmaster’s Bounty', () => {
  it('first bounty: wanted poster + held tutorial with the real amounts; one at a time; claim success pays out and removes it', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    t.host({ type: 'placeBounty', targetId: t.b, reward: 20 });
    expect(() => t.host({ type: 'placeBounty', targetId: t.d, reward: 10 })).toThrow(/already active/);
    const kinds = t.h.state.social!.overlays.map((o) => o.kind);
    expect(kinds.slice(-2)).toEqual(['bounty', 'bountyTutorial']);
    expect(t.h.state.social!.overlays.at(-1)).toMatchObject({ autoMs: null, data: { reward: 20, half: 10 } });
    expect(t.h.view({ role: 'tv' }).social.chaos.bounty).toMatchObject({ targetId: t.b, reward: 20 });
    expect(() => t.phone(t.b, { type: 'claimBounty', ruleId: t.rule() })).toThrow(/yourself/);
    t.phone(t.a, { type: 'claimBounty', ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    expect(totals(t.h.state)[t.a]).toBe(20);
    expect(t.chaos().bounty).toBeNull();
    expect(t.h.state.social!.incidents[0]).toMatchObject({ offenderId: t.b, source: 'bounty' });
    // Second bounty: announcement only (no tutorial again).
    t.host({ type: 'placeBounty', targetId: t.d, reward: 15 });
    expect(t.h.state.social!.overlays.filter((o) => o.kind === 'bountyTutorial')).toHaveLength(1);
  });

  it('failed claim: half the reward (rounded up) instead of −5; the bounty stays; withdraw ends it', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    t.host({ type: 'placeBounty', targetId: t.b, reward: 15 });
    t.phone(t.a, { type: 'claimBounty', ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: false });
    expect(totals(t.h.state)[t.a]).toBe(-8);
    expect(t.h.state.production!.adjustments.at(-1)!.reason).toBe('Bounty Blunder');
    expect(t.chaos().bounty).toMatchObject({ targetId: t.b, status: 'active' });
    t.host({ type: 'withdrawBounty' });
    expect(t.chaos().bounty).toBeNull();
    expect(() => t.phone(t.d, { type: 'claimBounty', ruleId: t.rule() })).toThrow(/no bounty/);
  });

  it('the bounty cap comes from whole-show.json (bountyMax, default 200) and reaches the host view', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    expect(() => t.host({ type: 'placeBounty', targetId: t.b, reward: 201 })).toThrow(/1–200/);
    expect(() => t.host({ type: 'placeBounty', targetId: t.b, reward: 2.5 })).toThrow(/whole-number/);
    expect(t.h.view({ role: 'host' }).social.bountyMax).toBe(200);
    const small = harness({}, { whole: { ...wholeShow, bountyMax: 30 } });
    expect(small.view({ role: 'host' }).social.bountyMax).toBe(30);
    t.host({ type: 'placeBounty', targetId: t.b, reward: 200 });
    expect(t.chaos().bounty!.reward).toBe(200);
  });

  it('undoing a guilty bounty verdict removes the payout and restores the bounty', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    t.host({ type: 'placeBounty', targetId: t.b, reward: 10 });
    t.phone(t.a, { type: 'claimBounty', ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    t.host({ type: 'voidIncident', incidentId: t.h.state.social!.incidents[0].id });
    expect(totals(t.h.state)[t.a]).toBe(0);
    expect(t.chaos().bounty).toMatchObject({ targetId: t.b });
    expect(t.chaos().cases[0].status).toBe('voided');
  });
});

describe('The Wheel of Chaos', () => {
  it('one private spin per contestant per round; retries refused; seal spins for the missing; first discoveries explained once, anonymously', () => {
    let n = 0;
    const seq = [0.0, 0.2, 0.2, 0.9];
    const t = show(() => seq[n++ % seq.length]);
    // After the House Rules: the Host's Disciplinary Powers explainer is next; the wheel stays a secondary (skip).
    expect(t.h.view({ role: 'host' }).production.primary).toMatchObject({ testid: 'host-disciplinary-powers' });
    expect(t.h.view({ role: 'host' }).production.secondary).toContainEqual(expect.objectContaining({ testid: 'host-wheel' }));
    t.h.host({ type: 'show.wheel' });
    expect(t.h.state.phase).toBe('wheel');
    expect(() => t.phone(t.a, { type: 'spin' })).toThrow(/isn’t open/);
    // The first wheel: explainer → the six enabled powers' demos (no Above the Law), host-paced, before anyone spins.
    expect(t.h.view({ role: 'host' }).production.primary).toMatchObject({ testid: 'host-wheel-demos', label: 'The six powers ▶' });
    for (let i = 0; i < WHEEL_POWERS.length; i++) {
      t.h.host({ type: 'show.wheelDemo', step: i });
      expect(t.h.view({ role: 'tv' }).social.chaos.wheel).toMatchObject({ stage: 'demos', demo: i });
      expect(() => t.phone(t.a, { type: 'spin' })).toThrow(/isn’t open/);
    }
    expect(() => t.h.host({ type: 'show.wheelDemo', step: WHEEL_POWERS.length })).toThrow(/Unknown power/);
    expect(t.h.view({ role: 'host' }).production.primary.testid).toBe('host-wheel-open');
    t.h.host({ type: 'show.wheelOpen' });
    t.phone(t.a, { type: 'spin' });
    expect(() => t.phone(t.a, { type: 'spin' })).toThrow(/already spun/);
    t.phone(t.b, { type: 'spin' });
    // Private: Alise sees her own result; Keisha's phone and the TV never see Alise's.
    expect(t.pv(t.a).social.chaos.wheel).toMatchObject({ spun: true, result: 'immunity' });
    expect(JSON.stringify(t.h.view({ role: 'tv' }).social.chaos)).not.toContain('immunity');
    expect(t.pv(t.b).social.chaos.wheel.result).toBe('partners');
    t.h.host({ type: 'show.wheelFinish' }); // spins for Keira (recovery)
    expect(Object.keys(t.chaos().wheel!.spins)).toHaveLength(3);
    expect(t.chaos().tokens).toHaveLength(3);
    // Director's Cut: acquisitions are never announced — no tutorials, nothing on the TV about what was won.
    expect(t.h.state.social!.overlays.filter((o) => o.kind === 'powerTutorial' || o.kind === 'powerActivated')).toHaveLength(0);
    expect(JSON.stringify(t.h.view({ role: 'tv' }))).not.toMatch(/"(immunity|partners|aboveLaw|snitches|executive|silence|framed)"/);
    // Wheel immunity adds to the existing shield balance.
    expect(t.pv(t.a).social.immunity).toBe(1);
    t.clearTv();
    // Director's Cut: the first wheel closes the opening → Act I → Game 1's title sequence.
    t.h.host({ type: 'show.introduceGame' });
    expect(t.h.state).toMatchObject({ phase: 'actTitle', gameIndex: 0 });
    t.h.host({ type: 'show.introduceGame' });
    expect(t.h.state).toMatchObject({ phase: 'gameIntro', gameIndex: 0 });
    expect(t.h.state.production!.gameIntro.stage).toBe('title');
    expect(() => t.h.host({ type: 'show.wheel' })).toThrow();
  });
});

describe('Powers', () => {
  const live = () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    return t;
  };

  it('inventory privacy: no other phone, and not the TV, ever sees whose powers are whose', () => {
    const t = live();
    const above = t.give(t.a, 'aboveLaw');
    t.give(t.a, 'snitches');
    t.give(t.b, 'framed');
    t.phone(t.a, { type: 'usePower', tokenId: above, targetId: t.d });
    const mine = JSON.stringify(t.pv(t.a).social.chaos);
    expect(mine).toContain('snitches');
    expect(mine).not.toContain('framed');
    for (const v of [t.pv(t.b), t.pv(t.d), t.h.view({ role: 'tv' })]) {
      const j = JSON.stringify(v.social);
      expect(j).not.toContain('snitches');
      expect(j).not.toContain('aboveLaw'); // armed secretly: not even the target knows
      expect(j).not.toContain(above);
    }
    expect(JSON.stringify(t.pv(t.d).social)).not.toContain('framed');
  });

  it('recovery: a restart mid-case and mid-effect (persisted JSON) carries on exactly where it was', () => {
    const t = live();
    const tok = t.give(t.a, 'silence');
    t.phone(t.a, { type: 'usePower', tokenId: tok, targetId: t.b });
    t.clearTv();
    t.phone(t.d, { type: 'accuse', accusedId: t.b, ruleId: 'silence' });
    t.h.advance(30_000);
    const before = t.chaos().effects[0].remainingMs;
    // What the server does on boot: reload the persisted file.
    t.h.state = JSON.parse(JSON.stringify(t.h.state));
    expect(t.chaos().cases[0].status).toBe('pending');
    expect(t.h.view({ role: 'host' }).production.primary).toBeNull(); // the verdict card holds the desk
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    expect(t.h.state.social!.incidents.at(-1)).toMatchObject({ offenderId: t.b, reporterId: t.d });
    t.h.advance(1000);
    expect(t.chaos().effects[0].remainingMs).toBeLessThanOrEqual(before);
    expect(t.chaos().effects[0].endedAt).toBeNull();
  });

  it('Partners in Crime (one-way): the OWNER’s offences share the forfeit with the partner; the partner’s own never touch the owner; 5 min, pauses hold', () => {
    const t = live();
    const tok = t.give(t.a, 'partners');
    t.phone(t.a, { type: 'usePower', tokenId: tok, targetId: t.b });
    expect(t.h.view({ role: 'tv' }).social.chaos.effects[0]).toMatchObject({ kind: 'partners', people: [{ id: t.a }, { id: t.b }] });
    // The partner's independent offence: only the partner, the owner is unaffected.
    t.host({ type: 'ruleBreak', offenderId: t.b, ruleId: t.rule(), requestId: 'p0' });
    expect(t.chaos().extras).toHaveLength(0);
    // The owner's offence: owner gets the offence, the partner gets a shared forfeit (no offence of their own).
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'p1' });
    expect(t.h.state.social!.incidents.filter((i) => i.offenderId === t.b)).toHaveLength(1); // only their own p0
    expect(t.chaos().extras).toEqual([expect.objectContaining({ holderId: t.b, reason: 'partner', units: 1 })]);
    // The reverse direction is a different effect (allowed); the same direction twice is refused without spending.
    const again = t.give(t.a, 'partners');
    expect(() => t.phone(t.a, { type: 'usePower', tokenId: again, targetId: t.b })).toThrow(/already partners/);
    expect(t.chaos().tokens.find((x) => x.id === again)!.usedAt).toBeNull();
    // Pause for a minute: the countdown holds.
    t.host({ type: 'pause', kind: 'intermission' });
    t.h.advance(60_000);
    t.host({ type: 'resume' });
    t.h.advance(PARTNERS_MS - 1000);
    expect(t.chaos().effects[0].endedAt).toBeNull();
    t.h.advance(2000);
    expect(t.chaos().effects[0].endedAt).not.toBeNull();
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'p2' });
    expect(t.chaos().extras).toHaveLength(1); // expired: no more sharing
  });

  it('Bonnie & Clyde: a pair counts only shared AND jointly resolved partner forfeits, once each, unordered', async () => {
    const { bonnieAndClyde, computeAwards } = await import('../../src/engine/production');
    const t = live();
    t.phone(t.a, { type: 'usePower', tokenId: t.give(t.a, 'partners'), targetId: t.b });
    t.phone(t.b, { type: 'usePower', tokenId: t.give(t.b, 'partners'), targetId: t.a });
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'b1' }); // A → shares with B
    t.host({ type: 'ruleBreak', offenderId: t.b, ruleId: t.rule(), requestId: 'b2' }); // B → shares with A
    expect(Object.keys(bonnieAndClyde(t.h.state))).toHaveLength(0); // nothing resolved yet
    for (const inc of t.h.state.social!.incidents) t.host({ type: 'clearForfeit', kind: 'rule', id: inc.id });
    const shares = t.chaos().extras.filter((x) => x.reason === 'partner');
    t.host({ type: 'clearForfeit', kind: 'extra', id: shares[0].id });
    t.host({ type: 'cancelForfeit', kind: 'extra', id: shares[1].id }); // a safety cancel never counts
    const pairs = Object.values(bonnieAndClyde(t.h.state));
    expect(pairs).toEqual([{ ids: [t.a, t.b].sort(), count: 1 }]);
    const award = computeAwards(t.h.state, t.h.env().whole).list.find((a) => a.id === 'bonnie-clyde');
    expect(award?.winners.map((w) => w.id).sort()).toEqual([t.a, t.b].sort());
  });

  it('Above the Law: secret until it fires; doubles the next confirmed forfeit once; no duplicate on the same target', () => {
    const t = live();
    const tok = t.give(t.a, 'aboveLaw');
    t.phone(t.a, { type: 'usePower', tokenId: tok, targetId: t.b });
    expect(() => t.phone(t.d, { type: 'usePower', tokenId: t.give(t.d, 'aboveLaw'), targetId: t.b })).toThrow(/already above the law/);
    expect(JSON.stringify(t.pv(t.b))).not.toContain('aboveLaw');
    t.host({ type: 'ruleBreak', offenderId: t.b, ruleId: t.rule(), requestId: 'a1' });
    expect(t.h.state.social!.incidents[0].units).toBe(2);
    expect(t.h.state.social!.overlays.some((o) => o.kind === 'powerActivated' && o.data.power === 'aboveLaw')).toBe(true);
    t.h.advance(3000);
    t.host({ type: 'ruleBreak', offenderId: t.b, ruleId: t.rule(), requestId: 'a2' });
    expect(t.h.state.social!.incidents[1].units).toBe(1);
  });

  it('Snitches Get Stitches: after a guilty report, the forfeit goes to the reporter (offence and commendation stay put); one reaction only', () => {
    const t = live();
    t.give(t.b, 'snitches');
    t.give(t.b, 'framed');
    t.phone(t.a, { type: 'accuse', accusedId: t.b, ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    const inc = t.h.state.social!.incidents[0];
    t.phone(t.b, { type: 'react', power: 'snitches', incidentId: inc.id });
    expect(t.h.state.social!.incidents[0]).toMatchObject({ offenderId: t.b, forfeit: 'transferred' });
    expect(t.chaos().extras).toEqual([expect.objectContaining({ holderId: t.a, reason: 'snitch' })]);
    expect(() => t.phone(t.b, { type: 'react', power: 'framed', incidentId: inc.id, targetId: t.d })).toThrow(/already been dealt with/);
    expect(t.h.state.social!.incidents.filter((i) => i.offenderId === t.a)).toHaveLength(0);
  });

  it('Snitches (Phase 4.2): a rule break the HOST caught himself has no grass to punish — refused, power NOT consumed; a reported one transfers DOUBLE to the reporter, once', () => {
    const t = live();
    t.give(t.b, 'snitches');
    t.host({ type: 'ruleBreak', offenderId: t.b, ruleId: t.rule(), requestId: 'h1' });
    const inc = t.h.state.social!.incidents[0];
    expect(() => t.phone(t.b, { type: 'react', power: 'snitches', incidentId: inc.id })).toThrow(/Host caught it himself/);
    expect(t.chaos().tokens.find((x) => x.kind === 'snitches')!.usedAt).toBeNull(); // not consumed
    expect(t.h.state.social!.incidents[0].forfeit).toBe('outstanding');
    // Now Keira's report on Keisha (guilty): Keisha's forfeit is cancelled and Keira owes it twice.
    t.phone(t.d, { type: 'accuse', accusedId: t.b, ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    const inc2 = t.h.state.social!.incidents[1];
    const before = JSON.stringify(t.h.state.production!.adjustments);
    t.phone(t.b, { type: 'react', power: 'snitches', incidentId: inc2.id });
    expect(t.h.state.social!.incidents[1]).toMatchObject({ offenderId: t.b, forfeit: 'transferred' }); // the offence stays; the forfeit moved
    expect(t.chaos().extras).toEqual([expect.objectContaining({ holderId: t.d, reason: 'snitch', units: 2, incidentId: inc2.id })]);
    expect(JSON.stringify(t.h.state.production!.adjustments)).toBe(before); // never championship points
    const o = t.h.state.social!.overlays.find((x) => x.kind === 'powerActivated')!;
    expect(o.data).toMatchObject({ power: 'snitches', units: 2, host: false });
    // No repeats: the transferred forfeit can't be redirected again (and the token is spent).
    t.give(t.b, 'snitches');
    expect(() => t.phone(t.b, { type: 'react', power: 'snitches', incidentId: inc2.id })).toThrow(/already been dealt with/);
    expect(t.chaos().extras).toHaveLength(1);
  });

  it('Snitches never touches Headmaster detentions; I’ve Been Framed works on any confirmed rule break; immunity can waive a redirected forfeit', () => {
    const t = live();
    t.give(t.b, 'snitches');
    t.give(t.b, 'framed');
    t.host({ type: 'ruleBreak', offenderId: t.b, ruleId: t.rule(), requestId: 'f1' });
    const inc = t.h.state.social!.incidents[0];
    expect(() => t.phone(t.b, { type: 'react', power: 'framed', incidentId: inc.id, targetId: t.b })).toThrow(/another contestant/);
    t.phone(t.b, { type: 'react', power: 'framed', incidentId: inc.id, targetId: t.d });
    const x = t.chaos().extras[0];
    expect(x).toMatchObject({ holderId: t.d, reason: 'framed' });
    t.give(t.d, 'immunity');
    t.phone(t.d, { type: 'redeemImmunity', kind: 'extra', id: x.id });
    expect(t.chaos().extras[0].status).toBe('waived');
    expect(() => t.phone(t.d, { type: 'redeemImmunity', kind: 'extra', id: x.id })).toThrow(/already resolved/);
  });

  it('Silence, Peasant: a reportable temporary rule while it lasts; Executive Order uses the approval flow and is consumed only on approval', () => {
    const t = live();
    t.phone(t.a, { type: 'usePower', tokenId: t.give(t.a, 'silence'), targetId: t.b });
    expect(t.pv(t.d).social.chaos.accusable.find((x: { id: string }) => x.id === t.b).rules.map((r: { id: string }) => r.id)).toContain('silence');
    t.phone(t.d, { type: 'accuse', accusedId: t.b, ruleId: 'silence' });
    t.host({ type: 'verdict', caseId: t.chaos().cases[0].id, guilty: true });
    expect(t.h.state.social!.incidents[0]).toMatchObject({ ruleTitle: 'SILENCE, PEASANT', offenderId: t.b });
    expect(t.h.state.social!.rules).toHaveLength(1); // temporary restrictions never take a House Rule slot
    const exec = t.give(t.d, 'executive');
    t.phone(t.d, { type: 'usePower', tokenId: exec });
    const priv = t.h.state.social!.privileges.at(-1)!;
    t.phone(t.d, { type: 'submitRule', privilegeId: priv.id, title: 'No phones', text: 'Phones face down' });
    t.host({ type: 'rejectRule', privilegeId: priv.id });
    expect(t.chaos().tokens.find((x) => x.id === exec)).toMatchObject({ usedAt: null, privilegeId: null }); // returned
    t.phone(t.d, { type: 'usePower', tokenId: exec });
    const p2 = t.h.state.social!.privileges.at(-1)!;
    t.phone(t.d, { type: 'submitRule', privilegeId: p2.id, title: 'No phones', text: 'Phones face down' });
    t.host({ type: 'approveRule', privilegeId: p2.id });
    expect(t.chaos().tokens.find((x) => x.id === exec)!.usedAt).not.toBeNull();
    expect(t.h.state.social!.rules.map((r) => r.title)).toContain('No phones');
  });

  it('immunity waiving a shared original also cancels the partner’s share; points from powers never touch round scores', () => {
    const t = live();
    t.phone(t.a, { type: 'usePower', tokenId: t.give(t.a, 'partners'), targetId: t.b });
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'w1' });
    t.give(t.a, 'immunity');
    t.phone(t.a, { type: 'redeemImmunity', kind: 'rule', id: t.h.state.social!.incidents[0].id });
    expect(t.chaos().extras[0]).toMatchObject({ holderId: t.b, status: 'waived' });
    expect(t.h.state.ledger).toEqual([]);
  });
});

describe('Rehearsal: simulated seats spin the wheel', () => {
  it('is covered with the sims tests', () => {
    expect(FTL).toBe(lineupIndex('finish-that-lyric'));
  });
});

describe('Wheel of Chaos odds (production acceptance, 10 Dec)', () => {
  it('six enabled powers: 19 % each, Executive Order 5 %, Above the Law 0 % (kept, never newly awarded)', () => {
    expect(WHEEL_ODDS.reduce((a, o) => a + o.percent, 0)).toBe(100);
    expect(Object.fromEntries(WHEEL_ODDS.map((o) => [o.kind, o.percent]))).toEqual({ immunity: 19, partners: 19, snitches: 19, executive: 5, silence: 19, framed: 19 });
    expect(WHEEL_POWERS).not.toContain('aboveLaw');
    expect(POWER_KINDS).toContain('aboveLaw'); // the power itself is preserved for saved shows
    // Exact distribution over a fine uniform grid.
    const counts: Record<string, number> = {};
    const N = 100_000;
    for (let i = 0; i < N; i++) {
      const k = pickWheelPower((i + 0.5) / N); // cell centres (avoids float edges like 0.57 * 100 = 56.999…)
      counts[k] = (counts[k] ?? 0) + 1;
    }
    expect(counts).toEqual({ immunity: 19_000, partners: 19_000, snitches: 19_000, executive: 5_000, silence: 19_000, framed: 19_000 });
    expect(pickWheelPower(0)).toBe('immunity');
    expect(pickWheelPower(0.999999999)).toBe('framed');
    expect(pickWheelPower(1)).toBe('framed');
    // The drawn slices match the odds exactly.
    for (const sl of wheelSlices()) expect(sl.size).toBeCloseTo(WHEEL_ODDS.find((o) => o.kind === sl.kind)!.percent / 100, 10);
    expect(wheelSlices().reduce((a, x) => a + x.size, 0)).toBeCloseTo(1, 10);
  });

  it('the server spin uses the weights: every random value is a weighted, enabled power', () => {
    let r = 0;
    const t = show(() => r);
    t.h.host({ type: 'show.wheel' });
    t.h.host({ type: 'show.wheelOpen' });
    for (const [id, x] of [[t.a, 0.18], [t.b, 0.6], [t.d, 0.62]] as const) {
      r = x;
      t.phone(id, { type: 'spin' });
    }
    expect(t.chaos().tokens.map((x) => x.kind)).toEqual(['immunity', 'executive', 'silence']);
    expect(pickWheelPower(0.6)).toBe('executive');
    expect(pickWheelPower(0.62)).toBe('silence');
  });

  it('a saved show’s Above the Law still works (compatibility)', () => {
    const t = show();
    const tok = t.give(t.a, 'aboveLaw');
    t.phone(t.a, { type: 'usePower', tokenId: tok, targetId: t.b });
    expect(t.chaos().tokens.find((x) => x.id === tok)).toMatchObject({ targetId: t.b });
  });
});
