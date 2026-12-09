import { useState, type ReactNode } from 'react';
import type { BcBet, BcClip, BcPublicTurn } from '../../../engine/games/backChat/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { ActionBar, useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';
import { fetchClip, micProblem, playBuffer, stopPlayback, uploadTake, usePlaying, useRecorder } from './audio';

/**
 * Game 09 Back Chat — the host desk. One obvious next step per stage in the
 * action bar; the answer card (canonical name) is always visible to the host;
 * recovery (change champion, re-record, reset the attempt, close bets, mark
 * ready, skip the turn) sits in a small drawer so it never crowds the show.
 */
type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };
type G = {
  viewer: 'host';
  settings: { betSeconds: number; maxStake: number; maxRecordSeconds: number; stakePresets: number[] };
  order: string[];
  turn: BcPublicTurn;
  complete: boolean;
  history: { index: number; guesserId: string; name: string; correct: boolean | null; points: number; settlements: { id: string; amount: number }[] }[];
  answer: string;
  pronunciation: string | null;
  clips: { original: BcClip | null; imitation: BcClip | null };
  bets: Record<string, BcBet> | null;
  usesStandIns: boolean;
};

export function BcHost({ view, client, children, undo }: Props) {
  const g = view.game as G | null;
  const act = useAction(client);
  const now = useServerNow(client, 250);
  if (!g) return null;
  const t = g.turn;
  const game = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action: { turn: t.index, ...action } });
  const name = (id: string | null | undefined) => (id === 'host' ? view.social.hostName : (view.contestants.find((c) => c.id === id)?.name ?? '—'));
  const dot = (id: string | null | undefined) => <span className="dot" style={{ background: id === 'host' ? '#140c26' : colourById(view.contestants.find((c) => c.id === id)?.colour).hex }} />;

  const shell = (body: ReactNode, actions: ReactNode) => (
    <>
      <main className="host-main">
        {body}
        {children}
      </main>
      <ActionBar error={act.err}>
        {undo}
        {actions}
      </ActionBar>
    </>
  );

  if (g.complete)
    return shell(
      <section className="card stack" data-testid="host-bc-recap">
        <h2 className="display" style={{ margin: 0, fontSize: 28 }}>All twelve turns played</h2>
        {g.history.map((h) => (
          <div key={h.index} className="host-status">
            <span className="name">{dot(h.guesserId)} {h.index + 1}. {name(h.guesserId)}</span>
            <span className="answer" style={{ fontSize: 15 }}>{h.name} · {h.correct === null ? 'skipped' : h.correct ? `✓ +${h.points}` : '✗'}</span>
          </div>
        ))}
      </section>,
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>ROUND COMPLETE ▶</button>,
    );

  const left = t.betting && t.betting.closedAt === null ? Math.max(0, Math.ceil((t.betting.deadline - now) / 1000)) : 0;
  const head = (
    <section className="card stack bc-host-head" data-testid="host-bc-head" data-stage={t.stage} data-turn={t.index}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="label">Turn {t.index + 1} / {t.total} · {dot(t.guesserId)} {name(t.guesserId)} guessing{t.championId ? ` · champion ${name(t.championId)}` : ''}</span>
        <span className="tag" data-testid="host-bc-stage">{STAGE[t.stage]}</span>
      </div>
      <div className="bc-host-answer" data-testid="host-bc-answer">
        <span className="label">Answer (host only)</span>
        <span className="display">{g.answer}</span>
        {g.pronunciation && <small>{g.pronunciation}</small>}
      </div>
      {g.usesStandIns && !view.mode?.startsWith('reh') && <div className="error-text">⚠ Private family names not found — stand-ins in use (data/private/back-chat-family.json)</div>}
    </section>
  );

  let body: ReactNode = null;
  let main: ReactNode = null;
  switch (t.stage) {
    case 'champion':
      body = <p className="bc-host-cue">{name(t.guesserId)} is picking a champion on their phone (a contestant or you).</p>;
      break;
    case 'seat':
      body = <p className="bc-host-cue">Send {name(t.guesserId)} to the guessing seat with headphones on. Check they can’t hear the room.</p>;
      main = <button className="btn btn-primary btn-block btn-xl" data-testid="host-bc-seat-ready" disabled={act.busy} onClick={() => game({ type: 'seatReady' })}>🎧 Seated, headphones on ▶</button>;
      break;
    case 'record':
      body = t.championId === 'host' ? <HostRecorder g={g} view={view} client={client} /> : <p className="bc-host-cue">{name(t.championId)} is recording the name on their phone.</p>;
      break;
    case 'listen':
      body = <p className="bc-host-cue">Headphones off — {name(t.guesserId)} back to their seat. They play it backwards on the TV as often as they like, then record one attempt.</p>;
      break;
    case 'betting':
      body = <Bets g={g} name={name} dot={dot} left={left} />;
      main =
        t.betting?.closedAt === null ? (
          <div className="bc-host-wait" data-testid="host-bc-betting">🎰 Bets close in {left}s{t.guesserReady ? ' · guesser ready' : ''}</div>
        ) : (
          <div className="bc-host-wait">Waiting for {name(t.guesserId)} to tap Ready…</div>
        );
      break;
    case 'reveal':
      body = (
        <>
          <Bets g={g} name={name} dot={dot} left={0} />
          <p className="bc-host-cue">{t.revealedAt ? `Ask ${name(t.guesserId)} for one answer, then judge it.` : 'Bets are closed and the guesser is ready. Play it to the room.'}</p>
        </>
      );
      main = !t.revealedAt ? (
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-bc-play-reveal" disabled={act.busy} onClick={() => game({ type: 'playReveal' })}>▶ Play the reconstruction on TV</button>
      ) : (
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn-xl" data-testid="host-bc-correct" disabled={act.busy} style={{ flex: 1, background: '#36c28a', color: '#fff' }} onClick={() => game({ type: 'verdict', correct: true })}>✓ Correct</button>
          <button className="btn btn-xl" data-testid="host-bc-incorrect" disabled={act.busy} style={{ flex: 1, background: '#e23b2e', color: '#fff' }} onClick={() => game({ type: 'verdict', correct: false })}>✗ Incorrect</button>
          <button className="btn" data-testid="host-bc-replay" disabled={act.busy} onClick={() => game({ type: 'playReveal' })}>↺</button>
        </div>
      );
      break;
    case 'verdict': {
      const v = t.verdict!;
      body = (
        <section className="card stack" data-testid="host-bc-verdict">
          <div className="display" style={{ fontSize: 26 }}>{v.correct ? `✓ Correct · +${v.points}` : '✗ Incorrect · 0'}</div>
          {v.settlements.map((s) => (
            <div key={s.id} className="host-status">
              <span className="name">{dot(s.id)} {name(s.id)} bet {s.prediction}</span>
              <span className="answer">{s.amount > 0 ? `+${s.amount}` : `−${Math.abs(s.amount)}`}</span>
            </div>
          ))}
          {!v.settlements.length && <div style={{ opacity: 0.7 }}>No bets this turn.</div>}
        </section>
      );
      main = (
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn-primary btn-xl" style={{ flex: 1 }} data-testid="host-bc-next" disabled={act.busy} onClick={() => game({ type: 'nextTurn' })}>{t.index + 1 >= t.total ? 'Finish Back Chat ▶' : 'Next turn ▶'}</button>
          <button className="btn" data-testid="host-bc-play-original" disabled={act.busy} onClick={() => game({ type: 'playOriginal' })}>▶ Original</button>
        </div>
      );
      break;
    }
    case 'skipped':
      body = <p className="bc-host-cue">Turn skipped — no points, no bets.</p>;
      main = <button className="btn btn-primary btn-block btn-xl" data-testid="host-bc-next" disabled={act.busy} onClick={() => game({ type: 'nextTurn' })}>{t.index + 1 >= t.total ? 'Finish Back Chat ▶' : 'Next turn ▶'}</button>;
      break;
  }

  return shell(
    <>
      {head}
      {body}
      <HostListen g={g} view={view} client={client} />
      <Recovery g={g} t={t} game={game} busy={act.busy} name={name} view={view} />
    </>,
    main,
  );
}

const STAGE: Record<string, string> = { champion: 'Choosing champion', seat: 'To the seat', record: 'Recording', listen: 'Listening', betting: 'Bets open', reveal: 'Reveal', verdict: 'Verdict', skipped: 'Skipped' };

function Bets({ g, name, dot, left }: { g: G; name: (id: string) => string; dot: (id: string) => ReactNode; left: number }) {
  const bets = g.bets ?? {};
  return (
    <section className="card stack" data-testid="host-bc-bets">
      <div className="label">Bets (private){left ? ` · ${left}s` : ''}</div>
      {Object.entries(bets).map(([id, b]) => (
        <div key={id} className="host-status" data-testid={`host-bc-bet-${id}`} data-status={b.status}>
          <span className="name">{dot(id)} {name(id)}</span>
          <span className="answer">{b.status === 'locked' ? `${b.stake} on ${b.prediction}` : b.status === 'deciding' ? 'deciding…' : b.status === 'skipped' ? 'skipped' : 'no bet'}</span>
        </div>
      ))}
    </section>
  );
}

/** When the host is champion: the secret name + the same recorder the phones use. */
function HostRecorder({ g, view, client }: { g: G; view: HostView; client: ShowClient }) {
  const rec = useRecorder(g.settings.maxRecordSeconds);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const problem = micProblem();
  return (
    <section className="card stack" data-testid="host-bc-recorder" data-state={rec.state}>
      <div className="label">You’re the champion · say it clearly</div>
      <div className="display" style={{ fontSize: 40 }}>{g.answer}</div>
      {problem && (
        <div className="error-text" data-testid="host-bc-mic-warn">
          This page can’t use the microphone. Open the secure host panel:{' '}
          <a href={`https://${view.lanAddresses[0] ?? location.hostname}:${view.httpsPort ?? 3443}/host`}>https://{view.lanAddresses[0] ?? location.hostname}:{view.httpsPort ?? 3443}/host</a>
          {' '}(first time on this iPad: trust the certificate from <a href={`http://${view.lanAddresses[0] ?? location.hostname}:3000/ca`}>this link</a> → Settings → Profile Downloaded → Install → General → About → Certificate Trust Settings).
        </div>
      )}
      <div className="row" style={{ gap: 10 }}>
        {rec.state === 'recording' ? (
          <button className="btn btn-xl" style={{ flex: 1 }} data-testid="host-bc-rec-stop" onClick={() => rec.stop()}>■ Stop</button>
        ) : (
          <button className="btn btn-xl" style={{ flex: 1, background: '#ff5a5f', color: '#fff' }} data-testid="host-bc-rec-start" disabled={rec.state === 'asking' || rec.state === 'processing' || sending} onClick={() => void rec.start()}>🎙️ {rec.state === 'ready' ? 'Record again' : 'Record'}</button>
        )}
        {rec.state === 'ready' && (
          <button
            className="btn btn-primary btn-xl"
            style={{ flex: 1 }}
            data-testid="host-bc-rec-submit"
            disabled={sending}
            onClick={async () => {
              setSending(true);
              setErr(await uploadTake(client, view.mode, 'champion', g.turn.index, rec.wav!));
              setSending(false);
            }}
          >
            {sending ? 'Sending…' : 'Submit ▶'}
          </button>
        )}
      </div>
      {(rec.error || err) && <div className="error-text">{rec.error ?? err}</div>}
    </section>
  );
}

/** Lets the host audition the recordings (headphones on the iPad) — useful for judging and recovery. */
function HostListen({ g, view, client }: { g: G; view: HostView; client: ShowClient }) {
  const playing = usePlaying();
  const items = [
    g.clips.original && { clip: g.clips.original, kind: 'original' as const, label: 'Original' },
    g.clips.original && { clip: g.clips.original, kind: 'originalRev' as const, label: 'Reversed' },
    g.clips.imitation && { clip: g.clips.imitation, kind: 'imitation' as const, label: 'Attempt' },
    g.clips.imitation && { clip: g.clips.imitation, kind: 'imitationRev' as const, label: 'Reconstruction' },
  ].filter(Boolean) as { clip: BcClip; kind: 'original' | 'originalRev' | 'imitation' | 'imitationRev'; label: string }[];
  if (!items.length) return null;
  return (
    <section className="card" style={{ padding: 10 }}>
      <div className="label" style={{ marginBottom: 6 }}>🎧 Listen on this iPad (private)</div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {items.map((x) => {
          const key = `${x.clip.id}:${x.kind}`;
          return (
            <button key={key} className="btn btn-small" data-testid={`host-bc-hear-${x.kind}`} onClick={async () => (playing === key ? stopPlayback() : playBuffer(await fetchClip(client, view.mode, x.clip.id, x.kind), key))}>
              {playing === key ? '■' : '▶'} {x.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Recovery({ g, t, game, busy, name, view }: { g: G; t: BcPublicTurn; game: (a: { type: string; [k: string]: unknown }) => unknown; busy: boolean; name: (id: string) => string; view: HostView }) {
  const [open, setOpen] = useState(false);
  const canChamp = ['champion', 'seat', 'record'].includes(t.stage);
  return (
    <section className="card" style={{ padding: 10 }} data-testid="host-bc-recovery">
      <button className="btn btn-small btn-ghost" data-testid="host-bc-recovery-toggle" onClick={() => setOpen(!open)}>🛠 Recovery {open ? '▴' : '▾'}</button>
      {open && (
        <div className="stack" style={{ marginTop: 8 }}>
          {canChamp && (
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span className="label">Champion:</span>
              {[...g.order.filter((id) => id !== t.guesserId), 'host'].map((id) => (
                <button key={id} className="btn btn-small" data-testid={`host-bc-set-champion-${id}`} disabled={busy} onClick={() => game({ type: 'setChampion', championId: id })}>{name(id)}</button>
              ))}
            </div>
          )}
          {t.stage === 'listen' && t.hasOriginal && <button className="btn btn-small" data-testid="host-bc-play-backwards" disabled={busy} onClick={() => game({ type: 'playBackwards' })}>◀◀ Play it backwards on the TV</button>}
          {(t.stage === 'listen' || t.stage === 'record') && t.hasOriginal && <button className="btn btn-small" data-testid="host-bc-rerecord" disabled={busy} onClick={() => game({ type: 'rerecord' })}>↺ Champion records again</button>}
          {(t.stage === 'betting' || t.stage === 'reveal') && !t.revealedAt && <button className="btn btn-small" data-testid="host-bc-reset-imitation" disabled={busy} onClick={() => game({ type: 'resetImitation' })}>↺ Guesser records again (bets void)</button>}
          {t.stage === 'betting' && t.betting?.closedAt === null && <button className="btn btn-small" data-testid="host-bc-close-betting" disabled={busy} onClick={() => game({ type: 'closeBetting' })}>Close betting now</button>}
          {t.hasImitation && !t.guesserReady && <button className="btn btn-small" data-testid="host-bc-mark-ready" disabled={busy} onClick={() => game({ type: 'markReady' })}>Mark the guesser ready</button>}
          {t.stage !== 'verdict' && t.stage !== 'skipped' && <button className="btn btn-small btn-ghost" data-testid="host-bc-skip" disabled={busy} onClick={() => game({ type: 'skipTurn' })}>Skip this turn (no points, bets void)</button>}
          <div style={{ fontSize: 12, opacity: 0.7 }}>Microphones need the secure page on phones: https://{view.lanAddresses[0] ?? 'laptop'}:{view.httpsPort ?? 3443}</div>
        </div>
      )}
    </section>
  );
}
