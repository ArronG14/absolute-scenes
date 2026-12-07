/**
 * Contestant colour palette. Each colour carries the ink colour that keeps
 * text legible on top of it (checked for >= 4.5:1 contrast).
 */
export interface ContestantColour {
  id: string;
  name: string;
  hex: string;
  /** Text colour to use on top of `hex`. */
  ink: string;
}

export const CONTESTANT_COLOURS: readonly ContestantColour[] = [
  { id: 'tomato', name: 'Tomato', hex: '#E8513A', ink: '#1A1714' },
  { id: 'cobalt', name: 'Cobalt', hex: '#2F4FD8', ink: '#FFFFFF' },
  { id: 'sunflower', name: 'Sunflower', hex: '#F5B700', ink: '#1A1714' },
  { id: 'mint', name: 'Mint', hex: '#36C28A', ink: '#1A1714' },
  { id: 'bubblegum', name: 'Bubblegum', hex: '#F78FB3', ink: '#1A1714' },
  { id: 'tangerine', name: 'Tangerine', hex: '#FF8A1F', ink: '#1A1714' },
  { id: 'teal', name: 'Teal', hex: '#0B7A7A', ink: '#FFFFFF' },
  { id: 'plum', name: 'Plum', hex: '#7E2F7A', ink: '#FFFFFF' },
];

export function colourById(id: string | undefined | null): ContestantColour {
  return CONTESTANT_COLOURS.find((c) => c.id === id) ?? CONTESTANT_COLOURS[0];
}
