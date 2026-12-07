/** Shared motion vocabulary so every screen moves with the same personality. */
export const spring = {
  pop: { type: 'spring', stiffness: 520, damping: 22 } as const,
  slam: { type: 'spring', stiffness: 700, damping: 26, mass: 1.1 } as const,
  soft: { type: 'spring', stiffness: 220, damping: 26 } as const,
};

export const ease = {
  out: [0.22, 1, 0.36, 1] as const,
};

/** Only animate one-off events that happened recently (so reconnects don't replay them). */
export function isRecent(eventAt: number | null | undefined, serverNow: number, windowMs = 2500): boolean {
  return !!eventAt && serverNow - eventAt < windowMs;
}
