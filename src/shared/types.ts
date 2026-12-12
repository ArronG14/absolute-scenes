import type { BountyView, EffectView } from './chaos';
import type { PlayerChaosView } from '../engine/chaos';
/** Core show-level types shared by server and clients. */
import type { HouseRule, ImmunityDesignation, Incident, Overlay, RoundResult, RulePrivilege, SocialState } from './social';
import type { PlayerCardView } from './cards';
import type { AwardResult, AwardWinner, CeremonyStep, IntroReactionEvent, FinaleStep, GameIntroState, IntroCueSheet, MediaRefView, PersonCard, PodiumEntry, ProductionState, RetroStat, ShowMediaStatus } from './production';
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
  | 'wheel' // Phase 3: the Wheel of Chaos before each playable round (phones spin, results private)
  | 'practice' // Phase 4.2: Practice Mode, immediately before Game 01 — nothing counts
  | 'game' // a game module is running
  | 'roundEnd' // ROUND COMPLETE hold → round-winner reveal → House Rule privilege
  | 'transition' // between games: "next up"
  | 'awards' // the awards ceremony (after all games, before the finale)
  | 'declassified' // Phase 3.3: DECLASSIFIED — the secret missions revealed (after the awards, before Night in Numbers)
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
  /** Phase 2.2: a simulated contestant filling an empty seat (rehearsal state only, never live). */
  sim?: boolean;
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
  /** Phase 3.1: championship-adjustment count before the action (Back Chat bet settlements are undone with it). */
  adjustmentsLength?: number;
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
  /** Phase 2.2 quick rehearsal: which roster seats are simulated (rehearsal only; default all three). */
  sim?: { seats: string[] };
  /** Final amendment §1: the Host's own photo (uploaded from the host desk). Absent in older saves. */
  hostPortrait?: string | null;
}

/** Final amendment §1: the Host's automatic profile (everything but the photo comes from config). */
export interface HostProfileView {
  actualName: string;
  displayName: string;
  theme: string;
  representing: string;
  /** Always HOST_COLOUR.id — the Outlasted orange, reserved for him. */
  colour: string;
  portrait: string | null;
}

export interface LineupView {
  index: number;
  id: string;
  title: string;
  /** Display number, e.g. "6A". */
  code: string;
  /** Playable in this show: a module exists and the game isn't disabled (whole-show.json → disabledGames). */
  implemented: boolean;
  /** Phase 3.1: left out of this show by configuration (e.g. 06B). Never offered, introduced or counted. */
  disabled?: boolean;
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

/** 12 Dec: room lighting status for the Host (server-side service; never in show state). */
export interface LightingStatusView {
  configured: boolean;
  enabled: boolean;
  zones: Partial<Record<'bars' | 'downs' | 'kitchen' | 'table', { found: boolean; captured: boolean; ip: string | null }>>;
  swapped: boolean;
  capturedAt: number | null;
  active: string | null;
  note: string | null;
}

export interface HostView extends BaseView {
  role: 'host';
  /** 12 Dec: Room Lighting Effects status (null = not configured on this server). */
  lighting: LightingStatusView | null;
  /** Phase 2.2 (rehearsal only): which seats are simulated, and which are seated by a simulation now. */
  sim: { seats: string[]; seated: string[] } | null;
  totals: Record<string, number>;
  ledger: LedgerEntry[];
  devices: DeviceInfo[];
  lanAddresses: string[];
  /** Phase 3.1: HTTPS port on the laptop (Back Chat microphones), or null. */
  httpsPort: number | null;
  contestantCount: number;
  /** Status of the privately imported guest (Arsenal) bank — never its content. */
  privateGuestBank: { loaded: boolean; count: number; importedAt: number | null };
  /** Most recent undoable action, if it can still be undone safely. */
  undo: { label: string; rev: number } | null;
  /** Music media readiness (Games 06A/06B). */
  media: MediaStatusItem[];
  social: HostSocialView;
  production: HostProductionView;
  secret: HostSecretView;
  game: unknown;
}

/** Host: the whole social layer plus private stats (never sent to TV/phones). */
export interface HostSocialView extends SocialState {
  hostName: string;
  hostInitials: string;
  hostProfile: HostProfileView;
  maxRules: number;
  /** Phase 3: largest bounty reward the host may set. */
  bountyMax: number;
  immunity: Record<string, { earned: number; redeemed: number; balance: number }>;
  designations: ImmunityDesignation[];
  safe: boolean;
  round: RoundResult | null;
  /** Disciplinary cards can be issued now (Game 01 onwards). */
  cardsOpen: boolean;
}

/** The host's production desk: what's on, what to say, what's next, the one primary action. */
export interface HostProductionView {
  state: ProductionState;
  nowShowing: string;
  cue: string;
  upNext: string;
  primary: { label: string; action: ShowAction; testid: string; holdUntil?: number | null } | null;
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

/** Phase 3.3 (host only): the mission bank, every dossier, readiness, the event queue's context and private stats. */
export interface HostSecretView {
  defs: import('./missions').MissionDef[];
  readiness: Record<string, 'awaiting' | 'profile' | 'orientation' | 'briefing' | 'ready'>;
  secretTotals: Record<string, number>;
  stats: Record<string, unknown>;
  /** The scene on the TV now and the round's challenge plan (for the host's queue). */
  memoryPlan: { status: 'armed' | 'fired' | 'skipped'; note: string | null; queued: boolean; eligible: number; reason: string | null } | null;
  /** Can the next queued mission event be presented now? */
  presentable: boolean;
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
  /** The Host's monogram for photo placeholders: his actual name's initials ("AG"), never "The Host"'s. */
  hostInitials: string;
  /** When the host rolled the opening trailer. */
  trailerAt: number | null;
  /** Phase 3: the active bounty and timed powers (corner banners), and the wheel scene. */
  chaos: { bounty: BountyView | null; effects: EffectView[]; wheel: { gameIndex: number; stage: 'intro' | 'demos' | 'spinning' | 'done'; at: number; first: boolean; spun: string[]; demo: number | null; spunAt: Record<string, number> } | null };
  /** Director's Cut: small non-blocking toasts (Buy Your Freedom). */
  toasts: { id: string; kind: 'freedom' | 'meetingPenalty' | 'cardPenalty'; at: number; data: Record<string, unknown> }[];
}

/** 12 Dec: a Grand Finale narration the TV may play (file + its own cue sheet). */
export interface TvFinaleNarration {
  src: string | null;
  exists: boolean;
  cue: import('./finale').FinaleCue | null;
}

/** 12 Dec: the finale narrations visible to the TV right now (personalised ones only from their reveal step). */
export interface TvFinaleVoice {
  leadMs: number;
  intro: TvFinaleNarration | null;
  third: (TvFinaleNarration & { id: string }) | null;
  winner: (TvFinaleNarration & { id: string }) | null;
  preload: string[];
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
  /** Phase 2.1 opening ceremony. `person` (the card) is sent once that person's introduction has begun — the TV holds it black until the reveal cue. */
  ceremony: TvCeremonyView | null;
  /** Optional owner logo artwork (the app's own wordmark is used when absent). */
  logo: string | null;
  act: { id: string; numeral: string; title: string; subtitle: string; at: number; games: { code: string; title: string }[] } | null;
  gameIntro: GameIntroState | null;
  roundReplayAt: number | null;
  intermissionReason: string | null;
  awards: { index: number; total: number; at: number; revealed: boolean; revealAt: number | null; id: string; title: string; citation: string; trophy: string; winners: AwardWinner[] | null; stat: string | null; nominees: AwardWinner[] } | null;
  finale: { step: FinaleStep; at: number; startedAt: number; retro: RetroStat[]; podium: (PodiumEntry | null)[]; trailerEndedAt: number | null; holdUntil: number | null; voice: TvFinaleVoice } | null;
  credits: { at: number; contestants: { name: string; colour: string }[] } | null;
  /** Phase 3.3: public readiness per seat (never the onboarding detail). */
  readiness: Record<string, 'joining' | 'gettingReady' | 'ready'>;
  /** Phase 3.3 DECLASSIFIED: only the dossiers revealed so far. */
  declassified: { step: number; at: number; total: number; dossiers: import('../engine/missions').DeclassifiedDossier[] } | null;
}

export interface CeremonyPerson extends PersonCard {
  id: string;
  /** The name the show uses from now on (a contestant's chosen nickname; the host's full name). */
  name: string;
  /** Contestants: their actual roster name, shown with the nickname on the intro card (production acceptance, 10 Dec). */
  actualName?: string;
  colour: string;
  portrait: string | null;
  /** Contestants: their opening message. Host: empty. */
  quote: string;
  isHost: boolean;
}

export interface TvCeremonyView {
  instance: number;
  index: number;
  /** 1–3 for contestants, null for the host. */
  number: number | null;
  step: CeremonyStep;
  at: number;
  revealedAt: number | null;
  liveAt: number | null;
  blackoutMs: number;
  person: CeremonyPerson | null;
  cues: IntroCueSheet | null;
  voice: MediaRefView;
  /** Reactions from the other contestants to this person (the TV animates only recent ones). */
  reactions: IntroReactionEvent[];
}

/** What a contestant phone knows about the ceremony (no unrevealed profile data). */
export interface PlayerCeremonyView {
  instance: number;
  index: number;
  step: CeremonyStep;
  /** Contestant number being introduced (1–3), or null for the host. */
  number: number | null;
  myNumber: number;
  /** I'm the one being introduced right now. */
  mine: boolean;
  /** I've handed over (or the host did it for me). */
  done: boolean;
  revealed: boolean;
  /** Display name of the person being introduced — only once revealed. */
  activeName: string | null;
  at: number;
  liveAt: number | null;
  /** The reaction buttons are available (someone else's card is revealed). */
  canReact: boolean;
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
  /** Phase 3 accusations: the verdict once given, and who reported. */
  verdict?: string | null;
  reporterId?: string;
}

/** Phase 3: a forfeit owed by this phone's contestant (own, shared or redirected), with the reactions available. */
export interface PhoneForfeit {
  id: string;
  kind: 'rule' | 'headmaster' | 'extra';
  title: string;
  at: number;
  units: number;
  reason: 'partner' | 'snitch' | 'framed' | 'exposure' | 'card' | null;
  canSnitch: boolean;
  /** Director's Cut: who Snitches Get Stitches would hit (the reporter's name, or the Host's). */
  snitchTarget: string | null;
  canFrame: boolean;
  /** Director's Cut: Buy Your Freedom applies (ordinary-rule obligations only — never a Headmaster detention). */
  canBuy: boolean;
  incidentId?: string;
}

/** Phone: active rules, own immunity count and own House Rule privilege only. */
export interface PlayerSocialView {
  rules: HouseRule[];
  maxRules: number;
  /** Phase 3.1: the host's name and portrait (Back Chat: the host can be your champion). */
  hostName: string;
  hostInitials: string;
  hostPortrait: string | null;
  immunity: number;
  privilege: RulePrivilege | null;
  /** Perfect Timing: a bonus House Rule may be written now, mid-game. */
  ruleWindow: boolean;
  paused: boolean;
  intermission: { reason: string | null } | null;
  round: { title: string; holding: boolean; winners: { id: string; name: string; colour: string; score: number }[]; ruleMaker: string | null; allZero: boolean; myScore: number | null } | null;
  limits: { ruleTitle: number; ruleText: number };
  /** Own outstanding optional forfeits (redeemable with Diplomatic Immunity). */
  forfeits: PhoneForfeit[];
  /** Phase 3: bounty, timed effects, own powers, own report, the wheel. */
  chaos: PlayerChaosView;
  /** The TV's current moment mirrored here; points notices only reach their target (amount + reason, never a total). */
  moment: PhoneMoment | null;
  /** Phase 3.3: own secret dossier (null until allocated) and the running memory challenge. */
  missions: import('./missions').PlayerMissionsView | null;
  memory: import('./missions').PlayerMemoryView | null;
  /** Phase 3.3: the mission event on the TV right now (public names only), mirrored on the phone. */
  missionMoment: { kind: 'missionClaim' | 'emergency'; stage: string; verdict: string | null; title: string | null; objective: string | null; byName: string; accusedName: string | null; mine: boolean; againstMe: boolean } | null;
  /** The Host's Disciplinary Powers: my card awaiting my penalty choice (after it was on the TV). */
  card: PlayerCardView | null;
  cardChosen: { id: string; colour: 'yellow' | 'red'; label: string; at: number } | null;
}

export type { HouseRule, Incident, Overlay, RoundResult, RulePrivilege, SocialState };

export interface TvView extends BaseView {
  role: 'tv';
  lanAddresses: string[];
  /** Phase 3.1: HTTPS port on the laptop (Back Chat microphones), or null. */
  httpsPort: number | null;
  /** Media files the TV should preload (and report on) for the current game. */
  media: string[];
  social: TvSocialView;
  production: TvProductionView;
  totals: Record<string, number> | null;
  game: unknown;
}

export interface PlayerView extends BaseView {
  role: 'player';
  /** Phase 3.1: HTTPS port on the laptop (a phone on plain http is offered the secure link for its microphone). */
  httpsPort: number | null;
  me: ContestantPublic;
  /** Own profile (the phone that owns it always sees it; nobody else does until the intro). */
  profile: { actualName: string; name: string; colour: string; quote: string; portrait: string | null; submitted: boolean; card: PersonCard | null };
  /** Phase 2.1 opening ceremony status (contestantIntros only). */
  ceremony: PlayerCeremonyView | null;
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
