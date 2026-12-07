import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { SitdPlayerView } from '../../../engine/games/shotInTheDark/engine';
import type { PlayerView } from '../../../shared/types';
import { SmallCountdown } from '../../components/Countdown';
import { spring } from '../../design/motion';
import { CARNIVAL } from '../../design/themes';
import { type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';
import { TIER_LABEL, fmt } from './SitdTv';

type Props = { view: PlayerView; client: ShowClient };
const MAX_DIGITS = 15; // always a safe integer

/** Game 04 phone: full question, a big whole-number input (shown with separators), lock in. */
export function SitdPlay({ view, client }: Props) {
  const g = view.game as SitdPlayerView;
  if (!g) return null;
  if (g.complete) return <Waiting big="Lights up" small="That's every question." />;
  if (g.status === 'ready' || !g.question) return <Waiting big="Take a shot…" small={`Question ${g.number} of ${g.total} is coming up.`} />;
  if (g.status === 'results' && g.result) return <SitdResult g={g} />;
  if (g.status === 'guesses' || (g.status === 'results' && !g.result)) {
    return (
      <div className="sitd-phone">
        <QuestionCard g={g} />
        <div className="answer-panel" data-testid="sitd-waiting" style={{ margin: 'auto 0' }}>
          <div className="label">Guesses are in</div>
          <div className="display" style={{ fontSize: 40 }}>{g.guess !== null ? fmt(g.guess) : <em style={{ opacity: 0.5 }}>no guess</em>}</div>
          <div style={{ fontWeight: 700 }}>Look at the TV… the answer is coming.</div>
        </div>
      </div>
    );
  }
  return <SitdGuess key={g.qid} g={g} client={client} />;
}

function QuestionCard({ g }: { g: SitdPlayerView }) {
  return (
    <div className="sitd-q">
      <div className="sitd-q-top">
        <span>🎯 Q{g.number}/{g.total}</span>
      </div>
      <p data-testid="sitd-phone-question">{g.question!.text}</p>
    </div>
  );
}

function SitdGuess({ g, client }: { g: SitdPlayerView; client: ShowClient }) {
  const [digits, setDigits] = useState(g.guess !== null ? String(g.guess) : g.draft !== null ? String(g.draft) : '');
  const [hint, setHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const onChange = (raw: string) => {
    if (/[-.eE]/.test(raw)) setHint('Whole numbers only — no minus signs or decimals.');
    else setHint(null);
    let d = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (d.length > MAX_DIGITS) {
      d = d.slice(0, MAX_DIGITS);
      setHint('That number is too big.');
    }
    setDigits(d);
    if (timer.current) clearTimeout(timer.current);
    // Only valid drafts are sent; the latest acknowledged one is submitted at timeout.
    if (d) timer.current = setTimeout(() => void client.game({ type: 'draft', qid: g.qid, value: d }), 250);
  };
  const lock = async () => {
    if (!digits) return;
    if (timer.current) clearTimeout(timer.current);
    setBusy(true);
    const r = await client.game({ type: 'lock', qid: g.qid, value: digits });
    setBusy(false);
    setErr(r.ok ? null : r.reason);
  };
  const shown = digits ? fmt(Number(digits)) : '';

  if (g.locked) {
    return (
      <div className="sitd-phone">
        <QuestionCard g={g} />
        <div className="answer-panel" data-testid="sitd-locked" style={{ margin: 'auto 0' }}>
          <div className="label">Locked in</div>
          <div className="display" style={{ fontSize: 48, overflowWrap: 'anywhere' }}>{g.guess !== null ? fmt(g.guess) : ''}</div>
          <div style={{ fontWeight: 700 }}>Waiting for the others…</div>
        </div>
      </div>
    );
  }
  return (
    <form
      className="sitd-phone"
      onSubmit={(e) => {
        e.preventDefault();
        void lock();
      }}
    >
      <QuestionCard g={g} />
      <div className="answer-panel">
        <div className="answer-panel-top">
          <span className="label">Your guess ({g.question!.unit})</span>
          <SmallCountdown client={client} deadline={g.deadline} />
        </div>
        <input
          className="field sitd-input"
          data-testid="sitd-input"
          inputMode="numeric"
          pattern="[0-9,]*"
          autoComplete="off"
          enterKeyHint="send"
          value={shown}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          aria-label="Your guess, whole number"
        />
        {hint && <div className="error-text" style={{ background: 'var(--sunflower)' }}>{hint}</div>}
        {err && <div className="error-text">{err}</div>}
        <button className="btn btn-primary btn-block btn-xl" data-testid="sitd-lock" type="submit" disabled={!digits || busy}>
          Lock in 🎯
        </button>
      </div>
    </form>
  );
}

function SitdResult({ g }: { g: SitdPlayerView }) {
  const r = g.result!;
  return (
    <div className="sitd-phone">
      <motion.div className={`result ${r.total > 0 ? 'good' : 'bad'}`} data-testid="player-result" data-total={r.total} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={spring.pop} style={{ margin: 0 }}>
        {r.tier && <div className="display" style={{ fontSize: r.tier === 'bullseye' ? 54 : 36, textTransform: 'uppercase', color: r.tier === 'bullseye' ? CARNIVAL.gold : undefined }}>{TIER_LABEL[r.tier]}</div>}
        <div className="display" style={{ fontSize: 56 }}>+{r.total}</div>
        <div style={{ fontWeight: 700, fontSize: 17, lineHeight: 1.5 }}>
          Answer: <strong>{fmt(g.answer!)}</strong> {g.question?.unit}
          <br />
          Your guess: {r.guess !== null ? fmt(r.guess) : 'none'}
          {r.guess !== null && (
            <>
              <br />
              Off by {fmt(r.absError!)} ({r.pctError!.toFixed(2)}%)
              <br />
              Placement +{r.placement} · Bonus +{r.precision}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
