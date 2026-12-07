/**
 * Whole-show layer (docs/10-whole-show.md): round winners, House Rules,
 * rule breaks, the Headmaster, Diplomatic Immunity and TV overlays.
 * Lives in ShowState.social — separate from the points ledger, never scores.
 */

/** Approved whole-show configuration (content/show/whole-show.json). */
export interface WholeShowConfig {
  hostName: string;
  /** Locked: three concurrently active House Rules. */
  maxRules: number;
  firstRule: { title: string; text: string };
  /** The host's prerecorded opening trailer (file under /media), or null → placeholder screen. */
  trailer: { src: string | null };
  /** Optional intermission music (file under /media), looped on the TV. */
  intermission: { musicSrc: string | null };
  /** Diplomatic Immunity reward designations. Live is empty until the producer approves placements. */
  immunity: { live: ImmunityDesignation[]; rehearsal: ImmunityDesignation[] };
  limits: { ruleTitle: number; ruleText: number; message: number };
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
}

export interface HeadmasterLoss {
  id: string;
  loserId: string;
  loserName: string;
  at: number;
  gameIndex: number;
  voided: boolean;
}

export interface ImmunityRedemption {
  id: string;
  contestantId: string;
  incidentId: string;
  at: number;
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
  stage: 'celebrate' | 'draw' | 'rule';
  drawAt: number | null;
  at: number;
  privilegeId: string | null;
}

export type OverlayKind =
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
  | 'technical';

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
  leaderboardReveals: number;
  sfx: { seq: number; cue: string; at: number } | null;
  audio: { music: number; sfx: number };
  trailerAt: number | null;
  /** Recently used request ids (duplicate-tap protection). */
  requestIds: string[];
  seq: number;
}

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
    audio: { music: 1, sfx: 0.8 },
    trailerAt: null,
    requestIds: [],
    seq: 0,
  };
}

/** Soundboard cues (placeholders synthesised until final assets are chosen). */
export const SOUNDBOARD = ['crickets', 'applause', 'booing', 'sadTrombone', 'gasp', 'drumRoll', 'airHorn', 'suspense', 'awkwardSilence'] as const;
export type SoundboardCue = (typeof SOUNDBOARD)[number];

/** Host is a valid rule-break offender under this id. */
export const HOST_ID = 'host';
