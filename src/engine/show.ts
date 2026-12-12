/**
 * Show-level engine: registration (preset roster + private profiles), show
 * phases (opening ceremony → acts → games → awards → finale → credits), the
 * points ledger, and routing of actions/ticks/views to the active game module.
 *
 * Every mutating function takes the current state and returns a NEW state
 * (structuredClone + mutate). If a reducer throws ActionError, the caller
 * keeps the old state, so a rejected action can never half-apply.
 */
import { SHOW_CONFIG, actOf } from '../config/show';
import { CONTESTANT_COLOURS, HOST_COLOUR } from '../shared/palette';
import type { ShowAction } from '../shared/protocol';
import type {
  AnyView,
  CeremonyPerson,
  PlayerCeremonyView,
  TvCeremonyView,
  Contestant,
  ContestantPublic,
  DeviceInfo,
  HostProfileView,
  LineupView,
  MediaStatusItem,
  PhoneMoment,
  ShowState,
} from '../shared/types';
import { reject } from './errors';
import type { GameContext, GameRegistry, Viewer } from './games/types';
import { HOST_ID, emptySocial, type Overlay, type SocialState, type WholeShowConfig } from '../shared/social';
import { CEREMONY_BLACKOUT_MS, CEREMONY_HOST_INDEX, emptyProduction, type PersonCard, type ShowMediaStatus } from '../shared/production';
import {
  advanceOverlays,
  announceFirstRule,
  announceImmunity,
  computeRound,
  enqueue,
  ensureSocial,
  grantPrivilege,
  immunityBalances,
  personOf,
  shownOverlay,
  PRIORITY_OVERLAYS,
  socialHostAction,
  socialPlayerAction,
  grantBonusPrivilege,
  type SocialEnv,
} from './social';
import {
  championshipTotals,
  computeAwards,
  computePodium,
  computeRetro,
  ensureProduction,
  hostPortraitOf,
  leaderboardHistory,
  leaderboardRows,
  splitTotals,
  tieSummary,
  track,
} from './production';
import { deskFor, type ProductionCopy } from './desk';
import { cardShown, cardsOpen, stepCards } from './cards';
import { CARD_OPTIONS } from '../shared/cards';
import { canReact, ceremonyHost, ceremonyPlayer, ceremonyTvCue, startIntro } from './ceremony';
import { reachedChallenges } from './challenges';
import { actGames, disabledGames, leaderboardGames, skipDisabled } from './lineup';
import { bountyMax, wheelDemo, bountyView, effectViews, ensureChaos, finishWheel, hasUnused, openSpins, playerChaos, startWheel, stepEffects } from './chaos';
import { seedSims, simSeats } from './sims';
import type { PodiumEntry, ProductionState } from '../shared/production';
import type { TvFinaleVoice } from '../shared/types';
import { FALLBACK_CUES, FINALE_LEAD_MS, NIN, narrationTarget, stepSeconds } from '../shared/finale';
import { allocateMissions, canPresent, defaultOnboarding, callMeeting, claimMission, closeMissions, declassified, ensureMissions, forceReady, missionStats, MISSIONS, onboardAction, pendingEvents, playerMissions, publicReadiness, readiness, secretTotals, settleSecret, stepMissions } from './missions';
import { armMemory, memoryEligibility, currentChallenge, ensureMemory, memoryHost, playerMemory, stepChallenge, stepMemory, stepScenes, type MemoryEnv } from './memory';

export interface EngineEnv {
  now: number;
  modules: GameRegistry;
  /** Random URL-safe token generator. */
  token(): string;
  /** Short human-friendly session code generator. */
  code(): string;
  /** True while the isolated rehearsal state is active. */
  rehearsal?: boolean;
  /** QB_TEST_TIMINGS: allows test shortcuts (jump to game) on the live state. */
  testMode?: boolean;
  /** Whole-show configuration (content/show/whole-show.json). */
  whole: WholeShowConfig;
  /** Host production copy (content/show/production.json). */
  copy?: ProductionCopy;
  /** Randomness for tied-round draws (server: crypto). Defaults to Math.random. */
  random?: () => number;
  /** Phase 3.3: memory challenges fire by themselves (default true; browser tests switch it off). */
  memoryAuto?: boolean;
  /** 12 Dec: which Grand Finale narration files are on the laptop (slot → present). Absent = none (native fallbacks). */
  finaleAudio?: Record<string, boolean>;
}

export interface ViewExtras {
  mode?: 'live' | 'rehearsal';
  media?: MediaStatusItem[];
  /** Owner media slots (trailers, announcer voices) and whether each file is on the laptop. */
  showMedia?: ShowMediaStatus[];
  privateGuestBank?: { loaded: boolean; count: number; importedAt: number | null };
  /** 12 Dec: room lighting status (host only). */
  lighting?: import('../shared/types').LightingStatusView | null;
  connected: Set<string>;
  devices: DeviceInfo[];
  lanAddresses: string[];
  /** Phase 3.1: HTTPS port (microphones on phones), or null when HTTPS is off. */
  httpsPort?: number | null;
  /** Live immunity designations that match no known question. */
  immunityWarnings?: string[];
}

export function createShowState(env: EngineEnv): ShowState {
  return {
    schema: 1,
    sessionId: env.code(),
    createdAt: env.now,
    phase: 'lobby',
    gameIndex: 0,
    contestants: [],
    ledger: [],
    game: null,
    rev: 0,
    social: withMissions(env),
    production: emptyProduction(env.now),
  };
}

/** Phase 3.3: every new show state (live or rehearsal) gets its own secret mission allocation, once. */
function withMissions(env: EngineEnv): SocialState {
  const soc = emptySocial();
  allocateMissions(soc, env.random ?? Math.random);
  return soc;
}

/** Host actions that move the running order on (refused while a secret moment waits for the Host's decision). */

/** 12 Dec: how long the host's next finale control holds (the narration, or its short native fallback, is playing). */
function finaleHoldUntil(f: { podium: PodiumEntry[] }, step: string, env: EngineEnv, now: number): number | null {
  const cfg = env.whole.media?.finaleNarration;
  const has = (slot: string) => !!env.finaleAudio?.[slot];
  if (step === 'intro') {
    const cue = cfg?.intro && has('finale-intro') ? cfg.cues.intro : FALLBACK_CUES.intro;
    return now + FINALE_LEAD_MS + stepSeconds(cue, 'intro') * 1000;
  }
  if (step === 'third' || step === 'champion') {
    const which = step === 'third' ? 'third' : 'winner';
    const id = narrationTarget(f.podium, which);
    const cue = id && cfg?.[which][id] && cfg.cues[which][id] && has(`finale-${which}-${id}`) ? cfg.cues[which][id] : FALLBACK_CUES[which];
    return now + FINALE_LEAD_MS + stepSeconds(cue, which) * 1000;
  }
  if (step === 'standings') return now + 6000;
  return null;
}

const PROGRESS_ACTIONS = new Set(['show.introduceGame', 'show.introStage', 'show.demoStep', 'show.startGame', 'show.wheel', 'show.wheelOpen', 'show.wheelFinish', 'show.endRound', 'show.revealRound', 'show.roundRule', 'show.startAwards', 'show.endPractice', 'show.practice']);

/**
 * Phase 4.2: ends Practice Mode — every practice report, claim, meeting, VAR review, takeover and the temporary
 * practice bounty is discarded, so nothing pending can ever execute a live consequence. Profiles, readiness, rules
 * and the genuine mission assignments are untouched.
 */
function endPractice(s: ShowState, now: number) {
  const soc = ensureSocial(s);
  if (soc.practice) soc.practice.endedAt = now;
  const c = soc.chaos;
  if (c) {
    c.cases = c.cases.filter((k) => !k.practice);
    if (c.bounty?.practice) c.bounty = null;
    c.bounties = c.bounties.filter((b) => !b.practice);
  }
  if (soc.missions) soc.missions.events = soc.missions.events.filter((e) => !e.practice);
  soc.varLog = (soc.varLog ?? []).filter((v) => !v.practice);
  soc.overlays = soc.overlays.filter((o) => !o.data.practice && !(o.kind === 'bounty' && c && !c.bounties.some((b) => b.id === o.data.bountyId)));
  soc.freeze = null;
}

/** Overlays that hold the game: nothing in the round may move while one is on the TV. */
const HOLDS_GAME = new Set(['memory', 'missionClaim', 'emergency']);
/**
 * Host experience amendment (10 Dec): major announcements hold on the TV until the Host clears them. While one is
 * up, the game underneath can't be moved on from the game controls (nothing may go live hidden under it).
 */
export const MAJOR_ANNOUNCEMENTS = new Set(['ruleBreak', 'headmaster', 'accusation', 'powerActivated', 'immunityWaived', 'pointsAdjust', 'bounty', 'freedom', 'card', 'ruleRepealed']);
const majorHeld = (soc: SocialState) => {
  const o = shownOverlay(soc);
  return !!o && MAJOR_ANNOUNCEMENTS.has(o.kind) && o.endsAt === null;
};
const gameHeld = (soc: SocialState) => {
  const o = shownOverlay(soc);
  return !!o && HOLDS_GAME.has(o.kind);
};

function memoryEnv(s: ShowState, env: EngineEnv): MemoryEnv {
  const mod = s.phase === 'game' ? activeModule(s, env) : undefined;
  return { now: env.now, random: env.random ?? Math.random, safe: isSafe(s, env), complete: !!mod && mod.isComplete(s.game), gameId: (i) => LINEUP[i]?.id ?? '', auto: env.memoryAuto !== false };
}

/** Phase 3.3 per-change / per-tick steps: scenes on screen, the round's memory challenge, mission events. */
function stepSecret(s: ShowState, env: EngineEnv): boolean {
  const soc = s.social;
  if (!soc) return false;
  let changed = false;
  if (!soc.missions || !Object.keys(soc.missions.assigned).length) changed = allocateMissions(soc, env.random ?? Math.random) || changed;
  if (stepScenes(s, env.now, (i) => LINEUP[i]?.id ?? '')) changed = true;
  if (stepChallenge(s, env.now)) changed = true;
  if (stepMemory(s, memoryEnv(s, env))) changed = true;
  if (stepMissions(s, soc, env.whole, env.now, isSafe(s, env))) changed = true;
  if (stepCards(s, soc, env.whole, env.now, isSafe(s, env))) changed = true;
  return changed;
}

const ROSTER = SHOW_CONFIG.roster;
const LINEUP = SHOW_CONFIG.lineup;
const capacity = () => ROSTER.length;
const rosterIndex = (id: string) => ROSTER.findIndex((r) => r.id === id);

function lineup(env: EngineEnv): LineupView[] {
  const off = disabledGames(env.whole);
  return LINEUP.map((g, index) => {
    const disabled = off.includes(g.id);
    return { index, id: g.id, title: g.title, code: g.code, implemented: !!env.modules[g.id] && !disabled, disabled };
  });
}

function gameContext(s: ShowState, env: EngineEnv): GameContext {
  const gameId = LINEUP[s.gameIndex]?.id ?? 'unknown';
  return {
    now: env.now,
    gameId,
    contestantIds: s.contestants.map((c) => c.id),
    nameOf: (id) => s.contestants.find((c) => c.id === id)?.name ?? 'Someone',
    contestants: s.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour })),
    rehearsal: !!env.rehearsal,
    award(key, contestantId, points, reason) {
      if (s.ledger.some((e) => e.key === key)) return false;
      s.ledger.push({ key, contestantId, points, gameId, reason, at: env.now });
      return true;
    },
    track(key, contestantId, kind) {
      return track(s, gameId, key, contestantId, kind, env.now);
    },
    adjust(key, contestantId, amount, reason) {
      const p = ensureProduction(s, env.now);
      const id = `${gameId}:${key}`;
      if (p.adjustments.some((a) => a.id === id)) return false;
      if (!s.contestants.some((c) => c.id === contestantId)) return false;
      p.adjustments.push({ id, contestantId, amount, reason, at: env.now });
      return true;
    },
    random: () => (env.random ?? Math.random)(),
    grantRule(key, contestantId, label) {
      return grantBonusPrivilege(s, { key, holderId: contestantId, gameIndex: s.gameIndex, gameTitle: `${LINEUP[s.gameIndex]?.title ?? ''} — ${label}` }, env.now);
    },
  };
}

function activeModule(s: ShowState, env: EngineEnv) {
  const id = LINEUP[s.gameIndex]?.id;
  return id ? env.modules[id] : undefined;
}

/** Safe to interrupt the TV / pause: nothing live (question, clock or music) in the running game. */
export function isSafe(s: ShowState, env: EngineEnv): boolean {
  if (s.social?.freeze) return false;
  if (s.phase !== 'game' || s.social?.paused) return true;
  const mod = activeModule(s, env);
  return !mod?.live?.(s.game, env.now);
}

function socialEnv(s: ShowState, env: EngineEnv): SocialEnv {
  return {
    now: env.now,
    config: env.whole,
    rehearsal: !!env.rehearsal,
    random: env.random ?? Math.random,
    safe: isSafe(s, env),
    gameTitle: (i) => LINEUP[i]?.title ?? '',
    ruleWindow: ruleWindowOpen(s, env),
  };
}

/** Perfect Timing: the running game is at its bonus House Rule moment (a bonus rule may be written mid-game). */
function ruleWindowOpen(s: ShowState, env: EngineEnv): boolean {
  if (s.phase !== 'game') return false;
  const mod = activeModule(s, env);
  return !!mod?.ruleWindow?.(s.game);
}

/** Phase change bookkeeping. */
function setPhase(s: ShowState, phase: ShowState['phase'], now: number) {
  // Production acceptance, 10 Dec: the cards explainer belongs to the House Rules segment. Moving on (the
  // Wheel of Chaos, or a skip) takes it off the TV, so the opening never steps back to the House Rules screen.
  if (s.phase === 'houseRulesIntro' && phase !== 'houseRulesIntro' && s.social) s.social.overlays = s.social.overlays.filter((o) => o.kind !== 'cardsIntro');
  s.phase = phase;
  ensureProduction(s, now).phaseAt = now;
}

/**
 * Phase 2 §4.8: once a game is complete its own recap stays on screen; the
 * host's primary button becomes ROUND COMPLETE, which opens the results hold
 * (nothing is revealed until they press Reveal Round Winner).
 */
function finishIfComplete(s: ShowState, env: EngineEnv): boolean {
  if (s.phase !== 'game' || s.social?.paused) return false;
  const mod = activeModule(s, env);
  if (!mod || !mod.isComplete(s.game)) return false;
  const soc = ensureSocial(s);
  const entry = LINEUP[s.gameIndex];
  const extras = (mod.roundExtras?.(s.game) ?? []).map((x) => ({ ...x, guest: true }));
  // The final competitive game (Blind Bet — whole-show.json → noHouseRuleAfter) earns no House Rule: the competition is over.
  const noRule = (env.whole.noHouseRuleAfter ?? []).includes(entry.id);
  const round = computeRound(s, { gameIndex: s.gameIndex, gameId: entry.id, title: entry.title, extras, noRule }, { now: env.now, random: env.random ?? Math.random });
  soc.rounds = [...soc.rounds.filter((r) => r.gameIndex !== s.gameIndex), round];
  setPhase(s, 'roundEnd', env.now);
  s.game = null;
  s.undo = null;
  return true;
}

/** After any committed change: celebrate new immunities once, and move the TV overlay queue on. */
function afterChange(s: ShowState, env: EngineEnv) {
  ensureSocial(s);
  const prod = ensureProduction(s, env.now);
  // Director's Cut: Night in Numbers counts each genuinely reached question/challenge once.
  if (s.phase === 'game' && s.game) {
    for (const id of reachedChallenges(LINEUP[s.gameIndex]?.id ?? '', s.game)) if (!(prod.challenges ??= []).includes(id)) prod.challenges.push(id);
  }
  announceImmunity(s, env.whole, !!env.rehearsal, env.now);
  stepSecret(s, env);
  stepOverlays(s, env);
  stepSecret(s, env);
  // Timed powers stop/start counting the moment a pause/intermission begins or ends.
  stepEffects(s.social!, env.now);
}

const currentRound = (s: ShowState) => (s.phase === 'roundEnd' ? (s.social?.rounds.find((r) => r.gameIndex === s.gameIndex) ?? null) : null);

/** Every committed change bumps rev and invalidates any pending undo (unless the change just created it). */
function commit(s: ShowState, keepUndo = false): ShowState {
  s.rev += 1;
  if (!keepUndo) s.undo = null;
  else if (s.undo) s.undo.rev = s.rev;
  return s;
}

/** Championship totals (game ledger + discretionary host adjustments). Host-only. */
export function totals(s: ShowState): Record<string, number> {
  return championshipTotals(s);
}

const isRevealed = (s: ShowState, c: Contestant) => !!s.production?.introsDone || !!s.production?.introduced.includes(c.id);

// ---------------- Registration (Phase 2 §1.1) ----------------

export function sanitiseName(raw: string, max: number = SHOW_CONFIG.maxNameLength): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Claims a preset roster identity. The profile (name, colour, photo, quote) follows on the phone. */
export function join(state: ShowState, input: { sessionId: string; rosterId: string }, env: EngineEnv): { state: ShowState; contestant: Contestant } {
  if (input.sessionId !== state.sessionId) reject('This join link is for an old session. Scan the QR code again.');
  if (state.phase !== 'lobby') reject('The show has already started');
  const r = ROSTER.find((x) => x.id === input.rosterId);
  if (!r) reject('Pick your name');
  const existing = state.contestants.find((c) => c.id === r.id);
  if (existing?.sim) reject(`${r.name}'s seat is simulated in this rehearsal — ask the host to make it a real seat`);
  if (existing) reject(existing.seatReleased ? 'Tap “It’s me” to reclaim your seat' : `${r.name} is already registered on another phone`);
  const s = structuredClone(state);
  const contestant: Contestant = {
    id: r.id,
    name: r.name,
    actualName: r.name,
    colour: '',
    quote: '',
    portrait: null,
    profileAt: null,
    token: env.token(),
    joinedAt: env.now,
    seatReleased: false,
  };
  s.contestants.push(contestant);
  s.contestants.sort((a, b) => rosterIndex(a.id) - rosterIndex(b.id));
  // Phase 3.3: a new claim of the seat starts its own tour + briefing (a simulated seat's "ready" never carries over).
  if (s.social) ensureMissions(s.social).onboarding[r.id] = defaultOnboarding();
  return { state: commit(s), contestant };
}

/** Lets a contestant whose seat the host released reconnect from a new device. */
export function claimSeat(state: ShowState, input: { sessionId: string; contestantId: string }, env: EngineEnv): { state: ShowState; contestant: Contestant } {
  if (input.sessionId !== state.sessionId) reject('This link is for an old session');
  const s = structuredClone(state);
  const c = s.contestants.find((x) => x.id === input.contestantId);
  if (!c || !c.seatReleased) reject('That seat is not available');
  c.seatReleased = false;
  c.token = env.token(); // invalidates the old device
  return { state: commit(s), contestant: c };
}

/** A portrait path the server stored for this contestant (validated server-side to exist). */
export const portraitPattern = (mode: string, cid: string) => new RegExp(`^/portraits/${mode}/${cid}-[a-z0-9]{6,32}\\.jpg$`);

function profileAction(s: ShowState, cid: string, action: { type: string; [k: string]: unknown }, env: EngineEnv) {
  const c = s.contestants.find((x) => x.id === cid);
  if (!c) reject('Unknown contestant');
  if (s.phase !== 'lobby') reject('Profiles are locked once the show starts');
  if (action.type === 'onboard') {
    // Phase 3.3: device orientation → confidential briefing → I'M READY (persisted; never repeated).
    onboardAction(s, ensureSocial(s), cid, action.step, env.now);
    return;
  }
  if (action.type === 'edit') {
    c.profileAt = null;
    return;
  }
  if (action.type !== 'submit') reject('Unknown action');
  // Technical limits only — no approval, no profanity filter (Phase 2 §1.1). Rendered as text everywhere.
  const name = sanitiseName(String(action.name ?? ''));
  if (!name) reject('Enter the name you want on the telly');
  if (s.contestants.some((x) => x.id !== cid && x.profileAt && x.name.toLowerCase() === name.toLowerCase())) reject('Someone else is already using that name');
  const colour = String(action.colour ?? '');
  if (colour === HOST_COLOUR.id) reject('That colour is reserved for the Host');
  if (!CONTESTANT_COLOURS.some((x) => x.id === colour)) reject('Pick a colour');
  if (s.contestants.some((x) => x.id !== cid && x.colour === colour)) reject('That colour has just been taken — pick another');
  const quote = sanitiseName(String(action.quote ?? ''), SHOW_CONFIG.maxQuoteLength);
  if (!quote) reject('Add an opening quote');
  const portrait = action.portrait === null || action.portrait === undefined || action.portrait === '' ? null : String(action.portrait);
  if (portrait && !portraitPattern(env.rehearsal ? 'rehearsal' : 'live', cid).test(portrait)) reject('That photo did not upload — try again');
  c.name = name;
  c.colour = colour;
  c.quote = quote;
  c.portrait = portrait;
  c.profileAt = env.now;
}

// ---------------- Host actions ----------------

export interface ActionOutcome {
  state: ShowState;
  silent: boolean;
  /** Broadcast only to the host and this contestant (private player actions). */
  privateTo?: string;
}

export function hostAction(state: ShowState, action: ShowAction, env: EngineEnv): ActionOutcome {
  // Apply due timers first so actions always see up-to-date state.
  const s = structuredClone(tickInPlace(structuredClone(state), env) ?? state);
  const out = hostActionInner(s, action, env);
  afterChange(out.state, env);
  return out;
}

/** The TV's narrow set of actions: owner videos finished (or failed) → move on with no host click. */
export function tvAction(state: ShowState, action: ShowAction, env: EngineEnv): ActionOutcome {
  if (action.type !== 'tv.mediaEnded' && action.type !== 'tv.introCue') reject('Not allowed');
  const s = structuredClone(state);
  const soc = ensureSocial(s);
  const p = ensureProduction(s, env.now);
  if (action.type === 'tv.introCue') {
    ceremonyTvCue(s, p, action, env.now);
    afterChange(s, env);
    return { state: commit(s), silent: false };
  }
  if (action.slot === 'openingTrailer') {
    // Phase 2.1: trailer ended → 2 s blackout → Alise's introduction (no host click).
    if (s.phase !== 'trailer' || !soc.trailerAt || action.startedAt !== soc.trailerAt) reject('Stale');
    setPhase(s, 'contestantIntros', env.now);
    startIntro(s, p, 0, env.now);
  } else if (action.slot === 'finaleTrailer') {
    if (s.phase !== 'finale' || !p.finale || p.finale.step !== 'retro' || action.startedAt !== p.finale.startedAt) reject('Stale');
    p.finale.trailerEndedAt = env.now;
    p.finale.step = 'podium';
    p.finale.at = env.now;
  } else reject('Unknown media');
  afterChange(s, env);
  return { state: commit(s), silent: false };
}

const nextImplemented = (env: EngineEnv, from: number) => lineup(env).slice(from).find((g) => g.implemented) ?? null;

/** Introduce the game at gameIndex: act title first if this game opens an act not yet shown. */
function introduce(s: ShowState, env: EngineEnv) {
  const p = ensureProduction(s, env.now);
  // Phase 4.2: competitive play (and genuine secret missions) starts with Act I / the first game.
  ensureSocial(s).competitiveAt ??= env.now;
  const entry = lineup(env)[s.gameIndex];
  if (!entry) reject('There are no more games');
  if (!entry.implemented) reject(`${entry.title} is parked — skip it`);
  const act = actOf(entry.id);
  if (act && s.phase !== 'actTitle' && !p.actsShown.includes(act.id)) {
    p.actsShown.push(act.id);
    p.actId = act.id;
    setPhase(s, 'actTitle', env.now);
    return;
  }
  setPhase(s, 'gameIntro', env.now);
  p.gameIntro = { stage: 'title', at: env.now, demoStep: 0, demoAt: env.now };
}

function leaderboardOverlay(s: ShowState, env: EngineEnv, scheduled: boolean) {
  const soc = ensureSocial(s);
  const p = ensureProduction(s, env.now);
  if (soc.overlays.some((o) => o.kind === 'leaderboard' && o.shownAt === null)) reject('Already waiting to go on screen');
  if (soc.overlays.some((o) => o.kind === 'leaderboard')) reject('The leaderboard is already on screen');
  const from = p.checkpoints.length ? p.checkpoints[p.checkpoints.length - 1].at : 0;
  const { start, frames } = leaderboardHistory(s, from, env.now);
  const t = championshipTotals(s);
  const rows = leaderboardRows(s, t);
  const starts = leaderboardRows(s, start);
  const people = Object.fromEntries(s.contestants.map((c) => [c.id, { name: c.name, colour: c.colour, portrait: c.portrait }]));
  p.checkpoints.push({ at: env.now, gameIndex: s.phase === 'transition' ? s.gameIndex - 1 : -1, scheduled });
  enqueue(soc, 'leaderboard', { rows, start, startRows: starts, frames, people, reveal: soc.leaderboardReveals + 1, first: p.checkpoints.length === 1 }, env.now, null);
}

function hostActionInner(s: ShowState, action: ShowAction, env: EngineEnv): ActionOutcome {
  const lineupNow = lineup(env);
  const soc = ensureSocial(s);
  const p = ensureProduction(s, env.now);
  const now = env.now;

  // Phase 4.2: a claim / meeting / memory question waiting for the Host's decision holds the running order too.
  const front = shownOverlay(soc);
  if (front && HOLDS_GAME.has(front.kind) && !front.data.verdict && !front.data.results && PROGRESS_ACTIONS.has(action.type)) reject('Finish the moment on the TV first');

  switch (action.type) {
    // ---- Phase 4.2 Practice Mode (immediately before Game 01; nothing counts)
    case 'show.practice': {
      const w = soc.chaos?.wheel;
      const fromWheel = s.phase === 'wheel' && w?.stage === 'done' && w.then === 'introduce' && !soc.competitiveAt;
      const fromRules = s.phase === 'houseRulesIntro' && !!soc.firstRuleAt;
      if (!fromWheel && !fromRules) reject('Practice Mode comes after the opening, just before Game 01');
      if (soc.competitiveAt) reject('The games have already begun');
      soc.practice = { startedAt: now, endedAt: null, used: {} };
      setPhase(s, 'practice', now);
      break;
    }
    case 'show.endPractice': {
      if (s.phase !== 'practice') reject('Practice Mode isn’t on');
      endPractice(s, now);
      introduce(s, env); // Act I → Game 01, the normal way (genuine missions count from here)
      break;
    }

    case 'show.startTrailer':
      if (s.phase !== 'lobby') reject('The trailer can only start from the lobby');
      if (s.contestants.length < capacity() || s.contestants.some((c) => !c.profileAt)) reject('Waiting for every contestant to register');
      // Phase 3.3: everyone has had the phone tour, read their confidential briefing and pressed I'M READY.
      if (Object.values(readiness(s)).some((x) => x !== 'ready')) reject('Waiting for everyone to read their briefing and press I’M READY');
      setPhase(s, 'trailer', now);
      p.showStartedAt ??= now;
      break;

    case 'show.playTrailer':
      if (s.phase !== 'trailer') reject('The trailer only plays in the trailer slot');
      soc.trailerAt = now;
      break;

    case 'show.skipTrailer':
      // Normally automatic when the trailer ends (TV report); this is the host's manual skip/recovery.
      if (s.phase !== 'trailer') reject('Not showing the trailer');
      setPhase(s, 'contestantIntros', now);
      startIntro(s, p, 0, now);
      break;

    // ---- Phase 2.1 contestant-led introductions: host start + recovery overrides
    case 'show.startHostIntro':
    case 'show.introEndApplause':
    case 'show.replayIntro':
    case 'show.nextIntro':
      ceremonyHost(s, p, action, now);
      break;

    case 'show.continueShow': {
      // After the host's own introduction: on to the live host welcome.
      const c = p.ceremony;
      if (s.phase !== 'contestantIntros' || !c || c.index !== CEREMONY_HOST_INDEX || c.step === 'hostReady') reject('Start your introduction first');
      if (c.step === 'playing' && !c.revealedAt) reject('Your introduction is still playing — use End applause to cut it short');
      p.introsDone = true;
      setPhase(s, 'hostEntrance', now);
      p.hostEntranceAt = now;
      break;
    }

    case 'show.headmaster':
      if (s.phase !== 'hostEntrance') reject('The Headmaster Rule follows the host welcome');
      p.introsDone = true;
      setPhase(s, 'headmaster', now);
      break;

    // ---- Acts and game introductions (Phase 2 §3)
    // ---- Phase 3: the Wheel of Chaos (before every playable round)
    case 'show.wheel': {
      const fromRules = s.phase === 'houseRulesIntro';
      if (fromRules && !soc.firstRuleAt) reject('Announce the first House Rule first');
      if (!fromRules && s.phase !== 'transition' && s.phase !== 'headmaster' && s.phase !== 'actTitle') reject('The wheel comes between rounds');
      const entry = lineupNow[s.gameIndex];
      if (!entry || !entry.implemented) reject('No playable round next');
      if (p.leaderboardDue) {
        p.leaderboardDone.push(p.leaderboardDue);
        p.leaderboardDue = null;
      }
      // Director's Cut: the first wheel closes the opening segment → then Act I → Game 1 title/demo.
      startWheel(s, soc, 'introduce', now);
      setPhase(s, 'wheel', now);
      break;
    }
    case 'test.givePower': {
      // Automated tests only (QB_TEST_TIMINGS): hand a contestant a specific power to exercise its UI.
      if (!env.testMode) reject('Not available');
      const c = ensureChaos(soc);
      if (!s.contestants.some((x) => x.id === action.contestantId)) reject('Unknown contestant');
      c.tokens.push({ id: `t${++soc.seq}`, ownerId: action.contestantId, kind: action.kind, gotAt: now, gameIndex: s.gameIndex, usedAt: null, targetId: null, privilegeId: null });
      break;
    }
    case 'show.wheelDemo':
      // The first wheel: the power demos (host-paced) before anyone spins.
      if (s.phase !== 'wheel') reject('The wheel isn’t on');
      wheelDemo(soc, action.step, now);
      break;
    case 'show.wheelOpen':
      if (s.phase !== 'wheel') reject('The wheel isn’t on');
      openSpins(soc, now);
      break;
    case 'show.wheelFinish':
      if (s.phase !== 'wheel') reject('The wheel isn’t on');
      finishWheel(s, soc, env.random ?? Math.random, now);
      break;

    case 'show.introduceGame':
      if (s.phase === 'wheel') {
        const w = soc.chaos?.wheel;
        if (!w || w.stage !== 'done') reject('Finish the wheel first');
        if (w.then === 'ready') {
          setPhase(s, 'gameIntro', now);
          p.gameIntro = { ...p.gameIntro, stage: 'ready', at: now };
        } else introduce(s, env);
        break;
      }
      if (!['headmaster', 'actTitle', 'transition', 'houseRulesIntro'].includes(s.phase)) reject('Not between games');
      // Introducing a game skips any scheduled leaderboard reveal still pending.
      if (p.leaderboardDue) {
        p.leaderboardDone.push(p.leaderboardDue);
        p.leaderboardDue = null;
      }
      introduce(s, env);
      break;

    case 'show.introStage': {
      if (s.phase === 'houseRulesIntro' && action.stage === 'ready') {
        if (!soc.firstRuleAt) reject('Announce the first House Rule first');
        setPhase(s, 'gameIntro', now);
        p.gameIntro = { ...p.gameIntro, stage: 'ready', at: now };
        break;
      }
      if (s.phase !== 'gameIntro') reject('No game is being introduced');
      if (!['title', 'demo', 'ready'].includes(action.stage)) reject('Unknown stage');
      p.gameIntro = { ...p.gameIntro, stage: action.stage, at: now, ...(action.stage === 'demo' ? { demoStep: 0, demoAt: now } : {}) };
      break;
    }

    case 'show.demoStep':
      if (s.phase !== 'gameIntro' || p.gameIntro.stage !== 'demo') reject('The demo is not showing');
      if (!Number.isInteger(action.step) || action.step < 0 || action.step > 12) reject('Unknown demo step');
      p.gameIntro = { ...p.gameIntro, demoStep: action.step, demoAt: now };
      break;

    case 'show.houseRules':
      // Director's Cut: House Rules follow the Headmaster Rule in the opening segment (before the first wheel).
      if (s.phase !== 'headmaster' || soc.firstRuleAt) reject('House Rules are explained after the Headmaster Rule');
      setPhase(s, 'houseRulesIntro', now);
      break;

    case 'show.announceFirstRule':
      if (s.phase !== 'houseRulesIntro') reject('Explain the House Rules first');
      announceFirstRule(s, socialEnv(s, env));
      break;

    case 'show.disciplinaryPowers':
      // Straight after the House Rules: the yellow / red card explainer (held until the Host continues). Cards
      // themselves can only be shown from Game 01 (cardsOpen); there is no practice exercise.
      if (s.phase !== 'houseRulesIntro' || !soc.firstRuleAt) reject('Explain the House Rules first');
      if (soc.overlays.some((o) => o.kind === 'cardsIntro')) reject('Already on the TV');
      soc.cardsIntroAt = now;
      enqueue(soc, 'cardsIntro', {}, now, null);
      break;

    case 'show.skipGame': {
      // Step past a parked (not implemented) game in the running order (Game 09 until its spec arrives).
      if (s.phase !== 'transition') reject('Only possible between games');
      const entry = lineupNow[s.gameIndex];
      if (!entry || entry.implemented) reject('This game is ready to play — introduce it instead');
      s.gameIndex += 1;
      break;
    }

    case 'show.startGame': {
      if (s.phase !== 'gameIntro' && s.phase !== 'houseRulesIntro') reject('Introduce the game first');
      const mod = activeModule(s, env);
      if (!mod) reject('Game not implemented');
      s.game = mod.create(gameContext(s, env));
      setPhase(s, 'game', now);
      p.roundStartedAt = now;
      // Phase 3.3: this round's surprise memory challenge, at a random moment.
      armMemory(soc, s.gameIndex, now, env.random ?? Math.random);
      ensureMemory(soc).lastGameActionAt = now;
      break;
    }

    case 'show.finishGame': {
      if (s.phase !== 'game') reject('No game is running');
      if (soc.paused) reject('Resume first');
      if (soc.overlays.some((o) => HOLDS_GAME.has(o.kind))) reject('Finish the moment on the TV first');
      if (!finishIfComplete(s, env)) reject('The game is not finished yet');
      break;
    }

    // ---- Round end (Phase 2 §4.8)
    case 'show.revealRound': {
      const r = currentRound(s);
      if (!r) reject('No round to reveal');
      if (r.stage !== 'holding') reject('Already revealed');
      r.stage = 'celebrate';
      r.revealAt = now;
      break;
    }

    case 'show.replayRound': {
      // Replays the visual only: no reward or privilege is granted again.
      const r = currentRound(s);
      if (!r || r.stage === 'holding') reject('Reveal the round first');
      p.roundReplayAt = now;
      if (r.stage === 'draw') r.stage = 'celebrate';
      break;
    }

    case 'show.roundDraw': {
      // Tied winners: the TV spins for the House Rule (the result was drawn and saved at round end).
      const r = currentRound(s);
      if (!r) reject('No round to celebrate');
      if (r.stage === 'holding') reject('Reveal the round first');
      if (r.winners.length < 2) reject('No tie to draw');
      if (!r.ruleMaker) reject('No House Rule to draw for this round');
      if (r.drawAt) reject('Already drawn');
      r.stage = 'draw';
      r.drawAt = now;
      break;
    }

    case 'show.roundRule': {
      const r = currentRound(s);
      if (!r) reject('No round to celebrate');
      if (r.stage === 'holding') reject('Reveal the round first');
      if (!r.ruleMaker) reject('Nobody earned a House Rule this round');
      if (r.winners.length > 1 && !r.drawAt) reject('Spin for the tie first');
      r.stage = 'rule';
      grantPrivilege(s, r, now);
      break;
    }

    case 'show.endRound': {
      if (s.phase !== 'roundEnd') reject('No round to finish');
      const r = currentRound(s);
      if (r?.stage === 'holding') reject('Reveal the round winner first');
      // Moving on with a privilege not yet opened simply defers it (the winner writes it at a later interlude).
      if (r && r.ruleMaker && (r.winners.length < 2 || r.drawAt)) grantPrivilege(s, r, now);
      const done = LINEUP[s.gameIndex]?.id;
      setPhase(s, 'transition', now);
      p.roundStartedAt = null;
      p.roundReplayAt = null;
      s.gameIndex = skipDisabled(env.whole, s.gameIndex + 1);
      if (done && leaderboardGames(env.whole).includes(done) && !p.leaderboardDone.includes(done)) p.leaderboardDue = done;
      break;
    }

    // ---- Leaderboards (Phase 2 §6)
    case 'show.leaderboard':
      if (!p.leaderboardDue) reject('No scheduled leaderboard is due — use the Chaos Panel for an extra reveal');
      leaderboardOverlay(s, env, true);
      p.leaderboardDone.push(p.leaderboardDue);
      p.leaderboardDue = null;
      break;

    case 'show.skipLeaderboard':
      if (!p.leaderboardDue) reject('No scheduled leaderboard is due');
      p.leaderboardDone.push(p.leaderboardDue);
      p.leaderboardDue = null;
      break;

    // ---- Awards (Phase 2 §7)
    case 'show.startAwards': {
      if (s.phase !== 'transition') reject('The awards come after the last game');
      if (s.gameIndex < lineupNow.length) reject(nextImplemented(env, s.gameIndex) ? 'There are still games to play' : 'Skip the parked game first');
      // Phase 3.3: mission activity ends before the awards (every claim / meeting resolved first).
      closeMissions(soc, now);
      const a = computeAwards(s, env.whole);
      p.awards = { ...a, index: 0, revealed: false, at: now, revealAt: null };
      setPhase(s, 'awards', now);
      break;
    }

    case 'show.revealAward': {
      const a = p.awards;
      if (s.phase !== 'awards' || !a) reject('No awards ceremony');
      if (!a.list[a.index]) reject('No award to reveal');
      if (a.revealed) reject('Already revealed');
      a.revealed = true;
      a.revealAt = now;
      break;
    }

    case 'show.nextAward': {
      const a = p.awards;
      if (s.phase !== 'awards' || !a) reject('No awards ceremony');
      if (!a.revealed) reject('Reveal this award first');
      if (a.index + 1 >= a.list.length) reject('That was the last award — start the Grand Finale');
      a.index += 1;
      a.revealed = false;
      a.at = now;
      a.revealAt = null;
      break;
    }

    // ---- Phase 3.3 DECLASSIFIED (after the awards, before Night in Numbers)
    case 'show.declassified': {
      if (s.phase !== 'awards') reject('DECLASSIFIED follows the awards');
      const a = p.awards;
      if (a && a.list.length && !(a.index === a.list.length - 1 && a.revealed)) reject('Finish the awards first');
      closeMissions(soc, now);
      // The secret points join the championship exactly once (rebuilt idempotently) — shown nowhere as a total.
      settleSecret(s, now);
      p.declassified = { step: 0, at: now, startedAt: now };
      setPhase(s, 'declassified', now);
      break;
    }
    case 'show.declassifiedStep': {
      const d = p.declassified;
      if (s.phase !== 'declassified' || !d) reject('DECLASSIFIED isn’t running');
      const last = s.contestants.length + 1;
      if (!Number.isInteger(action.step) || action.step < 0 || action.step > last) reject('Unknown step');
      d.step = action.step;
      d.at = now;
      break;
    }

    // ---- Grand finale (Phase 2 §8)
    case 'show.startFinale': {
      if (s.phase !== 'awards' && s.phase !== 'declassified') reject('The finale follows the awards');
      const a = p.awards;
      if (s.phase === 'awards' && a && a.list.length && !(a.index === a.list.length - 1 && a.revealed)) reject('Finish the awards first');
      if (p.finale) reject('The finale has already started');
      // Skipping DECLASSIFIED still settles the secret points (exactly once).
      if (s.phase === 'awards') {
        closeMissions(soc, now);
        settleSecret(s, now);
      }
      const tiebreak = null;
      const retro = computeRetro(s, now, env.whole);
      // 12 Dec: Night in Numbers runs by itself, then HOLDS for the host's "Begin the Grand Finale" (no trailer).
      p.finale = { step: 'retro', at: now, startedAt: now, retro, podium: computePodium(s, tiebreak), tiebreak, trailerEndedAt: null, holdUntil: now + NIN.total(retro.length) };
      setPhase(s, 'finale', now);
      break;
    }

    case 'show.finaleStep': {
      const f = p.finale;
      if (s.phase !== 'finale' || !f) reject('The finale is not running');
      // 12 Dec: retro → intro → third → champion → standings. 'podium' (older saves / old clients) = the intro's slot.
      const order = ['retro', 'intro', 'third', 'champion', 'standings'] as const;
      const step = action.step === 'podium' ? 'intro' : action.step;
      const cur = f.step === 'podium' ? 'intro' : f.step;
      if (order.indexOf(step) !== order.indexOf(cur) + 1) reject(order.indexOf(step) <= order.indexOf(cur) ? 'Already done' : 'Out of order');
      // A narration / reveal is still playing: the desk holds; "Skip ahead" (force) is the recovery path.
      if (!action.force && f.holdUntil && now < f.holdUntil) reject(`Still playing — ${Math.ceil((f.holdUntil - now) / 1000)} s to go (use Skip ahead if something is stuck)`);
      if (step === 'third') f.podium = computePodium(s, f.tiebreak); // final numbers, frozen from here
      f.step = step;
      f.at = now;
      f.holdUntil = finaleHoldUntil(f, step, env, now);
      if (step === 'intro') f.trailerEndedAt ??= now;
      break;
    }

    case 'show.rehearseFinale': {
      // Rehearsal only: give the seated contestants scores that produce exactly this final order, then go to
      // "all games done" (the awards are next). Real championship arithmetic does the ranking.
      if (!env.rehearsal && !env.testMode) reject('Finale scenarios are only available in rehearsal mode');
      const ids = s.contestants.map((c) => c.id);
      if (!Array.isArray(action.order) || action.order.length !== ids.length || !ids.every((id) => action.order.includes(id))) reject('Seat all three contestants first, then pick the order');
      setPhase(s, 'transition', now);
      s.gameIndex = lineupNow.length;
      s.game = null;
      clearSecretPresentations(soc);
      if (s.phase === 'practice' || soc.practice?.endedAt === null) endPractice(s, now);
      soc.competitiveAt ??= now;
      soc.freeze = null;
      soc.paused = null;
      p.declassified = null;
      if (soc.missions) soc.missions.closedAt = null;
      p.introsDone = true;
      p.leaderboardDue = null;
      p.awards = null;
      p.finale = null;
      s.ledger = [];
      p.events = [];
      p.adjustments = action.order.map((id, i) => ({ id: `rehearsal:finale:${id}`, contestantId: id, amount: 300 - i * 37, reason: 'Rehearsal finale scenario', at: now }));
      break;
    }

    case 'show.tiebreak': {
      // Host resolves an exact tie (e.g. after a verbal tie-break). Reorders tied scores only; never invents points.
      const f = p.finale;
      if (f && (f.step === 'third' || f.step === 'champion' || f.step === 'standings')) reject('The podium has already been revealed');
      if (action.order !== null) {
        const ids = s.contestants.map((c) => c.id);
        if (!Array.isArray(action.order) || action.order.length !== ids.length || !ids.every((id) => action.order!.includes(id))) reject('Give the full order');
        const t = championshipTotals(s);
        for (let i = 1; i < action.order.length; i++) if ((t[action.order[i]] ?? 0) > (t[action.order[i - 1]] ?? 0)) reject('A tie-break can only reorder people on exactly the same score');
      }
      if (f) {
        f.tiebreak = action.order;
        f.podium = computePodium(s, action.order);
      }
      break;
    }

    case 'show.credits':
      if (s.phase !== 'finale' || p.finale?.step !== 'standings') reject('Show the final standings first');
      setPhase(s, 'credits', now);
      p.creditsAt = now;
      break;

    case 'social': {
      const a = action.action;
      if (a.type === 'adjustPoints') {
        adjustPoints(s, a, env);
        break;
      }
      if (a.type === 'overlay' && a.kind === 'leaderboard') {
        leaderboardOverlay(s, env, false);
        break;
      }
      if (a.type === 'memoryLaunch' || a.type === 'memorySkip' || a.type === 'memoryVoid' || a.type === 'memoryExcuse') {
        memoryHost(s, soc, a, memoryEnv(s, env));
        break;
      }
      const wasPaused = soc.paused?.kind;
      socialHostAction(s, a, socialEnv(s, env), () => totals(s));
      // Intermission time is tracked privately (host timer + the finale's numbers).
      if (soc.paused?.kind === 'intermission' && wasPaused !== 'intermission') p.intermission.startedAt = now;
      if (wasPaused === 'intermission' && !soc.paused) {
        if (p.intermission.startedAt) p.intermission.totalMs += now - p.intermission.startedAt;
        p.intermission.startedAt = null;
      }
      break;
    }

    case 'show.undo': {
      const u = s.undo;
      if (!u) reject('Nothing to undo');
      if (u.rev !== s.rev || action.rev !== s.rev) reject('Too late to undo: the game has moved on');
      if (s.phase !== 'game' || s.gameIndex !== u.gameIndex) reject('Too late to undo: the game has moved on');
      s.game = u.game;
      s.ledger = s.ledger.slice(0, u.ledgerLength);
      if (u.eventsLength !== undefined) p.events = p.events.slice(0, u.eventsLength);
      if (u.adjustmentsLength !== undefined) p.adjustments = p.adjustments.slice(0, u.adjustmentsLength);
      break;
    }

    case 'show.jumpToGame': {
      if (!env.rehearsal && !env.testMode) reject('Jumping between games is only available in rehearsal mode');
      // Rehearsal control: go straight to any implemented game's intro (ready). Contestants are kept;
      // scores are kept unless resetScores is set. Any game in progress is abandoned.
      if (action.gameIndex === lineupNow.length) {
        // Rehearse the ending: straight to "all games done" (the awards are next). Scores are kept.
        setPhase(s, 'transition', now);
        s.gameIndex = lineupNow.length;
        s.game = null;
        clearSecretPresentations(soc);
      if (s.phase === 'practice' || soc.practice?.endedAt === null) endPractice(s, now);
      soc.competitiveAt ??= now;
        p.declassified = null;
        if (soc.missions) soc.missions.closedAt = null;
        p.introsDone = true;
        p.leaderboardDue = null;
        p.awards = null;
        p.finale = null;
        if (action.resetScores) {
          s.ledger = [];
          p.adjustments = [];
          p.events = [];
        }
        break;
      }
      const entry = lineupNow[action.gameIndex];
      if (!entry) reject('No such game');
      if (entry.disabled) reject(`${entry.title} is switched off for this show`);
      if (!entry.implemented) reject(`${entry.title} is not implemented yet`);
      setPhase(s, 'gameIntro', now);
      s.gameIndex = action.gameIndex;
      s.game = null;
      p.introsDone = true;
      p.gameIntro = { stage: 'ready', at: now, demoStep: 0, demoAt: now };
      const act = actOf(entry.id);
      if (act && !p.actsShown.includes(act.id)) p.actsShown.push(act.id);
      if (action.resetScores) {
        s.ledger = [];
        p.adjustments = [];
        p.events = [];
      }
      // Director's Cut: a jump (or Skip opening) clears anything that could leave rehearsal stuck…
      soc.freeze = null;
      soc.paused = null;
      soc.overlays = soc.overlays.filter((o) => o.kind === 'leaderboard' && o.shownAt === null ? false : !PRIORITY_OVERLAYS.has(o.kind) && o.kind !== 'pause' && o.kind !== 'intermission');
      clearSecretPresentations(soc);
      if (s.phase === 'practice' || soc.practice?.endedAt === null) endPractice(s, now);
      soc.competitiveAt ??= now;
      // …and, in rehearsal, still gives the round what the real show would: LEFT HAND ONLY in force and its
      // own Wheel of Chaos (straight to the spins — the power demos belong to the opening segment).
      if (env.rehearsal) {
        if (!soc.firstRuleAt) {
          announceFirstRule(s, socialEnv(s, env));
          soc.overlays = soc.overlays.filter((o) => o.kind !== 'ruleAnnounce');
        }
        const c = ensureChaos(soc);
        if (!c.wheelsDone.includes(s.gameIndex)) {
          if (!c.discovered.includes('wheel')) c.discovered.push('wheel');
          startWheel(s, soc, 'ready', now);
          setPhase(s, 'wheel', now);
        }
      }
      break;
    }

    // ---- Phase 2.2 quick rehearsal
    case 'show.simSeat': {
      if (!env.rehearsal) reject('Simulated contestants only exist in rehearsal mode');
      if (s.phase !== 'lobby') reject('Choose real and simulated seats in the rehearsal lobby');
      const id = String(action.contestantId);
      if (!ROSTER.some((r) => r.id === id)) reject('Unknown seat');
      const seats = new Set(s.sim?.seats ?? ROSTER.map((r) => r.id));
      const c = s.contestants.find((x) => x.id === id);
      if (action.sim) {
        if (c && !c.sim) reject(`${c.actualName} has joined from a real phone — free the seat first`);
        seats.add(id);
      } else {
        seats.delete(id);
        if (c?.sim) s.contestants = s.contestants.filter((x) => x.id !== id);
      }
      s.sim = { seats: ROSTER.map((r) => r.id).filter((x) => seats.has(x)) };
      seedSims(s, env);
      break;
    }

    case 'show.rehearsalReset': {
      if (!env.rehearsal) reject('Only available in rehearsal mode');
      const fresh = createShowState(env);
      fresh.sessionId = s.sessionId;
      fresh.contestants = s.contestants.map((c) => ({ ...c }));
      fresh.sim = s.sim;
      fresh.hostPortrait = s.hostPortrait ?? null; // the Host's photo survives a rehearsal reset
      // Phase 3.3: seats keep their dossiers and onboarding (no re-briefing); every mission goes back to active.
      const old = soc.missions;
      if (old && Object.keys(old.assigned).length) {
        const fm = ensureMissions(fresh.social!);
        fm.assigned = structuredClone(old.assigned);
        fm.onboarding = structuredClone(old.onboarding);
        fm.records = Object.fromEntries(Object.entries(old.records).map(([id, r]) => [id, { ...r, status: 'active' as const, resolvedAt: null, exposedBy: null }]));
      }
      fresh.rev = s.rev;
      return { state: commit(fresh), silent: false };
    }

    // ---- Phase 3.3 recovery / rehearsal
    case 'show.forceReady':
      // Host override for a genuine technical problem (the contestant's dossier stays on the host desk).
      forceReady(s, soc, String(action.contestantId), now);
      break;

    case 'show.simMission': {
      // Rehearsal only: a simulated seat makes a completion claim or calls an emergency meeting through
      // the same validation as a phone.
      if (!env.rehearsal) reject('Only available in rehearsal mode');
      const sims = s.contestants.filter((c) => c.sim);
      if (!sims.length) reject('No simulated seats');
      const m = ensureMissions(soc);
      const rnd = env.random ?? Math.random;
      if (s.phase === 'practice') reject('Practice Mode has no secret-mission exercises — missions become active when Game 01 starts');
      if (action.kind === 'claim') {
        const opts = sims.flatMap((c) => (m.assigned[c.id] ?? []).filter((id) => m.records[id]?.status === 'active').map((id) => ({ c, id })));
        if (!opts.length) reject('The simulated seats have no active missions left');
        const pick = opts[Math.floor(rnd() * opts.length)];
        claimMission(s, soc, pick.c.id, pick.id, now);
      } else {
        const by = sims[Math.floor(rnd() * sims.length)];
        const targets = s.contestants.filter((c) => c.id !== by.id);
        callMeeting(s, soc, by.id, targets[Math.floor(rnd() * targets.length)].id, now);
      }
      break;
    }

    case 'show.newSession': {
      const fresh = createShowState(env);
      fresh.rev = s.rev;
      return { state: commit(fresh), silent: false };
    }

    case 'show.removeContestant':
      if (s.phase !== 'lobby') reject('Contestants can only be removed in the lobby');
      s.contestants = s.contestants.filter((c) => c.id !== action.contestantId);
      break;

    // Final amendment §1: the Host's photo — his only profile input. Allowed at any time; persists in the state.
    case 'show.hostPhoto': {
      const portrait = action.portrait === null || action.portrait === '' ? null : String(action.portrait ?? '');
      if (portrait && !portraitPattern(env.rehearsal ? 'rehearsal' : 'live', HOST_ID).test(portrait)) reject('That photo did not upload — try again');
      s.hostPortrait = portrait;
      break;
    }

    case 'show.resetProfile': {
      // Recovery: lets a contestant redo their profile (lobby only).
      if (s.phase !== 'lobby') reject('Profiles are locked once the show starts');
      const c = s.contestants.find((x) => x.id === action.contestantId);
      if (!c) reject('Unknown contestant');
      c.profileAt = null;
      break;
    }

    case 'show.releaseSeat': {
      const c = s.contestants.find((x) => x.id === action.contestantId);
      if (!c) reject('Unknown contestant');
      c.seatReleased = true;
      break;
    }

    case 'game': {
      if (s.phase !== 'game') reject('No game is running');
      if (soc.paused) reject('The game is paused — resume first');
      if (soc.freeze) reject('One moment — the TV is calling out a rule break');
      if (gameHeld(soc)) reject('Finish the moment on the TV first');
      const mod = activeModule(s, env);
      if (!mod) reject('Game not implemented');
      if (!mod.isPlayAction?.(action.action) && majorHeld(soc)) reject('Wait for the TV to clear first (📺 Clear TV)');
      // Perfect Timing: a reveal / test / announcement must never start underneath a takeover on the TV.
      if (mod.needsClearTv?.(action.action) && shownOverlay(soc)) reject('Wait for the TV to clear first');
      ensureMemory(soc).lastGameActionAt = now;
      const before = structuredClone(s.game);
      const ledgerLength = s.ledger.length;
      const eventsLength = p.events.length;
      const adjustmentsLength = p.adjustments.length;
      const result = mod.host(s.game, action.action, gameContext(s, env));
      if (result?.undoLabel) {
        s.undo = { label: result.undoLabel, gameIndex: s.gameIndex, game: before, ledgerLength, eventsLength, adjustmentsLength, rev: 0 };
        return { state: commit(s, true), silent: false };
      }
      break;
    }

    default:
      reject('Unknown action');
  }
  return { state: commit(s), silent: false };
}

/**
 * Discretionary points (Phase 2 §9.1): championship ONLY. Never touches the
 * game ledger, so round scores, round winners, House Rule privileges,
 * immunity and game-performance awards are unaffected. Reverse by applying
 * the opposite amount.
 */
function adjustPoints(s: ShowState, a: { type: string; [k: string]: unknown }, env: EngineEnv) {
  const soc = ensureSocial(s);
  const p = ensureProduction(s, env.now);
  if (typeof a.requestId === 'string') {
    if (soc.requestIds.includes(a.requestId)) reject('Already applied');
    soc.requestIds = [...soc.requestIds.slice(-49), a.requestId];
  }
  const c = s.contestants.find((x) => x.id === a.contestantId);
  if (!c) reject('Pick a contestant');
  const amount = Number(a.amount);
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 1000) reject('Enter a whole number of points (not zero)');
  const raw = typeof a.reason === 'string' ? a.reason.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '';
  if (raw.length > env.whole.limits.adjustReason) reject(`The reason is too long (max ${env.whole.limits.adjustReason})`);
  const reason = raw || 'Because the host said so';
  const id = `adj${++p.seq}`;
  p.adjustments.push({ id, contestantId: c.id, amount, reason, at: env.now });
  enqueue(soc, 'pointsAdjust', { adjustmentId: id, contestantId: c.id, name: c.name, colour: c.colour, portrait: c.portrait, amount, reason }, env.now);
}

export function playerAction(
  state: ShowState,
  contestantId: string,
  action: { type: string; [k: string]: unknown },
  env: EngineEnv,
  channel: 'game' | 'social' | 'profile' | 'ceremony' = 'game',
): ActionOutcome {
  const s = structuredClone(tickInPlace(structuredClone(state), env) ?? state);
  if (!s.contestants.some((c) => c.id === contestantId)) reject('Unknown contestant');
  if (channel === 'profile') {
    profileAction(s, contestantId, action, env);
    return { state: commit(s), silent: false };
  }
  if (channel === 'ceremony') {
    ceremonyPlayer(s, ensureProduction(s, env.now), contestantId, action, env.now);
    afterChange(s, env);
    return { state: commit(s), silent: false };
  }
  if (channel === 'social') {
    socialPlayerAction(s, contestantId, action, socialEnv(s, env));
    afterChange(s, env);
    return { state: commit(s), silent: false };
  }
  if (s.phase !== 'game') reject('Nothing to answer right now');
  if (s.social?.paused) reject('The game is paused');
  if (s.social?.freeze) reject('Hold on — rule break on the telly!');
  if (s.social && gameHeld(s.social)) reject('Eyes on the telly!');
  const mod = activeModule(s, env);
  if (!mod) reject('Game not implemented');
  const result = mod.player(s.game, contestantId, action, gameContext(s, env));
  if (s.social && !result?.silent) ensureMemory(s.social).lastGameActionAt = env.now;
  afterChange(s, env);
  return { state: commit(s), silent: !!result?.silent, privateTo: result?.privateToActor ? contestantId : undefined };
}

/**
 * Phase 2.2: a rule break or Headmaster call-out may interrupt a running game
 * (not the music games, whose clips are playing on the TV). While it plays,
 * the game is frozen (no ticks, no game actions); afterwards every absolute
 * timestamp in the game state moves forward by the frozen time, so timers,
 * reveals and freezes carry on exactly where they stopped.
 */
// Perfect Timing: nothing may interrupt a reaction test or a stopwatch attempt (they wait for the game's next non-live moment).
const NO_INTERRUPT_GAMES = new Set(['name-that-tune', 'finish-that-lyric', 'perfect-timing', 'outlasted']);
const canInterrupt = (s: ShowState) => s.phase === 'game' && !s.social?.paused && !NO_INTERRUPT_GAMES.has(LINEUP[s.gameIndex]?.id ?? '');

function shiftTimes(x: unknown, from: number, delta: number): unknown {
  if (typeof x === 'number') return x > 1e12 && x >= from - 12 * 3600_000 && x <= from + 12 * 3600_000 ? x + delta : x;
  if (Array.isArray(x)) return x.map((v) => shiftTimes(v, from, delta));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shiftTimes(v, from, delta)]));
  return x;
}

function stepOverlays(s: ShowState, env: EngineEnv): boolean {
  const soc = s.social;
  if (!soc) return false;
  let changed = soc.overlays.length ? advanceOverlays(soc, env.now, isSafe(s, env), canInterrupt(s)) : false;
  const shown = shownOverlay(soc);
  const live = s.phase === 'game' && !!activeModule(s, env)?.live?.(s.game, env.now);
  if (soc.freeze && s.phase !== 'game') {
    // The frozen game was abandoned (rehearsal jump/reset, finished): nothing left to hold.
    soc.freeze = null;
    changed = true;
  }
  if (!soc.freeze && shown && PRIORITY_OVERLAYS.has(shown.kind) && live && canInterrupt(s)) {
    soc.freeze = { at: env.now };
    // Director's Cut: a power that interrupts a live game holds until the host taps Resume.
    if (shown.kind === 'powerActivated') {
      shown.autoMs = null;
      shown.endsAt = null;
    }
    changed = true;
  } else if (soc.freeze && !(shown && PRIORITY_OVERLAYS.has(shown.kind) && canInterrupt(s))) {
    const delta = env.now - soc.freeze.at;
    s.game = shiftTimes(s.game, soc.freeze.at, delta);
    if (s.undo) s.undo.game = shiftTimes(s.undo.game, soc.freeze.at, delta);
    soc.freeze = null;
    changed = true;
    // Anything else waiting can now follow at the next safe moment.
    if (soc.overlays.length) advanceOverlays(soc, env.now, isSafe(s, env), canInterrupt(s));
  }
  return changed;
}

/**
 * Rehearsal jumps: take any memory challenge / mission presentation off the TV so nothing is left blocking.
 * An unscored challenge is voided; a mission event goes back to the queue (its priority is unchanged).
 */
function clearSecretPresentations(soc: SocialState) {
  const kill = new Set<string>();
  for (const c of soc.memory?.challenges ?? []) if (!c.scored && !c.voided && c.overlayId) {
    c.voided = true;
    kill.add(c.overlayId);
  }
  for (const o of soc.overlays) if (o.kind === 'memory') kill.add(o.id);
  for (const e of soc.missions?.events ?? []) if (e.overlayId && ['presenting', 'var', 'selecting'].includes(e.status)) {
    kill.add(e.overlayId);
    e.status = 'queued';
    e.overlayId = null;
  }
  for (const o of soc.overlays) if ((o.kind === 'missionClaim' || o.kind === 'emergency') && o.data.verdict) kill.add(o.id);
  soc.overlays = soc.overlays.filter((o) => !kill.has(o.id));
}

/** Mutates `s` in place for due timers; returns s if anything changed, else null. */
function tickInPlace(s: ShowState, env: EngineEnv): ShowState | null {
  let changed = false;
  if (s.phase === 'game' && !s.social?.paused && !s.social?.freeze) {
    const mod = activeModule(s, env);
    if (mod && mod.tick(s.game, gameContext(s, env))) changed = true;
  }
  // Overlays: expire finished ones; show queued ones once the TV is safe (or a call-out may interrupt).
  if (stepOverlays(s, env)) changed = true;
  // Phase 3.3: scenes seen, the memory challenge clock, mission events reaching the TV.
  if (stepSecret(s, env)) {
    changed = true;
    stepOverlays(s, env);
  }
  // Phase 3 timed powers count down during active play only.
  if (s.social && stepEffects(s.social, env.now)) changed = true;
  return changed ? s : null;
}

export function tick(state: ShowState, env: EngineEnv): ShowState | null {
  const s = tickInPlace(structuredClone(state), env);
  return s ? commit(s) : null;
}

// ---------------- Views ----------------

function publicContestant(s: ShowState, c: Contestant, extras: ViewExtras, self = false): ContestantPublic {
  // Profiles stay secret (from everyone, the host included) until that contestant's intro.
  const shown = self || isRevealed(s, c);
  return {
    id: c.id,
    name: shown ? c.name : c.actualName,
    colour: shown ? c.colour : '',
    portrait: shown ? c.portrait : null,
    connected: extras.connected.has(c.id),
    seatReleased: c.seatReleased,
    registered: !!c.profileAt,
  };
}

const MOMENT_KINDS = new Set(['ruleBreak', 'headmaster', 'immunityUnlocked', 'immunityWaived', 'pointsAdjust', 'accusation']);

/** Director's Cut: private phone-only notices (question-based immunity) — shown for ~5 s, never on the TV. */
function privateMoment(soc: SocialState, me: string, now: number): PhoneMoment | null {
  const m = [...(soc.privateMoments ?? [])].reverse().find((x) => x.contestantId === me && now - x.at < 5000);
  return m ? { id: m.id, kind: m.kind, at: m.at, targetId: me, name: '', colour: '', portrait: null, title: '', text: '', amount: null } : null;
}

/** The TV's current moment mirrored on a phone (Phase 2 §4.1/4.2/4.4/9.1). Points notices reach only their target. */
function phoneMoment(o: Overlay | null, me: string): PhoneMoment | null {
  if (!o || !o.shownAt || !MOMENT_KINDS.has(o.kind)) return null;
  const d = o.data as Record<string, unknown>;
  if (o.kind === 'accusation') {
    // Phase 3: a report on screen — everyone sees who reported whom; the verdict once given.
    const acc = d.accused as { id: string; name: string; colour: string; portrait: string | null };
    const rep = d.reporter as { name: string };
    return { id: o.id, kind: o.kind, at: o.shownAt, targetId: acc.id, name: acc.name, colour: acc.colour, portrait: acc.portrait, title: String(d.ruleTitle ?? ''), text: `${rep.name} reported ${acc.name}${d.kind === 'bounty' ? ' (bounty claim)' : ''}`, amount: typeof d.amount === 'number' ? d.amount : null, verdict: (d.verdict as string | null) ?? null, reporterId: (d.reporter as { id: string }).id };
  }
  const target = (d.offenderId ?? d.loserId ?? d.contestantId ?? null) as string | null;
  if ((o.kind === 'pointsAdjust' || o.kind === 'immunityUnlocked') && target !== me) return null;
  return {
    id: o.id,
    kind: o.kind,
    at: o.shownAt,
    targetId: target,
    name: String(d.name ?? ''),
    colour: String(d.colour ?? ''),
    portrait: (d.portrait as string | null) ?? null,
    title: String(d.ruleTitle ?? ''),
    text: String(d.ruleText ?? d.reason ?? ''),
    amount: typeof d.amount === 'number' ? d.amount : null,
  };
}

/** Phase 3.3: the claim / emergency meeting on the TV, mirrored on phones (public names; objective only once revealed). */
function missionMoment(o: Overlay | null, me: string) {
  if (!o || !o.shownAt || (o.kind !== 'missionClaim' && o.kind !== 'emergency')) return null;
  const d = o.data as Record<string, unknown>;
  const by = (d.claimant ?? d.accuser) as { id: string; name: string };
  const acc = d.accused as { id: string; name: string } | undefined;
  return { kind: o.kind, stage: String(d.stage ?? ''), verdict: (d.verdict as string | null) ?? null, title: (d.title as string | undefined) ?? null, objective: (d.objective as string | undefined) ?? null, byName: by.name, accusedName: acc?.name ?? null, mine: by.id === me, againstMe: acc?.id === me };
}


/**
 * 12 Dec: the Grand Finale narrations the TV may play now. The intro is public; a personalised recording (and
 * its cue sheet, whose timings differ per person) is sent ONLY from the step that reveals that person, and only
 * when the place is unambiguous. `preload` lists every configured file (all three of each, so it hints at nobody).
 */
function finaleVoiceView(f: NonNullable<ProductionState['finale']>, env: EngineEnv, extras: ViewExtras): TvFinaleVoice {
  const cfg = env.whole.media?.finaleNarration;
  const ref = (slot: string) => mediaRef(extras, slot);
  const step = f.step === 'podium' ? 'intro' : f.step;
  const pick = (which: 'third' | 'winner', from: string[]) => {
    if (!from.includes(step)) return null;
    const id = narrationTarget(f.podium, which);
    if (!id || !cfg?.[which][id]) return null;
    return { id, ...ref(`finale-${which}-${id}`), cue: cfg.cues[which][id] ?? null };
  };
  const all = cfg ? [cfg.intro ? 'finale-intro' : null, ...Object.keys(cfg.third).map((id) => `finale-third-${id}`), ...Object.keys(cfg.winner).map((id) => `finale-winner-${id}`)].filter((x): x is string => !!x) : [];
  return {
    leadMs: FINALE_LEAD_MS,
    intro: cfg?.intro ? { ...ref('finale-intro'), cue: cfg.cues.intro } : null,
    third: pick('third', ['third', 'champion', 'standings']),
    winner: pick('winner', ['champion', 'standings']),
    preload: all.map(ref).filter((r) => r.exists && r.src).map((r) => r.src!),
  };
}

/** 12 Dec: the nominees shown before an award is opened — everyone eligible (the Host only for Most Wanted). */
function awardNominees(s: ShowState, whole: WholeShowConfig, awardId: string) {
  const list = s.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait }));
  if (awardId === 'most-wanted') list.push({ id: HOST_ID, name: whole.hostName, colour: HOST_COLOUR.id, portrait: hostPortraitOf(s, whole) });
  return list;
}

const mediaRef = (extras: ViewExtras, slot: string) => {
  const m = extras.showMedia?.find((x) => x.slot === slot);
  return { src: m?.src ?? null, exists: !!m?.exists };
};

const personCard = (whole: WholeShowConfig, id: string): PersonCard | null => {
  const c = whole.profiles?.[id];
  return c && typeof c === 'object' ? { representing: c.representing ?? '', theme: c.theme ?? '', icks: Array.isArray(c.icks) ? c.icks : [] } : null;
};

/** The Host's monogram from his ACTUAL name (Arron Gill → AG) — the display name "The Host" would give "TH". */
export const hostInitialsOf = (whole: WholeShowConfig) =>
  (whole.hostFullName ?? whole.hostName).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** Final amendment §1: the Host's automatic profile — config supplies everything except the photo. */
function hostProfileOf(state: ShowState, whole: WholeShowConfig): HostProfileView {
  const card = personCard(whole, 'host');
  return { actualName: whole.hostFullName ?? whole.hostName, displayName: whole.hostName, theme: card?.theme ?? '', representing: card?.representing ?? '', colour: HOST_COLOUR.id, portrait: hostPortraitOf(state, whole) };
}

/** TV: the active person's card from the start of their introduction (shown only at the reveal cue). */
function tvCeremony(state: ShowState, env: EngineEnv, extras: ViewExtras): TvCeremonyView | null {
  const c = state.phase === 'contestantIntros' ? state.production?.ceremony : null;
  if (!c) return null;
  const isHost = c.index >= CEREMONY_HOST_INDEX;
  const who = isHost ? null : state.contestants[c.index];
  const key = isHost ? 'host' : (who?.id ?? '');
  const card = personCard(env.whole, key) ?? { representing: '', theme: '', icks: [] };
  const person: CeremonyPerson | null =
    c.step === 'hostReady'
      ? null
      : isHost
        ? { id: HOST_ID, name: env.whole.hostFullName ?? env.whole.hostName, colour: 'ink', portrait: hostPortraitOf(state, env.whole), quote: '', isHost: true, ...card }
        : who
          ? { id: who.id, name: who.name, actualName: who.actualName, colour: who.colour, portrait: who.portrait, quote: who.quote, isHost: false, ...card }
          : null;
  return {
    instance: c.instance,
    index: c.index,
    number: isHost ? null : c.index + 1,
    step: c.step,
    at: c.at,
    revealedAt: c.revealedAt,
    liveAt: c.liveAt,
    blackoutMs: CEREMONY_BLACKOUT_MS,
    person,
    cues: env.whole.media?.introCues?.[key] ?? null,
    voice: c.step === 'hostReady' ? { src: null, exists: false } : mediaRef(extras, isHost ? 'hostEntrance' : `introduce-${key}`),
    reactions: c.reactions ?? [],
  };
}

/** Phone: ceremony status. The active person's display name only once the TV has revealed it. */
function playerCeremony(state: ShowState, me: string): PlayerCeremonyView | null {
  const c = state.phase === 'contestantIntros' ? state.production?.ceremony : null;
  if (!c) return null;
  const isHost = c.index >= CEREMONY_HOST_INDEX;
  const who = isHost ? null : state.contestants[c.index];
  const revealed = c.step !== 'hostReady' && (!!c.revealedAt || c.step === 'live' || c.step === 'hold');
  return {
    instance: c.instance,
    index: c.index,
    step: c.step,
    number: isHost ? null : c.index + 1,
    myNumber: state.contestants.findIndex((x) => x.id === me) + 1,
    mine: !!who && who.id === me,
    done: c.done.includes(me),
    revealed,
    activeName: revealed ? (who?.name ?? null) : null,
    at: c.at,
    liveAt: c.liveAt,
    canReact: canReact(state, c, me),
  };
}

export function buildView(state: ShowState, viewer: Viewer | { role: 'guest' }, env: EngineEnv, extras: ViewExtras): AnyView {
  const prod = state.production ?? emptyProduction(state.createdAt);
  const base = {
    mode: extras.mode ?? ('live' as const),
    sessionId: state.sessionId,
    phase: state.phase,
    gameIndex: state.gameIndex,
    lineup: lineup(env),
    contestants: state.contestants.map((c) => publicContestant(state, c, extras, viewer.role === 'player' && viewer.contestantId === c.id)),
    // Only the host needs the revision (undo). Hiding it elsewhere stops TV/phones
    // inferring private, host-only changes (e.g. a rival's bid lock) from rev gaps.
    rev: viewer.role === 'host' ? state.rev : 0,
    serverNow: env.now,
  };
  const mod = state.phase === 'game' ? activeModule(state, env) : undefined;
  const gameView = (v: Viewer) => (mod ? mod.view(state.game, v, gameContext(state, env)) : null);
  const soc = state.social ?? emptySocial();
  const round = currentRound(state);
  const rosterStatus = ROSTER.map((r) => {
    const c = state.contestants.find((x) => x.id === r.id);
    return { id: r.id, actualName: r.name, registered: !!c?.profileAt, connected: extras.connected.has(r.id), claimed: !!c };
  });
  const shown = shownOverlay(soc);

  switch (viewer.role) {
    case 'host': {
      // Standings use display names, so they only exist once every profile has been revealed.
      const podium = prod.finale?.podium ?? (prod.introsDone ? computePodium(state, null) : []);
      return {
        ...base,
        role: 'host',
        sim: env.rehearsal ? { seats: simSeats(state), seated: state.contestants.filter((c) => c.sim).map((c) => c.id) } : null,
        totals: totals(state),
        ledger: state.ledger,
        devices: extras.devices,
        lanAddresses: extras.lanAddresses,
        httpsPort: extras.httpsPort ?? null,
        contestantCount: capacity(),
        privateGuestBank: extras.privateGuestBank ?? { loaded: false, count: 0, importedAt: null },
        lighting: extras.lighting ?? null,
        undo: state.undo && state.undo.rev === state.rev ? { label: state.undo.label, rev: state.undo.rev } : null,
        media: extras.media ?? [],
        social: {
          ...soc,
          hostName: env.whole.hostName,
          hostInitials: hostInitialsOf(env.whole),
          hostProfile: hostProfileOf(state, env.whole),
          maxRules: env.whole.maxRules,
          bountyMax: bountyMax(env.whole),
          immunity: immunityBalances(state, env.whole, !!env.rehearsal),
          designations: env.rehearsal ? env.whole.immunity.rehearsal : env.whole.immunity.live,
          safe: isSafe(state, env),
          round,
          cardsOpen: cardsOpen(state),
        },
        production: {
          state: prod,
          ...deskFor(state, env, lineup(env), isSafe(state, env), state.phase === 'game' && !!activeModule(state, env)?.isComplete(state.game)),
          roster: rosterStatus,
          showMedia: extras.showMedia ?? [],
          standings: podium,
          ties: tieSummary(podium),
          split: splitTotals(state),
          awards: prod.awards ? { list: prod.awards.list, skipped: prod.awards.skipped } : null,
          immunityWarnings: extras.immunityWarnings ?? [],
        },
        secret: {
          defs: MISSIONS,
          readiness: readiness(state),
          secretTotals: secretTotals(state),
          stats: missionStats(state),
          memoryPlan: state.phase === 'game' && soc.memory?.plan[state.gameIndex] ? { status: soc.memory.plan[state.gameIndex].status, note: soc.memory.plan[state.gameIndex].note, queued: !!soc.memory.plan[state.gameIndex].requestedAt, ...memoryEligibility(state, (i) => LINEUP[i]?.id ?? '') } : null,
          presentable: canPresent(state, isSafe(state, env), env.now),
        },
        game: gameView(viewer),
      };
    }
    case 'tv': {
      const act = state.phase === 'actTitle' && prod.actId ? SHOW_CONFIG.acts.find((a) => a.id === prod.actId) ?? null : null;
      const aw = state.phase === 'awards' && prod.awards ? prod.awards : null;
      const award = aw?.list[aw.index] ?? null;
      const f = state.phase === 'finale' ? prod.finale : null;
      // The podium stays hidden until each reveal: third first, then champion + runner-up together.
      const podium = f
        ? f.podium.map((e, i) => (f.step === 'standings' || f.step === 'champion' || (f.step === 'third' && i === f.podium.length - 1) ? e : null))
        : [];
      const credits = state.phase === 'credits' && prod.creditsAt ? { at: prod.creditsAt, contestants: state.contestants.map((c) => ({ name: c.name, colour: c.colour })) } : null;
      const intermission = soc.overlays.find((o) => o.kind === 'intermission' && o.shownAt);
      return {
        ...base,
        role: 'tv',
        lanAddresses: extras.lanAddresses,
        httpsPort: extras.httpsPort ?? null,
        // Preload the current game's music during its intro and while it runs.
        media: state.phase === 'gameIntro' || state.phase === 'game' ? (activeModule(state, env)?.media?.().map((m) => m.src) ?? []) : [],
        totals: null,
        // Only what is on screen now: queued overlays (and any leaderboard data) stay on the server.
        social: {
          rules: soc.rules,
          maxRules: env.whole.maxRules,
          overlay: shown,
          paused: soc.paused,
          round: round && round.stage === 'holding' ? { ...round, scores: [], winners: [], ruleMaker: null, allZero: false } : round,
          sfx: soc.sfx,
          audio: soc.audio,
          hostName: env.whole.hostName,
          hostInitials: hostInitialsOf(env.whole),
          trailerAt: soc.trailerAt,
          chaos: {
            bounty: bountyView(state, soc, env.whole),
            effects: effectViews(state, soc, env.whole, env.now),
            wheel: state.phase === 'wheel' && soc.chaos?.wheel ? { gameIndex: soc.chaos.wheel.gameIndex, stage: soc.chaos.wheel.stage, at: soc.chaos.wheel.at, first: soc.chaos.wheel.first, spun: Object.keys(soc.chaos.wheel.spins), demo: soc.chaos.wheel.demo ?? null, spunAt: Object.fromEntries(Object.entries(soc.chaos.wheel.spins).map(([id, x]) => [id, x.at])) } : null,
          },
          toasts: (soc.toasts ?? []).filter((t) => env.now - t.at < 4000),
        },
        production: {
          phaseAt: prod.phaseAt,
          showStartedAt: prod.showStartedAt,
          roster: rosterStatus,
          allRegistered: rosterStatus.every((r) => r.registered),
          media: {
            openingTrailer: mediaRef(extras, 'openingTrailer'),
            hostEntrance: mediaRef(extras, 'hostEntrance'),
            finaleTrailer: mediaRef(extras, 'finaleTrailer'),
            hostEntranceInTrailer: !!env.whole.media?.hostEntranceInTrailer,
            hostPortrait: hostPortraitOf(state, env.whole),
          },
          hostName: env.whole.hostName,
          hostFullName: env.whole.hostFullName ?? env.whole.hostName,
          hostEntranceAt: prod.hostEntranceAt,
          ceremony: tvCeremony(state, env, extras),
          logo: env.whole.media?.logo ? `/media/${env.whole.media.logo}` : null,
          act: act ? { id: act.id, numeral: act.numeral, title: act.title, subtitle: act.subtitle, at: prod.phaseAt, games: actGames(env.whole, act.games).map((g) => LINEUP.find((x) => x.id === g)!).map((g) => ({ code: g.code, title: g.title })) } : null,
          gameIntro: state.phase === 'gameIntro' ? prod.gameIntro : null,
          roundReplayAt: prod.roundReplayAt,
          intermissionReason: intermission ? ((intermission.data.reason as string | null) ?? null) : null,
          awards: aw && award
            ? { index: aw.index, total: aw.list.length, at: aw.at, revealed: aw.revealed, revealAt: aw.revealAt, id: award.id, title: award.title, citation: award.citation, trophy: award.trophy, winners: aw.revealed ? award.winners : null, stat: aw.revealed ? award.stat : null, nominees: awardNominees(state, env.whole, award.id) }
            : null,
          finale: f ? { step: f.step, at: f.at, startedAt: f.startedAt, retro: f.retro, podium, trailerEndedAt: f.trailerEndedAt, holdUntil: f.holdUntil ?? null, voice: finaleVoiceView(f, env, extras) } : null,
          credits,
          readiness: Object.fromEntries(Object.entries(readiness(state)).map(([id, st]) => [id, publicReadiness(st)])),
          declassified: state.phase === 'declassified' && prod.declassified
            ? (() => {
                const all = declassified(state, env.whole);
                // Only what has been revealed so far: dossier n appears at step n.
                return { step: prod.declassified.step, at: prod.declassified.at, total: all.length, dossiers: all.slice(0, Math.min(all.length, prod.declassified.step)) };
              })()
            : null,
        },
        game: gameView(viewer),
      };
    }
    case 'player': {
      const me = state.contestants.find((c) => c.id === viewer.contestantId);
      if (!me) return buildView(state, { role: 'guest' }, env, extras);
      // Own House Rule privilege only (the oldest still to write, else the latest), own immunity count only, no totals.
      // (Perfect Timing: a deferred Fastest Finger rule and the round winner's rule can both be open.)
      const own = soc.privileges.filter((p) => p.holderKind === 'contestant' && p.holderId === me.id);
      const mine = own.find((p) => p.status === 'open' || p.status === 'submitted' || p.status === 'revise') ?? own[own.length - 1] ?? null;
      const holding = round?.stage === 'holding';
      const myScore = holding ? null : (round?.scores.find((x) => x.id === me.id)?.score ?? null);
      const intermission = soc.overlays.find((o) => o.kind === 'intermission' && o.shownAt);
      const snitch = hasUnused(soc, me.id, 'snitches');
      const framed = hasUnused(soc, me.id, 'framed');
      const s0 = (id: string | null | undefined) => (id ? (state.contestants.find((c) => c.id === id)?.name ?? null) : null);
      const forfeits = [
        ...soc.incidents
          .filter((i) => !i.voided && i.offenderId === me.id && (i.forfeit ?? (i.waived ? 'waived' : 'outstanding')) === 'outstanding')
          .map((i) => ({ id: i.id, kind: 'rule' as const, title: i.ruleTitle, at: i.at, units: i.units ?? 1, reason: null, canSnitch: snitch && i.source !== 'host' && !!i.reporterId, snitchTarget: i.source !== 'host' ? s0(i.reporterId) : null, canFrame: framed, canBuy: true })),
        ...soc.headmaster.filter((h) => !h.voided && h.loserId === me.id && (h.forfeit ?? 'outstanding') === 'outstanding').map((h) => ({ id: h.id, kind: 'headmaster' as const, title: 'Headmaster detention', at: h.at, units: 1, reason: null, canSnitch: false, snitchTarget: null, canFrame: false, canBuy: false })),
        ...(soc.chaos?.extras ?? [])
          .filter((x) => x.holderId === me.id && x.status === 'outstanding')
          .map((x) => ({ id: x.id, kind: 'extra' as const, title: x.reason === 'exposure' ? 'Failed emergency meeting' : x.reason === 'card' ? `${(soc.cards ?? []).find((k) => k.id === x.incidentId)?.colour === 'red' ? 'Red' : 'Yellow'} card` : (soc.incidents.find((i) => i.id === x.incidentId)?.ruleTitle ?? 'A forfeit'), at: x.at, units: x.units, reason: x.reason, canSnitch: false, snitchTarget: null, canFrame: false, canBuy: x.reason !== 'exposure' && x.reason !== 'card', incidentId: x.incidentId })),
      ]
        // Only once the TV has called it out (a queued alarm must not tip anyone off early).
        .filter((f) => !soc.overlays.some((o) => o.shownAt === null && (o.data.incidentId === f.id || o.data.lossId === f.id || ('incidentId' in f && o.data.incidentId === f.incidentId))));
      return {
        ...base,
        role: 'player',
        httpsPort: extras.httpsPort ?? null,
        me: publicContestant(state, me, extras, true),
        profile: { actualName: me.actualName, name: me.name, colour: me.colour, quote: me.quote, portrait: me.portrait, submitted: !!me.profileAt, card: null }, // introductions stay a surprise (producer, 8 Dec)
        ceremony: playerCeremony(state, me.id),
        takenColours: state.contestants.filter((c) => c.id !== me.id && c.colour).map((c) => c.colour),
        social: {
          rules: soc.rules,
          maxRules: env.whole.maxRules,
          hostName: env.whole.hostName,
          hostInitials: hostInitialsOf(env.whole),
          hostPortrait: hostPortraitOf(state, env.whole),
          immunity: immunityBalances(state, env.whole, !!env.rehearsal)[me.id]?.balance ?? 0,
          // A privilege only appears once the host has moved the round on to it (never before the reveal/spin).
          privilege: mine,
          ruleWindow: ruleWindowOpen(state, env),
          paused: !!soc.paused,
          intermission: intermission ? { reason: (intermission.data.reason as string | null) ?? null } : null,
          round: round
            ? {
                title: round.title,
                holding,
                winners: holding ? [] : round.winners.map((id) => round.scores.find((x) => x.id === id)!).map((x) => ({ id: x.id, name: x.name, colour: x.colour, score: x.score })),
                ruleMaker: holding || (round.winners.length > 1 && !round.drawAt) ? null : round.ruleMaker,
                allZero: holding ? false : round.allZero,
                myScore,
              }
            : null,
          limits: { ruleTitle: env.whole.limits.ruleTitle, ruleText: env.whole.limits.ruleText },
          forfeits,
          moment: phoneMoment(shown, me.id) ?? privateMoment(soc, me.id, env.now),
          chaos: playerChaos(state, soc, me.id, env.whole, env.now),
          missions: playerMissions(state, soc, me.id),
          memory: playerMemory(soc, me.id),
          missionMoment: missionMoment(shown, me.id),
          // Disciplinary card: only the offender, only once it has been on the TV, until they choose.
          card: (() => {
            const k = (soc.cards ?? []).find((x) => x.contestantId === me.id && !x.voided && cardShown(soc, x) && !x.choice);
            return k ? { id: k.id, colour: k.colour, reason: k.reason, options: CARD_OPTIONS[k.colour] } : null;
          })(),
          // …and the last penalty they chose (the phone confirms it for a few seconds).
          cardChosen: (() => {
            const k = [...(soc.cards ?? [])].reverse().find((x) => x.contestantId === me.id && !x.voided && x.choice);
            const o = k ? CARD_OPTIONS[k.colour].find((x) => x.id === k.choice) : null;
            return k && o ? { id: k.id, colour: k.colour, label: o.label, at: k.choiceAt ?? 0 } : null;
          })(),
        },
        game: gameView(viewer),
      };
    }
    default:
      return {
        ...base,
        role: 'guest',
        joinOpen: state.phase === 'lobby' && state.contestants.length < capacity(),
        roster: ROSTER.map((r) => {
          const c = state.contestants.find((x) => x.id === r.id);
          return { id: r.id, actualName: r.name, claimed: !!c, seatReleased: !!c?.seatReleased };
        }),
        contestantCount: capacity(),
      };
  }
}

export { HOST_ID, personOf };
