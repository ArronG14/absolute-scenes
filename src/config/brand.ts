/**
 * Central show branding (Phase 2.1). Change the show's identity here only —
 * never hard-code these strings elsewhere in the app.
 *
 * Official title locked 8 Dec 2026: "The Big Fam Quiz of the Year 2026",
 * short "The Big Fam Quiz", abbreviation "BFQOTY 26". The logo is drawn
 * natively by src/client/components/ShowLogo.tsx from `logo` below.
 */
export const brand = {
  showName: 'The Big Fam Quiz of the Year 2026',
  shortName: 'The Big Fam Quiz',
  abbreviation: 'BFQOTY 26',
  /** Logo lock-up pieces (ShowLogo). */
  logo: { kicker: 'The', top: 'Big Fam', main: 'Quiz', ribbon: 'of the Year', year: '2026' },
  /** Two-line text fallback for places that can't fit the lock-up. */
  showNameLines: ['The Big Fam Quiz', 'of the Year 2026'],
  edition: 'Live from the living room',
  /** Tagline (creative copy, delegated). */
  tagline: 'Three contestants. One host. Questionable decisions.',
  showDate: 'Saturday 12 December 2026',
  /** Breaking News desk name. */
  newsDesk: 'Big Fam News',
  /** Awards ceremony name. */
  awardsName: 'The Big Fam Quiz Awards',
  /** Shown on the contestant join screen. */
  joinPrompt: 'Scan to play',
  /** Closing credits sign-off. */
  signOff: 'See you in 2027',
} as const;

export type Brand = typeof brand;
