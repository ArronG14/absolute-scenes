import type { ReactNode } from 'react';
import type { SitdHostView } from '../../../engine/games/shotInTheDark/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { SmallCountdown } from '../../components/Countdown';
import { ActionBar, useAction } from '../../host/shared';
import { type ShowClient } from '../../net/client';
import { fmt } from './SitdTv';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

/** Game 04 host: private answer + notes, live lock status, guesses → Reveal answer → automatic scoring. */
export function SitdHost({ view, client, children, undo }: Props) {
  const g = view.game as SitdHostView;
  const act = useAction(client);
  if (!g) return null;
  const q = g.question;
  const run = g.run;
  let actions: ReactNode = null;
  if (g.complete) {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>
        ROUND COMPLETE ▶
      </button>
    );
  } else if (run?.status === 'ready') {
    actions = (
      <button className="btn btn-go btn-block btn-xl" data-testid="host-start-question" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'start', qid: run.qid } })}>
        Start question {g.number} ▶
      </button>
    );
  } else if (run?.status === 'open') {
    actions = <button className="btn btn-primary btn-block btn-xl" disabled>Guessing… closes automatically</button>;
  } else if (run?.status === 'guesses') {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-reveal" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'revealAnswer', qid: run.qid } })}>
        Reveal the answer 🎯
      </button>
    );
  } else if (g.canAdvance) {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-next" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'next', from: g.number - 1 } })}>
        {g.isLast ? 'End of the questions ▶' : `Next question (${g.number + 1}/${g.total}) ▶`}
      </button>
    );
  }
  return (
    <>
      <main className="host-main">
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
          <span data-testid="host-progress">{g.complete ? 'Done' : `Question ${g.number} of ${g.total}`}</span>
          <span>{g.gameTitle}</span>
        </div>
        {q && !g.complete && (
          <section className="card" data-testid="host-question">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="label" style={{ flex: 1 }}>
                {run?.status === 'guesses' ? 'Guesses on TV — answer still hidden' : 'Question'}
              </span>
              {run?.status === 'open' && <SmallCountdown client={client} deadline={run.deadline} />}
            </div>
            <p className="host-q">{q.text}</p>
            <div className="host-answer" data-testid="host-answer">
              🎯 {fmt(q.answer)} {q.unit}
            </div>
            <p style={{ margin: '8px 0 0', fontSize: 14 }}>
              <span className="tag" style={{ background: q.answerStatus === 'placeholder' ? 'var(--tomato)' : q.answerStatus === 'verified' || q.answerStatus === 'confirmed' ? 'var(--mint)' : 'var(--sunflower)' }}>
                {q.answerStatus === 'placeholder'
                  ? '⛔ PLACEHOLDER answer'
                  : q.answerStatus === 'verified'
                    ? '✓ verified'
                    : q.answerStatus === 'confirmed'
                      ? '✓ canonical answer (producer-confirmed)'
                      : `⚠ ${q.answerStatus} — not yet source-verified`}
              </span>
            </p>
            {q.notes && <p style={{ margin: '8px 0 0', fontSize: 14 }}>📝 {q.notes}</p>}
            {q.sources.map((u) => (
              <p key={u} style={{ margin: '4px 0 0', fontSize: 13, overflowWrap: 'anywhere' }}>
                <a href={u} target="_blank" rel="noreferrer">{u}</a>
              </p>
            ))}
          </section>
        )}
        {run && run.status !== 'ready' && !g.complete && (
          <section className="stack">
            {view.contestants.map((c) => {
              const sub = run.subs[c.id];
              const r = run.results?.[c.id];
              return (
                <div key={c.id} className="host-status" data-testid={`host-sub-${c.name}`}>
                  <span className="name">
                    <span className="dot" style={{ background: colourById(c.colour).hex }} /> {c.name}
                  </span>
                  <span className="answer">
                    {sub?.guess !== null && sub?.guess !== undefined ? fmt(sub.guess) : run.status === 'open' ? (sub?.draft !== null ? 'typing…' : '—') : 'no guess'}
                    {sub?.locked ? (sub.autoSubmitted ? ' (auto-submitted)' : ' 🔒') : ''}
                  </span>
                  {r && <span className="tag">+{r.total}</span>}
                </div>
              );
            })}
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
