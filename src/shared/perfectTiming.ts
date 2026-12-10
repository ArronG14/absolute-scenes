/**
 * Perfect Timing (docs/games/10-perfect-timing.md) — pure helpers shared by the
 * engine and the clients: target parsing, points, display precision and the
 * results-reveal timelines (the server uses the same durations to keep the
 * game "live" while a reveal plays, so nothing covers it).
 *
 * All comparisons are integer milliseconds. Targets are held in hundredths of
 * a second (26.59 s = 2659) so the chosen value stays exact.
 */
export const PT_ID = 'perfect-timing';

/** Reaction: the phone stays red at least this long after it first shows the waiting state. */
export const PT_MIN_RED_MS = 5000;
/** Upper bound for any measurement a phone may submit (sanity, not a game rule). */
export const PT_MAX_MS = 10 * 60_000;

export type ParsedTarget = { ok: true; hundredths: number } | { ok: false; error: string };

/** "26.59" / "7" / "12,5" / 12.25 → hundredths, within [min, max] seconds, at most two decimals. */
export function parseTarget(raw: unknown, min = 1, max = 30): ParsedTarget {
  const s = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim().replace(',', '.') : '';
  if (!s) return { ok: false, error: 'Enter a number of seconds' };
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(s)) return { ok: false, error: 'Use a number with up to two decimal places' };
  const [whole, frac = ''] = s.split('.');
  const hundredths = Number(whole) * 100 + Number(frac.padEnd(2, '0') || '0');
  if (hundredths < min * 100 || hundredths > max * 100) return { ok: false, error: `Choose between ${min} and ${max} seconds` };
  return { ok: true, hundredths };
}

/** Points on offer for a chosen target: the seconds, rounded UP to a whole number (12.25 s → 13). */
export const pointsFor = (hundredths: number) => Math.ceil(hundredths / 100);

/** "7" for whole seconds, otherwise two decimals ("12.25", "12.50"). */
export const formatTarget = (hundredths: number) => (hundredths % 100 === 0 ? String(hundredths / 100) : (hundredths / 100).toFixed(2));

/** Seconds with the given decimals, e.g. 9870 → "9.87". */
export const secs = (ms: number, dp = 2) => (ms / 1000).toFixed(dp);

/**
 * Display precision: two decimals unless two DIFFERENT values would look equal at two
 * decimals — then three, so the screen never implies a tie the measurements don't have.
 */
export function decimalsFor(values: number[]): 2 | 3 {
  const distinct = [...new Set(values)];
  const shown = new Set(distinct.map((v) => (v / 1000).toFixed(2)));
  return shown.size < distinct.length ? 3 : 2;
}

// ---------------------------------------------------------------- reveal timelines

/** Reaction results: a short drum roll, one lane at a time (slowest first), then the winner. */
export const REACT_REVEAL = { preMs: 1800, perLaneMs: 1400, winnerMs: 1600, tailMs: 1200 } as const;
export const reactRevealMs = (lanes: number) => REACT_REVEAL.preMs + lanes * REACT_REVEAL.perLaneMs + REACT_REVEAL.winnerMs + REACT_REVEAL.tailMs;

/**
 * Stopwatch reveal: every clock counts up together from zero. Long stretches far from the
 * target run fast; the last 2.5 s either side of the target play in REAL time (the suspense);
 * a long overshoot runs fast again. `at(t)` maps real ms since the count started → displayed ms.
 */
export interface Warp {
  /** Real ms the count takes. */
  duration: number;
  /** Displayed ms the count ends on (the last stop, or the target if everyone stopped early). */
  end: number;
  at(t: number): number;
  /** Real ms at which the display reaches `ms` (inverse of `at`). */
  when(ms: number): number;
}

export const SW_REVEAL = { preMs: 2600, windowMs: 2500, afterMs: 900, diffsMs: 1300, winnerMs: 1500, tailMs: 1500 } as const;

export function revealWarp(targetMs: number, stops: number[]): Warp {
  const end = Math.max(targetMs, ...stops, 1);
  const a = Math.max(0, targetMs - SW_REVEAL.windowMs);
  const b = Math.min(end, targetMs + SW_REVEAL.windowMs);
  const d1 = a <= 0 ? 0 : Math.min(a, Math.min(3000, Math.max(700, a * 0.12)));
  const d2 = b - a;
  const d3 = end <= b ? 0 : Math.min(end - b, Math.min(2600, Math.max(700, (end - b) * 0.15)));
  const duration = d1 + d2 + d3;
  const at = (t: number) => {
    if (t <= 0) return 0;
    if (t < d1) return (t / d1) * a;
    if (t < d1 + d2) return a + (t - d1);
    if (t < duration) return b + ((t - d1 - d2) / d3) * (end - b);
    return end;
  };
  const when = (ms: number) => {
    if (ms <= 0) return 0;
    if (ms <= a) return d1 === 0 ? 0 : (ms / a) * d1;
    if (ms <= b) return d1 + (ms - a);
    if (ms <= end) return d1 + d2 + (d3 === 0 ? 0 : ((ms - b) / (end - b)) * d3);
    return duration;
  };
  return { duration, end, at, when };
}

/** Whole stopwatch reveal (pre-roll → count → differences → winner) in ms. */
export const swRevealMs = (targetMs: number, stops: number[]) =>
  SW_REVEAL.preMs + revealWarp(targetMs, stops).duration + SW_REVEAL.afterMs + SW_REVEAL.diffsMs + SW_REVEAL.winnerMs + SW_REVEAL.tailMs;
