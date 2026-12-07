/**
 * Central show branding. Change the show's identity here only.
 * Never hard-code these strings elsewhere in the app.
 */
export const brand = {
  showName: 'Questionable Behaviour',
  /** Split for the stacked wordmark on the TV. */
  showNameLines: ['Questionable', 'Behaviour'],
  edition: 'The 2026 Edition',
  /** PLACEHOLDER tagline – replace when final copy is agreed. */
  tagline: 'Nine games. Three contestants. Questionable decisions.',
  showDate: 'Saturday 12 December 2026',
  /** Shown on the contestant join screen. */
  joinPrompt: 'Scan to play',
} as const;

export type Brand = typeof brand;
