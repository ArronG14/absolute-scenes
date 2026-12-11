/**
 * The host's production desk (Phase 2 §3): what's on the telly, what to do
 * now, what's next, and ONE big primary button — plus act/round progress,
 * private timers, connectivity and private standings. The server computes
 * the cue and the primary action, so the host never needs the running order.
 */
import { useEffect, useState } from 'react';
import { HOST_COLOUR, colourById } from '../../shared/palette';
import { Portrait } from '../components/Portrait';
import { preparePhoto } from '../play/Register';
import type { HostView } from '../../shared/types';
import type { ShowClient } from '../net/client';
import { useServerNow } from '../net/client';
import { useAction } from './shared';

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** The top strip: Now Showing · Your Cue · Up Next · primary action (+ secondary). */
export function DeskStrip({ view, client, compact = false }: { view: HostView; client: ShowClient; compact?: boolean }) {
  const d = view.production;
  const act = useAction(client);
  // 11 Dec: mid-game (compact) the strip shows only what you can act on or need to know — the header already says
  // which game is on, and "up next" never changes during a game.
  if (compact && !d.cue && !d.secondary.length && !act.err) return null;
  return (
    <section className={`desk ${compact ? 'desk-compact' : ''}`} data-testid="host-desk">
      {!compact && (
      <div className="desk-row">
        <div className="desk-now">
          <span className="desk-label">Now showing</span>
          <b data-testid="host-now-showing">{d.nowShowing}</b>
        </div>
        <div className="desk-next">
          <span className="desk-label">Up next</span>
          <span data-testid="host-up-next">{d.upNext}</span>
        </div>
      </div>
      )}
      {d.cue && (
        <div className="desk-cue" data-testid="host-cue">
          <span className="desk-label">Your cue</span> {d.cue}
        </div>
      )}
      {!compact && d.talkingPoints.length > 0 && (
        <details className="desk-points" open={view.phase === 'gameIntro'}>
          <summary>Talking points</summary>
          <ul>{d.talkingPoints.map((t) => <li key={t}>{t}</li>)}</ul>
        </details>
      )}
      {d.secondary.length > 0 && (
        <div className="desk-actions">
          {/* The primary action lives in the thumb bar (bottom right). */}
          {d.secondary.map((b) => (
            <button key={b.testid} className="btn btn-small" data-testid={b.testid} disabled={act.busy} onClick={() => act.run(b.action)}>
              {b.label}
            </button>
          ))}
        </div>
      )}
      {act.err && <div className="error-text" role="alert" data-testid="host-error">{act.err}</div>}
    </section>
  );
}

/** Acts + games progress, timers and contestant connectivity. */
export function DeskStatus({ view, client }: { view: HostView; client: ShowClient }) {
  const d = view.production;
  const st = d.state;
  const now = useServerNow(client, 1000);
  const inBreak = st.intermission.startedAt ? now - st.intermission.startedAt : 0;
  const tv = view.devices.some((x) => x.role === 'tv');
  return (
    <section className="desk-status" data-testid="host-progress">
      <div className="desk-acts">
        {d.progress.map((a) => (
          <div key={a.id} className="desk-act">
            <span className="desk-act-name">{a.numeral}</span>
            {a.games.map((g) => (
              <span key={g.index} className={`desk-game ${g.done ? 'done' : ''} ${g.current ? 'current' : ''} ${g.implemented ? '' : 'parked'}`} title={g.title}>
                {g.code}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="desk-timers">
        <span>⏱ Show {st.showStartedAt ? mmss(now - st.showStartedAt) : '—'}</span>
        <span>Round {st.roundStartedAt ? mmss(now - st.roundStartedAt) : '—'}</span>
        <span>☕ {mmss(st.intermission.totalMs + inBreak)}</span>
        <span>{d.roundsCompleted} rounds done</span>
      </div>
      <div className="desk-conn" data-testid="host-connectivity">
        <span className={`conn-dot ${tv ? 'ok' : 'bad'}`}>TV</span>
        {view.contestants.map((c) => (
          <span key={c.id} className={`conn-dot ${c.connected ? 'ok' : 'bad'}`} style={{ borderColor: c.colour ? colourById(c.colour).hex : undefined }}>
            {c.name}
          </span>
        ))}
      </div>
    </section>
  );
}

/** Lobby: registration readiness only (profiles are secret, even from the host). */
/** Phase 3.3: private registration progress (the TV only shows joining / getting ready / ready). */
const STAGE: Record<string, string> = { awaiting: 'not joined', profile: '✍️ creating profile', orientation: '📱 phone tour', briefing: '🤫 reading briefing', ready: '✓ READY' };

/**
 * Final amendment §1: the Host's automatic profile. Name, display name, theme, representing and his
 * reserved colour come from config; the only thing he supplies is a photo (camera or library).
 */
export function HostProfileCard({ view, client }: { view: HostView; client: ShowClient }) {
  const act = useAction(client);
  const p = view.social.hostProfile;
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!p) return null;
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true);
    setErr(null);
    try {
      const r = await client.uploadPortrait(await preparePhoto(f), view.mode, true);
      if (r.ok) await act.run({ type: 'show.hostPhoto', portrait: r.path });
      else setErr(r.reason);
    } catch (e) {
      setErr((e as Error).message || 'Could not use that photo');
    }
    setUploading(false);
  };
  return (
    <section className="card stack" data-testid="host-profile" style={{ borderColor: HOST_COLOUR.hex, borderWidth: 4 }}>
      <div className="label">Your profile · set automatically</div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <Portrait src={p.portrait} name={p.displayName} colour={p.colour} size={96} border={4} testid="host-profile-portrait" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="display" style={{ fontSize: 30, textTransform: 'uppercase', lineHeight: 1 }} data-testid="host-profile-name">{p.displayName}</div>
          <div style={{ fontWeight: 700 }}>{p.actualName}</div>
          <div style={{ fontSize: 14 }}>{p.theme} · Representing {p.representing}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, marginTop: 4 }}>
            <span style={{ width: 16, height: 16, borderRadius: 4, background: HOST_COLOUR.hex, border: '2px solid var(--ink)' }} /> Your colour (reserved)
          </div>
        </div>
      </div>
      <label className="btn btn-block" style={{ textAlign: 'center' }} data-testid="host-profile-photo-label">
        {uploading ? 'Uploading…' : p.portrait ? '📸 Change your photo' : '📸 Add your photo — the only thing you need to do'}
        <input type="file" accept="image/*" data-testid="host-profile-photo" style={{ display: 'none' }} disabled={uploading} onChange={(e) => void onFile(e.target.files?.[0])} />
      </label>
      {(err || act.err) && <div className="error-text" role="alert">{err ?? act.err}</div>}
    </section>
  );
}

export function DeskLobby({ view, client }: { view: HostView; client: ShowClient }) {
  const act = useAction(client);
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <>
    <HostProfileCard view={view} client={client} />
    <section className="card stack" data-testid="host-seats">
      <div className="label">Registration · join code <b data-testid="host-session-code" style={{ letterSpacing: '0.08em' }}>{view.sessionId}</b></div>
      {view.production.roster.map((r) => (
        <div key={r.id} className="seat" data-testid={`host-seat-${r.id}`} style={{ background: r.registered ? 'var(--sunflower)' : r.claimed ? 'var(--paper)' : 'transparent' }}>
          <span className="display" style={{ fontSize: 26 }}>{r.actualName}</span>
          <span className="tag" data-testid={`host-seat-stage-${r.id}`}>{STAGE[view.secret?.readiness[r.id] ?? 'awaiting']}</span>
          {r.registered && view.secret?.readiness[r.id] !== 'ready' && (
            <button className="btn btn-small btn-ghost" data-testid={`host-force-ready-${r.id}`} disabled={act.busy} title="Technical problem: mark them ready" onClick={() => act.run({ type: 'show.forceReady', contestantId: r.id })}>Mark ready</button>
          )}
          <span className="tag">{r.connected ? '● online' : '○ offline'}</span>
          {r.claimed &&
            (confirm === r.id ? (
              <>
                <button className="btn btn-small" disabled={act.busy} onClick={() => { void act.run({ type: 'show.resetProfile', contestantId: r.id }); setConfirm(null); }}>Redo profile</button>
                <button className="btn btn-small" disabled={act.busy} onClick={() => { void act.run({ type: 'show.removeContestant', contestantId: r.id }); setConfirm(null); }}>Free the seat</button>
                <button className="btn btn-small btn-ghost" onClick={() => setConfirm(null)}>✕</button>
              </>
            ) : (
              <button className="btn btn-small btn-ghost" onClick={() => setConfirm(r.id)}>Help…</button>
            ))}
        </div>
      ))}
      <p style={{ margin: 0, fontSize: 14 }}>Profiles stay secret — even from you — until each contestant’s intro. Nothing starts on its own.</p>
      {act.err && <div className="error-text">{act.err}</div>}
    </section>
    </>
  );
}

/** Round end: private round scores (never cumulative on the telly). */
export function DeskRound({ view }: { view: HostView }) {
  const r = view.social.round;
  if (!r) return null;
  const name = (id: string | null) => r.scores.find((x) => x.id === id)?.name ?? '—';
  const p = view.social.privileges.find((x) => x.id === r.privilegeId);
  return (
    <section className="card stack" data-testid="host-round">
      <h2 className="display" style={{ margin: 0, fontSize: 26 }}>{r.title} — {r.allZero ? 'nobody scored' : `winner${r.winners.length > 1 ? 's' : ''}: ${r.winners.map(name).join(' & ')}`}{r.stage === 'holding' ? ' (not revealed yet)' : ''}</h2>
      {r.scores.map((x) => (
        <div key={x.id} className="host-status"><span className="name">{x.name}{x.guest ? ' (guest)' : ''}</span><span className="answer">{x.score} this round</span></div>
      ))}
      {r.ruleMaker && <div style={{ fontWeight: 700 }}>House Rule privilege: {name(r.ruleMaker)}{r.winners.length > 1 ? (r.drawAt ? ' (won the spin)' : ' — spin to reveal') : ''}{p ? ` · ${p.status}` : ''}</div>}
      {r.allZero && <div>No House Rule this round.</div>}
    </section>
  );
}

/** Awards: the full list privately (winners + real stats) and what was skipped. */
export function DeskAwards({ view }: { view: HostView }) {
  const a = view.production.awards;
  const st = view.production.state.awards;
  if (!a) return null;
  return (
    <section className="card stack" data-testid="host-awards">
      <div className="label">Awards (private)</div>
      {a.list.map((x, i) => (
        <div key={x.id} className="host-status" style={{ opacity: st && i < st.index ? 0.5 : 1, fontWeight: st?.index === i ? 800 : 500 }}>
          <span className="name">{i + 1}. {x.title}</span>
          <span className="answer">{x.winners.map((w) => w.name).join(' & ')} · {x.stat}</span>
        </div>
      ))}
      {a.skipped.length > 0 && <div style={{ fontSize: 13 }}>Skipped (no qualifying activity): {a.skipped.map((s) => `${s.title} — ${s.why}`).join('; ')}</div>}
    </section>
  );
}

/** Finale: private final standings; resolve exact ties by ordering only (no points change). */
export function DeskStandings({ view, client }: { view: HostView; client: ShowClient }) {
  const d = view.production;
  const act = useAction(client);
  const f = d.state.finale;
  const locked = !!f && ['third', 'champion', 'standings'].includes(f.step);
  const [order, setOrder] = useState<string[]>(d.standings.map((s) => s.id));
  useEffect(() => setOrder(d.standings.map((s) => s.id)), [d.standings.map((s) => s.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d.standings.length) return null;
  const by = (id: string) => d.standings.find((s) => s.id === id)!;
  const move = (i: number, dir: -1 | 1) => {
    const o = [...order];
    const j = i + dir;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    setOrder(o);
  };
  return (
    <section className="card stack" data-testid="host-standings">
      <div className="label">Final standings (private)</div>
      {order.map((id, i) => {
        const s = by(id);
        if (!s) return null;
        return (
          <div key={id} className="host-status">
            <span className="name">{s.rank}{d.standings.filter((x) => x.rank === s.rank).length > 1 ? '=' : ''}. {s.name}{s.tieBroken ? ' (tie-break)' : ''}</span>
            <span className="answer">{s.score} pts</span>
            {d.ties && !locked && (
              <>
                <button className="btn btn-small" onClick={() => move(i, -1)}>▲</button>
                <button className="btn btn-small" onClick={() => move(i, 1)}>▼</button>
              </>
            )}
          </div>
        );
      })}
      {d.ties && (
        <div className="stack" data-testid="host-ties">
          <div style={{ fontWeight: 800, color: 'var(--incorrect)' }}>⚖️ {d.ties}</div>
          {!locked && (
            <>
              <div style={{ fontSize: 13 }}>Settle it your way (e.g. a verbal tie-break), then set the order. Only exactly-tied scores can swap; no points change. Or leave it as a joint placing.</div>
              <button className="btn btn-small" data-testid="host-tiebreak-apply" disabled={act.busy} onClick={() => act.run({ type: 'show.tiebreak', order })}>Use this order</button>
              {f?.tiebreak && <button className="btn btn-small btn-ghost" disabled={act.busy} onClick={() => act.run({ type: 'show.tiebreak', order: null })}>Back to joint placing</button>}
            </>
          )}
          {act.err && <div className="error-text">{act.err}</div>}
        </div>
      )}
    </section>
  );
}

/** Owner media slots: which of the six files are on the laptop. */
export function DeskMedia({ view }: { view: HostView }) {
  const m = view.production.showMedia;
  if (!m.length) return null;
  return (
    <div className="card stack" data-testid="host-show-media">
      <div className="label">Show media (your six files)</div>
      {m.map((x) => (
        <div key={x.slot} className="host-status">
          <span className="name">{x.label}</span>
          <span className="answer">{x.exists ? `✓ ${(x.bytes / 1e6).toFixed(1)} MB` : x.src ? `missing → media/${x.src}` : 'not configured'}</span>
        </div>
      ))}
      <div style={{ fontSize: 13 }}>Missing files fall back gracefully (placeholder screens, no voice). See media/show/README.md.</div>
      {view.production.immunityWarnings.map((w) => (
        <div key={w} className="error-text">{w}</div>
      ))}
    </div>
  );
}
