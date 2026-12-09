/**
 * Game 01 — The Big Fat Quiz of 2026.
 * Implements docs/games/01-big-fat-quiz.md. Pure, deterministic reducers:
 * all time comes from ctx.now, all mutations happen on a cloned state.
 */
import { reject } from '../../errors';
import { createBuzzer, excludeWinner, openBuzzers, tryBuzz } from '../../mechanics/buzzer';
import {
  completeReveal,
  createReveal,
  freezeReveal,
  revealEndsAt,
  startReveal,
} from '../../../shared/reveal';
import type { GameContext, GameModule, Viewer } from '../types';
import { CHOICE_LABELS, type BfqContent, type BfqQuestion, type StageKind } from './content';
import type {
  BfqState,
  ChoiceRun,
  FffRun,
  HostGameView,
  HostTypedSub,
  PlayerControl,
  PlayerGameView,
  PlayerResult,
  QuestionRun,
  Step,
  TvGameView,
  TvSub,
  TypedRun,
} from './types';

export const BFQ_ID = 'big-fat-quiz';
const MAX_TYPED_LENGTH = 120;

type Action = { type: string; [k: string]: unknown };

export function buildSteps(content: BfqContent): Step[] {
  const steps: Step[] = [];
  content.stages.forEach((stage, stageIndex) => {
    steps.push({ type: 'stageIntro', stageIndex });
    stage.questions.forEach((_, questionIndex) => steps.push({ type: 'question', stageIndex, questionIndex }));
  });
  return steps;
}

export function createBigFatQuiz(content: BfqContent): GameModule<BfqState> {
  const steps = buildSteps(content);
  const totalQuestions = content.stages.reduce((n, s) => n + s.questions.length, 0);
  const s = content.settings;

  const stepAt = (cursor: number): Step | null => steps[cursor] ?? null;
  const questionFor = (step: Step | null): BfqQuestion | null =>
    step?.type === 'question' ? content.stages[step.stageIndex].questions[step.questionIndex] : null;
  const kindFor = (step: Step | null): StageKind | null => (step ? content.stages[step.stageIndex].kind : null);

  function createRun(step: Step, ctx: GameContext): QuestionRun | null {
    const q = questionFor(step);
    if (!q) return null;
    const kind = kindFor(step)!;
    const reveal = createReveal(q.text, s.revealMsPerWord);
    if (kind === 'fastestFinger') {
      return {
        kind,
        qid: q.id,
        status: 'ready',
        reveal,
        buzzer: createBuzzer(ctx.contestantIds),
        buzzedAt: null,
        attempts: [],
        awarded: {},
        judgedAt: null,
      };
    }
    if (kind === 'typed') {
      return {
        kind,
        qid: q.id,
        status: 'ready',
        reveal,
        startedAt: null,
        deadline: null,
        closedAt: null,
        closeReason: null,
        subs: Object.fromEntries(
          ctx.contestantIds.map((id) => [
            id,
            { draft: '', text: null, lockedAt: null, lockedByContestant: false, grade: null, autoGraded: false },
          ]),
        ),
        awarded: {},
        revealedAt: null,
      };
    }
    return {
      kind,
      qid: q.id,
      status: 'ready',
      reveal,
      opensAt: null,
      deadline: null,
      openNotified: false,
      closedAt: null,
      closeReason: null,
      subs: Object.fromEntries(
        ctx.contestantIds.map((id) => [
          id,
          { selection: null, locked: false, lockedAt: null, autoLocked: false, correct: null },
        ]),
      ),
      awarded: {},
      revealedAt: null,
    };
  }

  function isTerminal(run: QuestionRun | null): boolean {
    if (!run) return true;
    if (run.kind === 'fastestFinger') return run.status === 'correct' || run.status === 'unanswered';
    return run.status === 'revealed';
  }

  function requireRun(state: BfqState, action: Action): QuestionRun {
    const run = state.run;
    if (!run) reject('No question is active');
    if (action.qid !== run.qid) reject('Stale action: that question is no longer active');
    return run;
  }

  // ----- typed helpers -----
  function closeTyped(run: TypedRun, reason: TypedRun['closeReason'], now: number) {
    run.status = 'closed';
    run.closedAt = now;
    run.closeReason = reason;
    for (const sub of Object.values(run.subs)) {
      if (sub.text === null) {
        // Proposed default: lock any current draft at timeout.
        sub.text = sub.draft.trim();
        sub.lockedAt = now;
      }
      if (sub.text === '' && sub.grade === null) {
        sub.grade = false;
        sub.autoGraded = true;
      }
    }
  }

  // ----- choice helpers -----
  function correctFor(run: ChoiceRun): string {
    return questionFor(stepAtQid(run.qid))!.correct!;
  }
  function stepAtQid(qid: string): Step | null {
    return steps.find((st) => questionFor(st)?.id === qid) ?? null;
  }
  function validOptions(run: ChoiceRun): string[] {
    return run.kind === 'trueFalse' ? ['true', 'false'] : [...CHOICE_LABELS];
  }
  function closeChoice(run: ChoiceRun, reason: ChoiceRun['closeReason'], now: number) {
    run.status = 'closed';
    run.closedAt = now;
    run.closeReason = reason;
    const correct = correctFor(run);
    for (const sub of Object.values(run.subs)) {
      if (!sub.locked && sub.selection && s.autoLockSelectionOnTimeout) {
        sub.locked = true;
        sub.lockedAt = now;
        sub.autoLocked = true;
      }
      // Unanswered (or unconfirmed without auto-lock) counts as incorrect.
      sub.correct = sub.locked && sub.selection === correct;
    }
  }

  function tickRun(run: QuestionRun, now: number): boolean {
    if (run.kind === 'typed' && run.status === 'open' && run.deadline !== null && now >= run.deadline) {
      closeTyped(run, 'timeout', now);
      return true;
    }
    if (run.kind === 'multipleChoice' || run.kind === 'trueFalse') {
      if (run.status !== 'open') return false;
      if (run.deadline !== null && now >= run.deadline) {
        closeChoice(run, 'timeout', now);
        return true;
      }
      if (!run.openNotified && run.opensAt !== null && now >= run.opensAt) {
        run.openNotified = true;
        return true;
      }
    }
    return false;
  }

  const module: GameModule<BfqState> = {
    id: BFQ_ID,

    create() {
      return { cursor: 0, run: null };
    },

    // Whole-show: a question accepting buzzes/answers is live (no takeovers, no pause).
    live: (st) => !!st.run && (st.run.kind === 'fastestFinger' ? st.run.status === 'live' || st.run.status === 'buzzed' : st.run.status === 'open'),
    isComplete(state) {
      return state.cursor >= steps.length;
    },

    tick(state, ctx) {
      return state.run ? tickRun(state.run, ctx.now) : false;
    },

    host(state, action, ctx) {
      const now = ctx.now;
      if (action.type === 'next') {
        if (action.from !== state.cursor) reject('Stale action: already advanced');
        if (state.cursor >= steps.length) reject('Game is already complete');
        if (!isTerminal(state.run)) reject('Finish this question before advancing');
        state.cursor += 1;
        const step = stepAt(state.cursor);
        state.run = step ? createRun(step, ctx) : null;
        return;
      }

      const run = requireRun(state, action);
      const points = s.points[run.kind];

      if (action.type === 'startQuestion') {
        if (run.status !== 'ready') reject('Question already started');
        run.reveal = startReveal(run.reveal, now);
        if (run.kind === 'fastestFinger') {
          run.status = 'live';
          run.buzzer.eligible = [...ctx.contestantIds];
          openBuzzers(run.buzzer);
        } else if (run.kind === 'typed') {
          run.status = 'open';
          run.startedAt = now;
          run.deadline = now + s.typedSeconds * 1000;
        } else {
          run.status = 'open';
          const seconds = run.kind === 'trueFalse' ? s.trueFalseSeconds : s.multipleChoiceSeconds;
          const revealEnd = revealEndsAt(run.reveal) ?? now;
          run.opensAt = revealEnd + run.reveal.msPerWord;
          run.deadline = run.opensAt + seconds * 1000;
        }
        return;
      }

      if (run.kind === 'fastestFinger') {
        switch (action.type) {
          case 'judge': {
            if (run.status !== 'buzzed' || !run.buzzer.winner) reject('Nobody is waiting for a judgement');
            const winner = run.buzzer.winner;
            const correct = action.correct === true;
            run.attempts.push({ contestantId: winner, correct, at: now });
            run.judgedAt = now;
            // Stats (Phase 2 §10): one graded answer per attempt; a correct answer after a wrong one is a steal.
            ctx.track(`${run.qid}:attempt${run.attempts.length}`, winner, correct ? 'correct' : 'incorrect');
            if (correct && run.attempts.some((a) => !a.correct)) ctx.track(`${run.qid}:steal`, winner, 'steal');
            if (correct) {
              run.status = 'correct';
              run.reveal = completeReveal(run.reveal);
              if (ctx.award(`${BFQ_ID}:${run.qid}`, winner, points, `Fastest Finger ${run.qid}`)) {
                run.awarded[winner] = points;
              }
              return { undoLabel: `Marked ${ctx.nameOf(winner)} correct` };
            }
            // Correction 04 (producer): no Activate Steal. The wrong contestant is locked out of this attempt
            // cycle and the buzzers reopen at once for everyone still eligible; once all three have been wrong,
            // the lockouts clear and everyone can buzz again. Repeats until a correct answer or the Host reveals.
            excludeWinner(run.buzzer);
            if (run.buzzer.eligible.length === 0) run.buzzer.eligible = [...ctx.contestantIds];
            openBuzzers(run.buzzer);
            run.reveal = startReveal(run.reveal, now);
            run.status = 'live';
            return { undoLabel: `Marked ${ctx.nameOf(winner)} incorrect` };
          }
          case 'activateSteal': {
            // Legacy only (a question saved mid-steal before Correction 04); the host desk no longer offers it.
            if (run.status !== 'incorrect') reject('Steal is not available now');
            if (run.buzzer.eligible.length === 0) reject('Nobody is left to steal');
            openBuzzers(run.buzzer);
            run.reveal = startReveal(run.reveal, now);
            run.status = 'live';
            return;
          }
          case 'revealAnswer': {
            if (run.status !== 'incorrect' && run.status !== 'live') reject('Cannot reveal the answer now');
            run.buzzer.open = false;
            run.buzzer.winner = null;
            run.reveal = completeReveal(run.reveal);
            run.status = 'unanswered';
            run.judgedAt = now;
            return { undoLabel: 'Revealed the answer (no points)' };
          }
        }
        reject(`Unknown action ${action.type}`);
      }

      if (run.kind === 'typed') {
        switch (action.type) {
          case 'grade': {
            if (run.status !== 'open' && run.status !== 'closed') reject('Grading is closed');
            const sub = run.subs[action.contestantId as string];
            if (!sub) reject('Unknown contestant');
            if (sub.text === null) reject('That answer has not been locked in yet');
            sub.grade = action.correct === true;
            sub.autoGraded = false;
            return;
          }
          case 'endSubmissions': {
            if (run.status !== 'open') reject('Submissions are not open');
            closeTyped(run, 'host', now);
            return;
          }
          case 'reveal': {
            if (run.status !== 'closed') reject('Submissions must be closed before the reveal');
            if (Object.values(run.subs).some((x) => x.grade === null)) reject('Grade every answer first');
            run.status = 'revealed';
            run.revealedAt = now;
            run.reveal = completeReveal(run.reveal);
            for (const [cid, sub] of Object.entries(run.subs)) {
              if (sub.grade && ctx.award(`${BFQ_ID}:${run.qid}:${cid}`, cid, points, `Typed ${run.qid}`)) {
                run.awarded[cid] = points;
              }
              // Blank answers are unattempted (excluded from accuracy).
              if (sub.text) ctx.track(`${run.qid}:${cid}`, cid, sub.grade ? 'correct' : 'incorrect');
            }
            return { undoLabel: 'Revealed typed answers' };
          }
        }
        reject(`Unknown action ${action.type}`);
      }

      // multiple choice / true-false
      if (action.type === 'reveal') {
        if (run.status !== 'closed') reject('Submissions are still open');
        run.status = 'revealed';
        run.revealedAt = now;
        run.reveal = completeReveal(run.reveal);
        for (const [cid, sub] of Object.entries(run.subs)) {
          if (sub.correct && ctx.award(`${BFQ_ID}:${run.qid}:${cid}`, cid, points, `${run.kind} ${run.qid}`)) {
            run.awarded[cid] = points;
          }
          if (sub.selection !== null) ctx.track(`${run.qid}:${cid}`, cid, sub.correct ? 'correct' : 'incorrect');
        }
        return;
      }
      reject(`Unknown action ${action.type}`);
    },

    player(state, cid, action, ctx) {
      const now = ctx.now;
      const run = requireRun(state, action);

      if (run.kind === 'fastestFinger') {
        if (action.type !== 'buzz') reject('Not a buzzer question');
        if (run.status !== 'live') reject('Buzzers are locked');
        const result = tryBuzz(run.buzzer, cid);
        if (result !== 'won') reject(result === 'ineligible' ? 'You are out for this question' : 'Too late');
        run.reveal = freezeReveal(run.reveal, now);
        run.status = 'buzzed';
        run.buzzedAt = now;
        ctx.track(`${run.qid}:buzz${run.attempts.length}`, cid, 'buzz');
        return;
      }

      if (run.kind === 'typed') {
        const sub = run.subs[cid];
        if (!sub) reject('Not a contestant in this question');
        if (run.status !== 'open') reject('Answers are closed');
        if (sub.text !== null) reject('Answer already locked in');
        const text = String(action.text ?? '').slice(0, MAX_TYPED_LENGTH);
        if (action.type === 'draft') {
          sub.draft = text;
          return { silent: true };
        }
        if (action.type === 'lock') {
          sub.draft = text;
          sub.text = text.trim();
          sub.lockedAt = now;
          sub.lockedByContestant = true;
          if (sub.text === '') {
            sub.grade = false;
            sub.autoGraded = true;
          }
          if (Object.values(run.subs).every((x) => x.text !== null)) closeTyped(run, 'allLocked', now);
          return;
        }
        reject(`Unknown action ${action.type}`);
      }

      // choice
      const sub = run.subs[cid];
      if (!sub) reject('Not a contestant in this question');
      if (run.status !== 'open') reject('Answers are closed');
      if (run.opensAt === null || now < run.opensAt) reject('Options are not open yet');
      if (sub.locked) reject('Answer already locked in');
      const option = action.option as string | undefined;
      if (option !== undefined && !validOptions(run).includes(option)) reject('Invalid option');
      if (action.type === 'select') {
        if (option === undefined) reject('Choose an option');
        sub.selection = option;
        return;
      }
      if (action.type === 'lock') {
        if (option !== undefined) sub.selection = option;
        if (!sub.selection) reject('Choose an option first');
        sub.locked = true;
        sub.lockedAt = now;
        if (Object.values(run.subs).every((x) => x.locked)) closeChoice(run, 'allLocked', now);
        return;
      }
      reject(`Unknown action ${action.type}`);
    },

    view(state, viewer, ctx) {
      return buildView(state, viewer, ctx);
    },
  };

  // ---------------- Views ----------------

  function baseView(state: BfqState) {
    const step = stepAt(state.cursor);
    const stage = step ? content.stages[step.stageIndex] : null;
    let questionNumber: number | null = null;
    let questionInStage: number | null = null;
    if (step?.type === 'question') {
      questionInStage = step.questionIndex + 1;
      questionNumber =
        content.stages.slice(0, step.stageIndex).reduce((n, st) => n + st.questions.length, 0) + questionInStage;
    }
    return {
      kind: 'bfq' as const,
      gameTitle: content.gameTitle,
      stepType: (step ? step.type : 'complete') as 'stageIntro' | 'question' | 'complete',
      cursor: state.cursor,
      totalSteps: steps.length,
      stage:
        step && stage
          ? {
              index: step.stageIndex,
              kind: stage.kind,
              title: stage.title,
              intro: stage.intro,
              questionCount: stage.questions.length,
            }
          : null,
      stageCount: content.stages.length,
      questionNumber,
      questionInStage,
      totalQuestions,
      timers: {
        typedSeconds: s.typedSeconds,
        multipleChoiceSeconds: s.multipleChoiceSeconds,
        trueFalseSeconds: s.trueFalseSeconds,
      },
    };
  }

  function officialAnswer(q: BfqQuestion, kind: StageKind): string {
    if (kind === 'multipleChoice') {
      const idx = CHOICE_LABELS.indexOf(q.correct as (typeof CHOICE_LABELS)[number]);
      return `${q.correct}: ${q.options?.[idx] ?? ''}`;
    }
    if (kind === 'trueFalse') return q.correct === 'true' ? 'True' : 'False';
    return q.answer ?? '';
  }

  function choiceAnswerText(q: BfqQuestion, kind: StageKind, selection: string | null): string | null {
    if (!selection) return null;
    if (kind === 'trueFalse') return selection === 'true' ? 'True' : 'False';
    const idx = CHOICE_LABELS.indexOf(selection as (typeof CHOICE_LABELS)[number]);
    return `${selection}: ${q.options?.[idx] ?? ''}`;
  }

  function buildView(state: BfqState, viewer: Viewer, ctx: GameContext) {
    const base = baseView(state);
    const step = stepAt(state.cursor);
    const q = questionFor(step);
    const run = state.run;
    const kind = kindFor(step);

    if (viewer.role === 'host') {
      let hostRun: HostGameView['run'] = run && run.kind !== 'typed' ? run : null;
      if (run?.kind === 'typed') {
        hostRun = {
          ...run,
          subs: Object.fromEntries(
            Object.entries(run.subs).map(([cid, sub]): [string, HostTypedSub] => [
              cid,
              {
                text: sub.text,
                locked: sub.text !== null,
                typing: sub.text === null && sub.draft.trim().length > 0,
                lockedByContestant: sub.lockedByContestant,
                grade: sub.grade,
                autoGraded: sub.autoGraded,
              },
            ]),
          ),
        };
      }
      const complete = state.cursor >= steps.length;
      const nextStep = stepAt(state.cursor + 1);
      const view: HostGameView = {
        ...base,
        viewer: 'host',
        question: q
          ? {
              id: q.id,
              text: q.text,
              answer: q.answer ?? (kind ? officialAnswer(q, kind) : null),
              options: q.options ?? null,
              correct: q.correct ?? null,
              hostNote: q.hostNote ?? null,
            }
          : null,
        run: hostRun,
        canAdvance: !complete && isTerminal(run),
        nextLabel: complete
          ? null
          : !nextStep
            ? 'Finish game'
            : nextStep.type === 'stageIntro'
              ? `Next: ${content.stages[nextStep.stageIndex].title}`
              : step?.type === 'stageIntro'
                ? 'First question'
                : 'Next question',
      };
      return view;
    }

    if (viewer.role === 'tv') {
      const revealed = isTerminal(run) && !!run;
      const view: TvGameView = {
        ...base,
        viewer: 'tv',
        question:
          q && kind
            ? {
                id: q.id,
                text: q.text,
                options: q.options ?? null,
                answer: revealed ? officialAnswer(q, kind) : null,
                correct: revealed ? (q.correct ?? null) : null,
              }
            : null,
        run: run && q && kind ? tvRun(run, q, kind, revealed) : null,
      };
      return view;
    }

    // player
    const cid = viewer.contestantId;
    const view: PlayerGameView = {
      ...base,
      viewer: 'player',
      qid: run?.qid ?? null,
      control: playerControl(run, cid, q, kind, ctx.now),
      result: playerResult(run, cid, q, kind),
    };
    return view;
  }

  function tvRun(run: QuestionRun, q: BfqQuestion, kind: StageKind, revealed: boolean) {
    const subs: Record<string, TvSub> = {};
    if (run.kind === 'typed') {
      for (const [cid, sub] of Object.entries(run.subs)) {
        subs[cid] = {
          locked: sub.text !== null,
          answer: revealed ? sub.text : null,
          correct: revealed ? sub.grade : null,
          points: revealed ? (run.awarded[cid] ?? 0) : 0,
        };
      }
    } else if (run.kind !== 'fastestFinger') {
      for (const [cid, sub] of Object.entries(run.subs)) {
        subs[cid] = {
          locked: sub.locked,
          answer: revealed ? choiceAnswerText(q, kind, sub.locked ? sub.selection : null) : null,
          correct: revealed ? sub.correct : null,
          points: revealed ? (run.awarded[cid] ?? 0) : 0,
        };
      }
    } else {
      for (const [cid, pts] of Object.entries(run.awarded)) {
        subs[cid] = { locked: true, answer: null, correct: true, points: pts };
      }
    }
    return {
      kind,
      qid: run.qid,
      status: run.status,
      reveal: run.reveal,
      opensAt: 'opensAt' in run ? run.opensAt : null,
      deadline: 'deadline' in run ? run.deadline : null,
      closedAt: 'closedAt' in run ? run.closedAt : null,
      revealedAt: 'revealedAt' in run ? run.revealedAt : null,
      winner: run.kind === 'fastestFinger' ? run.buzzer.winner ?? lastAttempt(run)?.contestantId ?? null : null,
      buzzedAt: run.kind === 'fastestFinger' ? run.buzzedAt : null,
      eligible: run.kind === 'fastestFinger' ? run.buzzer.eligible : [],
      attempts: run.kind === 'fastestFinger' ? run.attempts : [],
      judgedAt: run.kind === 'fastestFinger' ? run.judgedAt : null,
      subs,
    };
  }

  function lastAttempt(run: FffRun) {
    return run.attempts[run.attempts.length - 1];
  }

  function playerControl(
    run: QuestionRun | null,
    cid: string,
    q: BfqQuestion | null,
    kind: StageKind | null,
    now: number,
  ): PlayerControl {
    if (!run || !q || !kind) return { type: 'none', message: 'Eyes on the telly' };
    if (run.kind === 'fastestFinger') {
      let st: Extract<PlayerControl, { type: 'buzzer' }>['state'] = 'locked';
      if (run.status === 'correct' || run.status === 'unanswered') st = 'done';
      else if (run.buzzer.winner === cid) st = 'won';
      else if (!run.buzzer.eligible.includes(cid)) st = 'excluded';
      else if (run.buzzer.winner) st = 'lost';
      else if (run.status === 'live' && run.buzzer.open) st = 'active';
      return { type: 'buzzer', state: st, winnerId: run.buzzer.winner };
    }
    if (run.kind === 'typed') {
      const sub = run.subs[cid];
      const st =
        run.status === 'ready'
          ? 'waiting'
          : run.status === 'open'
            ? sub?.text !== null && sub
              ? 'locked'
              : 'open'
            : 'closed';
      return {
        type: 'typed',
        state: st,
        draft: sub?.draft ?? '',
        lockedText: sub?.text ?? null,
        deadline: run.deadline,
      };
    }
    const sub = run.subs[cid];
    const isOpenTime = run.opensAt !== null && now >= run.opensAt;
    const st =
      run.status === 'ready' || (run.status === 'open' && !isOpenTime)
        ? 'waiting'
        : run.status === 'open'
          ? sub?.locked
            ? 'locked'
            : 'open'
          : 'closed';
    const options =
      run.status !== 'ready' && isOpenTime
        ? run.kind === 'trueFalse'
          ? [
              { value: 'true', label: 'T', text: 'True' },
              { value: 'false', label: 'F', text: 'False' },
            ]
          : CHOICE_LABELS.map((label, i) => ({ value: label, label, text: q.options?.[i] ?? '' }))
        : null;
    return {
      type: 'choice',
      format: run.kind,
      state: st,
      opensAt: run.opensAt,
      deadline: run.deadline,
      options,
      selection: sub?.selection ?? null,
    };
  }

  function playerResult(
    run: QuestionRun | null,
    cid: string,
    q: BfqQuestion | null,
    kind: StageKind | null,
  ): PlayerResult | null {
    if (!run || !q || !kind || !isTerminal(run)) return null;
    const official = officialAnswer(q, kind);
    if (run.kind === 'fastestFinger') {
      const attempt = [...run.attempts].reverse().find((a) => a.contestantId === cid);
      if (!attempt) return null;
      return { correct: attempt.correct, points: run.awarded[cid] ?? 0, yourAnswer: null, officialAnswer: official };
    }
    if (run.kind === 'typed') {
      const sub = run.subs[cid];
      if (!sub) return null;
      return { correct: !!sub.grade, points: run.awarded[cid] ?? 0, yourAnswer: sub.text, officialAnswer: official };
    }
    const sub = run.subs[cid];
    if (!sub) return null;
    return {
      correct: !!sub.correct,
      points: run.awarded[cid] ?? 0,
      yourAnswer: choiceAnswerText(q, kind, sub.locked ? sub.selection : null),
      officialAnswer: official,
    };
  }

  return module;
}
