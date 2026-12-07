import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { isFrozen, type ConnPlayerView } from '../../../engine/games/theConnection/engine';
import type { PlayerView } from '../../../shared/types';
import { spring } from '../../design/motion';
import { buzzHaptic } from '../../design/sound';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';
import { IceLayer, freezeLabel } from './Ice';

type Props = { view: PlayerView; client: ShowClient };

export type ConnPhoneState = 'waiting' | 'ready' | 'answering' | 'other' | 'frozen-clue' | 'frozen-timed' | 'reopen' | 'resolved';

/** Game 05 phone: revealed evidence, a big buzzer, and the signature freeze. */
export function ConnPlay({ view, client }: Props) {
  const g = view.game as ConnPlayerView;
  if (!g) return null;
  if (g.complete) return <Waiting big="Case closed" small="That's every connection." />;
  if (!g.run || g.run.status === 'ready') return <Waiting big="Gather the evidence" small={`Connection ${g.number} of ${g.total} is coming up.`} />;
  return <ConnController key={g.run.qid} g={g} client={client} contestants={view.contestants} />;
}

function ConnController({ g, client, contestants }: { g: ConnPlayerView; client: ShowClient; contestants: PlayerView['contestants'] }) {
  const now = useServerNow(client, 200);
  const run = g.run!;
  const me = g.me;
  const [pressed, setPressed] = useState(false);
  useEffect(() => setPressed(false), [run.status, run.winner, run.buzzerOpen]);
  const f = run.freezes[me];
  const frozen = isFrozen(f, run.clues, now);
  const winner = contestants.find((c) => c.id === run.winner);

  let state: ConnPhoneState;
  if (run.status === 'resolved') state = 'resolved';
  else if (run.status === 'buzzed') state = run.winner === me ? 'answering' : 'other';
  else if (frozen) state = f?.type === 'clue' ? 'frozen-clue' : 'frozen-timed';
  else if (run.awaitingReopen) state = 'reopen';
  else if (run.buzzerOpen) state = 'ready';
  else state = 'waiting';

  const caption: Record<ConnPhoneState, string> = {
    waiting: 'Get ready…',
    ready: 'Buzz when you see the link!',
    answering: "You're answering — say it out loud!",
    other: `${winner?.name ?? 'Someone'} is answering`,
    'frozen-clue': 'Frozen until the next clue',
    'frozen-timed': 'Frozen — hang tight',
    reopen: 'Waiting for the host to reopen buzzers',
    resolved: '',
  };
  const active = state === 'ready';
  const buzz = () => {
    if (!active || pressed) return;
    setPressed(true);
    buzzHaptic(60);
    void client.game({ type: 'buzz', qid: run.qid }).then((r) => {
      if (!r.ok) setPressed(false);
    });
  };
  const res = run.resolution;

  return (
    <div className="conn-phone" data-testid="conn-phone" data-state={state}>
      <div className="conn-phone-top">
        <span>🔎 Connection {g.number}/{g.total}</span>
        {run.pointsNow !== null && <span className="conn-worth">Worth +{run.buzzPoints ?? run.pointsNow}</span>}
      </div>
      <div className="conn-clues">
        {run.revealedClues.map((c, i) => (
          <motion.div key={i} className="conn-clue" initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={spring.pop} data-testid={`phone-clue-${i + 1}`}>
            <span className="conn-clue-n">{i + 1}</span> {c}
          </motion.div>
        ))}
        {run.revealedHints.map((h, i) => (
          <div key={`h${i}`} className="conn-clue conn-hint">
            <span className="conn-clue-n">H{i + 1}</span> {h}
          </div>
        ))}
      </div>

      {state === 'resolved' && res ? (
        <motion.div
          className={`result ${res.type === 'correct' && res.contestantId === me ? 'good' : 'bad'}`}
          data-testid="player-result"
          data-correct={res.type === 'correct' && res.contestantId === me}
          initial={{ scale: 0.7 }}
          animate={{ scale: 1 }}
          transition={spring.pop}
          style={{ margin: 'auto 0' }}
        >
          <div className="label" style={{ color: 'inherit' }}>The connection</div>
          <div className="display" style={{ fontSize: 52, textTransform: 'uppercase' }}>{run.answer}</div>
          <div className="display" style={{ fontSize: 30 }}>
            {res.type === 'correct' ? (res.contestantId === me ? `You cracked it! +${res.points}` : `${contestants.find((c) => c.id === res.contestantId)?.name ?? 'Someone'} cracked it`) : 'Nobody got it'}
          </div>
        </motion.div>
      ) : (
        <div className="buzzer-wrap">
          <div style={{ position: 'relative', borderRadius: '50%' }}>
            <motion.button
              data-testid="buzzer"
              data-state={state}
              className={`buzzer${pressed ? ' pressed' : ''}`}
              disabled={!active && state !== 'answering'}
              onPointerDown={(e) => {
                e.preventDefault();
                buzz();
              }}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && buzz()}
              animate={active ? { scale: [1, 1.04, 1] } : state === 'answering' ? { scale: 1.06, rotate: -4 } : { scale: 1, rotate: 0 }}
              transition={active ? { repeat: Infinity, duration: 0.9 } : spring.pop}
              style={state === 'answering' ? { background: 'var(--sunflower)', color: 'var(--ink)' } : undefined}
            >
              {state === 'answering' ? '!!!' : active ? 'Buzz!' : '🔒'}
            </motion.button>
            <IceLayer
              freeze={f}
              clues={run.clues}
              now={now}
              round
              sound
              label={freezeLabel(f, run.clues, now, true)}
              testId="phone-frost"
              style={{ fontSize: f?.type === 'timed' ? 'clamp(60px, 22vw, 110px)' : 'clamp(22px, 7vw, 32px)' }}
            />
          </div>
          <div className="buzzer-caption" data-testid="buzzer-caption">
            {frozen ? freezeLabel(f, run.clues, now) : caption[state]}
          </div>
        </div>
      )}
    </div>
  );
}
