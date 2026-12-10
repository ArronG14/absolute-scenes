import { useEffect, useState } from 'react';
import type { OlPlayerView } from '../../../engine/games/outlasted/engine';
import type { PlayerView } from '../../../shared/types';
import { useAction } from '../../host/shared';
import type { ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';
import { TIER } from './OlTv';
import './ol.css';

type Props = { view: PlayerView; client: ShowClient };

/** Outlasted phone: the category, a big answer box (or two big 50/50 buttons), Lock in. Out = a clear "back next heat". */
export function OlPlay({ view, client }: Props) {
  const g = view.game as OlPlayerView;
  const act = useAction(client);
  const [text, setText] = useState('');
  const [option, setOption] = useState<0 | 1 | null>(null);
  const n = g?.round.n;
  useEffect(() => {
    setText('');
    setOption(null);
  }, [n]);
  if (!g) return null;
  const name = (pid: string | null | undefined) => view.contestants.find((c) => c.id === pid)?.name ?? '—';
  const r = g.round;
  const tier = TIER[r.kind === 'sudden' ? 'sudden' : r.tier];

  if (g.stage === 'heatWon') {
    const won = g.heat.winner === g.me;
    return (
      <div className={`ol-full ${won ? 'ol-safe' : ''}`} data-testid="ol-heat-won">
        <div className="display ol-huge">{won ? 'You outlasted them!' : `${name(g.heat.winner)} wins heat ${g.heat.n}`}</div>
        {won && <div className="display ol-mid">+{g.heat.bonus} victory bonus</div>}
        <div className="ol-note">{g.complete ? 'That was the last heat.' : 'Everyone’s back in for the next heat.'}</div>
      </div>
    );
  }
  if (!g.inRound)
    return (
      <div className="ol-full ol-out" data-testid="ol-out">
        <div className="display ol-huge">You’re out</div>
        <div className="display ol-mid">{g.heat.n < g.heats ? `Back in for heat ${g.heat.n + 1}` : 'Watch who outlasts the rest'}</div>
      </div>
    );
  const head = (
    <>
      <div className="ol-tier" style={{ background: tier.colour, color: tier.ink }}>Heat {g.heat.n} · {r.kind === 'sudden' ? 'Sudden Death' : tier.label}</div>
      <div className="display ol-category" data-testid="ol-phone-category">{r.options ? 'Pick one' : r.text}</div>
    </>
  );
  if (r.revealedAt !== null && r.outcome) {
    const v = r.outcome[g.me];
    return (
      <div className={`ol-full ${v === 'safe' ? 'ol-safe' : 'ol-out'}`} data-testid="ol-verdict" data-outcome={v}>
        <div className="display ol-huge">{v === 'safe' ? 'Safe' : 'Out'}</div>
        <div className="display ol-mid">You: {r.answers?.[g.me]} · Host: {r.hostAnswer}</div>
        {v === 'safe' && r.kind === 'regular' && <div className="display ol-mid">+{g.settings.survivePoints}</div>}
      </div>
    );
  }
  if (g.myAnswer)
    return (
      <div className="ol-full" data-testid="ol-locked">
        {head}
        <div className="display ol-mid">🔒 Locked in</div>
        <div className="ol-answer">{g.myAnswer}</div>
        <div className="ol-note">Keep a straight face…</div>
      </div>
    );
  if (r.options)
    return (
      <div className="ol-full" data-testid="ol-phone" data-kind="sudden">
        {head}
        <div className="ol-pair">
          {r.options.map((o, i) => (
            <button key={o} className={`ol-pick ${option === i ? 'on' : ''}`} data-testid={`ol-option-${i}`} onClick={() => setOption(i as 0 | 1)}>{o}</button>
          ))}
        </div>
        {act.err && <div className="error-text" role="alert">{act.err}</div>}
        <button className="ol-lock" data-testid="ol-lock" disabled={act.busy || option === null} onClick={() => void act.run({ type: 'game', action: { type: 'answer', n: r.n, option } })}>🔒 Lock in{option !== null ? ` ${r.options[option]}` : ''}</button>
      </div>
    );
  return (
    <form className="ol-full" data-testid="ol-phone" data-kind="regular" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void act.run({ type: 'game', action: { type: 'answer', n: r.n, text } }); }}>
      {head}
      <input className="ol-input" data-testid="ol-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer" maxLength={60} autoComplete="off" autoCorrect="off" enterKeyHint="send" />
      {act.err && <div className="error-text" role="alert">{act.err}</div>}
      <button className="ol-lock" data-testid="ol-lock" disabled={act.busy || !text.trim()}>🔒 Lock in</button>
      <div className="ol-note">Don’t say what the Host says.</div>
    </form>
  );
}
