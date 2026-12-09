/** The Host's Disciplinary Powers: yellow and red cards (shared by engine, TV, host and phones). */
export type CardColour = 'yellow' | 'red';
export type CardChoice = 'shot' | 'points' | 'shots' | 'mixed';

export interface CardOption {
  id: CardChoice;
  label: string;
  shots: number;
  points: number;
}

/** The penalty menu per card (the offender chooses; never automatic). */
export const CARD_OPTIONS: Record<CardColour, CardOption[]> = {
  yellow: [
    { id: 'shot', label: '1 shot', shots: 1, points: 0 },
    { id: 'points', label: '−5 points', shots: 0, points: 5 },
  ],
  red: [
    { id: 'shots', label: '2 shots', shots: 2, points: 0 },
    { id: 'points', label: '−10 points', shots: 0, points: 10 },
    { id: 'mixed', label: '1 shot and −5 points', shots: 1, points: 5 },
  ],
};

export interface DisciplinaryCard {
  id: string;
  contestantId: string;
  colour: CardColour;
  reason: string;
  at: number;
  /** Its TV takeover (queued at the next safe checkpoint). */
  overlayId: string | null;
  /** When it went on the TV — the penalty choice opens then. */
  shownAt: number | null;
  choice: CardChoice | null;
  choiceAt: number | null;
  choiceBy: 'contestant' | 'host' | null;
  voided: boolean;
}

/** What the offender's phone gets: only their own card awaiting a choice. */
export interface PlayerCardView {
  id: string;
  colour: CardColour;
  reason: string;
  options: CardOption[];
}
