import { describe, expect, it } from 'vitest';
import { harness } from './helpers';
import { totals } from '../../src/engine/show';
import { accusationStats } from '../../src/engine/chaos';
import { computeRetro } from '../../src/engine/production';
import { MISSIONS } from '../../src/engine/missions';

/** Phase 4.2 (docs/19-phase-4-2.md): TV presentation of claims/meetings, optional claim VAR, Practice Mode. */

function show(opts: { rehearsal?: boolean } = {}) {
  const h = harness({}, { rehearsal: opts.rehearsal, random: () => 0.3, startNow: 1_796_000_000_000 });
  const a = h.join('Lisey', 'tomato').id;
  const b = h.join('K-Dawg', 'cobalt').id;
  const d = h.join('Kiki', 'mint').id;
  const host = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  const soc = () => h.state.social!;
  const m = () => soc().missions!;
  const shown = () => soc().overlays.find((o) => o.shownAt !== null) ?? null;
  const tvOverlay = () => h.view({ role: 'tv' }).social.overlay as { kind: string; data: Record<string, unknown> } | null;
  const dismiss = () => host({ type: 'dismissOverlay', overlayId: shown()!.id });
  /** The opening up to the sealed first wheel (Practice Mode is offered next). */
  const toSealedWheel = () => {
    h.openShow();
    h.host({ type: 'show.houseRules' });
    h.host({ type: 'show.announceFirstRule' });
    dismiss();
    h.host({ type: 'show.wheel' });
    h.host({ type: 'show.wheelFinish' }); // spins for everyone and seals
  };
  return { h, a, b, d, host, phone, soc, m, shown, tvOverlay, dismiss, toSealedWheel };
}

describe('Claims and meetings reach the TV (the Phase 4.2 presentation defect)', () => {
  it('root cause: an event made outside the presentation phases waited unseen; a sealed wheel is now a safe checkpoint', () => {
    const h = harness({}, { rehearsal: true, random: () => 0.3, startNow: 1_796_000_000_000 });
    h.host({ type: 'show.simSeat', contestantId: 'alise', sim: true }); // three simulated seats
    const t = { h, tvOverlay: () => h.view({ role: 'tv' }).social.overlay as { kind: string } | null };
    t.h.host({ type: 'show.jumpToGame', gameIndex: 1 }); // rehearsal: the round's wheel, spinning
    expect(t.h.state.phase).toBe('wheel');
    t.h.host({ type: 'show.simMission', kind: 'claim' });
    expect(t.tvOverlay()).toBeNull(); // live spins: it queues (the host queue shows it)
    t.h.host({ type: 'show.wheelFinish' }); // sealed → presents by itself
    expect(t.tvOverlay()).toMatchObject({ kind: 'missionClaim' });
  });

  it('a claim at a safe checkpoint presents at once; during a live question it queues and presents after the reveal, in order', () => {
    const t = show();
    t.toSealedWheel();
    t.h.host({ type: 'show.introduceGame' }); // Act I (competitive)
    t.h.host({ type: 'show.introduceGame' }); // Game 1 title
    t.h.host({ type: 'show.startGame' });
    const g = () => t.h.hostGame();
    while (g().stepType !== 'question') t.h.next();
    t.h.game({ type: 'startQuestion', qid: g().question.id });
    t.phone(t.a, { type: 'missionClaim', missionId: t.m().assigned[t.a][0] });
    t.phone(t.b, { type: 'callMeeting', accusedId: t.d });
    t.h.advance(5000);
    expect(t.tvOverlay()).toBeNull(); // a live question is never interrupted
    t.h.game({ type: 'revealAnswer', qid: g().question.id });
    t.h.advance(1000);
    expect(t.tvOverlay()).toBeNull(); // still inside the quiet spell after the reveal
    t.h.advance(3000);
    expect(t.tvOverlay()).toMatchObject({ kind: 'missionClaim' }); // first in, first on
    expect(() => t.h.game({ type: 'next' })).toThrow(/moment on the TV/);
    t.host({ type: 'missionVerdict', eventId: t.m().events[0].id, approve: false });
    t.dismiss();
    t.h.advance(500);
    expect(t.tvOverlay()).toMatchObject({ kind: 'emergency' }); // then the next one, by itself
  });

  it('the running order waits while a claim is undecided on the TV', () => {
    const t = show();
    t.toSealedWheel();
    t.h.host({ type: 'show.introduceGame' }); // Act I
    t.phone(t.a, { type: 'missionClaim', missionId: t.m().assigned[t.a][0] });
    expect(t.tvOverlay()).toMatchObject({ kind: 'missionClaim' });
    expect(() => t.h.host({ type: 'show.introduceGame' })).toThrow(/moment on the TV/);
  });
});

describe('Optional contextual VAR on completion claims', () => {
  it('VAR → Approve and VAR → Deny use the same resolution (once); direct Approve still works', () => {
    const t = show();
    t.toSealedWheel();
    t.h.host({ type: 'show.introduceGame' });
    const [m1, m2] = t.m().assigned[t.a];
    t.phone(t.a, { type: 'missionClaim', missionId: m1 });
    const e1 = t.m().events[0];
    t.host({ type: 'claimVar', eventId: e1.id });
    expect(t.tvOverlay()!.data).toMatchObject({ stage: 'var' });
    expect(t.soc().varLog!.at(-1)).toMatchObject({ context: 'mission', eventId: e1.id });
    t.host({ type: 'missionVerdict', eventId: e1.id, approve: true });
    expect(t.m().records[m1].status).toBe('completed');
    expect(t.m().ledger.filter((x) => x.key === `mission:${m1}`)).toHaveLength(1);
    expect(t.soc().varLog!.at(-1)).toMatchObject({ verdict: 'approved' });
    expect(() => t.host({ type: 'missionVerdict', eventId: e1.id, approve: true })).toThrow();
    t.dismiss();
    t.phone(t.a, { type: 'missionClaim', missionId: m2 });
    const e2 = t.m().events[1];
    t.host({ type: 'claimVar', eventId: e2.id });
    t.host({ type: 'missionVerdict', eventId: e2.id, approve: false });
    expect(t.m().records[m2].status).toBe('active');
    expect(JSON.stringify(t.h.view({ role: 'tv' }))).not.toContain(MISSIONS.find((x) => x.id === m2)!.objective);
  });
});

describe('Practice Mode (immediately before Game 01)', () => {
  it('placement: after the sealed first wheel; END PRACTICE → Act I → Game 01; genuine missions only count afterwards', () => {
    const t = show();
    t.toSealedWheel();
    expect(() => t.phone(t.a, { type: 'missionClaim', missionId: t.m().assigned[t.a][0] })).toThrow(/open once the games begin/);
    t.h.host({ type: 'show.practice' });
    expect(t.h.state.phase).toBe('practice');
    expect(() => t.phone(t.a, { type: 'missionClaim', missionId: t.m().assigned[t.a][0] })).toThrow(/practice claim/);
    t.h.host({ type: 'show.endPractice' });
    expect(t.h.state.phase).toBe('actTitle');
    expect(t.soc().competitiveAt).toBeTruthy();
    t.phone(t.a, { type: 'missionClaim', missionId: t.m().assigned[t.a][0] }); // now genuine
    expect(t.m().events.at(-1)!.practice).toBeFalsy();
    expect(t.m().events.at(-1)!.missionId).toBe(t.m().assigned[t.a][0]);
  });

  it('the genuine TV sequences with generic practice verdicts; one try per control; complete isolation; everything discarded at the end', () => {
    const t = show();
    t.toSealedWheel();
    const before = { totals: totals(t.h.state), records: JSON.stringify(t.m().records), retro: JSON.stringify(computeRetro(t.h.state, t.h.now, t.h.env().whole).filter((x) => x.id !== 'duration')) };
    t.h.host({ type: 'show.practice' });
    const rule = t.soc().rules[0].id;
    // Practice claim → MISSION COMPLETED? → VAR → approved: generic, no real mission, no points.
    t.phone(t.a, { type: 'missionClaim', missionId: 'practice' });
    expect(() => t.phone(t.a, { type: 'missionClaim', missionId: 'practice' })).toThrow(/tried that one/);
    expect(t.tvOverlay()).toMatchObject({ kind: 'missionClaim', data: { practice: true } });
    const c = t.m().events[0];
    t.host({ type: 'claimVar', eventId: c.id });
    t.host({ type: 'missionVerdict', eventId: c.id, approve: true });
    expect(t.tvOverlay()!.data).toMatchObject({ verdict: 'approved', title: 'Practice mission' });
    for (const def of MISSIONS) expect(JSON.stringify(t.h.view({ role: 'tv' }))).not.toContain(def.objective);
    t.dismiss();
    // Practice emergency meeting → mandatory VAR → confirm: generic, no selection, nothing touched.
    t.phone(t.b, { type: 'callMeeting', accusedId: t.a });
    const e = t.m().events[1];
    expect(t.tvOverlay()).toMatchObject({ kind: 'emergency' });
    expect(() => t.host({ type: 'meetingVerdict', eventId: e.id, confirm: true })).toThrow(/VAR/);
    t.host({ type: 'meetingVar', eventId: e.id });
    t.host({ type: 'meetingVerdict', eventId: e.id, confirm: true });
    expect(t.m().events[1].status).toBe('confirmed');
    expect(t.tvOverlay()!.data).toMatchObject({ verdict: 'confirmed', title: 'Practice exposure' });
    t.dismiss();
    // Practice digital report (Guilty) and a verbal one (Not guilty): no offence, no points, no statistics.
    t.phone(t.d, { type: 'accuse', accusedId: t.a, ruleId: rule });
    t.host({ type: 'verdict', caseId: t.soc().chaos!.cases[0].id, guilty: true });
    expect(() => t.phone(t.d, { type: 'accuse', accusedId: t.b, ruleId: rule })).toThrow(/tried that one/);
    t.dismiss();
    t.host({ type: 'verbalReport', offenderId: t.b, ruleId: rule, reporterId: t.a });
    t.host({ type: 'caseVar', caseId: t.soc().chaos!.cases[1].id });
    t.host({ type: 'verdict', caseId: t.soc().chaos!.cases[1].id, guilty: false });
    t.dismiss();
    // Practice bounty + a claim on it.
    t.host({ type: 'placeBounty', targetId: t.d, reward: 20 });
    t.h.advance(8000);
    t.phone(t.b, { type: 'claimBounty', ruleId: rule });
    t.host({ type: 'verdict', caseId: t.soc().chaos!.cases[2].id, guilty: true });
    t.dismiss();
    // The Host's own call-outs only play on the TV.
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: rule, requestId: 'p1' });
    expect(t.soc().incidents).toHaveLength(0);
    // Powers wait for the real thing.
    t.soc().chaos!.tokens.push({ id: 'tp', ownerId: t.a, kind: 'silence', gotAt: t.h.now, gameIndex: 0, usedAt: null, targetId: null, privilegeId: null });
    expect(() => t.phone(t.a, { type: 'usePower', tokenId: 'tp', targetId: t.b })).toThrow(/once the games begin/);
    // Host participation view.
    expect(t.soc().practice!.used).toEqual({ [t.a]: ['claim'], [t.b]: ['meeting', 'bounty'], [t.d]: ['report'] });
    // A pending practice claim left over when practice ends can never execute.
    t.phone(t.d, { type: 'missionClaim', missionId: 'practice' });
    t.h.host({ type: 'show.endPractice' });
    expect(t.m().events.some((x) => x.practice)).toBe(false);
    expect(t.soc().chaos!.cases).toHaveLength(0);
    expect(t.soc().chaos!.bounty).toBeNull();
    expect(t.soc().chaos!.bounties).toHaveLength(0);
    expect((t.soc().varLog ?? []).some((v) => v.practice)).toBe(false);
    expect(t.soc().overlays.some((o) => o.data.practice)).toBe(false);
    expect(totals(t.h.state)).toEqual(before.totals);
    expect(JSON.stringify(t.m().records)).toBe(before.records);
    expect(t.m().ledger).toEqual([]);
    expect(t.soc().chaos!.extras).toEqual([]);
    expect(accusationStats(t.h.state)).toEqual({ [t.a]: { grass: 0, failed: 0 }, [t.b]: { grass: 0, failed: 0 }, [t.d]: { grass: 0, failed: 0 } });
    expect(JSON.stringify(computeRetro(t.h.state, t.h.now, t.h.env().whole).filter((x) => x.id !== 'duration'))).toBe(before.retro);
    expect(t.soc().rules).toHaveLength(1); // rules, profiles and dossiers preserved
    expect(t.h.state.phase).toBe('actTitle');
  });

  it('survives a restart (state reload) mid-practice', () => {
    const t = show();
    t.toSealedWheel();
    t.h.host({ type: 'show.practice' });
    t.phone(t.a, { type: 'missionClaim', missionId: 'practice' });
    t.h.state = structuredClone(t.h.state);
    expect(t.h.state.phase).toBe('practice');
    expect(t.tvOverlay()).toMatchObject({ kind: 'missionClaim', data: { practice: true } });
    expect(t.h.view({ role: 'player', contestantId: t.a }).social.missions.practice).toEqual({ on: true, used: ['claim'] });
  });
});
