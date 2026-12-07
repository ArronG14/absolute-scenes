import { motion } from 'motion/react';
import type { FtlPlayerView } from '../../../engine/games/finishThatLyric/engine';
import type { PlayerView } from '../../../shared/types';
import { spring } from '../../design/motion';
import { buzzHaptic } from '../../design/sound';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';

type Props = { view: PlayerView; client: ShowClient };

/** Game 06B phone: whose turn it is, a steal buzzer only for eligible players, and final-chance / result states. Never any lyrics. */
export function FtlPlay({ view, client }: Props) {
  const g = view.game as FtlPlayerView;
  const now = useServerNow(client, 250);
  if (!g) return null;
  const name = (pid: string | null | undefined) => view.contestants.find((c) => c.id === pid)?.name ?? 'Someone';
  const me = g.me;
  if (g.complete) return <Waiting big="That’s the last line" small="Eyes on the TV." />;
  const card = (state: string, big: string, small: string, hot = false) => (
    <div className="ntt-phone" data-testid="ftl-phone" data-state={state}>
      <motion.div className={`ntt-phone-card${hot ? ' hot' : ''}`} key={state} initial={{ scale: 0.85 }} animate={{ scale: 1 }} transition={spring.pop}>
        <div className="label" style={{ color: 'inherit' }}>Song {g.index + 1} of {g.total}</div>
        <div className="display" style={{ fontSize: 40, lineHeight: 1 }}>{big}</div>
        <div style={{ fontWeight: 750 }}>{small}</div>
      </motion.div>
    </div>
  );

  if (g.stage === 'resolved') {
    const r = g.result!;
    const mine = r.winner === me;
    return (
      <motion.div className={`result ${mine ? 'good' : 'bad'}`} data-testid="player-result" initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring.pop}>
        <div className="display" style={{ fontSize: 56 }}>{mine ? `+${g.points}` : r.winner ? name(r.winner) : 'Nobody'}</div>
        <div style={{ fontWeight: 750 }}>{mine ? 'You finished that lyric!' : r.winner ? 'finished it.' : 'No points this time.'}</div>
      </motion.div>
    );
  }
  if (g.stage === 'turn') {
    const playing = g.playing && now < g.playing.until;
    return g.pid === me
      ? card('mine', playing ? '🎵 Listen…' : 'Your song! 🎤', 'When the music stops, sing or say the very next line.', true)
      : card('watching', `${name(g.pid)}’s turn`, playing ? 'Listening… shh!' : 'Watch the TV.');
  }
  if (g.pid === me) return card('fell', 'The floor opened 🙃', 'You’re out for this one — the others can steal.');
  if (g.stage === 'floor') return card('get-ready', 'Get ready to steal…', 'Buzzers open when the host says.');
  if (g.stage === 'final') {
    if (g.finalPid === me) return card('final', 'Final chance! 🎤', 'No buzzer needed — sing or say the next line.', true);
    return card('out', g.failedStealer === me ? 'Not this time' : 'Final chance', `${name(g.finalPid)} has one last go.`);
  }
  // steal
  if (g.stealBuzz) {
    return g.stealBuzz.pid === me ? card('stealing', 'You’re stealing! 🎤', 'Sing or say the next line.', true) : card('locked', `${name(g.stealBuzz.pid)} buzzed first`, 'Buzzers are locked.');
  }
  if (!g.stealers.includes(me)) return card('out', 'Steal in progress', 'Watch the TV.');
  return (
    <div className="buzzer-wrap" data-testid="ftl-phone" data-state="steal">
      <div className="label" style={{ textAlign: 'center', color: 'inherit' }}>The floor is open!</div>
      <button
        className="buzzer"
        data-testid="buzzer"
        onPointerDown={() => {
          buzzHaptic(60);
          void client.game({ type: 'buzz', index: g.index });
        }}
      >
        Steal
      </button>
      <div className="buzzer-caption">Buzz to finish {name(g.pid)}’s lyric for +{g.points}</div>
    </div>
  );
}
