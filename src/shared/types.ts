/** Core show-level types shared by server and clients. */

export type ShowPhase =
  | 'lobby' // TV shows the join QR code
  | 'trailer' // main trailer placeholder
  | 'gameIntro' // per-game introduction / rules placeholder
  | 'game' // a game module is running
  | 'transition'; // between games: "next up" placeholder

export type Role = 'guest' | 'player' | 'host' | 'tv';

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
}

export interface LineupView {
  index: number;
  id: string;
  title: string;
  implemented: boolean;
}

export interface DeviceInfo {
  id: string;
  role: Role;
  label: string;
  latencyMs: number | null;
  connectedAt: number;
}

interface BaseView {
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
  game: unknown;
}

export interface TvView extends BaseView {
  role: 'tv';
  lanAddresses: string[];
  totals: Record<string, number> | null;
  game: unknown;
}

export interface PlayerView extends BaseView {
  role: 'player';
  me: ContestantPublic;
  game: unknown;
}

export interface GuestView extends BaseView {
  role: 'guest';
  joinOpen: boolean;
  takenColours: string[];
  contestantCount: number;
}

export type AnyView = HostView | TvView | PlayerView | GuestView;
