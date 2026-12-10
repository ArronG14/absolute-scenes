import { useEffect, useState, type ReactNode } from 'react';
import type { OlHostView } from '../../../engine/games/outlasted/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { ActionBar, useAction } from '../../host/shared';
import type { ShowClient } from '../../net/client';
import { TIER } from './OlTv';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

/**
 * Outlasted host: the Host is a player. Answer (or pick) → Reveal → optional one-tap SAFE/OUT → Next.
 * Before the reveal the panel shows only who has locked in; afterwards every answer with a toggle.
 * The primary label says exactly what Next will do (next category / Sudden Death / wipeout / heat won).
 */
export function OlHost({ view, client, children, undo }: Props) {
  const g = view.game as OlHostView;
  const act = useAction(client);
  const [text, setText] = useState('');
  const [option, setOption] = useState<0 | 1 | null>(null);
  const n = g?.round.n;
  useEffect(() => {
    setText('');
    setOption(null);
  }, [n]);
  if (!g) return null;
  const r = g.round;
  const game = (action: Record<string, unknown>) => act.run({ type: 'game', action: action as { type: string } });
  const name = (pid: string | null | undefined) => view.contestants.find((c) => c.id === pid)?.name ?? '—';
  const dot = (pid: string) => <span className="dot" style={{ background: colourById(view.contestants.find((c) => c.id === pid)?.colour).hex }} />;
  const primary = (label: string, action: Record<string, unknown>, testid: string, disabled = false) => (
    <button className="btn btn-primary btn-block btn-xl" data-testid={testid} disabled={act.busy || disabled} onClick={() => void game(action)}>{label}</button>
  );
  const shell = (body: ReactNode, actions: ReactNode) => (
    <>
      <main className="host-main">
        <section className="card stack" data-testid="host-ol" data-stage={g.stage}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="label">Outlasted · Heat {g.heat.n} of {g.heats}</span>
            {g.stage === 'round' && <span className="tag" style={{ background: TIER[r.kind === 'sudden' ? 'sudden' : r.tier].colour, color: TIER[r.kind === 'sudden' ? 'sudden' : r.tier].ink }}>{r.kind === 'sudden' ? 'Sudden Death 50/50' : `${TIER[r.tier].label} ${(r.step % g.settings.perTier) + 1}/${g.settings.perTier}`}</span>}
            {g.heat.reduced && <span className="tag" style={{ background: '#e23b2e', color: '#fff' }}>Wipeout: bonus {g.settings.reducedBonus}</span>}
          </div>
          {body}
        </section>
        {g.results.length > 0 && (
          <section className="card stack" style={{ fontSize: 14 }} data-testid="host-ol-results">
            <div className="label">Heat winners</div>
            {g.results.map((x) => <div key={x.heat}>Heat {x.heat}: {name(x.winner)} +{x.bonus}{x.wipeout ? ' (after a wipeout)' : ''}</div>)}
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

  if (g.stage === 'heatWon') {
    return shell(
      <div className="display" style={{ fontSize: 26 }} data-testid="host-ol-heat-won">{name(g.heat.winner)} wins heat {g.heat.n} · +{g.heat.bonus}{g.heat.reduced ? ' (cut after a wipeout)' : ''}</div>,
      g.complete ? (
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => void act.run({ type: 'show.finishGame' })}>ROUND COMPLETE ▶</button>
      ) : (
        primary(`Heat ${g.heat.n + 1} ▶`, { type: 'nextHeat' }, 'host-ol-next-heat')
      ),
    );
  }

  const category = <div className="display" style={{ fontSize: 30, lineHeight: 1.05 }} data-testid="host-ol-category">{r.options ? `${r.options[0]} or ${r.options[1]}?` : r.text}</div>;
  const out = view.contestants.filter((c) => !r.players.includes(c.id));

  if (r.revealedAt === null) {
    const allIn = r.players.every((p) => r.locked[p]) && r.hostLocked;
    const mine = g.myAnswer ? (
      <div className="host-status" data-testid="host-ol-my-answer"><span className="name">Your answer</span><span className="answer">🔒 {g.myAnswer}</span></div>
    ) : r.options ? (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {r.options.map((o, i) => (
          <button key={o} className={`btn btn-xl ${option === i ? 'btn-primary' : ''}`} data-testid={`host-ol-option-${i}`} onClick={() => setOption(i as 0 | 1)}>{o}</button>
        ))}
        <button className="btn btn-block" style={{ gridColumn: '1 / -1' }} data-testid="host-ol-lock" disabled={act.busy || option === null} onClick={() => void game({ type: 'hostAnswer', n: r.n, option })}>🔒 Lock my pick</button>
      </div>
    ) : (
      <form className="stack" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); if (text.trim()) void game({ type: 'hostAnswer', n: r.n, text }); }}>
        <input className="field" data-testid="host-ol-input" placeholder="Your answer (they must avoid it)" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} autoComplete="off" style={{ fontSize: 22 }} />
        <button className="btn btn-block" data-testid="host-ol-lock" disabled={act.busy || !text.trim()}>🔒 Lock my answer</button>
      </form>
    );
    return shell(
      <>
        {category}
        {mine}
        {g.rehearsal && !g.myAnswer && <button className="btn btn-small btn-ghost" data-testid="host-ol-random" onClick={() => void game({ type: 'hostRandom', n: r.n })}>🎲 Rehearsal: answer for me</button>}
        {r.players.map((p) => (
          <div key={p} className="host-status" data-testid={`host-ol-status-${name(p)}`} data-locked={r.locked[p]}>
            <span className="name">{dot(p)} {name(p)}</span>
            <span className="tag" style={{ background: r.locked[p] ? '#2fbf71' : '#e9e1cf', color: '#0b0c0f' }}>{r.locked[p] ? '🔒 Locked' : '… Thinking'}</span>
            {r.locked[p] && <button className="btn btn-small btn-ghost" style={{ marginLeft: 'auto' }} data-testid={`host-ol-clear-${name(p)}`} onClick={() => void game({ type: 'clearAnswer', n: r.n, pid: p })}>Let them re-answer</button>}
          </div>
        ))}
        {out.length > 0 && <div style={{ fontSize: 14, opacity: 0.75 }}>Out this heat: {out.map((c) => c.name).join(', ')}</div>}
      </>,
      <>
        {g.myAnswer && <button className="btn btn-small btn-ghost" data-testid="host-ol-clear-host" onClick={() => void game({ type: 'clearAnswer', n: r.n, pid: 'host' })}>Change my answer</button>}
        {primary('Reveal answers ▶', { type: 'reveal', n: r.n }, 'host-ol-reveal', !allIn)}
      </>,
    );
  }

  // Revealed: every answer, one-tap SAFE/OUT, then Next commits.
  const outcome = r.outcome ?? {};
  const safe = r.players.filter((p) => outcome[p] === 'safe');
  const lastRegular = r.kind === 'regular' && r.step + 1 >= 4 * g.settings.perTier;
  const nextLabel = !safe.length
    ? 'TOTAL WIPEOUT → Sudden Death ▶'
    : safe.length === 1
      ? `${name(safe[0])} wins heat ${g.heat.n} ▶`
      : r.kind === 'sudden'
        ? 'Another 50/50 ▶'
        : lastRegular
          ? 'Begin Sudden Death ▶'
          : 'Next category ▶';
  return shell(
    <>
      {category}
      <div className="host-status" data-testid="host-ol-host-answer"><span className="name">You said</span><span className="answer">{r.hostAnswer}{g.hostUnknown ? ' (not on the list — replay if it was invalid)' : ''}</span></div>
      {r.players.map((p) => {
        const isSafe = outcome[p] === 'safe';
        return (
          <div key={p} className="host-status" data-testid={`host-ol-row-${name(p)}`} data-outcome={outcome[p]} style={{ flexWrap: 'wrap' }}>
            <span className="name">{dot(p)} {name(p)}</span>
            <span className="answer" style={{ flex: 1 }}>“{r.answers?.[p]}”{g.unknown.includes(p) ? <span title="Not a recognised answer for this category"> ❓</span> : null}</span>
            <button className="btn" data-testid={`host-ol-toggle-${name(p)}`} disabled={act.busy} onClick={() => void game({ type: 'toggle', n: r.n, pid: p })} style={{ minWidth: 120, background: isSafe ? '#2fbf71' : '#e23b2e', color: isSafe ? '#0b0c0f' : '#fff', fontWeight: 800 }}>
              {isSafe ? '✓ SAFE' : '✗ OUT'}
            </button>
          </div>
        );
      })}
      <div style={{ fontSize: 13, opacity: 0.8 }}>Tap to flip SAFE/OUT (e.g. an invalid answer, or a match the app missed). Nothing is final until you press the button below.</div>
    </>,
    <>
      <button className="btn btn-small btn-ghost" data-testid="host-ol-replay" disabled={act.busy} onClick={() => void game({ type: 'replay', n: r.n })}>Replay this category</button>
      {primary(nextLabel, { type: 'next', n: r.n }, 'host-ol-next')}
    </>,
  );
}
