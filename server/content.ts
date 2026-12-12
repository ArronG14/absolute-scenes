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
export function loadWholeShow(root: string, testTimings = false): WholeShowConfig {
  const whole = JSON.parse(fs.readFileSync(path.join(root, 'content/show/whole-show.json'), 'utf8')) as WholeShowConfig;
  if (testTimings && whole.media?.introCues) {
    // e2e: a few seconds per introduction instead of 47–86 s (cue order and applause rules unchanged).
    for (const [id, c] of Object.entries(whole.media.introCues)) {
      if (id.startsWith('_') || typeof c !== 'object') continue;
      whole.media.introCues[id] = { duration: 3, build: [0.5], spotlights: 1, converge: c.converge === undefined ? undefined : 1.5, reveal: 2, nameEnd: 3, applause: 1.5 };
    }
  }
  // Phase 3.1: QB_DISABLED_GAMES overrides whole-show.json → disabledGames (comma-separated lineup ids; empty = none).
  if (process.env.QB_DISABLED_GAMES !== undefined) whole.disabledGames = process.env.QB_DISABLED_GAMES.split(',').map((x) => x.trim()).filter(Boolean);
  return whole;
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
    backChat: read(root, '09-back-chat.json'),
    perfectTiming: read(root, '10-perfect-timing.json'),
    outlasted: read(root, '11-outlasted.json'),
  };
  if (testTimings) {
    Object.assign(bundle.bigFatQuiz.settings, { revealMsPerWord: 50, typedSeconds: 6, multipleChoiceSeconds: 4, trueFalseSeconds: 4 });
    Object.assign(bundle.bullshitOrBritain.settings, { revealMsPerWord: 40, votingSeconds: 5 });
    Object.assign(bundle.outOfOrder.settings, { arrangeSeconds: 8, entranceMs: 600 });
    Object.assign(bundle.shotInTheDark.settings, { guessSeconds: 8 });
    Object.assign(bundle.theConnection.settings, { timedFreezeSeconds: 4 });
    Object.assign(bundle.specialistRound.settings, { turnSeconds: 12 });
    // Perfect Timing: GO still 5–10 s (the agreed minimum is part of what the tests check); short announcements.
    bundle.perfectTiming.settings.announceMs = { first: 1200, intro: 800, contestant: 1200, host: 1200 };
    bundle.blindBet.settings.prediction = { ...bundle.blindBet.settings.prediction, revealMs: 2500 };
    const spec = bundle.specialistRound.settings;
    if (spec.prediction) spec.prediction = { ...spec.prediction, revealMs: 2500 };
    if (spec.wheel) spec.wheel = { spinMs: 2500, lastMs: 1500 };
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
  finaleTrailer: 'Grand finale trailer (video — retired 12 Dec, not played)',
  'finale-intro': 'Grand Finale introduction (narration)',
  'finale-third-alise': 'Third place: Alise (narration)',
  'finale-third-keisha': 'Third place: Keisha (narration)',
  'finale-third-keira': 'Third place: Keira (narration)',
  'finale-winner-alise': 'Champion: Alise (narration)',
  'finale-winner-keisha': 'Champion: Keisha (narration)',
  'finale-winner-keira': 'Champion: Keira (narration)',
  hostPortrait: 'Host portrait (optional image)',
  logo: 'Show logo artwork (optional — the app draws its own logo)',
};

/** Owner media slots (Phase 2 §11): configured path + whether the file is on the laptop. */
export function showMediaStatus(mediaDir: string, whole: WholeShowConfig, showDir = path.join(mediaDir, 'show')): ShowMediaStatus[] {
  const m = whole.media;
  const slots: [string, string | null][] = [
    ['openingTrailer', m.openingTrailer],
    ['hostEntrance', m.hostEntrance],
    ...Object.entries(m.contestantIntros ?? {}).map(([id, src]) => [`introduce-${id}`, src] as [string, string]),
    ['finaleTrailer', m.finaleTrailer],
    // 12 Dec: the Grand Finale narrations (intro, third place and champion for each contestant).
    ['finale-intro', m.finaleNarration?.intro ?? null],
    ...Object.entries(m.finaleNarration?.third ?? {}).map(([id, src]) => [`finale-third-${id}`, src] as [string, string]),
    ...Object.entries(m.finaleNarration?.winner ?? {}).map(([id, src]) => [`finale-winner-${id}`, src] as [string, string]),
    ['hostPortrait', m.hostPortrait],
    ['logo', m.logo ?? null],
  ];
  return slots.map(([slot, src]) => {
    const base = src?.startsWith('show/') ? showDir : mediaDir;
    const file = src ? path.resolve(base, src.startsWith('show/') ? src.slice(5) : src) : null;
    const ok = !!file && file.startsWith(path.resolve(base) + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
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
