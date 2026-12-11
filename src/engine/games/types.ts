/**
 * Contract between the show engine and an individual game module.
 * Games own their state shape and lifecycle; the show engine only routes
 * actions, ticks timers, keeps the points ledger and builds per-viewer views.
 */
export type Viewer = { role: 'host' } | { role: 'tv' } | { role: 'player'; contestantId: string };

export interface GameContext {
  now: number;
  gameId: string;
  contestantIds: string[];
  /** Idempotent: returns false (and does nothing) if `key` was already awarded. */
  award(key: string, contestantId: string, points: number, reason: string): boolean;
  /**
   * Records a genuine statistic (Phase 2 §10) — a graded answer, pass, steal
   * or accepted buzz — exactly once per key. Main contestants only (the guest
   * is ignored). Undone together with the host action that recorded it.
   */
  track(key: string, contestantId: string, kind: 'correct' | 'incorrect' | 'pass' | 'steal' | 'buzz'): boolean;
  /**
   * Phase 3.1: a championship-only adjustment (never round scores, winners or rule privileges),
   * exactly once per key. Undone together with the host action that made it. Used by Back Chat bets.
   */
  adjust(key: string, contestantId: string, amount: number, reason: string): boolean;
  /**
   * Perfect Timing: a bonus House Rule privilege earned INSIDE a round (independent of the
   * round winner's), exactly once per key. Uses the ordinary privilege flow (write, approve,
   * replace, decline, defer). Never undone by an undo — grant it from a non-undoable action.
   */
  grantRule(key: string, contestantId: string, label: string): boolean;
  /** Phase 3.1: the show's random source (seedable in tests). */
  random(): number;
  /** Display name for host-facing labels (e.g. undo descriptions). */
  nameOf(contestantId: string): string;
  /** Session profiles (identity + colour), in join order. */
  contestants: { id: string; name: string; colour: string }[];
  /** True while the isolated rehearsal state is active (use dummy/private-safe content). */
  rehearsal: boolean;
}

export interface HostActionResult {
  /**
   * When set, this host action can be undone (restoring the game state and
   * removing any ledger entries it created) until anything else changes.
   */
  undoLabel?: string;
}

export interface PlayerActionResult {
  /** True when nothing other devices see has changed (e.g. a typing draft). */
  silent?: boolean;
  /**
   * True when only the host and the acting contestant may learn that anything
   * happened (e.g. a private bid lock): the change is broadcast to them alone.
   */
  privateToActor?: boolean;
}

export interface GameModule<S = unknown> {
  id: string;
  create(ctx: GameContext): S;
  host(state: S, action: { type: string; [k: string]: unknown }, ctx: GameContext): HostActionResult | void;
  player(
    state: S,
    contestantId: string,
    action: { type: string; [k: string]: unknown },
    ctx: GameContext,
  ): PlayerActionResult | void;
  /** Applies time-based transitions. Returns true if state changed. */
  tick(state: S, ctx: GameContext): boolean;
  isComplete(state: S): boolean;
  /**
   * True while something is live that a TV takeover must not cover or a pause
   * must not freeze (an open question, a running clock, music playing). Rule
   * breaks etc. are recorded at once but shown at the next non-live moment.
   */
  live?: (state: S, now: number) => boolean;
  /** Host actions that may only run while nothing is shown over the game on the TV (Perfect Timing reveals). */
  needsClearTv?: (action: { type: string; [k: string]: unknown }) => boolean;
  /**
   * Final amendment §5: a host action that is the Host PLAYING (his own timing input), not running the game.
   * It gets a contestant's guards (pause / freeze / held moment) — a held announcement never swallows his tap.
   */
  isPlayAction?: (action: { type: string; [k: string]: unknown }) => boolean;
  /** True while the game is at a point where its bonus House Rule may be written (Perfect Timing). */
  ruleWindow?: (state: S) => boolean;
  /** Round participants outside the championship (Game 07 guest) with their round score. */
  roundExtras?: (state: S) => { id: string; name: string; colour: string; score: number; guest: true }[];
  /** Music media this game plays (paths under /media), for TV preload and readiness checks. */
  media?: () => { id: string; src: string; placeholder: boolean }[];
  /** Builds the view for one viewer. MUST strip anything that viewer may not see yet. */
  view(state: S, viewer: Viewer, ctx: GameContext): unknown;
}

export type GameRegistry = Record<string, GameModule<any>>;
