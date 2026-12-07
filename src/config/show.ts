/**
 * Show-wide configuration: running order and contestant rules.
 * The running order may change – edit it here.
 */
export interface LineupEntry {
  /** Stable id. Implemented games have a matching engine + client module. */
  id: string;
  title: string;
  /** Display number ("1", "6A"…). Lineup positions are array indexes; this is what people see. */
  code: string;
}

export const SHOW_CONFIG = {
  contestantCount: 3,
  maxNameLength: 16,
  /** Leaderboard timing is a deferred decision: keep running totals off the TV for now. */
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
    { id: 'final-gamble', title: 'The Final Gamble', code: '9' },
  ] satisfies LineupEntry[],
} as const;
