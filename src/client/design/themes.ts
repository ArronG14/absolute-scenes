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
  // Game 02: red-top tabloid
  'bullshit-or-britain': {
    bg: '#f5ecd7',
    surface: '#fffaf0',
    accent: '#c32626',
    accent2: '#c32626',
    accent3: '#211c18',
  },
  // Game 03: scrapbook timeline cards
  'out-of-order': {
    bg: '#f4ead6',
    surface: '#fffaf0',
    accent: '#e8b62d',
    accent2: '#7f9bc8',
    accent3: '#e98158',
  },
  // Game 07: Mastermind-style spotlight on dark ink
  'specialist-round': {
    bg: '#121320',
    surface: '#f5ecd7',
    accent: '#f5b900',
    accent2: '#f5b900',
    accent3: '#e8513a',
  },
  // Game 05: detective evidence board on navy
  'the-connection': {
    bg: '#18263d',
    surface: '#f5ecd7',
    accent: '#f5b900',
    accent2: '#f5b900',
    accent3: '#c8372d',
  },
  // Game 06A: Saturday-night music show on cream
  'name-that-tune': {
    bg: '#f5ecd7',
    surface: '#fffaf0',
    accent: '#ff4f8b',
    accent2: '#2f4fd8',
    accent3: '#f5b700',
  },
  // Game 06B: theatrical lyric stage (ink-blue stage, cream panels, hot pink)
  'finish-that-lyric': {
    bg: '#1d2340',
    surface: '#f5ecd7',
    accent: '#ff4f8b',
    accent2: '#f5b700',
    accent3: '#36c28a',
  },
  // Game 08: high-stakes purple and gold
  'blind-bet': {
    bg: '#29183e',
    surface: '#f5ecd7',
    accent: '#f7cd68',
    accent2: '#f7cd68',
    accent3: '#e23b2e',
  },
  // Outlasted: survival show (charcoal, bone, survival orange)
  outlasted: {
    bg: '#121417',
    surface: '#efe6d2',
    accent: '#ff6a13',
    accent2: '#2fbf71',
    accent3: '#e23b2e',
  },
  // Perfect Timing: retro timing board (charcoal, signal orange, LCD yellow)
  'perfect-timing': {
    bg: '#15171c',
    surface: '#f5ecd7',
    accent: '#ffd23f',
    accent2: '#ff5a1f',
    accent3: '#e8352c',
  },
  // Game 04: carnival target on deep green
  'shot-in-the-dark': {
    bg: '#193b34',
    surface: '#f5ecd7',
    accent: '#f5b900',
    accent2: '#f5b900',
    accent3: '#d94c36',
  },
};

/** Game 02 tabloid palette. */
export const TABLOID = { red: '#c32626', paper: '#f5ecd7', ink: '#211c18', white: '#ffffff' } as const;
/** Game 03 card palette (one colour per event card). */
export const CARD_COLOURS = ['#e98158', '#e8b62d', '#7f9bc8', '#7cb99a', '#bd8ac4'] as const;
/** Game 07 spotlight palette. */
export const SPOT = { bg: '#121320', bgDeep: '#0b0c15', cream: '#f5ecd7', gold: '#f5b900', correct: '#18a35e', incorrect: '#e23b2e', pass: '#f0a500' } as const;
/** Game 05 evidence-board palette. */
export const EVIDENCE = { navy: '#18263d', navyLight: '#22344f', cream: '#f5ecd7', mustard: '#f5b900', ink: '#211c18', frost: '#bde9f5', string: '#c8372d' } as const;
/** Game 08 high-stakes palette (approved: purple #29183E, gold #F7CD68, cream #F5ECD7). */
export const BET = { purple: '#29183e', purpleDeep: '#1b0f2a', purpleLight: '#3d2659', gold: '#f7cd68', cream: '#f5ecd7', ink: '#120a1c', win: '#1fa463', lose: '#e23b2e' } as const;
/** Games 06A/06B music-show palette. */
export const MUSIC = { cream: '#f5ecd7', paper: '#fffaf0', pink: '#ff4f8b', blue: '#2f4fd8', yellow: '#f5b700', mint: '#36c28a', orange: '#ff8a1f', stage: '#1d2340', stageDeep: '#121630', ink: '#1a1714' } as const;
/** Game 04 carnival palette. */
export const CARNIVAL = { green: '#193b34', greenDeep: '#122b26', gold: '#f5b900', cream: '#f5ecd7', vermilion: '#d94c36' } as const;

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
