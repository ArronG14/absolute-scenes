/**
 * Outlasted answer matching: does a contestant's answer say the same thing as the Host's?
 *
 * Deliberately conservative (the Host's one-tap SAFE/OUT toggle is the backstop):
 *  1. normalise — case, accents, apostrophes, punctuation, "&" = "and", spaces, a leading "the",
 *     the category's ignorable words ("Chris", "line", "ocean"), simple plurals;
 *  2. resolve to the category's canonical answer through its aliases (Maccies → McDonald's,
 *     Kim Kardashian → Kim, Mel B → Scary Spice);
 *  3. only then allow an obvious typo: one edit for 5–8 letters, two for 9+, and only when it
 *     points at exactly one known answer (Choclate → Chocolate; Kendall ≠ Kylie, Mel B ≠ Mel C).
 * No external services, no semantic guessing.
 */
import type { OlCategory } from './content';

const STRIP_MARKS = /[̀-ͯ]/g;

function singular(w: string): string {
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (w.endsWith('oes')) return w.slice(0, -2);
  if (w.endsWith('ss') || w.endsWith('us') || w.endsWith('is')) return w;
  if (w.endsWith('s')) return w.slice(0, -1);
  return w;
}

/** Comparable form of an answer ('' = nothing left, e.g. only ignorable words). */
export function normalise(raw: string, strip: string[] = []): string {
  const ignore = new Set(strip.map((w) => w.toLowerCase()));
  const words = raw
    .normalize('NFD')
    .replace(STRIP_MARKS, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’‘`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words[0] === 'the' && words.length > 1) words.shift();
  return words
    .filter((w) => !ignore.has(w))
    .map(singular)
    .join(' ');
}

/** Damerau–Levenshtein (optimal string alignment) distance. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** Typos tolerated for a word of this length (none for short words: Mars ≠ Mark). */
const allowance = (len: number) => (len >= 9 ? 2 : len >= 5 ? 1 : 0);

export interface Resolved {
  /** Canonical answer when recognised, else 'raw:<normalised>'. */
  key: string;
  /** Recognised as one of the category's known answers. */
  known: boolean;
  /** Display name of the recognised answer. */
  canonical: string | null;
}

export function resolve(cat: Pick<OlCategory, 'answers' | 'strip'>, raw: string): Resolved {
  const n = normalise(raw, cat.strip);
  const table: { form: string; canonical: string }[] = [];
  for (const a of cat.answers) for (const f of [a.answer, ...a.aliases]) table.push({ form: normalise(f, cat.strip), canonical: a.answer });
  const exact = table.find((t) => t.form && t.form === n);
  if (exact) return { key: `c:${exact.canonical}`, known: true, canonical: exact.canonical };
  const allow = allowance(n.length);
  if (allow > 0) {
    let best = Infinity;
    let hits = new Set<string>();
    for (const t of table) {
      if (!t.form) continue;
      const dist = editDistance(n, t.form);
      if (dist > allow || dist > best) continue;
      if (dist < best) hits = new Set();
      best = dist;
      hits.add(t.canonical);
    }
    if (hits.size === 1) {
      const canonical = [...hits][0];
      return { key: `c:${canonical}`, known: true, canonical };
    }
  }
  return { key: `raw:${n}`, known: false, canonical: null };
}

/** True when the two answers say the same thing in this category. */
export function sameAnswer(cat: Pick<OlCategory, 'answers' | 'strip'>, a: string, b: string): boolean {
  const ra = resolve(cat, a);
  const rb = resolve(cat, b);
  if (ra.key === rb.key) return true;
  if (ra.known || rb.known) return false;
  // Two answers the list doesn't know: equal, or an obvious typo of each other.
  const x = ra.key.slice(4);
  const y = rb.key.slice(4);
  if (!x || !y) return false;
  return editDistance(x, y) <= allowance(Math.min(x.length, y.length));
}

/** Something left to compare once ignorable words are removed ("Chris" alone is not an answer to "a celebrity called Chris"). */
export const isAnswer = (cat: Pick<OlCategory, 'strip'>, raw: string) => normalise(raw, cat.strip).length > 0;
