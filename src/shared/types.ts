/** Core show-level types shared by server and clients. */
import type { HouseRule, ImmunityDesignation, Incident, Overlay, RoundResult, RulePrivilege, SocialState } from './social';

export type ShowPhase =
  | 'lobby' // TV shows the join QR code
  | 'trailer' // the host's opening trailer (or placeholder)
  | 'welcome' // host welcome + the Headmaster tradition (before Game 1)
  | 'gameIntro' // per-game native rules screen
  | 'houseRulesIntro' // Game 1 only: House Rules explained, first rule announced
  | 'game' // a game module is running
  | 'roundEnd' // round-winner celebration and House Rule privilege
  | 'transition'; // between games: "next up"

export type Role = 'guest' | 'player' | 'host' | 'tv';

/** Live show vs. isolated rehearsal (separate state, contestants and scores). */
export type ShowMode = 'live' | 'rehearsal';

export interface Contestant {
  id: string;
  name: string;
  colour: string;
  /** Secret device token (never sent to other clients). */
  token: string;
  joinedAt: number;
  /** Host has released this seat so the contestant can reclaim it from a new device. */
  seatReleased: boolean;
}

export interface ContestantPublic {
  id: string;
  name: string;
  colour: string;
  connected: boolean;
  seatReleased: boolean;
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

/** TV: what is on screen right now — no queued overlays, no totals outside a leaderboard reveal. */
export interface TvSocialView {
  rules: HouseRule[];
  maxRules: number;
  overlay: Overlay | null;
  paused: SocialState['paused'];
  round: RoundResult | null;
  sfx: SocialState['sfx'];
  audio: SocialState['audio'];
  trailer: { src: string | null; at: number | null };
  intermissionMusic: string | null;
  hostName: string;
}

/** Phone: active rules, own immunity count and own House Rule privilege only. */
export interface PlayerSocialView {
  rules: HouseRule[];
  maxRules: number;
  immunity: number;
  privilege: RulePrivilege | null;
  paused: boolean;
  round: { title: string; winners: { id: string; name: string; colour: string; score: number }[]; ruleMaker: string | null; allZero: boolean; myScore: number | null } | null;
  limits: { ruleTitle: number; ruleText: number };
}

export type { HouseRule, Incident, Overlay, RoundResult, RulePrivilege, SocialState };

export interface TvView extends BaseView {
  role: 'tv';
  lanAddresses: string[];
  /** Media files the TV should preload (and report on) for the current game. */
  media: string[];
  social: TvSocialView;
  totals: Record<string, number> | null;
  game: unknown;
}

export interface PlayerView extends BaseView {
  role: 'player';
  me: ContestantPublic;
  social: PlayerSocialView;
  game: unknown;
}

export interface GuestView extends BaseView {
  role: 'guest';
  joinOpen: boolean;
  takenColours: string[];
  contestantCount: number;
}

export type AnyView = HostView | TvView | PlayerView | GuestView;
