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
}

export interface PlayerActionResult {
  /** True when nothing other devices see has changed (e.g. a typing draft). */
  silent?: boolean;
}

export interface GameModule<S = unknown> {
  id: string;
  create(ctx: GameContext): S;
  host(state: S, action: { type: string; [k: string]: unknown }, ctx: GameContext): void;
  player(
    state: S,
    contestantId: string,
    action: { type: string; [k: string]: unknown },
    ctx: GameContext,
  ): PlayerActionResult | void;
  /** Applies time-based transitions. Returns true if state changed. */
  tick(state: S, ctx: GameContext): boolean;
  isComplete(state: S): boolean;
  /** Builds the view for one viewer. MUST strip anything that viewer may not see yet. */
  view(state: S, viewer: Viewer, ctx: GameContext): unknown;
}

export type GameRegistry = Record<string, GameModule<any>>;
