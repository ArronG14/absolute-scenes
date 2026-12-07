/**
 * Show-wide configuration: running order and contestant rules.
 * The running order may change – edit it here.
 */
export interface LineupEntry {
  /** Stable id. Implemented games have a matching engine + client module. */
  id: string;
  title: string;
}

export const SHOW_CONFIG = {
  contestantCount: 3,
  maxNameLength: 16,
  /** Leaderboard timing is a deferred decision: keep running totals off the TV for now. */
  showRunningTotalsOnTv: false,
  lineup: [
    { id: 'big-fat-quiz', title: 'The Big Fat Quiz of 2026' },
    { id: 'bullshit-or-britain', title: 'Bullshit or Britain' },
    { id: 'before-or-after', title: 'Before or After' },
    { id: 'shot-in-the-dark', title: 'A Shot in the Dark' },
    { id: 'the-connection', title: 'The Connection' },
    { id: 'jeopardy', title: 'Jeopardy' },
    { id: 'specialist-round', title: 'The Specialist Round' },
    { id: 'blind-bet', title: 'The Blind Bet' },
    { id: 'final-gamble', title: 'The Final Gamble' },
  ] satisfies LineupEntry[],
} as const;
