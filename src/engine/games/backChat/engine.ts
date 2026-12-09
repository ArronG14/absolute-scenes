/**
 * Game 09 — Back Chat (docs/15-phase-3-1.md). Say it. Reverse it. Guess it.
 *
 * Twelve turns (four per contestant, a random starting order cycled four
 * times). Each turn: the guesser picks a champion (another contestant or the
 * host) → goes to the guessing seat with headphones (host confirms) → the
 * champion privately sees the secret name and records it → the guesser
 * returns, listens to the reversal as often as they like and records ONE
 * imitation → the moment it is submitted the imitation's reversal is ready
 * AND a 20-second championship betting window opens for the other two
 * contestants → betting closes (deadline, everyone resolved, or the host) and
 * the guesser is ready → the host plays the reconstruction on the TV → one
 * spoken answer → host Correct/Incorrect → name revealed, bets settled once.
 *
 * Secret family names look exactly like any other turn until a correct
 * verdict reveals the 20 points. Audio files live on the server (role-checked
 * by `canHear`); this state only holds clip ids and durations.
 */
import { reject } from '../../errors';
import type { GameContext, GameModule, Viewer } from '../types';
import type { BcContent, BcTier } from './content';

export const BC_ID = 'back-chat';
export const BC_HOST = 'host';

export interface BcSlot {
  index: number;
  guesserId: string;
  name: string;
  tier: BcTier;
  points: number;
}

export interface BcClip {
  id: string;
  durationMs: number;
  at: number;
}

export type BcPrediction = 'correct' | 'incorrect';
export interface BcBet {
  status: 'deciding' | 'locked' | 'skipped' | 'none';
  prediction: BcPrediction | null;
  stake: number | null;
  at: number | null;
}

export type BcStage = 'champion' | 'seat' | 'record' | 'listen' | 'betting' | 'reveal' | 'verdict' | 'skipped';
export type BcClipKind = 'original' | 'originalRev' | 'imitation' | 'imitationRev';

export interface BcTvPlay {
  seq: number;
  kind: 'play' | 'stop';
  clip: 'imitationRev' | 'original' | 'originalRev' | null;
  clipId: string | null;
  at: number;
  durationMs: number;
}

export interface BcTurn {
  index: number;
  stage: BcStage;
  stageAt: number;
  championId: string | null;
  original: BcClip | null;
  imitation: BcClip | null;
  betting: { openedAt: number; deadline: number; closedAt: number | null; bets: Record<string, BcBet> } | null;
  guesserReady: boolean;
  tvPlay: BcTvPlay | null;
  /** The reconstruction has been played to the room at least once (verdicts need it). */
  revealedAt: number | null;
  verdict: { correct: boolean; at: number; points: number; settlements: { id: string; amount: number; prediction: BcPrediction }[] } | null;
}

export interface BcState {
  slots: BcSlot[];
  order: string[];
  turn: BcTurn;
  history: { index: number; guesserId: string; championId: string | null; name: string; correct: boolean | null; points: number; settlements: { id: string; amount: number }[] }[];
  complete: boolean;
  usesStandIns: boolean;
}

const shuffle = <T>(xs: T[], random: () => number): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * The locked schedule: a random contestant order cycled four times; each
 * contestant gets one easy, medium, hard and family name (without
 * replacement); the family names fall in three different cycles.
 */
export function buildSchedule(content: BcContent, contestantIds: string[], family: string[], random: () => number): { order: string[]; slots: BcSlot[] } {
  const order = shuffle(contestantIds, random);
  const n = order.length;
  const cycles = content.settings.turnsPerContestant;
  const groups = { easy: shuffle(content.names.easy, random), medium: shuffle(content.names.medium, random), hard: shuffle(content.names.hard, random) };
  const fam = shuffle(family, random);
  // Distinct cycles for the family turns, assigned to contestants at random.
  const famCycles = shuffle([...Array(cycles).keys()], random).slice(0, n);
  const plan: Record<string, { name: string; tier: BcTier }[]> = {};
  order.forEach((cid, k) => {
    const ordinary = shuffle(
      (['easy', 'medium', 'hard'] as const).map((t) => ({ name: groups[t][k % groups[t].length], tier: t as BcTier })),
      random,
    );
    const mine: { name: string; tier: BcTier }[] = [];
    for (let c = 0; c < cycles; c++) mine.push(c === famCycles[k] ? { name: fam[k % fam.length], tier: 'family' } : ordinary.shift()!);
    plan[cid] = mine;
  });
  const slots: BcSlot[] = [];
  for (let c = 0; c < cycles; c++)
    for (const cid of order) {
      const x = plan[cid][c];
      slots.push({ index: slots.length, guesserId: cid, name: x.name, tier: x.tier, points: x.tier === 'family' ? content.settings.familyPoints : content.settings.ordinaryPoints });
    }
  return { order, slots };
}

const freshTurn = (index: number, now: number): BcTurn => ({
  index,
  stage: 'champion',
  stageAt: now,
  championId: null,
  original: null,
  imitation: null,
  betting: null,
  guesserReady: false,
  tvPlay: null,
  revealedAt: null,
  verdict: null,
});

const playing = (p: BcTvPlay | null, now: number) => !!p && p.kind === 'play' && now < p.at + p.durationMs + 250;

/**
 * Who may fetch which recording, right now (the server enforces this on every
 * audio request). Producer's flow (9 Dec): the backwards original plays to the
 * whole room on the TV (the guesser presses Play on their phone, headphones off);
 * nothing is listened to privately on the guesser's phone. The guesser never gets
 * the original before the verdict; the TV gets the reconstruction only once the
 * host plays it to the room.
 */
export function canHear(st: BcState | null | undefined, viewer: Viewer, clipId: string, kind: BcClipKind): boolean {
  const t = st?.turn;
  if (!st || !t) return false;
  const clip = kind === 'original' || kind === 'originalRev' ? t.original : t.imitation;
  if (!clip || clip.id !== clipId) return false;
  if (viewer.role === 'host') return true;
  const slot = st.slots[t.index];
  const decided = t.stage === 'verdict';
  if (viewer.role === 'tv') {
    if (kind === 'originalRev') return true; // the room hears it backwards (the recording exists from 'listen' on)
    if (kind === 'imitationRev') return t.revealedAt !== null || decided;
    return decided;
  }
  if (viewer.role !== 'player') return false;
  const me = viewer.contestantId;
  if (me === slot.guesserId) return kind === 'original' && decided; // the original only after the verdict
  if (me === t.championId) return kind === 'original';
  return false;
}

export interface BcPublicTurn {
  index: number;
  total: number;
  cycle: number;
  stage: BcStage;
  stageAt: number;
  guesserId: string;
  championId: string | null;
  hasOriginal: boolean;
  hasImitation: boolean;
  guesserReady: boolean;
  betting: { openedAt: number; deadline: number; closedAt: number | null; status: Record<string, 'deciding' | 'locked' | 'skipped' | 'none'> } | null;
  tvPlay: BcTvPlay | null;
  revealedAt: number | null;
  /** Only after the verdict: the name, the points (20 reveals a family name — only now) and the settled bets. */
  verdict: { correct: boolean; at: number; points: number; name: string; settlements: { id: string; amount: number; prediction: BcPrediction }[] } | null;
}

export function createBackChat(content: BcContent, getFamily: () => string[] | null = () => null): GameModule<BcState> {
  const s = content.settings;

  const guesserOf = (st: BcState) => st.slots[st.turn.index].guesserId;
  const bettorsOf = (st: BcState, ctx: GameContext) => ctx.contestantIds.filter((id) => id !== guesserOf(st));

  function requireTurn(st: BcState, turn: unknown): BcTurn {
    if (st.complete) reject('Back Chat is over');
    if (turn !== st.turn.index) reject('Stale action: that turn has moved on');
    return st.turn;
  }

  function setStage(t: BcTurn, stage: BcStage, now: number) {
    t.stage = stage;
    t.stageAt = now;
  }

  function closeBetting(t: BcTurn, now: number) {
    if (!t.betting || t.betting.closedAt !== null) return false;
    t.betting.closedAt = now;
    for (const b of Object.values(t.betting.bets)) if (b.status === 'deciding') b.status = 'none'; // unfinished = no bet
    return true;
  }

  function maybeReveal(t: BcTurn, now: number) {
    if (t.stage === 'betting' && t.betting?.closedAt !== null && t.betting && t.guesserReady) setStage(t, 'reveal', now);
  }

  function play(t: BcTurn, clip: 'imitationRev' | 'original' | 'originalRev', now: number) {
    const c = clip === 'imitationRev' ? t.imitation : t.original;
    if (!c) reject('That recording is missing');
    t.tvPlay = { seq: (t.tvPlay?.seq ?? 0) + 1, kind: 'play', clip, clipId: c.id, at: now, durationMs: c.durationMs };
  }

  function stop(t: BcTurn, now: number) {
    if (t.tvPlay?.kind === 'play') t.tvPlay = { seq: t.tvPlay.seq + 1, kind: 'stop', clip: null, clipId: null, at: now, durationMs: 0 };
  }

  function validClip(action: Record<string, unknown>, ctx: GameContext): BcClip {
    const id = String(action.clipId ?? '');
    const ms = Number(action.durationMs);
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) reject('Unknown recording');
    if (id.startsWith('sim-') && !ctx.rehearsal) reject('Unknown recording');
    if (!Number.isFinite(ms) || ms <= 0 || ms > 20_500) reject('Unusable recording');
    return { id, durationMs: Math.round(ms), at: ctx.now };
  }

  /** The champion's recording arrived (from their phone, or the host's desk when the host is champion). */
  function recorded(st: BcState, who: string, action: Record<string, unknown>, ctx: GameContext) {
    const t = requireTurn(st, action.turn);
    if (t.stage !== 'record') reject('Not recording right now');
    if (t.championId !== who) reject('Only the champion records the name');
    t.original = validClip(action, ctx);
    setStage(t, 'listen', ctx.now);
  }

  function settle(st: BcState, t: BcTurn, correct: boolean, ctx: GameContext) {
    const out: { id: string; amount: number; prediction: BcPrediction }[] = [];
    for (const [id, b] of Object.entries(t.betting?.bets ?? {})) {
      if (b.status !== 'locked' || !b.prediction || !b.stake) continue;
      const won = (b.prediction === 'correct') === correct;
      const amount = won ? b.stake : -b.stake;
      ctx.adjust(`bet:t${t.index}:${id}`, id, amount, `Back Chat bet ${won ? 'won' : 'lost'} (turn ${t.index + 1})`);
      out.push({ id, amount, prediction: b.prediction });
    }
    return out;
  }

  return {
    id: BC_ID,

    create(ctx) {
      const real = ctx.rehearsal ? null : getFamily();
      const family = real ?? content.family.rehearsalStandIns;
      const { order, slots } = buildSchedule(content, ctx.contestantIds, family, ctx.random);
      return { slots, order, turn: freshTurn(0, ctx.now), history: [], complete: false, usesStandIns: !real };
    },

    // Live = something time-critical: the betting clock or a recording playing to the room.
    live: (st, now) => {
      const t = st.turn;
      if (st.complete) return false;
      return (t.stage === 'betting' && !!t.betting && t.betting.closedAt === null) || playing(t.tvPlay, now);
    },

    isComplete: (st) => st.complete,

    tick(st, ctx) {
      const t = st.turn;
      if (st.complete || t.stage !== 'betting' || !t.betting || t.betting.closedAt !== null) return false;
      if (ctx.now < t.betting.deadline) return false;
      closeBetting(t, ctx.now);
      maybeReveal(t, ctx.now);
      return true;
    },

    host(st, action, ctx) {
      const now = ctx.now;
      const t = requireTurn(st, action.turn);
      const slot = st.slots[t.index];
      switch (action.type) {
        case 'setChampion': {
          // Recovery: the host can (re)assign the champion until the recording exists (e.g. a dead phone → Arron).
          if (!['champion', 'seat', 'record'].includes(t.stage)) reject('Too late to change the champion');
          const id = String(action.championId ?? '');
          if (id === slot.guesserId) reject('The guesser can’t be their own champion');
          if (id !== BC_HOST && !ctx.contestantIds.includes(id)) reject('Pick a contestant or the host');
          t.championId = id;
          if (t.stage === 'champion') setStage(t, 'seat', now);
          return;
        }
        case 'seatReady':
          if (t.stage !== 'seat') reject('The guesser isn’t heading to the seat');
          setStage(t, 'record', now);
          return;
        case 'recorded':
          recorded(st, BC_HOST, action, ctx);
          return;
        case 'rerecord':
          // Recovery: a bad champion recording — record again (only before the imitation exists).
          if (t.stage !== 'listen' && t.stage !== 'record') reject('Too late to re-record');
          t.original = null;
          setStage(t, 'record', now);
          return;
        case 'playBackwards':
          // Recovery: the guesser's phone can't press Play — the host plays the backwards clip to the room.
          if (t.stage !== 'listen' || !t.original) reject('Nothing to play backwards yet');
          play(t, 'originalRev', now);
          return;
        case 'resetImitation':
          // Recovery: a technical failure on the imitation — try again. Any bets are void (nothing settled yet).
          if (t.stage !== 'betting' && t.stage !== 'reveal') reject('No imitation to reset');
          if (t.revealedAt !== null) reject('It has already been played to the room');
          t.imitation = null;
          t.betting = null;
          t.guesserReady = false;
          setStage(t, 'listen', now);
          return;
        case 'closeBetting':
          if (t.stage !== 'betting' || !t.betting || t.betting.closedAt !== null) reject('Betting isn’t open');
          closeBetting(t, now);
          maybeReveal(t, now);
          return;
        case 'markReady':
          // Recovery: the guesser's phone can't say "ready".
          if (!t.imitation) reject('No imitation yet');
          t.guesserReady = true;
          maybeReveal(t, now);
          return;
        case 'playReveal':
          if (t.stage !== 'reveal' && t.stage !== 'verdict') reject(t.stage === 'betting' ? (t.betting?.closedAt === null ? 'Betting is still open' : 'Waiting for the guesser to be ready') : 'Nothing to play yet');
          play(t, 'imitationRev', now);
          if (t.revealedAt === null) t.revealedAt = now;
          return;
        case 'playOriginal':
          if (t.stage !== 'verdict') reject('The original is only played after the verdict');
          play(t, 'original', now);
          return;
        case 'stopAudio':
          stop(t, now);
          return;
        case 'verdict': {
          if (t.stage !== 'reveal') reject(t.stage === 'verdict' ? 'Already judged' : 'Play the reconstruction first');
          if (t.revealedAt === null) reject('Play the reconstruction to the room first');
          if (typeof action.correct !== 'boolean') reject('Correct or incorrect?');
          const correct = action.correct;
          stop(t, now);
          const points = correct ? slot.points : 0;
          if (correct) ctx.award(`bc:t${t.index}`, slot.guesserId, points, `Back Chat: ${slot.name}`);
          ctx.track(`t${t.index}`, slot.guesserId, correct ? 'correct' : 'incorrect');
          const settlements = settle(st, t, correct, ctx);
          t.verdict = { correct, at: now, points, settlements };
          setStage(t, 'verdict', now);
          // Wrong: everyone hears what the guesser was trying to reconstruct.
          if (!correct) play(t, 'original', now);
          return { undoLabel: `${correct ? 'Correct' : 'Incorrect'}: ${ctx.nameOf(slot.guesserId)}` };
        }
        case 'skipTurn':
          // Recovery: a turn that can't be played. No points; bets void (never settled).
          if (t.stage === 'verdict' || t.stage === 'skipped') reject('This turn is already decided');
          stop(t, now);
          if (t.betting) closeBetting(t, now);
          setStage(t, 'skipped', now);
          return;
        case 'nextTurn': {
          if (t.stage !== 'verdict' && t.stage !== 'skipped') reject('Judge this turn first');
          stop(t, now);
          st.history.push({
            index: t.index,
            guesserId: slot.guesserId,
            championId: t.championId,
            name: slot.name,
            correct: t.verdict ? t.verdict.correct : null,
            points: t.verdict?.points ?? 0,
            settlements: (t.verdict?.settlements ?? []).map((x) => ({ id: x.id, amount: x.amount })),
          });
          if (t.index + 1 >= st.slots.length) st.complete = true;
          else st.turn = freshTurn(t.index + 1, now);
          return;
        }
        default:
          reject('Unknown action');
      }
    },

    player(st, cid, action, ctx) {
      const now = ctx.now;
      const t = requireTurn(st, action.turn);
      const slot = st.slots[t.index];
      switch (action.type) {
        case 'chooseChampion': {
          if (cid !== slot.guesserId) reject('It’s not your turn');
          if (t.stage !== 'champion') reject('Your champion is already chosen');
          const id = String(action.championId ?? '');
          if (id === cid) reject('Pick someone else');
          if (id !== BC_HOST && !ctx.contestantIds.includes(id)) reject('Pick a contestant or the host');
          t.championId = id;
          setStage(t, 'seat', now);
          return;
        }
        case 'recorded':
          recorded(st, cid, action, ctx);
          return;
        case 'playBackwards':
          // The guesser, back in their seat (headphones off), plays the backwards clip to the room — as often as they like.
          if (cid !== slot.guesserId) reject('It’s not your turn');
          if (t.stage !== 'listen' || !t.original) reject(t.imitation ? 'You’ve already recorded your attempt' : 'Not yet');
          play(t, 'originalRev', now);
          return;
        case 'submitImitation': {
          if (cid !== slot.guesserId) reject('It’s not your turn');
          if (t.stage !== 'listen') reject(t.imitation ? 'You’ve already recorded your attempt' : 'Not yet');
          if (t.imitation) reject('You’ve already recorded your attempt');
          t.imitation = validClip(action, ctx);
          stop(t, now);
          // The reversal is ready the moment it arrives; betting opens at the same instant.
          const bets: Record<string, BcBet> = {};
          for (const id of bettorsOf(st, ctx)) bets[id] = { status: 'deciding', prediction: null, stake: null, at: null };
          t.betting = { openedAt: now, deadline: now + s.betSeconds * 1000, closedAt: null, bets };
          // They're already in the seat with nothing to listen to privately: ready as soon as the attempt is in.
          t.guesserReady = true;
          setStage(t, 'betting', now);
          return;
        }
        case 'bet': {
          if (t.stage !== 'betting' || !t.betting || t.betting.closedAt !== null || now >= t.betting.deadline) reject('Bets are closed');
          const b = t.betting.bets[cid];
          if (!b) reject(cid === slot.guesserId ? 'You can’t bet on your own guess' : 'You can’t bet on this turn');
          if (b.status !== 'deciding') reject(b.status === 'locked' ? 'Your bet is already locked' : 'You skipped this one');
          const prediction = action.prediction;
          if (prediction !== 'correct' && prediction !== 'incorrect') reject('Correct or incorrect?');
          const stake = action.stake;
          if (typeof stake !== 'number' || !Number.isInteger(stake) || stake < 1 || stake > s.maxStake) reject(`Bet a whole number from 1 to ${s.maxStake}`);
          t.betting.bets[cid] = { status: 'locked', prediction, stake, at: now };
          if (Object.values(t.betting.bets).every((x) => x.status !== 'deciding')) {
            closeBetting(t, now);
            maybeReveal(t, now);
          }
          return;
        }
        case 'skipBet': {
          if (t.stage !== 'betting' || !t.betting || t.betting.closedAt !== null) reject('Bets are closed');
          const b = t.betting.bets[cid];
          if (!b || b.status !== 'deciding') reject('Nothing to skip');
          b.status = 'skipped';
          b.at = now;
          if (Object.values(t.betting.bets).every((x) => x.status !== 'deciding')) {
            closeBetting(t, now);
            maybeReveal(t, now);
          }
          return;
        }
        case 'ready':
          if (cid !== slot.guesserId) reject('It’s not your turn');
          if (!t.imitation || (t.stage !== 'betting' && t.stage !== 'reveal')) reject('Record your attempt first');
          t.guesserReady = true;
          maybeReveal(t, now);
          return;
        default:
          reject('Unknown action');
      }
    },

    view(st, viewer) {
      const t = st.turn;
      const slot = st.slots[t.index];
      const publicTurn: BcPublicTurn = {
        index: t.index,
        total: st.slots.length,
        cycle: Math.floor(t.index / Math.max(1, st.order.length)),
        stage: t.stage,
        stageAt: t.stageAt,
        guesserId: slot.guesserId,
        championId: t.championId,
        hasOriginal: !!t.original,
        hasImitation: !!t.imitation,
        guesserReady: t.guesserReady,
        betting: t.betting ? { openedAt: t.betting.openedAt, deadline: t.betting.deadline, closedAt: t.betting.closedAt, status: Object.fromEntries(Object.entries(t.betting.bets).map(([id, b]) => [id, b.status])) } : null,
        tvPlay: t.tvPlay,
        revealedAt: t.revealedAt,
        verdict: t.verdict ? { correct: t.verdict.correct, at: t.verdict.at, points: t.verdict.points, name: slot.name, settlements: t.verdict.settlements } : null,
      };
      const base = {
        settings: { betSeconds: s.betSeconds, maxStake: s.maxStake, stakePresets: s.stakePresets, maxRecordSeconds: s.maxRecordSeconds },
        order: st.order,
        turn: publicTurn,
        complete: st.complete,
        // Results so far (names are public once their verdict has been given).
        history: st.history,
      };
      if (viewer.role === 'host')
        return {
          ...base,
          viewer: 'host' as const,
          answer: slot.name,
          pronunciation: content.pronunciations[slot.name] ?? null,
          clips: { original: t.original, imitation: t.imitation },
          bets: t.betting?.bets ?? null,
          upcoming: st.slots.map((x) => ({ index: x.index, guesserId: x.guesserId })),
          usesStandIns: st.usesStandIns,
        };
      if (viewer.role === 'tv') return { ...base, viewer: 'tv' as const, clips: { original: t.stage === 'verdict' ? t.original : null, imitation: t.revealedAt !== null || t.stage === 'verdict' ? t.imitation : null } };
      const me = viewer.role === 'player' ? viewer.contestantId : '';
      const guesser = me === slot.guesserId;
      const champion = me === t.championId;
      return {
        ...base,
        viewer: 'player' as const,
        me,
        role: guesser ? ('guesser' as const) : champion ? ('champion' as const) : ('other' as const),
        // The secret name: the champion alone, and only once the guesser is in the seat.
        secret: champion && (t.stage === 'record' || t.stage === 'listen') ? { name: slot.name, pronunciation: content.pronunciations[slot.name] ?? null } : null,
        clips: {
          original: (champion || (guesser && t.stage === 'verdict')) && t.original ? { id: t.original.id, durationMs: t.original.durationMs } : null,
        },
        myBet: t.betting?.bets[me] ?? null,
        canBet: !!t.betting && !!t.betting.bets[me],
      };
    },
  };
}
