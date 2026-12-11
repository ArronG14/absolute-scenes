/**
 * Contestant colour palette. Each colour carries the ink colour that keeps
 * text legible on top of it (checked for >= 4.5:1 contrast in palette.test.ts).
 *
 * Final amendment (11 Dec, docs/28-final-production-amendments.md §2): a curated
 * twelve. Ids from the original eight are kept (saved profiles still resolve);
 * Tomato is now a true scarlet so it can't be mistaken for the Host's orange.
 */
export interface ContestantColour {
  id: string;
  name: string;
  hex: string;
  /** Text colour to use on top of `hex`. */
  ink: string;
}

/**
 * The Host's colour: the exact orange Outlasted has always given him (OL.orange, #ff6a13).
 * Reserved — never offered to a contestant (the engine refuses it too).
 */
export const HOST_COLOUR: ContestantColour = { id: 'host', name: 'Host Orange', hex: '#FF6A13', ink: '#0B0C0F' };

/** What a contestant can pick at registration (in display order: a spectrum). */
export const CONTESTANT_COLOURS: readonly ContestantColour[] = [
  { id: 'tomato', name: 'Scarlet', hex: '#D42A3A', ink: '#FFFFFF' },
  { id: 'raspberry', name: 'Raspberry', hex: '#C2185B', ink: '#FFFFFF' },
  { id: 'bubblegum', name: 'Bubblegum', hex: '#FF8FC0', ink: '#1A1714' },
  { id: 'sunflower', name: 'Sunflower', hex: '#F5B700', ink: '#1A1714' },
  { id: 'lime', name: 'Electric Lime', hex: '#A6D60F', ink: '#1A1714' },
  { id: 'mint', name: 'Mint', hex: '#36C28A', ink: '#1A1714' },
  { id: 'teal', name: 'Deep Teal', hex: '#0B7A7A', ink: '#FFFFFF' },
  { id: 'sky', name: 'Sky', hex: '#3DB4F2', ink: '#1A1714' },
  { id: 'cobalt', name: 'Cobalt', hex: '#2F4FD8', ink: '#FFFFFF' },
  { id: 'violet', name: 'Ultraviolet', hex: '#7048F0', ink: '#FFFFFF' },
  { id: 'plum', name: 'Plum', hex: '#7E2F7A', ink: '#FFFFFF' },
  { id: 'lavender', name: 'Lavender', hex: '#C9A7FF', ink: '#1A1714' },
];

/** Retired from the picker but still resolvable for older saved profiles. */
const LEGACY_COLOURS: readonly ContestantColour[] = [{ id: 'tangerine', name: 'Tangerine', hex: '#FF8A1F', ink: '#1A1714' }];

export function colourById(id: string | undefined | null): ContestantColour {
  if (id === HOST_COLOUR.id) return HOST_COLOUR;
  return CONTESTANT_COLOURS.find((c) => c.id === id) ?? LEGACY_COLOURS.find((c) => c.id === id) ?? CONTESTANT_COLOURS[0];
}
