import { useEffect, useRef, useState } from 'react';
import type { PtBase, PtPlayerView, PtSelf } from '../../../engine/games/perfectTiming/engine';

/** What the shared timing screens need: the game plus the participant's own slice (a phone, or the Host's desk). */
export type PtSelfView = PtBase & PtSelf;
import { PT_MIN_RED_MS, decimalsFor, formatTarget, parseTarget, pointsFor, secs } from '../../../shared/perfectTiming';
import type { PlayerView } from '../../../shared/types';
import { audioContext } from '../../design/sound';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';
import './pt.css';

type Props = { view: PlayerView; client: ShowClient };

/**
 * Perfect Timing phone. Timing is measured HERE with performance.now(), from
 * the moment a state is on screen to the touch (pointerdown, not click), so
 * network latency never touches a result. Nothing on this screen ever shows
 * elapsed time or moves in a rhythm while a stopwatch runs; the confirmation
 * beeps are short, local and fire after the time has been captured.
 */
export function PtPlay({ view, client }: Props) {
  const g = view.game as PtPlayerView;
  if (!g) return null;
  const name = (pid: string | null | undefined) => (pid === 'host' ? view.social.hostName : view.contestants.find((c) => c.id === pid)?.name ?? '—');
  switch (g.stage) {
    case 'ffIntro':
      return <Waiting big="Reaction test" small="Your screen will turn RED. When it turns GREEN — tap it. Not before!" />;
    case 'ff':
      return <Reaction g={g} client={client} name={name} />;
    case 'ffRule': {
      const holder = g.ff.ruleHolder;
      return holder === g.me ? <Waiting big="Fastest finger!" small="Write your House Rule above — or pass, or write it later." /> : <Waiting big={`${name(holder)} is writing a House Rule`} small="Eyes on the TV." />;
    }
    case 'oddsIntro':
      return <Waiting big="Let’s up the odds" small="Eyes on the TV." />;
    case 'choosing':
      return <ChooseTarget g={g} client={client} />;
    default:
      return <StopwatchPhone g={g} client={client} name={name} />;
  }
}

// ---------------------------------------------------------------- sound (local, short, after the measurement)

function beep(freqs: number[], dur = 0.07) {
  const a = audioContext();
  if (!a) return;
  if (a.state !== 'running') void a.resume();
  const t0 = a.currentTime + 0.005;
  freqs.forEach((f, i) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + i * dur);
    g.gain.exponentialRampToValueAtTime(0.18, t0 + i * dur + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i + 1) * dur);
    o.connect(g).connect(a.destination);
    o.start(t0 + i * dur);
    o.stop(t0 + (i + 1) * dur + 0.02);
  });
}

const send = (client: ShowClient, action: Record<string, unknown>) => client.act({ type: 'game', action } as never);

// ---------------------------------------------------------------- Fastest Finger

/** First time this page showed the red screen for an attempt (a reload restarts the local 5 s minimum). */
const redSeen = new Map<number, { perf: number; server: number }>();

export function Reaction({ g, client, name }: { g: PtSelfView; client: ShowClient; name: (id: string | null | undefined) => string }) {
  const r = g.myReact;
  const a = g.ff.attempt;
  const [green, setGreen] = useState<{ n: number; at: number } | null>(null);
  const [local, setLocal] = useState<{ n: number; kind: 'tap' | 'false' } | null>(null);
  const tapped = useRef(false);
  const n = r?.n ?? -1;
  const waiting = !!r && r.eligible && !r.result && r.goAt !== null && !(local && local.n === n);
  useEffect(() => {
    if (!waiting || !r || r.goAt === null) return;
    tapped.current = false;
    if (!redSeen.has(n)) redSeen.set(n, { perf: performance.now(), server: client.now() });
    const seen = redSeen.get(n)!;
    // GO at the server's moment — but never less than 5 s after THIS phone turned red.
    const goPerf = Math.max(seen.perf + (r.goAt - seen.server), seen.perf + PT_MIN_RED_MS);
    let raf = 0;
    const timer = setTimeout(() => {
      setGreen({ n, at: performance.now() });
      // Refine to when the green frame is actually painted (a touch before then still counts from the switch).
      raf = requestAnimationFrame(() => requestAnimationFrame(() => setGreen((x) => (x && x.n === n && !tapped.current ? { n, at: performance.now() } : x))));
    }, Math.max(0, goPerf - performance.now()));
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [waiting, n]);
  if (!a || !r) return <Waiting big="Fastest Finger" small="Eyes on the TV." />;
  if (!r.eligible) return <Waiting big="Tie-breaker" small={`${a.players.map((p) => name(p)).join(' vs ')} — for the House Rule. Sit tight.`} />;

  const result = r.result ?? (local && local.n === n ? { falseStart: local.kind === 'false', ms: null } : null);
  if (a.revealedAt !== null && r.result) {
    const won = a.winners.includes(g.me);
    const beat = a.beatHost.includes(g.me);
    return (
      <div className="pt-full pt-done" data-testid="pt-react-result">
        <div className="display pt-huge">{r.result.ms !== null ? `${r.result.ms} ms` : r.result.falseStart ? 'False start' : 'No tap'}</div>
        {g.me === 'host' ? (
          <div className="display pt-mid">{a.beatHost.length ? `Beaten by ${a.beatHost.map(name).join(' & ')}` : 'Nobody beat you'}</div>
        ) : (
          <div className="display pt-mid">{won ? (a.kind === 'main' ? `Fastest! +${g.ff.points}` : 'You win the tie-breaker!') : a.winners.length ? `${a.winners.map(name).join(' & ')} ${a.winners.length > 1 ? 'tied' : 'was faster'}` : 'Nobody scored'}</div>
        )}
        {beat && <div className="display pt-mid pt-bth" data-testid="pt-beat-host">You beat the Host! +{g.settings.beatHostPoints}</div>}
      </div>
    );
  }
  if (result?.falseStart)
    return (
      <div className="pt-full pt-false" data-testid="pt-false-start">
        <div className="display pt-huge">FALSE START!</div>
        <div className="display pt-mid">Too eager.</div>
        <div className="display pt-mid">Disqualified.</div>
      </div>
    );
  if (result) return <div className="pt-full pt-done" data-testid="pt-react-in"><div className="display pt-huge">✓ Got it</div><div className="display pt-mid">Eyes on the TV for the results…</div></div>;
  const isGreen = !!green && green.n === n;
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const t = performance.now();
    if (local && local.n === n) return; // further taps have no effect
    if (isGreen) {
      tapped.current = true;
      setLocal({ n, kind: 'tap' });
      void send(client, { type: 'ffTap', n, ms: Math.max(0, t - green!.at) });
    } else {
      tapped.current = true;
      setLocal({ n, kind: 'false' });
      void send(client, { type: 'ffFalse', n });
    }
  };
  return (
    <div className={`pt-full pt-tap ${isGreen ? 'pt-green' : 'pt-red'}`} data-testid="pt-react" data-state={isGreen ? 'go' : 'wait'} onPointerDown={onDown} onContextMenu={(e) => e.preventDefault()}>
      {isGreen ? (
        <div className="display pt-huge">TAP!</div>
      ) : (
        <>
          <div className="display pt-huge pt-pulse">READY</div>
          <div className="display pt-mid">Wait for green…</div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the hidden stopwatch

interface Local {
  /** ms banked by completed running intervals. */
  acc: number;
  /** performance.now() when the current interval started (null = stopped). */
  since: number | null;
  locked: boolean;
  note: string | null;
}
/** Per challenge + restart, so a re-render never loses the running interval. */
const watches = new Map<string, Local>();

export function StopwatchPhone({ g, client, name }: { g: PtSelfView; client: ShowClient; name: (id: string | null | undefined) => string }) {
  const c = g.challenge!;
  const w = g.myWatch;
  const now = useServerNow(client, 250);
  const key = `${c.n}:${w?.restarts ?? 0}`;
  const [, force] = useState(0);
  const rerender = () => force((x) => x + 1);
  const L = watches.get(key) ?? null;

  // Recover the server's view after a reload: a stopped watch resumes from its banked time;
  // a running one was interrupted (that interval can't be measured — never invented).
  if (!L && w && w.status !== 'locked') {
    if (w.status === 'paused') watches.set(key, { acc: w.accMs ?? 0, since: null, locked: false, note: null });
    else if (w.status === 'idle') watches.set(key, { acc: 0, since: null, locked: false, note: null });
  }
  const lw = watches.get(key) ?? null;

  // Leaving the screen mid-run stops the watch at that moment (a hidden page can't be trusted to keep time).
  useEffect(() => {
    const onHide = () => {
      const x = watches.get(key);
      if (document.visibilityState === 'hidden' && x && x.since !== null && !x.locked) {
        x.acc += performance.now() - x.since;
        x.since = null;
        x.note = 'Your stopwatch stopped when you left the screen.';
        void send(client, { type: 'sw', n: c.n, status: 'paused', ms: x.acc });
        rerender();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [key]);

  const target = <div className="pt-target" data-testid="pt-phone-target"><span>Target</span> <b>{formatTarget(c.hundredths)} s</b> <span>· {c.points} pts</span></div>;

  if (c.revealedAt !== null) {
    const isHost = g.me === 'host';
    const r = isHost ? c.host : c.results?.find((x) => x.pid === g.me);
    const all = [...(c.results ?? []), ...(c.host ? [c.host] : [])].flatMap((x) => (x.ms === null ? [] : [x.ms, x.diff!]));
    const dp = decimalsFor(all);
    const won = c.winners.includes(g.me);
    const beat = c.beatHost.includes(g.me);
    return (
      <div className="pt-full pt-done" data-testid="pt-sw-result">
        {target}
        <div className="display pt-huge">{r?.ms != null ? `${secs(r.ms, dp)} s` : '—'}</div>
        {r?.diff != null && <div className="display pt-mid">{r.diff === 0 ? 'Spot on!' : `${secs(r.diff, dp)} s ${r.ms! < c.targetMs ? 'early' : 'late'}`}</div>}
        {isHost ? (
          <div className="display pt-mid">{c.beatHost.length ? `Beaten by ${c.beatHost.map(name).join(' & ')}` : 'Nobody beat you'}</div>
        ) : (
          <div className="display pt-mid">{won ? `You win ${c.points}!` : c.winners.length ? `${c.winners.map(name).join(' & ')} ${c.winners.length > 1 ? 'tie' : 'wins'}` : 'Nobody scores'}</div>
        )}
        {beat && <div className="display pt-mid pt-bth" data-testid="pt-beat-host">You beat the Host! +{g.settings.beatHostPoints}</div>}
      </div>
    );
  }
  if (!w) return <Waiting big="Perfect Timing" small="Eyes on the TV." />;
  if (now < c.openAt) return <div className="pt-full pt-wait" data-testid="pt-sw-announce">{target}<div className="display pt-mid">Eyes on the TV…</div></div>;
  if (w.status === 'locked' || lw?.locked)
    return (
      <div className="pt-full pt-locked" data-testid="pt-sw-locked">
        {target}
        <div className="display pt-huge">🔒 Locked in</div>
        <div className="display pt-mid">Your time is a secret until the reveal.</div>
      </div>
    );
  if (!lw) {
    // Interrupted mid-run by a reload: offer to carry on from the last stop.
    return (
      <div className="pt-full pt-wait" data-testid="pt-sw-interrupted">
        {target}
        <div className="display pt-mid">Your stopwatch was interrupted.</div>
        <p className="pt-note">The time since your last stop couldn’t be counted. Carry on from your last stop, or ask the Host to restart your attempt.</p>
        <button className="pt-btn pt-btn-go" data-testid="pt-sw-recover" onPointerDown={(e) => { e.preventDefault(); watches.set(key, { acc: w.accMs ?? 0, since: null, locked: false, note: null }); void send(client, { type: 'sw', n: c.n, status: 'paused', ms: w.accMs ?? 0 }); rerender(); }}>
          Carry on
        </button>
      </div>
    );
  }

  const start = (e: React.PointerEvent) => {
    e.preventDefault();
    const t = performance.now();
    if (lw.since !== null || lw.locked) return;
    lw.since = t;
    lw.note = null;
    rerender();
    beep([1046]);
    void send(client, { type: 'sw', n: c.n, status: 'running', ms: Math.round(lw.acc) });
  };
  const stop = (e: React.PointerEvent) => {
    e.preventDefault();
    const t = performance.now();
    if (lw.since === null) return;
    lw.acc += t - lw.since;
    lw.since = null;
    rerender();
    beep([523]);
    void send(client, { type: 'sw', n: c.n, status: 'paused', ms: lw.acc });
  };
  const lock = (e: React.PointerEvent) => {
    e.preventDefault();
    if (lw.since !== null || lw.locked) return;
    lw.locked = true;
    rerender();
    beep([784, 1046]);
    void send(client, { type: 'swLock', n: c.n, ms: lw.acc }).then((r) => {
      if (!r.ok) {
        lw.locked = false;
        lw.note = r.reason;
        rerender();
      }
    });
  };

  const started = lw.acc > 0 || lw.since !== null || w.status !== 'idle';
  if (lw.since !== null)
    return (
      <div className="pt-full pt-running" data-testid="pt-sw" data-state="running">
        {target}
        <div className="display pt-mid">Running — count in your head</div>
        <button className="pt-btn pt-btn-stop" data-testid="pt-sw-stop" onPointerDown={stop}>STOP</button>
      </div>
    );
  if (!started)
    return (
      <div className="pt-full" data-testid="pt-sw" data-state="idle">
        {target}
        <div className="pt-note">Start whenever you’re ready. Stop when you think {formatTarget(c.hundredths)} second{c.hundredths === 100 ? ' has' : 's have'} passed.</div>
        <button className="pt-btn pt-btn-go" data-testid="pt-sw-start" onPointerDown={start}>START</button>
      </div>
    );
  return (
    <div className="pt-full" data-testid="pt-sw" data-state="paused">
      {target}
      <div className="display pt-mid">⏸ Stopped</div>
      {lw.note && <div className="pt-note" role="alert">{lw.note}</div>}
      <div className="pt-pair">
        <button className="pt-btn pt-btn-small pt-btn-go" data-testid="pt-sw-resume" onPointerDown={start}>RESUME<small>adds more time</small></button>
        <button className="pt-btn pt-btn-small pt-btn-lock" data-testid="pt-sw-lock" onPointerDown={lock}>LOCK IN<small>final answer</small></button>
      </div>
      <div className="pt-note">No reset. Resuming adds to the time you already have.</div>
    </div>
  );
}

// ---------------------------------------------------------------- Act II: choose a target

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];

function ChooseTarget({ g, client }: { g: PtPlayerView; client: ShowClient }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (g.myTarget)
    return (
      <div className="pt-full pt-locked pt-gold" data-testid="pt-target-locked">
        <div className="display pt-mid">🔒 Your target</div>
        <div className="display pt-huge">{formatTarget(g.myTarget.hundredths)} s</div>
        <div className="display pt-mid">for {pointsFor(g.myTarget.hundredths)} points</div>
        <div className="pt-note">Keep it secret. Nobody — not even the Host — knows when it’s coming.</div>
      </div>
    );
  const parsed = parseTarget(value, g.settings.targetMin, g.settings.targetMax);
  const press = (k: string) => {
    setErr(null);
    if (k === '⌫') return setValue((v) => v.slice(0, -1));
    const next = value + k;
    if (k === '.' && value.includes('.')) return;
    if (/^\d{0,2}(\.\d{0,2})?$/.test(next)) setValue(next === '.' ? '0.' : next);
  };
  const lock = async () => {
    if (!parsed.ok) return;
    setBusy(true);
    const r = await send(client, { type: 'target', value });
    setBusy(false);
    if (!r.ok) setErr(r.reason);
  };
  return (
    <div className="pt-full pt-gold pt-choose" data-testid="pt-choose">
      <div className="display pt-mid">Choose your target</div>
      <div className="pt-readout" data-testid="pt-choose-value">{value || '—'}<span> s</span></div>
      <div className="display pt-points" data-testid="pt-choose-points">{parsed.ok ? `= ${pointsFor(parsed.hundredths)} point${pointsFor(parsed.hundredths) === 1 ? '' : 's'} on offer` : value ? parsed.error : `${g.settings.targetMin}–${g.settings.targetMax} seconds`}</div>
      <div className="pt-keys">
        {KEYS.map((k) => (
          <button key={k} className="pt-key" data-testid={`pt-key-${k === '.' ? 'dot' : k === '⌫' ? 'del' : k}`} onClick={() => press(k)}>{k}</button>
        ))}
      </div>
      {err && <div className="error-text" role="alert">{err}</div>}
      <button className="pt-btn pt-btn-lock pt-btn-wide" data-testid="pt-choose-lock" disabled={!parsed.ok || busy} onClick={() => void lock()}>🔒 Lock in {parsed.ok ? `${formatTarget(parsed.hundredths)} s` : ''}</button>
    </div>
  );
}

