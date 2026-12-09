import { describe, expect, it } from 'vitest';
import { harness } from './helpers';
import { join, playerAction, totals } from '../../src/engine/show';
import { MISSIONS, validateMissions } from '../../src/engine/missions';
import { MEMORY_DETAILS } from '../../src/engine/memoryQuestions';
import { PLANTED } from '../../src/shared/memoryBank';
import { MEMORY } from '../../src/shared/missions';

/** Phase 3.3 (docs/17-phase-3-3.md): Secret Missions, Emergency Meetings, contextual VAR, memory challenges, DECLASSIFIED. */

function show(opts: { rehearsal?: boolean; random?: () => number; noOnboarding?: boolean } = {}) {
  const h = harness({}, { rehearsal: opts.rehearsal, random: opts.random ?? (() => 0.3), startNow: 1_796_000_000_000, noOnboarding: opts.noOnboarding });
  const a = h.join('Lisey', 'tomato').id;
  const b = h.join('K-Dawg', 'cobalt').id;
  const d = h.join('Kiki', 'mint').id;
  const host = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  const m = () => h.state.social!.missions!;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id });
  const tv = () => h.view({ role: 'tv' });
  const shown = () => h.state.social!.overlays.find((o) => o.shownAt !== null) ?? null;
  const dismiss = () => host({ type: 'dismissOverlay', overlayId: shown()!.id });
  /** Opening through to Act I's title card (a presentable moment). */
  const toActI = () => {
    h.openShow();
    h.host({ type: 'show.houseRules' });
    h.host({ type: 'show.announceFirstRule' });
    dismiss();
    h.host({ type: 'show.introduceGame' }); // Act I title (wheel skipped)
    expect(h.state.phase).toBe('actTitle');
  };
  return { h, a, b, d, host, phone, m, pv, tv, shown, dismiss, toActI };
}

describe('Secret Missions: the bank and the allocation', () => {
  it('exactly twelve production missions with the approved names, tiers and values', () => {
    expect(validateMissions()).toEqual([]);
    expect(MISSIONS.map((x) => `${x.tier}:${x.points}:${x.title}`)).toEqual([
      'easy:10:Who Let the Dogs Out?', 'easy:10:Musical Chairs', 'easy:10:Identity Crisis',
      'medium:20:The Encore', 'medium:20:Team Spirit', 'medium:20:The Fortune Teller',
      'hard:30:The American', 'hard:30:Personal Spa', 'hard:30:Identity Theft',
      'extreme:40:Bad Hair Day', 'extreme:40:Supreme Authority', 'extreme:40:Rest in Peace',
    ]);
    expect(MISSIONS.find((x) => x.id === 'dogs')!.objective).toBe('Get both other contestants to bark like dogs at least twice each.');
  });

  it('four unique missions each, one per tier, every mission assigned exactly once, persisted (never re-drawn)', () => {
    const t = show();
    const as = t.m().assigned;
    const all = Object.values(as).flat();
    expect(all).toHaveLength(12);
    expect(new Set(all).size).toBe(12);
    for (const ids of Object.values(as)) {
      expect(ids.map((id) => MISSIONS.find((x) => x.id === id)!.tier)).toEqual(['easy', 'medium', 'hard', 'extreme']);
      expect(ids.reduce((n, id) => n + MISSIONS.find((x) => x.id === id)!.points, 0)).toBe(100);
    }
    const before = JSON.stringify(as);
    t.h.host({ type: 'show.releaseSeat', contestantId: t.a });
    t.h.advance(10_000);
    t.h.state = structuredClone(t.h.state); // a restart reloads the saved state
    expect(JSON.stringify(t.m().assigned)).toBe(before);
  });

  it('rehearsal draws its own allocation in its own state', () => {
    const live = show({ random: () => 0.1 });
    const reh = show({ rehearsal: true, random: () => 0.9 });
    expect(JSON.stringify(live.m().assigned)).not.toBe(JSON.stringify(reh.m().assigned));
  });

  it('privacy: a phone gets only its own dossier; the TV and rivals get nothing about it', () => {
    const t = show();
    const mine = t.pv(t.a).social.missions;
    expect(mine.cards.map((c: { id: string }) => c.id)).toEqual(t.m().assigned[t.a]);
    const theirs = JSON.stringify(t.pv(t.b));
    for (const id of t.m().assigned[t.a]) {
      const def = MISSIONS.find((x) => x.id === id)!;
      expect(theirs).not.toContain(def.objective);
      expect(theirs).not.toContain(`"${id}"`);
    }
    const tvJson = JSON.stringify(t.tv());
    for (const def of MISSIONS) expect(tvJson).not.toContain(def.objective);
    // The host sees every dossier.
    expect(t.h.view({ role: 'host' }).secret.defs).toHaveLength(12);
  });
});

describe('Onboarding and readiness', () => {
  it('Start Show waits for every contestant’s tour, briefing and I’M READY; progress persists; the host can override', () => {
    const t = show({ noOnboarding: true });
    expect(() => t.h.host({ type: 'show.startTrailer' })).toThrow(/I’M READY/);
    expect(t.h.view({ role: 'host' }).secret.readiness).toEqual({ alise: 'orientation', keisha: 'orientation', keira: 'orientation' });
    expect(t.tv().production.readiness).toEqual({ alise: 'gettingReady', keisha: 'gettingReady', keira: 'gettingReady' });
    const prof = (id: string, step: string) => {
      t.h.state = playerAction(t.h.state, id, { type: 'onboard', step }, t.h.env(), 'profile').state;
    };
    expect(() => prof(t.a, 'ready')).toThrow(/briefing/);
    prof(t.a, 'orientation');
    prof(t.a, 'briefing');
    prof(t.a, 'ready');
    prof(t.b, 'orientation');
    expect(t.h.view({ role: 'host' }).secret.readiness).toMatchObject({ alise: 'ready', keisha: 'briefing', keira: 'orientation' });
    expect(t.tv().production.readiness).toMatchObject({ alise: 'ready', keisha: 'gettingReady' });
    // Re-doing a step never resets progress.
    prof(t.a, 'orientation');
    expect(t.h.view({ role: 'host' }).secret.readiness.alise).toBe('ready');
    prof(t.b, 'briefing');
    prof(t.b, 'ready');
    t.h.host({ type: 'show.forceReady', contestantId: t.d });
    t.h.host({ type: 'show.startTrailer' });
    expect(t.h.state.phase).toBe('trailer');
  });
  it('final onboarding: SHHH shows both rivals from the briefing on — public roster names only, no colour — but nothing can be submitted', () => {
    const t = show({ noOnboarding: true });
    const pv = t.h.view({ role: 'player', contestantId: t.a }).social.missions;
    expect(pv.rivals.map((r: { id: string }) => r.id).sort()).toEqual([t.b, t.d].sort());
    for (const r of pv.rivals as { id: string; name: string; colour: string }[]) {
      const c = t.h.state.contestants.find((x) => x.id === r.id)!;
      expect(r.name).toBe(c.actualName); // the public roster name, never the chosen display name before the intros
      expect(r.name).not.toBe(c.name);
      expect(r.colour).toBe('');
    }
    expect(pv.open).toBe(false);
    expect(pv.cards).toHaveLength(4);
    expect(() => t.phone(t.a, { type: 'callMeeting', accusedId: t.b })).toThrow(/Game 01/);
    expect(() => t.phone(t.a, { type: 'missionClaim', missionId: pv.cards[0].id })).toThrow(/Game 01/);
    expect(t.m().events).toHaveLength(0);
    // The TV never gets anyone's dossier or the briefing.
    for (const c of pv.cards) expect(JSON.stringify(t.tv())).not.toContain(c.objective);
  });
});

describe('Onboarding in rehearsal', () => {
  it('a real phone taking a previously simulated seat still gets the tour and briefing', () => {
    const h = harness({}, { rehearsal: true, startNow: 1_796_000_000_000 });
    h.host({ type: 'show.simSeat', contestantId: 'alise', sim: true });
    expect(h.state.social!.missions!.onboarding.alise.stage).toBe('ready');
    h.host({ type: 'show.simSeat', contestantId: 'alise', sim: false });
    const r = join(h.state, { sessionId: h.state.sessionId, rosterId: 'alise' }, h.env());
    expect(r.state.social!.missions!.onboarding.alise).toMatchObject({ stage: 'orientation', readyAt: null });
  });
});

describe('Completion claims (direct Approve / Deny)', () => {
  it('queued until a presentable moment; approve banks the full value secretly and reveals only the objective', () => {
    const t = show();
    t.toActI(); // Phase 4.2: genuine missions count from competitive play (Act I)
    t.host({ type: 'pause' }); // nothing can present while paused — the events queue in order
    const mid = t.m().assigned[t.a][1]; // the medium mission
    t.phone(t.a, { type: 'missionClaim', missionId: mid });
    expect(() => t.phone(t.a, { type: 'missionClaim', missionId: mid })).toThrow(/Already claimed/);
    expect(t.h.state.social!.overlays.some((o) => o.kind === 'missionClaim')).toBe(false); // paused: waits in the queue
    t.host({ type: 'resume' });
    const o = t.shown()!;
    expect(o.kind).toBe('missionClaim');
    expect(JSON.stringify(t.tv())).not.toContain(MISSIONS.find((x) => x.id === mid)!.objective);
    const e = t.m().events[0];
    const before = totals(t.h.state);
    t.host({ type: 'missionVerdict', eventId: e.id, approve: true });
    expect(t.m().records[mid]).toMatchObject({ status: 'completed' });
    expect(t.m().ledger).toEqual([expect.objectContaining({ key: `mission:${mid}`, contestantId: t.a, amount: 20 })]);
    expect(totals(t.h.state)).toEqual(before); // not on any public total
    const tvJson = JSON.stringify(t.tv());
    expect(tvJson).toContain(MISSIONS.find((x) => x.id === mid)!.objective);
    expect(tvJson).not.toMatch(/"points":20|Medium/);
    expect(() => t.host({ type: 'missionVerdict', eventId: e.id, approve: true })).toThrow();
    expect(t.pv(t.a).social.missions.secretPoints).toBe(20);
    expect(t.pv(t.b).social.missions.secretPoints).toBe(0);
  });

  it('deny keeps the objective secret, returns the mission to active, no penalty; it can be claimed again', () => {
    const t = show();
    t.toActI();
    const easy = t.m().assigned[t.b][0];
    t.phone(t.b, { type: 'missionClaim', missionId: easy });
    t.host({ type: 'missionVerdict', eventId: t.m().events[0].id, approve: false });
    expect(t.m().records[easy].status).toBe('active');
    expect(t.m().ledger).toEqual([]);
    expect(JSON.stringify(t.tv())).not.toContain(MISSIONS.find((x) => x.id === easy)!.objective);
    t.dismiss();
    t.phone(t.b, { type: 'missionClaim', missionId: easy });
    expect(t.shown()!.kind).toBe('missionClaim');
  });
});

describe('Emergency meetings: mandatory contextual VAR', () => {
  it('confirm → private selection → exposed: value transfers to the accuser, the owner can’t complete it', () => {
    const t = show();
    t.toActI();
    t.phone(t.a, { type: 'callMeeting', accusedId: t.b });
    expect(() => t.phone(t.a, { type: 'callMeeting', accusedId: t.d })).toThrow(/already waiting/);
    const e = t.m().events[0];
    expect(t.shown()!.kind).toBe('emergency');
    expect(() => t.host({ type: 'meetingVerdict', eventId: e.id, confirm: true })).toThrow(/VAR/);
    t.host({ type: 'meetingVar', eventId: e.id });
    expect(t.h.state.social!.varLog!.at(-1)).toMatchObject({ context: 'mission', eventId: e.id });
    t.host({ type: 'meetingVerdict', eventId: e.id, confirm: true });
    expect(t.m().records[t.m().assigned[t.b][3]].status).toBe('active'); // nothing happens on Confirm alone
    expect(t.shown()!.data.stage).toBe('var'); // the TV stays in VAR
    expect(() => t.host({ type: 'meetingSelect', eventId: e.id, missionId: t.m().assigned[t.a][0] })).toThrow(/unresolved/);
    const ext = t.m().assigned[t.b][3];
    t.host({ type: 'meetingSelect', eventId: e.id, missionId: ext });
    expect(t.m().records[ext]).toMatchObject({ status: 'exposed', exposedBy: t.a });
    expect(t.m().ledger).toEqual([expect.objectContaining({ key: `mission:${ext}`, contestantId: t.a, amount: 40 })]);
    expect(JSON.stringify(t.tv())).toContain(MISSIONS.find((x) => x.id === ext)!.objective);
    t.dismiss();
    expect(() => t.phone(t.b, { type: 'missionClaim', missionId: ext })).toThrow(/exposed/);
  });

  it('denied: no objective revealed; the accuser chooses −5 secret points (TV toast, no balance) OR a shot, never both, exactly once', () => {
    const t = show();
    t.toActI();
    t.phone(t.a, { type: 'callMeeting', accusedId: t.b });
    const e = t.m().events[0];
    t.host({ type: 'meetingVar', eventId: e.id });
    t.host({ type: 'meetingVerdict', eventId: e.id, confirm: false });
    for (const id of t.m().assigned[t.b]) expect(JSON.stringify(t.tv())).not.toContain(MISSIONS.find((x) => x.id === id)!.objective);
    expect(t.pv(t.a).social.missions.consequence).toMatchObject({ eventId: e.id });
    expect(() => t.phone(t.b, { type: 'exposureConsequence', eventId: e.id, choice: 'points' })).toThrow();
    const champ = totals(t.h.state);
    t.phone(t.a, { type: 'exposureConsequence', eventId: e.id, choice: 'points' });
    expect(() => t.phone(t.a, { type: 'exposureConsequence', eventId: e.id, choice: 'forfeit' })).toThrow(/Already/);
    expect(t.m().ledger).toEqual([expect.objectContaining({ key: `failed:${e.id}`, contestantId: t.a, amount: -5 })]);
    // Correction 02: a small non-blocking TV toast — name and −5 only, never a balance, never a takeover.
    const toasts = t.tv().social.toasts as { kind: string; data: Record<string, unknown> }[];
    expect(toasts).toEqual([expect.objectContaining({ kind: 'meetingPenalty', data: expect.objectContaining({ name: 'Lisey', amount: -5 }) })]);
    expect(JSON.stringify(toasts)).not.toMatch(/secretPoints|total|balance/);
    expect(t.shown()?.kind).not.toBe('meetingPenalty');
    expect(totals(t.h.state)).toEqual(champ);
    expect(t.h.state.social!.incidents).toHaveLength(0); // never a House Rule offence
    // Second failed meeting → forfeit: a host-confirmed obligation (Shots owed), not an offence.
    t.dismiss();
    t.phone(t.a, { type: 'callMeeting', accusedId: t.d });
    const e2 = t.m().events[1];
    t.host({ type: 'meetingVar', eventId: e2.id });
    t.host({ type: 'meetingVerdict', eventId: e2.id, confirm: false });
    t.phone(t.a, { type: 'exposureConsequence', eventId: e2.id, choice: 'forfeit' });
    const x = t.h.state.social!.chaos!.extras.at(-1)!;
    expect(x).toMatchObject({ holderId: t.a, reason: 'exposure', status: 'outstanding' });
    expect(t.pv(t.a).social.forfeits.some((f: { id: string }) => f.id === x.id)).toBe(true);
    t.host({ type: 'clearForfeit', kind: 'extra', id: x.id });
    expect(t.h.state.social!.chaos!.extras.at(-1)!.status).toBe('cleared');
    expect(t.m().ledger).toHaveLength(1);
  });

  it('a technical void is never a failed accusation', () => {
    const t = show();
    t.toActI();
    t.phone(t.a, { type: 'callMeeting', accusedId: t.b });
    t.host({ type: 'missionVoid', eventId: t.m().events[0].id });
    expect(t.m().events[0]).toMatchObject({ status: 'void', consequence: null });
    expect(t.shown()).toBeNull();
    expect(t.pv(t.a).social.missions.consequence).toBeNull();
  });
});

describe('Competing claims and exposures (server-accepted order)', () => {
  it('Example A (full): claim first, approved, then the meeting can only pick from what is still unresolved', () => {
    const t = show();
    t.toActI(); // Phase 4.2: genuine missions count from competitive play (Act I)
    t.host({ type: 'pause' }); // nothing can present while paused — the events queue in order
    const mine = t.m().assigned[t.a][2];
    t.phone(t.a, { type: 'missionClaim', missionId: mine });
    t.phone(t.b, { type: 'callMeeting', accusedId: t.a });
    t.host({ type: 'resume' });
    const [claim, meeting] = t.m().events;
    expect(t.shown()!.data.eventId).toBe(claim.id); // order kept
    t.host({ type: 'missionVerdict', eventId: claim.id, approve: true });
    t.dismiss();
    expect(t.shown()!.data.eventId).toBe(meeting.id);
    t.host({ type: 'meetingVar', eventId: meeting.id });
    t.host({ type: 'meetingVerdict', eventId: meeting.id, confirm: true });
    expect(() => t.host({ type: 'meetingSelect', eventId: meeting.id, missionId: mine })).toThrow(/unresolved/);
  });

  it('Example B: an exposure before a claim has priority; if it exposes that mission, the claim is void', () => {
    const t = show();
    t.toActI(); // Phase 4.2: genuine missions count from competitive play (Act I)
    t.host({ type: 'pause' }); // nothing can present while paused — the events queue in order
    const mine = t.m().assigned[t.a][3];
    t.phone(t.b, { type: 'callMeeting', accusedId: t.a });
    t.phone(t.a, { type: 'missionClaim', missionId: mine });
    t.host({ type: 'resume' });
    const [meeting, claim] = t.m().events;
    expect(t.shown()!.data.eventId).toBe(meeting.id);
    t.host({ type: 'meetingVar', eventId: meeting.id });
    t.host({ type: 'meetingVerdict', eventId: meeting.id, confirm: true });
    t.host({ type: 'meetingSelect', eventId: meeting.id, missionId: mine }); // the claimed mission is still exposable
    expect(t.m().events.find((x) => x.id === claim.id)).toMatchObject({ status: 'void' });
    expect(t.m().ledger.filter((x) => x.key === `mission:${mine}`)).toHaveLength(1); // banked once, to the exposer
    expect(t.m().ledger[0].contestantId).toBe(t.b);
  });

  it('holding an event back holds everything behind it (deferral never changes priority)', () => {
    const t = show();
    t.toActI(); // Phase 4.2: genuine missions count from competitive play (Act I)
    t.host({ type: 'pause' }); // nothing can present while paused — the events queue in order
    t.phone(t.a, { type: 'missionClaim', missionId: t.m().assigned[t.a][0] });
    t.phone(t.b, { type: 'missionClaim', missionId: t.m().assigned[t.b][0] });
    t.host({ type: 'missionHold', eventId: t.m().events[0].id, held: true });
    t.host({ type: 'resume' });
    expect(t.shown()).toBeNull();
    t.host({ type: 'missionHold', eventId: t.m().events[0].id, held: false });
    expect(t.shown()!.data.eventId).toBe(t.m().events[0].id);
  });
});

describe('Contextual VAR for reports and bounty claims', () => {
  it('Initiate VAR links the review to the case; Guilty runs the same consequences as an instant verdict', () => {
    const t = show();
    t.toActI();
    const rule = t.h.state.social!.rules[0].id;
    t.phone(t.b, { type: 'accuse', accusedId: t.a, ruleId: rule });
    const k = t.h.state.social!.chaos!.cases[0];
    t.host({ type: 'caseVar', caseId: k.id });
    expect(t.h.state.social!.varLog!.at(-1)).toMatchObject({ context: 'houseRule', eventId: k.id, outcome: null });
    expect(t.shown()!.data.varAt).toBeTruthy();
    t.host({ type: 'verdict', caseId: k.id, guilty: true });
    expect(t.h.state.social!.incidents).toEqual([expect.objectContaining({ offenderId: t.a, source: 'accusation', reporterId: t.b })]);
    expect(t.h.state.social!.varLog!.at(-1)).toMatchObject({ verdict: 'guilty', outcome: 'stands' });
    expect(() => t.host({ type: 'verdict', caseId: k.id, guilty: false })).toThrow();
  });

  it('standalone VAR is independent: it never resolves a pending report', () => {
    const t = show();
    t.toActI();
    t.phone(t.b, { type: 'accuse', accusedId: t.a, ruleId: t.h.state.social!.rules[0].id });
    t.host({ type: 'overlay', kind: 'var' });
    expect(t.h.state.social!.chaos!.cases[0].status).toBe('pending');
    expect(t.h.state.social!.varLog!.at(-1)!.context).toBeUndefined();
  });
});

describe('Were You Paying Attention?', () => {
  const details = () => MEMORY_DETAILS;
  it('the bank: four options, one answer; every question has a planted prop on a real scene', () => {
    for (const d of details()) {
      expect(d.options).toHaveLength(4);
      expect(new Set(d.options).size).toBe(4);
      expect(d.answer).toBeGreaterThanOrEqual(0);
      expect(PLANTED.some((p) => p.scene === d.scene)).toBe(true);
    }
  });

  /** Opening (scenes on screen long enough) → Game 1 running → the challenge fires at a safe quiet moment. */
  function toChallenge(seenOpening = true) {
    const t = show();
    t.h.openShow();
    if (seenOpening) t.h.advance(3000); // the Headmaster Rule board on the TV for 3 s
    t.h.host({ type: 'show.introduceGame' });
    t.h.host({ type: 'show.introduceGame' });
    t.h.host({ type: 'show.startGame' });
    t.h.advance(301_000);
    // Amendment (9 Dec): never by itself — however long the round runs.
    expect(t.h.state.social!.memory!.challenges).toHaveLength(0);
    if (seenOpening) t.host({ type: 'memoryLaunch' });
    return t;
  }

  it('fires once in the round at a safe moment, about a scene genuinely displayed; scores +15 / −5 / −5, championship only; THE VERDICT then the recorded evidence, held for the Host', () => {
    const t = toChallenge();
    const ch = t.h.state.social!.memory!.challenges[0];
    expect(ch).toBeTruthy();
    expect(ch.detailId).toBe('opening-chalk'); // the only opening scene that was on long enough
    expect(t.shown()!.kind).toBe('memory');
    expect(JSON.stringify(t.tv())).not.toContain('"answer":' + ch.answer + ',"results"'); // never before it closes
    expect(t.tv().social.overlay.data.answer).toBeNull();
    expect(() => t.phone(t.a, { type: 'memoryAnswer', challengeId: ch.id, option: ch.answer })).toThrow(/Not yet/);
    t.h.advance(MEMORY.introMs);
    t.phone(t.a, { type: 'memoryAnswer', challengeId: ch.id, option: ch.answer });
    expect(() => t.phone(t.a, { type: 'memoryAnswer', challengeId: ch.id, option: 0 })).toThrow(/Already/);
    t.phone(t.b, { type: 'memoryAnswer', challengeId: ch.id, option: (ch.answer + 1) % 4 });
    expect(() => t.h.game({ type: 'next' })).toThrow(/moment on the TV/);
    const ledger = t.h.state.ledger.length;
    t.h.advance(MEMORY.answerMs + 200);
    expect(() => t.phone(t.d, { type: 'memoryAnswer', challengeId: ch.id, option: 0 })).toThrow();
    const adj = t.h.state.production!.adjustments.filter((x) => x.id.startsWith('memory:'));
    expect(Object.fromEntries(adj.map((x) => [x.contestantId, x.amount]))).toEqual({ [t.a]: 15, [t.b]: -5, [t.d]: -5 });
    expect(t.h.state.ledger.length).toBe(ledger); // never round points
    t.h.advance(5000);
    expect(t.h.state.production!.adjustments.filter((x) => x.id.startsWith('memory:'))).toHaveLength(3); // exactly once
    expect(t.pv(t.a).social.memory).toMatchObject({ closed: true, result: 15, answer: ch.answer });
    // Correction 03: the evidence is the scene as the server recorded it when it counted as seen — and it holds.
    const scene = MEMORY_DETAILS.find((x) => x.id === ch.detailId)!.scene;
    const recorded = t.h.state.social!.memory!.sceneData![scene];
    expect(recorded.at).toBe(t.h.state.social!.memory!.seen[scene]);
    expect(t.tv().social.overlay.data.evidence).toEqual({ scene, ...recorded });
    expect(t.tv().social.overlay.data.results[t.a]).toMatchObject({ correct: true, points: 15 });
    expect(t.shown()?.kind).toBe('memory'); // never auto-clears: the Host continues
    // Excuse a genuine technical failure: the penalty goes.
    t.host({ type: 'memoryExcuse', challengeId: ch.id, contestantId: t.d });
    expect(t.h.state.production!.adjustments.filter((x) => x.id.startsWith('memory:'))).toHaveLength(2);
    t.dismiss();
    expect(t.h.state.social!.memory!.plan[0].status).toBe('fired');
    t.h.advance(400_000);
    expect(t.h.state.social!.memory!.challenges).toHaveLength(1); // one per round
  });

  it('skipped screens never produce a question: nothing seen → Trigger now explains why, nothing fires', () => {
    const t = toChallenge(false);
    expect(t.h.view({ role: 'host' }).secret.memoryPlan).toMatchObject({ status: 'armed', eligible: 0, reason: expect.stringMatching(/opening was on the TV long enough/) });
    expect(() => t.host({ type: 'memoryLaunch' })).toThrow(/No question available: Nothing from the opening/);
    expect(t.h.state.social!.memory!.challenges).toHaveLength(0);
    expect(t.shown()).toBeNull();
  });

  it('17-second window; closes early straight to the verdict once everyone (not excused) has answered', () => {
    const t = toChallenge();
    const ch = t.h.state.social!.memory!.challenges[0];
    t.h.advance(MEMORY.introMs);
    expect(ch.closesAt! - ch.openAt!).toBe(17_000);
    expect(MEMORY.answerMs).toBe(17_000);
    t.host({ type: 'memoryExcuse', challengeId: ch.id, contestantId: t.d });
    t.phone(t.a, { type: 'memoryAnswer', challengeId: ch.id, option: ch.answer });
    expect(t.h.state.social!.memory!.challenges[0].closedAt).toBeNull();
    t.phone(t.b, { type: 'memoryAnswer', challengeId: ch.id, option: ch.answer });
    t.h.advance(150);
    const c2 = t.h.state.social!.memory!.challenges[0];
    expect(c2.closedAt).not.toBeNull();
    expect(c2.closedAt! - c2.openAt!).toBeLessThan(1000);
    expect(t.tv().social.overlay.data.results[t.a]).toMatchObject({ points: 15 });
    expect(t.tv().social.overlay.data.results[t.d]).toMatchObject({ excused: true, points: 0 });
  });

  it('never fires over a live question; void removes every point', () => {
    const t = show();
    t.h.openShow();
    t.h.advance(3000);
    t.h.host({ type: 'show.introduceGame' });
    t.h.host({ type: 'show.introduceGame' });
    t.h.host({ type: 'show.startGame' });
    const g = () => t.h.hostGame();
    while (g().stepType !== 'question') t.h.next();
    t.h.game({ type: 'startQuestion', qid: g().question.id });
    expect(t.h.view({ role: 'host' }).social.safe).toBe(false);
    t.h.advance(301_000);
    expect(t.h.state.social!.memory!.challenges).toHaveLength(0); // never by itself
    // Triggered mid-question: queued (and the host is told), never over the live question.
    t.host({ type: 'memoryLaunch' });
    expect(t.h.view({ role: 'host' }).secret.memoryPlan).toMatchObject({ queued: true });
    expect(() => t.host({ type: 'memoryLaunch' })).toThrow(/Already queued/);
    t.h.advance(30_000);
    expect(t.h.state.social!.memory!.challenges).toHaveLength(0);
    t.h.game({ type: 'revealAnswer', qid: g().question.id });
    t.h.advance(MEMORY.quietMs + 100); // reveals play out, then the queued challenge fires
    const ch = t.h.state.social!.memory!.challenges[0];
    t.h.advance(MEMORY.introMs + MEMORY.answerMs + 100);
    expect(t.h.state.production!.adjustments.some((x) => x.id.startsWith('memory:'))).toBe(true);
    t.host({ type: 'memoryVoid', challengeId: ch.id });
    expect(t.h.state.production!.adjustments.some((x) => x.id.startsWith('memory:'))).toBe(false);
    expect(t.shown()).toBeNull();
  });
});

describe('DECLASSIFIED and the final championship', () => {
  it('missions close before the awards; secret points join the championship exactly once; only revealed dossiers reach the TV', () => {
    const t = show({ rehearsal: true });
    t.toActI();
    const mid = t.m().assigned[t.a][1];
    t.phone(t.a, { type: 'missionClaim', missionId: mid });
    t.host({ type: 'missionVerdict', eventId: t.m().events[0].id, approve: true });
    t.dismiss();
    t.phone(t.b, { type: 'callMeeting', accusedId: t.d });
    t.h.host({ type: 'show.jumpToGame', gameIndex: t.h.view({ role: 'host' }).lineup.length });
    // A pending meeting blocks the awards until it's resolved or voided.
    expect(() => t.h.host({ type: 'show.startAwards' })).toThrow(/emergency meeting|moment on the TV/); // the meeting is back on the TV: it must be resolved first
    t.host({ type: 'missionVoid', eventId: t.m().events[1].id });
    const before = totals(t.h.state);
    t.h.host({ type: 'show.startAwards' });
    expect(() => t.phone(t.b, { type: 'callMeeting', accusedId: t.d })).toThrow();
    expect(totals(t.h.state)).toEqual(before); // nothing secret in the totals during the awards
    const aw = t.h.state.production!.awards!;
    for (let i = 0; i < aw.list.length; i++) {
      t.h.host({ type: 'show.revealAward' });
      if (i + 1 < aw.list.length) t.h.host({ type: 'show.nextAward' });
    }
    t.h.host({ type: 'show.declassified' });
    expect(t.h.state.phase).toBe('declassified');
    expect(totals(t.h.state)[t.a]).toBe(before[t.a] + 20);
    expect(t.tv().production.declassified.dossiers).toHaveLength(0);
    t.h.host({ type: 'show.declassifiedStep', step: 1 });
    const d1 = t.tv().production.declassified.dossiers;
    expect(d1).toHaveLength(1);
    expect(d1[0].missions).toHaveLength(4);
    expect(d1[0].missions.find((x: { id: string }) => x.id === mid).status).toBe('completed');
    expect(JSON.stringify(t.tv())).not.toMatch(/"totals":\{/);
    t.h.host({ type: 'show.declassifiedStep', step: 4 });
    expect(t.tv().production.declassified.dossiers).toHaveLength(3);
    t.h.host({ type: 'show.startFinale' });
    expect(t.h.state.production!.adjustments.filter((x) => x.id.startsWith('secret:'))).toEqual([expect.objectContaining({ contestantId: t.a, amount: 20 })]);
    expect(totals(t.h.state)[t.a]).toBe(before[t.a] + 20); // once
    expect(t.h.state.production!.finale!.podium.find((p) => p.id === t.a)!.score).toBe(before[t.a] + 20);
  });
});
