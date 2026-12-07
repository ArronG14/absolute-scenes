import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { BobPlayerView } from '../../../engine/games/bullshitOrBritain/engine';
import { splitWords, visibleWords } from '../../../shared/reveal';
import type { PlayerView } from '../../../shared/types';
import { SmallCountdown } from '../../components/Countdown';
import { spring } from '../../design/motion';
import { TABLOID } from '../../design/themes';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';

type Props = { view: PlayerView; client: ShowClient };

/** Game 02 phone: a mini tabloid mirroring the TV headline, with the two verdict buttons. */
export function BobPlay({ view, client }: Props) {
  const g = view.game as BobPlayerView;
  if (!g) return null;
  if (g.complete) return <Waiting big="Stop the presses!" small="That's all the headlines." />;
  if (g.status === 'ready' || !g.headline || !g.reveal) return <Waiting big="Hold the front page" small="The first headline is coming up." />;
  return <BobController key={g.hid} g={g} client={client} />;
}

function BobController({ g, client }: { g: BobPlayerView; client: ShowClient }) {
  const now = useServerNow(client, 120);
  const [selected, setSelected] = useState<string | null>(g.selection);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setSelected(g.selection ?? null), [g.selection]);
  const words = splitWords(g.headline!);
  const shown = visibleWords(g.reveal!, now);
  const votingOpen = g.status === 'open' && g.opensAt !== null && now >= g.opensAt && !g.locked;

  const select = (v: string) => {
    setSelected(v);
    void client.game({ type: 'select', hid: g.hid, option: v });
  };
  const lock = async () => {
    if (!selected) return;
    setBusy(true);
    const r = await client.game({ type: 'lock', hid: g.hid, option: selected });
    setBusy(false);
    setErr(r.ok ? null : r.reason);
  };

  return (
    <div className="bob-phone" data-testid="bob-phone">
      <div className="bob-phone-mast">
        <span style={{ fontFamily: 'var(--font-serif)', fontSize: 28 }}>Bullshit <em style={{ fontSize: 20 }}>or</em> Britain</span>
        <span className="bob-phone-no">{g.number}/{g.total}</span>
      </div>
      <p className="bob-phone-headline" data-testid="bob-phone-headline" data-visible-words={shown}>
        {words.map((w, i) => (
          <span key={i} style={{ opacity: i < shown ? 1 : 0, transition: 'opacity 120ms' }}>
            {w}{' '}
          </span>
        ))}
      </p>

      {g.result ? (
        <motion.div
          className={`result ${g.result.correct ? 'good' : 'bad'}`}
          data-testid="player-result"
          data-correct={g.result.correct}
          initial={{ scale: 0.7, rotate: -5 }}
          animate={{ scale: 1, rotate: -1 }}
          transition={spring.pop}
          style={{ margin: '4px 0 0' }}
        >
          <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: '0.1em' }}>THE VERDICT</div>
          <div className="display" style={{ fontSize: 58, textTransform: 'uppercase', color: g.result.correct ? '#fff' : g.result.answer === 'britain' ? TABLOID.red : TABLOID.ink }}>
            {g.result.answer}!
          </div>
          <div className="display" style={{ fontSize: 34 }}>{g.result.correct ? `You got it! +${g.result.points}` : g.result.yourAnswer ? 'You got done.' : 'No vote, no points.'}</div>
        </motion.div>
      ) : (
        <>
          <div className="answer-panel-top" style={{ color: 'inherit' }}>
            <span className="label" style={{ color: 'inherit' }}>
              {g.locked ? 'Locked in — waiting for the others' : votingOpen ? 'Your verdict?' : 'Voting opens when the headline is done'}
            </span>
            {g.status === 'open' && <SmallCountdown client={client} deadline={g.deadline} startsAt={g.opensAt} />}
          </div>
          <div className="bob-buttons">
            {(['bullshit', 'britain'] as const).map((v) => (
              <button
                key={v}
                type="button"
                data-testid={`bob-${v}`}
                className={`bob-btn bob-btn-${v}`}
                aria-pressed={selected === v}
                disabled={!votingOpen || busy}
                onClick={() => select(v)}
              >
                {v}
                {selected === v && <span className="bob-tick">✓</span>}
              </button>
            ))}
          </div>
          {err && <div className="error-text">{err}</div>}
          {!g.locked && (
            <button className="btn btn-primary btn-block btn-xl" data-testid="bob-lock" disabled={!votingOpen || !selected || busy} onClick={() => void lock()}>
              Lock it in 🔒
            </button>
          )}
        </>
      )}
    </div>
  );
}
