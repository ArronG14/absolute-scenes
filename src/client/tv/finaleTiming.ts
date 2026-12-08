/**
 * Grand finale timeline (Phase 2 §8), all relative to finale.startedAt so a
 * reconnecting TV lands in the right place:
 *   retrospective (one stat at a time) → "AND IT ALL COMES DOWN TO THIS"
 *   → CLACK + instant black → 2 s absolute silence → bass impact
 *   → finale trailer (TV reports when it ends → podium, no host click).
 */
export const RETRO = {
  intro: 3200,
  perStat: 3800,
  ending: 5200,
  blackSilence: 2000,
  impactLead: 1600,
  /** Where retroMusic's climax hit sits (seconds into the file). */
  musicClimax: 80,
  total(n: number) {
    return this.intro + n * this.perStat + this.ending;
  },
  /** ms from start when the trailer begins. */
  trailerAt(n: number) {
    return this.total(n) + this.blackSilence + this.impactLead;
  },
};
