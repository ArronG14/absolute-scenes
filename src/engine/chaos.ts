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
import { EFFECT_MS, POWERS, POWER_KINDS, emptyChaos, type BountyView, type Case, type ChaosEffect, type ChaosState, type EffectView, type PowerKind, type PowerToken, type WheelState } from '../shared/chaos';
import { reject } from './errors';
import { enqueue, newId, personOf } from './social';

export interface ChaosEnv {
  now: number;
  config: WholeShowConfig;
  random: () => number;
}

export const FALSE_ACCUSATION_PENALTY = 5;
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
    enqueue(soc, 'powerActivated', { power: 'aboveLaw', tokenId: armed.id, incidentId: id, owner, target: { id: o.offenderId, ...who } }, now, 5200);
  }
  // Partners in Crime: the partner shares the offender's forfeit (only the offender gets the offence).
  for (const e of activeEffects(c).filter((x) => x.kind === 'partners' && x.ids.includes(o.offenderId))) {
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

const REPORTING_PHASES = new Set(['headmaster', 'actTitle', 'gameIntro', 'houseRulesIntro', 'game', 'roundEnd', 'transition', 'wheel', 'awards']);

export function accuse(s: ShowState, soc: SocialState, reporterId: string, action: Record<string, unknown>, kind: 'accusation' | 'bounty', cfg: WholeShowConfig, now: number) {
  const c = ensureChaos(soc);
  if (!REPORTING_PHASES.has(s.phase)) reject('Reports open once the games begin');
  const bounty = kind === 'bounty' ? c.bounty : null;
  if (kind === 'bounty' && !bounty) reject('There is no bounty right now');
  const accusedId = kind === 'bounty' ? bounty!.targetId : String(action.accusedId ?? '');
  if (accusedId === reporterId) reject(kind === 'bounty' ? 'You can’t claim the bounty on yourself' : 'You can’t report yourself');
  if (!isContestant(s, accusedId)) reject('Pick a contestant');
  if (c.cases.some((k) => k.status === 'pending' && k.reporterId === reporterId)) reject('Your last report is still waiting for the Headmaster’s verdict');
  const rule = reportableRules(soc, accusedId).find((r) => r.id === action.ruleId);
  if (!rule) reject('That rule isn’t active');
  if (c.cases.some((k) => k.status === 'pending' && k.accusedId === accusedId && k.ruleId === rule.id)) reject('Someone has already reported that — the Headmaster is on it');
  const k: Case = { id: newId(soc, 'k'), kind, reporterId, accusedId, ruleId: rule.id, ruleTitle: rule.title, ruleText: rule.text, at: now, status: 'pending', verdictAt: null, bountyId: bounty?.id ?? null, reward: bounty?.reward ?? 0, adjustmentId: null, incidentId: null };
  c.cases.push(k);
  enqueue(soc, 'accusation', { caseId: k.id, kind, reporter: person(s, reporterId, cfg), accused: person(s, accusedId, cfg), ruleTitle: rule.title, ruleText: rule.text, reward: k.reward, verdict: null }, now, null);
}

/** The host's verdict. Guilty: offence + forfeit, reporter commended (bounty: reward). Not guilty: reporter penalised. */
export function verdict(s: ShowState, soc: SocialState, action: Record<string, unknown>, cfg: WholeShowConfig, now: number) {
  const c = ensureChaos(soc);
  const k = c.cases.find((x) => x.id === action.caseId);
  if (!k) reject('Unknown report');
  if (k.status !== 'pending') reject('That verdict has already been given');
  const guilty = action.guilty === true;
  k.status = guilty ? 'guilty' : 'notGuilty';
  k.verdictAt = now;
  let amount = 0;
  if (guilty) {
    const inc = confirmOffence(s, soc, cfg, now, { offenderId: k.accusedId, ruleId: k.ruleId, ruleTitle: k.ruleTitle, ruleText: k.ruleText, source: k.kind, reporterId: k.reporterId, caseId: k.id });
    k.incidentId = inc.id;
    if (k.kind === 'bounty' && c.bounty && c.bounty.id === k.bountyId) {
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
  const o = soc.overlays.find((x) => x.kind === 'accusation' && x.data.caseId === k.id);
  if (o) {
    o.data = { ...o.data, verdict: guilty ? 'guilty' : 'notGuilty', verdictAt: now, amount, incidentId: k.incidentId };
    o.autoMs = 6000;
    if (o.shownAt !== null) o.endsAt = now + 6000;
  }
}

// ---------------------------------------------------------------- the Headmaster's Bounty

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
  const b = { id: newId(soc, 'b'), targetId, reward, at: now, status: 'active' as const, endedAt: null };
  c.bounty = b;
  c.bounties.push(b);
  const t = person(s, targetId, cfg);
  enqueue(soc, 'bounty', { bountyId: b.id, target: t, reward }, now, 7000);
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
  if (s.phase === 'lobby' || s.phase === 'trailer' || s.phase === 'contestantIntros') reject('Powers open once the games begin');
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
      const dup = activeEffects(c).some((e) => e.kind === t.kind && e.ids.length === ids.length && ids.every((x) => e.ids.includes(x)));
      if (dup) reject(t.kind === 'silence' ? 'They’re already silenced' : 'You’re already partners in crime');
      const e: ChaosEffect = { id: newId(soc, 'e'), kind: t.kind, ownerId, ids, startedAt: now, remainingMs: EFFECT_MS, runningSince: soc.paused ? null : now, endedAt: null };
      c.effects.push(e);
      t.usedAt = now;
      t.targetId = targetId;
      enqueue(soc, 'powerActivated', { power: t.kind, effectId: e.id, owner, target: person(s, targetId, cfg) }, now, 5200);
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
  const inc = soc.incidents.find((x) => x.id === action.incidentId && !x.voided);
  if (!inc || inc.offenderId !== ownerId) reject('That forfeit isn’t yours');
  if ((inc.forfeit ?? 'outstanding') !== 'outstanding') reject('That forfeit has already been dealt with');
  const t = unused(c, ownerId, kind)[0];
  if (!t) reject(`You don’t have ${POWERS[kind].name}`);
  let to: string;
  if (kind === 'snitches') {
    if (!inc.reporterId || inc.source === 'host' || !isContestant(s, inc.reporterId)) reject('Snitches Get Stitches only works on a contestant’s successful report');
    to = inc.reporterId;
  } else {
    to = String(action.targetId ?? '');
    if (to === ownerId || !isContestant(s, to)) reject('Pick another contestant');
  }
  t.usedAt = now;
  t.targetId = to;
  inc.forfeit = 'transferred';
  c.extras.push({ id: newId(soc, 'f'), holderId: to, incidentId: inc.id, reason: kind === 'snitches' ? 'snitch' : 'framed', units: inc.units ?? 1, status: 'outstanding', at: now });
  enqueue(soc, 'powerActivated', { power: kind, owner: person(s, ownerId, cfg), target: person(s, to, cfg), units: inc.units ?? 1, ruleTitle: inc.ruleTitle }, now, 5200);
}

/** Shared forfeits follow a waived original ("no sharing if waived"). */
export function onIncidentWaived(soc: SocialState, incidentId: string) {
  for (const x of soc.chaos?.extras ?? []) if (x.incidentId === incidentId && x.reason === 'partner' && x.status === 'outstanding') x.status = 'waived';
}

// ---------------------------------------------------------------- the Wheel of Chaos

export function startWheel(s: ShowState, soc: SocialState, then: WheelState['then'], now: number) {
  const c = ensureChaos(soc);
  if (c.wheelsDone.includes(s.gameIndex)) reject('This round’s wheel has already been spun');
  c.wheel = { gameIndex: s.gameIndex, stage: 'intro', at: now, spins: {}, first: !c.discovered.includes('wheel'), then };
  if (!c.discovered.includes('wheel')) c.discovered.push('wheel');
}

export function openSpins(soc: SocialState, now: number) {
  const w = ensureChaos(soc).wheel;
  if (!w || w.stage !== 'intro') reject('The wheel isn’t waiting');
  w.stage = 'spinning';
  w.at = now;
}

/** Server-chosen, once per contestant per wheel: retries and reconnects never earn extra spins. */
export function spin(s: ShowState, soc: SocialState, cid: string, random: () => number, now: number): PowerToken {
  const c = ensureChaos(soc);
  const w = c.wheel;
  if (s.phase !== 'wheel' || !w || w.stage !== 'spinning') reject('The wheel isn’t open');
  if (w.spins[cid]) reject('You’ve already spun this round');
  const kind = POWER_KINDS[Math.min(POWER_KINDS.length - 1, Math.floor(random() * POWER_KINDS.length))];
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
  if (w.stage === 'intro') w.stage = 'spinning';
  for (const x of s.contestants) if (!w.spins[x.id]) spin(s, soc, x.id, random, now);
  w.stage = 'done';
  w.at = now;
  c.wheelsDone.push(w.gameIndex);
  // The question-based shield may already have been explained by its own first-time demo.
  if (soc.immunityAnnounced.length && !c.discovered.includes('immunity')) c.discovered.push('immunity');
  const won = new Set(Object.values(w.spins).map((x) => c.tokens.find((t) => t.id === x.tokenId)!.kind));
  for (const kind of POWER_KINDS.filter((k) => won.has(k) && !c.discovered.includes(k))) {
    c.discovered.push(kind);
    // Never says who got it.
    enqueue(soc, 'powerTutorial', { power: kind }, now, null);
  }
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
  wheel: { gameIndex: number; stage: WheelState['stage']; first: boolean; spun: boolean; result: PowerKind | null } | null;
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
    accusable: (REPORTING_PHASES.has(s.phase) ? s.contestants : []).filter((x) => x.id !== me).map((x) => ({ id: x.id, name: x.name, colour: x.colour, rules: reportableRules(soc, x.id).map((r) => ({ id: r.id, title: r.title })) })),
    canReport: REPORTING_PHASES.has(s.phase),
    wheel: w ? { gameIndex: w.gameIndex, stage: w.stage, first: w.first, spun: !!spun, result: spun ? (c.tokens.find((t) => t.id === spun.tokenId)?.kind ?? null) : null } : null,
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
