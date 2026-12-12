/**
 * Phase 2 production layer types (docs/11-phase-2.md): contestant profiles,
 * the opening ceremony, acts, game title/demo/ready, statistics, discretionary
 * points, leaderboard history, awards, the grand finale and credits.
 * Lives in ShowState.production. Championship points other than the game
 * ledger exist ONLY as explicit host adjustments here.
 */

/** A genuine gameplay event recorded once (idempotent by key), for awards and the retrospective. */
export type StatKind = 'correct' | 'incorrect' | 'pass' | 'steal' | 'buzz';

export interface StatEvent {
  key: string;
  gameId: string;
  gameIndex: number;
  contestantId: string;
  kind: StatKind;
  at: number;
}

/** Discretionary host points (Phase 2 §9.1): championship only — never round scores, winners or awards. */
export interface Adjustment {
  id: string;
  contestantId: string;
  amount: number;
  reason: string;
  at: number;
}

/** A leaderboard reveal that was shown: its cutoff is where the next reveal's replay starts. */
export interface Checkpoint {
  at: number;
  /** Game index whose round had just finished (or -1 for an extra manual reveal mid-round). */
  gameIndex: number;
  scheduled: boolean;
}

export interface LeaderboardRow {
  id: string;
  name: string;
  colour: string;
  portrait: string | null;
  score: number;
  rank: number;
}

/** One frame of the bar-chart race: everyone's cumulative championship total at that moment. */
export interface LeaderboardFrame {
  label: string;
  totals: Record<string, number>;
}

export interface AwardWinner {
  id: string;
  name: string;
  colour: string;
  portrait: string | null;
}

export interface AwardResult {
  id: string;
  title: string;
  citation: string;
  /** Visual key for the trophy object. */
  trophy: string;
  winners: AwardWinner[];
  /** The supporting real statistic, e.g. "7 rule breaks". */
  stat: string;
}

export interface AwardsState {
  list: AwardResult[];
  /** Awards with no qualifying activity (skipped, host-visible only). */
  skipped: { id: string; title: string; why: string }[];
  index: number;
  revealed: boolean;
  at: number;
  revealAt: number | null;
}

export interface RetroStat {
  id: string;
  value: string;
  label: string;
  /** Person stats (disciplinary cards): everyone tied on the top count, with their imagery. */
  people?: { id: string; name: string; colour: string; portrait: string | null }[];
  /** 12 Dec: genuine per-contestant breakdown of the same number (comparison bars). Never points or standings. */
  split?: { id: string; name: string; colour: string; portrait: string | null; value: number }[];
}

/** 12 Dec: retro (Night in Numbers, holds) → intro (finale narration, holds) → third → champion → standings. 'podium' = older saves (treated as intro). */
export type FinaleStep = 'retro' | 'intro' | 'podium' | 'third' | 'champion' | 'standings';

export interface PodiumEntry {
  id: string;
  name: string;
  colour: string;
  portrait: string | null;
  score: number;
  /** Competition rank (1 = champion). Shared when tied and not resolved by the host. */
  rank: number;
  /** True when the host resolved a tie for this position (no points invented). */
  tieBroken: boolean;
}

export interface FinaleState {
  step: FinaleStep;
  at: number;
  /** When the retrospective started (the TV runs retro → blackout → trailer from here). */
  startedAt: number;
  retro: RetroStat[];
  /** Ordered champion first. Recomputed until the podium is revealed. */
  podium: PodiumEntry[];
  /** Host tie resolution: contestant ids in the chosen order (only reorders exactly-tied scores). */
  tiebreak: string[] | null;
  trailerEndedAt: number | null;
  /** 12 Dec: the host's next finale control holds until this server time (the narration / animation is playing). */
  holdUntil?: number | null;
}

export interface GameIntroState {
  stage: 'title' | 'demo' | 'ready';
  at: number;
  demoStep: number;
  demoAt: number;
}

/**
 * Phase 2.1 audio-driven introduction cue sheet (seconds from the start of
 * the narration's actual playback). Build-ups affect music only; nothing is
 * shown before `spotlights` (screen completely black) and no profile before
 * `reveal`. Applause starts at `nameEnd` and lasts at least `applause` s.
 */
export interface IntroCueSheet {
  /** Measured length of the supplied recording. */
  duration: number;
  /** Music build-up points (contestants: one; host: several, escalating). */
  build: number[];
  spotlights: number;
  /** Host only: spotlights converge on the reveal position. */
  converge?: number;
  reveal: number;
  nameEnd: number;
  /** Minimum applause after the name (contestants 5 s; host ~15–20 s). */
  applause: number;
}

/** Personal card details supplied by the producer (content/show/profiles.json) — never typed by contestants. */
export interface PersonCard {
  representing: string;
  theme: string;
  /** Contestants: one Biggest Ick; the host: two. Card only, never narration. */
  icks: string[];
}

/**
 * Phase 2.1 contestant-led opening ceremony. index 0–2 = contestants in
 * roster order, 3 = the host. Each (re)start bumps `instance`, so stale
 * handovers, TV reports and double taps for an older instance are refused.
 *   playing   — TV: 2 s blackout, narration, spotlights, reveal, applause
 *   live      — contestant's live self-introduction (held until she hands over)
 *   hostReady — after Keira's handover: TV black, waiting for the host
 *   hold      — host card held after his applause, until Continue show
 */
export type CeremonyStep = 'playing' | 'live' | 'hostReady' | 'hold';

export interface CeremonyState {
  instance: number;
  index: number;
  step: CeremonyStep;
  at: number;
  /** TV reported the name/profile reveal (phones may now show "Meet …"). */
  revealedAt: number | null;
  /** Applause finished (TV report or host End applause): the live speech begins. */
  liveAt: number | null;
  /** Contestant ids who have handed over (or the host did it for them). */
  done: string[];
  /** Reactions sent by the other contestants to this person's introduction (newest last, capped). */
  reactions?: IntroReactionEvent[];
}

/** Intro reactions (9 Dec): FaceTime-style bursts the other contestants send during a contestant's card reveal (not the host's). */
export const INTRO_REACTIONS = ['heart', 'confetti', 'clap'] as const;
export type IntroReaction = (typeof INTRO_REACTIONS)[number];
export const INTRO_REACTION_EMOJI: Record<IntroReaction, string> = { heart: '❤️', confetti: '🎉', clap: '👏' };
/** One phone can send at most one reaction per this many ms (server-enforced). */
export const INTRO_REACTION_GAP_MS = 1000;
export const INTRO_REACTION_KEEP = 40;
export interface IntroReactionEvent {
  id: number;
  /** Sender (contestant id); the TV only uses it for the colour of the bubble. */
  cid: string;
  kind: IntroReaction;
  at: number;
}

export const CEREMONY_HOST_INDEX = 3;
export const CEREMONY_BLACKOUT_MS = 2000;

export interface ProductionState {
  showStartedAt: number | null;
  phaseAt: number;
  hostEntranceAt: number | null;
  /** Contestant intros: index into the roster order. */
  introIndex: number;
  introAt: number;
  introduced: string[];
  introsDone: boolean;
  /** Phase 2.1 opening ceremony (null until the trailer ends / is skipped). Older saves lack it. */
  ceremony?: CeremonyState | null;
  actsShown: string[];
  actId: string | null;
  gameIntro: GameIntroState;
  roundStartedAt: number | null;
  events: StatEvent[];
  adjustments: Adjustment[];
  /** Director's Cut: stable ids of every question/challenge genuinely reached (Night in Numbers). */
  challenges?: string[];
  checkpoints: Checkpoint[];
  /** Lineup id whose scheduled leaderboard reveal is due (host prompted; can skip). */
  leaderboardDue: string | null;
  leaderboardDone: string[];
  intermission: { reason: string | null; startedAt: number | null; totalMs: number };
  awards: AwardsState | null;
  finale: FinaleState | null;
  creditsAt: number | null;
  /** Replay counter for the round-winner celebration (visual only). */
  roundReplayAt: number | null;
  seq: number;
  /** Phase 3.3 DECLASSIFIED: host-paced step (0 = title, 1..n = dossiers, n+1 = the secret totals). */
  declassified?: { step: number; at: number; startedAt: number } | null;
}

export function emptyProduction(now = 0): ProductionState {
  return {
    showStartedAt: null,
    phaseAt: now,
    hostEntranceAt: null,
    introIndex: 0,
    introAt: now,
    introduced: [],
    introsDone: false,
    ceremony: null,
    actsShown: [],
    actId: null,
    gameIntro: { stage: 'title', at: now, demoStep: 0, demoAt: now },
    roundStartedAt: null,
    events: [],
    adjustments: [],
    checkpoints: [],
    leaderboardDue: null,
    leaderboardDone: [],
    intermission: { reason: null, startedAt: null, totalMs: 0 },
    awards: null,
    finale: null,
    creditsAt: null,
    roundReplayAt: null,
    seq: 0,
  };
}

/** Owner media slots (content/show/whole-show.json → media). */
export interface ShowMediaConfig {
  openingTrailer: string | null;
  hostEntrance: string | null;
  hostEntranceInTrailer: boolean;
  contestantIntros: Record<string, string>;
  finaleTrailer: string | null;
  hostPortrait: string | null;
  /** Phase 2.1: per-person introduction cue sheets, keyed by roster id and "host". */
  introCues?: Record<string, IntroCueSheet>;
  /** Optional show logo artwork (the app renders its own wordmark when absent). */
  logo?: string | null;
  /** 12 Dec: the Grand Finale narrations (intro, third place and champion per contestant) + their cue sheets. */
  finaleNarration?: import('./finale').FinaleNarrationConfig;
}

export type ShowMediaSlot = 'openingTrailer' | 'hostEntrance' | 'introduce-alise' | 'introduce-keisha' | 'introduce-keira' | 'finaleTrailer' | 'hostPortrait';

export interface ShowMediaStatus {
  slot: string;
  label: string;
  src: string | null;
  exists: boolean;
  bytes: number;
}

/** What the TV needs for one owner media slot: the file, and whether it's actually on the laptop. */
export interface MediaRefView {
  src: string | null;
  exists: boolean;
}
