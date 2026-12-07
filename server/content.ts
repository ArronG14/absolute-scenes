/**
 * Loads every implemented game's content from /content. Content is data:
 * questions, answers, sources, timers and placeholder points can be edited
 * without touching game logic. QB_TEST_TIMINGS shortens timers for e2e tests.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GameContentBundle } from '../src/engine/games/registry';
import type { WholeShowConfig } from '../src/shared/social';

/** Whole-show configuration: host name, first House Rule, trailer, intermission music, immunity designations. */
export function loadWholeShow(root: string): WholeShowConfig {
  return JSON.parse(fs.readFileSync(path.join(root, 'content/show/whole-show.json'), 'utf8')) as WholeShowConfig;
}

const read = <T>(root: string, file: string): T => JSON.parse(fs.readFileSync(path.join(root, 'content/games', file), 'utf8')) as T;

export function loadAllContent(root: string, testTimings: boolean): GameContentBundle {
  const bundle: GameContentBundle = {
    bigFatQuiz: read(root, '01-big-fat-quiz.json'),
    bullshitOrBritain: read(root, '02-bullshit-or-britain.json'),
    outOfOrder: read(root, '03-out-of-order.json'),
    shotInTheDark: read(root, '04-a-shot-in-the-dark.json'),
    theConnection: read(root, '05-the-connection.json'),
    specialistRound: read(root, '07-specialist-round.json'),
    blindBet: read(root, '08-the-blind-bet.json'),
    nameThatTune: read(root, '06a-name-that-tune.json'),
    finishThatLyric: read(root, '06b-finish-that-lyric.json'),
  };
  if (testTimings) {
    Object.assign(bundle.bigFatQuiz.settings, { revealMsPerWord: 50, typedSeconds: 6, multipleChoiceSeconds: 4, trueFalseSeconds: 4 });
    Object.assign(bundle.bullshitOrBritain.settings, { revealMsPerWord: 40, votingSeconds: 5 });
    Object.assign(bundle.outOfOrder.settings, { arrangeSeconds: 8, entranceMs: 600 });
    Object.assign(bundle.shotInTheDark.settings, { guessSeconds: 8 });
    Object.assign(bundle.theConnection.settings, { timedFreezeSeconds: 4 });
    Object.assign(bundle.specialistRound.settings, { turnSeconds: 12 });
  }
  return bundle;
}
