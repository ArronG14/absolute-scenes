/**
 * Phase 3 — The Chaos Expansion (docs/14-phase-3.md; Phase 2 spec §15).
 *
 * Pure functions over ShowState.social.chaos, called by the social layer and
 * the show engine. Separation that must never blur:
 *   - the OFFENCE (an Incident: stats, awards) — only the actual offender;
 *   - the ACCUSATION (a Case: Certified Grass / failed accusation stats);
 *   - CHAMPIONSHIP points (production.adjustments only — never the ledger,
 *     round scores, round winners or House Rule privileges);
 *   - who owes the FORFEIT (the incident itself, or ExtraForfeits created by
 *     Partners in Crime / Snitches Get Stitches / I've Been Framed!).
 * Redirected or shared forfeits never create an offence; reactions are one per
 * forfeit and never chain.
 */
import type { ShowState } from '../shared/types';
import { HOST_ID, type Incident, type SocialState, type WholeShowConfig } from '../shared/social';
import { HOST_COLOUR } from '../shared/palette';
import { EFFECT_MS, FREEDOM_COST, PARTNERS_MS, POWERS, WHEEL_POWERS, emptyChaos, pickWheelPower, type BountyView, type Case, type ChaosEffect, type ChaosState, type EffectView, type PowerKind, type PowerToken, type WheelState } from '../shared/chaos';
import { reject } from './errors';
import { enqueue, newId, personOf } from './social';
import { usePractice } from './missions';

export interface ChaosEnv {
  now: number;
  config: WholeShowConfig;
  random: () => number;
}

export const FALSE_ACCUSATION_PENALTY = 5;
/** Producer, 9 Dec (Correction 02): a successful ordinary report earns the reporter +5 championship points. */
export const SUCCESSFUL_REPORT_REWARD = 5;
export const SILENCE_RULE_ID = 'silence';

export function ensureChaos(soc: SocialState): ChaosState {
  if (!soc.chaos) soc.chaos = emptyChaos();
  return soc.chaos;
}

const isContestant = (s: ShowState, id: string) => s.contestants.some((c) => c.id === id);
const person = (s: ShowState, id: string, cfg: WholeShowConfig) => ({ id, ...personOf(s, id, cfg) });

/** Championship-only points (Phase 2 §9.1 path): never the ledger, never round scores. */
function adjust(s: ShowState, contestantId: string, amount: number, reason: string, now: number): string {
  const p = s.production!;
  const id = `adj${++p.seq}`;
  p.adjustments.push({ id, contestantId, amount, reason, at: now });
  return id;
}

// ---------------------------------------------------------------- timed effects

export const activeEffects = (c: ChaosState) => c.effects.filter((e) => e.endedAt === null);
export const isSilenced = (c: ChaosState, id: string) => activeEffects(c).some((e) => e.kind === 'silence' && e.ids.includes(id));

/** Counts timed powers down during active play only (paused during breaks/pauses). Returns true if anything changed. */
export function stepEffects(soc: SocialState, now: number): boolean {
  const c = soc.chaos;
  if (!c) return false;
  let changed = false;
  const paused = !!soc.paused;
  for (const e of activeEffects(c)) {
    if (paused && e.runningSince !== null) {
      e.remainingMs = Math.max(0, e.remainingMs - (now - e.runningSince));
      e.runningSince = null;
      changed = true;
    } else if (!paused && e.runningSince === null) {
      e.runningSince = now;
      changed = true;
    }
    if (e.runningSince !== null && now - e.runningSince >= e.remainingMs) {
      e.endedAt = e.runningSince + e.remainingMs;
      e.remainingMs = 0;
      e.runningSince = null;
      changed = true;
    }
  }
  return changed;
}

// ---------------------------------------------------------------- power announcements

/**
 * A power going off on the TV. It plays its entrance and HOLDS until the Host clears the TV (host experience
 * amendment, 10 Dec); if it has to interrupt a live game (a running clock), the show engine also freezes the
 * game until that same press (Resume, see stepOverlays). 6A/6B/Back Chat never freeze: it waits for a safe moment there.
 */
export function powerAnnouncement(s: ShowState, soc: SocialState, data: Record<string, unknown>, now: number) {
  void s;
  ensureChaos(soc).activations = (soc.chaos!.activations ?? 0) + 1;
  enqueue(soc, 'powerActivated', { ...data, holdIfInterrupting: true }, now, null); // held until the Host clears it
}

// ---------------------------------------------------------------- Buy Your Freedom

export { FREEDOM_COST };

/**
 * A contestant pays FREEDOM_COST (10) championship points to resolve ONE outstanding ordinary-rule obligation of theirs
 * (their own offence's forfeit, or a shared/redirected one they hold) — the whole obligation, whatever its
 * units. Never a Headmaster detention. The offence stays on the record. Atomic: the deduction and the
 * resolution happen together, exactly once (the obligation must still be outstanding).
 */
export function buyFreedom(s: ShowState, soc: SocialState, cid: string, action: Record<string, unknown>, cfg: WholeShowConfig, now: number) {
  const c = ensureChaos(soc);
  const id = String(action.id ?? '');
  let ruleTitle = '';
  let units = 1;
  if (action.kind === 'extra') {
    const x = c.extras.find((e) => e.id === id);
    if (!x || x.holderId !== cid) reject('That forfeit isn’t yours');
    if (x.status !== 'outstanding') reject('That forfeit is already resolved');
    if (x.reason === 'exposure' || x.reason === 'card') reject('Buy Your Freedom is for House Rule forfeits');
    x.status = 'bought';
    units = x.units;
    ruleTitle = soc.incidents.find((i) => i.id === x.incidentId)?.ruleTitle ?? '';
  } else if (action.kind === 'rule') {
    const inc = soc.incidents.find((i) => i.id === id && !i.voided);
    if (!inc || inc.offenderId !== cid) reject('That forfeit isn’t yours');
    if ((inc.forfeit ?? 'outstanding') !== 'outstanding') reject('That forfeit is already resolved');
    inc.forfeit = 'bought';
    units = inc.units ?? 1;
    ruleTitle = inc.ruleTitle;
    // One purchase = one obligation: a partner's shared forfeit stays theirs to resolve.
  } else reject('Headmaster detentions can’t be bought off');
  const adjId = `freedom:${id}`;
  const p = s.production;
  if (!p || p.adjustments.some((a) => a.id === adjId)) reject('Already bought');
  p.adjustments.push({ id: adjId, contestantId: cid, amount: -FREEDOM_COST, reason: `Bought their freedom (${ruleTitle})`, at: now });
  const who = personOf(s, cid, cfg);
  // Host experience amendment (10 Dec): a major announcement, held on the TV until the Host clears it. It waits for
  // a safe moment (never interrupts a live question); the deduction + settlement above already happened, once.
  enqueue(soc, 'freedom', { contestantId: cid, name: who.name, colour: who.colour, portrait: who.portrait, ruleTitle, amount: -FREEDOM_COST, units }, now);
}

/** Host safety/correction cancel of an obligation (never counted as done). Works for the host's own too. */
export function cancelObligation(soc: SocialState, action: Record<string, unknown>) {
  const c = ensureChaos(soc);
  const id = String(action.id ?? '');
  if (action.kind === 'extra') {
    const x = c.extras.find((e) => e.id === id);
    if (!x || x.status !== 'outstanding') reject('That forfeit is already resolved');
    x.status = 'cancelled';
    return;
  }
  const f = action.kind === 'headmaster' ? soc.headmaster.find((h) => h.id === id) : soc.incidents.find((i) => i.id === id);
  if (!f || ((f.forfeit ?? 'outstanding') !== 'outstanding')) reject('That forfeit is already resolved');
  f.forfeit = 'cancelled';
  // Per obligation: any shared/redirected forfeits are cancelled (or not) separately.
}

// ---------------------------------------------------------------- offences (shared by host and verdict paths)

/**
 * Records one confirmed rule break against the actual offender and applies
 * the forfeit modifiers: Above the Law (doubles it, once; revealed now) and
 * Partners in Crime (the linked partner shares it; no propagation).
 */
export function confirmOffence(
  s: ShowState,
  soc: SocialState,
  cfg: WholeShowConfig,
  now: number,
  o: { offenderId: string; ruleId: string; ruleTitle: string; ruleText: string; source: 'host' | 'accusation' | 'bounty'; reporterId?: string | null; caseId?: string | null },
): Incident {
  const c = ensureChaos(soc);
  const who = personOf(s, o.offenderId, cfg);
  const id = newId(soc, 'i');
  const inc: Incident = { id, offenderId: o.offenderId, offenderName: who.name, ruleId: o.ruleId, ruleTitle: o.ruleTitle, ruleText: o.ruleText, at: now, gameIndex: s.gameIndex, phase: s.phase, voided: false, waived: false, forfeit: 'outstanding', source: o.source, reporterId: o.reporterId ?? null, caseId: o.caseId ?? null, units: 1 };
  soc.incidents.push(inc);
  // Above the Law: the oldest armed token targeting this offender fires once (never stacks).
  const armed = c.tokens.find((t) => t.kind === 'aboveLaw' && t.usedAt === null && t.targetId === o.offenderId);
  if (armed) {
    armed.usedAt = now;
    inc.units = 2;
    const owner = person(s, armed.ownerId, cfg);
    powerAnnouncement(s, soc, { power: 'aboveLaw', tokenId: armed.id, incidentId: id, owner, target: { id: o.offenderId, ...who } }, now);
  }
  // Partners in Crime (Director's Cut: ONE-WAY): only the activator's own offences are shared with the partner
  // they chose; the partner's independent offences never touch the activator. Only the offender gets the offence.
  for (const e of activeEffects(c).filter((x) => x.kind === 'partners' && x.ownerId === o.offenderId)) {
    const partnerId = e.ids.find((x) => x !== o.offenderId)!;
    if (!c.extras.some((x) => x.incidentId === id && x.holderId === partnerId))
      c.extras.push({ id: newId(soc, 'f'), holderId: partnerId, incidentId: id, reason: 'partner', units: inc.units ?? 1, status: 'outstanding', at: now });
  }
  return inc;
}

/** A voided offence takes its consequences with it (shared forfeits, an Above the Law trigger, a verdict's points). */
export function voidOffenceConsequences(s: ShowState, soc: SocialState, inc: Incident) {
  const c = ensureChaos(soc);
  for (const x of c.extras.filter((e) => e.incidentId === inc.id && e.status === 'outstanding')) x.status = 'cleared';
  c.extras = c.extras.filter((e) => !(e.incidentId === inc.id && e.status === 'cleared'));
  const t = c.tokens.find((x) => x.kind === 'aboveLaw' && x.usedAt !== null && soc.overlays.some((o) => o.data.tokenId === x.id && o.data.incidentId === inc.id));
  if (t) t.usedAt = null;
  soc.overlays = soc.overlays.filter((o) => o.data.incidentId !== inc.id);
  if (inc.caseId) {
    const k = c.cases.find((x) => x.id === inc.caseId);
    if (k) {
      k.status = 'voided';
      if (k.adjustmentId && s.production) s.production.adjustments = s.production.adjustments.filter((a) => a.id !== k.adjustmentId);
      if (k.kind === 'bounty' && k.bountyId) {
        const b = c.bounties.find((x) => x.id === k.bountyId);
        if (b && b.status === 'claimed' && !c.bounty) {
          b.status = 'active';
          b.endedAt = null;
          c.bounty = b;
        }
      }
    }
  }
}

// ---------------------------------------------------------------- accusations and bounty claims

/** Rules a contestant can report another contestant for: active House Rules, plus Silence while they're silenced. */
export function reportableRules(soc: SocialState, accusedId: string): { id: string; title: string; text: string }[] {
  const c = ensureChaos(soc);
  const out = soc.rules.map((r) => ({ id: r.id, title: r.title, text: r.text }));
  if (isSilenced(c, accusedId)) out.push({ id: SILENCE_RULE_ID, title: 'SILENCE, PEASANT', text: 'No unnecessary talking while silenced (answers, essential and safety talk allowed).' });
  return out;
}

const REPORTING_PHASES = new Set(['headmaster', 'actTitle', 'gameIntro', 'houseRulesIntro', 'game', 'roundEnd', 'transition', 'wheel', 'awards', 'practice']);

export function accuse(s: ShowState, soc: SocialState, reporterId: string, action: Record<string, unknown>, kind: 'accusation' | 'bounty', cfg: WholeShowConfig, now: number, channel: 'phone' | 'verbal' = 'phone') {
  const c = ensureChaos(soc);
  if (!REPORTING_PHASES.has(s.phase)) reject('Reports open once the games begin');
  if (channel === 'verbal' && !isContestant(s, reporterId)) reject('Pick who caught them');
  const bounty = kind === 'bounty' ? c.bounty : null;
  if (kind === 'bounty' && !bounty) reject('There is no bounty right now');
  const accusedId = kind === 'bounty' ? bounty!.targetId : String(action.accusedId ?? '');
  if (accusedId === reporterId) reject(kind === 'bounty' ? 'You can’t claim the bounty on yourself' : 'You can’t report yourself');
  // Producer, 11 Dec: contestants can report the Host too (he gives the verdict on himself). Bounties stay on contestants.
  if (!isContestant(s, accusedId) && !(accusedId === HOST_ID && kind === 'accusation')) reject('Pick a contestant');
  if (c.cases.some((k) => k.status === 'pending' && k.reporterId === reporterId)) reject(channel === 'verbal' ? `${personOf(s, reporterId, cfg).name} already has a report waiting for your verdict` : 'Your last report is still waiting for the Host’s verdict');
  const rule = reportableRules(soc, accusedId).find((r) => r.id === action.ruleId);
  if (!rule) reject('That rule isn’t active');
  if (c.cases.some((k) => k.status === 'pending' && k.accusedId === accusedId && k.ruleId === rule.id)) reject('Someone has already reported that — the Host is on it');
  // Phase 4.2 Practice Mode: the real presentation and verdict, with nothing recorded (one try per contestant control).
  const practice = s.phase === 'practice';
  if (practice && channel === 'phone') usePractice(soc, reporterId, kind === 'bounty' ? 'bounty' : 'report');
  const k: Case = { id: newId(soc, 'k'), kind, reporterId, accusedId, ruleId: rule.id, ruleTitle: rule.title, ruleText: rule.text, at: now, status: 'pending', verdictAt: null, bountyId: bounty?.id ?? null, reward: bounty?.reward ?? 0, adjustmentId: null, incidentId: null, channel, ...(practice ? { practice: true } : {}) };
  c.cases.push(k);
  enqueue(soc, 'accusation', { caseId: k.id, kind, channel, practice, reporter: person(s, reporterId, cfg), accused: person(s, accusedId, cfg), ruleTitle: rule.title, ruleText: rule.text, reward: k.reward, verdict: null }, now, null);
}

/**
 * Phase 4.1 — a verbal report: someone shouts "Arron! Alise just drank with her right hand!" and the Host logs it
 * from the RULE BREAK! flow with the reporter's credit. It is the SAME report a phone would make (same checks,
 * same Guilty / Not guilty / contextual VAR, same rewards, penalties, statistics, bounty settlement and Snitches
 * target) — only the channel differs. `bounty: true` makes it a bounty claim (only on the active bounty's target).
 */
export function verbalReport(s: ShowState, soc: SocialState, action: Record<string, unknown>, cfg: WholeShowConfig, now: number) {
  const reporterId = String(action.reporterId ?? '');
  const offenderId = String(action.offenderId ?? '');
  const bounty = action.bounty === true;
  const c = ensureChaos(soc);
  if (bounty && (!c.bounty || c.bounty.targetId !== offenderId)) reject('There’s no bounty on them right now');
  accuse(s, soc, reporterId, { accusedId: offenderId, ruleId: action.ruleId }, bounty ? 'bounty' : 'accusation', cfg, now, 'verbal');
}

/** Phase 4.1: the Host closes a pending report as a duplicate of one already dealt with — no reward, no penalty, no stats. */
export function dismissCase(soc: SocialState, action: Record<string, unknown>, now: number) {
  const c = ensureChaos(soc);
  const k = c.cases.find((x) => x.id === action.caseId);
  if (!k) reject('Unknown report');
  if (k.status !== 'pending') reject('That verdict has already been given');
  k.status = 'voided';
  k.dismissed = true;
  k.verdictAt = now;
  soc.overlays = soc.overlays.filter((o) => !(o.kind === 'accusation' && o.data.caseId === k.id));
  const review = [...(soc.varLog ?? [])].reverse().find((v) => v.eventId === k.id && v.outcome === null);
  if (review) review.outcome = 'cancelled';
}

/** The host's verdict. Guilty: offence + forfeit, reporter +5 (bounty: the reward). Not guilty: reporter penalised. */
export function verdict(s: ShowState, soc: SocialState, action: Record<string, unknown>, cfg: WholeShowConfig, now: number) {
  const c = ensureChaos(soc);
  const k = c.cases.find((x) => x.id === action.caseId);
  if (!k) reject('Unknown report');
  if (k.status !== 'pending') reject('That verdict has already been given');
  const guilty = action.guilty === true;
  k.status = guilty ? 'guilty' : 'notGuilty';
  k.verdictAt = now;
  let amount = 0;
  if (k.practice) {
    // Practice: the verdict plays on the TV; no offence, forfeit, points, bounty or statistic.
  } else if (guilty) {
    const inc = confirmOffence(s, soc, cfg, now, { offenderId: k.accusedId, ruleId: k.ruleId, ruleTitle: k.ruleTitle, ruleText: k.ruleText, source: k.kind, reporterId: k.reporterId, caseId: k.id });
    k.incidentId = inc.id;
    if (k.kind === 'accusation') {
      // Certified Grass: +5 (championship only; removed with the offence if it's voided).
      amount = SUCCESSFUL_REPORT_REWARD;
      k.adjustmentId = adjust(s, k.reporterId, amount, `Certified Grass on ${personOf(s, k.accusedId, cfg).name}`, now);
    } else if (k.kind === 'bounty' && c.bounty && c.bounty.id === k.bountyId) {
      amount = k.reward;
      k.adjustmentId = adjust(s, k.reporterId, amount, `Bounty claimed on ${personOf(s, k.accusedId, cfg).name}`, now);
      c.bounty.status = 'claimed';
      c.bounty.endedAt = now;
      c.bounty = null;
    }
  } else {
    amount = -(k.kind === 'bounty' ? Math.ceil(k.reward / 2) : FALSE_ACCUSATION_PENALTY);
    k.adjustmentId = adjust(s, k.reporterId, amount, k.kind === 'bounty' ? 'Bounty Blunder' : 'Contempt of Quiz', now);
  }
  // Phase 3.3: the same verdict ends a contextual VAR check on this report, if one is running.
  const review = [...(soc.varLog ?? [])].reverse().find((v) => v.eventId === k.id && v.outcome === null);
  if (review) {
    review.outcome = 'stands';
    review.verdict = guilty ? 'guilty' : 'notGuilty';
  }
  const o = soc.overlays.find((x) => x.kind === 'accusation' && x.data.caseId === k.id);
  if (o) {
    // Correction 01: the verdict stamp and its consequence stay on the TV until the Host clears it (Continue).
    o.data = { ...o.data, verdict: guilty ? 'guilty' : 'notGuilty', verdictAt: now, amount, incidentId: k.incidentId };
    o.autoMs = null;
    o.endsAt = null;
  }
}

/**
 * Phase 3.3 contextual VAR: the Host sends a report / bounty claim to a VAR check linked to that exact case.
 * The TV switches to the VAR review; the Host's Guilty / Not guilty then runs the SAME verdict() above.
 */
export function caseVar(soc: SocialState, action: Record<string, unknown>, now: number) {
  const c = ensureChaos(soc);
  const k = c.cases.find((x) => x.id === action.caseId);
  if (!k) reject('Unknown report');
  if (k.status !== 'pending') reject('That verdict has already been given');
  const o = soc.overlays.find((x) => x.kind === 'accusation' && x.data.caseId === k.id);
  if (!o || o.shownAt === null) reject('The report isn’t on the TV yet');
  if (o.data.varAt) reject('The VAR check is already running');
  soc.varLog = [...(soc.varLog ?? []), { id: newId(soc, 'v'), at: now, outcome: null, context: k.kind === 'bounty' ? 'bounty' : 'houseRule', eventId: k.id, ...(k.practice ? { practice: true } : {}) }];
  o.data = { ...o.data, varAt: now };
}

// ---------------------------------------------------------------- the Host's Bounty

/** Configurable cap on a bounty reward (`whole-show.json → bountyMax`). */
export const bountyMax = (cfg: WholeShowConfig) => (Number.isInteger(cfg.bountyMax) && cfg.bountyMax! > 0 ? cfg.bountyMax! : 200);

export function placeBounty(s: ShowState, soc: SocialState, action: Record<string, unknown>, cfg: WholeShowConfig, now: number) {
  const c = ensureChaos(soc);
  if (c.bounty) reject('A bounty is already active — withdraw it first');
  const targetId = String(action.targetId ?? '');
  if (!isContestant(s, targetId)) reject('Pick the contestant to put a bounty on');
  const reward = Number(action.reward);
  const max = bountyMax(cfg);
  if (!Number.isInteger(reward) || reward < 1 || reward > max) reject(`Choose a whole-number reward (1–${max})`);
  const b = { id: newId(soc, 'b'), targetId, reward, at: now, status: 'active' as const, endedAt: null, ...(s.phase === 'practice' ? { practice: true } : {}) };
  c.bounty = b;
  c.bounties.push(b);
  const t = person(s, targetId, cfg);
  enqueue(soc, 'bounty', { bountyId: b.id, target: t, reward }, now, null); // held until the Host clears it
  if (!c.discovered.includes('bounty')) {
    c.discovered.push('bounty');
    enqueue(soc, 'bountyTutorial', { bountyId: b.id, target: t, reward, half: Math.ceil(reward / 2) }, now, null);
  }
}

export function withdrawBounty(soc: SocialState, now: number) {
  const c = ensureChaos(soc);
  if (!c.bounty) reject('No active bounty');
  c.bounty.status = 'withdrawn';
  c.bounty.endedAt = now;
  c.bounty = null;
}

// ---------------------------------------------------------------- powers

const unused = (c: ChaosState, ownerId: string, kind: PowerKind) => c.tokens.filter((t) => t.ownerId === ownerId && t.kind === kind && t.usedAt === null && !t.targetId && !t.privilegeId);

/** Activate a power from the inventory (Partners in Crime, Above the Law, Silence, Peasant, Executive Order). */
export function usePower(s: ShowState, soc: SocialState, ownerId: string, action: Record<string, unknown>, cfg: WholeShowConfig, now: number) {
  const c = ensureChaos(soc);
  const t = c.tokens.find((x) => x.id === action.tokenId && x.ownerId === ownerId);
  if (!t) reject('That power isn’t yours');
  if (t.usedAt !== null || t.targetId || t.privilegeId) reject('That power has already been used');
  const info = POWERS[t.kind];
  if (info.reactive) reject(`${info.name} is used from your forfeit when it applies`);
  if (s.phase === 'lobby' || s.phase === 'trailer' || s.phase === 'contestantIntros' || s.phase === 'practice') reject('Powers come alive once the games begin');
  let targetId = '';
  if (info.target) {
    targetId = String(action.targetId ?? '');
    if (targetId === ownerId) reject('Pick someone else');
    if (!isContestant(s, targetId)) reject('Pick a contestant');
  }
  const owner = person(s, ownerId, cfg);
  switch (t.kind) {
    case 'partners':
    case 'silence': {
      const ids = t.kind === 'partners' ? [ownerId, targetId] : [targetId];
      // One-way partners: A→B and B→A are different effects; the same owner→partner twice is a duplicate.
      const dup = activeEffects(c).some((e) => e.kind === t.kind && e.ids.length === ids.length && ids.every((x, i) => e.ids[i] === x));
      if (dup) reject(t.kind === 'silence' ? 'They’re already silenced' : 'You’re already partners in crime');
      const e: ChaosEffect = { id: newId(soc, 'e'), kind: t.kind, ownerId, ids, startedAt: now, remainingMs: t.kind === 'partners' ? PARTNERS_MS : EFFECT_MS, runningSince: soc.paused ? null : now, endedAt: null };
      c.effects.push(e);
      t.usedAt = now;
      t.targetId = targetId;
      powerAnnouncement(s, soc, { power: t.kind, effectId: e.id, owner, target: person(s, targetId, cfg) }, now);
      return;
    }
    case 'aboveLaw': {
      // Secret until it triggers; never two pending on the same target.
      if (c.tokens.some((x) => x.kind === 'aboveLaw' && x.usedAt === null && x.targetId === targetId)) reject('Someone is already above the law on them');
      t.targetId = targetId;
      return;
    }
    case 'executive': {
      // The existing private proposal → host approval flow; consumed only when the host approves the rule.
      const p = {
        id: newId(soc, 'p'),
        holderId: ownerId,
        holderName: owner.name,
        holderColour: owner.colour,
        holderKind: 'contestant' as const,
        gameIndex: s.gameIndex,
        gameTitle: 'Executive Order',
        status: 'open' as const,
        proposal: null,
        note: null,
        createdAt: now,
        resolvedAt: null,
        ruleId: null,
      };
      soc.privileges.push(p);
      t.privilegeId = p.id;
      return;
    }
  }
  reject('That power can’t be used like that');
}

/** Executive Order: approved → consumed; rejected/declined → the token is free again. */
export function settleExecutive(soc: SocialState, privilegeId: string, approved: boolean, now: number) {
  const c = soc.chaos;
  const t = c?.tokens.find((x) => x.kind === 'executive' && x.privilegeId === privilegeId);
  if (!t) return;
  if (approved) t.usedAt = now;
  else t.privilegeId = null;
}

/**
 * Reactive powers on your own outstanding rule-break forfeit (one reaction per
 * forfeit; immunity is the third option and lives in the social layer).
 *  - Snitches Get Stitches: only after a guilty verdict on someone else's report → the reporter takes it.
 *  - I've Been Framed!: any confirmed rule break → a contestant you choose takes it.
 */
export function react(s: ShowState, soc: SocialState, ownerId: string, action: Record<string, unknown>, cfg: WholeShowConfig, now: number) {
  const c = ensureChaos(soc);
  const kind = action.power === 'snitches' ? 'snitches' : action.power === 'framed' ? 'framed' : null;
  if (!kind) reject('Unknown power');
  if (s.phase === 'practice') reject('Powers come alive once the games begin');
  const inc = soc.incidents.find((x) => x.id === action.incidentId && !x.voided);
  if (!inc || inc.offenderId !== ownerId) reject('That forfeit isn’t yours');
  if ((inc.forfeit ?? 'outstanding') !== 'outstanding') reject('That forfeit has already been dealt with');
  const t = unused(c, ownerId, kind)[0];
  if (!t) reject(`You don’t have ${POWERS[kind].name}`);
  let to: string;
  let units = inc.units ?? 1;
  if (kind === 'snitches') {
    // Phase 4.2: "You grassed me up — now you're doing my forfeit, twice." Only the contestant whose successful
    // report (phone or called out and credited by the Host) led to this forfeit; an offence the Host caught himself
    // has no grass to punish, so the power isn't consumed. Your forfeit is cancelled (transferred); they owe double.
    if (!inc.reporterId || !isContestant(s, inc.reporterId) || inc.source === 'host') reject('Nobody grassed you up for this one — the Host caught it himself');
    to = inc.reporterId;
    units *= 2;
  } else {
    to = String(action.targetId ?? '');
    if (to === ownerId || !isContestant(s, to)) reject('Pick another contestant');
  }
  t.usedAt = now;
  t.targetId = to;
  inc.forfeit = 'transferred';
  c.extras.push({ id: newId(soc, 'f'), holderId: to, incidentId: inc.id, reason: kind === 'snitches' ? 'snitch' : 'framed', units, status: 'outstanding', at: now });
  powerAnnouncement(s, soc, { power: kind, owner: person(s, ownerId, cfg), target: person(s, to, cfg), units, ruleTitle: inc.ruleTitle, host: to === HOST_ID }, now);
}

/** Shared forfeits follow a waived original ("no sharing if waived"). */
export function onIncidentWaived(soc: SocialState, incidentId: string) {
  for (const x of soc.chaos?.extras ?? []) if (x.incidentId === incidentId && x.reason === 'partner' && x.status === 'outstanding') x.status = 'waived';
}

// ---------------------------------------------------------------- the Wheel of Chaos

export function startWheel(s: ShowState, soc: SocialState, then: WheelState['then'], now: number) {
  const c = ensureChaos(soc);
  if (c.wheelsDone.includes(s.gameIndex)) reject('This round’s wheel has already been spun');
  const first = !c.discovered.includes('wheel');
  // Only the night's first wheel stops for the explainer and the power demos; later wheels open straight away.
  c.wheel = { gameIndex: s.gameIndex, stage: first ? 'intro' : 'spinning', at: now, spins: {}, first, then };
  if (first) c.discovered.push('wheel');
}

/** The first wheel: the enabled powers' demos (WHEEL_POWERS), one at a time, host-paced (before anyone spins). */
export function wheelDemo(soc: SocialState, step: unknown, now: number) {
  const w = ensureChaos(soc).wheel;
  if (!w || (w.stage !== 'intro' && w.stage !== 'demos')) reject('The demos come before the first spins');
  if (!Number.isInteger(step) || (step as number) < 0 || (step as number) >= WHEEL_POWERS.length) reject('Unknown power');
  w.stage = 'demos';
  w.demo = step as number;
  w.at = now;
}

export function openSpins(soc: SocialState, now: number) {
  const w = ensureChaos(soc).wheel;
  if (!w || (w.stage !== 'intro' && w.stage !== 'demos')) reject('The wheel isn’t waiting');
  w.stage = 'spinning';
  w.at = now;
}

/** Server-chosen, once per contestant per wheel: retries and reconnects never earn extra spins. */
export function spin(s: ShowState, soc: SocialState, cid: string, random: () => number, now: number): PowerToken {
  const c = ensureChaos(soc);
  const w = c.wheel;
  if (s.phase !== 'wheel' || !w || w.stage !== 'spinning') reject('The wheel isn’t open');
  if (w.spins[cid]) reject('You’ve already spun this round');
  // Weighted, enabled powers only (WHEEL_ODDS): Above the Law can never be newly won; Executive Order is rare.
  const kind = pickWheelPower(random());
  const t: PowerToken = { id: newId(soc, 't'), ownerId: cid, kind, gotAt: now, gameIndex: w.gameIndex, usedAt: null, targetId: null, privilegeId: null };
  c.tokens.push(t);
  w.spins[cid] = { tokenId: t.id, at: now };
  return t;
}

/** Ends the wheel: spins for anyone who hasn't (recovery), then queues the first-ever explanation of each new power. */
export function finishWheel(s: ShowState, soc: SocialState, random: () => number, now: number) {
  const c = ensureChaos(soc);
  const w = c.wheel;
  if (s.phase !== 'wheel' || !w) reject('The wheel isn’t on');
  if (w.stage === 'intro' || w.stage === 'demos') w.stage = 'spinning';
  for (const x of s.contestants) if (!w.spins[x.id]) spin(s, soc, x.id, random, now);
  w.stage = 'done';
  w.at = now;
  c.wheelsDone.push(w.gameIndex);
  // Director's Cut: no acquisition-triggered tutorials or announcements — every enabled power was demonstrated
  // once before the first spin, so nothing here can hint at which powers are in circulation.
}

// ---------------------------------------------------------------- views

export function bountyView(s: ShowState, soc: SocialState, cfg: WholeShowConfig): BountyView | null {
  const b = soc.chaos?.bounty;
  if (!b) return null;
  const p = personOf(s, b.targetId, cfg);
  return { targetId: b.targetId, name: p.name, colour: p.colour, portrait: p.portrait, reward: b.reward };
}

/** Timed effects for the TV banners and phones (active, plus just-ended for the expiry animation). */
export function effectViews(s: ShowState, soc: SocialState, cfg: WholeShowConfig, now: number): EffectView[] {
  return (soc.chaos?.effects ?? [])
    .filter((e) => e.endedAt === null || now - e.endedAt < 5000)
    .map((e) => ({ id: e.id, kind: e.kind, people: e.ids.map((id) => person(s, id, cfg)), remainingMs: e.remainingMs, runningSince: e.runningSince, endedAt: e.endedAt }));
}

export interface PlayerChaosView {
  bounty: BountyView | null;
  effects: EffectView[];
  /** Own unused / armed tokens only. */
  tokens: { id: string; kind: PowerKind; targetName: string | null; pending: boolean }[];
  /** Own latest report (pending, or decided in the last 20 s). */
  myCase: { id: string; kind: Case['kind']; accusedName: string; ruleTitle: string; status: Case['status']; at: number } | null;
  /** Who you can report, and for what. */
  accusable: { id: string; name: string; colour: string; rules: { id: string; title: string }[] }[];
  canReport: boolean;
  wheel: { gameIndex: number; stage: WheelState['stage']; first: boolean; spun: boolean; spunAt: number | null; result: PowerKind | null } | null;
}

export function playerChaos(s: ShowState, soc: SocialState, me: string, cfg: WholeShowConfig, now: number): PlayerChaosView {
  const c = ensureChaos(soc);
  const name = (id: string | null) => (id ? personOf(s, id, cfg).name : null);
  const mineCase = [...c.cases].reverse().find((k) => k.reporterId === me && (k.status === 'pending' || (k.verdictAt && now - k.verdictAt < 20_000)));
  const w = c.wheel && s.phase === 'wheel' ? c.wheel : null;
  const spun = w?.spins[me];
  return {
    bounty: bountyView(s, soc, cfg),
    effects: effectViews(s, soc, cfg, now),
    tokens: c.tokens
      .filter((t) => t.ownerId === me && t.usedAt === null && !(t.kind === 'immunity'))
      .map((t) => ({ id: t.id, kind: t.kind, targetName: name(t.targetId), pending: !!t.targetId || !!t.privilegeId })),
    myCase: mineCase ? { id: mineCase.id, kind: mineCase.kind, accusedName: personOf(s, mineCase.accusedId, cfg).name, ruleTitle: mineCase.ruleTitle, status: mineCase.status, at: mineCase.at } : null,
    // Only once the games are under way (never before the introductions have revealed everyone's display name).
    // 11 Dec: the Host is reportable too (last in the list); a contestant never sees her own name.
    accusable: REPORTING_PHASES.has(s.phase)
      ? [
          ...s.contestants.filter((x) => x.id !== me).map((x) => ({ id: x.id, name: x.name, colour: x.colour, rules: reportableRules(soc, x.id).map((r) => ({ id: r.id, title: r.title })) })),
          { id: HOST_ID, name: cfg.hostName, colour: HOST_COLOUR.id, rules: reportableRules(soc, HOST_ID).map((r) => ({ id: r.id, title: r.title })) },
        ]
      : [],
    canReport: REPORTING_PHASES.has(s.phase),
    wheel: w ? { gameIndex: w.gameIndex, stage: w.stage, first: w.first, spun: !!spun, spunAt: spun?.at ?? null, result: spun ? (c.tokens.find((t) => t.id === spun.tokenId)?.kind ?? null) : null } : null,
  };
}

/** Award metrics: contestants' successful / failed reports (bounty claims included). Never the host. */
export function accusationStats(s: ShowState): Record<string, { grass: number; failed: number }> {
  const cases = s.social?.chaos?.cases ?? [];
  return Object.fromEntries(s.contestants.map((x) => [x.id, { grass: cases.filter((k) => k.reporterId === x.id && k.status === 'guilty').length, failed: cases.filter((k) => k.reporterId === x.id && k.status === 'notGuilty').length }]));
}

export const tokensOf = (soc: SocialState, ownerId: string, kind: PowerKind) => (soc.chaos?.tokens ?? []).filter((t) => t.ownerId === ownerId && t.kind === kind);
export const hasUnused = (soc: SocialState, ownerId: string, kind: PowerKind) => (soc.chaos ? unused(soc.chaos, ownerId, kind).length > 0 : false);
export { HOST_ID };
