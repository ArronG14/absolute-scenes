/**
 * Game 06B — Finish That Lyric. Implements docs/games/06-music-games.md (06B).
 *
 * Nine challenges, three per contestant, interleaved. The host plays the cue
 * (one continuous recording, cueStart → cuePause; it stops automatically);
 * the assigned contestant sings or says the next line. Correct → +5.
 * Incorrect → THE FLOOR IS OPEN: the original is out for this song, the host
 * opens the steal buzzers for the other two, first valid buzz answers. A failed
 * first stealer passes a final chance to the one remaining contestant (no
 * buzzer race). One award per song (+5), never negative. The next line is
 * host-only until the host taps Reveal Lyrics + Play Continuation, which shows
 * it on TV and resumes the same recording cuePause → revealEnd.
 */
import { reject } from '../../errors';
import type { GameContext, GameModule } from '../types';
import type { FtlChallenge, FtlContent } from './content';

export const FTL_ID = 'finish-that-lyric';

export type FtlStage = 'turn' | 'floor' | 'steal' | 'final' | 'resolved';

export interface FtlPlayback {
  seq: number;
  kind: 'play' | 'stop';
  /** 'cue' (cueStart→cuePause) or 'reveal' (cuePause→revealEnd). */
  part: 'cue' | 'reveal' | null;
  src: string | null;
  from: number;
  to: number;
  at: number;
}

export interface FtlRound {
  index: number;
  challengeId: string;
  /** Original performer. */
  pid: string;
  stage: FtlStage;
  /** First time the cue was played (judging and the reminder line need it). */
  cueAt: number | null;
  playback: FtlPlayback | null;
  /** When the original was marked wrong (trapdoor timeline). */
  floorAt: number | null;
  stealOpenAt: number | null;
  /** The two opponents (fixed when the floor opens). */
  stealers: string[];
  stealBuzz: { pid: string; at: number } | null;
  failedStealer: string | null;
  finalPid: string | null;
  finalAt: number | null;
  result: { winner: string | null; how: 'original' | 'steal' | 'final' | null; at: number; outcome: 'correct' | 'nobody' | 'declined' } | null;
  revealAt: number | null;
}

export interface FtlState {
  /** Original performer per challenge, fixed at game start. */
  assigned: string[];
  round: FtlRound;
  recap: { index: number; pid: string; winner: string | null; how: 'original' | 'steal' | 'final' | null }[];
  complete: boolean;
}

// ---------------------------------------------------------------- views

interface Base {
  kind: 'ftl';
  gameTitle: string;
  total: number;
  index: number;
  /** Cycle 1–3 (each contestant once per cycle). */
  cycle: number;
  number: number;
  complete: boolean;
  points: number;
  pid: string;
  stage: FtlStage;
  cueAt: number | null;
  floorAt: number | null;
  stealOpenAt: number | null;
  stealers: string[];
  stealBuzz: FtlRound['stealBuzz'];
  failedStealer: string | null;
  finalPid: string | null;
  finalAt: number | null;
  result: FtlRound['result'];
  revealAt: number | null;
  /** The last line heard: only once the cue has been played. */
  precedingLine: string | null;
  /** Word count of the missing line (blank slots); the words themselves only after reveal. */
  blankWords: number;
  nextLine: string | null;
  song: { title: string; artist: string } | null;
  recap: FtlState['recap'];
}

export interface FtlHostView extends Base {
  viewer: 'host';
  challenge: FtlChallenge;
  assigned: string[];
  playback: FtlPlayback | null;
  contentStatus: string;
}
export interface FtlTvView extends Base {
  viewer: 'tv';
  playback: FtlPlayback | null;
}
export interface FtlPlayerView extends Base {
  viewer: 'player';
  me: string;
  playing: { part: 'cue' | 'reveal'; at: number; until: number } | null;
}
export type FtlView = FtlHostView | FtlTvView | FtlPlayerView;

// ---------------------------------------------------------------- helpers (pure)

/**
 * Maps the nine challenges to contestants: by name (Alise/Keisha/Keira), and
 * any unmatched seat by join order among contestants not already matched.
 */
export function assignContestants(content: FtlContent, contestants: { id: string; name: string }[]): string[] {
  const bySlot: (string | null)[] = content.contestants.map((n) => contestants.find((c) => c.name.trim().toLowerCase() === n.toLowerCase())?.id ?? null);
  const free = contestants.filter((c) => !bySlot.includes(c.id));
  for (let i = 0; i < bySlot.length; i++) if (!bySlot[i]) bySlot[i] = free.shift()?.id ?? null;
  return content.challenges.map((ch) => bySlot[ch.slot] ?? contestants[0]?.id ?? '');
}

export const wordCount = (line: string) => line.trim().split(/\s+/).filter(Boolean).length;

// ---------------------------------------------------------------- module

export function createFinishThatLyric(content: FtlContent): GameModule<FtlState> {
  const pts = content.settings.points;
  const list = content.challenges;

  const fresh = (st: Pick<FtlState, 'assigned'>, index: number): FtlRound => ({
    index,
    challengeId: list[index].id,
    pid: st.assigned[index],
    stage: 'turn',
    cueAt: null,
    playback: null,
    floorAt: null,
    stealOpenAt: null,
    stealers: [],
    stealBuzz: null,
    failedStealer: null,
    finalPid: null,
    finalAt: null,
    result: null,
    revealAt: null,
  });

  function requireRound(st: FtlState, index: unknown): FtlRound {
    if (st.complete) reject('Finish That Lyric is over');
    if (index !== st.round.index) reject('Stale action: that challenge has moved on');
    return st.round;
  }

  function stopAudio(r: FtlRound, now: number) {
    const p = r.playback;
    if (p?.kind === 'play' && now < p.at + (p.to - p.from) * 1000) r.playback = { seq: p.seq + 1, kind: 'stop', part: null, src: null, from: 0, to: 0, at: now };
  }

  function win(st: FtlState, r: FtlRound, pid: string, how: 'original' | 'steal' | 'final', ctx: GameContext) {
    // One award per song, exactly once (ledger key per challenge).
    ctx.award(`${FTL_ID}:${r.challengeId}`, pid, pts, `Finish That Lyric — challenge ${r.index + 1} (${how === 'original' ? 'own song' : 'steal'})`);
    ctx.track(`${r.challengeId}:${how}`, pid, 'correct');
    // Taking someone else's song (buzzer steal or the final chance) counts as a steal.
    if (how !== 'original') ctx.track(`${r.challengeId}:steal`, pid, 'steal');
    resolve(st, r, { winner: pid, how, at: ctx.now, outcome: 'correct' });
  }

  function resolve(st: FtlState, r: FtlRound, result: NonNullable<FtlRound['result']>) {
    r.stage = 'resolved';
    r.result = result;
    r.stealOpenAt = null;
    st.recap.push({ index: r.index, pid: r.pid, winner: result.winner, how: result.how });
  }

  return {
    id: FTL_ID,
    create: (ctx) => {
      const assigned = assignContestants(content, ctx.contestants);
      return { assigned, round: fresh({ assigned }, 0), recap: [], complete: false };
    },
    // Music playing, the trapdoor moment, or steal buzzers open.
    live: (st, now) => {
      const r = st.round;
      const p = r.playback;
      if (p?.kind === 'play' && now < p.at + (p.to - p.from) * 1000) return true;
      if (r.floorAt && now < r.floorAt + 4500) return true;
      return r.stage === 'steal' && !r.stealBuzz;
    },
    isComplete: (st) => st.complete,
    tick: () => false, // the cut is derived from the playback timestamps
    media: () => list.map((c) => ({ id: c.id, src: c.media.src, placeholder: c.media.placeholder })),

    host(st, action, ctx) {
      const now = ctx.now;
      const r = requireRound(st, action.index);
      const c = list[r.index];
      switch (action.type) {
        case 'playCue': {
          // Play or replay the cue; it stops automatically at cuePause.
          if (r.stage === 'resolved') reject('This challenge is resolved — reveal or move on');
          r.cueAt ??= now;
          r.playback = { seq: (r.playback?.seq ?? 0) + 1, kind: 'play', part: 'cue', src: c.media.src, from: c.cueStartSeconds, to: c.cuePauseSeconds, at: now };
          return;
        }
        case 'stop':
          if (r.playback) r.playback = { seq: r.playback.seq + 1, kind: 'stop', part: null, src: null, from: 0, to: 0, at: now };
          return;
        case 'originalCorrect':
          if (r.stage !== 'turn') reject('The original turn is over');
          if (!r.cueAt) reject('Play the clip first');
          stopAudio(r, now);
          win(st, r, r.pid, 'original', ctx);
          return { undoLabel: `Correct: ${ctx.nameOf(r.pid)} +${pts}` };
        case 'originalWrong': {
          if (r.stage !== 'turn') reject('The original turn is over');
          if (!r.cueAt) reject('Play the clip first');
          stopAudio(r, now);
          ctx.track(`${r.challengeId}:original`, r.pid, 'incorrect');
          r.stage = 'floor';
          r.floorAt = now;
          r.stealers = ctx.contestantIds.filter((id) => id !== r.pid);
          return { undoLabel: `Floor opened under ${ctx.nameOf(r.pid)}` };
        }
        case 'openSteal':
          // The host decides when the trapdoor moment has breathed enough.
          if (r.stage !== 'floor') reject('The floor is not open');
          if (!r.stealers.length) reject('Nobody can steal');
          r.stage = 'steal';
          r.stealOpenAt = now;
          return;
        case 'stealCorrect':
          if (r.stage !== 'steal' || !r.stealBuzz) reject('Nobody is stealing');
          if (action.pid !== r.stealBuzz.pid) reject('Stale action: a different stealer is answering');
          win(st, r, r.stealBuzz.pid, 'steal', ctx);
          return { undoLabel: `Steal: ${ctx.nameOf(r.stealBuzz!.pid)} +${pts}` };
        case 'stealWrong': {
          if (r.stage !== 'steal' || !r.stealBuzz) reject('Nobody is stealing');
          if (action.pid !== r.stealBuzz.pid) reject('Stale action: a different stealer is answering');
          const failed = r.stealBuzz.pid;
          ctx.track(`${r.challengeId}:steal-${failed}`, failed, 'incorrect');
          r.failedStealer = failed;
          r.stealOpenAt = null;
          const remaining = r.stealers.find((id) => id !== failed) ?? null;
          if (!remaining) {
            resolve(st, r, { winner: null, how: null, at: now, outcome: 'nobody' });
            return { undoLabel: `Steal wrong: ${ctx.nameOf(failed)}` };
          }
          // Final chance for the last eligible contestant — no buzzer race.
          r.stage = 'final';
          r.finalPid = remaining;
          r.finalAt = now;
          return { undoLabel: `Steal wrong: ${ctx.nameOf(failed)}` };
        }
        case 'finalCorrect':
          if (r.stage !== 'final' || !r.finalPid) reject('No final chance in progress');
          win(st, r, r.finalPid, 'final', ctx);
          return { undoLabel: `Final chance: ${ctx.nameOf(r.finalPid!)} +${pts}` };
        case 'finalWrong':
        case 'finalDeclined':
          if (r.stage !== 'final' || !r.finalPid) reject('No final chance in progress');
          if (action.type === 'finalWrong') ctx.track(`${r.challengeId}:final`, r.finalPid, 'incorrect');
          resolve(st, r, { winner: null, how: null, at: now, outcome: action.type === 'finalDeclined' ? 'declined' : 'nobody' });
          return { undoLabel: `Final chance ${action.type === 'finalDeclined' ? 'declined' : 'wrong'}: ${ctx.nameOf(r.finalPid!)}` };
        case 'noWinner':
          // Resolve with nobody scoring (e.g. nobody buzzes for the steal).
          if (r.stage !== 'floor' && r.stage !== 'steal') reject('Only once the floor is open');
          if (r.stealBuzz && r.stage === 'steal') reject('Judge the stealer first');
          resolve(st, r, { winner: null, how: null, at: now, outcome: 'nobody' });
          return { undoLabel: 'Ended with no winner' };
        case 'reveal': {
          if (r.stage !== 'resolved') reject('Resolve the challenge first');
          if (r.revealAt) reject('Already revealed');
          r.revealAt = now;
          r.playback = { seq: (r.playback?.seq ?? 0) + 1, kind: 'play', part: 'reveal', src: c.media.src, from: c.cuePauseSeconds, to: c.revealEndSeconds, at: now };
          return;
        }
        case 'next':
          if (r.stage !== 'resolved') reject('Resolve the challenge first');
          stopAudio(r, now);
          if (r.index + 1 >= list.length) st.complete = true;
          else st.round = fresh(st, r.index + 1);
          return;
      }
      reject(`Unknown action ${action.type}`);
    },

    player(st, pid, action, ctx) {
      if (action.type !== 'buzz') reject('Unknown action');
      if (st.complete) reject('Finish That Lyric is over');
      const r = st.round;
      if (action.index !== r.index) reject('Stale buzz');
      if (r.stage !== 'steal' || !r.stealOpenAt) reject('Buzzers are closed');
      if (!r.stealers.includes(pid)) reject("You can't steal this one");
      if (r.stealBuzz) reject('Someone else got there first');
      r.stealBuzz = { pid, at: ctx.now };
      ctx.track(`${r.challengeId}:buzz-${pid}`, pid, 'buzz');
    },

    view(st, viewer) {
      const r = st.round;
      const c = list[r.index];
      const revealed = r.revealAt !== null;
      const base: Base = {
        kind: 'ftl',
        gameTitle: content.gameTitle,
        total: list.length,
        index: r.index,
        cycle: Math.floor(r.index / 3) + 1,
        number: r.index,
        complete: st.complete,
        points: pts,
        pid: r.pid,
        stage: r.stage,
        cueAt: r.cueAt,
        floorAt: r.floorAt,
        stealOpenAt: r.stealOpenAt,
        stealers: r.stealers,
        stealBuzz: r.stealBuzz,
        failedStealer: r.failedStealer,
        finalPid: r.finalPid,
        finalAt: r.finalAt,
        result: r.result,
        revealAt: r.revealAt,
        precedingLine: r.cueAt ? c.precedingLineReminder : null,
        blankWords: wordCount(c.expectedNextLine),
        nextLine: revealed ? c.expectedNextLine : null,
        song: revealed ? { title: c.title, artist: c.artist } : null,
        recap: st.recap,
      };
      if (viewer.role === 'host') return { ...base, viewer: 'host', challenge: c, assigned: st.assigned, playback: r.playback, contentStatus: content.contentStatus } satisfies FtlHostView;
      if (viewer.role === 'tv') return { ...base, viewer: 'tv', playback: r.playback } satisfies FtlTvView;
      const p = r.playback;
      return {
        ...base,
        viewer: 'player',
        me: viewer.contestantId,
        playing: p && p.kind === 'play' && p.part ? { part: p.part, at: p.at, until: p.at + (p.to - p.from) * 1000 } : null,
      } satisfies FtlPlayerView;
    },
  };
}
