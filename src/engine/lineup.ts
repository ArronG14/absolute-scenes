/**
 * Phase 3.1: which lineup entries are in this show. A game can be switched off
 * by configuration (whole-show.json → disabledGames; default 06B) without
 * deleting its code, content or tests. Disabled games are stepped over
 * silently, never offered in navigation or act cards, and hand any scheduled
 * leaderboard to the nearest enabled game before them.
 */
import { SHOW_CONFIG } from '../config/show';
import type { WholeShowConfig } from '../shared/social';

const LINEUP = SHOW_CONFIG.lineup;

export const disabledGames = (whole: Pick<WholeShowConfig, 'disabledGames'> | undefined): string[] => whole?.disabledGames ?? [];

/** First index at or after `from` that isn't switched off. */
export function skipDisabled(whole: WholeShowConfig | undefined, from: number): number {
  const off = disabledGames(whole);
  let i = from;
  while (i < LINEUP.length && off.includes(LINEUP[i].id)) i += 1;
  return i;
}

/** The scheduled leaderboards for this show (06B off → the second one follows 06A). */
export function leaderboardGames(whole: WholeShowConfig | undefined): string[] {
  const off = disabledGames(whole);
  return (SHOW_CONFIG.leaderboardAfter as readonly string[]).map((id) => {
    let i = LINEUP.findIndex((g) => g.id === id);
    while (i > 0 && off.includes(LINEUP[i].id)) i -= 1;
    return LINEUP[i]?.id ?? id;
  });
}

/** Act cards list only the games actually in this show. */
export const actGames = (whole: WholeShowConfig | undefined, games: readonly string[]) => games.filter((g) => !disabledGames(whole).includes(g));

/**
 * Production amendment (10 Dec 2026): games that need a secure page on the phones (Back Chat's microphone).
 * Only while one of them is enabled does the join QR point at the HTTPS port; otherwise phones and the
 * iPad join over plain http on the local network and no certificate is needed. The HTTPS server itself
 * keeps running either way (server/index.ts), ready for re-enabling Back Chat.
 */
export const SECURE_CONTEXT_GAMES = ['back-chat'];
export const needsSecureContext = (whole: WholeShowConfig | undefined) => SECURE_CONTEXT_GAMES.some((g) => !disabledGames(whole).includes(g));
