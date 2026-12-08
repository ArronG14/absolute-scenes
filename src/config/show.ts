/**
 * Show-wide configuration: running order, acts, contestant roster.
 * The running order may change – edit it here.
 */
export interface LineupEntry {
  /** Stable id. Implemented games have a matching engine + client module. */
  id: string;
  title: string;
  /** Display number ("1", "6A"…). Lineup positions are array indexes; this is what people see. */
  code: string;
}

export interface RosterEntry {
  /** Stable identity: scoring, rule ownership, specialist subjects and stats key on this, never the display name. */
  id: string;
  /** Actual name (private once a nickname is chosen; used for the prerecorded announcer audio). */
  name: string;
}

export interface ActConfig {
  id: string;
  numeral: string;
  title: string;
  subtitle: string;
  /** Lineup ids in this act (the act title plays before its first game). */
  games: string[];
}

export const SHOW_CONFIG = {
  /** Phase 2 §1.1: a preset roster. Each contestant claims their own identity on their phone. */
  roster: [
    { id: 'alise', name: 'Alise' },
    { id: 'keisha', name: 'Keisha' },
    { id: 'keira', name: 'Keira' },
  ] satisfies RosterEntry[],
  contestantCount: 3,
  /** Preferred display name / nickname. */
  maxNameLength: 16,
  maxQuoteLength: 140,
  /** Cumulative totals never sit on the TV; they only appear inside host-triggered reveals. */
  showRunningTotalsOnTv: false,
  lineup: [
    { id: 'big-fat-quiz', title: 'The Big Fat Quiz of 2026', code: '1' },
    { id: 'bullshit-or-britain', title: 'Bullshit or Britain', code: '2' },
    { id: 'out-of-order', title: 'Out of Order', code: '3' },
    { id: 'shot-in-the-dark', title: 'A Shot in the Dark', code: '4' },
    { id: 'the-connection', title: 'The Connection', code: '5' },
    // Jeopardy is cancelled and replaced by two separate music games (06A, 06B).
    { id: 'name-that-tune', title: 'Name That Tune', code: '6A' },
    { id: 'finish-that-lyric', title: 'Finish That Lyric', code: '6B' },
    { id: 'specialist-round', title: 'The Specialist Round', code: '7' },
    { id: 'blind-bet', title: 'The Blind Bet', code: '8' },
    // Game 09 — Back Chat (Phase 3.1, docs/15-phase-3-1.md).
    { id: 'back-chat', title: 'Back Chat', code: '9' },
  ] satisfies LineupEntry[],
  /** Phase 2 §3: three on-screen acts. Subtitles are creative copy (delegated). */
  acts: [
    { id: 'act1', numeral: 'I', title: 'Act One', subtitle: 'Questionable Beginnings', games: ['big-fat-quiz', 'bullshit-or-britain', 'out-of-order'] },
    { id: 'act2', numeral: 'II', title: 'Act Two', subtitle: 'Things Get Personal', games: ['shot-in-the-dark', 'the-connection', 'name-that-tune', 'finish-that-lyric'] },
    { id: 'act3', numeral: 'III', title: 'Act Three', subtitle: 'No Way Back', games: ['specialist-round', 'blind-bet', 'back-chat'] },
  ] satisfies ActConfig[],
  /**
   * Phase 2 §6: exactly two scheduled overall leaderboard reveals, after these games' round-end workflow.
   * A disabled game hands its leaderboard to the previous enabled game (06B off → after 06A).
   */
  leaderboardAfter: ['out-of-order', 'finish-that-lyric'],
} as const;

export const actOf = (gameId: string) => SHOW_CONFIG.acts.find((a) => (a.games as readonly string[]).includes(gameId)) ?? null;
