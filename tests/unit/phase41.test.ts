import { describe, expect, it } from 'vitest';
import { harness } from './helpers';
import { totals } from '../../src/engine/show';
import { accusationStats } from '../../src/engine/chaos';
import { computeRetro } from '../../src/engine/production';

/** Phase 4.1 (docs/18-phase-4-1.md): verbal reports with the reporter's credit, verbal bounty claims, duplicates. */

function show() {
  const h = harness({}, { random: () => 0.3, startNow: 1_796_000_000_000 });
  const a = h.join('Lisey', 'tomato').id;
  const b = h.join('K-Dawg', 'cobalt').id;
  const d = h.join('Kiki', 'mint').id;
  const host = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  const soc = () => h.state.social!;
  const shown = () => soc().overlays.find((o) => o.shownAt !== null) ?? null;
  h.openShow();
  h.host({ type: 'show.houseRules' });
  h.host({ type: 'show.announceFirstRule' });
  host({ type: 'dismissOverlay', overlayId: shown()!.id });
  h.host({ type: 'show.introduceGame' }); // Act I
  const rule = soc().rules[0].id;
  return { h, a, b, d, host, phone, soc, shown, rule };
}

describe('Verbal reports (the Host logs a call-out with the reporter’s credit)', () => {
  it('guilty: the same consequences as a phone report — offence, Certified Grass statistic, Snitches targets the reporter', () => {
    const t = show();
    t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.b, requestId: 'v1' });
    const k = t.soc().chaos!.cases[0];
    expect(k).toMatchObject({ kind: 'accusation', channel: 'verbal', reporterId: t.b, accusedId: t.a, status: 'pending' });
    expect(t.shown()).toMatchObject({ kind: 'accusation' });
    expect(t.shown()!.data).toMatchObject({ channel: 'verbal' });
    t.host({ type: 'verdict', caseId: k.id, guilty: true });
    expect(t.soc().incidents[0]).toMatchObject({ offenderId: t.a, source: 'accusation', reporterId: t.b, caseId: k.id });
    expect(accusationStats(t.h.state)[t.b]).toEqual({ grass: 1, failed: 0 });
    // +5 to the credited reporter (same as a phone report); voiding the offence takes it back.
    expect(t.h.state.production!.adjustments.at(-1)).toMatchObject({ contestantId: t.b, amount: 5 });
    // Snitches Get Stitches sends Lisey's forfeit to the actual reporter, K-Dawg (not the Host).
    t.soc().chaos!.tokens.push({ id: 'tsn', ownerId: t.a, kind: 'snitches', gotAt: t.h.now, gameIndex: 0, usedAt: null, targetId: null, privilegeId: null });
    t.phone(t.a, { type: 'react', power: 'snitches', incidentId: t.soc().incidents[0].id });
    expect(t.soc().chaos!.extras.at(-1)).toMatchObject({ holderId: t.b, reason: 'snitch', units: 2 }); // Phase 4.2: doubled
    expect(t.soc().incidents[0].forfeit).toBe('transferred'); // Lisey's own is cancelled
  });

  it('not guilty: the reporter takes the existing Contempt of Quiz penalty (−5), like a failed phone report', () => {
    const t = show();
    const before = totals(t.h.state)[t.b];
    t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.b });
    t.host({ type: 'verdict', caseId: t.soc().chaos!.cases[0].id, guilty: false });
    expect(totals(t.h.state)[t.b]).toBe(before - 5);
    expect(accusationStats(t.h.state)[t.b]).toEqual({ grass: 0, failed: 1 });
    expect(t.soc().incidents).toHaveLength(0);
  });

  it('a voided guilty report takes the +5 back', () => {
    const t = show();
    const before = totals(t.h.state)[t.b];
    t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.b });
    t.host({ type: 'verdict', caseId: t.soc().chaos!.cases[0].id, guilty: true });
    expect(totals(t.h.state)[t.b]).toBe(before + 5);
    t.host({ type: 'voidIncident', incidentId: t.soc().incidents[0].id });
    expect(totals(t.h.state)[t.b]).toBe(before);
  });

  it('host-witnessed stays host-originated: no reporter credit (and no Snitches target)', () => {
    const t = show();
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule, requestId: 'r1' });
    expect(t.soc().incidents[0]).toMatchObject({ source: 'host', reporterId: null });
    expect(t.soc().chaos!.cases).toHaveLength(0);
    expect(accusationStats(t.h.state)[t.b]).toEqual({ grass: 0, failed: 0 });
  });

  it('contextual VAR works on a verbal report and the verdict still decides it', () => {
    const t = show();
    t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.d });
    const k = t.soc().chaos!.cases[0];
    t.host({ type: 'caseVar', caseId: k.id });
    expect(t.soc().varLog!.at(-1)).toMatchObject({ context: 'houseRule', eventId: k.id });
    t.host({ type: 'verdict', caseId: k.id, guilty: true });
    expect(t.soc().varLog!.at(-1)).toMatchObject({ verdict: 'guilty' });
  });

  it('the offender can’t be the reporter; the Host CAN be reported (producer, 11 Dec) but never as a bounty', () => {
    const t = show();
    expect(() => t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.a })).toThrow();
    expect(() => t.host({ type: 'verbalReport', offenderId: 'host', ruleId: t.rule, reporterId: t.b, bounty: true })).toThrow();
    t.host({ type: 'verbalReport', offenderId: 'host', ruleId: t.rule, reporterId: t.b });
    expect(() => t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: 'host' })).toThrow(/who caught/);
  });
});

describe('Verbal bounty claims', () => {
  it('a credited bounty claim settles the active bounty once (reward to the reporter); an ordinary verbal report leaves it standing', () => {
    const t = show();
    t.host({ type: 'placeBounty', targetId: t.a, reward: 20 });
    // Not every verbal report is a bounty claim.
    t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.b });
    t.host({ type: 'verdict', caseId: t.soc().chaos!.cases[0].id, guilty: true });
    expect(t.soc().chaos!.bounty).toMatchObject({ targetId: t.a, status: 'active' });
    // Only on the bounty's target.
    expect(() => t.host({ type: 'verbalReport', offenderId: t.b, ruleId: t.rule, reporterId: t.d, bounty: true })).toThrow(/no bounty on them/);
    const before = totals(t.h.state)[t.d];
    t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.d, bounty: true });
    const k = t.soc().chaos!.cases[1];
    expect(k).toMatchObject({ kind: 'bounty', channel: 'verbal', reward: 20 });
    t.host({ type: 'verdict', caseId: k.id, guilty: true });
    expect(totals(t.h.state)[t.d]).toBe(before + 20);
    expect(t.soc().chaos!.bounty).toBeNull();
    // A digital claim now finds no bounty: no double settlement.
    expect(() => t.phone(t.b, { type: 'claimBounty', ruleId: t.rule })).toThrow(/no bounty/);
    expect(computeRetro(t.h.state, t.h.now, t.h.env().whole).find((x) => x.id === 'bounties')!.value).toBe('1');
  });

  it('a failed verbal bounty claim costs the reporter half the reward (Bounty Blunder), as on the phone', () => {
    const t = show();
    t.host({ type: 'placeBounty', targetId: t.a, reward: 20 });
    const before = totals(t.h.state)[t.b];
    t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.b, bounty: true });
    t.host({ type: 'verdict', caseId: t.soc().chaos!.cases[0].id, guilty: false });
    expect(totals(t.h.state)[t.b]).toBe(before - 10);
    expect(t.soc().chaos!.bounty).toMatchObject({ status: 'active' });
  });
});

describe('Duplicates (verbal and phone reports of the same incident)', () => {
  it('a second pending report of the same offence is refused; the Host can dismiss a duplicate with no penalty and no statistic', () => {
    const t = show();
    t.phone(t.b, { type: 'accuse', accusedId: t.a, ruleId: t.rule });
    expect(() => t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.d })).toThrow(/already reported/);
    t.host({ type: 'verdict', caseId: t.soc().chaos!.cases[0].id, guilty: true });
    // The same incident called out again after the verdict: the Host dismisses it as a duplicate.
    t.host({ type: 'verbalReport', offenderId: t.a, ruleId: t.rule, reporterId: t.d });
    const dup = t.soc().chaos!.cases[1];
    const before = totals(t.h.state)[t.d];
    t.host({ type: 'dismissCase', caseId: dup.id });
    expect(t.soc().chaos!.cases[1]).toMatchObject({ status: 'voided', dismissed: true });
    expect(totals(t.h.state)[t.d]).toBe(before);
    expect(accusationStats(t.h.state)[t.d]).toEqual({ grass: 0, failed: 0 });
    expect(t.soc().incidents).toHaveLength(1);
    expect(t.soc().overlays.some((o) => o.kind === 'accusation' && o.data.caseId === dup.id)).toBe(false);
    expect(() => t.host({ type: 'verdict', caseId: dup.id, guilty: true })).toThrow();
  });
});

describe('Three ordinary House Rules on every surface', () => {
  it('the TV and phones carry the three-rule limit', () => {
    const t = show();
    expect(t.h.view({ role: 'tv' }).social.maxRules).toBe(3);
    expect(t.h.view({ role: 'player', contestantId: t.a }).social.maxRules).toBe(3);
    expect(t.h.view({ role: 'host' }).social.maxRules).toBe(3);
  });
});
