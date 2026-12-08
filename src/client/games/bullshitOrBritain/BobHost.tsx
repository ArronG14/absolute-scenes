import type { ReactNode } from 'react';
import type { BobHostView } from '../../../engine/games/bullshitOrBritain/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { SmallCountdown } from '../../components/Countdown';
import { ActionBar, useAction } from '../../host/shared';
import { type ShowClient } from '../../net/client';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

/** Game 02 host: private answer, source, explanation and statuses. Voting/grading/reveal are automatic. */
export function BobHost({ view, client, children, undo }: Props) {
  const g = view.game as BobHostView;
  const act = useAction(client);
  if (!g) return null;
  const h = g.headline;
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
      <button className="btn btn-go btn-block btn-xl" data-testid="host-start-question" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'start', hid: run.hid } })}>
        Activate headline 1 ▶
      </button>
    );
  } else if (run?.status === 'open') {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" disabled>
        Voting… verdict reveals automatically
      </button>
    );
  } else if (g.canAdvance) {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-next" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'next', from: g.number - 1 } })}>
        {g.isLast ? 'End of the headlines ▶' : `Next headline (${g.number + 1}/${g.total}) ▶`}
      </button>
    );
  }

  return (
    <>
      <main className="host-main">
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
          <span data-testid="host-progress">{g.complete ? 'Done' : `Headline ${g.number} of ${g.total}`}</span>
          <span>{g.gameTitle}</span>
        </div>
        {h && !g.complete && (
          <section className="card" data-testid="host-question">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="label" style={{ flex: 1 }}>Headline · {h.pointsValue} pts (placeholder)</span>
              {run?.status === 'open' && <SmallCountdown client={client} deadline={run.deadline} startsAt={run.opensAt} />}
            </div>
            <p className="host-q">{h.headline}</p>
            <div className="host-answer" data-testid="host-answer" style={{ background: h.answer === 'britain' ? '#e46a6a' : 'var(--ink)', color: h.answer === 'britain' ? 'var(--ink)' : 'var(--cream)' }}>
              {h.answer === 'britain' ? '🇬🇧 BRITAIN (genuine)' : '💩 BULLSHIT (made up)'}
            </div>
            <p style={{ margin: '10px 0 0', fontSize: 16 }}>{h.explanation}</p>
            {h.attribution && (
              <p style={{ margin: '8px 0 0', fontSize: 15, fontWeight: 700 }}>
                TV shows: {h.attribution.publication} · {h.attribution.month}
                {h.attribution.via ? ` (via ${h.attribution.via})` : ''}
              </p>
            )}
            <p style={{ margin: '6px 0 0', fontSize: 14 }}>
              {h.sourceUrl ? (
                <a href={h.sourceUrl} target="_blank" rel="noreferrer">Source ↗</a>
              ) : h.verification === 'fabricated' ? (
                'Invented for the game — no source.'
              ) : (
                <span className="tag" style={{ background: 'var(--sunflower)' }}>⚠ Source pending verification</span>
              )}
            </p>
            {h.verificationNote && <p style={{ margin: '6px 0 0', fontSize: 14 }}>⚠ {h.verificationNote}</p>}
          </section>
        )}
        {run && run.status !== 'ready' && !g.complete && (
          <section className="stack">
            {view.contestants.map((c) => {
              const sub = run.subs[c.id];
              const label = sub?.selection ? (sub.selection === 'britain' ? 'Britain' : 'Bullshit') : '—';
              return (
                <div key={c.id} className="host-status" data-testid={`host-sub-${c.name}`}>
                  <span className="name">
                    <span className="dot" style={{ background: colourById(c.colour).hex }} /> {c.name}
                  </span>
                  <span className="answer">
                    {label} {sub?.locked ? (sub.autoLocked ? '(auto-locked)' : '🔒') : run.status === 'open' ? '(deciding)' : '(no vote)'}
                  </span>
                  {run.status === 'revealed' && <span className="tag">{sub?.correct ? `✓ +${run.awarded[c.id] ?? 0}` : '✗'}</span>}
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
