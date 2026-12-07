/**
 * Progressive word-by-word reveal, expressed as a deterministic timeline so
 * every device computes the same visible word count from the server clock.
 *
 * While running: visible = base + 1 + floor((now - startedAt) / msPerWord), capped.
 * Paused/frozen: visible = base.
 */
export interface RevealTimeline {
  totalWords: number;
  msPerWord: number;
  /** Words already visible when the current run started (or when paused). */
  base: number;
  /** Server time the current run started; null when paused/frozen. */
  startedAt: number | null;
}

export function splitWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

export function createReveal(text: string, msPerWord: number): RevealTimeline {
  return { totalWords: splitWords(text).length, msPerWord, base: 0, startedAt: null };
}

export function visibleWords(r: RevealTimeline, now: number): number {
  if (r.startedAt === null) return Math.min(r.base, r.totalWords);
  const elapsed = Math.max(0, now - r.startedAt);
  return Math.min(r.totalWords, r.base + 1 + Math.floor(elapsed / r.msPerWord));
}

export function startReveal(r: RevealTimeline, now: number): RevealTimeline {
  if (r.base >= r.totalWords) return { ...r, startedAt: null };
  return { ...r, startedAt: now };
}

export function freezeReveal(r: RevealTimeline, now: number): RevealTimeline {
  return { ...r, base: visibleWords(r, now), startedAt: null };
}

export function completeReveal(r: RevealTimeline): RevealTimeline {
  return { ...r, base: r.totalWords, startedAt: null };
}

/** Server time at which the full text will be visible (null if paused and incomplete). */
export function revealEndsAt(r: RevealTimeline): number | null {
  if (r.base >= r.totalWords) return r.startedAt ?? 0;
  if (r.startedAt === null) return null;
  return r.startedAt + (r.totalWords - r.base - 1) * r.msPerWord;
}

export function isRevealComplete(r: RevealTimeline, now: number): boolean {
  return visibleWords(r, now) >= r.totalWords;
}
