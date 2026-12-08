/**
 * Central show branding. Change the show's identity here only.
 * Never hard-code these strings elsewhere in the app.
 *
 * The final show name is PARKED (Phase 2 spec §1): "The 2026 Game Show" is
 * the configurable working title. Swap it here and every screen follows.
 */
export const brand = {
  showName: 'The 2026 Game Show',
  /** Split for the stacked wordmark on the TV. */
  showNameLines: ['The 2026', 'Game Show'],
  edition: 'Live from the living room',
  /** Working tagline (creative copy, delegated in Phase 2). */
  tagline: 'Three contestants. One host. Questionable decisions.',
  showDate: 'Saturday 12 December 2026',
  /** Shown on the contestant join screen. */
  joinPrompt: 'Scan to play',
  /** Closing credits sign-off. */
  signOff: 'See you in 2027',
} as const;

export type Brand = typeof brand;
