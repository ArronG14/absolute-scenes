/**
 * Phase 3.3 — SHHHHH… Secret Missions, completion claims, Emergency Meetings (mandatory contextual VAR),
 * the secret points ledger, contestant onboarding/readiness and DECLASSIFIED (docs/17-phase-3-3.md).
 *
 * Pure functions over ShowState.social.missions. Rules that must never blur:
 *  - a mission's value is banked at most once, under the key `mission:<id>`, to its owner (completed)
 *    OR its successful exposer (exposed) — never both;
 *  - secret points never touch the game ledger, round scores, round winners or House Rule privileges,
 *    and only reach the championship once, at DECLASSIFIED (settleSecret, recomputed idempotently);
 *  - claims and exposures are presented and decided strictly in server-accepted order (`seq`);
 *  - phones only ever receive their owner's dossier.
 */
import missionsJson from '../../content/show/missions.json';
import { SHOW_CONFIG } from '../config/show';
import type { ShowState } from '../shared/types';
import type { SocialState, WholeShowConfig } from '../shared/social';
import { FAILED_EXPOSURE_PENALTY, MISSION_TIERS, emptyMissions, type MissionDef, type MissionEvent, type MissionsState, type Onboarding, type PlayerMissionsView } from '../shared/missions';
import { reject } from './errors';
import { enqueue, newId, personOf } from './social';
import { ensureChaos } from './chaos';

export const MISSIONS: MissionDef[] = (missionsJson as { missions: MissionDef[] }).missions;

/** Content check (also run at server start): exactly twelve, three per tier, unique ids. */
export function validateMissions(list: MissionDef[] = MISSIONS): string[] {
  const errs: string[] = [];
  if (list.length !== 12) errs.push(`Expected 12 missions, found ${list.length}`);
  if (new Set(list.map((m) => m.id)).size !== list.length) errs.push('Duplicate mission ids');
  const pts = { easy: 10, medium: 20, hard: 30, extreme: 40 } as const;
  for (const t of MISSION_TIERS) {
    const n = list.filter((m) => m.tier === t);
    if (n.length !== SHOW_CONFIG.roster.length) errs.push(`Tier ${t}: ${n.length} missions (need ${SHOW_CONFIG.roster.length})`);
    if (n.some((m) => m.points !== pts[t])) errs.push(`Tier ${t}: wrong points`);
  }
  return errs;
}

export const missionById = (id: string) => MISSIONS.find((m) => m.id === id) ?? null;

export function ensureMissions(soc: SocialState): MissionsState {
  if (!soc.missions) soc.missions = emptyMissions();
  return soc.missions;
}

// ---------------------------------------------------------------- allocation

/**
 * Random allocation within each tier, without replacement, across the roster — once per show state
 * (live and rehearsal are separate states). Never re-run: refreshes, reconnects, restarts and seat
 * reclaims keep the same dossiers.
 */
export function allocateMissions(soc: SocialState, random: () => number): boolean {
  const m = ensureMissions(soc);
  if (Object.keys(m.assigned).length) return false;
  const ids = SHOW_CONFIG.roster.map((r) => r.id);
  for (const id of ids) m.assigned[id] = [];
  for (const tier of MISSION_TIERS) {
    const pool = MISSIONS.filter((x) => x.tier === tier).map((x) => x.id);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(random() * (i + 1)));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    ids.forEach((cid, i) => {
      m.assigned[cid].push(pool[i]);
      m.records[pool[i]] = { id: pool[i], ownerId: cid, status: 'active', resolvedAt: null, exposedBy: null };
    });
  }
  return true;
}

// ---------------------------------------------------------------- onboarding & readiness

export const defaultOnboarding = (): Onboarding => ({ stage: 'orientation', orientationAt: null, briefingAckAt: null, readyAt: null, override: false });

export function onboardingOf(soc: SocialState, cid: string): Onboarding {
  const m = ensureMissions(soc);
  return (m.onboarding[cid] ??= defaultOnboarding());
}

/** Contestant onboarding steps (lobby only): orientation done → briefing acknowledged → I'M READY. */
export function onboardAction(s: ShowState, soc: SocialState, cid: string, step: unknown, now: number) {
  const c = s.contestants.find((x) => x.id === cid);
  if (!c) reject('Unknown contestant');
  if (s.phase !== 'lobby') reject('The show has started');
  if (!c.profileAt) reject('Finish your profile first');
  const o = onboardingOf(soc, cid);
  switch (step) {
    case 'orientation':
      o.orientationAt ??= now;
      if (o.stage === 'orientation') o.stage = 'briefing';
      return;
    case 'briefing':
      if (!o.orientationAt && !o.override) reject('Have a look round your phone first');
      o.briefingAckAt ??= now;
      return;
    case 'ready':
      if (!o.briefingAckAt && !o.override) reject('Read your confidential briefing first');
      o.stage = 'ready';
      o.readyAt ??= now;
      return;
  }
  reject('Unknown step');
}

export type ReadyStage = 'awaiting' | 'profile' | 'orientation' | 'briefing' | 'ready';

/** Private registration progress per roster seat (host); the TV only gets joining / getting ready / ready. */
export function readiness(s: ShowState): Record<string, ReadyStage> {
  const m = s.social?.missions;
  return Object.fromEntries(
    SHOW_CONFIG.roster.map((r) => {
      const c = s.contestants.find((x) => x.id === r.id);
      if (!c) return [r.id, 'awaiting'];
      if (!c.profileAt) return [r.id, 'profile'];
      const o = m?.onboarding[r.id];
      if (!o) return [r.id, 'orientation'];
      if (o.stage === 'ready' || o.override) return [r.id, 'ready'];
      return [r.id, o.orientationAt ? 'briefing' : 'orientation'];
    }),
  );
}

export const publicReadiness = (stage: ReadyStage): 'joining' | 'gettingReady' | 'ready' => (stage === 'ready' ? 'ready' : stage === 'awaiting' ? 'joining' : 'gettingReady');

/** Host recovery: a contestant whose phone can't finish onboarding is marked ready (their dossier stays on the host desk). */
export function forceReady(s: ShowState, soc: SocialState, cid: string, now: number) {
  const c = s.contestants.find((x) => x.id === cid);
  if (!c) reject('Unknown contestant');
  if (s.phase !== 'lobby') reject('Only in the lobby');
  if (!c.profileAt) reject(`${c.actualName} hasn’t finished their profile`);
  const o = onboardingOf(soc, cid);
  o.override = true;
  o.stage = 'ready';
  o.readyAt ??= now;
}

// ---------------------------------------------------------------- claims & emergency meetings

/**
 * Phase 4.2: genuine claims and exposures are open from the end of Practice Mode (competitive play) until the awards.
 * (Supersedes the earlier opening at the Headmaster Rule.)
 */
const OPEN_PHASES = new Set(['actTitle', 'gameIntro', 'game', 'roundEnd', 'transition', 'wheel']);
/** Phases where a claim / meeting may go on the TV (still only at a safe checkpoint — see canPresent). */
const PRESENT_PHASES = new Set(['actTitle', 'gameIntro', 'game', 'roundEnd', 'transition', 'practice']);
/** In a game, a claim / meeting waits until no game action has happened for this long (reveals and marking done). */
export const PRESENT_QUIET_MS = 3000;

export const missionsOpen = (s: ShowState) => OPEN_PHASES.has(s.phase) && !!s.social?.competitiveAt && !s.social?.missions?.closedAt;
export const inPractice = (s: ShowState) => s.phase === 'practice';

/**
 * Phase 4.2 — THE safe-checkpoint rule for putting a claim / emergency meeting on the TV (server and host queue alike):
 * an allowed phase (a sealed wheel counts; its explainer and live spins don't), nothing live in the game (question,
 * answer window, clock, buzz, music, recording), no pause or freeze, no other takeover on screen or queued, and in a
 * game a few quiet seconds since the last game action (so reveals and answer marking have finished).
 */
export function canPresent(s: ShowState, safe: boolean, now: number): boolean {
  const soc = s.social;
  if (!soc || soc.paused || soc.freeze || soc.overlays.length) return false;
  const w = soc.chaos?.wheel;
  const phaseOk = PRESENT_PHASES.has(s.phase) || (s.phase === 'wheel' && w?.stage === 'done');
  if (!phaseOk || !safe) return false;
  if (s.phase === 'game' && now - (soc.memory?.lastGameActionAt ?? 0) < PRESENT_QUIET_MS) return false;
  return true;
}

/** Phase 4.2 Practice Mode: one practice submission per control per contestant ('report' | 'claim' | 'meeting' | 'bounty'). */
export function usePractice(soc: SocialState, cid: string, control: string) {
  const p = soc.practice;
  if (!p) reject('Practice Mode isn’t on');
  const used = (p.used[cid] ??= []);
  if (used.includes(control)) reject('You’ve tried that one — save it for the real thing!');
  used.push(control);
}
const unresolved = (e: MissionEvent) => e.status === 'queued' || e.status === 'presenting' || e.status === 'var' || e.status === 'selecting';
export const pendingEvents = (m: MissionsState) => m.events.filter(unresolved).sort((a, b) => a.seq - b.seq);
const eligibleForExposure = (m: MissionsState, accusedId: string) => (m.assigned[accusedId] ?? []).filter((id) => m.records[id] && (m.records[id].status === 'active' || m.records[id].status === 'claimed'));

function bank(m: MissionsState, key: string, cid: string, amount: number, reason: string, now: number, missionId: string | null) {
  if (m.ledger.some((e) => e.key === key)) reject('Already banked');
  m.ledger.push({ key, contestantId: cid, amount, reason, at: now, missionId });
}

export function claimMission(s: ShowState, soc: SocialState, cid: string, missionId: unknown, now: number) {
  const m = ensureMissions(soc);
  if (inPractice(s)) {
    // A clearly-labelled practice claim: never a real mission (nothing secret is ever involved).
    if (missionId !== 'practice') reject('In Practice Mode, use the practice claim');
    usePractice(soc, cid, 'claim');
    m.events.push({ id: newId(soc, 'm'), seq: ++m.seq, kind: 'claim', by: cid, missionId: null, accusedId: null, at: now, status: 'queued', held: false, verdictAt: null, overlayId: null, consequence: null, note: null, practice: true });
    return;
  }
  if (!missionsOpen(s)) reject(m.closedAt ? 'Missions are closed for the night' : 'Mission claims open once the games begin');
  const r = m.records[String(missionId ?? '')];
  if (!r || r.ownerId !== cid) reject('That mission isn’t yours');
  if (r.status === 'claimed') reject('Already claimed — waiting for the Host');
  if (r.status !== 'active') reject(r.status === 'completed' ? 'Already completed' : 'That mission was exposed');
  r.status = 'claimed';
  m.events.push({ id: newId(soc, 'm'), seq: ++m.seq, kind: 'claim', by: cid, missionId: r.id, accusedId: null, at: now, status: 'queued', held: false, verdictAt: null, overlayId: null, consequence: null, note: null });
}

export function callMeeting(s: ShowState, soc: SocialState, cid: string, accusedId: unknown, now: number) {
  const m = ensureMissions(soc);
  if (inPractice(s)) {
    const acc = String(accusedId ?? '');
    if (acc === cid || !s.contestants.some((x) => x.id === acc)) reject('Pick another contestant');
    usePractice(soc, cid, 'meeting');
    m.events.push({ id: newId(soc, 'm'), seq: ++m.seq, kind: 'exposure', by: cid, missionId: null, accusedId: acc, at: now, status: 'queued', held: false, verdictAt: null, overlayId: null, consequence: null, note: null, practice: true });
    return;
  }
  if (!missionsOpen(s)) reject(m.closedAt ? 'Missions are closed for the night' : 'Emergency meetings open once the games begin');
  const acc = String(accusedId ?? '');
  if (acc === cid) reject('You can’t expose yourself');
  if (!s.contestants.some((x) => x.id === acc)) reject('Pick a contestant');
  if (m.events.some((e) => unresolved(e) && e.kind === 'exposure' && e.by === cid)) reject('Your emergency meeting is already waiting');
  if (m.events.some((e) => e.kind === 'exposure' && e.by === cid && e.status === 'denied' && e.consequence?.choice === null)) reject('Choose your penalty for the last meeting first');
  if (!eligibleForExposure(m, acc).length) reject('They have no secret missions left to expose');
  m.events.push({ id: newId(soc, 'm'), seq: ++m.seq, kind: 'exposure', by: cid, missionId: null, accusedId: acc, at: now, status: 'queued', held: false, verdictAt: null, overlayId: null, consequence: null, note: null });
}

/**
 * Presents the earliest unresolved event when the show allows (strict seq order; a held event holds
 * everything behind it). Revalidates first: a claim whose mission was exposed meanwhile, or a meeting
 * against someone with nothing left to expose, is voided (never a failed accusation).
 */
export function stepMissions(s: ShowState, soc: SocialState, cfg: WholeShowConfig, now: number, safe = true): boolean {
  const m = soc.missions;
  if (!m) return false;
  let changed = false;
  for (let guard = 0; guard < 10; guard++) {
    const e = pendingEvents(m)[0];
    if (!e || e.status !== 'queued' || e.held) break;
    if (e.practice) {
      if (!inPractice(s)) {
        e.status = 'void';
        e.note = 'Practice ended';
        changed = true;
        continue;
      }
    } else if (e.kind === 'claim') {
      const r = m.records[e.missionId!];
      if (!r || r.status !== 'claimed') {
        e.status = 'void';
        e.note = 'The mission was resolved before this claim came up';
        changed = true;
        continue;
      }
    } else if (!eligibleForExposure(m, e.accusedId!).length) {
      e.status = 'void';
      e.note = 'Nothing left to expose by the time it came up';
      changed = true;
      continue;
    }
    if ((m.closedAt && !e.practice) || !canPresent(s, safe, now)) break;
    if (!e.practice && inPractice(s)) break;
    const by = personOf(s, e.by, cfg);
    const data: Record<string, unknown> =
      e.kind === 'claim'
        ? { eventId: e.id, stage: 'announce', claimant: { id: e.by, ...by }, verdict: null, practice: !!e.practice }
        : { eventId: e.id, stage: 'meeting', accuser: { id: e.by, ...by }, accused: { id: e.accusedId, ...personOf(s, e.accusedId!, cfg) }, verdict: null, practice: !!e.practice };
    const o = enqueue(soc, e.kind === 'claim' ? 'missionClaim' : 'emergency', data, now, null);
    e.overlayId = o.id;
    e.status = 'presenting';
    changed = true;
    break;
  }
  return changed;
}

const eventOf = (m: MissionsState, id: unknown) => {
  const e = m.events.find((x) => x.id === id);
  if (!e) reject('Unknown mission event');
  return e;
};
const overlayOf = (soc: SocialState, e: MissionEvent) => soc.overlays.find((o) => o.id === e.overlayId) ?? null;
const requireOnScreen = (soc: SocialState, e: MissionEvent) => {
  const o = overlayOf(soc, e);
  if (!o || o.shownAt === null) reject('It isn’t on the TV yet — it’s waiting for a safe moment');
  return o;
};

/** Ordinary completion claims: direct Approve / Deny (no VAR). */
export function claimVerdict(s: ShowState, soc: SocialState, action: Record<string, unknown>, now: number) {
  const m = ensureMissions(soc);
  const e = eventOf(m, action.eventId);
  if (e.kind !== 'claim') reject('That isn’t a completion claim');
  if (e.status !== 'presenting' && e.status !== 'var') reject('That claim has already been decided');
  const o = requireOnScreen(soc, e);
  const review = [...(soc.varLog ?? [])].reverse().find((v) => v.eventId === e.id && v.outcome === null);
  if (review) {
    review.outcome = 'stands';
    review.verdict = action.approve === true ? 'approved' : 'denied';
  }
  if (e.practice) {
    // Practice: a generic verdict — never a real mission, no points, nothing recorded.
    e.status = action.approve === true ? 'approved' : 'denied';
    e.verdictAt = now;
    o.data = { ...o.data, stage: 'verdict', verdict: e.status, verdictAt: now, title: action.approve === true ? 'Practice mission' : null, objective: action.approve === true ? 'Practice only — no points awarded.' : null };
    return;
  }
  const r = m.records[e.missionId!];
  const def = missionById(e.missionId!)!;
  if (action.approve === true) {
    if (!r || r.status !== 'claimed') reject('That mission is no longer claimable');
    r.status = 'completed';
    r.resolvedAt = now;
    bank(m, `mission:${r.id}`, e.by, def.points, `Completed: ${def.title}`, now, r.id);
    e.status = 'approved';
    o.data = { ...o.data, stage: 'verdict', verdict: 'approved', verdictAt: now, title: def.title, objective: def.objective };
  } else {
    if (r && r.status === 'claimed') r.status = 'active';
    e.status = 'denied';
    // Denied: the objective stays secret so it can still be attempted.
    o.data = { ...o.data, stage: 'verdict', verdict: 'denied', verdictAt: now };
  }
  e.verdictAt = now;
}

/** Phase 4.2: optional contextual VAR on a completion claim; Approve / Deny then decide it through claimVerdict. */
export function claimVar(s: ShowState, soc: SocialState, action: Record<string, unknown>, now: number) {
  const m = ensureMissions(soc);
  const e = eventOf(m, action.eventId);
  if (e.kind !== 'claim') reject('That isn’t a completion claim');
  if (e.status !== 'presenting') reject(e.status === 'var' ? 'The VAR check is already running' : 'That claim has already been decided');
  const o = requireOnScreen(soc, e);
  e.status = 'var';
  soc.varLog = [...(soc.varLog ?? [])].concat({ id: newId(soc, 'v'), at: now, outcome: null, context: 'mission', eventId: e.id, ...(e.practice ? { practice: true } : {}) });
  o.data = { ...o.data, stage: 'var', varAt: now };
  void s;
}

/** Emergency meeting: the accusation has been made in the room → the mandatory contextual VAR check. */
export function meetingVar(soc: SocialState, action: Record<string, unknown>, now: number) {
  const m = ensureMissions(soc);
  const e = eventOf(m, action.eventId);
  if (e.kind !== 'exposure') reject('That isn’t an emergency meeting');
  if (e.status !== 'presenting') reject(e.status === 'var' || e.status === 'selecting' ? 'The VAR check is already running' : 'That meeting is over');
  const o = requireOnScreen(soc, e);
  e.status = 'var';
  soc.varLog = [...(soc.varLog ?? []), { id: newId(soc, 'v'), at: now, outcome: null, context: 'mission', eventId: e.id, ...(e.practice ? { practice: true } : {}) }];
  o.data = { ...o.data, stage: 'var', varAt: now };
}

/** VAR verdict: Confirm → the host privately picks the exposed mission (TV stays in VAR); Deny → failed exposure. */
export function meetingVerdict(s: ShowState, soc: SocialState, action: Record<string, unknown>, now: number) {
  const m = ensureMissions(soc);
  const e = eventOf(m, action.eventId);
  if (e.kind !== 'exposure') reject('That isn’t an emergency meeting');
  const o = requireOnScreen(soc, e);
  const review = [...(soc.varLog ?? [])].reverse().find((v) => v.eventId === e.id);
  if (action.back === true) {
    if (e.status !== 'selecting') reject('Nothing to go back from');
    e.status = 'var';
    return;
  }
  if (e.status !== 'var') reject(e.status === 'presenting' ? 'Start the VAR check first' : 'That meeting has already been decided');
  if (e.practice) {
    // Practice: a generic verdict — no mission is ever chosen, revealed or touched; no penalty either way.
    e.status = action.confirm === true ? 'confirmed' : 'denied';
    e.verdictAt = now;
    if (review) {
      review.outcome = 'stands';
      review.verdict = e.status;
    }
    o.data = { ...o.data, stage: 'verdict', verdict: e.status, verdictAt: now, title: action.confirm === true ? 'Practice exposure' : null, objective: action.confirm === true ? 'Practice only — no mission revealed, no points.' : null };
    return;
  }
  if (action.confirm === true) {
    e.status = 'selecting';
    return;
  }
  e.status = 'denied';
  e.verdictAt = now;
  e.consequence = { choice: null, at: null, by: null, forfeitId: null };
  if (review) {
    review.outcome = 'stands';
    review.verdict = 'denied';
  }
  o.data = { ...o.data, stage: 'verdict', verdict: 'denied', verdictAt: now };
  void s;
}

/** After Confirm: which of the accused's unresolved missions was correctly exposed. Consequences run only now. */
export function meetingSelect(s: ShowState, soc: SocialState, action: Record<string, unknown>, now: number) {
  const m = ensureMissions(soc);
  const e = eventOf(m, action.eventId);
  if (e.kind !== 'exposure' || e.status !== 'selecting') reject('Confirm the exposure first');
  const o = requireOnScreen(soc, e);
  const id = String(action.missionId ?? '');
  if (!eligibleForExposure(m, e.accusedId!).includes(id)) reject('Pick one of their unresolved missions');
  const r = m.records[id];
  const def = missionById(id)!;
  r.status = 'exposed';
  r.resolvedAt = now;
  r.exposedBy = e.by;
  bank(m, `mission:${id}`, e.by, def.points, `Exposed: ${def.title}`, now, id);
  e.status = 'confirmed';
  e.missionId = id;
  e.verdictAt = now;
  // A later claim on the same mission can no longer succeed.
  for (const x of m.events) if (x.kind === 'claim' && x.missionId === id && unresolved(x)) {
    x.status = 'void';
    x.note = 'Exposed in an earlier emergency meeting';
    if (x.overlayId) soc.overlays = soc.overlays.filter((ov) => ov.id !== x.overlayId);
  }
  const review = [...(soc.varLog ?? [])].reverse().find((v) => v.eventId === e.id);
  if (review) {
    review.outcome = 'stands';
    review.verdict = 'confirmed';
  }
  o.data = { ...o.data, stage: 'verdict', verdict: 'confirmed', verdictAt: now, title: def.title, objective: def.objective };
  void s;
}

/** Failed exposure: the accuser picks −5 secret points OR a shot (never both). The host can record it for them. */
export function chooseConsequence(s: ShowState, soc: SocialState, eventId: unknown, choice: unknown, by: 'contestant' | 'host', actorId: string | null, now: number, cfg: WholeShowConfig) {
  const m = ensureMissions(soc);
  const e = eventOf(m, eventId);
  if (e.kind !== 'exposure' || e.status !== 'denied' || !e.consequence) reject('No penalty to choose');
  if (actorId && e.by !== actorId) reject('That isn’t your meeting');
  if (e.consequence.choice) reject('Already chosen');
  if (choice !== 'points' && choice !== 'forfeit') reject('Choose the points or the forfeit');
  if (choice === 'points') {
    bank(m, `failed:${e.id}`, e.by, -FAILED_EXPOSURE_PENALTY, 'Failed emergency meeting', now, null);
    // Correction 02: a small non-blocking TV toast (name and −5 only — never a balance), like Buy Your Freedom.
    const who = personOf(s, e.by, cfg);
    soc.toasts = [...(soc.toasts ?? []).filter((t) => now - t.at < 10_000), { id: newId(soc, 'z'), kind: 'meetingPenalty', at: now, data: { contestantId: e.by, name: who.name, colour: who.colour, portrait: who.portrait, amount: -FAILED_EXPOSURE_PENALTY } }];
  }
  else {
    // Uses the existing host-confirmed obligations (Shots owed); never a House Rule offence.
    const c = ensureChaos(soc);
    const f = { id: newId(soc, 'f'), holderId: e.by, incidentId: e.id, reason: 'exposure' as const, units: 1, status: 'outstanding' as const, at: now };
    c.extras.push(f);
    e.consequence.forfeitId = f.id;
  }
  e.consequence = { ...e.consequence, choice, at: now, by };
  void s;
}

/** Host: hold an event back (it and everything behind it wait), or release it. */
export function holdEvent(soc: SocialState, action: Record<string, unknown>) {
  const m = ensureMissions(soc);
  const e = eventOf(m, action.eventId);
  const held = action.held === true;
  if (held) {
    if (e.status !== 'queued' && e.status !== 'presenting') reject('Already under way');
    const o = overlayOf(soc, e);
    if (o && o.shownAt !== null) reject('It’s on the TV now');
    if (o) soc.overlays = soc.overlays.filter((x) => x.id !== o.id);
    e.overlayId = null;
    e.status = 'queued';
  }
  e.held = held;
}

/** Host: technical / stale void. Never a failed accusation; a claim's mission goes back to active. */
export function voidEvent(soc: SocialState, action: Record<string, unknown>) {
  const m = ensureMissions(soc);
  const e = eventOf(m, action.eventId);
  if (!unresolved(e)) reject('Already decided');
  if (e.kind === 'claim') {
    const r = m.records[e.missionId!];
    if (r && r.status === 'claimed') r.status = 'active';
  }
  if (e.overlayId) soc.overlays = soc.overlays.filter((o) => o.id !== e.overlayId);
  const review = [...(soc.varLog ?? [])].reverse().find((v) => v.eventId === e.id);
  if (review && review.outcome === null) review.outcome = 'cancelled';
  e.status = 'void';
  e.note = typeof action.note === 'string' && action.note.trim() ? action.note.trim().slice(0, 120) : 'Voided by the Host (technical)';
}

/**
 * Host correction (auditable): put a completed / exposed mission back to active and remove its banked
 * value. Recorded in the audit log; the original event keeps its history.
 */
export function correctMission(soc: SocialState, action: Record<string, unknown>, now: number) {
  const m = ensureMissions(soc);
  const r = m.records[String(action.missionId ?? '')];
  if (!r) reject('Unknown mission');
  if (r.status !== 'completed' && r.status !== 'exposed') reject('Only a completed or exposed mission can be corrected');
  const before = r.status;
  r.status = 'active';
  r.resolvedAt = null;
  r.exposedBy = null;
  m.ledger = m.ledger.filter((x) => x.key !== `mission:${r.id}`);
  (m.audit ??= []).push({ at: now, text: `Correction: ${missionById(r.id)?.title ?? r.id} (${before}) reset to active by the Host` });
}

// ---------------------------------------------------------------- Identity Crisis nickname

export function requestNickname(soc: SocialState, cid: string, raw: unknown, now: number) {
  const m = ensureMissions(soc);
  const mine = (m.assigned[cid] ?? []).find((id) => missionById(id)?.nickname);
  if (!mine || m.records[mine]?.status !== 'active' && m.records[mine]?.status !== 'claimed') reject('No nickname needed');
  const name = String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (!name) reject('Enter your nickname');
  if (m.nicknames.some((n) => n.contestantId === cid && n.status === 'pending')) reject('Your nickname is waiting for the Host');
  m.nicknames.push({ id: newId(soc, 'n'), contestantId: cid, name, status: 'pending', at: now, decidedAt: null });
}

export function decideNickname(soc: SocialState, action: Record<string, unknown>, now: number) {
  const m = ensureMissions(soc);
  const n = m.nicknames.find((x) => x.id === action.id);
  if (!n || n.status !== 'pending') reject('Nothing to decide');
  n.status = action.approve === true ? 'approved' : 'rejected';
  n.decidedAt = now;
}

// ---------------------------------------------------------------- secret points & DECLASSIFIED

export function secretTotals(s: ShowState): Record<string, number> {
  const t: Record<string, number> = Object.fromEntries(s.contestants.map((c) => [c.id, 0]));
  for (const e of s.social?.missions?.ledger ?? []) t[e.contestantId] = (t[e.contestantId] ?? 0) + e.amount;
  return t;
}

/** Missions close before the awards: refused while a claim / meeting / penalty choice is still open. */
export function closeMissions(soc: SocialState, now: number) {
  const m = soc.missions;
  if (!m) return;
  const open = pendingEvents(m);
  if (open.length) reject(`Resolve the secret mission ${open[0].kind === 'claim' ? 'claim' : 'emergency meeting'} first (or void it)`);
  const choosing = m.events.find((e) => e.status === 'denied' && e.consequence && !e.consequence.choice);
  if (choosing) reject('A failed emergency meeting still needs its penalty chosen');
  m.closedAt ??= now;
}

/**
 * The secret points join the championship exactly once: one adjustment per contestant (`secret:<id>`),
 * rebuilt from the secret ledger each time so a rehearsal re-run can never double count.
 */
export function settleSecret(s: ShowState, now: number) {
  const p = s.production!;
  p.adjustments = p.adjustments.filter((a) => !a.id.startsWith('secret:'));
  const t = secretTotals(s);
  for (const c of s.contestants) if (t[c.id]) p.adjustments.push({ id: `secret:${c.id}`, contestantId: c.id, amount: t[c.id], reason: 'Secret missions (DECLASSIFIED)', at: now });
}

export interface DeclassifiedDossier {
  id: string;
  name: string;
  colour: string;
  portrait: string | null;
  missions: { id: string; tier: string; points: number; title: string; objective: string; status: 'completed' | 'exposed' | 'incomplete'; exposedBy: string | null }[];
  exposures: { title: string; points: number; victim: string }[];
  penalties: number;
  total: number;
}

/** Everything DECLASSIFIED reveals — secret scoring only, never combined totals or rankings. */
export function declassified(s: ShowState, cfg: WholeShowConfig): DeclassifiedDossier[] {
  const m = s.social?.missions;
  if (!m) return [];
  const t = secretTotals(s);
  const name = (id: string) => personOf(s, id, cfg).name;
  return s.contestants.map((c) => ({
    id: c.id,
    name: c.name,
    colour: c.colour,
    portrait: c.portrait,
    missions: (m.assigned[c.id] ?? []).map((id) => {
      const d = missionById(id)!;
      const r = m.records[id];
      return { id, tier: d.tier, points: d.points, title: d.title, objective: d.objective, status: r?.status === 'completed' ? 'completed' : r?.status === 'exposed' ? 'exposed' : 'incomplete', exposedBy: r?.exposedBy ? name(r.exposedBy) : null };
    }),
    exposures: Object.values(m.records)
      .filter((r) => r.status === 'exposed' && r.exposedBy === c.id)
      .map((r) => ({ title: missionById(r.id)!.title, points: missionById(r.id)!.points, victim: name(r.ownerId) })),
    penalties: m.ledger.filter((e) => e.contestantId === c.id && e.amount < 0).reduce((a, e) => a + e.amount, 0),
    total: t[c.id] ?? 0,
  }));
}

/** Internal statistics (host only; never in the locked awards / Night in Numbers). */
export function missionStats(s: ShowState) {
  const m = s.social?.missions;
  const ev = m?.events ?? [];
  const recs = Object.values(m?.records ?? {});
  const vars = s.social?.varLog ?? [];
  return {
    completed: recs.filter((r) => r.status === 'completed').length,
    exposed: recs.filter((r) => r.status === 'exposed').length,
    deniedClaims: ev.filter((e) => e.kind === 'claim' && e.status === 'denied').length,
    successfulExposures: ev.filter((e) => e.kind === 'exposure' && e.status === 'confirmed').length,
    failedExposures: ev.filter((e) => e.kind === 'exposure' && e.status === 'denied').length,
    voided: ev.filter((e) => e.status === 'void').length,
    varContextual: vars.filter((v) => v.context).length,
    varStandalone: vars.filter((v) => !v.context).length,
    varByContext: { houseRule: vars.filter((v) => v.context === 'houseRule').length, bounty: vars.filter((v) => v.context === 'bounty').length, mission: vars.filter((v) => v.context === 'mission').length },
    secret: secretTotals(s),
  };
}

// ---------------------------------------------------------------- phone view

export function playerMissions(s: ShowState, soc: SocialState, me: string): PlayerMissionsView | null {
  const m = soc.missions;
  if (!m || !m.assigned[me]) return null;
  const mine = m.events.filter((e) => e.by === me);
  const nm = (id: string | null) => s.contestants.find((x) => x.id === id)?.name ?? '';
  const claim = mine.find((e) => e.kind === 'claim' && unresolved(e));
  const exp = mine.find((e) => e.kind === 'exposure' && unresolved(e));
  const cons = mine.find((e) => e.kind === 'exposure' && e.status === 'denied' && e.consequence && !e.consequence.choice);
  const nick = [...m.nicknames].reverse().find((n) => n.contestantId === me) ?? null;
  return {
    cards: m.assigned[me].map((id) => {
      const d = missionById(id)!;
      return { id, tier: d.tier, points: d.points, title: d.title, objective: d.objective, status: m.records[id]?.status ?? 'active', nickname: !!d.nickname, note: d.note ?? null };
    }),
    secretPoints: m.ledger.filter((e) => e.contestantId === me).reduce((a, e) => a + e.amount, 0),
    practice: { on: inPractice(s), used: soc.practice?.used[me] ?? [] },
    onboarding: m.onboarding[me] ?? defaultOnboarding(),
    open: missionsOpen(s),
    pendingClaim: claim?.missionId ?? null,
    pendingExposure: exp ? { id: exp.id, accusedName: nm(exp.accusedId) } : null,
    consequence: cons ? { eventId: cons.id, accusedName: nm(cons.accusedId) } : null,
    nickname: nick ? { name: nick.name, status: nick.status } : null,
    // Rivals by public name only once the introductions have revealed everyone.
    rivals: s.production?.introsDone && (missionsOpen(s) || inPractice(s)) ? s.contestants.filter((x) => x.id !== me).map((x) => ({ id: x.id, name: x.name, colour: x.colour })) : [],
  };
}
