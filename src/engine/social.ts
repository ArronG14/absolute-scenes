/**
 * Whole-show social layer (docs/10-whole-show.md). Pure functions over
 * ShowState.social; called by the show engine. Nothing here touches the
 * points ledger or any game state: House Rules, rule breaks, the Headmaster
 * and Diplomatic Immunity never change scores, timers or eligibility.
 */
import type { ShowState } from '../shared/types';
import {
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

export interface SocialEnv {
  now: number;
  config: WholeShowConfig;
  rehearsal: boolean;
  /** Random number in [0, 1) — used once per tied round, then persisted. */
  random: () => number;
  /** Is the TV safe to interrupt (no live question, clock or music)? */
  safe: boolean;
  gameTitle: (index: number) => string;
}

export function ensureSocial(s: ShowState): SocialState {
  if (!s.social) s.social = emptySocial();
  return s.social;
}

const newId = (soc: SocialState, prefix: string) => `${prefix}${++soc.seq}`;

export function personOf(s: ShowState, id: string, cfg: WholeShowConfig): { name: string; colour: string } {
  if (id === HOST_ID) return { name: cfg.hostName, colour: 'ink' };
  const c = s.contestants.find((x) => x.id === id);
  return { name: c?.name ?? 'Someone', colour: c?.colour ?? 'ink' };
}

// ---------------------------------------------------------------- overlays

/** Durations (ms) for auto-dismissing overlays once they're on screen. */
export const OVERLAY_MS: Partial<Record<OverlayKind, number>> = {
  ruleBreak: 3600,
  headmaster: 3600,
  ruleAnnounce: 7000,
  ruleRepealed: 3500,
  immunityUnlocked: 4000,
  immunityWaived: 4000,
  shotTime: 5000,
};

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
export function advanceOverlays(soc: SocialState, now: number, safe: boolean): boolean {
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
    if (!safe && front.kind !== 'pause' && front.kind !== 'intermission') break;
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
      const earned = grants.filter((g) => g.contestantId === c.id).length;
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
    soc.immunityAnnounced.push(g.key);
    const p = personOf(s, g.contestantId, cfg);
    enqueue(soc, 'immunityUnlocked', { contestantId: g.contestantId, name: p.name, colour: p.colour }, now);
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
  input: { gameIndex: number; gameId: string; title: string; extras: RoundScore[] },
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
  const ruleMaker = winners.length ? winners[Math.min(winners.length - 1, Math.floor(env.random() * winners.length))] : null;
  return { gameIndex: input.gameIndex, gameId: input.gameId, title: input.title, scores, winners, allZero, ruleMaker, stage: 'celebrate', drawAt: null, at: env.now, privilegeId: null };
}

export function grantPrivilege(s: ShowState, round: RoundResult, now: number) {
  const soc = ensureSocial(s);
  if (!round.ruleMaker) return;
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
    case 'ruleBreak': {
      // Three taps: RULE BREAK → offender → rule. This is the third tap: record now, alarm when safe.
      const offenderId = String(action.offenderId ?? '');
      if (offenderId !== HOST_ID && !s.contestants.some((c) => c.id === offenderId)) reject('Unknown offender');
      const rule = soc.rules.find((r) => r.id === action.ruleId);
      if (!rule) reject('That rule is no longer active');
      const recent = soc.incidents.find((i) => !i.voided && i.offenderId === offenderId && i.ruleId === rule.id && now - i.at < 2500);
      if (recent) reject('Already recorded');
      const who = personOf(s, offenderId, cfg);
      const id = newId(soc, 'i');
      soc.incidents.push({ id, offenderId, offenderName: who.name, ruleId: rule.id, ruleTitle: rule.title, ruleText: rule.text, at: now, gameIndex: s.gameIndex, phase: s.phase, voided: false, waived: false });
      enqueue(soc, 'ruleBreak', { incidentId: id, offenderId, name: who.name, colour: who.colour, ruleTitle: rule.title, ruleText: rule.text }, now);
      return;
    }
    case 'voidIncident': {
      // Fast undo of an accidental rule break (not the same as immunity).
      const i = soc.incidents.find((x) => x.id === action.incidentId);
      if (!i || i.voided) reject('Nothing to undo');
      if (i.waived) reject('Immunity was used on this one — it stays on the record');
      i.voided = true;
      soc.overlays = soc.overlays.filter((o) => !(o.kind === 'ruleBreak' && o.data.incidentId === i.id));
      return;
    }
    case 'headmaster': {
      const loserId = String(action.loserId ?? '');
      if (!s.contestants.some((c) => c.id === loserId)) reject('Pick the contestant who was last');
      const recent = soc.headmaster.find((h) => !h.voided && h.loserId === loserId && now - h.at < 2500);
      if (recent) reject('Already recorded');
      const who = personOf(s, loserId, cfg);
      const id = newId(soc, 'h');
      soc.headmaster.push({ id, loserId, loserName: who.name, at: now, gameIndex: s.gameIndex, voided: false });
      enqueue(soc, 'headmaster', { lossId: id, name: who.name, colour: who.colour, count: soc.headmaster.filter((h) => !h.voided && h.loserId === loserId).length }, now);
      return;
    }
    case 'voidHeadmaster': {
      const h = soc.headmaster.find((x) => x.id === action.lossId);
      if (!h || h.voided) reject('Nothing to undo');
      h.voided = true;
      soc.overlays = soc.overlays.filter((o) => !(o.kind === 'headmaster' && o.data.lossId === h.id));
      return;
    }
    case 'redeemImmunity': {
      // Waives the optional real-world forfeit. The offence stays recorded and still counts.
      const i = soc.incidents.find((x) => x.id === action.incidentId);
      if (!i || i.voided) reject('Unknown rule break');
      if (i.offenderId === HOST_ID) reject('Only contestants hold Diplomatic Immunity');
      if (i.waived || soc.redemptions.some((r) => r.incidentId === i.id)) reject('Immunity already used for this rule break');
      const bal = immunityBalances(s, cfg, env.rehearsal)[i.offenderId]?.balance ?? 0;
      if (bal < 1) reject(`${i.offenderName} has no Diplomatic Immunity`);
      i.waived = true;
      soc.redemptions.push({ id: newId(soc, 'x'), contestantId: i.offenderId, incidentId: i.id, at: now });
      const who = personOf(s, i.offenderId, cfg);
      enqueue(soc, 'immunityWaived', { name: who.name, colour: who.colour, ruleTitle: i.ruleTitle, left: bal - 1 }, now);
      return;
    }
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
      return;
    }
    case 'declineRule': {
      const p = requirePrivilege(soc, action.privilegeId);
      if (p.status === 'approved' || p.status === 'rejected' || p.status === 'declined') reject('This privilege is closed');
      p.status = 'declined';
      p.resolvedAt = now;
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
      let data: Record<string, unknown> = {};
      if (kind === 'breakingNews' || kind === 'tvMessage') data = { text: cleanText(action.text, cfg.limits.message, 'message') };
      if (kind === 'var') data = { decision: null, decidedAt: null };
      if (kind === 'leaderboard') {
        // Snapshot at the moment of the reveal (main contestants only; the guest never counts).
        const t = totals();
        const rows = s.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour, score: t[c.id] ?? 0 })).sort((a, b) => b.score - a.score);
        data = { rows: rows.map((r) => ({ ...r, rank: 1 + rows.filter((x) => x.score > r.score).length })), reveal: soc.leaderboardReveals + 1 };
      }
      if (soc.overlays.some((o) => o.kind === kind && o.shownAt === null)) reject('Already waiting to go on screen');
      enqueue(soc, kind, data, now, kind === 'shotTime' ? OVERLAY_MS.shotTime! : null);
      return;
    }
    case 'varDecision': {
      const o = soc.overlays.find((x) => x.id === action.overlayId && x.kind === 'var');
      if (!o) reject('No VAR check running');
      if (o.data.decision) reject('Already decided');
      if (action.decision !== 'stands' && action.decision !== 'overturned') reject('Unknown decision');
      o.data = { decision: action.decision, decidedAt: now };
      if (o.shownAt !== null) o.endsAt = now + 4500;
      else o.autoMs = 4500;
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
      enqueue(soc, kind, {}, now, null);
      advanceOverlaysToPause(soc, now);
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
      soc.audio = { music: v(action.music, soc.audio.music), sfx: v(action.sfx, soc.audio.sfx) };
      return;
    }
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

/** Contestant actions on the social layer (House Rule proposals). */
export function socialPlayerAction(s: ShowState, cid: string, action: { type: string; [k: string]: unknown }, env: SocialEnv) {
  const soc = ensureSocial(s);
  const p = requirePrivilege(soc, action.privilegeId);
  if (p.holderKind !== 'contestant' || p.holderId !== cid) reject('This is not your House Rule to write');
  switch (action.type) {
    case 'submitRule':
      if (s.phase === 'game' && !soc.paused) reject('Rules are written between games');
      submit(s, p, action, env);
      return;
    case 'declineRule':
      if (p.status === 'approved' || p.status === 'rejected' || p.status === 'declined') reject('This privilege is closed');
      p.status = 'declined';
      p.resolvedAt = env.now;
      return;
  }
  reject('Unknown action');
}
