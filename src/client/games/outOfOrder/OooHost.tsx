import type { ReactNode } from 'react';
import type { OooHostView } from '../../../engine/games/outOfOrder/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { SmallCountdown } from '../../components/Countdown';
import { ActionBar, useAction } from '../../host/shared';
import { type ShowClient } from '../../net/client';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

const STATUS_TAG: Record<string, string> = {
  verified: '✓ verified',
  'host-confirmed': '✓ host confirmed',
  provisional: '⚠ provisional',
  pending: '⚠ pending',
  recheck: '⚠ recheck',
};

/** Game 03 host: full preview (shuffle, answer, dates, sources, status). Grading is automatic. */
export function OooHost({ view, client, children, undo }: Props) {
  const g = view.game as OooHostView;
  const act = useAction(client);
  if (!g) return null;
  const set = g.set;
  const run = g.run;
  const byId = Object.fromEntries((set?.events ?? []).map((e) => [e.id, e]));
  let actions: ReactNode = null;
  if (g.complete) {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>
        ROUND COMPLETE ▶
      </button>
    );
  } else if (run?.status === 'ready') {
    actions = (
      <button className="btn btn-go btn-block btn-xl" data-testid="host-start-question" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'start', sid: run.sid } })}>
        Start set {g.number} ▶
      </button>
    );
  } else if (run?.status === 'open') {
    actions = <button className="btn btn-primary btn-block btn-xl" disabled>Arranging… reveal is automatic</button>;
  } else if (g.canAdvance) {
    actions = (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-next" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'next', from: g.number - 1 } })}>
        {g.isLast ? 'End of the sets ▶' : `Next set (${g.number + 1}/${g.total}) ▶`}
      </button>
    );
  }
  return (
    <>
      <main className="host-main">
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
          <span data-testid="host-progress">{g.complete ? 'Done' : `Set ${g.number} of ${g.total}`}</span>
          <span>{g.gameTitle}</span>
        </div>
        {set && !g.complete && (
          <section className="card" data-testid="host-question">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="label" style={{ flex: 1 }}>TV / phone order</span>
              {run?.status === 'open' && <SmallCountdown client={client} deadline={run.deadline} startsAt={run.opensAt} />}
            </div>
            {set.status === 'blocked' && <div className="error-text" style={{ marginTop: 8 }}>⛔ ANSWER KEY BLOCKED — not safe for live use yet.</div>}
            <ol style={{ margin: '6px 0 0', paddingLeft: 22, fontWeight: 650 }}>
              {set.events.map((e) => (
                <li key={e.id}>
                  <strong>{e.label}.</strong> {e.text}
                </li>
              ))}
            </ol>
            <div className="label" style={{ marginTop: 12 }}>Correct order (earliest → latest)</div>
            <ol className="host-answer" data-testid="host-answer" style={{ margin: '6px 0 0', paddingLeft: 34, fontSize: 17 }}>
              {set.answer.map((id) => (
                <li key={id}>
                  <strong>{byId[id].label}</strong> · {byId[id].date} <span style={{ fontSize: 13, fontWeight: 700 }}>({STATUS_TAG[byId[id].dateStatus] ?? byId[id].dateStatus})</span>
                </li>
              ))}
            </ol>
            {set.notes && <p style={{ margin: '8px 0 0', fontSize: 14 }}>📝 {set.notes}</p>}
            {set.sources.map((u) => (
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
              const r = run.results[c.id];
              return (
                <div key={c.id} className="host-status host-status-typed" data-testid={`host-sub-${c.name}`}>
                  <span className="name">
                    <span className="dot" style={{ background: colourById(c.colour).hex }} /> {c.name}
                  </span>
                  {r ? <span className="tag">{r.correct}/5 · +{r.total}</span> : <span className="tag">{sub?.locked ? '🔒 locked' : 'arranging'}</span>}
                  {sub?.locked && <span className="answer">{sub.order.map((id) => byId[id]?.label).join(' → ')} {sub.autoSubmitted ? '(auto-submitted)' : ''}</span>}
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
