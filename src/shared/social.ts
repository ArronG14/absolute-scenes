import type { DisciplinaryCard } from './cards';
import type { PersonCard, ShowMediaConfig } from './production';
import type { ChaosState } from './chaos';
import type { MemoryState, MissionsState } from './missions';

/**
 * Whole-show layer (docs/10-whole-show.md): round winners, House Rules,
 * rule breaks, the Headmaster, Diplomatic Immunity and TV overlays.
 * Lives in ShowState.social — separate from the points ledger, never scores.
 */

/** Approved whole-show configuration (content/show/whole-show.json). */
export interface WholeShowConfig {
  /** 12 Dec: the two Govee LAN lighting zones (docs/31-room-lighting.md). Absent = no room lighting. */
  lighting?: Partial<Record<'bars' | 'downs' | 'kitchen' | 'table', { device: string; sku: string; ip: string }>>;
  hostName: string;
  /** Full name for the host entrance / credits. */
  hostFullName: string;
  /** Ordinary House Rules active at once (Phase 4.1: three; the Headmaster is separate). */
  maxRules: number;
  /**
   * Phase 3.1: lineup ids left out of this show (the game stays in the code, content and tests).
   * Default (10 Dec 2026): ["finish-that-lyric", "back-chat"]. Remove an id to restore that game. Env override for tests:
   * QB_DISABLED_GAMES (comma-separated; empty = none).
   */
  disabledGames?: string[];
  /** Final amendment §6.7: games whose round winner is celebrated but earns NO House Rule (the final competitive game). */
  noHouseRuleAfter?: string[];
  /** Phase 3: largest reward the host may put on a bounty (whole points). Optional; default 200. */
  bountyMax?: number;
  firstRule: { title: string; text: string };
  /** Owner media slots (files under /media): trailers, announcer voices, optional host portrait. */
  media: ShowMediaConfig;
  /** Optional custom intermission music (file under /media); null = the built-in loop. */
  intermission: { musicSrc: string | null };
  /** Diplomatic Immunity reward designations. Live is empty until the producer approves placements. */
  immunity: { live: ImmunityDesignation[]; rehearsal: ImmunityDesignation[] };
  limits: { ruleTitle: number; ruleText: number; message: number; adjustReason: number; intermissionReason: number };
  /** Phase 2.1 card details by roster id (+ "host"): representation, two-word theme, Biggest Ick(s). */
  profiles?: Record<string, PersonCard>;
}

/**
 * A secretly designated answer. `match` is a points-ledger key or key prefix
 * (e.g. "big-fat-quiz:bfq-03"). `mode` decides multi-correct questions:
 * "each" → every contestant whose correct answer matches earns one;
 * "first" → only the earliest matching correct answer earns it.
 */
export interface ImmunityDesignation {
  id: string;
  match: string;
  mode: 'each' | 'first';
  label?: string;
}

export interface HouseRule {
  id: string;
  title: string;
  text: string;
  authorId: string;
  authorName: string;
  /** "host" for the opening rule, otherwise the game whose round winner proposed it. */
  originGameIndex: number | null;
  originTitle: string;
  addedAt: number;
}

export interface RuleLogEntry {
  at: number;
  type: 'added' | 'replaced' | 'repealed';
  ruleId: string;
  title: string;
  text: string;
  authorName: string;
  originTitle: string;
  /** For 'replaced': the rule that came in. */
  replacedBy?: string | null;
}

export type PrivilegeStatus = 'open' | 'submitted' | 'revise' | 'approved' | 'rejected' | 'declined';

export interface RulePrivilege {
  id: string;
  holderId: string;
  holderName: string;
  holderColour: string;
  /** 'guest' = Arron in Game 07: he submits through the host panel. */
  holderKind: 'contestant' | 'guest';
  gameIndex: number;
  gameTitle: string;
  status: PrivilegeStatus;
  proposal: { title: string; text: string; replaceRuleId: string | null; at: number } | null;
  note: string | null;
  createdAt: number;
  resolvedAt: number | null;
  ruleId: string | null;
  /** Perfect Timing: an in-round bonus privilege (key, e.g. 'perfect-timing:ff'), separate from the round winner's. */
  bonus?: string;
}

export interface Incident {
  id: string;
  offenderId: string;
  offenderName: string;
  ruleId: string;
  ruleTitle: string;
  ruleText: string;
  at: number;
  gameIndex: number;
  phase: string;
  voided: boolean;
  /** Diplomatic Immunity used: the forfeit is waived; the offence still counts. */
  waived: boolean;
  /** Optional real-world forfeit: outstanding until waived (immunity) or cleared by the host; 'transferred' = redirected by a power. */
  forfeit?: 'outstanding' | 'waived' | 'cleared' | 'transferred' | 'bought' | 'cancelled';
  /** Phase 3: who confirmed it (host directly, or a guilty verdict on a contestant's report / bounty claim). */
  source?: 'host' | 'accusation' | 'bounty';
  reporterId?: string | null;
  caseId?: string | null;
  /** Forfeit size (2 = doubled by Above the Law). */
  units?: number;
}

export interface HeadmasterLoss {
  id: string;
  loserId: string;
  loserName: string;
  at: number;
  gameIndex: number;
  voided: boolean;
  waived?: boolean;
  forfeit?: 'outstanding' | 'waived' | 'cleared' | 'cancelled';
}

export interface ImmunityRedemption {
  id: string;
  contestantId: string;
  /** The rule-break incident or Headmaster loss whose forfeit was waived. */
  incidentId: string;
  kind?: 'rule' | 'headmaster' | 'extra';
  at: number;
}

export interface VarReview {
  id: string;
  at: number;
  outcome: 'stands' | 'overturned' | 'cancelled' | null;
  /** Phase 3.3 contextual VAR: the social event under review (absent = standalone VAR). */
  context?: 'houseRule' | 'bounty' | 'mission';
  eventId?: string;
  /** Contextual verdict given at the end of the review (guilty / notGuilty / confirmed / denied). */
  verdict?: string | null;
  /** Phase 4.2: made during Practice Mode (removed when practice ends; never in any statistic). */
  practice?: boolean;
}

export interface ImmunityGrant {
  key: string;
  designationId: string;
  contestantId: string;
  ledgerKey: string;
  at: number;
}

export interface RoundScore {
  id: string;
  name: string;
  colour: string;
  score: number;
  guest: boolean;
}

export interface RoundResult {
  gameIndex: number;
  gameId: string;
  title: string;
  scores: RoundScore[];
  /** Highest round scorers (joint if tied). Empty when everyone scored zero. */
  winners: string[];
  allZero: boolean;
  /** Who earned the House Rule privilege (random among tied winners, persisted). */
  ruleMaker: string | null;
  stage: 'holding' | 'celebrate' | 'draw' | 'rule';
  drawAt: number | null;
  /** When the host pressed Reveal Round Winner. */
  revealAt?: number | null;
  at: number;
  privilegeId: string | null;
}

export type OverlayKind =
  | 'freedom'
  | 'ruleBreak'
  | 'headmaster'
  | 'ruleAnnounce'
  | 'ruleRepealed'
  | 'immunityUnlocked'
  | 'immunityWaived'
  | 'shotTime'
  | 'var'
  | 'breakingNews'
  | 'tvMessage'
  | 'houseRules'
  | 'leaderboard'
  | 'intermission'
  | 'pause'
  | 'technical'
  | 'pointsAdjust'
  // Phase 3 (the Chaos Expansion)
  | 'accusation'
  | 'bounty'
  | 'bountyTutorial'
  | 'powerTutorial'
  | 'powerActivated'
  // Phase 3.3
  | 'missionClaim'
  | 'emergency'
  | 'memory'
  // The Host's Disciplinary Powers
  | 'card'
  | 'cardsIntro';

export interface Overlay {
  id: string;
  kind: OverlayKind;
  data: Record<string, unknown>;
  createdAt: number;
  /** Set when it actually appears on the TV (only at a safe moment). */
  shownAt: number | null;
  /** Auto-dismiss after this long once shown (null = until the host dismisses it). */
  autoMs: number | null;
  endsAt: number | null;
}

export interface SocialState {
  rules: HouseRule[];
  ruleLog: RuleLogEntry[];
  firstRuleAt: number | null;
  privileges: RulePrivilege[];
  incidents: Incident[];
  headmaster: HeadmasterLoss[];
  redemptions: ImmunityRedemption[];
  /** Grant keys already celebrated on TV (so an unlock is announced once). */
  immunityAnnounced: string[];
  rounds: RoundResult[];
  /** TV overlay queue; the first one is on screen once shownAt is set. */
  overlays: Overlay[];
  paused: { at: number; kind: 'pause' | 'intermission' } | null;
  /** Phase 2.2: a priority call-out (rule break / detention) interrupted a running game; its clocks are held since `at`. */
  freeze?: { at: number } | null;
  leaderboardReveals: number;
  sfx: { seq: number; cue: string; at: number } | null;
  audio: AudioMix;
  varLog?: VarReview[];
  trailerAt: number | null;
  /** Recently used request ids (duplicate-tap protection). */
  requestIds: string[];
  seq: number;
  /** Phase 3: accusations, bounty, Wheel of Chaos, powers. Absent in older saves. */
  chaos?: ChaosState;
  /** Director's Cut: small non-blocking TV toasts (Buy Your Freedom), ~3 s each. */
  toasts?: { id: string; kind: 'freedom' | 'meetingPenalty' | 'cardPenalty'; at: number; data: Record<string, unknown> }[];
  /** Director's Cut: private phone-only notices (question-based Diplomatic Immunity) — never on the TV. */
  privateMoments?: { id: string; contestantId: string; kind: 'immunityUnlocked'; at: number }[];
  /** Phase 3.3: secret missions, claims, emergency meetings, secret points, onboarding. */
  missions?: MissionsState;
  /** Phase 3.3: Were You Paying Attention? */
  memory?: MemoryState;
  /** Phase 4.2: Practice Mode (immediately before Game 01) — participation and the temporary practice bounty. */
  practice?: { startedAt: number; endedAt: number | null; used: Record<string, string[]> } | null;
  /** Phase 4.2: competitive play has begun (Practice Mode ended, or Act I / a rehearsal jump) — genuine missions count. */
  competitiveAt?: number | null;
  /** The Host's Disciplinary Powers: yellow / red cards (never House Rule offences). */
  cards?: DisciplinaryCard[];
  /** The opening explainer of the cards was shown (after the House Rules). */
  cardsIntroAt?: number | null;
}

/** TV audio mix (host-controlled). `stopSeq` bumps to stop everything now. */
export interface AudioMix {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
  stopSeq: number;
}

export const DEFAULT_MIX: AudioMix = { master: 0.9, music: 0.8, sfx: 0.9, muted: false, stopSeq: 0 };

export function emptySocial(): SocialState {
  return {
    rules: [],
    ruleLog: [],
    firstRuleAt: null,
    privileges: [],
    incidents: [],
    headmaster: [],
    redemptions: [],
    immunityAnnounced: [],
    rounds: [],
    overlays: [],
    paused: null,
    leaderboardReveals: 0,
    sfx: null,
    audio: { ...DEFAULT_MIX },
    varLog: [],
    trailerAt: null,
    requestIds: [],
    seq: 0,
  };
}

/** Soundboard cues (generated show audio, public/audio/show). */
export const SOUNDBOARD = ['crickets', 'applause', 'booing', 'sadTrombone', 'gasp', 'drumRoll', 'airHorn', 'suspense', 'awkwardSilence'] as const;
export type SoundboardCue = (typeof SOUNDBOARD)[number];

/** Host is a valid rule-break offender under this id. */
export const HOST_ID = 'host';
