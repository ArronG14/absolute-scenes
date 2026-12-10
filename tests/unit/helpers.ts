import content from '../../content/games/01-big-fat-quiz.json';
import bobJson from '../../content/games/02-bullshit-or-britain.json';
import type { BobContent } from '../../src/engine/games/bullshitOrBritain/content';
import oooJson from '../../content/games/03-out-of-order.json';
import type { OooContent } from '../../src/engine/games/outOfOrder/content';
import sitdJson from '../../content/games/04-a-shot-in-the-dark.json';
import type { SitdContent } from '../../src/engine/games/shotInTheDark/content';
import connJson from '../../content/games/05-the-connection.json';
import type { ConnContent } from '../../src/engine/games/theConnection/content';
import specJson from '../../content/games/07-specialist-round.json';
import type { SpecContent, SpecQuestion } from '../../src/engine/games/specialistRound/content';
import bbJson from '../../content/games/08-the-blind-bet.json';
import type { BbContent } from '../../src/engine/games/blindBet/content';
import nttJson from '../../content/games/06a-name-that-tune.json';
import type { NttContent } from '../../src/engine/games/nameThatTune/content';
import ftlJson from '../../content/games/06b-finish-that-lyric.json';
import type { FtlContent } from '../../src/engine/games/finishThatLyric/content';
import bcJson from '../../content/games/09-back-chat.json';
import ptJson from '../../content/games/10-perfect-timing.json';
import type { PtContent } from '../../src/engine/games/perfectTiming/content';
import olJson from '../../content/games/11-outlasted.json';
import type { OlContent } from '../../src/engine/games/outlasted/content';
import type { BcContent } from '../../src/engine/games/backChat/content';
import wholeJson from '../../content/show/whole-show.json';
import type { WholeShowConfig } from '../../src/shared/social';
import type { BfqContent } from '../../src/engine/games/bigFatQuiz/content';
import { createRegistry } from '../../src/engine/games/registry';
import {
  buildView,
  createShowState,
  hostAction,
  join,
  playerAction,
  tick,
  tvAction,
  type EngineEnv,
} from '../../src/engine/show';
import type { ShowAction } from '../../src/shared/protocol';
import { SHOW_CONFIG } from '../../src/config/show';
import { loadProductionCopy } from '../../server/content';
import type { ShowState } from '../../src/shared/types';

export const bfqContent = content as BfqContent;
export const bobContent = bobJson as BobContent;
export const oooContent = oooJson as OooContent;
export const sitdContent = sitdJson as SitdContent;
export const connContent = connJson as ConnContent;
export const specContent = specJson as SpecContent;
export const bbContent = bbJson as BbContent;
export const nttContent = nttJson as NttContent;
export const ptContent = ptJson as PtContent;
export const olContent = olJson as unknown as OlContent;
export const ftlContent = ftlJson as FtlContent;
export const bcContent = bcJson as unknown as BcContent;
/** Test-only family names (the real ones live in data/private, never in the repository). */
export const TEST_FAMILY = ['Fam Test Alpha', 'Fam Test Bravo', 'Fam Test Charlie'];
export const wholeShow = wholeJson as unknown as WholeShowConfig;
const COPY = loadProductionCopy(process.cwd());

/** A tiny deterministic harness around the pure show engine. */
export interface HarnessOptions {
  bob?: Partial<BobContent['settings']>;
  ooo?: Partial<OooContent['settings']>;
  sitd?: Partial<SitdContent['settings']>;
  rehearsal?: boolean;
  privateGuestBank?: () => SpecQuestion[] | null;
  bb?: BbContent;
  whole?: WholeShowConfig;
  /** Deterministic draws for tied rounds (default 0 → first tied winner). */
  random?: () => number;
  /** Back Chat family names for the live show (default TEST_FAMILY; null → stand-ins). */
  family?: string[] | null;
  /** Start time (default 1_000_000; use a real epoch for code that only shifts real timestamps). */
  startNow?: number;
  /** Phase 3.3: join() stops after the profile (no tour / briefing / ready). */
  noOnboarding?: boolean;
  /** Game 06A bank override (e.g. without the curated order, so tests can address tracks by id order). */
  ntt?: NttContent;
  pt?: PtContent;
}

export function harness(overrides: Partial<BfqContent['settings']> = {}, opts: HarnessOptions = {}) {
  const c: BfqContent = { ...bfqContent, settings: { ...bfqContent.settings, ...overrides } };
  const modules = createRegistry({
    bigFatQuiz: c,
    bullshitOrBritain: { ...bobContent, settings: { ...bobContent.settings, ...opts.bob } },
    outOfOrder: { ...oooContent, settings: { ...oooContent.settings, ...opts.ooo } } as OooContent,
    shotInTheDark: { ...sitdContent, settings: { ...sitdContent.settings, ...opts.sitd } } as SitdContent,
    theConnection: connContent,
    specialistRound: specContent,
    blindBet: opts.bb ?? bbContent,
    nameThatTune: opts.ntt ?? nttContent,
    finishThatLyric: ftlContent,
    backChat: bcContent,
    perfectTiming: opts.pt ?? ptContent,
    outlasted: olContent,
  }, { getPrivateGuestBank: opts.privateGuestBank, getBackChatFamily: () => (opts.family === undefined ? TEST_FAMILY : opts.family) });
  let n = 0;
  let now = opts.startNow ?? 1_000_000;
  const env = (): EngineEnv => ({
    now,
    modules,
    token: () => `tok${++n}xxxxxxxxxxxx`,
    code: () => 'TEST1',
    rehearsal: opts.rehearsal,
    whole: opts.whole ?? wholeShow,
    copy: COPY,
    random: opts.random ?? (() => 0),
  });
  let state: ShowState = createShowState(env());

  const h = {
    content: c,
    /** The engine environment at the current harness time. */
    env() {
      return env();
    },
    get state() {
      return state;
    },
    set state(s: ShowState) {
      state = s;
    },
    get now() {
      return now;
    },
    advance(ms: number) {
      now += ms;
      const next = tick(state, env());
      if (next) state = next;
    },
    /**
     * Host experience amendment (10 Dec): major announcements hold until the Host clears the TV. Advances `ms`, then
     * clears every held announcement on the TV (and any that follow from the queue), as the Host would.
     */
    clearTv(ms = 100) {
      h.advance(ms);
      for (let i = 0; i < 20; i++) {
        const o = state.social?.overlays[0];
        if (!o || o.shownAt === null || o.endsAt !== null || o.kind === 'pause' || o.kind === 'intermission') break;
        h.host({ type: 'social', action: { type: 'dismissOverlay', overlayId: o.id } } as never);
        h.advance(10);
      }
    },
    /** Claims the next free roster identity and submits a profile (display name + colour). */
    join(name: string, colour: string, quote = 'Here to win.') {
      const rosterId = SHOW_CONFIG.roster.find((r) => !state.contestants.some((c) => c.id === r.id))?.id ?? 'nobody';
      // Atomic for tests: claim + profile both succeed, or nothing changes.
      const r = join(state, { sessionId: state.sessionId, rosterId }, env());
      state = playerAction(r.state, rosterId, { type: 'submit', name, colour, quote, portrait: null }, env(), 'profile').state;
      // Phase 3.3: the phone tour, the confidential briefing and I'M READY (unless a test wants to stop short).
      if (!opts.noOnboarding) for (const step of ['orientation', 'briefing', 'ready']) state = playerAction(state, rosterId, { type: 'onboard', step }, env(), 'profile').state;
      return state.contestants.find((c) => c.id === rosterId)!;
    },
    host(action: ShowAction) {
      state = hostAction(state, action, env()).state;
    },
    game(action: { type: string; [k: string]: unknown }) {
      h.host({ type: 'game', action });
    },
    player(cid: string, action: { type: string; [k: string]: unknown }) {
      state = playerAction(state, cid, action, env()).state;
    },
    /** A phone's whole-show action (House Rule proposals). */
    playerSocial(cid: string, action: { type: string; [k: string]: unknown }) {
      state = playerAction(state, cid, action, env(), 'social').state;
    },
    /** Like player() but returns the full outcome (silent / privateTo). */
    playerOutcome(cid: string, action: { type: string; [k: string]: unknown }) {
      const o = playerAction(state, cid, action, env());
      state = o.state;
      return o;
    },
    view(viewer: Parameters<typeof buildView>[1]) {
      return buildView(state, viewer, env(), { connected: new Set(), devices: [], lanAddresses: [] }) as any;
    },
    hostGame() {
      return h.view({ role: 'host' }).game;
    },
    /** Joins three contestants and runs the show into Game 01's first stage intro. */
    startGame() {
      const a = h.join('Alice', 'tomato');
      const b = h.join('Bob', 'cobalt');
      const d = h.join('Dee', 'mint');
      h.openShow();
      h.host({ type: 'show.introduceGame' }); // Act I title
      h.host({ type: 'show.introduceGame' }); // Game 1 title sequence
      h.host({ type: 'show.startGame' });
      return [a.id, b.id, d.id] as const;
    },
    /** A TV report (trailer ended, intro cue). */
    tv(action: ShowAction) {
      state = tvAction(state, action, env()).state;
    },
    /** A contestant phone's ceremony action (Phase 2.1 handover). */
    ceremony(cid: string, action: { type: string; [k: string]: unknown }) {
      state = playerAction(state, cid, action, env(), 'ceremony').state;
    },
    /** The current ceremony instance (Phase 2.1). */
    get instance() {
      return state.production!.ceremony!.instance;
    },
    /** Phase 2.1: the three contestant-led intros (TV reveal + applause reports, phone handovers) → host-ready. */
    runIntros() {
      for (let i = 0; i < 3; i++) {
        h.tv({ type: 'tv.introCue', instance: h.instance, cue: 'reveal' });
        h.tv({ type: 'tv.introCue', instance: h.instance, cue: 'applauseDone' });
        h.ceremony(state.contestants[i].id, { type: 'handover', instance: h.instance });
      }
    },
    /** Host-ready → the host's entrance → his card holds → Continue show (live welcome). */
    runHostIntro() {
      h.host({ type: 'show.startHostIntro' });
      h.tv({ type: 'tv.introCue', instance: h.instance, cue: 'reveal' });
      h.tv({ type: 'tv.introCue', instance: h.instance, cue: 'applauseDone' });
      h.host({ type: 'show.continueShow' });
    },
    /** Opening ceremony from the lobby to the Headmaster (trailer → three contestant-led intros → host entrance → welcome → Headmaster). */
    openShow() {
      h.host({ type: 'show.startTrailer' });
      h.host({ type: 'show.skipTrailer' });
      h.runIntros();
      h.runHostIntro();
      h.host({ type: 'show.headmaster' });
    },
    /** From the ROUND COMPLETE hold: reveal, then continue to the next game (privilege deferred if unwritten). */
    finishRound() {
      if (state.phase === 'game') h.host({ type: 'show.finishGame' });
      if (state.social?.rounds.find((r) => r.gameIndex === state.gameIndex)?.stage === 'holding') h.host({ type: 'show.revealRound' });
      h.host({ type: 'show.endRound' });
    },
    /** Joins three contestants and jumps straight to game `index` (0-based), started. */
    startAt(index: number) {
      const a = h.join('Alice', 'tomato');
      const b = h.join('Bob', 'cobalt');
      const d = h.join('Dee', 'mint');
      state = { ...state, phase: 'gameIntro', gameIndex: index, production: { ...state.production!, introsDone: true } };
      h.host({ type: 'show.startGame' });
      return [a.id, b.id, d.id] as const;
    },
    /** Rehearsal jump (Director's Cut: the round's own Wheel of Chaos comes first) → the game's ready card. */
    jump(gameIndex: number, resetScores = false) {
      h.host({ type: 'show.jumpToGame', gameIndex, ...(resetScores ? { resetScores: true } : {}) } as ShowAction);
      if (state.phase === 'wheel') {
        h.host({ type: 'show.wheelFinish' });
        h.host({ type: 'show.introduceGame' });
      }
    },
    game0() {
      return h.view({ role: 'host' }).game;
    },
    next() {
      h.game({ type: 'next', from: h.hostGame().cursor });
    },
    qid(): string {
      return h.hostGame().question.id;
    },
  };
  return h;
}
