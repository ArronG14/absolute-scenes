/** Content schema for Perfect Timing (content/games/10-perfect-timing.json). No questions: settings only. */
export interface PtContent {
  gameTitle: string;
  settings: {
    /** Fastest Finger: the fastest valid reaction scores this (ties all score it). */
    reactionPoints: number;
    /** GO arrives a random 5–10 s after the phones turn red (server-chosen, persisted). */
    reactionMinDelayMs: number;
    reactionMaxDelayMs: number;
    /** The three introductory targets, in seconds (1, 2, 3). */
    introTargets: number[];
    /** Introductory challenges are worth this to the closest. */
    introPoints: number;
    /** Act II: chosen targets are between these (seconds, up to two decimals). */
    targetMin: number;
    targetMax: number;
    /** Pre-filled on the host panel (the Host can change it before locking). */
    hostDefaultTarget: number;
    /**
     * Final amendment §5 (Beat the Host): the Host plays every main challenge as a benchmark; each contestant
     * strictly better than his VALID result earns this on top (never against a missing/invalid Host result).
     */
    beatHostPoints: number;
    /** How long each challenge's target announcement plays before the stopwatches unlock. */
    announceMs: { first: number; intro: number; contestant: number; host: number };
  };
}

export function validatePtContent(c: PtContent): string[] {
  const e: string[] = [];
  const s = c?.settings;
  if (!s) return ['settings missing'];
  if (!(Number.isInteger(s.reactionPoints) && s.reactionPoints > 0)) e.push('settings.reactionPoints must be a positive whole number');
  if (!(s.reactionMinDelayMs >= 5000)) e.push('settings.reactionMinDelayMs must be at least 5000 (the agreed minimum wait)');
  if (!(s.reactionMaxDelayMs >= s.reactionMinDelayMs)) e.push('settings.reactionMaxDelayMs must be ≥ the minimum');
  if (!Array.isArray(s.introTargets) || s.introTargets.length !== 3 || s.introTargets.some((t) => !(t > 0))) e.push('settings.introTargets must be three positive targets');
  if (!(Number.isInteger(s.introPoints) && s.introPoints > 0)) e.push('settings.introPoints must be a positive whole number');
  if (!(s.targetMin > 0 && s.targetMax > s.targetMin)) e.push('settings.targetMin/targetMax invalid');
  if (!(s.hostDefaultTarget >= s.targetMin && s.hostDefaultTarget <= s.targetMax)) e.push('settings.hostDefaultTarget must be within the target range');
  if (!(Number.isInteger(s.beatHostPoints) && s.beatHostPoints > 0)) e.push('settings.beatHostPoints must be a positive whole number');
  const a = s.announceMs;
  if (!a || [a.first, a.intro, a.contestant, a.host].some((x) => !(x >= 0))) e.push('settings.announceMs missing');
  return e;
}
