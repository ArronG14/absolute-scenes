import type { RevealTimeline } from '../../../shared/reveal';
import type { BuzzerLock } from '../../mechanics/buzzer';
import type { StageKind } from './content';

export type Step =
  | { type: 'stageIntro'; stageIndex: number }
  | { type: 'question'; stageIndex: number; questionIndex: number };

// ---------- Authoritative (server-only) state ----------

export interface FffAttempt {
  contestantId: string;
  correct: boolean;
  at: number;
}

export type FffStatus = 'ready' | 'live' | 'buzzed' | 'incorrect' | 'correct' | 'unanswered';

export interface FffRun {
  kind: 'fastestFinger';
  qid: string;
  status: FffStatus;
  reveal: RevealTimeline;
  buzzer: BuzzerLock;
  buzzedAt: number | null;
  attempts: FffAttempt[];
  awarded: Record<string, number>;
  /** Server time of the latest judgement (drives TV CORRECT/INCORRECT animation). */
  judgedAt: number | null;
}

export type SubmissionStatus = 'ready' | 'open' | 'closed' | 'revealed';
export type CloseReason = 'allLocked' | 'timeout' | 'host';

export interface TypedSub {
  draft: string;
  text: string | null;
  lockedAt: number | null;
  /** True when the contestant tapped Lock In (vs. draft locked at timeout). */
  lockedByContestant: boolean;
  grade: boolean | null;
  autoGraded: boolean;
}

export interface TypedRun {
  kind: 'typed';
  qid: string;
  status: SubmissionStatus;
  reveal: RevealTimeline;
  startedAt: number | null;
  deadline: number | null;
  closedAt: number | null;
  closeReason: CloseReason | null;
  subs: Record<string, TypedSub>;
  awarded: Record<string, number>;
  revealedAt: number | null;
}

export interface ChoiceSub {
  selection: string | null;
  locked: boolean;
  lockedAt: number | null;
  autoLocked: boolean;
  correct: boolean | null;
}

export interface ChoiceRun {
  kind: 'multipleChoice' | 'trueFalse';
  qid: string;
  status: SubmissionStatus;
  reveal: RevealTimeline;
  opensAt: number | null;
  deadline: number | null;
  openNotified: boolean;
  closedAt: number | null;
  closeReason: CloseReason | null;
  subs: Record<string, ChoiceSub>;
  awarded: Record<string, number>;
  revealedAt: number | null;
}

export type QuestionRun = FffRun | TypedRun | ChoiceRun;

export interface BfqState {
  cursor: number;
  run: QuestionRun | null;
}

// ---------- Views (what each device receives) ----------

export interface StageInfo {
  index: number;
  kind: StageKind;
  title: string;
  intro: string;
  questionCount: number;
}

interface BaseGameView {
  kind: 'bfq';
  gameTitle: string;
  stepType: 'stageIntro' | 'question' | 'complete';
  cursor: number;
  totalSteps: number;
  stage: StageInfo | null;
  stageCount: number;
  /** 1-based overall question number (1–20) and number within stage (1–5). */
  questionNumber: number | null;
  questionInStage: number | null;
  totalQuestions: number;
  timers: { typedSeconds: number; multipleChoiceSeconds: number; trueFalseSeconds: number };
}

export interface HostQuestion {
  id: string;
  text: string;
  answer: string | null;
  options: string[] | null;
  correct: string | null;
  hostNote: string | null;
}

export interface HostTypedSub {
  /** Locked text only – drafts are never shown. */
  text: string | null;
  locked: boolean;
  typing: boolean;
  lockedByContestant: boolean;
  grade: boolean | null;
  autoGraded: boolean;
}

export type HostRun =
  | (Omit<FffRun, never>)
  | (Omit<TypedRun, 'subs'> & { subs: Record<string, HostTypedSub> })
  | ChoiceRun;

export interface HostGameView extends BaseGameView {
  viewer: 'host';
  question: HostQuestion | null;
  run: HostRun | null;
  canAdvance: boolean;
  nextLabel: string | null;
}

/** TV: full question text (trusted display) but no answers/submissions until reveal. */
export interface TvQuestion {
  id: string;
  text: string;
  options: string[] | null;
  answer: string | null;
  correct: string | null;
}

export interface TvSub {
  locked: boolean;
  /** Present only after reveal. */
  answer: string | null;
  correct: boolean | null;
  points: number;
}

export interface TvRun {
  kind: StageKind;
  qid: string;
  status: string;
  reveal: RevealTimeline;
  opensAt: number | null;
  deadline: number | null;
  closedAt: number | null;
  revealedAt: number | null;
  winner: string | null;
  buzzedAt: number | null;
  eligible: string[];
  attempts: FffAttempt[];
  judgedAt: number | null;
  subs: Record<string, TvSub>;
}

export interface TvGameView extends BaseGameView {
  viewer: 'tv';
  question: TvQuestion | null;
  run: TvRun | null;
}

export type PlayerControl =
  | { type: 'none'; message: string }
  | {
      type: 'buzzer';
      state: 'locked' | 'active' | 'won' | 'lost' | 'excluded' | 'done';
      winnerId: string | null;
    }
  | {
      type: 'typed';
      state: 'waiting' | 'open' | 'locked' | 'closed';
      draft: string;
      lockedText: string | null;
      deadline: number | null;
    }
  | {
      type: 'choice';
      format: 'multipleChoice' | 'trueFalse';
      state: 'waiting' | 'open' | 'locked' | 'closed';
      opensAt: number | null;
      deadline: number | null;
      options: { value: string; label: string; text: string }[] | null;
      selection: string | null;
    };

export interface PlayerResult {
  correct: boolean;
  points: number;
  yourAnswer: string | null;
  officialAnswer: string;
}

export interface PlayerGameView extends BaseGameView {
  viewer: 'player';
  /** Active question id (not secret) so actions can be tagged against stale submissions. */
  qid: string | null;
  control: PlayerControl;
  result: PlayerResult | null;
}

export type BfqView = HostGameView | TvGameView | PlayerGameView;
