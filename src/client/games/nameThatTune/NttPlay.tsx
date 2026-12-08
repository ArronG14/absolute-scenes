import { motion } from 'motion/react';
import type { NttPlayerView } from '../../../engine/games/nameThatTune/engine';
import type { PlayerView } from '../../../shared/types';
import { spring } from '../../design/motion';
import { buzzHaptic } from '../../design/sound';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';

type Props = { view: PlayerView; client: ShowClient };

/** Game 06A phone: a big buzzer when the host opens buzzers; clear answering/waiting states. No answers ever. */
export function NttPlay({ view, client }: Props) {
  const g = view.game as NttPlayerView;
  const now = useServerNow(client, 250);
  if (!g) return null;
  const name = (pid: string | null | undefined) => view.contestants.find((c) => c.id === pid)?.name ?? 'Someone';
  if (g.complete) return <Waiting big="That’s a wrap" small="Eyes on the TV." />;
  if (g.result) {
    const mine = g.result.pid === g.me;
    return (
      <motion.div className={`result ${mine ? 'good' : 'bad'}`} data-testid="player-result" initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring.pop}>
        <div className="display" style={{ fontSize: 56 }}>{mine ? `+${g.result.total}` : g.result.pid ? name(g.result.pid) : 'Unsolved'}</div>
        <div style={{ fontWeight: 750 }}>{mine ? 'You named that tune!' : g.result.pid ? 'got it this time.' : 'Nobody got it.'}</div>
      </motion.div>
    );
  }
  if (g.buzz) {
    const mine = g.buzz.pid === g.me;
    return (
      <div className="ntt-phone" data-testid="ntt-phone" data-state={mine ? 'answering' : 'locked'}>
        <motion.div className="ntt-phone-card" initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={spring.pop}>
          <div className="display" style={{ fontSize: 44, lineHeight: 1 }}>{mine ? 'Your buzz!' : `${name(g.buzz.pid)} is answering`}</div>
          <div style={{ fontWeight: 750 }}>{mine ? `Say the song title — worth ${g.buzz.points}` : 'Buzzers are locked.'}</div>
        </motion.div>
      </div>
    );
  }
  const playing = g.playing && now < g.playing.until;
  if (!g.buzzOpen) {
    return (
      <div className="ntt-phone" data-testid="ntt-phone" data-state="waiting">
        <div className="ntt-phone-card">
          <div className="label" style={{ color: 'inherit' }}>Track {g.index + 1} of {g.total} · worth {g.points}</div>
          <div className="display" style={{ fontSize: 40, lineHeight: 1 }}>{playing ? (g.playing!.full ? '🎵 The full clip…' : `🎵 ${g.playing!.seconds}-second clip…`) : 'Listen…'}</div>
          <div style={{ fontWeight: 700 }}>Buzzers open when the host says.</div>
        </div>
      </div>
    );
  }
  return (
    <div className="buzzer-wrap" data-testid="ntt-phone" data-state="ready">
      <div className="label" style={{ textAlign: 'center', color: 'inherit' }}>Track {g.index + 1} · worth {g.points}{playing ? ' · 🎵' : ''}</div>
      <button
        className="buzzer"
        data-testid="buzzer"
        onPointerDown={() => {
          buzzHaptic(60);
          void client.game({ type: 'buzz', index: g.index });
        }}
      >
        BUZZ
      </button>
      <div className="buzzer-caption">Buzz, then say the song title.</div>
    </div>
  );
}
