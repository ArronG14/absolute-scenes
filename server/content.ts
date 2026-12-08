/**
 * Loads every implemented game's content from /content. Content is data:
 * questions, answers, sources, timers and placeholder points can be edited
 * without touching game logic. QB_TEST_TIMINGS shortens timers for e2e tests.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GameContentBundle } from '../src/engine/games/registry';
import type { WholeShowConfig } from '../src/shared/social';
import type { ShowMediaStatus } from '../src/shared/production';
import type { ProductionCopy } from '../src/engine/desk';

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

/** Host production copy: Your Cue lines and per-game talking points (host-only). */
export function loadProductionCopy(root: string): ProductionCopy {
  const raw = JSON.parse(fs.readFileSync(path.join(root, 'content/show/production.json'), 'utf8')) as ProductionCopy;
  return { cues: raw.cues ?? {}, games: raw.games ?? {} };
}

const SLOT_LABELS: Record<string, string> = {
  openingTrailer: 'Opening trailer (video)',
  hostEntrance: 'Host entrance announcement (audio)',
  'introduce-alise': 'Alise introduction (audio)',
  'introduce-keisha': 'Keisha introduction (audio)',
  'introduce-keira': 'Keira introduction (audio)',
  finaleTrailer: 'Grand finale trailer (video)',
  hostPortrait: 'Host portrait (optional image)',
};

/** Owner media slots (Phase 2 §11): configured path + whether the file is on the laptop. */
export function showMediaStatus(mediaDir: string, whole: WholeShowConfig): ShowMediaStatus[] {
  const m = whole.media;
  const slots: [string, string | null][] = [
    ['openingTrailer', m.openingTrailer],
    ['hostEntrance', m.hostEntrance],
    ...Object.entries(m.contestantIntros ?? {}).map(([id, src]) => [`introduce-${id}`, src] as [string, string]),
    ['finaleTrailer', m.finaleTrailer],
    ['hostPortrait', m.hostPortrait],
  ];
  return slots.map(([slot, src]) => {
    const file = src ? path.resolve(mediaDir, src) : null;
    const ok = !!file && file.startsWith(path.resolve(mediaDir) + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
    return { slot, label: SLOT_LABELS[slot] ?? slot, src, exists: ok, bytes: ok ? fs.statSync(file!).size : 0 };
  });
}

/** Live immunity designations must point at a real question (content changes could silently break them). */
export function immunityWarnings(bundle: GameContentBundle, whole: WholeShowConfig): string[] {
  const known = new Set<string>([
    ...bundle.bigFatQuiz.stages.flatMap((st) => st.questions.map((q) => `big-fat-quiz:${q.id}`)),
    ...bundle.bullshitOrBritain.headlines.map((h) => `bullshit-or-britain:${h.id}`),
    ...bundle.theConnection.questions.map((q) => `the-connection:${q.id}`),
    ...bundle.nameThatTune.tracks.map((t) => `name-that-tune:${t.id}`),
    ...bundle.finishThatLyric.challenges.map((c) => `finish-that-lyric:${c.id}`),
  ]);
  return whole.immunity.live.filter((d) => !known.has(d.match)).map((d) => `Immunity designation ${d.id} (${d.match}) matches no question in the current content`);
}
