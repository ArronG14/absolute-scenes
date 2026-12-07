import content from '../../content/games/01-big-fat-quiz.json';
import type { BfqContent } from '../../src/engine/games/bigFatQuiz/content';
import { createRegistry } from '../../src/engine/games/registry';
import {
  buildView,
  createShowState,
  hostAction,
  join,
  playerAction,
  tick,
  type EngineEnv,
} from '../../src/engine/show';
import type { ShowAction } from '../../src/shared/protocol';
import type { ShowState } from '../../src/shared/types';

export const bfqContent = content as BfqContent;

/** A tiny deterministic harness around the pure show engine. */
export function harness(overrides: Partial<BfqContent['settings']> = {}) {
  const c: BfqContent = { ...bfqContent, settings: { ...bfqContent.settings, ...overrides } };
  const modules = createRegistry({ bigFatQuiz: c });
  let n = 0;
  let now = 1_000_000;
  const env = (): EngineEnv => ({
    now,
    modules,
    token: () => `tok${++n}xxxxxxxxxxxx`,
    code: () => 'TEST1',
  });
  let state: ShowState = createShowState(env());

  const h = {
    content: c,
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
    join(name: string, colour: string) {
      const r = join(state, { sessionId: state.sessionId, name, colour }, env());
      state = r.state;
      return r.contestant;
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
      h.host({ type: 'show.startTrailer' });
      h.host({ type: 'show.introduceGame' });
      h.host({ type: 'show.startGame' });
      return [a.id, b.id, d.id] as const;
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
