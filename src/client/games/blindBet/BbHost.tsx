import { useMemo, useState, type ReactNode } from 'react';
import type { BbHostView } from '../../../engine/games/blindBet/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { ActionBar, useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';
import { signed } from './BbTv';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };
type Act = ReturnType<typeof useAction>;

/**
 * Game 08 host: one obvious control at a time while presenting — a huge +1
 * during bidding, Start timer, then big Pass / Fail. Private bids and lock
 * states are visible here only. Every action carries the category index (and
 * the bid or turn it applies to), so stale or double taps are refused.
 */
export function BbHost({ view, client, children, undo }: Props) {
  const g = view.game as BbHostView;
  const act = useAction(client);
  if (!g) return null;
  const game = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action: { index: g.index, ...action } });
  const name = (pid: string | null | undefined) => view.contestants.find((c) => c.id === pid)?.name ?? '—';
  const dot = (pid: string) => <span className="dot" style={{ background: colourById(view.contestants.find((c) => c.id === pid)?.colour).hex }} />;
  const shell = (body: ReactNode, actions: ReactNode, opts: { reference?: boolean } = {}) => (
    <>
      <main className="host-main">
        {!g.complete && <CategoryHead g={g} />}
        {body}
        {opts.reference !== false && !g.complete && <ReferenceAid g={g} />}
        {children}
      </main>
      <ActionBar error={act.err}>
        {undo}
        {actions}
      </ActionBar>
    </>
  );

  if (g.complete) {
    return shell(
      <section className="card stack" data-testid="host-bb-recap">
        <h2 className="display" style={{ margin: 0, fontSize: 28 }}>All {g.total} categories played</h2>
        {g.recap.map((e) => (
          <div key={e.index} className="host-status" style={{ flexWrap: 'wrap' }}>
            <span className="name">{e.index + 1}. {e.title}</span>
            <span className="answer" style={{ fontSize: 15 }}>{e.deltas.map((d) => `${name(d.pid)} ${signed(d.points)}`).join(' · ')}</span>
          </div>
        ))}
      </section>,
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>ROUND COMPLETE ▶</button>,
    );
  }

  switch (g.phase) {
    case 'preview':
      return shell(
        <section className="card stack">
          <div className="label">Read this out, then reveal it everywhere</div>
          <div className="display" style={{ fontSize: 30, lineHeight: 1 }} data-testid="host-bb-prompt">{g.hostCategory.prompt}</div>
          <p style={{ margin: 0, fontWeight: 650 }}>Eligibility: {g.hostCategory.eligibility}</p>
          <p style={{ margin: 0, fontSize: 14 }}>{g.hostReminder}</p>
        </section>,
        <button className="btn btn-go btn-block btn-xl" data-testid="host-bb-reveal" disabled={act.busy} onClick={() => game({ type: 'reveal' })}>Reveal category ▶</button>,
      );

    case 'bidding': {
      const locked = Object.values(g.locks).filter(Boolean).length;
      return shell(
        <>
          <section className="card stack" data-testid="host-bb-locks">
            <div className="label">Private bids — only you can see these · {locked} of {Object.keys(g.locks).length} locked</div>
            {Object.entries(g.locks).map(([pid, l]) => (
              <LockRow key={pid} name={name(pid)} dot={dot(pid)} lock={l} bid={g.bid!} busy={act.busy} onLock={(bid) => game({ type: 'adminLock', pid, bid })} />
            ))}
          </section>
        </>,
        <button className="btn btn-primary btn-block bb-plus" data-testid="host-bb-raise" onClick={() => game({ type: 'raise', from: g.bid })}>
          <span className="bb-plus-now" data-testid="host-bb-bid">{g.bid}</span>
          <span className="bb-plus-label">+1</span>
        </button>,
      );
    }

    case 'challenge':
      return <ChallengeHost g={g} act={act} client={client} name={name} dot={dot} shell={shell} game={game} />;

    case 'suddenDeath':
      return <SuddenDeathHost g={g} act={act} client={client} name={name} dot={dot} shell={shell} game={game} />;

    case 'result': {
      const r = g.result!;
      const last = g.index + 1 >= g.total;
      return shell(
        <section className="card stack" data-testid="host-bb-result">
          <div className="display" style={{ fontSize: 28 }}>
            {r.kind === 'suddenDeath' ? `${name(r.winner)} survives sudden death` : `${name(r.deltas[0].pid)}: ${r.kind === 'pass' ? 'PASS' : 'FAIL'}`}
          </div>
          {r.deltas.map((d) => (
            <div key={d.pid} className="host-status"><span className="name">{dot(d.pid)} {name(d.pid)}</span><span className="answer">{signed(d.points)}</span></div>
          ))}
          {r.predictions?.length ? <p style={{ margin: 0, fontSize: 14 }}>Predictions: {r.predictions.map((x) => `${name(x.pid)} ${x.pick === 'back' ? 'backed' : x.pick === 'bs' ? 'called bullshit' : 'no call'} (${signed(x.points)})`).join(' · ')}</p> : null}
          <p style={{ margin: 0, fontSize: 14 }}>Everyone else: 0. Bids: {Object.entries(g.locks).map(([pid, l]) => `${name(pid)} ${l?.bid ?? '—'}`).join(' · ')}</p>
        </section>,
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-bb-next" disabled={act.busy} onClick={() => game({ type: 'next' })}>
          {last ? 'End of the Blind Bet ▶' : `Next category (${g.index + 2}/${g.total}) ▶`}
        </button>,
        { reference: false },
      );
    }
  }
}

type Shell = (body: ReactNode, actions: ReactNode, opts?: { reference?: boolean }) => ReactNode;
type SubProps = { g: BbHostView; act: Act; client: ShowClient; name: (pid: string | null | undefined) => string; dot: (pid: string) => ReactNode; shell: Shell; game: (a: { type: string; [k: string]: unknown }) => Promise<unknown> };

function CategoryHead({ g }: { g: BbHostView }) {
  return (
    <div className="bb-head">
      <span className="display">Cat {g.index + 1}/{g.total}</span>
      <span style={{ fontWeight: 750, flex: 1 }}>{g.hostCategory.title}</span>
      {g.bid !== null && g.phase === 'bidding' && <span className="tag" style={{ color: 'var(--ink)' }}>±{g.bid * g.stakes.multiplier} · {g.bid * g.secondsPerBid}s</span>}
    </div>
  );
}

function LockRow({ name, dot, lock, bid, busy, onLock }: { name: string; dot: ReactNode; lock: BbHostView['locks'][string]; bid: number; busy: boolean; onLock: (bid: number) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(bid));
  const n = Number(value);
  return (
    <div className="host-status" style={{ flexWrap: 'wrap' }} data-testid={`host-bb-lock-${name}`} data-locked={!!lock}>
      <span className="name">{dot} {name}</span>
      <span className="answer">{lock ? `🔒 ${lock.bid}${lock.admin ? ' (host)' : ''}` : 'bidding…'}</span>
      {!lock && !open && (
        <button className="btn btn-small btn-ghost" style={{ flexBasis: '100%' }} data-testid={`host-bb-admin-${name}`} onClick={() => { setValue(String(bid)); setOpen(true); }}>Lock for them…</button>
      )}
      {!lock && open && (
        <div style={{ width: '100%', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 700, flexBasis: '100%' }}>Only if their phone has failed and they've told you their bid.</span>
          <input className="field" style={{ width: 90, minHeight: 44, fontSize: 20 }} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} data-testid={`host-bb-admin-value-${name}`} aria-label={`Bid for ${name}`} />
          <button className="btn btn-small" style={{ background: 'var(--sunflower)' }} disabled={busy || !(n >= 1 && n <= bid)} data-testid={`host-bb-admin-confirm-${name}`} onClick={() => { onLock(n); setOpen(false); }}>
            Confirm lock at {n || '?'}
          </button>
          <button className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      )}
    </div>
  );
}

function AllBids({ g, name, dot }: { g: BbHostView; name: SubProps['name']; dot: SubProps['dot'] }) {
  return (
    <div className="stack" style={{ fontSize: 15 }} data-testid="host-bb-bids">
      {Object.entries(g.locks).sort((a, b) => (b[1]?.bid ?? 0) - (a[1]?.bid ?? 0)).map(([pid, l]) => (
        <div key={pid} className="host-status"><span className="name">{dot(pid)} {name(pid)}{g.leaders.includes(pid) ? ' ★' : ''}</span><span className="answer">{l?.bid ?? '—'}{l?.admin ? ' (host)' : ''}</span></div>
      ))}
      <span style={{ fontSize: 13, fontWeight: 700 }}>Lower bids are not shown on the TV.</span>
    </div>
  );
}

function ChallengeHost({ g, act, client, name, dot, shell, game }: SubProps) {
  const now = useServerNow(client, 200);
  const ch = g.challenge!;
  const stake = ch.target * g.stakes.multiplier;
  const P = g.predictions;
  if (ch.startedAt === null) {
    const ready = !P || P.allLocked;
    return shell(
      <section className="card stack" data-testid="host-bb-ready">
        <div className="label">Highest bid</div>
        <div className="display" style={{ fontSize: 30, lineHeight: 1 }}>{name(ch.pid)} — {ch.target}</div>
        <div style={{ fontWeight: 750 }}>“{ch.text}” in {ch.seconds} seconds. Pass {signed(stake)} · Fail {signed(-stake)} (double stakes).</div>
        {P && (
          <div className="stack" style={{ gap: 6 }} data-testid="host-bb-predictions">
            <div className="label">Predictions — Backing Your Boy or Calling Bullshit (choices stay secret until Start)</div>
            {P.predictors.map((pid) => <PredictRow key={pid} name={name(pid)} dot={dot(pid)} locked={P.locked[pid]} busy={act.busy} onSettle={(pick) => void game({ type: 'adminPredict', pid, pick })} />)}
          </div>
        )}
        <AllBids g={g} name={name} dot={dot} />
      </section>,
      ready ? (
        <button className="btn btn-go btn-block btn-xl" data-testid="host-bb-start" disabled={act.busy} onClick={() => game({ type: 'startTimer' })}>{P ? `Reveal predictions → timer (${ch.seconds}s) ▶` : `Start timer (${ch.seconds}s) ▶`}</button>
      ) : (
        <div className="host-status" style={{ justifyContent: 'center', fontWeight: 800 }} data-testid="host-bb-waiting-predictions">Waiting for both predictions…</div>
      ),
    );
  }
  if (now < ch.startedAt)
    return shell(
      <section className="card stack" data-testid="host-bb-pred-reveal">
        <div className="display" style={{ fontSize: 28 }}>Predictions on the TV…</div>
        <div style={{ fontWeight: 750 }}>{name(ch.pid)}’s {ch.seconds}s clock starts by itself in {Math.ceil((ch.startedAt - now) / 1000)}s — none of their time is used.</div>
      </section>,
      <div className="host-status" style={{ justifyContent: 'center', fontWeight: 800 }}>Let the reveal land…</div>,
    );
  const left = Math.max(0, (ch.deadline ?? now) - now);
  const expired = left <= 0;
  return shell(
    <>
      <div className="bb-clockbar">
        <span className="display">{name(ch.pid)} · {ch.target}</span>
        <span className={`display bb-clock${expired ? ' out' : left <= 10_000 ? ' urgent' : ''}`} data-testid="host-bb-clock">{Math.ceil(left / 1000)}s</span>
      </div>
      {expired && <div className="spec-expired" data-testid="host-bb-expired">⏱ TIME — no points have changed. Judge whether {ch.target} valid answers were given in time.</div>}
      <section className="card" style={{ fontWeight: 750 }}>“{ch.text}”. Keep count yourself — no need to tap each answer.</section>
    </>,
    <div className="bb-judge">
      <button className="spec-btn spec-btn-correct" data-testid="host-bb-pass" disabled={act.busy} onClick={() => game({ type: 'judge', result: 'pass' })}>✓<span>Pass {signed(stake)}</span></button>
      <button className="spec-btn spec-btn-incorrect" data-testid="host-bb-fail" disabled={act.busy} onClick={() => game({ type: 'judge', result: 'fail' })}>✗<span>Fail {signed(-stake)}</span></button>
    </div>,
  );
}

/** A predictor's status (never their pick) + recovery for a dead phone: enter the call they tell you, or none. */
function PredictRow({ name, dot, locked, busy, onSettle }: { name: string; dot: ReactNode; locked: boolean; busy: boolean; onSettle: (pick: 'back' | 'bs' | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="host-status" style={{ flexWrap: 'wrap' }} data-testid={`host-bb-pred-${name}`} data-locked={locked}>
      <span className="name">{dot} {name}</span>
      <span className="answer">{locked ? '🔒 Locked' : 'deciding…'}</span>
      {!locked && !open && <button className="btn btn-small btn-ghost" style={{ flexBasis: '100%' }} data-testid={`host-bb-pred-admin-${name}`} onClick={() => setOpen(true)}>Phone trouble…</button>}
      {!locked && open && (
        <div style={{ width: '100%', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 14, fontWeight: 700, flexBasis: '100%' }}>Only if their phone has failed: enter the call they tell you — or no prediction (0 points).</span>
          <button className="btn btn-small" disabled={busy} onClick={() => { onSettle('back'); setOpen(false); }}>🤝 Backing</button>
          <button className="btn btn-small" disabled={busy} onClick={() => { onSettle('bs'); setOpen(false); }}>🚩 Bullshit</button>
          <button className="btn btn-small btn-ghost" disabled={busy} data-testid={`host-bb-pred-none-${name}`} onClick={() => { onSettle(null); setOpen(false); }}>No prediction</button>
          <button className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      )}
    </div>
  );
}

function SuddenDeathHost({ g, act, client, name, dot, shell, game }: SubProps) {
  const now = useServerNow(client, 200);
  const [note, setNote] = useState('');
  const sd = g.sd!;
  const running = sd.deadline !== null;
  const left = running ? Math.max(0, sd.deadline! - now) : g.suddenDeathSeconds * 1000;
  const expired = running && left <= 0;
  const order = (
    <section className="card stack" data-testid="host-bb-sd">
      <div className="label">Sudden death · tied at {sd.bid} · winner {signed(sd.bid * g.stakes.multiplier)}, each knocked out {signed(-sd.bid * g.stakes.multiplier)}</div>
      {sd.order.map((pid) => {
        const out = !sd.alive.includes(pid);
        return (
          <div key={pid} className="host-status" data-testid={`host-bb-sd-${name(pid)}`} style={{ opacity: out ? 0.5 : 1, outline: sd.current === pid && !out ? '3px solid var(--cobalt)' : undefined }}>
            <span className="name">{dot(pid)} {name(pid)}</span>
            <span className="answer">{out ? 'OUT' : sd.current === pid ? (running ? 'answering' : 'next') : ''}</span>
            {!sd.started && sd.order[0] !== pid && (
              <button className="btn btn-small" data-testid={`host-bb-sd-first-${name(pid)}`} disabled={act.busy} onClick={() => game({ type: 'sdFirst', pid })}>Starts</button>
            )}
          </div>
        );
      })}
      {g.accepted.length > 0 && (
        <div style={{ fontSize: 14 }} data-testid="host-bb-accepted">
          <b>Accepted so far ({g.accepted.length}):</b> {g.accepted.map((a) => a.note ?? '✓').join(' · ')}
        </div>
      )}
      <AllBids g={g} name={name} dot={dot} />
    </section>
  );
  if (!running) {
    return shell(
      order,
      <button className="btn btn-go btn-block btn-xl" data-testid="host-bb-sd-start" disabled={act.busy} onClick={() => game({ type: 'sdStartTurn' })}>
        Start {name(sd.current ?? sd.alive[0])}’s {g.suddenDeathSeconds}s {sd.started ? 'turn' : '(first turn)'} ▶
      </button>,
    );
  }
  const judge = (type: 'sdValid' | 'sdEliminate') => {
    void game({ type, turn: sd.turn, ...(type === 'sdValid' && note.trim() ? { note } : {}) });
    setNote('');
  };
  return shell(
    <>
      <div className="bb-clockbar">
        <span className="display">{name(sd.current)}</span>
        <span className={`display bb-clock${expired ? ' out' : left <= 2000 ? ' urgent' : ''}`} data-testid="host-bb-sd-clock">{Math.ceil(left / 1000)}s</span>
      </div>
      {expired && <div className="spec-expired" data-testid="host-bb-sd-expired">⏱ TIME — Valid only if they answered before the horn; otherwise Eliminate.</div>}
      <input className="field" style={{ minHeight: 44, fontSize: 17 }} placeholder="Optional: note the accepted answer" value={note} onChange={(e) => setNote(e.target.value)} data-testid="host-bb-sd-note" />
      {order}
    </>,
    <div className="bb-judge">
      <button className="spec-btn spec-btn-correct" data-testid="host-bb-sd-valid" disabled={act.busy} onClick={() => judge('sdValid')}>✓<span>Valid</span></button>
      <button className="spec-btn spec-btn-incorrect" data-testid="host-bb-sd-eliminate" disabled={act.busy} onClick={() => judge('sdEliminate')}>✗<span>Eliminate</span></button>
    </div>,
  );
}

/** Optional, never-blocking searchable reference list. Reference banks are unverified. */
function ReferenceAid({ g }: { g: BbHostView }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = g.hostCategory.reference;
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? list.filter((r) => r.toLowerCase().includes(t)) : list;
  }, [q, list]);
  if (!open) return <button className="btn btn-small btn-ghost btn-block" data-testid="host-bb-ref-open" onClick={() => setOpen(true)}>Reference answers (optional)…</button>;
  return (
    <section className="card stack" data-testid="host-bb-ref">
      <div className="label">Reference answers — optional; you decide</div>
      {!list.length ? (
        <p style={{ margin: 0, fontWeight: 700 }} data-testid="host-bb-ref-empty">{g.referenceStatus}</p>
      ) : (
        <>
          <input className="field" style={{ minHeight: 44, fontSize: 17 }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="host-bb-ref-search" />
          <p style={{ margin: 0, fontSize: 13 }}>{g.referenceStatus}</p>
          <div style={{ maxHeight: 220, overflow: 'auto', fontSize: 15, fontWeight: 650 }} data-testid="host-bb-ref-list">
            {hits.length ? hits.join(' · ') : 'Not in the list — accept it if you’re satisfied it is valid.'}
          </div>
        </>
      )}
      <button className="btn btn-small" onClick={() => setOpen(false)}>Hide</button>
    </section>
  );
}
