/**
 * Tiny store: the ceremony scene publishes where its narration is (from the
 * audio clock); the audio director picks the matching music bed. Keeps
 * music choices declarative in chooseBed while the timing follows the
 * actual playback position.
 */
export interface CeremonyStageState {
  instance: number;
  stage: string;
  host: boolean;
}

let current: CeremonyStageState | null = null;
const listeners = new Set<() => void>();

export function setCeremonyStage(s: CeremonyStageState | null) {
  if (s?.instance === current?.instance && s?.stage === current?.stage && s?.host === current?.host) return;
  current = s;
  for (const l of listeners) l();
}

export const getCeremonyStage = () => current;

export function subscribeCeremonyStage(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
