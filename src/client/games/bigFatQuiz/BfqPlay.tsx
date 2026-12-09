import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { PlayerControl, PlayerGameView } from '../../../engine/games/bigFatQuiz/types';
import type { PlayerView } from '../../../shared/types';
import { SmallCountdown } from '../../components/Countdown';
import { spring } from '../../design/motion';
import { buzzHaptic } from '../../design/sound';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';

type Props = { view: PlayerView; client: ShowClient };

/** Contestant controller for Game 01: switches automatically between buzzer, text input and answer buttons. */
export function BfqPlay({ view, client }: Props) {
  const g = view.game as PlayerGameView;
  if (!g) return null;
  if (g.stepType === 'stageIntro' && g.stage) return <Waiting big={g.stage.title} small={g.stage.intro} />;
  if (g.stepType === 'complete') return <Waiting big="Game over!" small={`${g.gameTitle} is done. Eyes on the TV.`} />;
  if (g.result) return <Result g={g} />;
  const c = g.control;
  const header = (
    <div className="label" style={{ color: 'inherit', opacity: 0.85, marginBottom: 10 }}>
      Q{g.questionNumber} · {g.stage?.title}
    </div>
  );
  const qid = g.qid ?? '';
  return (
    <>
      {header}
      {c.type === 'buzzer' && <Buzzer control={c} view={view} client={client} qid={qid} />}
      {c.type === 'typed' && <Typed key={qid} control={c} client={client} qid={qid} />}
      {c.type === 'choice' && <Choice key={qid} control={c} client={client} qid={qid} />}
      {c.type === 'none' && <Waiting big={c.message} />}
    </>
  );
}

function Buzzer({ control, view, client, qid }: { control: Extract<PlayerControl, { type: 'buzzer' }>; view: PlayerView; client: ShowClient; qid: string }) {
  const [pressed, setPressed] = useState(false);
  useEffect(() => setPressed(false), [control.state]);
  const active = control.state === 'active';
  const winner = view.contestants.find((x) => x.id === control.winnerId);
  const caption: Record<typeof control.state, string> = {
    locked: 'Buzzers locked — wait for it…',
    active: 'Buzz the moment you know it!',
    won: "You're first! Answer out loud.",
    lost: `${winner?.name ?? 'Someone'} got there first`,
    excluded: "Wrong — you're locked out. If everyone gets it wrong, you're back in",
    done: 'Eyes on the TV',
  };
  const label = active ? 'Buzz!' : control.state === 'won' ? '!!!' : control.state === 'excluded' ? 'Out' : '🔒';
  const buzz = () => {
    if (!active || pressed) return;
    setPressed(true);
    buzzHaptic(60);
    void client.game({ type: 'buzz', qid }).then((r) => {
      if (!r.ok) setPressed(false);
    });
  };
  return (
    <div className="buzzer-wrap">
      <motion.button
        data-testid="buzzer"
        data-state={control.state}
        className={`buzzer${pressed ? ' pressed' : ''}`}
        disabled={!active && control.state !== 'won'}
        onPointerDown={(e) => {
          e.preventDefault();
          buzz();
        }}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && buzz()}
        animate={active ? { scale: [1, 1.04, 1] } : control.state === 'won' ? { scale: 1.06, rotate: -4 } : { scale: 1, rotate: 0 }}
        transition={active ? { repeat: Infinity, duration: 0.9 } : spring.pop}
        style={control.state === 'won' ? { background: 'var(--sunflower)', color: 'var(--ink)' } : undefined}
      >
        {label}
      </motion.button>
      <div className="buzzer-caption" data-testid="buzzer-caption">{caption[control.state]}</div>
    </div>
  );
}

function Typed({ control, client, qid }: { control: Extract<PlayerControl, { type: 'typed' }>; client: ShowClient; qid: string }) {
  // Initialised from the server draft so a reconnect restores what was typed.
  const [text, setText] = useState(control.draft);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = control.state === 'open';

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const onChange = (v: string) => {
    setText(v);
    if (timer.current) clearTimeout(timer.current);
    // Drafts sync to the server so they can be locked at timeout.
    timer.current = setTimeout(() => void client.game({ type: 'draft', qid, text: v }), 250);
  };
  const lock = async () => {
    if (timer.current) clearTimeout(timer.current);
    setBusy(true);
    const r = await client.game({ type: 'lock', qid, text });
    setBusy(false);
    setErr(r.ok ? null : r.reason);
  };

  if (control.state === 'waiting') return <Waiting big="Get ready to type" small="The question is coming up on the TV." />;
  if (control.state === 'locked' || control.state === 'closed') {
    return (
      <div className="answer-panel" data-testid="typed-locked" style={{ margin: 'auto 0' }}>
        <div className="label">{control.state === 'locked' ? 'Locked in' : 'Time’s up'}</div>
        <div className="display" style={{ fontSize: 40, wordBreak: 'break-word' }}>{control.lockedText || <em style={{ opacity: 0.5 }}>no answer</em>}</div>
        <div style={{ fontWeight: 700 }}>Waiting for the reveal…</div>
      </div>
    );
  }
  return (
    <form
      className="answer-panel"
      onSubmit={(e) => {
        e.preventDefault();
        void lock();
      }}
    >
      <div className="answer-panel-top">
        <span className="label">Your answer</span>
        <SmallCountdown client={client} deadline={control.deadline} />
      </div>
      <input
        className="field"
        data-testid="typed-input"
        value={text}
        maxLength={120}
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        enterKeyHint="send"
        disabled={!open}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Type here…"
      />
      {err && <div className="error-text">{err}</div>}
      <button className="btn btn-primary btn-block btn-xl" data-testid="typed-lock" type="submit" disabled={!open || busy || !text.trim()}>
        Lock it in 🔒
      </button>
      <p style={{ margin: 0, fontSize: 14, fontWeight: 650 }}>Locking in is final. If time runs out, whatever you've typed is locked automatically.</p>
    </form>
  );
}

function Choice({ control, client, qid }: { control: Extract<PlayerControl, { type: 'choice' }>; client: ShowClient; qid: string }) {
  const [selected, setSelected] = useState<string | null>(control.selection);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useServerNow(client, 200);
  const openByTime = control.opensAt !== null && now >= control.opensAt;
  const isOpen = control.state === 'open' || (control.state === 'waiting' && openByTime && !!control.options);
  const isTf = control.format === 'trueFalse';

  if (control.state === 'waiting' && !(openByTime && control.options)) {
    return <Waiting big={isTf ? 'True or false?' : 'Read the question'} small="Options appear when the question finishes." />;
  }
  if (control.state === 'locked' || control.state === 'closed') {
    const opt = control.options?.find((o) => o.value === control.selection);
    return (
      <div className="answer-panel" data-testid="choice-locked" style={{ margin: 'auto 0' }}>
        <div className="label">{control.state === 'locked' ? 'Locked in' : 'Time’s up'}</div>
        <div className="display" style={{ fontSize: 40 }}>
          {opt ? (isTf ? opt.text : `${opt.label}: ${opt.text}`) : <em style={{ opacity: 0.5 }}>no answer</em>}
        </div>
        <div style={{ fontWeight: 700 }}>Waiting for the reveal…</div>
      </div>
    );
  }
  const select = (v: string) => {
    setSelected(v);
    void client.game({ type: 'select', qid, option: v });
  };
  const lock = async () => {
    if (!selected) return;
    setBusy(true);
    const r = await client.game({ type: 'lock', qid, option: selected });
    setBusy(false);
    setErr(r.ok ? null : r.reason);
  };
  const letterColours = ['var(--tomato)', 'var(--cobalt)', 'var(--sunflower)', 'var(--mint)'];
  return (
    <div className="answer-panel">
      <div className="answer-panel-top">
        <span className="label">{isTf ? 'True or false?' : 'Pick one'}</span>
        <SmallCountdown client={client} deadline={control.deadline} startsAt={control.opensAt} />
      </div>
      <div className={isTf ? 'tf-grid' : 'choice-grid'}>
        {control.options?.map((o, i) => (
          <button
            key={o.value}
            type="button"
            className="choice"
            data-testid={`choice-${o.value}`}
            aria-pressed={selected === o.value}
            disabled={!isOpen || busy}
            onClick={() => select(o.value)}
          >
            {isTf ? (
              o.text
            ) : (
              <>
                <span className="letter" style={{ background: letterColours[i], color: i === 1 ? '#fff' : 'var(--ink)' }}>{o.label}</span>
                <span>{o.text}</span>
              </>
            )}
          </button>
        ))}
      </div>
      {err && <div className="error-text">{err}</div>}
      <button className="btn btn-primary btn-block btn-xl" data-testid="choice-lock" disabled={!isOpen || !selected || busy} onClick={() => void lock()}>
        Lock it in 🔒
      </button>
    </div>
  );
}

function Result({ g }: { g: PlayerGameView }) {
  const r = g.result!;
  return (
    <motion.div
      className={`result ${r.correct ? 'good' : 'bad'}`}
      data-testid="player-result"
      data-correct={r.correct}
      initial={{ scale: 0.6, rotate: -6 }}
      animate={{ scale: 1, rotate: r.correct ? -2 : 1 }}
      transition={spring.pop}
    >
      <div className="display" style={{ fontSize: 64, textTransform: 'uppercase' }}>{r.correct ? 'Correct!' : 'Not this time'}</div>
      {r.points > 0 && <div className="display" style={{ fontSize: 48 }}>+{r.points}</div>}
      {r.yourAnswer && <p style={{ fontSize: 18, fontWeight: 700 }}>You said: {r.yourAnswer}</p>}
      <p style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Answer: {r.officialAnswer}</p>
    </motion.div>
  );
}
