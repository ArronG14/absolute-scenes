/**
 * Show-level engine: lobby/joining, show phases, the points ledger, and
 * routing of actions/ticks/views to the active game module.
 *
 * Every mutating function takes the current state and returns a NEW state
 * (structuredClone + mutate). If a reducer throws ActionError, the caller
 * keeps the old state, so a rejected action can never half-apply.
 */
import { SHOW_CONFIG } from '../config/show';
import { CONTESTANT_COLOURS } from '../shared/palette';
import type { ShowAction } from '../shared/protocol';
import type {
  AnyView,
  Contestant,
  ContestantPublic,
  DeviceInfo,
  LineupView,
  ShowState,
} from '../shared/types';
import { reject } from './errors';
import type { GameContext, GameRegistry, Viewer } from './games/types';

export interface EngineEnv {
  now: number;
  modules: GameRegistry;
  /** Random URL-safe token generator. */
  token(): string;
  /** Short human-friendly session code generator. */
  code(): string;
  contestantCount?: number;
  /** True while the isolated rehearsal state is active. */
  rehearsal?: boolean;
  /** QB_TEST_TIMINGS: allows test shortcuts (jump to game) on the live state. */
  testMode?: boolean;
}

export interface ViewExtras {
  mode?: 'live' | 'rehearsal';
  privateGuestBank?: { loaded: boolean; count: number; importedAt: number | null };
  connected: Set<string>;
  devices: DeviceInfo[];
  lanAddresses: string[];
}

export function createShowState(env: EngineEnv): ShowState {
  return {
    schema: 1,
    sessionId: env.code(),
    createdAt: env.now,
    phase: 'lobby',
    gameIndex: 0,
    contestants: [],
    ledger: [],
    game: null,
    rev: 0,
  };
}

const capacity = (env: EngineEnv) => env.contestantCount ?? SHOW_CONFIG.contestantCount;

function lineup(env: EngineEnv): LineupView[] {
  return SHOW_CONFIG.lineup.map((g, index) => ({
    index,
    id: g.id,
    title: g.title,
    implemented: !!env.modules[g.id],
  }));
}

function gameContext(s: ShowState, env: EngineEnv): GameContext {
  const gameId = SHOW_CONFIG.lineup[s.gameIndex]?.id ?? 'unknown';
  return {
    now: env.now,
    gameId,
    contestantIds: s.contestants.map((c) => c.id),
    nameOf: (id) => s.contestants.find((c) => c.id === id)?.name ?? 'Someone',
    contestants: s.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour })),
    rehearsal: !!env.rehearsal,
    award(key, contestantId, points, reason) {
      if (s.ledger.some((e) => e.key === key)) return false;
      s.ledger.push({ key, contestantId, points, gameId, reason, at: env.now });
      return true;
    },
  };
}

function activeModule(s: ShowState, env: EngineEnv) {
  const id = SHOW_CONFIG.lineup[s.gameIndex]?.id;
  return id ? env.modules[id] : undefined;
}

/** Every committed change bumps rev and invalidates any pending undo (unless the change just created it). */
function commit(s: ShowState, keepUndo = false): ShowState {
  s.rev += 1;
  if (!keepUndo) s.undo = null;
  else if (s.undo) s.undo.rev = s.rev;
  return s;
}

export function totals(s: ShowState): Record<string, number> {
  const t: Record<string, number> = Object.fromEntries(s.contestants.map((c) => [c.id, 0]));
  for (const e of s.ledger) t[e.contestantId] = (t[e.contestantId] ?? 0) + e.points;
  return t;
}

// ---------------- Joining ----------------

export function sanitiseName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SHOW_CONFIG.maxNameLength);
}

export function join(
  state: ShowState,
  input: { sessionId: string; name: string; colour: string },
  env: EngineEnv,
): { state: ShowState; contestant: Contestant } {
  if (input.sessionId !== state.sessionId) reject('This join link is for an old session. Scan the QR code again.');
  if (state.phase !== 'lobby') reject('The show has already started');
  if (state.contestants.length >= capacity(env)) reject('All contestant places are taken');
  const name = sanitiseName(input.name);
  if (!name) reject('Enter your name');
  if (state.contestants.some((c) => c.name.toLowerCase() === name.toLowerCase())) reject('That name is taken');
  if (!CONTESTANT_COLOURS.some((c) => c.id === input.colour)) reject('Pick a colour');
  if (state.contestants.some((c) => c.colour === input.colour)) reject('That colour has just been taken');
  const s = structuredClone(state);
  const contestant: Contestant = {
    id: `c_${env.token().slice(0, 10)}`,
    name,
    colour: input.colour,
    token: env.token(),
    joinedAt: env.now,
    seatReleased: false,
  };
  s.contestants.push(contestant);
  return { state: commit(s), contestant };
}

/** Lets a contestant whose seat the host released reconnect from a new device. */
export function claimSeat(
  state: ShowState,
  input: { sessionId: string; contestantId: string },
  env: EngineEnv,
): { state: ShowState; contestant: Contestant } {
  if (input.sessionId !== state.sessionId) reject('This link is for an old session');
  const s = structuredClone(state);
  const c = s.contestants.find((x) => x.id === input.contestantId);
  if (!c || !c.seatReleased) reject('That seat is not available');
  c.seatReleased = false;
  c.token = env.token(); // invalidates the old device
  return { state: commit(s), contestant: c };
}

// ---------------- Host actions ----------------

export interface ActionOutcome {
  state: ShowState;
  silent: boolean;
  /** Broadcast only to the host and this contestant (private player actions). */
  privateTo?: string;
}

export function hostAction(state: ShowState, action: ShowAction, env: EngineEnv): ActionOutcome {
  // Apply due timers first so actions always see up-to-date state.
  const s = structuredClone(tickInPlace(structuredClone(state), env) ?? state);
  const lineupNow = lineup(env);

  switch (action.type) {
    case 'show.startTrailer':
      if (s.phase !== 'lobby') reject('The trailer can only start from the lobby');
      if (s.contestants.length < capacity(env)) reject(`Waiting for ${capacity(env)} contestants`);
      s.phase = 'trailer';
      break;

    case 'show.introduceGame': {
      if (s.phase !== 'trailer' && s.phase !== 'transition') reject('Not between games');
      const entry = lineupNow[s.gameIndex];
      if (!entry) reject('There are no more games');
      if (!entry.implemented) reject(`${entry.title} is not implemented yet`);
      s.phase = 'gameIntro';
      break;
    }

    case 'show.skipGame': {
      // Step past a parked (not implemented) game in the running order, e.g. Game 06 Jeopardy.
      if (s.phase !== 'transition') reject('Only possible between games');
      const entry = lineupNow[s.gameIndex];
      if (!entry || entry.implemented) reject('This game is ready to play — introduce it instead');
      if (s.gameIndex >= lineupNow.length - 1) reject('There are no more games');
      s.gameIndex += 1;
      break;
    }

    case 'show.startGame': {
      if (s.phase !== 'gameIntro') reject('Introduce the game first');
      const mod = activeModule(s, env);
      if (!mod) reject('Game not implemented');
      s.game = mod.create(gameContext(s, env));
      s.phase = 'game';
      break;
    }

    case 'show.finishGame': {
      if (s.phase !== 'game') reject('No game is running');
      const mod = activeModule(s, env);
      if (!mod || !mod.isComplete(s.game)) reject('The game is not finished yet');
      s.phase = 'transition';
      s.gameIndex += 1;
      s.game = null;
      break;
    }

    case 'show.undo': {
      const u = s.undo;
      if (!u) reject('Nothing to undo');
      if (u.rev !== s.rev || action.rev !== s.rev) reject('Too late to undo: the game has moved on');
      if (s.phase !== 'game' || s.gameIndex !== u.gameIndex) reject('Too late to undo: the game has moved on');
      s.game = u.game;
      s.ledger = s.ledger.slice(0, u.ledgerLength);
      break;
    }

    case 'show.jumpToGame': {
      if (!env.rehearsal && !env.testMode) reject('Jumping between games is only available in rehearsal mode');
      // Rehearsal control: go straight to any implemented game's intro. Contestants are kept;
      // scores are kept unless resetScores is set. Any game in progress is abandoned.
      const entry = lineupNow[action.gameIndex];
      if (!entry) reject('No such game');
      if (!entry.implemented) reject(`${entry.title} is not implemented yet`);
      s.phase = 'gameIntro';
      s.gameIndex = action.gameIndex;
      s.game = null;
      if (action.resetScores) s.ledger = [];
      break;
    }

    case 'show.newSession': {
      const fresh = createShowState(env);
      fresh.rev = s.rev;
      return { state: commit(fresh), silent: false };
    }

    case 'show.removeContestant':
      if (s.phase !== 'lobby') reject('Contestants can only be removed in the lobby');
      s.contestants = s.contestants.filter((c) => c.id !== action.contestantId);
      break;

    case 'show.releaseSeat': {
      const c = s.contestants.find((x) => x.id === action.contestantId);
      if (!c) reject('Unknown contestant');
      c.seatReleased = true;
      break;
    }

    case 'game': {
      if (s.phase !== 'game') reject('No game is running');
      const mod = activeModule(s, env);
      if (!mod) reject('Game not implemented');
      const before = structuredClone(s.game);
      const ledgerLength = s.ledger.length;
      const result = mod.host(s.game, action.action, gameContext(s, env));
      if (result?.undoLabel) {
        s.undo = { label: result.undoLabel, gameIndex: s.gameIndex, game: before, ledgerLength, rev: 0 };
        return { state: commit(s, true), silent: false };
      }
      break;
    }

    default:
      reject('Unknown action');
  }
  return { state: commit(s), silent: false };
}

export function playerAction(
  state: ShowState,
  contestantId: string,
  action: { type: string; [k: string]: unknown },
  env: EngineEnv,
): ActionOutcome {
  const s = structuredClone(tickInPlace(structuredClone(state), env) ?? state);
  if (!s.contestants.some((c) => c.id === contestantId)) reject('Unknown contestant');
  if (s.phase !== 'game') reject('Nothing to answer right now');
  const mod = activeModule(s, env);
  if (!mod) reject('Game not implemented');
  const result = mod.player(s.game, contestantId, action, gameContext(s, env));
  return { state: commit(s), silent: !!result?.silent, privateTo: result?.privateToActor ? contestantId : undefined };
}

/** Mutates `s` in place for due timers; returns s if anything changed, else null. */
function tickInPlace(s: ShowState, env: EngineEnv): ShowState | null {
  if (s.phase !== 'game') return null;
  const mod = activeModule(s, env);
  if (!mod) return null;
  return mod.tick(s.game, gameContext(s, env)) ? s : null;
}

export function tick(state: ShowState, env: EngineEnv): ShowState | null {
  const s = tickInPlace(structuredClone(state), env);
  return s ? commit(s) : null;
}

// ---------------- Views ----------------

function publicContestant(c: Contestant, extras: ViewExtras): ContestantPublic {
  return {
    id: c.id,
    name: c.name,
    colour: c.colour,
    connected: extras.connected.has(c.id),
    seatReleased: c.seatReleased,
  };
}

export function buildView(
  state: ShowState,
  viewer: Viewer | { role: 'guest' },
  env: EngineEnv,
  extras: ViewExtras,
): AnyView {
  const base = {
    mode: extras.mode ?? ('live' as const),
    sessionId: state.sessionId,
    phase: state.phase,
    gameIndex: state.gameIndex,
    lineup: lineup(env),
    contestants: state.contestants.map((c) => publicContestant(c, extras)),
    // Only the host needs the revision (undo). Hiding it elsewhere stops TV/phones
    // inferring private, host-only changes (e.g. a rival's bid lock) from rev gaps.
    rev: viewer.role === 'host' ? state.rev : 0,
    serverNow: env.now,
  };
  const mod = state.phase === 'game' ? activeModule(state, env) : undefined;
  const gameView = (v: Viewer) => (mod ? mod.view(state.game, v, gameContext(state, env)) : null);

  switch (viewer.role) {
    case 'host':
      return {
        ...base,
        role: 'host',
        totals: totals(state),
        ledger: state.ledger,
        devices: extras.devices,
        lanAddresses: extras.lanAddresses,
        contestantCount: capacity(env),
        privateGuestBank: extras.privateGuestBank ?? { loaded: false, count: 0, importedAt: null },
        undo: state.undo && state.undo.rev === state.rev ? { label: state.undo.label, rev: state.undo.rev } : null,
        game: gameView(viewer),
      };
    case 'tv':
      return {
        ...base,
        role: 'tv',
        lanAddresses: extras.lanAddresses,
        totals: SHOW_CONFIG.showRunningTotalsOnTv ? totals(state) : null,
        game: gameView(viewer),
      };
    case 'player': {
      const me = state.contestants.find((c) => c.id === viewer.contestantId);
      if (!me) return buildView(state, { role: 'guest' }, env, extras);
      return { ...base, role: 'player', me: publicContestant(me, extras), game: gameView(viewer) };
    }
    default:
      return {
        ...base,
        role: 'guest',
        joinOpen: state.phase === 'lobby' && state.contestants.length < capacity(env),
        takenColours: state.contestants.map((c) => c.colour),
        contestantCount: capacity(env),
      };
  }
}
