/**
 * Whole-show social layer (docs/10-whole-show.md). Pure functions over
 * ShowState.social; called by the show engine. Nothing here touches the
 * points ledger or any game state: House Rules, rule breaks, the Headmaster
 * and Diplomatic Immunity never change scores, timers or eligibility.
 */
import type { ShowState } from '../shared/types';
import { HOST_COLOUR } from '../shared/palette';
import {
  DEFAULT_MIX,
  HOST_ID,
  emptySocial,
  type HouseRule,
  type ImmunityGrant,
  type Overlay,
  type OverlayKind,
  type RoundResult,
  type RoundScore,
  type RulePrivilege,
  type SocialState,
  type WholeShowConfig,
} from '../shared/social';
import { reject } from './errors';
import { callMeeting, chooseConsequence, claimMission, claimVar, claimVerdict, correctMission, decideNickname, holdEvent, meetingSelect, meetingVar, meetingVerdict, requestNickname, voidEvent } from './missions';
import { answerChallenge } from './memory';
import { chooseCardPenalty, issueCard, voidCard } from './cards';
import { accuse, buyFreedom, caseVar, cancelObligation, confirmOffence, dismissCase, verbalReport, ensureChaos, onIncidentWaived, placeBounty, react, reportableRules, settleExecutive, spin, usePower, verdict, voidOffenceConsequences, withdrawBounty } from './chaos';

export interface SocialEnv {
  now: number;
  config: WholeShowConfig;
  rehearsal: boolean;
  /** Random number in [0, 1) — used once per tied round, then persisted. */
  random: () => number;
  /** Is the TV safe to interrupt (no live question, clock or music)? */
  safe: boolean;
  /** Perfect Timing: the running game is at its bonus House Rule moment (a bonus rule may be written mid-game). */
  ruleWindow?: boolean;
  gameTitle: (index: number) => string;
}

export function ensureSocial(s: ShowState): SocialState {
  if (!s.social) s.social = emptySocial();
  return s.social;
}

export const newId = (soc: SocialState, prefix: string) => `${prefix}${++soc.seq}`;

export function personOf(s: ShowState, id: string, cfg: WholeShowConfig): { name: string; colour: string; portrait: string | null } {
  if (id === HOST_ID) return { name: cfg.hostName, colour: HOST_COLOUR.id, portrait: s.hostPortrait ?? (cfg.media?.hostPortrait ? `/media/${cfg.media.hostPortrait}` : null) };
  const c = s.contestants.find((x) => x.id === id);
  return { name: c?.name ?? 'Someone', colour: c?.colour ?? 'ink', portrait: c?.portrait ?? null };
}

// ---------------------------------------------------------------- overlays

/**
 * Durations (ms) for the few overlays that still dismiss themselves (minor, informational).
 * Host experience amendment (10 Dec): every MAJOR social / administrative / disciplinary announcement — rule
 * breaks, detentions, verdicts, cards, points awards, power activations (incl. Diplomatic Immunity), bounty
 * posters, Buy Your Freedom, repeals — plays its entrance and then HOLDS until the Host clears the TV.
 */
export const OVERLAY_MS: Partial<Record<OverlayKind, number>> = {
  immunityUnlocked: 4300,
};

/** First shield of the night: POWER UNLOCKED (~3.5 s) + three how-to beats, then it closes itself. */
export const IMMUNITY_DEMO_MS = 15_500;

export function enqueue(soc: SocialState, kind: OverlayKind, data: Record<string, unknown>, now: number, autoMs: number | null = OVERLAY_MS[kind] ?? null): Overlay {
  const o: Overlay = { id: newId(soc, 'o'), kind, data, createdAt: now, shownAt: null, autoMs, endsAt: null };
  soc.overlays.push(o);
  return o;
}

/**
 * Moves the overlay queue on: drops a finished overlay, then shows the next
 * one only when it is safe (never on top of a live question, clock or music).
 * Returns true if anything changed.
 */
/** Call-outs that may interrupt a running game (its clocks are frozen while they play). */
// Director's Cut: power activations interrupt like a rule break (frozen + held until the host resumes).
export const PRIORITY_OVERLAYS = new Set(['ruleBreak', 'headmaster', 'accusation', 'powerActivated']);

export function advanceOverlays(soc: SocialState, now: number, safe: boolean, canInterrupt = false): boolean {
  let changed = false;
  for (let guard = 0; guard < 20; guard++) {
    const front = soc.overlays[0];
    if (!front) break;
    if (front.shownAt !== null) {
      if (front.endsAt !== null && now >= front.endsAt) {
        soc.overlays.shift();
        changed = true;
        continue;
      }
      break;
    }
    // Pause/intermission overlays are only ever created when it is already safe.
    if (!safe && front.kind !== 'pause' && front.kind !== 'intermission' && !(canInterrupt && PRIORITY_OVERLAYS.has(front.kind))) {
      // Host experience amendment (10 Dec): a call-out that may interrupt the game (rule break, detention, report,
      // power) never waits behind a moment that is only waiting for a safe point (e.g. Buy Your Freedom); it steps
      // ahead of it. Nothing is dropped and everything else keeps its order.
      const i = canInterrupt ? soc.overlays.findIndex((o) => o.shownAt === null && PRIORITY_OVERLAYS.has(o.kind)) : -1;
      if (i <= 0) break;
      const [jump] = soc.overlays.splice(i, 1);
      soc.overlays.unshift(jump);
      continue;
    }
    front.shownAt = now;
    front.endsAt = front.autoMs !== null ? now + front.autoMs : null;
    if (front.kind === 'leaderboard') soc.leaderboardReveals += 1;
    changed = true;
    break;
  }
  return changed;
}

export const shownOverlay = (soc: SocialState): Overlay | null => (soc.overlays[0]?.shownAt != null ? soc.overlays[0] : null);

// ---------------------------------------------------------------- immunity (derived from the ledger)

/**
 * Immunity grants are derived from the points ledger + reward designations,
 * so they are exactly-once by construction and an undone award removes the
 * grant with it. Only main contestants can earn one.
 */
export function immunityGrants(s: ShowState, cfg: WholeShowConfig, rehearsal: boolean): ImmunityGrant[] {
  const designations = rehearsal ? cfg.immunity.rehearsal : cfg.immunity.live;
  const ids = new Set(s.contestants.map((c) => c.id));
  const out: ImmunityGrant[] = [];
  for (const d of designations) {
    const hits = s.ledger.filter((e) => e.points > 0 && ids.has(e.contestantId) && (e.key === d.match || e.key.startsWith(`${d.match}:`)));
    if (d.mode === 'first') {
      const e = hits[0];
      if (e) out.push({ key: d.id, designationId: d.id, contestantId: e.contestantId, ledgerKey: e.key, at: e.at });
    } else {
      const seen = new Set<string>();
      for (const e of hits) {
        if (seen.has(e.contestantId)) continue;
        seen.add(e.contestantId);
        out.push({ key: `${d.id}:${e.contestantId}`, designationId: d.id, contestantId: e.contestantId, ledgerKey: e.key, at: e.at });
      }
    }
  }
  return out;
}

export function immunityBalances(s: ShowState, cfg: WholeShowConfig, rehearsal: boolean): Record<string, { earned: number; redeemed: number; balance: number }> {
  const soc = ensureSocial(s);
  const grants = immunityGrants(s, cfg, rehearsal);
  return Object.fromEntries(
    s.contestants.map((c) => {
      // Question-based shields + Diplomatic Immunity won on the Wheel of Chaos (Phase 3).
      const earned = grants.filter((g) => g.contestantId === c.id).length + (soc.chaos?.tokens.filter((t) => t.kind === 'immunity' && t.ownerId === c.id).length ?? 0);
      const redeemed = soc.redemptions.filter((r) => r.contestantId === c.id).length;
      return [c.id, { earned, redeemed, balance: Math.max(0, earned - redeemed) }];
    }),
  );
}

/** After any committed action: celebrate newly earned immunities once (POWER UNLOCKED). */
export function announceImmunity(s: ShowState, cfg: WholeShowConfig, rehearsal: boolean, now: number) {
  const soc = ensureSocial(s);
  for (const g of immunityGrants(s, cfg, rehearsal)) {
    if (soc.immunityAnnounced.includes(g.key)) continue;
    // Director's Cut: question-based immunity is a PRIVATE acquisition — a notice on the winner's phone only,
    // never a TV announcement (every enabled power was explained before the first wheel).
    soc.immunityAnnounced.push(g.key);
    soc.privateMoments = [...(soc.privateMoments ?? []).filter((m) => now - m.at < 60_000), { id: newId(soc, 'p'), contestantId: g.contestantId, kind: 'immunityUnlocked', at: now }];
  }
}

// ---------------------------------------------------------------- round winners

/**
 * A round's winner is whoever scored most IN THAT GAME (from the ledger,
 * plus non-championship extras such as the Game 07 guest). Ties are joint
 * winners; one is drawn at random for the House Rule (persisted). If everyone
 * scored zero there is no privilege. A highest negative score still wins.
 */
export function computeRound(
  s: ShowState,
  input: { gameIndex: number; gameId: string; title: string; extras: RoundScore[]; noRule?: boolean },
  env: Pick<SocialEnv, 'now' | 'random'>,
): RoundResult {
  const scores: RoundScore[] = [
    ...s.contestants.map((c) => ({
      id: c.id,
      name: c.name,
      colour: c.colour,
      guest: false,
      score: s.ledger.filter((e) => e.gameId === input.gameId && e.contestantId === c.id).reduce((a, e) => a + e.points, 0),
    })),
    ...input.extras,
  ];
  const allZero = scores.every((x) => x.score === 0);
  const top = Math.max(...scores.map((x) => x.score));
  const winners = allZero ? [] : scores.filter((x) => x.score === top).map((x) => x.id);
  // Final amendment §6.7: the last competitive game is celebrated, but no House Rule follows it.
  const ruleMaker = winners.length && !input.noRule ? winners[Math.min(winners.length - 1, Math.floor(env.random() * winners.length))] : null;
  // Phase 2 §4.8: the round opens on a ROUND COMPLETE hold; nothing is revealed until the host presses Reveal.
  return { gameIndex: input.gameIndex, gameId: input.gameId, title: input.title, scores, winners, allZero, ruleMaker, stage: 'holding', drawAt: null, revealAt: null, at: env.now, privilegeId: null };
}

export function grantPrivilege(s: ShowState, round: RoundResult, now: number) {
  const soc = ensureSocial(s);
  if (!round.ruleMaker || round.privilegeId) return; // exactly once per round (replays never re-grant)
  const who = round.scores.find((x) => x.id === round.ruleMaker)!;
  const p: RulePrivilege = {
    id: newId(soc, 'p'),
    holderId: who.id,
    holderName: who.name,
    holderColour: who.colour,
    holderKind: who.guest ? 'guest' : 'contestant',
    gameIndex: round.gameIndex,
    gameTitle: round.title,
    status: 'open',
    proposal: null,
    note: null,
    createdAt: now,
    resolvedAt: null,
    ruleId: null,
  };
  soc.privileges.push(p);
  round.privilegeId = p.id;
}

/** Perfect Timing: an in-round bonus privilege (e.g. Fastest Finger), exactly once per key. */
export function grantBonusPrivilege(s: ShowState, input: { key: string; holderId: string; gameIndex: number; gameTitle: string }, now: number): boolean {
  const soc = ensureSocial(s);
  if (soc.privileges.some((x) => x.bonus === input.key)) return false;
  const who = s.contestants.find((c) => c.id === input.holderId);
  if (!who) return false;
  soc.privileges.push({
    id: newId(soc, 'p'),
    holderId: who.id,
    holderName: who.name,
    holderColour: who.colour,
    holderKind: 'contestant',
    gameIndex: input.gameIndex,
    gameTitle: input.gameTitle,
    status: 'open',
    proposal: null,
    note: null,
    createdAt: now,
    resolvedAt: null,
    ruleId: null,
    bonus: input.key,
  });
  return true;
}

// ---------------------------------------------------------------- rules

function cleanText(raw: unknown, max: number, what: string): string {
  if (typeof raw !== 'string') reject(`Enter the ${what}`);
  const t = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) reject(`Enter the ${what}`);
  if (t.length > max) reject(`The ${what} is too long (max ${max} characters)`);
  return t;
}

function addRule(s: ShowState, rule: Omit<HouseRule, 'id' | 'addedAt'>, replaceRuleId: string | null, env: SocialEnv): HouseRule {
  const soc = ensureSocial(s);
  const now = env.now;
  const full: HouseRule = { ...rule, id: newId(soc, 'r'), addedAt: now };
  let replaced: HouseRule | null = null;
  if (soc.rules.length >= env.config.maxRules) {
    replaced = soc.rules.find((r) => r.id === replaceRuleId) ?? null;
    if (!replaced) reject(`There are already ${env.config.maxRules} rules — choose one to replace`);
    soc.rules = soc.rules.filter((r) => r.id !== replaced!.id);
    soc.ruleLog.push({ at: now, type: 'replaced', ruleId: replaced.id, title: replaced.title, text: replaced.text, authorName: replaced.authorName, originTitle: replaced.originTitle, replacedBy: full.id });
  }
  soc.rules.push(full);
  soc.ruleLog.push({ at: now, type: 'added', ruleId: full.id, title: full.title, text: full.text, authorName: full.authorName, originTitle: full.originTitle });
  enqueue(soc, 'ruleAnnounce', { ruleId: full.id, title: full.title, text: full.text, authorName: full.authorName, authorColour: personColour(s, full.authorId), originTitle: full.originTitle, repealed: replaced ? { title: replaced.title, text: replaced.text } : null }, now);
  return full;
}

const personColour = (s: ShowState, id: string) => s.contestants.find((c) => c.id === id)?.colour ?? 'ink';

export function announceFirstRule(s: ShowState, env: SocialEnv) {
  const soc = ensureSocial(s);
  if (soc.firstRuleAt) reject('The first House Rule is already in force');
  addRule(s, { title: env.config.firstRule.title, text: env.config.firstRule.text, authorId: HOST_ID, authorName: env.config.hostName, originGameIndex: null, originTitle: 'The host' }, null, env);
  soc.firstRuleAt = env.now;
}

function requirePrivilege(soc: SocialState, id: unknown): RulePrivilege {
  const p = soc.privileges.find((x) => x.id === id);
  if (!p) reject('Unknown House Rule privilege');
  return p;
}

function validateReplace(soc: SocialState, cfg: WholeShowConfig, replaceRuleId: unknown): string | null {
  if (soc.rules.length < cfg.maxRules) return null;
  if (typeof replaceRuleId !== 'string' || !soc.rules.some((r) => r.id === replaceRuleId)) reject(`All ${cfg.maxRules} rule slots are full — choose the rule to replace`);
  return replaceRuleId;
}

function submit(s: ShowState, p: RulePrivilege, action: Record<string, unknown>, env: SocialEnv) {
  const soc = ensureSocial(s);
  if (p.status !== 'open' && p.status !== 'revise') reject(p.status === 'submitted' ? 'Already submitted — waiting for the host' : 'This House Rule privilege is closed');
  const title = cleanText(action.title, env.config.limits.ruleTitle, 'rule name');
  const text = cleanText(action.text, env.config.limits.ruleText, 'rule');
  p.proposal = { title, text, replaceRuleId: validateReplace(soc, env.config, action.replaceRuleId), at: env.now };
  p.status = 'submitted';
  p.note = null;
}

// ---------------------------------------------------------------- actions

const OVERLAY_KINDS: OverlayKind[] = ['shotTime', 'var', 'breakingNews', 'tvMessage', 'houseRules', 'leaderboard', 'technical'];

/** Host actions on the social layer. Returns a short undo-ish label for logs (unused) or nothing. */
export function socialHostAction(s: ShowState, action: { type: string; [k: string]: unknown }, env: SocialEnv, totals: () => Record<string, number>) {
  const soc = ensureSocial(s);
  const now = env.now;
  const cfg = env.config;
  // Duplicate-tap protection for the quick actions.
  if (typeof action.requestId === 'string') {
    if (soc.requestIds.includes(action.requestId)) reject('Already recorded');
    soc.requestIds = [...soc.requestIds.slice(-49), action.requestId];
  }
  switch (action.type) {
    // ---- The Host's Disciplinary Powers (cards are never House Rule offences)
    case 'issueCard':
      issueCard(s, soc, action, now);
      return;
    case 'cardPenalty':
      // Backup: the offender's phone can't choose (the Host chooses what they say).
      chooseCardPenalty(s, soc, action, 'host', null, now, cfg);
      return;
    case 'voidCard':
      voidCard(soc, s, action);
      return;
    case 'ruleBreak': {
      // Three taps: RULE BREAK → offender → rule. This is the third tap: record now, alarm when safe.
      const offenderId = String(action.offenderId ?? '');
      if (offenderId !== HOST_ID && !s.contestants.some((c) => c.id === offenderId)) reject('Unknown offender');
      // Active House Rules, plus Silence, Peasant while the offender is silenced (Phase 3).
      const rule = reportableRules(soc, offenderId).find((r) => r.id === action.ruleId);
      if (!rule) reject('That rule is no longer active');
      const recent = soc.incidents.find((i) => !i.voided && i.offenderId === offenderId && i.ruleId === rule.id && now - i.at < 2500);
      if (recent) reject('Already recorded');
      const who = personOf(s, offenderId, cfg);
      if (s.phase === 'practice') {
        // Phase 4.2 Practice Mode: the alarm plays, nothing is recorded (no offence, forfeit or statistic).
        enqueue(soc, 'ruleBreak', { incidentId: null, practice: true, offenderId, name: who.name, colour: who.colour, portrait: who.portrait, ruleTitle: rule.title, ruleText: rule.text, units: 1 }, now);
        return;
      }
      const inc = confirmOffence(s, soc, cfg, now, { offenderId, ruleId: rule.id, ruleTitle: rule.title, ruleText: rule.text, source: 'host' });
      // Never a running count on screen (offence totals stay secret until the awards).
      enqueue(soc, 'ruleBreak', { incidentId: inc.id, offenderId, name: who.name, colour: who.colour, portrait: who.portrait, ruleTitle: rule.title, ruleText: rule.text, units: inc.units ?? 1 }, now);
      return;
    }
    case 'voidIncident': {
      // Fast undo of an accidental rule break (not the same as immunity).
      const i = soc.incidents.find((x) => x.id === action.incidentId);
      if (!i || i.voided) reject('Nothing to undo');
      if (i.waived) reject('Immunity was used on this one — it stays on the record');
      i.voided = true;
      soc.overlays = soc.overlays.filter((o) => !(o.kind === 'ruleBreak' && o.data.incidentId === i.id));
      voidOffenceConsequences(s, soc, i);
      return;
    }
    case 'headmaster': {
      const loserId = String(action.loserId ?? '');
      if (!s.contestants.some((c) => c.id === loserId)) reject('Pick the contestant who was last');
      const recent = soc.headmaster.find((h) => !h.voided && h.loserId === loserId && now - h.at < 2500);
      if (recent) reject('Already recorded');
      const who = personOf(s, loserId, cfg);
      if (s.phase === 'practice') {
        enqueue(soc, 'headmaster', { lossId: null, practice: true, loserId, name: who.name, colour: who.colour, portrait: who.portrait }, now);
        return;
      }
      const id = newId(soc, 'h');
      soc.headmaster.push({ id, loserId, loserName: who.name, at: now, gameIndex: s.gameIndex, voided: false, waived: false, forfeit: 'outstanding' });
      enqueue(soc, 'headmaster', { lossId: id, loserId, name: who.name, colour: who.colour, portrait: who.portrait }, now);
      return;
    }
    case 'voidHeadmaster': {
      const h = soc.headmaster.find((x) => x.id === action.lossId);
      if (!h || h.voided) reject('Nothing to undo');
      if (h.waived) reject('Immunity was used on this one — it stays on the record');
      h.voided = true;
      soc.overlays = soc.overlays.filter((o) => !(o.kind === 'headmaster' && o.data.lossId === h.id));
      return;
    }
    case 'redeemImmunity':
      // Backup for the host (the contestant normally redeems on their own phone).
      redeem(s, action.lossId ? 'headmaster' : 'rule', String(action.lossId ?? action.incidentId ?? ''), null, env);
      return;
    case 'cancelForfeit':
      // Host safety/correction cancel — recorded as cancelled, never as a completed shot.
      cancelObligation(soc, action);
      return;
    case 'clearForfeit': {
      if (action.kind === 'extra') {
        const x = ensureChaos(soc).extras.find((e) => e.id === action.id);
        if (!x || x.status !== 'outstanding') reject('That forfeit is already resolved');
        x.status = 'cleared';
        return;
      }
      // The optional forfeit was done or declined: nothing left to redeem against. The offence stays recorded.
      const f = forfeitTarget(soc, action.kind === 'headmaster' ? 'headmaster' : 'rule', String(action.id ?? ''));
      if (f.forfeit !== 'outstanding' && f.forfeit !== undefined) reject('That forfeit is already resolved');
      f.forfeit = 'cleared';
      return;
    }
    // ---- Phase 3: verdicts and the Host's Bounty
    case 'verdict':
      verdict(s, soc, action, cfg, now);
      return;
    // ---- Phase 3.3: contextual VAR on a report / bounty claim, secret missions and emergency meetings
    case 'caseVar':
      caseVar(soc, action, now);
      return;
    // ---- Phase 4.1: a report called out in the room, logged by the Host with the reporter's credit
    case 'verbalReport':
      verbalReport(s, soc, action, cfg, now);
      return;
    case 'dismissCase':
      dismissCase(soc, action, now);
      return;
    case 'missionVerdict':
      claimVerdict(s, soc, action, now);
      return;
    case 'claimVar':
      claimVar(s, soc, action, now);
      return;
    case 'meetingVar':
      meetingVar(soc, action, now);
      return;
    case 'meetingVerdict':
      meetingVerdict(s, soc, action, now);
      return;
    case 'meetingSelect':
      meetingSelect(s, soc, action, now);
      return;
    case 'missionConsequence':
      chooseConsequence(s, soc, action.eventId, action.choice, 'host', null, now, cfg);
      return;
    case 'missionHold':
      holdEvent(soc, action);
      return;
    case 'missionVoid':
      voidEvent(soc, action);
      return;
    case 'missionCorrect':
      correctMission(soc, action, now);
      return;
    case 'nicknameDecision':
      decideNickname(soc, action, now);
      return;
    case 'placeBounty':
      placeBounty(s, soc, action, cfg, now);
      return;
    case 'withdrawBounty':
      withdrawBounty(soc, now);
      return;
    case 'submitForGuest': {
      // The Game 07 guest (Arron) proposes through the host panel.
      const p = requirePrivilege(soc, action.privilegeId);
      if (p.holderKind !== 'guest') reject('Contestants submit on their own phones');
      submit(s, p, action, env);
      return;
    }
    case 'approveRule': {
      const p = requirePrivilege(soc, action.privilegeId);
      if (p.status !== 'submitted' || !p.proposal) reject('Nothing submitted to approve');
      // The host may tidy the wording; never publish anything unapproved.
      const title = action.title !== undefined ? cleanText(action.title, cfg.limits.ruleTitle, 'rule name') : p.proposal.title;
      const text = action.text !== undefined ? cleanText(action.text, cfg.limits.ruleText, 'rule') : p.proposal.text;
      const replaceRuleId = soc.rules.length >= cfg.maxRules ? validateReplace(soc, cfg, action.replaceRuleId ?? p.proposal.replaceRuleId) : null;
      const rule = addRule(s, { title, text, authorId: p.holderId, authorName: p.holderName, originGameIndex: p.gameIndex, originTitle: p.gameTitle }, replaceRuleId, env);
      p.status = 'approved';
      p.resolvedAt = now;
      p.ruleId = rule.id;
      settleExecutive(soc, p.id, true, now);
      return;
    }
    case 'reviseRule': {
      const p = requirePrivilege(soc, action.privilegeId);
      if (p.status !== 'submitted') reject('Nothing submitted');
      p.status = 'revise';
      p.note = typeof action.note === 'string' && action.note.trim() ? action.note.trim().slice(0, 160) : null;
      return;
    }
    case 'rejectRule': {
      const p = requirePrivilege(soc, action.privilegeId);
      if (p.status !== 'submitted' && p.status !== 'revise' && p.status !== 'open') reject('This privilege is closed');
      p.status = 'rejected';
      p.resolvedAt = now;
      settleExecutive(soc, p.id, false, now);
      return;
    }
    case 'declineRule': {
      const p = requirePrivilege(soc, action.privilegeId);
      if (p.status === 'approved' || p.status === 'rejected' || p.status === 'declined') reject('This privilege is closed');
      p.status = 'declined';
      p.resolvedAt = now;
      settleExecutive(soc, p.id, false, now);
      return;
    }
    case 'repealRule': {
      const rule = soc.rules.find((r) => r.id === action.ruleId);
      if (!rule) reject('That rule is not active');
      soc.rules = soc.rules.filter((r) => r.id !== rule.id);
      soc.ruleLog.push({ at: now, type: 'repealed', ruleId: rule.id, title: rule.title, text: rule.text, authorName: rule.authorName, originTitle: rule.originTitle });
      enqueue(soc, 'ruleRepealed', { title: rule.title, text: rule.text }, now);
      return;
    }
    case 'overlay': {
      const kind = action.kind as OverlayKind;
      if (!OVERLAY_KINDS.includes(kind)) reject('Unknown TV takeover');
      if (kind === 'leaderboard' && s.phase === 'practice') reject('No leaderboards in Practice Mode');
      let data: Record<string, unknown> = {};
      if (kind === 'breakingNews' || kind === 'tvMessage') data = { text: cleanText(action.text, cfg.limits.message, 'message') };
      if (kind === 'breakingNews' && typeof action.portraitId === 'string' && action.portraitId) {
        const pid = action.portraitId;
        if (pid !== HOST_ID && !s.contestants.some((c) => c.id === pid)) reject('Unknown person for the news portrait');
        const who = personOf(s, pid, cfg);
        data = { ...data, person: { id: pid, name: who.name, colour: who.colour, portrait: who.portrait } };
      }
      if (kind === 'var') {
        const review = { id: newId(soc, 'v'), at: now, outcome: null, ...(s.phase === 'practice' ? { practice: true } : {}) };
        soc.varLog = [...(soc.varLog ?? []), review];
        data = { reviewId: review.id, decision: null, decidedAt: null };
      }
      if (kind === 'leaderboard') {
        // Extra manual reveal: the show engine builds the real history (see show.ts). Plain snapshot fallback.
        const t = totals();
        const rows = s.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait, score: t[c.id] ?? 0 })).sort((a, b) => b.score - a.score);
        data = { rows: rows.map((r) => ({ ...r, rank: 1 + rows.filter((x) => x.score > r.score).length })), reveal: soc.leaderboardReveals + 1, frames: [], start: {} };
      }
      if (soc.overlays.some((o) => o.kind === kind && o.shownAt === null)) reject('Already waiting to go on screen');
      enqueue(soc, kind, data, now, null);
      return;
    }
    case 'varDecision': {
      // Purely theatrical: VAR never changes a score (real corrections use the game's own controls).
      const o = soc.overlays.find((x) => x.id === action.overlayId && x.kind === 'var');
      if (!o) reject('No VAR check running');
      if (o.data.decision) reject('Already decided');
      if (action.decision !== 'stands' && action.decision !== 'overturned' && action.decision !== 'cancel') reject('Unknown decision');
      const review = (soc.varLog ?? []).find((v) => v.id === o.data.reviewId);
      if (action.decision === 'cancel') {
        if (review) review.outcome = 'cancelled';
        soc.overlays = soc.overlays.filter((x) => x.id !== o.id);
        return;
      }
      if (review) review.outcome = action.decision;
      // The verdict holds on screen until the host resumes (Dismiss).
      o.data = { ...o.data, decision: action.decision, decidedAt: now };
      return;
    }
    case 'skipAnimation': {
      // Jump a long animation (e.g. the leaderboard race) to its final state. Visual only.
      const o = soc.overlays.find((x) => x.id === action.overlayId);
      if (!o) reject('Already gone');
      o.data = { ...o.data, skipped: now };
      return;
    }
    case 'dismissOverlay': {
      const o = soc.overlays.find((x) => x.id === action.overlayId);
      if (!o) reject('Already gone');
      if (o.kind === 'pause' || o.kind === 'intermission') reject('Use Resume');
      soc.overlays = soc.overlays.filter((x) => x.id !== o.id);
      return;
    }
    case 'pause': {
      // Only at a safe boundary: no live question, clock or music can be running underneath.
      if (soc.paused) reject('Already paused');
      if (!env.safe) reject('Something is live (question, clock or music) — pause once it finishes');
      const kind = action.intermission ? 'intermission' : 'pause';
      soc.paused = { at: now, kind };
      const reason = kind === 'intermission' && typeof action.reason === 'string' && action.reason.trim() ? cleanText(action.reason, cfg.limits.intermissionReason, 'reason') : null;
      enqueue(soc, kind, kind === 'intermission' ? { reason } : {}, now, null);
      advanceOverlaysToPause(soc, now);
      return;
    }
    case 'intermissionReason': {
      // Edit live: only the text changes (the music keeps playing).
      const o = soc.overlays.find((x) => x.kind === 'intermission');
      if (!o) reject('No intermission running');
      const raw = typeof action.reason === 'string' ? action.reason.trim() : '';
      o.data = { ...o.data, reason: raw ? cleanText(raw, cfg.limits.intermissionReason, 'reason') : null };
      return;
    }
    case 'resume': {
      if (!soc.paused) reject('Not paused');
      soc.paused = null;
      soc.overlays = soc.overlays.filter((o) => o.kind !== 'pause' && o.kind !== 'intermission');
      return;
    }
    case 'sfx': {
      const cue = String(action.cue ?? '');
      if (!/^[a-zA-Z]{2,24}$/.test(cue)) reject('Unknown sound');
      soc.sfx = { seq: (soc.sfx?.seq ?? 0) + 1, cue, at: now };
      return;
    }
    case 'audio': {
      const v = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : d);
      const a = { ...DEFAULT_MIX, ...soc.audio };
      soc.audio = { master: v(action.master, a.master), music: v(action.music, a.music), sfx: v(action.sfx, a.sfx), muted: typeof action.muted === 'boolean' ? action.muted : a.muted, stopSeq: a.stopSeq };
      return;
    }
    case 'stopAudio':
      soc.audio = { ...DEFAULT_MIX, ...soc.audio, stopSeq: (soc.audio.stopSeq ?? 0) + 1 };
      return;
  }
  reject(`Unknown action ${action.type}`);
}

/** A pause/intermission jumps the queue so it shows at once (it's only allowed when safe). */
function advanceOverlaysToPause(soc: SocialState, now: number) {
  const i = soc.overlays.findIndex((o) => o.kind === 'pause' || o.kind === 'intermission');
  if (i > 0) {
    const [p] = soc.overlays.splice(i, 1);
    const front = soc.overlays[0];
    if (front?.shownAt !== null && front) front.shownAt = null; // re-shown after the break
    soc.overlays.unshift(p);
  }
  soc.overlays[0].shownAt = now;
}

function forfeitTarget(soc: SocialState, kind: 'rule' | 'headmaster', id: string) {
  const f = kind === 'rule' ? soc.incidents.find((x) => x.id === id) : soc.headmaster.find((x) => x.id === id);
  if (!f || f.voided) reject(kind === 'rule' ? 'Unknown rule break' : 'Unknown detention');
  return f;
}

/**
 * Diplomatic Immunity (Phase 2 §4.4): waives ONE outstanding optional forfeit
 * (rule break or Headmaster). Consumes exactly one immunity; the offence stays
 * recorded and still counts. `by` = the contestant redeeming on their phone.
 */
function redeem(s: ShowState, kind: 'rule' | 'headmaster', id: string, by: string | null, env: SocialEnv) {
  const soc = ensureSocial(s);
  const f = forfeitTarget(soc, kind, id);
  const owner = 'offenderId' in f ? f.offenderId : f.loserId;
  if (owner === HOST_ID) reject('Only contestants hold Diplomatic Immunity');
  // Director's Cut: the Headmaster Rule is untouched by collectible powers — immunity can't waive a detention.
  if (kind === 'headmaster') reject('Diplomatic Immunity doesn’t work on Headmaster detentions');
  if (by && by !== owner) reject('That forfeit is not yours');
  if (f.waived || soc.redemptions.some((r) => r.incidentId === f.id)) reject('Immunity already used for this one');
  if (f.forfeit !== undefined && f.forfeit !== 'outstanding') reject('That forfeit is already resolved');
  const bal = immunityBalances(s, env.config, env.rehearsal)[owner]?.balance ?? 0;
  if (bal < 1) reject('No Diplomatic Immunity to use');
  f.waived = true;
  f.forfeit = 'waived';
  soc.redemptions.push({ id: newId(soc, 'x'), contestantId: owner, incidentId: f.id, kind, at: env.now });
  if (kind === 'rule') onIncidentWaived(soc, f.id);
  const who = personOf(s, owner, env.config);
  enqueue(soc, 'immunityWaived', { contestantId: owner, name: who.name, colour: who.colour, portrait: who.portrait, ruleTitle: 'ruleTitle' in f ? f.ruleTitle : 'The Headmaster', left: bal - 1 }, env.now);
}

/** Immunity on a shared/redirected forfeit you hold (Phase 3): consumes one shield, once. */
function redeemExtra(s: ShowState, id: string, by: string, env: SocialEnv) {
  const soc = ensureSocial(s);
  const x = ensureChaos(soc).extras.find((e) => e.id === id);
  if (!x || x.holderId !== by) reject('That forfeit is not yours');
  if (x.status !== 'outstanding') reject('That forfeit is already resolved');
  if (x.reason === 'exposure' || x.reason === 'card') reject('Diplomatic Immunity is for House Rule forfeits');
  const bal = immunityBalances(s, env.config, env.rehearsal)[by]?.balance ?? 0;
  if (bal < 1) reject('No Diplomatic Immunity to use');
  x.status = 'waived';
  soc.redemptions.push({ id: newId(soc, 'x'), contestantId: by, incidentId: x.id, kind: 'extra', at: env.now });
  const who = personOf(s, by, env.config);
  enqueue(soc, 'immunityWaived', { contestantId: by, name: who.name, colour: who.colour, portrait: who.portrait, ruleTitle: 'A shared forfeit', left: bal - 1 }, env.now);
}

/** Contestant actions on the social layer (House Rule proposals, redeeming immunity). */
export function socialPlayerAction(s: ShowState, cid: string, action: { type: string; [k: string]: unknown }, env: SocialEnv) {
  const soc = ensureSocial(s);
  if (action.type === 'redeemImmunity') {
    if (action.kind === 'extra') redeemExtra(s, String(action.id ?? ''), cid, env);
    else redeem(s, action.kind === 'headmaster' ? 'headmaster' : 'rule', String(action.id ?? ''), cid, env);
    return;
  }
  // ---- Phase 3: reports, bounty claims, powers, the wheel
  switch (action.type) {
    case 'accuse':
      accuse(s, soc, cid, action, 'accusation', env.config, env.now);
      return;
    case 'claimBounty':
      accuse(s, soc, cid, action, 'bounty', env.config, env.now);
      return;
    case 'buyFreedom':
      buyFreedom(s, soc, cid, action, env.config, env.now);
      return;
    case 'usePower':
      usePower(s, soc, cid, action, env.config, env.now);
      return;
    case 'react':
      react(s, soc, cid, action, env.config, env.now);
      return;
    case 'spin':
      spin(s, soc, cid, env.random, env.now);
      return;
    // ---- Phase 3.3
    case 'memoryAnswer':
      answerChallenge(s, soc, cid, action, env.now);
      return;
    case 'missionClaim':
      claimMission(s, soc, cid, action.missionId, env.now);
      return;
    case 'callMeeting':
      callMeeting(s, soc, cid, action.accusedId, env.now);
      return;
    case 'exposureConsequence':
      chooseConsequence(s, soc, action.eventId, action.choice, 'contestant', cid, env.now, env.config);
      return;
    case 'cardPenalty':
      chooseCardPenalty(s, soc, action, 'contestant', cid, env.now, env.config);
      return;
    case 'nickname':
      requestNickname(soc, cid, action.name, env.now);
      return;
  }
  const p = requirePrivilege(soc, action.privilegeId);
  if (p.holderKind !== 'contestant' || p.holderId !== cid) reject('This is not your House Rule to write');
  switch (action.type) {
    case 'submitRule':
      if (s.phase === 'game' && !soc.paused && !(p.bonus && env.ruleWindow)) reject('Rules are written between games');
      submit(s, p, action, env);
      return;
    case 'declineRule':
      if (p.status === 'approved' || p.status === 'rejected' || p.status === 'declined') reject('This privilege is closed');
      p.status = 'declined';
      p.resolvedAt = env.now;
      settleExecutive(soc, p.id, false, env.now);
      return;
  }
  reject('Unknown action');
}
