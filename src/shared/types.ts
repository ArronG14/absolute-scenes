/** Core show-level types shared by server and clients. */
import type { HouseRule, ImmunityDesignation, Incident, Overlay, RoundResult, RulePrivilege, SocialState } from './social';
import type { AwardResult, AwardWinner, FinaleStep, GameIntroState, MediaRefView, PodiumEntry, ProductionState, RetroStat, ShowMediaStatus } from './production';
import type { ShowAction } from './protocol';

export type ShowPhase =
  | 'lobby' // registration: QR, profiles, ALL CONTESTANTS REGISTERED hold
  | 'trailer' // the host's opening trailer (or placeholder)
  | 'hostEntrance' // "Please welcome your host…" + host welcome
  | 'contestantIntros' // one contestant at a time, host-paced
  | 'headmaster' // the permanent Headmaster tradition explained
  | 'actTitle' // Act I / II / III title card
  | 'gameIntro' // per-game title sequence → animated demo → ready hold
  | 'houseRulesIntro' // Game 1 only: House Rules explained, first rule announced
  | 'game' // a game module is running
  | 'roundEnd' // ROUND COMPLETE hold → round-winner reveal → House Rule privilege
  | 'transition' // between games: "next up"
  | 'awards' // the awards ceremony (after all games, before the finale)
  | 'finale' // retrospective → blackout → finale trailer → podium → champion → standings
  | 'credits'; // closing credits

export type Role = 'guest' | 'player' | 'host' | 'tv';

/** Live show vs. isolated rehearsal (separate state, contestants and scores). */
export type ShowMode = 'live' | 'rehearsal';

export interface Contestant {
  /** Stable roster identity (alise / keisha / keira). Never the display name. */
  id: string;
  /** Preferred display name (the actual name until the profile is submitted). */
  name: string;
  /** Actual name from the roster (private once a nickname is chosen). */
  actualName: string;
  /** Contestant colour id ('' until the profile is submitted). */
  colour: string;
  quote: string;
  /** Served path of the uploaded portrait (/portraits/<mode>/<random>.jpg), or null. */
  portrait: string | null;
  /** When the profile was submitted (null = still registering). */
  profileAt: number | null;
  /** Secret device token (never sent to other clients). */
  token: string;
  joinedAt: number;
  /** Host has released this seat so the contestant can reclaim it from a new device. */
  seatReleased: boolean;
}

export interface ContestantPublic {
  id: string;
  /** Preferred name once revealed (their intro), otherwise the actual roster name. */
  name: string;
  /** '' until revealed. */
  colour: string;
  portrait: string | null;
  connected: boolean;
  seatReleased: boolean;
  /** Profile submitted (registration readiness is public; the profile itself is not). */
  registered: boolean;
}

/** Append-only points ledger. `key` makes awards idempotent. */
export interface LedgerEntry {
  key: string;
  contestantId: string;
  points: number;
  gameId: string;
  reason: string;
  at: number;
}

/** One-step undo snapshot for the most recent undoable host action (e.g. a judgement). */
export interface UndoEntry {
  label: string;
  gameIndex: number;
  /** Game state from before the action. */
  game: unknown;
  /** Ledger length before the action; entries after it are removed on undo. */
  ledgerLength: number;
  /** Stat-event count before the action (removed with it on undo). */
  eventsLength?: number;
  /** State revision right after the action. Undo is only allowed while rev still matches. */
  rev: number;
}

export interface ShowState {
  schema: 1;
  sessionId: string;
  createdAt: number;
  phase: ShowPhase;
  gameIndex: number;
  contestants: Contestant[];
  ledger: LedgerEntry[];
  /** Opaque state owned by the active game module. */
  game: unknown;
  rev: number;
  undo?: UndoEntry | null;
  /** Whole-show layer (rules, offences, immunity, overlays, round winners). Absent in older saves. */
  social?: SocialState;
  /** Phase 2 production layer (opening, acts, stats, adjustments, awards, finale). Absent in older saves. */
  production?: ProductionState;
}

export interface LineupView {
  index: number;
  id: string;
  title: string;
  /** Display number, e.g. "6A". */
  code: string;
  implemented: boolean;
}

/** What the TV's browser found when it decoded a music file. */
export interface MediaReport {
  src: string;
  ok: boolean;
  durationSec: number | null;
  error: string | null;
}

/** Audio readiness for one music track/challenge (host only). */
export interface MediaStatusItem {
  gameId: string;
  id: string;
  src: string;
  placeholder: boolean;
  /** File present on the laptop (server). */
  exists: boolean;
  bytes: number;
  /** Latest decode report from the TV, if it has loaded this file. */
  tv: (MediaReport & { at: number }) | null;
}

export interface DeviceInfo {
  id: string;
  role: Role;
  label: string;
  latencyMs: number | null;
  connectedAt: number;
}

interface BaseView {
  mode: ShowMode;
  sessionId: string;
  phase: ShowPhase;
  gameIndex: number;
  lineup: LineupView[];
  contestants: ContestantPublic[];
  rev: number;
  serverNow: number;
}

export interface HostView extends BaseView {
  role: 'host';
  totals: Record<string, number>;
  ledger: LedgerEntry[];
  devices: DeviceInfo[];
  lanAddresses: string[];
  contestantCount: number;
  /** Status of the privately imported guest (Arsenal) bank — never its content. */
  privateGuestBank: { loaded: boolean; count: number; importedAt: number | null };
  /** Most recent undoable action, if it can still be undone safely. */
  undo: { label: string; rev: number } | null;
  /** Music media readiness (Games 06A/06B). */
  media: MediaStatusItem[];
  social: HostSocialView;
  production: HostProductionView;
  game: unknown;
}

/** Host: the whole social layer plus private stats (never sent to TV/phones). */
export interface HostSocialView extends SocialState {
  hostName: string;
  maxRules: number;
  immunity: Record<string, { earned: number; redeemed: number; balance: number }>;
  designations: ImmunityDesignation[];
  safe: boolean;
  round: RoundResult | null;
}

/** The host's production desk: what's on, what to say, what's next, the one primary action. */
export interface HostProductionView {
  state: ProductionState;
  nowShowing: string;
  cue: string;
  upNext: string;
  primary: { label: string; action: ShowAction; testid: string } | null;
  secondary: { label: string; action: ShowAction; testid: string }[];
  talkingPoints: string[];
  progress: { id: string; numeral: string; title: string; games: { index: number; code: string; title: string; done: boolean; current: boolean; implemented: boolean }[] }[];
  roundsCompleted: number;
  roster: { id: string; actualName: string; registered: boolean; connected: boolean; claimed: boolean }[];
  showMedia: ShowMediaStatus[];
  /** Private: the computed final standings (ties flagged) for the podium. */
  standings: PodiumEntry[];
  ties: string | null;
  /** Private: championship totals split into game points and host adjustments. */
  split: Record<string, { game: number; adjust: number }>;
  awards: { list: AwardResult[]; skipped: { id: string; title: string; why: string }[] } | null;
  /** Live designations that don't match any known question (content changed?). */
  immunityWarnings: string[];
}

/** TV: what is on screen right now — no queued overlays, no totals outside a leaderboard reveal. */
export interface TvSocialView {
  rules: HouseRule[];
  maxRules: number;
  overlay: Overlay | null;
  paused: SocialState['paused'];
  round: RoundResult | null;
  sfx: SocialState['sfx'];
  audio: SocialState['audio'];
  hostName: string;
  /** When the host rolled the opening trailer. */
  trailerAt: number | null;
}

/** TV production data for the current phase only (profiles only once revealed; podium masked until each reveal). */
export interface TvProductionView {
  phaseAt: number;
  showStartedAt: number | null;
  roster: { id: string; actualName: string; registered: boolean; connected: boolean; claimed: boolean }[];
  allRegistered: boolean;
  media: { openingTrailer: MediaRefView; hostEntrance: MediaRefView; finaleTrailer: MediaRefView; hostEntranceInTrailer: boolean; hostPortrait: string | null };
  hostName: string;
  hostFullName: string;
  hostEntranceAt: number | null;
  intro: { index: number; total: number; at: number; contestant: { id: string; name: string; colour: string; portrait: string | null; quote: string }; voice: MediaRefView } | null;
  act: { id: string; numeral: string; title: string; subtitle: string; at: number; games: { code: string; title: string }[] } | null;
  gameIntro: GameIntroState | null;
  roundReplayAt: number | null;
  intermissionReason: string | null;
  awards: { index: number; total: number; at: number; revealed: boolean; revealAt: number | null; title: string; citation: string; trophy: string; winners: AwardWinner[] | null; stat: string | null } | null;
  finale: { step: FinaleStep; at: number; startedAt: number; retro: RetroStat[]; podium: (PodiumEntry | null)[]; trailerEndedAt: number | null } | null;
  credits: { at: number; contestants: { name: string; colour: string }[] } | null;
}

/** A TV moment mirrored on the phones (rule break, detention, immunity, points): only once it's on the TV. */
export interface PhoneMoment {
  id: string;
  kind: string;
  at: number;
  targetId: string | null;
  name: string;
  colour: string;
  portrait: string | null;
  title: string;
  text: string;
  amount: number | null;
}

/** Phone: active rules, own immunity count and own House Rule privilege only. */
export interface PlayerSocialView {
  rules: HouseRule[];
  maxRules: number;
  immunity: number;
  privilege: RulePrivilege | null;
  paused: boolean;
  intermission: { reason: string | null } | null;
  round: { title: string; holding: boolean; winners: { id: string; name: string; colour: string; score: number }[]; ruleMaker: string | null; allZero: boolean; myScore: number | null } | null;
  limits: { ruleTitle: number; ruleText: number };
  /** Own outstanding optional forfeits (redeemable with Diplomatic Immunity). */
  forfeits: { id: string; kind: 'rule' | 'headmaster'; title: string; at: number }[];
  /** The TV's current moment mirrored here; points notices only reach their target (amount + reason, never a total). */
  moment: PhoneMoment | null;
}

export type { HouseRule, Incident, Overlay, RoundResult, RulePrivilege, SocialState };

export interface TvView extends BaseView {
  role: 'tv';
  lanAddresses: string[];
  /** Media files the TV should preload (and report on) for the current game. */
  media: string[];
  social: TvSocialView;
  production: TvProductionView;
  totals: Record<string, number> | null;
  game: unknown;
}

export interface PlayerView extends BaseView {
  role: 'player';
  me: ContestantPublic;
  /** Own profile (the phone that owns it always sees it; nobody else does until the intro). */
  profile: { actualName: string; name: string; colour: string; quote: string; portrait: string | null; submitted: boolean };
  takenColours: string[];
  social: PlayerSocialView;
  game: unknown;
}

export interface GuestView extends BaseView {
  role: 'guest';
  joinOpen: boolean;
  /** Preset identities and whether each is already claimed. */
  roster: { id: string; actualName: string; claimed: boolean; seatReleased: boolean }[];
  contestantCount: number;
}

export type AnyView = HostView | TvView | PlayerView | GuestView;
