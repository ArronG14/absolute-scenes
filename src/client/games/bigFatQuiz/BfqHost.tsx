import type { ReactNode } from 'react';
import type { ChoiceRun, FffRun, HostGameView, HostRun, HostTypedSub, TypedRun } from '../../../engine/games/bigFatQuiz/types';
import { visibleWords } from '../../../shared/reveal';
import { colourById } from '../../../shared/palette';
import type { ContestantPublic, HostView } from '../../../shared/types';
import { SmallCountdown } from '../../components/Countdown';
import { ActionBar, useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

/**
 * Game 01 host controls. Always shows the complete question and answer
 * immediately (no progressive reveal) and only the controls valid right now.
 */
export function BfqHost({ view, client, children, undo }: Props) {
  const g = view.game as HostGameView;
  const act = useAction(client);
  const game = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action });
  if (!g) return null;
  const run = g.run;
  const qid = g.question?.id;
  const next = g.canAdvance && g.nextLabel ? (
    <button className="btn btn-primary btn-block btn-xl" data-testid="host-next" disabled={act.busy} onClick={() => game({ type: 'next', from: g.cursor })}>
      {g.nextLabel} ▶
    </button>
  ) : null;

  let body: ReactNode = null;
  let actions: ReactNode = null;

  if (g.stepType === 'complete') {
    body = (
      <section className="card stack">
        <h2 className="display" style={{ fontSize: 32, margin: 0 }}>{g.gameTitle} complete</h2>
        <p style={{ margin: 0 }}>All {g.totalQuestions} questions played. Move on when you're ready.</p>
      </section>
    );
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>
        ROUND COMPLETE ▶
      </button>
    );
  } else if (g.stepType === 'stageIntro' && g.stage) {
    body = (
      <section className="card stack">
        <div className="label">Stage {g.stage.index + 1} of {g.stageCount}</div>
        <h2 className="display" style={{ fontSize: 34, margin: 0 }}>{g.stage.title}</h2>
        <p style={{ margin: 0, fontSize: 18 }}>{g.stage.intro}</p>
        <p style={{ margin: 0, fontSize: 14 }}>Stage intro is on the TV.</p>
      </section>
    );
    actions = next;
  } else if (run && qid) {
    body = (
      <>
        <QuestionCard g={g} client={client} run={run} />
        {run.kind === 'fastestFinger' && <FffPanel run={run} contestants={view.contestants} />}
        {run.kind === 'typed' && <TypedPanel run={run as TypedRun & { subs: Record<string, HostTypedSub> }} contestants={view.contestants} onGrade={(cid, correct) => game({ type: 'grade', qid, contestantId: cid, correct })} busy={act.busy} />}
        {(run.kind === 'multipleChoice' || run.kind === 'trueFalse') && <ChoicePanel run={run as ChoiceRun} contestants={view.contestants} />}
      </>
    );
    if (run.status === 'ready') {
      actions = (
        <button className="btn btn-go btn-block btn-xl" data-testid="host-start-question" disabled={act.busy} onClick={() => game({ type: 'startQuestion', qid })}>
          Start question ▶
        </button>
      );
    } else if (run.kind === 'fastestFinger') {
      actions = fffActions(run, act.busy, (a) => game({ ...a, qid }), next, view.contestants);
    } else if (run.kind === 'typed') {
      const t = run as TypedRun & { subs: Record<string, HostTypedSub> };
      const ungraded = Object.values(t.subs).filter((s) => s.grade === null).length;
      if (t.status === 'open') {
        actions = (
          <>
            <button className="btn btn-block" data-testid="host-end-submissions" disabled={act.busy} onClick={() => game({ type: 'endSubmissions', qid })}>
              End submissions early
            </button>
            <button className="btn btn-primary btn-block btn-xl" disabled>
              Reveal (waiting for answers)
            </button>
          </>
        );
      } else if (t.status === 'closed') {
        actions = (
          <button className="btn btn-primary btn-block btn-xl" data-testid="host-reveal" disabled={act.busy || ungraded > 0} onClick={() => game({ type: 'reveal', qid })}>
            {ungraded > 0 ? `Grade ${ungraded} more to reveal` : 'Reveal answers ✨'}
          </button>
        );
      } else actions = next;
    } else {
      if (run.status === 'open') {
        actions = (
          <button className="btn btn-primary btn-block btn-xl" disabled>
            Waiting for answers / timer…
          </button>
        );
      } else if (run.status === 'closed') {
        actions = (
          <button className="btn btn-primary btn-block btn-xl" data-testid="host-reveal" disabled={act.busy} onClick={() => game({ type: 'reveal', qid })}>
            Reveal answers ✨
          </button>
        );
      } else actions = next;
    }
  }

  return (
    <>
      <main className="host-main">
        <Progress g={g} />
        {body}
        {children}
      </main>
      <ActionBar error={act.err}>
        {undo}
        {actions}
      </ActionBar>
    </>
  );
}

function Progress({ g }: { g: HostGameView }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
        <span data-testid="host-progress">
          {g.stepType === 'question' ? `Q${g.questionNumber} of ${g.totalQuestions}` : g.stepType === 'complete' ? 'Done' : 'Stage intro'}
        </span>
        <span>{g.stage?.title}</span>
      </div>
      <div className="progress-steps" aria-hidden>
        {Array.from({ length: g.totalSteps }, (_, i) => (
          <span key={i} className={i < g.cursor ? 'done' : i === g.cursor ? 'now' : ''} />
        ))}
      </div>
    </div>
  );
}

function QuestionCard({ g, client, run }: { g: HostGameView; client: ShowClient; run: HostRun }) {
  const q = g.question!;
  const now = useServerNow(client, 200);
  const words = visibleWords(run.reveal, now);
  const optionLabels = q.options?.map((o, i) => ({ label: 'ABCD'[i], text: o }));
  const deadline = 'deadline' in run ? run.deadline : null;
  const opensAt = 'opensAt' in run ? run.opensAt : null;
  return (
    <section className="card" data-testid="host-question">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="label" style={{ flex: 1 }}>
          Q{g.questionInStage} · {g.stage?.title}
        </span>
        {run.status !== 'ready' && (
          <span className="reveal-words" data-testid="host-reveal-progress">
            TV: word {words}/{run.reveal.totalWords}
          </span>
        )}
        {(run.status === 'open') && deadline && <SmallCountdown client={client} deadline={deadline} startsAt={opensAt} />}
      </div>
      <p className="host-q">{q.text}</p>
      {optionLabels ? (
        <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
          {optionLabels.map((o) => (
            <li key={o.label} style={{ fontWeight: 700, padding: '3px 0', color: o.label === q.correct ? 'var(--correct)' : undefined }}>
              {o.label}. {o.text} {o.label === q.correct ? '✓' : ''}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="host-answer" data-testid="host-answer">✓ {q.answer}</div>
      {q.hostNote && <p style={{ margin: '8px 0 0', fontSize: 15, overflowWrap: 'anywhere' }}>📝 {q.hostNote}</p>}
    </section>
  );
}

function Name({ c }: { c: ContestantPublic | undefined }) {
  if (!c) return <span className="name">?</span>;
  return (
    <span className="name">
      <span className="dot" style={{ background: colourById(c.colour).hex }} /> {c.name}
    </span>
  );
}

function FffPanel({ run, contestants }: { run: FffRun; contestants: ContestantPublic[] }) {
  const winner = contestants.find((c) => c.id === run.buzzer.winner);
  return (
    <section className="stack">
      {run.status === 'buzzed' && winner && (
        <div className="seat" data-testid="host-buzz-winner" style={{ background: colourById(winner.colour).hex, color: colourById(winner.colour).ink }}>
          <span className="display" style={{ fontSize: 30 }}>{winner.name} buzzed!</span>
          <span className="tag">word {run.reveal.base}/{run.reveal.totalWords}</span>
        </div>
      )}
      {run.status === 'live' && <div className="host-status">🔔 Buzzers live — read along with the TV{run.attempts.length ? ' (reopened automatically after the wrong answer)' : ''}</div>}
      {run.status === 'incorrect' && (
        <div className="host-status">
          Buzzers locked. {run.buzzer.eligible.length ? `${run.buzzer.eligible.length} can steal.` : 'Nobody left to steal.'}
        </div>
      )}
      {contestants.map((c) => {
        const tries = run.attempts.filter((a) => a.contestantId === c.id);
        const out = !run.buzzer.eligible.includes(c.id);
        return (
          <div key={c.id} className="host-status">
            <Name c={c} />
            <span className="answer">
              {[tries.map((t) => (t.correct ? '✓ correct' : '✗ wrong')).join(', '), out && run.status === 'live' ? 'locked out' : run.status === 'live' ? 'can buzz' : ''].filter(Boolean).join(' · ') || '—'}
            </span>
            {run.awarded[c.id] ? <span className="tag">+{run.awarded[c.id]}</span> : null}
          </div>
        );
      })}
    </section>
  );
}

function fffActions(
  run: FffRun,
  busy: boolean,
  game: (a: { type: string; [k: string]: unknown }) => void,
  next: ReactNode,
  contestants: ContestantPublic[],
): ReactNode {
  switch (run.status) {
    case 'live':
      return (
        <button className="btn btn-small btn-block btn-ghost" data-testid="host-reveal-answer" disabled={busy} onClick={() => game({ type: 'revealAnswer' })}>
          End question — reveal answer (no points)
        </button>
      );
    case 'buzzed': {
      const w = contestants.find((c) => c.id === run.buzzer.winner);
      return (
        <div className="row">
          <button className="btn btn-incorrect btn-xl" data-testid="host-incorrect" disabled={busy} onClick={() => game({ type: 'judge', correct: false })}>
            ✗ Incorrect
          </button>
          <button className="btn btn-correct btn-xl" data-testid="host-correct" disabled={busy} onClick={() => game({ type: 'judge', correct: true })}>
            ✓ Correct{w ? ` (${w.name})` : ''}
          </button>
        </div>
      );
    }
    case 'incorrect':
      return run.buzzer.eligible.length ? (
        <>
          <button className="btn btn-small btn-block btn-ghost" data-testid="host-reveal-answer" disabled={busy} onClick={() => game({ type: 'revealAnswer' })}>
            Reveal answer (no points)
          </button>
          {/* Legacy only: a question saved mid-steal before Correction 04. */}
          <button className="btn btn-primary btn-block btn-xl" data-testid="host-activate-steal" disabled={busy} onClick={() => game({ type: 'activateSteal' })}>
            Reopen buzzers 🔔
          </button>
        </>
      ) : (
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-reveal-answer" disabled={busy} onClick={() => game({ type: 'revealAnswer' })}>
          Everyone's wrong — reveal answer
        </button>
      );
    default:
      return next;
  }
}

function TypedPanel({
  run,
  contestants,
  onGrade,
  busy,
}: {
  run: TypedRun & { subs: Record<string, HostTypedSub> };
  contestants: ContestantPublic[];
  onGrade: (cid: string, correct: boolean) => void;
  busy: boolean;
}) {
  if (run.status === 'ready') return null;
  return (
    <section className="stack" data-testid="host-typed-panel">
      {run.status === 'closed' && (
        <div className="host-status">
          Submissions closed ({run.closeReason === 'allLocked' ? 'everyone locked in' : run.closeReason === 'timeout' ? 'time up' : 'ended early'}).
        </div>
      )}
      {contestants.map((c) => {
        const sub = run.subs[c.id];
        const revealed = run.status === 'revealed';
        return (
          <div key={c.id} className="host-status host-status-typed" data-testid={`host-sub-${c.name}`}>
            <Name c={c} />
            <span className="answer">
              {sub?.locked ? (sub.text ? `“${sub.text}”` : <em>no answer</em>) : sub?.typing ? <em>typing…</em> : <em>waiting…</em>}
              {sub?.locked && !sub.lockedByContestant && sub.text ? <span className="tag" style={{ marginLeft: 6 }}>timed out</span> : null}
            </span>
            {sub?.locked && !revealed && !sub.autoGraded && (
              <span className="grade-btns">
                <button className="btn btn-incorrect" aria-pressed={sub.grade === false} aria-label={`Mark ${c.name} incorrect`} disabled={busy} onClick={() => onGrade(c.id, false)}>
                  ✗
                </button>
                <button className="btn btn-correct" aria-pressed={sub.grade === true} aria-label={`Mark ${c.name} correct`} disabled={busy} onClick={() => onGrade(c.id, true)}>
                  ✓
                </button>
              </span>
            )}
            {sub?.autoGraded && <span className="tag">✗ auto</span>}
            {revealed && <span className="tag">{sub?.grade ? `✓ +${run.awarded[c.id] ?? 0}` : '✗'}</span>}
          </div>
        );
      })}
    </section>
  );
}

function ChoicePanel({ run, contestants }: { run: ChoiceRun; contestants: ContestantPublic[] }) {
  if (run.status === 'ready') return null;
  const label = (v: string | null) => (v == null ? '—' : run.kind === 'trueFalse' ? (v === 'true' ? 'True' : 'False') : v);
  return (
    <section className="stack">
      {contestants.map((c) => {
        const sub = run.subs[c.id];
        return (
          <div key={c.id} className="host-status" data-testid={`host-sub-${c.name}`}>
            <Name c={c} />
            <span className="answer">
              {label(sub?.selection ?? null)} {sub?.locked ? (sub.autoLocked ? '(auto-locked)' : '🔒') : run.status === 'open' ? '(choosing)' : '(not locked)'}
            </span>
            {sub?.correct !== null && sub?.correct !== undefined && <span className="tag">{sub.correct ? '✓' : '✗'}{run.awarded[c.id] ? ` +${run.awarded[c.id]}` : ''}</span>}
          </div>
        );
      })}
    </section>
  );
}
