/**
 * Phase 3.3 — SHHHHH… Secret Missions, Emergency Meetings, contestant onboarding and
 * "Were You Paying Attention?" (docs/17-phase-3-3.md). State lives in ShowState.social.missions
 * and ShowState.social.memory. Live assignments only ever exist in the saved show state (data/,
 * git-ignored) — never in a committed file.
 */

export type MissionTier = 'easy' | 'medium' | 'hard' | 'extreme';
export const MISSION_TIERS: MissionTier[] = ['easy', 'medium', 'hard', 'extreme'];
export const TIER_POINTS: Record<MissionTier, number> = { easy: 10, medium: 20, hard: 30, extreme: 40 };
export const TIER_LABEL: Record<MissionTier, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', extreme: 'Extreme' };

/** One of the twelve production missions (content/show/missions.json). */
export interface MissionDef {
  id: string;
  tier: MissionTier;
  points: number;
  title: string;
  objective: string;
  /** Identity Crisis: the host privately approves the nickname. */
  nickname?: boolean;
  /** A clarification shown under the objective (e.g. Supreme Authority vs the Headmaster gesture). */
  note?: string;
}

export type MissionStatus = 'active' | 'claimed' | 'completed' | 'exposed';

export interface MissionRecord {
  id: string;
  ownerId: string;
  status: MissionStatus;
  /** When it became completed / exposed. */
  resolvedAt: number | null;
  /** Exposed: who exposed it (the successful accuser). */
  exposedBy: string | null;
}

/**
 * A claim or an emergency meeting, in server-accepted order (`seq`). Events are presented and
 * adjudicated strictly in that order; holding one back holds the ones behind it too, so deferring
 * a presentation never changes who has priority.
 */
export interface MissionEvent {
  id: string;
  seq: number;
  kind: 'claim' | 'exposure';
  /** Claimant (claim) or accuser (exposure). */
  by: string;
  /** Claim: the mission claimed. Exposure: the mission the host selected after Confirm. */
  missionId: string | null;
  /** Exposure: who is accused. */
  accusedId: string | null;
  at: number;
  /**
   * queued → presenting (on the TV) → [exposure: var → selecting] → approved | denied | confirmed | void.
   */
  status: 'queued' | 'presenting' | 'var' | 'selecting' | 'approved' | 'denied' | 'confirmed' | 'void';
  /** The host held it back (it, and everything behind it, waits). */
  held: boolean;
  verdictAt: number | null;
  overlayId: string | null;
  /** Failed exposure: the accuser's consequence. */
  consequence: null | { choice: 'points' | 'forfeit' | null; at: number | null; by: 'contestant' | 'host' | null; forfeitId: string | null };
  /** Why it was voided (technical, stale, mission no longer eligible…). */
  note: string | null;
  /** Phase 4.2 Practice Mode: never touches a real mission, secret points or forfeits; discarded when practice ends. */
  practice?: boolean;
}

/** Secret points: completions, exposures, failed-exposure penalties and corrections. Idempotent by key. */
export interface SecretEntry {
  key: string;
  contestantId: string;
  amount: number;
  reason: string;
  at: number;
  missionId: string | null;
}

export type OnboardingStage = 'orientation' | 'briefing' | 'ready';

export interface Onboarding {
  stage: OnboardingStage;
  orientationAt: number | null;
  briefingAckAt: number | null;
  readyAt: number | null;
  /** Host recovery: marked ready by the host (technical problem). */
  override: boolean;
}

export interface NicknameRequest {
  id: string;
  contestantId: string;
  name: string;
  status: 'pending' | 'approved' | 'rejected';
  at: number;
  decidedAt: number | null;
}

export interface MissionsState {
  /** contestantId → four mission ids in tier order (easy, medium, hard, extreme). */
  assigned: Record<string, string[]>;
  records: Record<string, MissionRecord>;
  events: MissionEvent[];
  ledger: SecretEntry[];
  nicknames: NicknameRequest[];
  onboarding: Record<string, Onboarding>;
  seq: number;
  /** Host corrections (auditable). */
  audit?: { at: number; text: string }[];
  /** Missions close for the night (awards start). */
  closedAt: number | null;
}

/** Correction 02 (producer): a failed emergency meeting costs 5 secret points (was 10) — or a shot. */
export const FAILED_EXPOSURE_PENALTY = 5;

export const emptyMissions = (): MissionsState => ({ assigned: {}, records: {}, events: [], ledger: [], nicknames: [], onboarding: {}, seq: 0, closedAt: null });

// ---------------------------------------------------------------- views

export interface PlayerMissionCard {
  id: string;
  tier: MissionTier;
  points: number;
  title: string;
  objective: string;
  status: MissionStatus;
  nickname: boolean;
  note: string | null;
}

/** A contestant's own dossier (never anyone else's). */
export interface PlayerMissionsView {
  cards: PlayerMissionCard[];
  /** Own secret points (own entries only). */
  secretPoints: number;
  onboarding: Onboarding;
  /** Claims/exposures are open (the games are under way, before the awards). */
  open: boolean;
  /** Own pending claim / exposure (so the phone can say "waiting"). */
  pendingClaim: string | null;
  pendingExposure: { id: string; accusedName: string } | null;
  /** Phase 4.2 Practice Mode: on, and which of this contestant's practice controls are used up. */
  practice: { on: boolean; used: string[] };
  /** Own failed exposure waiting for a consequence choice. */
  consequence: { eventId: string; accusedName: string } | null;
  nickname: { name: string; status: NicknameRequest['status'] } | null;
  /** Who can be accused (others, by public name). */
  rivals: { id: string; name: string; colour: string }[];
}

// ---------------------------------------------------------------- Were You Paying Attention?

/** A planted visual detail (or a fact shown during play) that a memory question can ask about. */
export interface MemoryDetail {
  id: string;
  /** 'opening' or a lineup game id: which round the detail belongs to. */
  round: string;
  /** Scene key that must have genuinely been on the TV (see memory.ts sceneKeys). */
  scene: string;
  question: string;
  options: [string, string, string, string];
  answer: number;
}

export interface MemoryChallenge {
  id: string;
  /** The round the challenge happens in (lineup index). */
  gameIndex: number;
  detailId: string;
  question: string;
  options: string[];
  answer: number;
  /** TV timeline: shown → openAt (options + answers) → closesAt (10 s) → revealed. */
  shownAt: number | null;
  openAt: number | null;
  closesAt: number | null;
  closedAt: number | null;
  answers: Record<string, { option: number; at: number }>;
  /** Excused by the host (genuine technical failure): no points either way. */
  excused: string[];
  scored: boolean;
  voided: boolean;
  overlayId: string | null;
}

export interface MemoryState {
  /** gameIndex → planned trigger time (ms epoch) for that round's challenge. */
  /** One per round. Amendment (producer, 9 Dec): only the Host triggers it; requestedAt = Trigger now pressed (queued until safe). */
  plan: Record<string, { at: number; status: 'armed' | 'fired' | 'skipped'; note: string | null; requestedAt?: number | null }>;
  challenges: MemoryChallenge[];
  /** Scenes genuinely displayed (≥ 2.5 s on the TV): key → first time it counted. */
  seen: Record<string, number>;
  /** The scene on the TV now and since when. */
  scene: { key: string; at: number } | null;
  usedDetails: string[];
  /** Last host/player game action (a challenge only fires after a quiet spell, so reveals have played). */
  lastGameActionAt?: number;
  /** Correction 03: what each scene actually showed when it counted (the evidence reveal rebuilds it exactly). */
  sceneData?: Record<string, SceneSnapshot>;
}

/** The recorded state of a planted-detail scene at the moment it counted as seen. */
export interface SceneSnapshot {
  at: number;
  gameIndex: number;
  demoStep: number;
  rules: import('./social').HouseRule[];
}

export const emptyMemory = (): MemoryState => ({ plan: {}, challenges: [], seen: {}, scene: null, usedDetails: [] });

export const MEMORY = {
  correct: 15, // Correction 03 (producer): was 20
  wrong: -5,
  none: -5,
  /** Title card on the TV before the options appear. */
  introMs: 5000,
  answerMs: 17_000, // amendment (producer, 9 Dec): was 10 s; closes early once everyone has answered
  /** A scene must be on screen this long to count as "displayed". */
  seenMs: 2500,
  /** The game must have been quiet this long (no host/player game action) before a challenge may fire. */
  quietMs: 6000,
};

/** What a phone gets about the running memory challenge (never the answer before it closes). */
export interface PlayerMemoryView {
  id: string;
  question: string;
  options: string[];
  openAt: number | null;
  closesAt: number | null;
  closed: boolean;
  mine: number | null;
  answer: number | null;
  excused: boolean;
  result: number | null;
}
