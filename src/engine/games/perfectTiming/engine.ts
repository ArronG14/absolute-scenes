/**
 * Perfect Timing — implements docs/games/10-perfect-timing.md.
 *
 * Eight competitive opportunities:
 *   Fastest Finger (reaction, 10 pts + a bonus House Rule privilege),
 *   Challenges 1–3 (closest to 1 s / 2 s / 3 s, 10 pts each),
 *   Act II "Let's up the odds": every contestant and the Host privately choose a
 *   target (1–30 s, two decimals); the three contestant targets play in a secret
 *   random order (persisted), the Host's last. Points = the target rounded UP.
 *
 * Timing is measured ON THE PHONES (performance.now()): reaction from the
 * locally presented GO to the first touch; stopwatches from local start/stop.
 * The server never derives a measurement from message arrival times. It owns
 * the lifecycle, eligibility, false starts, targets, the order, lock-ins,
 * scoring (ctx.award, exactly once per key) and the bonus privilege.
 *
 * Privacy:
 *  - reaction results stay with the host (as "in", never which kind) and the
 *    tapping phone until everyone is in; nobody sees GO except on their phone;
 *  - stopwatch statuses (idle/running/paused/locked) are host-only; the TV and
 *    other phones learn only "locked"; nobody but the owning phone ever holds a
 *    measurement before the reveal (and that phone never displays it);
 *  - submitted targets and the order are server-only until each is played.
 * Nothing auto-advances: GO and the stopwatch unlock are absolute timestamps
 * set by the Host's action.
 */
import { reject } from '../../errors';
import type { GameContext, GameModule } from '../types';
import { PT_ID, PT_MAX_MS, parseTarget, pointsFor, reactRevealMs, swRevealMs, formatTarget } from '../../../shared/perfectTiming';
import type { PtContent } from './content';

export { PT_ID };

export type PtStage = 'ffIntro' | 'ff' | 'ffRule' | 'sw' | 'oddsIntro' | 'choosing';

export interface PtReactResult {
  /** Integer ms from the phone's own GO to its first touch; null = false start or none. */
  ms: number | null;
  falseStart: boolean;
  /** Closed by the Host with no tap (no score). */
  missing: boolean;
  at: number;
}

export interface PtAttempt {
  n: number;
  /** main = scores; tiebreak = only decides the bonus House Rule between tied winners (no points). */
  kind: 'main' | 'tiebreak';
  players: string[];
  armedAt: number;
  /** Server time of GO (5–10 s after arming). Phones turn green at max(this, their own red + 5 s). */
  goAt: number;
  results: Record<string, PtReactResult>;
  revealedAt: number | null;
  winners: string[];
}

export type PtWatchStatus = 'idle' | 'running' | 'paused' | 'locked';

export interface PtWatch {
  status: PtWatchStatus;
  /** Accumulated ms as last reported by the phone at a stop (hidden from everyone but that phone). */
  accMs: number;
  /** Final locked time (null = the Host marked no attempt). */
  ms: number | null;
  at: number;
  lockedAt: number | null;
  noAttempt: boolean;
  /** Host-only recovery restarts (technical failure). */
  restarts: number;
}

export interface PtSwResult {
  pid: string;
  ms: number | null;
  /** |ms − target| in integer ms; null = no attempt. */
  diff: number | null;
}

export interface PtChallenge {
  /** 1–7. */
  n: number;
  kind: 'intro' | 'contestant' | 'host';
  /** Contestant id, 'host', or null for the introductory targets. */
  chooser: string | null;
  hundredths: number;
  targetMs: number;
  points: number;
  announcedAt: number;
  /** The stopwatches unlock here (after the target announcement). */
  openAt: number;
  watches: Record<string, PtWatch>;
  revealedAt: number | null;
  results: PtSwResult[] | null;
  winners: string[];
}

export interface PtTarget {
  hundredths: number;
  at: number;
  /** Entered by the Host for an unresponsive phone. */
  admin: boolean;
}

export interface PtState {
  stage: PtStage;
  players: string[];
  seq: number;
  // Fastest Finger
  attempts: PtAttempt[];
  ffAwarded: boolean;
  ffWinners: string[];
  ruleHolder: string | null;
  ruleHolderBy: 'reaction' | 'tiebreak' | 'draw' | null;
  ruleAt: number | null;
  ffSkipped: boolean;
  // Stopwatches
  challenges: PtChallenge[];
  // Act II
  oddsAt: number | null;
  choosingAt: number | null;
  targets: Record<string, PtTarget>;
  hostTarget: { hundredths: number; at: number } | null;
  /** Secret random order of the contestant targets (server-only, persisted once all four are in). */
  order: string[] | null;
  chosenAt: number | null;
  complete: boolean;
}

// ---------------------------------------------------------------- views

export type PtReactStatus = 'waiting' | 'in';

export interface PtPublicAttempt {
  n: number;
  kind: 'main' | 'tiebreak';
  players: string[];
  armedAt: number;
  allIn: boolean;
  /** Everyone false-started (shown once nobody is waiting any more). */
  allFalse: boolean;
  revealedAt: number | null;
  /** Only once revealed (or everyone false-started). */
  results: Record<string, PtReactResult> | null;
  winners: string[];
}

export interface PtPublicChallenge {
  n: number;
  kind: PtChallenge['kind'];
  chooser: string | null;
  hundredths: number;
  targetMs: number;
  points: number;
  announcedAt: number;
  openAt: number;
  locked: Record<string, boolean>;
  allLocked: boolean;
  revealedAt: number | null;
  results: PtSwResult[] | null;
  winners: string[];
}

export interface PtHistoryEntry {
  n: number;
  kind: PtChallenge['kind'];
  chooser: string | null;
  hundredths: number;
  points: number;
  winners: string[];
}

interface Base {
  kind: 'pt';
  gameTitle: string;
  stage: PtStage;
  complete: boolean;
  players: string[];
  /** Step key for the TV's scene wipe. */
  number: number;
  ff: {
    attempt: PtPublicAttempt | null;
    attempts: number;
    awarded: boolean;
    winners: string[];
    ruleHolder: string | null;
    ruleHolderBy: PtState['ruleHolderBy'];
    ruleAt: number | null;
    skipped: boolean;
    points: number;
  };
  challenge: PtPublicChallenge | null;
  history: PtHistoryEntry[];
  odds: {
    at: number | null;
    choosingAt: number | null;
    locked: Record<string, boolean>;
    hostLocked: boolean;
    allLocked: boolean;
    chosenAt: number | null;
    /** How many contestant targets are still to be played (never which). */
    remaining: number;
  };
  settings: { introPoints: number; introTargets: number[]; targetMin: number; targetMax: number };
}

export interface PtHostView extends Base {
  viewer: 'host';
  /** Reaction: who is still waiting vs in (never false start vs tap, never a time). */
  reactStatus: Record<string, PtReactStatus> | null;
  /** Stopwatch statuses only — never a measurement. */
  watchStatus: Record<string, { status: PtWatchStatus; noAttempt: boolean; restarts: number }> | null;
  /** The Host's own Act II target (contestant targets stay secret). */
  hostTarget: { hundredths: number } | null;
  hostDefaultTarget: number;
  /** Next challenge label for the primary button (never names an upcoming contestant). */
  nextLabel: string | null;
}
export interface PtTvView extends Base {
  viewer: 'tv';
}
export interface PtPlayerView extends Base {
  viewer: 'player';
  me: string;
  /** This phone's reaction attempt: GO time (only while it still needs to tap) and its own result. */
  myReact: { n: number; goAt: number | null; armedAt: number; result: PtReactResult | null; eligible: boolean } | null;
  /** This phone's stopwatch (accMs only so a reload can resume; the phone never displays it). */
  myWatch: { n: number; status: PtWatchStatus; accMs: number | null; restarts: number } | null;
  myTarget: { hundredths: number } | null;
}
export type PtView = PtHostView | PtTvView | PtPlayerView;

// ---------------------------------------------------------------- helpers (pure)

const allIn = (a: PtAttempt) => a.players.every((p) => a.results[p]);
const allFalse = (a: PtAttempt) => allIn(a) && a.players.every((p) => a.results[p].falseStart);

/** Fastest valid reaction(s): equal integer ms tie. */
export function reactionWinners(a: PtAttempt): string[] {
  const valid = a.players.filter((p) => a.results[p] && a.results[p].ms !== null);
  if (!valid.length) return [];
  const best = Math.min(...valid.map((p) => a.results[p].ms!));
  return valid.filter((p) => a.results[p].ms === best);
}

/** Closest absolute difference (integer ms); equal differences tie and all score in full. */
export function stopwatchResults(players: string[], c: Pick<PtChallenge, 'targetMs' | 'watches'>): { results: PtSwResult[]; winners: string[] } {
  const results = players.map((pid) => {
    const w = c.watches[pid];
    const ms = w && w.status === 'locked' && !w.noAttempt && w.ms !== null ? w.ms : null;
    return { pid, ms, diff: ms === null ? null : Math.abs(ms - c.targetMs) };
  });
  const valid = results.filter((r) => r.diff !== null);
  if (!valid.length) return { results, winners: [] };
  const best = Math.min(...valid.map((r) => r.diff!));
  return { results, winners: valid.filter((r) => r.diff === best).map((r) => r.pid) };
}

const allLocked = (players: string[], c: PtChallenge) => players.every((p) => c.watches[p]?.status === 'locked');

const cleanMs = (raw: unknown): number => {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > PT_MAX_MS) reject('Invalid time');
  return Math.round(raw);
};

// ---------------------------------------------------------------- module

export function createPerfectTiming(content: PtContent): GameModule<PtState> {
  const s = content.settings;
  const title = content.gameTitle;

  const current = (st: PtState) => st.attempts[st.attempts.length - 1] ?? null;
  const challenge = (st: PtState) => st.challenges[st.challenges.length - 1] ?? null;
  const swRevealEnd = (c: PtChallenge) => (c.revealedAt ?? 0) + swRevealMs(c.targetMs, (c.results ?? []).filter((r) => r.ms !== null).map((r) => r.ms!));

  function arm(st: PtState, kind: 'main' | 'tiebreak', players: string[], ctx: GameContext) {
    const delay = s.reactionMinDelayMs + Math.floor(ctx.random() * (s.reactionMaxDelayMs - s.reactionMinDelayMs + 1));
    st.stage = 'ff';
    st.attempts.push({ n: ++st.seq, kind, players: [...players], armedAt: ctx.now, goAt: ctx.now + Math.min(delay, s.reactionMaxDelayMs), results: {}, revealedAt: null, winners: [] });
  }

  function targetFor(st: PtState, n: number): Pick<PtChallenge, 'kind' | 'chooser' | 'hundredths'> {
    if (n <= 3) return { kind: 'intro', chooser: null, hundredths: Math.round(s.introTargets[n - 1] * 100) };
    if (n <= 6) {
      const pid = st.order![n - 4];
      return { kind: 'contestant', chooser: pid, hundredths: st.targets[pid].hundredths };
    }
    return { kind: 'host', chooser: 'host', hundredths: st.hostTarget!.hundredths };
  }

  function open(st: PtState, n: number, ctx: GameContext) {
    const t = targetFor(st, n);
    const announce = n === 1 ? s.announceMs.first : t.kind === 'intro' ? s.announceMs.intro : t.kind === 'host' ? s.announceMs.host : s.announceMs.contestant;
    st.stage = 'sw';
    st.challenges.push({
      n,
      ...t,
      targetMs: t.hundredths * 10,
      points: t.kind === 'intro' ? s.introPoints : pointsFor(t.hundredths),
      announcedAt: ctx.now,
      openAt: ctx.now + announce,
      watches: Object.fromEntries(st.players.map((p) => [p, { status: 'idle', accMs: 0, ms: null, at: ctx.now, lockedAt: null, noAttempt: false, restarts: 0 } satisfies PtWatch])),
      revealedAt: null,
      results: null,
      winners: [],
    });
  }

  /** All four Act II targets in → draw the secret order once (persisted; reloads never reshuffle). */
  function maybeChosen(st: PtState, ctx: GameContext) {
    if (st.order || !st.hostTarget || !st.players.every((p) => st.targets[p])) return;
    const order = [...st.players];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(ctx.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    st.order = order;
    st.chosenAt = ctx.now;
  }

  function requireChallenge(st: PtState, n: unknown): PtChallenge {
    const c = challenge(st);
    if (st.stage !== 'sw' || !c) reject('No stopwatch challenge is running');
    if (n !== c.n) reject('Stale action: that challenge has moved on');
    return c;
  }

  function requireAttempt(st: PtState, n: unknown): PtAttempt {
    const a = current(st);
    if (st.stage !== 'ff' || !a) reject('No reaction test is running');
    if (n !== a.n) reject('Stale action: that reaction test has moved on');
    return a;
  }

  const parse = (raw: unknown) => {
    const p = parseTarget(raw, s.targetMin, s.targetMax);
    if (!p.ok) reject(p.error);
    return p.hundredths;
  };

  return {
    id: PT_ID,
    create: (ctx) => ({
      stage: 'ffIntro',
      players: [...ctx.contestantIds],
      seq: 0,
      attempts: [],
      ffAwarded: false,
      ffWinners: [],
      ruleHolder: null,
      ruleHolderBy: null,
      ruleAt: null,
      ffSkipped: false,
      challenges: [],
      oddsAt: null,
      choosingAt: null,
      targets: {},
      hostTarget: null,
      order: null,
      chosenAt: null,
      complete: false,
    }),

    /**
     * Live (no takeover, no pause, no full-screen interruption): a reaction test that isn't all in,
     * a stopwatch challenge from its announcement until everyone has locked, and every results reveal.
     */
    live: (st, now) => {
      const a = current(st);
      if (st.stage === 'ff' && a) {
        if (!allIn(a)) return true;
        if (a.revealedAt !== null && now < a.revealedAt + reactRevealMs(a.players.length)) return true;
        return false;
      }
      const c = challenge(st);
      if (st.stage === 'sw' && c) {
        if (!allLocked(st.players, c)) return true;
        if (c.revealedAt !== null && now < swRevealEnd(c)) return true;
      }
      return false;
    },
    ruleWindow: (st) => st.stage === 'ffRule',
    // GO, the target announcements (the stopwatches unlock on a timer) and every reveal need the TV to themselves.
    needsClearTv: (action) => ['ffArm', 'ffReveal', 'ffSkip', 'swReveal', 'next'].includes(action.type),
    isComplete: (st) => st.complete,
    tick: () => false, // GO and the stopwatch unlock are absolute timestamps; nothing advances by itself

    host(st, action, ctx) {
      if (st.complete && action.type !== 'noop') reject('Perfect Timing is over');
      const now = ctx.now;
      switch (action.type) {
        // ---- Fastest Finger
        case 'ffArm': {
          const kind = action.kind === 'tiebreak' ? 'tiebreak' : 'main';
          const a = current(st);
          if (kind === 'main') {
            if (st.stage !== 'ffIntro' && st.stage !== 'ff') reject('The reaction test is over');
            if (st.ffAwarded) reject('Fastest Finger has already been scored');
            if (a && a.kind === 'main' && a.revealedAt !== null && a.winners.length) reject('Fastest Finger has already been scored');
            arm(st, 'main', st.players, ctx);
            return;
          }
          if (st.stage !== 'ff' || !st.ffAwarded || st.ffWinners.length < 2) reject('No tie to break');
          if (st.ruleHolder) reject('The House Rule is already decided');
          arm(st, 'tiebreak', st.ffWinners, ctx);
          return;
        }
        case 'ffClose': {
          // Recovery: an unresponsive phone — close the test; anyone who never tapped scores nothing.
          const a = requireAttempt(st, action.n);
          if (allIn(a)) reject('Everyone is already in');
          if (now < a.goAt) reject('Wait until GO has been given');
          for (const p of a.players) if (!a.results[p]) a.results[p] = { ms: null, falseStart: false, missing: true, at: now };
          return { undoLabel: 'Closed the reaction test' };
        }
        case 'ffReveal': {
          const a = requireAttempt(st, action.n);
          if (!allIn(a)) reject('Not everyone is in yet');
          if (a.revealedAt !== null) reject('Already revealed');
          if (allFalse(a)) reject('Everyone false-started — run it again');
          a.revealedAt = now;
          a.winners = reactionWinners(a);
          if (a.kind === 'main') {
            if (a.winners.length) {
              for (const p of a.winners) ctx.award(`${PT_ID}:ff:${p}`, p, s.reactionPoints, `${title} — Fastest Finger (${a.results[p].ms} ms)`);
              st.ffAwarded = true;
              st.ffWinners = [...a.winners];
              if (a.winners.length === 1) {
                st.ruleHolder = a.winners[0];
                st.ruleHolderBy = 'reaction';
              }
            }
          } else if (a.winners.length === 1) {
            st.ruleHolder = a.winners[0];
            st.ruleHolderBy = 'tiebreak';
          }
          return { undoLabel: a.kind === 'main' ? 'Revealed the reaction times' : 'Revealed the tie-breaker' };
        }
        case 'ffDraw': {
          // Recovery: the tie-breaker keeps failing — draw the bonus House Rule between the tied winners.
          const a = current(st);
          if (st.stage !== 'ff' || !st.ffAwarded || st.ffWinners.length < 2 || st.ruleHolder) reject('No tie to draw');
          if (a && !allIn(a)) reject('Wait for the tie-breaker to finish (or close it)');
          st.ruleHolder = st.ffWinners[Math.min(st.ffWinners.length - 1, Math.floor(ctx.random() * st.ffWinners.length))];
          st.ruleHolderBy = 'draw';
          return;
        }
        case 'ffRule': {
          if (st.stage !== 'ff' || !st.ruleHolder) reject('Nobody has won the bonus House Rule yet');
          const a = current(st);
          if (a && !allIn(a)) reject('A reaction test is still running');
          st.stage = 'ffRule';
          st.ruleAt = now;
          ctx.grantRule(`${PT_ID}:ff`, st.ruleHolder, 'Fastest Finger');
          return;
        }
        case 'ffSkip': {
          // Recovery: technical trouble — skip the rest of the reaction bonus (points already won stand).
          if (st.stage !== 'ffIntro' && st.stage !== 'ff') reject('The reaction bonus is over');
          st.ffSkipped = true;
          open(st, 1, ctx);
          return;
        }

        // ---- Stopwatches
        case 'swRestart': {
          // Recovery only (a phone died / reloaded mid-attempt): that contestant starts this challenge again.
          const c = requireChallenge(st, action.n);
          if (c.revealedAt !== null) reject('Already revealed');
          const pid = String(action.pid);
          const w = c.watches[pid];
          if (!w) reject('Unknown contestant');
          c.watches[pid] = { status: 'idle', accMs: 0, ms: null, at: now, lockedAt: null, noAttempt: false, restarts: w.restarts + 1 };
          return { undoLabel: `Restarted ${ctx.nameOf(pid)}'s stopwatch` };
        }
        case 'swNoAttempt': {
          const c = requireChallenge(st, action.n);
          if (c.revealedAt !== null) reject('Already revealed');
          const pid = String(action.pid);
          const w = c.watches[pid];
          if (!w) reject('Unknown contestant');
          if (w.status === 'locked') reject(`${ctx.nameOf(pid)} has already locked in`);
          c.watches[pid] = { ...w, status: 'locked', ms: null, noAttempt: true, lockedAt: now, at: now };
          return { undoLabel: `No attempt: ${ctx.nameOf(pid)}` };
        }
        case 'swReveal': {
          const c = requireChallenge(st, action.n);
          if (c.revealedAt !== null) reject('Already revealed');
          if (!allLocked(st.players, c)) reject('Not everyone has locked in yet');
          const { results, winners } = stopwatchResults(st.players, c);
          c.results = results;
          c.winners = winners;
          c.revealedAt = now;
          for (const p of winners) ctx.award(`${PT_ID}:c${c.n}:${p}`, p, c.points, `${title} — challenge ${c.n} (target ${formatTarget(c.hundredths)} s)`);
          if (c.n === 7) st.complete = true;
          return { undoLabel: `Revealed challenge ${c.n}` };
        }

        // ---- Act II
        case 'hostTarget': {
          if (st.stage !== 'choosing' && st.stage !== 'oddsIntro') reject('Targets are chosen in Act II');
          if (st.hostTarget) reject('Your target is already locked');
          st.hostTarget = { hundredths: parse(action.value), at: now };
          maybeChosen(st, ctx);
          return;
        }
        case 'adminTarget': {
          // Recovery: an unresponsive phone — the contestant tells the Host their number privately.
          if (st.stage !== 'choosing') reject('Targets are not being chosen');
          const pid = String(action.pid);
          if (!st.players.includes(pid)) reject('Unknown contestant');
          if (st.targets[pid]) reject(`${ctx.nameOf(pid)} has already locked a target`);
          st.targets[pid] = { hundredths: parse(action.value), at: now, admin: true };
          maybeChosen(st, ctx);
          return { undoLabel: `Host target for ${ctx.nameOf(pid)}` };
        }

        // ---- Progression (one button: the application picks what comes next)
        case 'next': {
          if (st.stage === 'ffRule') {
            open(st, 1, ctx);
            return;
          }
          if (st.stage === 'ff') {
            const a = current(st);
            if (!a || !allIn(a) || (a.revealedAt === null && !allFalse(a))) reject('Finish the reaction test first');
            if (st.ruleHolder) reject('Give the bonus House Rule first');
            if (st.ffAwarded && st.ffWinners.length > 1) reject('Break the tie for the House Rule first');
            // Nobody made a valid reaction: move on without a winner.
            st.ffSkipped = true;
            open(st, 1, ctx);
            return;
          }
          if (st.stage === 'oddsIntro') {
            st.stage = 'choosing';
            st.choosingAt = now;
            return;
          }
          if (st.stage === 'choosing') {
            if (!st.order) reject('Waiting for every target to be locked in');
            open(st, 4, ctx);
            return;
          }
          const c = challenge(st);
          if (st.stage !== 'sw' || !c) reject('Nothing to continue');
          if (c.revealedAt === null) reject('Reveal the results first');
          if (c.n === 3) {
            st.stage = 'oddsIntro';
            st.oddsAt = now;
            return;
          }
          if (c.n >= 7) reject('That was the final challenge');
          open(st, c.n + 1, ctx);
          return;
        }
      }
      reject(`Unknown action ${action.type}`);
    },

    player(st, pid, action, ctx) {
      if (st.complete) reject('Perfect Timing is over');
      if (!st.players.includes(pid)) reject('You are not playing this round');
      const now = ctx.now;
      switch (action.type) {
        case 'ffTap':
        case 'ffFalse': {
          const a = requireAttempt(st, action.n);
          if (!a.players.includes(pid)) reject('This tie-breaker is between the tied players');
          if (a.results[pid]) return { privateToActor: true, silent: true }; // further taps have no effect
          // A "valid" tap that reaches the server well before GO can only be a false start.
          const early = action.type === 'ffFalse' || now < a.goAt - 1000;
          a.results[pid] = early ? { ms: null, falseStart: true, missing: false, at: now } : { ms: cleanMs(action.ms), falseStart: false, missing: false, at: now };
          // Until everyone is in, only the Host (as "in") and this phone may learn anything happened.
          return { privateToActor: !allIn(a) };
        }
        case 'sw': {
          const c = requireChallenge(st, action.n);
          if (now < c.openAt - 750) reject('The stopwatch is not open yet');
          if (c.revealedAt !== null) reject('Already revealed');
          const w = c.watches[pid];
          if (w.status === 'locked') reject('You have locked in');
          const status = action.status;
          if (status !== 'running' && status !== 'paused') reject('Unknown stopwatch state');
          const ms = cleanMs(action.ms);
          if (ms < w.accMs) reject('Time can only be added');
          w.status = status;
          w.accMs = ms;
          w.at = now;
          return { privateToActor: true };
        }
        case 'swLock': {
          const c = requireChallenge(st, action.n);
          if (c.revealedAt !== null) reject('Already revealed');
          const w = c.watches[pid];
          if (w.status === 'locked') return { silent: true, privateToActor: true };
          if (w.status === 'idle') reject('Start your stopwatch first');
          const ms = cleanMs(action.ms);
          if (ms < w.accMs) reject('Time can only be added');
          c.watches[pid] = { ...w, status: 'locked', accMs: ms, ms, lockedAt: now, at: now };
          return;
        }
        case 'target': {
          if (st.stage !== 'choosing') reject('Targets are not being chosen right now');
          if (st.targets[pid]) reject('Your target is locked');
          st.targets[pid] = { hundredths: parse(action.value), at: now, admin: false };
          maybeChosen(st, ctx);
          return;
        }
      }
      reject('Unknown action');
    },

    view(st, viewer, ctx) {
      void ctx;
      const a = current(st);
      const c = challenge(st);
      const revealedOrDone = a ? a.revealedAt !== null || allFalse(a) : false;
      const pubAttempt: PtPublicAttempt | null = a
        ? { n: a.n, kind: a.kind, players: a.players, armedAt: a.armedAt, allIn: allIn(a), allFalse: allFalse(a), revealedAt: a.revealedAt, results: revealedOrDone ? a.results : null, winners: a.revealedAt !== null ? a.winners : [] }
        : null;
      const pubChallenge: PtPublicChallenge | null = c
        ? {
            n: c.n,
            kind: c.kind,
            chooser: c.chooser,
            hundredths: c.hundredths,
            targetMs: c.targetMs,
            points: c.points,
            announcedAt: c.announcedAt,
            openAt: c.openAt,
            locked: Object.fromEntries(st.players.map((p) => [p, c.watches[p]?.status === 'locked'])),
            allLocked: allLocked(st.players, c),
            revealedAt: c.revealedAt,
            results: c.revealedAt !== null ? c.results : null,
            winners: c.revealedAt !== null ? c.winners : [],
          }
        : null;
      const playedContestant = st.challenges.filter((x) => x.kind === 'contestant').length;
      const base: Base = {
        kind: 'pt',
        gameTitle: title,
        stage: st.stage,
        complete: st.complete,
        players: st.players,
        number: st.stage === 'sw' && c ? 100 + c.n : st.stage === 'ff' && a ? 10 + a.n : ['ffIntro', 'ff', 'ffRule', 'sw', 'oddsIntro', 'choosing'].indexOf(st.stage),
        ff: {
          attempt: pubAttempt,
          attempts: st.attempts.length,
          awarded: st.ffAwarded,
          winners: st.ffWinners,
          ruleHolder: st.ruleHolder,
          ruleHolderBy: st.ruleHolderBy,
          ruleAt: st.ruleAt,
          skipped: st.ffSkipped,
          points: s.reactionPoints,
        },
        challenge: pubChallenge,
        history: st.challenges.filter((x) => x.revealedAt !== null).map((x) => ({ n: x.n, kind: x.kind, chooser: x.chooser, hundredths: x.hundredths, points: x.points, winners: x.winners })),
        odds: {
          at: st.oddsAt,
          choosingAt: st.choosingAt,
          locked: Object.fromEntries(st.players.map((p) => [p, !!st.targets[p]])),
          hostLocked: !!st.hostTarget,
          allLocked: !!st.order,
          chosenAt: st.chosenAt,
          remaining: st.order ? 3 - playedContestant : 3,
        },
        settings: { introPoints: s.introPoints, introTargets: s.introTargets, targetMin: s.targetMin, targetMax: s.targetMax },
      };
      if (viewer.role === 'host') {
        let nextLabel: string | null = null;
        if (st.stage === 'sw' && c?.revealedAt !== null && c) nextLabel = c.n < 3 ? `Challenge ${c.n + 1}: ${s.introTargets[c.n]} second${s.introTargets[c.n] === 1 ? '' : 's'}` : c.n === 3 ? "Let's up the odds" : c.n < 6 ? 'The next contestant’s choice' : c.n === 6 ? 'The Host’s Special' : null;
        const v: PtHostView = {
          ...base,
          viewer: 'host',
          reactStatus: st.stage === 'ff' && a ? Object.fromEntries(a.players.map((p) => [p, a.results[p] ? 'in' : 'waiting'])) : null,
          watchStatus: st.stage === 'sw' && c ? Object.fromEntries(st.players.map((p) => [p, { status: c.watches[p].status, noAttempt: c.watches[p].noAttempt, restarts: c.watches[p].restarts }])) : null,
          hostTarget: st.hostTarget ? { hundredths: st.hostTarget.hundredths } : null,
          hostDefaultTarget: s.hostDefaultTarget,
          nextLabel,
        };
        return v;
      }
      if (viewer.role === 'tv') return { ...base, viewer: 'tv' } satisfies PtTvView;
      const me = viewer.contestantId;
      const mine = a && st.stage === 'ff' ? a.results[me] ?? null : null;
      const eligible = !!a && a.players.includes(me);
      const w = c && st.stage === 'sw' ? c.watches[me] : null;
      return {
        ...base,
        viewer: 'player',
        me,
        myReact: a && st.stage === 'ff' ? { n: a.n, goAt: eligible && !mine ? a.goAt : null, armedAt: a.armedAt, result: mine, eligible } : null,
        myWatch: c && w ? { n: c.n, status: w.status, accMs: w.status === 'locked' ? null : w.accMs, restarts: w.restarts } : null,
        myTarget: st.targets[me] ? { hundredths: st.targets[me].hundredths } : null,
      } satisfies PtPlayerView;
    },
  };
}
