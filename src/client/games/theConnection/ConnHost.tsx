import type { ReactNode } from 'react';
import { isFrozen, type ConnHostView } from '../../../engine/games/theConnection/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { ActionBar, useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

/** Game 05 host: full private preview and every clue/hint/judge/reopen control, only when valid. */
export function ConnHost({ view, client, children, undo }: Props) {
  const g = view.game as ConnHostView;
  const act = useAction(client);
  const now = useServerNow(client, 250);
  if (!g) return null;
  const q = g.question;
  const run = g.run;
  const game = (type: string, extra: Record<string, unknown> = {}) => act.run({ type: 'game', action: { type, qid: run?.qid, ...extra } });
  let actions: ReactNode = null;

  if (g.complete) {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>
        ROUND COMPLETE ▶
      </button>
    );
  } else if (run?.status === 'ready') {
    actions = (
      <button className="btn btn-go btn-block btn-xl" data-testid="host-start-question" disabled={act.busy} onClick={() => game('start')}>
        Start — reveal clue 1 ▶
      </button>
    );
  } else if (run?.status === 'buzzed') {
    const w = view.contestants.find((c) => c.id === run.winner);
    actions = (
      <div className="row">
        <button className="btn btn-incorrect btn-xl" data-testid="host-incorrect" disabled={act.busy} onClick={() => game('judge', { correct: false })}>
          ✗ Incorrect
        </button>
        <button className="btn btn-correct btn-xl" data-testid="host-correct" disabled={act.busy} onClick={() => game('judge', { correct: true })}>
          ✓ {w?.name ?? 'Correct'} +{run.buzzPoints}
        </button>
      </div>
    );
  } else if (run?.status === 'live') {
    const nextClue = run.clues < 3;
    const nextHint = !nextClue && run.hints < 2;
    actions = (
      <>
        <button className="btn btn-small btn-block btn-ghost" data-testid="host-reveal-answer" disabled={act.busy} onClick={() => game('revealAnswer')}>
          Reveal answer (no points)
        </button>
        <div className="row">
          {run.awaitingReopen && (
            <button className="btn btn-go btn-xl" data-testid="host-reopen" disabled={act.busy} onClick={() => game('reopen')}>
              🔔 Reopen buzzers
            </button>
          )}
          {nextClue && (
            <button className="btn btn-primary btn-xl" data-testid="host-reveal-clue" disabled={act.busy} onClick={() => game('revealClue', { clue: run.clues + 1 })}>
              Reveal clue {run.clues + 1} ▶
            </button>
          )}
          {nextHint && (
            <button className="btn btn-primary btn-xl" data-testid="host-reveal-hint" disabled={act.busy} onClick={() => game('revealHint', { hint: run.hints + 1 })}>
              Reveal hint {run.hints + 1} ▶
            </button>
          )}
        </div>
      </>
    );
  } else if (g.canAdvance) {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-next" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'next', from: g.number - 1 } })}>
        {g.isLast ? 'End of the connections ▶' : `Next connection (${g.number + 1}/${g.total}) ▶`}
      </button>
    );
  }

  return (
    <>
      <main className="host-main">
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
          <span data-testid="host-progress">{g.complete ? 'Done' : `Connection ${g.number} of ${g.total}`}</span>
          <span>{g.pointsNow !== null ? `Now worth +${run?.buzzPoints ?? g.pointsNow}` : g.gameTitle}</span>
        </div>
        {q && run && !g.complete && (
          <section className="card" data-testid="host-question">
            <ol style={{ margin: 0, paddingLeft: 24, fontWeight: 700, fontSize: 18, lineHeight: 1.5 }}>
              {q.clues.map((c, i) => (
                <li key={i} style={{ opacity: i < run.clues ? 1 : 0.55 }}>
                  {c} {i < run.clues ? '✓' : <span className="tag">hidden · +{g.pointsByStage[i]}</span>}
                </li>
              ))}
            </ol>
            <div style={{ marginTop: 8, fontSize: 15 }}>
              {q.hints.map((h, i) => (
                <div key={i} style={{ opacity: i < run.hints ? 1 : 0.55 }}>
                  <strong>Hint {i + 1}:</strong> {h} {i < run.hints ? '✓' : <span className="tag">+{g.pointsByStage[3 + i]}</span>}
                </div>
              ))}
            </div>
            <div className="host-answer" data-testid="host-answer">🔗 {q.answer}</div>
            <p style={{ margin: '8px 0 0', fontSize: 14 }}>📝 {q.explanation}</p>
            {q.notes && <p style={{ margin: '4px 0 0', fontSize: 14 }}>⚠ {q.notes}</p>}
            <p style={{ margin: '4px 0 0', fontSize: 13 }}>Accept semantically equivalent answers at your discretion.</p>
          </section>
        )}
        {run && run.status !== 'ready' && !g.complete && (
          <section className="stack">
            {view.contestants.map((c) => {
              const f = run.freezes[c.id];
              const frozen = isFrozen(f, run.clues, now);
              const tries = run.attempts.filter((a) => a.contestantId === c.id);
              return (
                <div key={c.id} className="host-status" data-testid={`host-sub-${c.name}`}>
                  <span className="name">
                    <span className="dot" style={{ background: colourById(c.colour).hex }} /> {c.name}
                  </span>
                  <span className="answer">
                    {run.winner === c.id && run.status === 'buzzed'
                      ? '🎤 answering'
                      : frozen && f
                        ? f.type === 'clue'
                          ? `❄ frozen until clue ${f.untilClue}`
                          : `❄ frozen ${Math.ceil((f.until - now) / 1000)}s`
                        : 'ready'}
                    {tries.length ? ` · ${tries.filter((t) => !t.correct).length} wrong` : ''}
                  </span>
                  {run.resolution?.type === 'correct' && run.resolution.contestantId === c.id && <span className="tag">+{run.resolution.points}</span>}
                </div>
              );
            })}
            {run.status === 'live' && <div className="host-status">{run.awaitingReopen ? 'Buzzers locked — reopen when ready (or reveal more).' : run.buzzerOpen ? (run.attempts.length ? '🔔 Buzzers open (reopened automatically for everyone not frozen)' : '🔔 Buzzers open') : '🧊 Everyone is frozen — reveal the next clue'}</div>}
          </section>
        )}
        {children}
      </main>
      <ActionBar error={act.err}>
        {undo}
        {actions}
      </ActionBar>
    </>
  );
}
