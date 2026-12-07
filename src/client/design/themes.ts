import type { CSSProperties } from 'react';

/**
 * Per-game visual themes. Each game overrides the --theme-* slots so it gets
 * its own personality while sharing type, outlines, shadows and motion.
 * Add a new game's theme here, keyed by its lineup id.
 */
export interface GameTheme {
  bg: string;
  surface: string;
  accent: string;
  accent2: string;
  accent3: string;
}

export const SHOW_THEME: GameTheme = {
  bg: 'var(--cream)',
  surface: 'var(--paper)',
  accent: 'var(--sunflower)',
  accent2: 'var(--cobalt)',
  accent3: 'var(--tomato)',
};

export const GAME_THEMES: Record<string, GameTheme> = {
  'big-fat-quiz': {
    bg: 'var(--cream)',
    surface: 'var(--paper)',
    accent: 'var(--sunflower)',
    accent2: 'var(--cobalt)',
    accent3: 'var(--tomato)',
  },
};

export function themeStyle(gameId: string | null | undefined): CSSProperties {
  const t = (gameId && GAME_THEMES[gameId]) || SHOW_THEME;
  return {
    ['--theme-bg' as string]: t.bg,
    ['--theme-surface' as string]: t.surface,
    ['--theme-accent' as string]: t.accent,
    ['--theme-accent-2' as string]: t.accent2,
    ['--theme-accent-3' as string]: t.accent3,
  };
}

/** Game 01 stage colours (stage intro takeovers and tags). */
export const BFQ_STAGE_COLOURS: Record<string, { bg: string; ink: string }> = {
  fastestFinger: { bg: 'var(--tomato)', ink: 'var(--ink)' },
  typed: { bg: 'var(--cobalt)', ink: '#fff' },
  multipleChoice: { bg: 'var(--mint)', ink: 'var(--ink)' },
  trueFalse: { bg: 'var(--sunflower)', ink: 'var(--ink)' },
};
