/**
 * Phase 3 — The Chaos Expansion (docs/14-phase-3.md, Phase 2 spec §15):
 * contestant accusations with host verdicts, the Host's Bounty, the
 * Wheel of Chaos and its collectible powers. Lives in
 * ShowState.social.chaos. Championship points only ever move through
 * production.adjustments (never the game ledger, round scores or winners).
 */

export type PowerKind = 'immunity' | 'partners' | 'aboveLaw' | 'snitches' | 'executive' | 'silence' | 'framed';

/** Every power that has ever existed (saved shows may hold any of them; their behaviour is kept). */
export const POWER_KINDS: PowerKind[] = ['immunity', 'partners', 'aboveLaw', 'snitches', 'executive', 'silence', 'framed'];

/**
 * Production acceptance, 10 Dec: the wheel's enabled pool, in wheel/demo order, with its odds in percent
 * (total 100). Above the Law is switched off (0 %: never newly awarded, no demo, no wheel slice; tokens
 * already won keep working). Executive Order is rare. The server picks with these weights and the wheels
 * draw each slice in proportion, so the picture matches the real odds.
 */
export const WHEEL_ODDS: { kind: PowerKind; percent: number }[] = [
  { kind: 'immunity', percent: 19 },
  { kind: 'partners', percent: 19 },
  { kind: 'snitches', percent: 19 },
  { kind: 'executive', percent: 5 },
  { kind: 'silence', percent: 19 },
  { kind: 'framed', percent: 19 },
];
export const WHEEL_POWERS: PowerKind[] = WHEEL_ODDS.map((o) => o.kind);

/** The power for a uniform random number in [0, 1), by the weighted odds. */
export function pickWheelPower(r: number): PowerKind {
  const total = WHEEL_ODDS.reduce((a, o) => a + o.percent, 0);
  const x = Math.min(Math.max(r, 0), 0.999999) * total;
  let upTo = 0;
  for (const o of WHEEL_ODDS) {
    upTo += o.percent;
    if (x < upTo) return o.kind;
  }
  return WHEEL_ODDS[WHEEL_ODDS.length - 1].kind;
}

/** Each enabled slice as fractions of a turn from the top (start, size), for drawing and landing the wheels. */
export function wheelSlices(): { kind: PowerKind; start: number; size: number }[] {
  const total = WHEEL_ODDS.reduce((a, o) => a + o.percent, 0);
  let at = 0;
  return WHEEL_ODDS.map((o) => {
    const slice = { kind: o.kind, start: at / total, size: o.percent / total };
    at += o.percent;
    return slice;
  });
}

export interface PowerInfo {
  kind: PowerKind;
  name: string;
  emoji: string;
  /** Accent colour (TV + phone). */
  colour: string;
  /** One line: what it does. */
  what: string;
  /** When/how you use it. */
  how: string;
  /** Needs a target contestant when activated. */
  target: boolean;
  /** Used in reaction to your own forfeit (from the forfeit card), not activated from the inventory. */
  reactive: boolean;
  /** Timed effect length (active play), if any. */
  durationMs?: number;
}

/** Buy Your Freedom: championship points paid to settle one House Rule obligation (final amendment, 10 Dec: 10, was 15). */
export const FREEDOM_COST = 10;

export const EFFECT_MS = 180_000;
/** Producer, 9 Dec: Partners in Crime runs for five minutes (Silence stays at three). */
export const PARTNERS_MS = 300_000;

export const POWERS: Record<PowerKind, PowerInfo> = {
  immunity: { kind: 'immunity', name: 'Diplomatic Immunity', emoji: '🛡', colour: '#14214a', what: 'Cancel one of your forfeits — the offence still counts.', how: 'When you owe a House Rule forfeit, tap 🛡 on it (not for Headmaster detentions).', target: false, reactive: true },
  partners: { kind: 'partners', name: 'Partners in Crime', emoji: '⛓', colour: '#6b2bb8', what: 'Chain a rival to YOU for five minutes: whenever YOU are caught breaking a House Rule, your partner takes the forfeit too. Their own offences never affect you (one way only).', how: 'Use it from your powers and pick your partner. Only you get the offence on your record.', target: true, reactive: false, durationMs: PARTNERS_MS },
  aboveLaw: { kind: 'aboveLaw', name: 'Above the Law', emoji: '⚖', colour: '#b8860b', what: 'Secretly mark a rival: the next time they’re caught breaking a rule, their forfeit is DOUBLED.', how: 'Use it from your powers, pick your target. Nobody knows until it triggers.', target: true, reactive: false },
  snitches: { kind: 'snitches', name: 'Snitches Get Stitches', emoji: '🐀', colour: '#2f8a4e', what: 'Transfer an outstanding forfeit to the contestant who grassed you up. They must complete twice the original forfeit.', how: 'Tap 🐀 on a forfeit from a contestant’s report (phone or called out). Yours is cancelled; they owe double. Not for offences the Host caught himself, or Headmaster detentions.', target: false, reactive: true },
  executive: { kind: 'executive', name: 'Executive Order', emoji: '📜', colour: '#7a1f3d', what: 'Make a new House Rule without winning a round.', how: 'Use it from your powers, write your rule; the Host approves it. If every slot is full, you choose which rule it replaces.', target: false, reactive: false },
  silence: { kind: 'silence', name: 'Silence, Peasant', emoji: '🤫', colour: '#1f4fd8', what: 'Silence a rival for three minutes: any unnecessary talking is a reportable offence.', how: 'Use it from your powers, pick your target. Answering questions and essential or safety talk are always allowed.', target: true, reactive: false, durationMs: EFFECT_MS },
  framed: { kind: 'framed', name: 'I’ve Been Framed!', emoji: '🖼', colour: '#c2410c', what: 'Found guilty? Pick someone else to take your forfeit.', how: 'After a guilty rule break, tap 🖼 on your forfeit and choose who takes it. You keep the offence on your record.', target: false, reactive: true },
};

/** A contestant's report of a rule break (ordinary accusation or bounty claim). */
export interface Case {
  id: string;
  kind: 'accusation' | 'bounty';
  reporterId: string;
  accusedId: string;
  ruleId: string;
  ruleTitle: string;
  ruleText: string;
  at: number;
  status: 'pending' | 'guilty' | 'notGuilty' | 'voided';
  verdictAt: number | null;
  /** Bounty claims: the bounty and its reward at the time of the claim. */
  bountyId: string | null;
  reward: number;
  /** Championship adjustment created by the verdict (bounty reward / penalty), for undo. */
  adjustmentId: string | null;
  /** The offence recorded by a guilty verdict. */
  incidentId: string | null;
  /** Phase 4.1: 'verbal' = called out in the room and logged by the Host with this reporter's credit (default 'phone'). */
  channel?: 'phone' | 'verbal';
  /** Phase 4.1: closed by the Host as a duplicate of a report already dealt with — no reward, no penalty. */
  dismissed?: boolean;
  /** Phase 4.2 Practice Mode: no offence, points, bounty or statistic; removed when practice ends. */
  practice?: boolean;
}

export interface Bounty {
  id: string;
  targetId: string;
  reward: number;
  at: number;
  status: 'active' | 'claimed' | 'withdrawn';
  endedAt: number | null;
  /** Phase 4.2: a temporary Practice Mode bounty (pays nothing; removed when practice ends). */
  practice?: boolean;
}

export interface PowerToken {
  id: string;
  ownerId: string;
  kind: PowerKind;
  gotAt: number;
  gameIndex: number;
  /** Consumed (activated, triggered or approved). */
  usedAt: number | null;
  /** Above the Law: the secret target while pending. Partners/Silence: the target chosen. */
  targetId: string | null;
  /** Executive Order: the House Rule privilege it opened. */
  privilegeId?: string | null;
}

/** A running timed power (Partners in Crime, Silence, Peasant): counts down during active play only. */
export interface ChaosEffect {
  id: string;
  kind: 'partners' | 'silence';
  ownerId: string;
  /** Partners: the two linked contestants. Silence: the silenced target only. */
  ids: string[];
  startedAt: number;
  remainingMs: number;
  /** Counting since (null while paused). */
  runningSince: number | null;
  endedAt: number | null;
}

/** A forfeit owed by someone other than the offender (shared, redirected). Never an offence. */
export interface ExtraForfeit {
  id: string;
  holderId: string;
  incidentId: string;
  /** 'exposure' (Phase 3.3): a failed emergency meeting's chosen forfeit — `incidentId` is then the meeting's event id, never an offence.
   *  'card': a disciplinary card's chosen shot — `incidentId` is the card id, never an offence. */
  reason: 'partner' | 'snitch' | 'framed' | 'exposure' | 'card';
  units: number;
  /**
   * cleared = the host confirmed it done; waived = Diplomatic Immunity; bought = Buy Your Freedom (−FREEDOM_COST);
   * cancelled = host safety/correction cancel (never counted as done); void = its offence was undone.
   */
  status: 'outstanding' | 'cleared' | 'waived' | 'bought' | 'cancelled';
  at: number;
}

export interface WheelState {
  gameIndex: number;
  /** Director's Cut: the first wheel adds 'demos' (every enabled power explained, host-paced) before anyone spins. */
  stage: 'intro' | 'demos' | 'spinning' | 'done';
  /** Which power demo is on screen (0–6) during 'demos'. */
  demo?: number;
  at: number;
  /** contestantId → token won (private: only the owner and the host see the kind). */
  spins: Record<string, { tokenId: string; at: number }>;
  /** The first wheel of the night explains itself. */
  first: boolean;
  /** Where to go afterwards: Game 1 returns to its ready card; otherwise introduce the next game. */
  then: 'ready' | 'introduce';
}

export interface ChaosState {
  cases: Case[];
  bounty: Bounty | null;
  bounties: Bounty[];
  tokens: PowerToken[];
  effects: ChaosEffect[];
  extras: ExtraForfeit[];
  /** Explained to the room already (power kinds, 'bounty', 'wheel'). */
  discovered: string[];
  wheel: WheelState | null;
  /** Game indexes whose wheel has been spun. */
  wheelsDone: number[];
  /** Director's Cut: successful power activations announced (Night in Numbers counts tokens/redemptions directly). */
  activations?: number;
}

export const emptyChaos = (): ChaosState => ({ cases: [], bounty: null, bounties: [], tokens: [], effects: [], extras: [], discovered: [], wheel: null, wheelsDone: [] });

/** Public view of a timed effect (TV banners, phones). */
export interface EffectView {
  id: string;
  kind: 'partners' | 'silence';
  people: { id: string; name: string; colour: string; portrait: string | null }[];
  remainingMs: number;
  runningSince: number | null;
  endedAt: number | null;
}

export interface BountyView {
  targetId: string;
  name: string;
  colour: string;
  portrait: string | null;
  reward: number;
}
