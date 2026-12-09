import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { BcBet, BcPublicTurn } from '../../../engine/games/backChat/engine';
import { colourById } from '../../../shared/palette';
import type { PlayerView } from '../../../shared/types';
import { Portrait } from '../../components/Portrait';
import { spring } from '../../design/motion';
import { buzzHaptic } from '../../design/sound';
import { useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';
import { fetchClip, micProblem, playBuffer, secureUrl, stopPlayback, uploadTake, usePlaying, useRecorder, type ClipKind } from './audio';
import { BC, Backwards, usePeople, type Person } from './BcTv';

/**
 * Game 09 Back Chat — the phones. Efficient, one job per screen:
 * guesser (pick a champion → seat with headphones → back to the seat, headphones
 * off → play it backwards on the TV → ONE recording, sent on stop), champion (the secret name + record),
 * bettors (20-second private casino: Correct/Incorrect, 1–20, lock or skip).
 */
type Clip = { id: string; durationMs: number } | null;
type G = {
  viewer: 'player';
  me: string;
  role: 'guesser' | 'champion' | 'other';
  settings: { betSeconds: number; maxStake: number; stakePresets: number[]; maxRecordSeconds: number };
  order: string[];
  turn: BcPublicTurn;
  complete: boolean;
  secret: { name: string; pronunciation: string | null } | null;
  clips: { original: Clip };
  myBet: BcBet | null;
  canBet: boolean;
};

export function BcPlay({ view, client }: { view: PlayerView; client: ShowClient }) {
  const g = view.game as G | null;
  const person = usePeople(view, view.social.hostName, view.social.hostPortrait);
  if (!g) return null;
  if (g.complete) return <Waiting big="That’s Back Chat" small="Eyes on the TV." />;
  const t = g.turn;
  const guesser = person(t.guesserId);
  const champion = t.championId ? person(t.championId) : null;
  const k = `${t.index}`;

  if (t.stage === 'verdict' || t.stage === 'skipped') return <Result key={k} g={g} view={view} client={client} person={person} />;

  if (g.role === 'guesser') {
    if (t.stage === 'champion') return <ChooseChampion key={k} g={g} view={view} client={client} person={person} />;
    if (t.stage === 'seat') return <Card key={k} testid="bc-phone-seat" bg={BC.yellow} big="🎧 To the guessing seat" small={`Headphones on. ${champion?.name ?? 'Your champion'} is about to record the secret name — no listening!`} />;
    if (t.stage === 'record') return <Card key={k} testid="bc-phone-wait-record" bg={BC.yellow} big="🎧 Headphones on" small={`${champion?.name} is recording it now…`} />;
    return <GuesserListen key={k} g={g} view={view} client={client} />;
  }

  if (g.role === 'champion' && (t.stage === 'record' || t.stage === 'listen') && g.secret) return <ChampionRecord key={k} g={g} view={view} client={client} guesser={guesser} />;

  if (t.stage === 'betting' && g.canBet) return <BetSlip key={k} g={g} client={client} guesser={guesser} />;
  if ((t.stage === 'betting' || t.stage === 'reveal') && g.myBet) return <BetDone bet={g.myBet} closed={t.betting?.closedAt != null} />;

  const msg =
    t.stage === 'champion'
      ? `${guesser.name} is choosing a champion…`
      : t.stage === 'seat' || t.stage === 'record'
        ? `${champion?.name ?? 'The champion'} is recording a secret name for ${guesser.name}.`
        : t.stage === 'listen'
          ? `${guesser.name} is listening backwards…`
          : 'Eyes on the TV — here comes the reconstruction.';
  return <Waiting big={`Turn ${t.index + 1} of ${t.total}`} small={msg} />;
}

function Card({ big, small, bg, testid, children }: { big: string; small?: string; bg: string; testid?: string; children?: ReactNode }) {
  return (
    <motion.div className="bc-card" data-testid={testid} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ background: bg }}>
      <div className="display bc-card-big">{big}</div>
      {small && <p className="bc-card-small">{small}</p>}
      {children}
    </motion.div>
  );
}

function ChooseChampion({ g, view, client, person }: { g: G; view: PlayerView; client: ShowClient; person: (id: string) => Person }) {
  const act = useAction(client);
  const options = [...g.order.filter((id) => id !== g.me), 'host'].map(person);
  return (
    <div className="bc-phone" data-testid="bc-phone-champion">
      <div className="bc-phone-head">
        <div className="label">Your turn · {g.turn.index + 1} of {g.turn.total}</div>
        <div className="display bc-phone-title">Pick your champion</div>
        <p>They’ll secretly record a famous name for you to hear <b>backwards</b>.</p>
      </div>
      <div className="bc-champions">
        {options.map((p, i) => {
          const col = colourById(p.colour);
          return (
            <motion.button key={p.id} className="bc-champion" data-testid={`bc-champion-${p.id}`} disabled={act.busy} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: i * 0.06 }} style={{ background: col.hex, color: col.ink }} onClick={() => void act.run({ type: 'game', action: { type: 'chooseChampion', turn: g.turn.index, championId: p.id } })}>
              <Portrait src={p.portrait} name={p.name} colour={p.colour} size={84} border={5} shadow={false} />
              <span className="display">{p.name}</span>
            </motion.button>
          );
        })}
      </div>
      {act.err && <div className="error-text">{act.err}</div>}
      <MicCheck view={view} />
    </div>
  );
}

/** Warns early (on the guesser's first screen) if this phone can't record: the fix is the secure link. */
function MicCheck({ view }: { view: PlayerView }) {
  const problem = micProblem();
  if (!problem) return null;
  const link = secureUrl(view.httpsPort);
  return (
    <div className="bc-mic-warn" data-testid="bc-mic-warn">
      🎙️ This page can’t use the microphone.{' '}
      {link ? (
        <a href={link} data-testid="bc-secure-link">
          Open the secure link
        </a>
      ) : (
        'Ask the host.'
      )}
    </div>
  );
}

function Recorder({ g, view, client, kind, label, onDone, oneTake = false, blocked = false, onRecording }: { g: G; view: PlayerView; client: ShowClient; kind: 'champion' | 'imitation'; label: string; onDone?: () => void; oneTake?: boolean; blocked?: boolean; onRecording?: (on: boolean) => void }) {
  const rec = useRecorder(g.settings.maxRecordSeconds);
  useEffect(() => onRecording?.(rec.state === 'asking' || rec.state === 'recording' || rec.state === 'processing'), [rec.state]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = useServerNow(client, 200);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const secs = rec.startedAt ? Math.min(g.settings.maxRecordSeconds, Math.floor((Date.now() - rec.startedAt) / 1000)) : 0;
  void now;
  const submit = async () => {
    if (!rec.wav) return;
    setSending(true);
    setErr(null);
    const e = await uploadTake(client, view.mode, kind, g.turn.index, rec.wav);
    setSending(false);
    if (e) setErr(e);
    else onDone?.();
  };
  // One take: the attempt is sent the moment they stop (no listen-back, no retake).
  const sentFor = useRef<Uint8Array | null>(null);
  useEffect(() => {
    if (!oneTake || rec.state !== 'ready' || !rec.wav || sentFor.current === rec.wav) return;
    sentFor.current = rec.wav;
    void submit();
  }, [oneTake, rec.state, rec.wav]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="bc-recorder" data-testid={`bc-recorder-${kind}`} data-state={rec.state}>
      <div className="bc-rec-status" data-testid="bc-rec-status">
        {rec.state === 'idle' && 'Ready when you are'}
        {rec.state === 'asking' && 'Allow the microphone…'}
        {rec.state === 'recording' && (
          <>
            <motion.span animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 0.8, repeat: Infinity }} style={{ color: BC.coral }}>●</motion.span> Recording… {secs}s
          </>
        )}
        {rec.state === 'processing' && 'Processing…'}
        {rec.state === 'ready' && (oneTake ? (sending ? 'Sending…' : err ? 'Not sent yet' : '✓ Sent') : '✓ Got it — submit, or record again')}
        {rec.state === 'error' && <span className="error-text">{rec.error}</span>}
      </div>
      {rec.state === 'recording' ? (
        <button className="btn btn-block btn-xl bc-btn-stop" data-testid="bc-rec-stop" onClick={() => rec.stop()}>■ Stop</button>
      ) : oneTake && rec.state === 'ready' ? null : (
        <button className="btn btn-block btn-xl bc-btn-rec" data-testid="bc-rec-start" disabled={rec.state === 'asking' || rec.state === 'processing' || sending || blocked} onClick={() => void rec.start()}>
          🎙️ {!oneTake && (rec.state === 'ready' || rec.state === 'error') ? 'Record again' : rec.state === 'error' ? 'Try the microphone again' : blocked ? 'Wait for the TV to finish…' : label}
        </button>
      )}
      {oneTake && rec.state === 'ready' && err && (
        <button className="btn btn-primary btn-block btn-xl" data-testid="bc-rec-submit" disabled={sending} onClick={() => void submit()}>
          {sending ? 'Sending…' : 'Send it again ▶'}
        </button>
      )}
      {!oneTake && rec.state === 'ready' && (
        <button className="btn btn-primary btn-block btn-xl" data-testid="bc-rec-submit" disabled={sending} onClick={() => void submit()}>
          {sending ? 'Sending…' : kind === 'imitation' ? 'Submit my attempt ▶' : 'Submit ▶'}
        </button>
      )}
      {err && <div className="error-text" data-testid="bc-rec-error">{err}</div>}
      <MicCheck view={view} />
    </div>
  );
}

function ChampionRecord({ g, view, client, guesser }: { g: G; view: PlayerView; client: ShowClient; guesser: Person }) {
  const done = g.turn.stage === 'listen';
  return (
    <div className="bc-phone" data-testid="bc-phone-secret">
      <div className="bc-phone-head">
        <div className="label">You’re {guesser.name}’s champion · say it clearly</div>
        <motion.div className="display bc-secret" data-testid="bc-secret-name" initial={{ scale: 0.6, rotate: -4 }} animate={{ scale: 1, rotate: -1 }} transition={spring.pop}>
          {g.secret!.name}
        </motion.div>
        {g.secret!.pronunciation && <p className="bc-pron">Say it {g.secret!.pronunciation}</p>}
        <p>🤫 Shh. Don’t let anyone see this.</p>
      </div>
      {done ? <Card big="✓ Sent" small={`${guesser.name} is hearing it backwards now.`} bg={BC.mint} testid="bc-champion-done" /> : <Recorder g={g} view={view} client={client} kind="champion" label="Record the name" />}
    </div>
  );
}

function ListenButton({ client, view, clip, kind, label, testid }: { client: ShowClient; view: PlayerView; clip: Clip; kind: ClipKind; label: string; testid: string }) {
  const playing = usePlaying();
  const [err, setErr] = useState<string | null>(null);
  const key = clip ? `${clip.id}:${kind}` : '';
  const on = !!clip && playing === key;
  useEffect(() => {
    if (clip) void fetchClip(client, view.mode, clip.id, kind).catch(() => undefined); // preload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip?.id, kind]);
  return (
    <>
      <button
        className={`btn btn-block btn-xl bc-btn-listen${on ? ' on' : ''}`}
        data-testid={testid}
        data-playing={on ? 'yes' : 'no'}
        disabled={!clip}
        onClick={async () => {
          if (!clip) return;
          if (on) return stopPlayback();
          setErr(null);
          try {
            await playBuffer(await fetchClip(client, view.mode, clip.id, kind), key);
          } catch {
            setErr('Couldn’t play that — tap again');
          }
        }}
      >
        {on ? '■ Stop' : label}
      </button>
      {err && <div className="error-text">{err}</div>}
    </>
  );
}

/**
 * The guesser back in their seat, headphones off (producer's flow, 9 Dec): ▶ plays the backwards clip out of the
 * TV for the whole room, as often as they like; then ONE recording — sent the moment they stop, which opens the bets.
 */
function GuesserListen({ g, view, client }: { g: G; view: PlayerView; client: ShowClient }) {
  const act = useAction(client);
  const now = useServerNow(client, 250);
  const t = g.turn;
  const submitted = t.hasImitation;
  const left = t.betting && t.betting.closedAt === null ? Math.max(0, Math.ceil((t.betting.deadline - now) / 1000)) : 0;
  const tvPlaying = !!t.tvPlay && t.tvPlay.kind === 'play' && t.tvPlay.clip === 'originalRev' && now < t.tvPlay.at + t.tvPlay.durationMs + 200;
  const [recording, setRecording] = useState(false);
  useEffect(() => {
    if (t.stage === 'listen') buzzHaptic([60, 40, 60]);
  }, [t.stage]);
  if (submitted)
    return (
      <div className="bc-phone" data-testid="bc-phone-guesser" data-stage={t.stage}>
        <Card big="✓ Recorded" small={t.betting?.closedAt == null ? `The others are betting on you… ${left}s. Then the host plays your attempt to the room — say your answer out loud!` : 'The host plays your attempt to the room — then say your answer out loud!'} bg={BC.mint} testid="bc-ready-done" />
      </div>
    );
  return (
    <div className="bc-phone" data-testid="bc-phone-guesser" data-stage={t.stage}>
      <div className="bc-banner" data-testid="bc-back-to-seat">
        ↩ Headphones off · back to your seat
      </div>
      <div className="bc-phone-head">
        <div className="display bc-phone-title">
          <Backwards>Listen backwards</Backwards>
        </div>
        <p>Play it on the TV as many times as you like. When you’re ready, you get <b>ONE</b> recording — it’s sent as soon as you stop.</p>
      </div>
      <button
        className={`btn btn-block btn-xl bc-btn-listen${tvPlaying ? ' on' : ''}`}
        data-testid="bc-play-backwards"
        data-playing={tvPlaying ? 'yes' : 'no'}
        disabled={act.busy || recording || tvPlaying}
        onClick={() => void act.run({ type: 'game', action: { type: 'playBackwards', turn: t.index } })}
      >
        {tvPlaying ? '🔊 Playing on the TV…' : '▶ Play it backwards on the TV'}
      </button>
      {act.err && <div className="error-text">{act.err}</div>}
      <Recorder g={g} view={view} client={client} kind="imitation" label="Record my ONE attempt" oneTake blocked={tvPlaying} onRecording={setRecording} />
    </div>
  );
}

function BetSlip({ g, client, guesser }: { g: G; client: ShowClient; guesser: Person }) {
  const act = useAction(client);
  const now = useServerNow(client, 200);
  const b = g.turn.betting!;
  const [prediction, setPrediction] = useState<'correct' | 'incorrect' | null>(null);
  const [stake, setStake] = useState(10);
  const left = Math.max(0, Math.ceil((b.deadline - now) / 1000));
  const max = g.settings.maxStake;
  const bet = g.myBet;
  if (bet && bet.status !== 'deciding') return <BetDone bet={bet} closed={b.closedAt !== null} />;
  if (b.closedAt !== null || left === 0) return <Card big="Bets closed" small="No bet this time." bg="#9aa59f" testid="bc-bet-missed" />;
  return (
    <div className="bc-phone bc-casino" data-testid="bc-bet-slip">
      <div className="bc-bet-head">
        <span className="display">🎰 Bets are open</span>
        <span className={`display bc-bet-clock${left <= 5 ? ' hot' : ''}`} data-testid="bc-bet-clock">{left}</span>
      </div>
      <p className="bc-bet-q">Will <b>{guesser.name}</b> get it?</p>
      <div className="bc-pred">
        <button className={`bc-pred-btn yes${prediction === 'correct' ? ' on' : ''}`} data-testid="bc-predict-correct" onClick={() => setPrediction('correct')}>✓ Correct</button>
        <button className={`bc-pred-btn no${prediction === 'incorrect' ? ' on' : ''}`} data-testid="bc-predict-incorrect" onClick={() => setPrediction('incorrect')}>✗ Incorrect</button>
      </div>
      <div className="bc-stakes">
        {g.settings.stakePresets.map((n) => (
          <button key={n} className={`bc-chip${stake === n ? ' on' : ''}`} data-testid={`bc-stake-${n}`} onClick={() => setStake(n)}>{n}</button>
        ))}
      </div>
      <div className="bc-stepper">
        <button className="btn" data-testid="bc-stake-minus" disabled={stake <= 1} onClick={() => setStake((s) => Math.max(1, s - 1))}>−</button>
        <span className="display" data-testid="bc-stake">{stake}</span>
        <button className="btn" data-testid="bc-stake-plus" disabled={stake >= max} onClick={() => setStake((s) => Math.min(max, s + 1))}>+</button>
      </div>
      <div className="bc-odds">Right: <b>+{stake}</b> · Wrong: <b>−{stake}</b> championship points</div>
      <button className="btn btn-primary btn-block btn-xl" data-testid="bc-lock-bet" disabled={!prediction || act.busy} onClick={() => void act.run({ type: 'game', action: { type: 'bet', turn: g.turn.index, prediction, stake } })}>
        🔒 Lock bet
      </button>
      <button className="btn btn-ghost btn-block" data-testid="bc-skip-bet" disabled={act.busy} onClick={() => void act.run({ type: 'game', action: { type: 'skipBet', turn: g.turn.index } })}>
        Skip betting
      </button>
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}

function BetDone({ bet, closed }: { bet: BcBet; closed: boolean }) {
  if (bet.status === 'locked')
    return (
      <Card big={`🔒 ${bet.stake} on ${bet.prediction === 'correct' ? 'Correct' : 'Incorrect'}`} small={`Right: +${bet.stake} · Wrong: −${bet.stake}. ${closed ? 'Bets are closed.' : 'Waiting for bets to close…'}`} bg={BC.gold} testid="bc-bet-locked" />
    );
  return <Card big={bet.status === 'skipped' ? 'Sitting this one out' : 'No bet'} small="Eyes on the TV." bg="#9aa59f" testid="bc-bet-skipped" />;
}

function Result({ g, view, client, person }: { g: G; view: PlayerView; client: ShowClient; person: (id: string) => Person }) {
  const t = g.turn;
  const v = t.verdict;
  if (!v) return <Waiting big="Turn skipped" small="On to the next one." />;
  const mine = v.settlements.find((s) => s.id === g.me);
  const guesser = person(t.guesserId);
  return (
    <div className="bc-phone" data-testid="bc-phone-result">
      <Card big={v.name} small={`${guesser.name}: ${v.correct ? `correct! +${v.points}` : 'not this time'}`} bg={v.correct ? BC.mint : BC.coral} testid="bc-result" />
      {mine && <Card big={mine.amount > 0 ? `+${mine.amount} 🎰` : `−${Math.abs(mine.amount)} 🎰`} small={mine.amount > 0 ? 'Your bet came in.' : 'The house wins this one.'} bg={mine.amount > 0 ? BC.gold : '#c9c2b4'} testid="bc-my-settlement" />}
      {g.role === 'guesser' && g.clips.original && <ListenButton client={client} view={view} clip={g.clips.original} kind="original" label="▶ What they actually said" testid="bc-listen-original" />}
    </div>
  );
}
