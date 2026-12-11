/**
 * Game 05 — The Connection. Implements docs/games/05-the-connection.md.
 *
 * Per question: ready → live (clues revealed one at a time by the host; buzzers
 * open from clue 1) ⇄ buzzed (someone answering; progression disabled) →
 * resolved (correct answer, or host-only reveal). Wrong answers freeze the
 * contestant: until the next clue (after clue 1 or 2) or for 10 s (after clue 3
 * or a hint). Freezes are absolute — clue numbers or server timestamps — so they
 * survive reconnects and restarts and need no server timer.
 */
import { reject } from '../../errors';
import type { GameContext, GameModule } from '../types';
import type { ConnContent, ConnQuestion } from './content';

export const CONN_ID = 'the-connection';

export type Freeze = { type: 'clue'; untilClue: number; at: number } | { type: 'timed'; until: number; at: number };

export interface ConnAttempt {
  contestantId: string;
  correct: boolean;
  stage: number;
  at: number;
}

export interface ConnRun {
  qid: string;
  status: 'ready' | 'live' | 'buzzed' | 'resolved';
  /** Main clues revealed (0–3). */
  clues: number;
  /** Hints revealed (0–2); only after all three clues. */
  hints: number;
  buzzerOpen: boolean;
  /**
   * Legacy: before the final amendment an incorrect judgement waited for the Host's Reopen. Incorrect now
   * reopens the eligible buzzers itself; this stays only so saved shows (and their Reopen button) still work.
   */
  awaitingReopen: boolean;
  winner: string | null;
  buzzedAt: number | null;
  /** Points value captured when the buzz was accepted. */
  buzzPoints: number | null;
  buzzStage: number | null;
  freezes: Record<string, Freeze | null>;
  attempts: ConnAttempt[];
  resolution: { type: 'correct'; contestantId: string; points: number; at: number } | { type: 'revealed'; at: number } | null;
  /** Server time of the latest clue/hint reveal (drives the TV flip). */
  revealedAt: number | null;
  judgedAt: number | null;
}

export interface ConnState {
  cursor: number;
  run: ConnRun | null;
}

/** Stage: 1–3 = main clue, 4 = hint 1, 5 = hint 2. */
export const stageOf = (run: Pick<ConnRun, 'clues' | 'hints'>) => (run.hints > 0 ? 3 + run.hints : run.clues);

/** Is this freeze still in force? (clue-based: until that clue is revealed; timed: until the timestamp.) */
export function isFrozen(f: Freeze | null | undefined, clues: number, now: number): boolean {
  if (!f) return false;
  return f.type === 'clue' ? clues < f.untilClue : now < f.until;
}

interface Base {
  kind: 'conn';
  gameTitle: string;
  number: number;
  total: number;
  complete: boolean;
  pointsByStage: number[];
}

export interface ConnHostView extends Base {
  viewer: 'host';
  question: ConnQuestion | null;
  run: ConnRun | null;
  pointsNow: number | null;
  canAdvance: boolean;
  isLast: boolean;
}

/** Public view (TV and phones): only revealed clues/hints; answer only once resolved. */
export interface ConnPublicRun {
  qid: string;
  status: ConnRun['status'];
  revealedClues: string[];
  revealedHints: string[];
  clues: number;
  hints: number;
  buzzerOpen: boolean;
  awaitingReopen: boolean;
  winner: string | null;
  buzzedAt: number | null;
  buzzPoints: number | null;
  freezes: Record<string, Freeze | null>;
  attempts: ConnAttempt[];
  resolution: ConnRun['resolution'];
  answer: string | null;
  revealedAt: number | null;
  judgedAt: number | null;
  pointsNow: number | null;
}

export interface ConnTvView extends Base {
  viewer: 'tv';
  run: ConnPublicRun | null;
}

export interface ConnPlayerView extends Base {
  viewer: 'player';
  me: string;
  run: ConnPublicRun | null;
}

export type ConnView = ConnHostView | ConnTvView | ConnPlayerView;

export function createTheConnection(content: ConnContent): GameModule<ConnState> {
  const s = content.settings;
  const total = content.questions.length;
  const qById = (qid: string) => content.questions.find((q) => q.id === qid)!;
  const pointsAt = (stage: number) => s.pointsByStage[stage - 1] ?? 0;

  const newRun = (cursor: number, ctx: GameContext): ConnRun | null => {
    const q = content.questions[cursor];
    if (!q) return null;
    return {
      qid: q.id,
      status: 'ready',
      clues: 0,
      hints: 0,
      buzzerOpen: false,
      awaitingReopen: false,
      winner: null,
      buzzedAt: null,
      buzzPoints: null,
      buzzStage: null,
      freezes: Object.fromEntries(ctx.contestantIds.map((id) => [id, null])),
      attempts: [],
      resolution: null,
      revealedAt: null,
      judgedAt: null,
    };
  };

  const requireRun = (state: ConnState, qid: unknown) => {
    const run = state.run;
    if (!run) reject('No connection is active');
    if (qid !== run.qid) reject('Stale action: that connection is no longer active');
    return run;
  };

  /** Revealing more evidence resumes play: clue-based freezes due now thaw, and the buzzer window opens. */
  function afterReveal(run: ConnRun, now: number) {
    for (const [id, f] of Object.entries(run.freezes)) {
      if (f?.type === 'clue' && run.clues >= f.untilClue) run.freezes[id] = null;
    }
    run.buzzerOpen = true;
    run.awaitingReopen = false;
    run.revealedAt = now;
  }

  function publicRun(run: ConnRun): ConnPublicRun {
    const q = qById(run.qid);
    return {
      qid: run.qid,
      status: run.status,
      // Once resolved, the whole board is turned over so everyone sees all the evidence.
      revealedClues: run.status === 'resolved' ? q.clues : q.clues.slice(0, run.clues),
      revealedHints: q.hints.slice(0, run.hints),
      clues: run.clues,
      hints: run.hints,
      buzzerOpen: run.buzzerOpen,
      awaitingReopen: run.awaitingReopen,
      winner: run.winner,
      buzzedAt: run.buzzedAt,
      buzzPoints: run.buzzPoints,
      freezes: run.freezes,
      attempts: run.attempts,
      resolution: run.resolution,
      answer: run.status === 'resolved' ? q.answer : null,
      revealedAt: run.revealedAt,
      judgedAt: run.judgedAt,
      pointsNow: run.status === 'live' || run.status === 'buzzed' ? pointsAt(stageOf(run)) : null,
    };
  }

  return {
    id: CONN_ID,
    create: (ctx) => ({ cursor: 0, run: newRun(0, ctx) }),
    live: (st) => st.run?.status === 'live' || st.run?.status === 'buzzed', // clues on screen, buzzers in play
    isComplete: (state) => state.cursor >= total,
    tick: () => false, // freezes are absolute; nothing to do on a timer

    host(state, action, ctx) {
      const now = ctx.now;
      if (action.type === 'next') {
        if (action.from !== state.cursor) reject('Stale action: already advanced');
        if (state.cursor >= total) reject('Game is already complete');
        if (state.run?.status !== 'resolved') reject('Resolve this connection before moving on');
        state.cursor += 1;
        state.run = newRun(state.cursor, ctx);
        return;
      }
      const run = requireRun(state, action.qid);
      switch (action.type) {
        case 'start':
          if (run.status !== 'ready') reject('Connection already started');
          run.status = 'live';
          run.clues = 1;
          afterReveal(run, now); // buzzers active on the first clue
          return;
        case 'revealClue':
          if (run.status === 'buzzed') reject('Judge the answer first');
          if (run.status !== 'live') reject('Connection is not live');
          if (run.clues >= 3) reject('All three clues are already showing');
          if (action.clue !== run.clues + 1) reject('Stale action: that clue is already showing');
          run.clues += 1;
          afterReveal(run, now);
          return;
        case 'revealHint':
          if (run.status === 'buzzed') reject('Judge the answer first');
          if (run.status !== 'live') reject('Connection is not live');
          if (run.clues < 3) reject('Hints are only available after all three clues');
          if (run.hints >= 2) reject('Both hints are already showing');
          if (action.hint !== run.hints + 1) reject('Stale action: that hint is already showing');
          run.hints += 1;
          afterReveal(run, now); // hints never clear timed freezes (afterReveal only thaws clue-based ones)
          return;
        case 'reopen':
          if (run.status !== 'live' || !run.awaitingReopen) reject('Buzzers are not waiting to be reopened');
          run.buzzerOpen = true;
          run.awaitingReopen = false;
          return;
        case 'judge': {
          if (run.status !== 'buzzed' || !run.winner) reject('Nobody is answering');
          const winner = run.winner;
          const stage = run.buzzStage ?? stageOf(run);
          run.attempts.push({ contestantId: winner, correct: action.correct === true, stage, at: now });
          run.judgedAt = now;
          ctx.track(`${run.qid}:attempt${run.attempts.length}`, winner, action.correct === true ? 'correct' : 'incorrect');
          if (action.correct === true) {
            const pts = run.buzzPoints ?? 0;
            ctx.award(`${CONN_ID}:${run.qid}`, winner, pts, `The Connection ${run.qid} — stage ${stage}`);
            run.resolution = { type: 'correct', contestantId: winner, points: pts, at: now };
            run.status = 'resolved';
            run.buzzerOpen = false;
            return { undoLabel: `Marked ${ctx.nameOf(winner)} correct (+${pts})` };
          }
          // Locked freeze rules: clue 1 → until clue 2; clue 2 → until clue 3; clue 3 / either hint → 10 s.
          run.freezes[winner] =
            stage === 1 ? { type: 'clue', untilClue: 2, at: now } : stage === 2 ? { type: 'clue', untilClue: 3, at: now } : { type: 'timed', until: now + s.timedFreezeSeconds * 1000, at: now };
          run.winner = null;
          run.buzzPoints = null;
          run.buzzStage = null;
          run.status = 'live';
          // Final amendment (11 Dec): the remaining eligible contestants' buzzers reopen at once — no Reopen step.
          // A clue-frozen contestant can't buzz until the next clue; a timed freeze lapses on its own. When
          // everyone is clue-frozen, buzzers stay shut and the next clue (or hint) opens them, as before.
          run.buzzerOpen = Object.entries(run.freezes).some(([, f]) => f?.type !== 'clue' || run.clues >= f.untilClue);
          run.awaitingReopen = false;
          return { undoLabel: `Marked ${ctx.nameOf(winner)} incorrect` };
        }
        case 'revealAnswer':
          if (run.status === 'buzzed') reject('Judge the answer first');
          if (run.status !== 'live') reject('Connection is not live');
          run.status = 'resolved';
          run.buzzerOpen = false;
          run.resolution = { type: 'revealed', at: now };
          run.judgedAt = now;
          return { undoLabel: 'Revealed the answer (no points)' };
      }
      reject(`Unknown action ${action.type}`);
    },

    player(state, cid, action, ctx) {
      const run = requireRun(state, action.qid);
      if (action.type !== 'buzz') reject('Unknown action');
      if (!(cid in run.freezes)) reject('Not a contestant in this connection');
      if (run.status === 'buzzed') reject(run.winner === cid ? 'You are already answering' : 'Too late — someone is answering');
      if (run.status !== 'live') reject('Buzzers are locked');
      if (isFrozen(run.freezes[cid], run.clues, ctx.now)) reject('You are frozen');
      if (!run.buzzerOpen) reject('Buzzers are locked');
      // Atomic: the first valid press wins; every later press sees status 'buzzed'.
      run.status = 'buzzed';
      run.winner = cid;
      run.buzzedAt = ctx.now;
      run.buzzStage = stageOf(run);
      run.buzzPoints = pointsAt(run.buzzStage);
      run.buzzerOpen = false;
      ctx.track(`${run.qid}:buzz${run.attempts.length}`, cid, 'buzz');
      // An expired timed freeze is cleared once the contestant plays again.
      if (run.freezes[cid] && !isFrozen(run.freezes[cid], run.clues, ctx.now)) run.freezes[cid] = null;
      return;
    },

    view(state, viewer) {
      const run = state.run;
      const base: Base = {
        kind: 'conn',
        gameTitle: content.gameTitle,
        number: Math.min(state.cursor + 1, total),
        total,
        complete: state.cursor >= total,
        pointsByStage: s.pointsByStage,
      };
      if (viewer.role === 'host') {
        const v: ConnHostView = {
          ...base,
          viewer: 'host',
          question: run ? qById(run.qid) : null,
          run,
          pointsNow: run && (run.status === 'live' || run.status === 'buzzed') ? pointsAt(stageOf(run)) : null,
          canAdvance: run?.status === 'resolved' && state.cursor < total,
          isLast: state.cursor === total - 1,
        };
        return v;
      }
      if (viewer.role === 'tv') {
        const v: ConnTvView = { ...base, viewer: 'tv', run: run ? publicRun(run) : null };
        return v;
      }
      const v: ConnPlayerView = { ...base, viewer: 'player', me: viewer.contestantId, run: run ? publicRun(run) : null };
      return v;
    },
  };
}
