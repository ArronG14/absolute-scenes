/**
 * Game 06A — Name That Tune. Implements docs/games/06-music-games.md (06A).
 *
 * 23 locked tracks in a curated order (settings.order). The host plays 0.5/1/2/3/5-second clips (repeatable,
 * any order) from one source file per track; the longest clip revealed sets the title value (15/10/7/5/2),
 * and any clue drops it to 1 — never back up. A clip never runs past the end of the supplied excerpt. The host
 * opens buzzers; the first accepted buzz captures the value at that instant
 * (so a later clip or clue can't change a pending guess), stops the music,
 * and waits for the host. Wrong → zero, buzzers reopen, nobody eliminated.
 * Correct song is mandatory: only then may +2 main artist and +2 per credited
 * feature be added, as marked by the host. One award per track, exactly once.
 */
import { reject } from '../../errors';
import type { GameModule } from '../types';
import { availableSeconds, fullClipSeconds, orderedTracks, type NttContent, type NttTrack } from './content';

export const NTT_ID = 'name-that-tune';

export interface NttPlayback {
  seq: number;
  kind: 'play' | 'stop';
  src: string | null;
  from: number;
  to: number;
  at: number;
  /** Seconds actually played (the tier length, cut short only if the excerpt ends sooner; or the full clip's length). */
  seconds: number;
  /** Phase 3.1: the optional full-clip playback (no new scoring tier). */
  full?: boolean;
}

export interface NttBuzz {
  pid: string;
  at: number;
  /** Increments per accepted buzz on this track; judgements must name it. */
  seq: number;
  /** Title points captured when the server accepted the buzz. */
  points: number;
  afterClue: boolean;
}

export interface NttResult {
  kind: 'won' | 'unsolved';
  pid: string | null;
  base: number;
  artist: boolean;
  features: string[];
  total: number;
  at: number;
}

export interface NttRound {
  index: number;
  trackId: string;
  /** Longest clip played so far (0 = none). */
  maxRevealed: number;
  clue1At: number | null;
  clue2At: number | null;
  buzzOpen: boolean;
  buzz: NttBuzz | null;
  buzzSeq: number;
  lastWrong: { pid: string; at: number; seq: number } | null;
  wrongCount: number;
  playback: NttPlayback | null;
  result: NttResult | null;
}

export interface NttState {
  round: NttRound;
  recap: { index: number; title: string; artist: string; pid: string | null; total: number }[];
  complete: boolean;
}

// ---------------------------------------------------------------- views

interface Base {
  kind: 'ntt';
  gameTitle: string;
  total: number;
  index: number;
  number: number;
  complete: boolean;
  durations: number[];
  /** Phase 3.1: seconds of the optional full clip for this track (null: not longer than 5 s). */
  fullSeconds: number | null;
  tierPoints: Record<string, number>;
  maxRevealed: number;
  /** Title points available right now. */
  points: number;
  clue1: string | null;
  clue1At: number | null;
  clue2: string | null;
  clue2At: number | null;
  buzzOpen: boolean;
  buzz: NttBuzz | null;
  lastWrong: NttRound['lastWrong'];
  /** Revealed only once the track is resolved. */
  answer: { title: string; mainArtist: string; features: string[] } | null;
  result: NttResult | null;
  recap: NttState['recap'];
}

export interface NttHostView extends Base {
  viewer: 'host';
  track: NttTrack;
  playback: NttPlayback | null;
  creditsStatus: string;
  canClue1: boolean;
  canClue2: boolean;
}
export interface NttTvView extends Base {
  viewer: 'tv';
  playback: NttPlayback | null;
}
export interface NttPlayerView extends Base {
  viewer: 'player';
  me: string;
  /** Players get timing only (no file paths). */
  playing: { seconds: number; at: number; until: number; full?: boolean } | null;
}
export type NttView = NttHostView | NttTvView | NttPlayerView;

// ---------------------------------------------------------------- module

export function availablePoints(c: NttContent['settings'], maxRevealed: number, clue: boolean): number {
  if (clue) return c.cluePoints;
  const tiers = [...c.durations].sort((a, b) => a - b);
  const reached = tiers.filter((d) => d <= maxRevealed);
  return c.tierPoints[String(reached.length ? reached[reached.length - 1] : tiers[0])];
}

export function createNameThatTune(content: NttContent): GameModule<NttState> {
  const s = content.settings;
  const tracks = orderedTracks(content);
  const TOTAL = tracks.length;
  const maxDuration = Math.max(...s.durations);

  const fresh = (index: number): NttRound => ({
    index,
    trackId: tracks[index].id,
    maxRevealed: 0,
    clue1At: null,
    clue2At: null,
    buzzOpen: false,
    buzz: null,
    buzzSeq: 0,
    lastWrong: null,
    wrongCount: 0,
    playback: null,
    result: null,
  });

  const points = (r: NttRound) => availablePoints(s, r.maxRevealed, r.clue1At !== null);

  function stop(r: NttRound, now: number) {
    if (r.playback?.kind === 'play' && now < r.playback.at + r.playback.seconds * 1000)
      r.playback = { seq: r.playback.seq + 1, kind: 'stop', src: null, from: 0, to: 0, at: now, seconds: 0 };
  }

  function requireRound(st: NttState, index: unknown): NttRound {
    if (st.complete) reject('Name That Tune is over');
    if (index !== st.round.index) reject('Stale action: that track has moved on');
    return st.round;
  }

  function requireBuzz(r: NttRound, seq: unknown): NttBuzz {
    if (!r.buzz) reject('Nobody is answering');
    if (seq !== r.buzz.seq) reject('Stale action: that guess has already been judged');
    return r.buzz;
  }

  function resolve(st: NttState, r: NttRound, result: NttResult) {
    r.result = result;
    r.buzz = null;
    r.buzzOpen = false;
    const t = tracks[r.index];
    st.recap.push({ index: r.index, title: t.title, artist: t.mainArtist, pid: result.pid, total: result.total });
  }

  return {
    id: NTT_ID,
    create: () => ({ round: fresh(0), recap: [], complete: false }),
    // Music playing, buzzers open or a guess being judged.
    live: (st, now) => {
      const r = st.round;
      const p = r.playback;
      return !!r.buzz || r.buzzOpen || (p?.kind === 'play' && now < p.at + p.seconds * 1000);
    },
    isComplete: (st) => st.complete,
    tick: () => false,
    media: () => tracks.map((t) => ({ id: t.id, src: t.media.src, placeholder: t.media.placeholder })),

    host(st, action, ctx) {
      const now = ctx.now;
      const r = requireRound(st, action.index);
      const t = tracks[r.index];
      switch (action.type) {
        case 'play': {
          // Repeatable, any order. A longer clip lowers the value; a shorter replay never raises it.
          if (r.result) reject('This track is finished');
          const seconds = action.seconds;
          if (typeof seconds !== 'number' || !s.durations.includes(seconds)) reject('Unknown clip length');
          r.maxRevealed = Math.max(r.maxRevealed, seconds); // the tier pressed sets the value
          const from = t.media.startSeconds;
          const len = Math.min(seconds, availableSeconds(t)); // a short excerpt simply plays to its end
          r.playback = { seq: (r.playback?.seq ?? 0) + 1, kind: 'play', src: t.media.src, from, to: from + len, at: now, seconds: len };
          // Producer, 9 Dec: playing a clip opens the buzzers too (unless someone is mid-answer).
          if (!r.buzz) r.buzzOpen = true;
          return;
        }
        case 'playFull': {
          // Phase 3.1: the whole supplied excerpt (when longer than 5 s, max 20 s). No new tier: the title is
          // worth at most the 5-second value from now on (a clue still takes it to 1).
          if (r.result) reject('This track is finished');
          const full = fullClipSeconds(t, s.durations);
          if (!full) reject('This recording is no longer than the 5-second clip');
          r.maxRevealed = Math.max(r.maxRevealed, maxDuration);
          const from = t.media.startSeconds;
          r.playback = { seq: (r.playback?.seq ?? 0) + 1, kind: 'play', src: t.media.src, from, to: from + full, at: now, seconds: full, full: true };
          if (!r.buzz) r.buzzOpen = true;
          return;
        }
        case 'stop':
          if (r.playback) r.playback = { seq: r.playback.seq + 1, kind: 'stop', src: null, from: 0, to: 0, at: now, seconds: 0 };
          return;
        case 'openBuzzers':
          if (r.result) reject('This track is finished');
          if (r.buzz) reject(`${ctx.nameOf(r.buzz.pid)} is answering — judge them first`);
          r.buzzOpen = true;
          return;
        case 'closeBuzzers':
          r.buzzOpen = false;
          return;
        case 'clue1':
          if (r.result) reject('This track is finished');
          if (r.clue1At) reject('Clue 1 is already showing');
          if (r.maxRevealed < maxDuration) reject(`Play the ${maxDuration}-second clip first`);
          r.clue1At = now;
          return;
        case 'clue2':
          if (r.result) reject('This track is finished');
          if (!r.clue1At) reject('Reveal clue 1 first');
          if (r.clue2At) reject('The artist is already revealed');
          r.clue2At = now;
          return;
        case 'wrong': {
          // No points, no elimination; buzzers reopen at the same value.
          const b = requireBuzz(r, action.seq);
          ctx.track(`${t.id}:guess${b.seq}`, b.pid, 'incorrect');
          r.lastWrong = { pid: b.pid, at: now, seq: b.seq };
          r.wrongCount += 1;
          r.buzz = null;
          r.buzzOpen = true;
          return { undoLabel: `Wrong guess: ${ctx.nameOf(b.pid)}` };
        }
        case 'submit': {
          const b = requireBuzz(r, action.seq);
          if (action.song !== true) reject('Mark Correct Song first — no song, no points');
          const features = Array.isArray(action.features) ? action.features : [];
          if (features.some((f) => typeof f !== 'string' || !t.features.includes(f)) || new Set(features).size !== features.length)
            reject('Unknown featured artist');
          const artist = action.artist === true;
          const total = b.points + (artist ? s.artistBonus : 0) + features.length * s.featureBonus;
          ctx.track(`${t.id}:guess${b.seq}`, b.pid, 'correct');
          ctx.award(`${NTT_ID}:${t.id}`, b.pid, total, `Name That Tune — track ${r.index + 1} (${b.points}${artist ? ' + artist' : ''}${features.length ? ` + ${features.length} feature${features.length > 1 ? 's' : ''}` : ''})`);
          stop(r, now);
          resolve(st, r, { kind: 'won', pid: b.pid, base: b.points, artist, features: features as string[], total, at: now });
          return { undoLabel: `Award: ${ctx.nameOf(b.pid)} +${total}` };
        }
        case 'unsolved':
          // Delegated default: nobody gets it — reveal the answer, no points.
          if (r.result) reject('This track is finished');
          if (r.buzz) reject('Judge the current guess first');
          stop(r, now);
          resolve(st, r, { kind: 'unsolved', pid: null, base: 0, artist: false, features: [], total: 0, at: now });
          return { undoLabel: 'Track ended unsolved' };
        case 'next':
          if (!r.result) reject('Resolve this track first');
          if (r.index + 1 >= TOTAL) st.complete = true;
          else st.round = fresh(r.index + 1);
          return;
      }
      reject(`Unknown action ${action.type}`);
    },

    player(st, pid, action, ctx) {
      if (action.type !== 'buzz') reject('Unknown action');
      if (st.complete) reject('Name That Tune is over');
      const r = st.round;
      if (action.index !== r.index) reject('Stale buzz');
      if (r.buzz) reject('Someone else is answering');
      if (!r.buzzOpen || r.result) reject('Buzzers are closed');
      r.buzzSeq += 1;
      // Atomic: the value is captured now and kept through judgement.
      r.buzz = { pid, at: ctx.now, seq: r.buzzSeq, points: points(r), afterClue: r.clue1At !== null };
      r.buzzOpen = false;
      ctx.track(`${tracks[r.index].id}:buzz${r.buzzSeq}`, pid, 'buzz');
      stop(r, ctx.now);
    },

    view(st, viewer) {
      const r = st.round;
      const t = tracks[r.index];
      const resolved = !!r.result;
      const base: Base = {
        kind: 'ntt',
        gameTitle: content.gameTitle,
        total: TOTAL,
        index: r.index,
        number: r.index,
        complete: st.complete,
        durations: s.durations,
        fullSeconds: fullClipSeconds(t, s.durations),
        tierPoints: s.tierPoints,
        maxRevealed: r.maxRevealed,
        points: points(r),
        clue1: r.clue1At ? t.clue1 : null,
        clue1At: r.clue1At,
        clue2: r.clue2At ? t.clue2 : null,
        clue2At: r.clue2At,
        buzzOpen: r.buzzOpen,
        buzz: r.buzz,
        lastWrong: r.lastWrong,
        answer: resolved ? { title: t.title, mainArtist: t.mainArtist, features: t.features } : null,
        result: r.result,
        recap: st.recap,
      };
      if (viewer.role === 'host')
        return { ...base, viewer: 'host', track: t, playback: r.playback, creditsStatus: content.creditsStatus, canClue1: !r.clue1At && r.maxRevealed >= maxDuration && !resolved, canClue2: !!r.clue1At && !r.clue2At && !resolved } satisfies NttHostView;
      if (viewer.role === 'tv') return { ...base, viewer: 'tv', playback: r.playback } satisfies NttTvView;
      const p = r.playback;
      return {
        ...base,
        viewer: 'player',
        me: viewer.contestantId,
        playing: p && p.kind === 'play' ? { seconds: p.seconds, at: p.at, until: p.at + p.seconds * 1000, full: !!p.full } : null,
      } satisfies NttPlayerView;
    },
  };
}
