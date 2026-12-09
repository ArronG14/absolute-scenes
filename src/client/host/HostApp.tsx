import { useEffect, useState, type ReactNode } from 'react';
import { brand } from '../../config/brand';
import { colourById } from '../../shared/palette';
import type { ShowAction } from '../../shared/protocol';
import type { HostView } from '../../shared/types';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { PinGate } from '../components/PinGate';
import { useWakeLock } from '../components/useWakeLock';
import { CLIENT_GAMES } from '../games/registry';
import { useShowClient, type ConnStatus, type ShowClient } from '../net/client';
import './host.css';
import { useAction } from './shared';
import { CaseVerdicts, ChaosPanel, HeadmasterFlow, RuleBreakFlow, RuleProposals } from './ChaosPanel';
import { SecretDesk } from './SecretDesk';
import { createPortal } from 'react-dom';
import { padCode } from '../components/RulesScreen';
import { DeskAwards, DeskLobby, DeskMedia, DeskRound, DeskStandings, DeskStatus, DeskStrip } from './Desk';

export function HostApp() {
  const { client, status, role, view, error } = useShowClient('host', 'qb.token.host');
  useWakeLock(true);
  if (!view) return <ConnectionBanner status={status} />;
  if (role !== 'host' || view.role !== 'host') return <PinGate client={client} as="host" error={error} />;
  return <HostShell view={view} client={client} online={status === 'open'} status={status} />;
}

const useWide = () => {
  const q = '(min-width: 900px)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
};

/**
 * Host layout for an iPad Mini held in both hands: everything you press lives
 * in the THUMB BAR along the bottom — left thumb: Rule break, Headmaster, Chaos
 * Panel; right thumb: the desk's next step. A game's own controls sit just
 * above it. The Chaos Panel is a drawer (right-hand pane on iPad landscape, a
 * full sheet on narrower screens) opened from the bar, not a permanent column.
 */
function HostShell({ view, client, online, status }: { view: HostView; client: ShowClient; online: boolean; status: ConnStatus }) {
  const wide = useWide();
  const [chaos, setChaos] = useState(false);
  const [sheet, setSheet] = useState<null | 'rb' | 'hm'>(null);
  const panel = (
    <aside className={`host-side ${wide ? '' : 'host-side-sheet'}`} data-testid={wide ? 'host-side' : 'host-chaos-sheet'}>
      <div className="chaos-flow-head">
        <b>⚡ Chaos Panel</b>
        <button className="btn btn-small" data-testid="host-chaos-close" onClick={() => setChaos(false)}>Close</button>
      </div>
      <ChaosPanel view={view} client={client} />
    </aside>
  );
  return (
    <div className={`host ${chaos && wide ? 'host-chaos-open' : ''}`}>
      <ConnectionBanner status={status} compact />
      <HostHeader view={view} online={online} />
      {view.mode === 'rehearsal' && <RehearsalBanner view={view} client={client} />}
      <div className="host-desk">
        <div className="host-game">
          <HostBody view={view} client={client} />
        </div>
        {chaos && (wide ? panel : createPortal(panel, document.body))}
      </div>
      {sheet &&
        createPortal(
          <div className="host-thumb-sheet" data-testid={sheet === 'rb' ? 'host-rb-sheet' : 'host-hm-sheet'}>
            {sheet === 'rb' ? <RuleBreakFlowOpen view={view} client={client} onDone={() => setSheet(null)} /> : <HeadmasterFlow view={view} client={client} startOpen onDone={() => setSheet(null)} />}
          </div>,
          document.body,
        )}
      <ThumbBar view={view} client={client} chaos={chaos} onChaos={() => setChaos(!chaos)} sheet={sheet} onSheet={(x) => setSheet(sheet === x ? null : x)} />
    </div>
  );
}

function ThumbBar({ view, client, chaos, onChaos, sheet, onSheet }: { view: HostView; client: ShowClient; chaos: boolean; onChaos: () => void; sheet: null | 'rb' | 'hm'; onSheet: (x: 'rb' | 'hm') => void }) {
  const act = useAction(client);
  const d = view.production;
  const p = d.primary;
  return (
    <nav className="host-thumbbar" data-testid="host-thumbbar">
      <div className="thumb-left">
        <button className="thumb-btn thumb-rb" data-testid="host-fab-rule-break" aria-pressed={sheet === 'rb'} disabled={!view.social.rules.length} onClick={() => onSheet('rb')}>🚨<span>Rule break</span></button>
        <button className="thumb-btn thumb-hm" data-testid="host-fab-headmaster" aria-pressed={sheet === 'hm'} onClick={() => onSheet('hm')}>🔔<span>Headmaster</span></button>
        <button className="thumb-btn thumb-chaos" data-testid="host-fab-chaos" aria-pressed={chaos} onClick={onChaos}>⚡<span>Chaos</span></button>
      </div>
      <div className="thumb-right">
        {p && (
          <button
            className={`btn btn-primary desk-primary thumb-primary ${p.testid === 'host-start-my-intro' ? 'desk-primary-hero' : ''}`}
            data-testid={p.testid}
            disabled={act.busy}
            aria-busy={act.busy}
            onClick={() => act.run(p.action)}
          >
            {act.busy && p.testid === 'host-start-my-intro' ? 'Starting… ⏳' : p.label}
          </button>
        )}
        {act.err && <div className="error-text thumb-err" role="alert">{act.err}</div>}
      </div>
    </nav>
  );
}

/** The phone 🚨 button counts as tap 1, so the sheet opens straight at "who?". */
function RuleBreakFlowOpen({ view, client, onDone }: { view: HostView; client: ShowClient; onDone: () => void }) {
  return <RuleBreakFlow view={view} client={client} onDone={onDone} startOpen />;
}

function HostHeader({ view, online }: { view: HostView; online: boolean }) {
  return (
    <header className="host-header">
      <div className="host-header-title">
        <div className="label" style={{ color: 'var(--cream)', opacity: 0.7 }}>{brand.abbreviation}</div>
        <div className="display" style={{ fontSize: 22 }} data-testid="host-header-now">{view.production.nowShowing}</div>
      </div>
      <span className="tag" data-testid="host-mode-tag" style={{ background: !online ? 'var(--tomato)' : view.mode === 'rehearsal' ? 'var(--sunflower)' : 'var(--mint)' }}>
        {!online ? 'Offline' : view.mode === 'rehearsal' ? '🎭 Rehearsal' : 'Live'} · {view.sessionId}
      </span>
    </header>
  );
}

function HostBody({ view, client }: { view: HostView; client: ShowClient }) {
  const entry = view.lineup[view.gameIndex];
  if (view.phase === 'game') {
    const mod = entry && CLIENT_GAMES[entry.id];
    return (
      <>
        <DeskStrip view={view} client={client} compact />
        <CaseVerdicts view={view} client={client} />
        <SecretDesk view={view} client={client} />
        <RuleProposals view={view} client={client} />
        {mod ? (
          <mod.Host view={view} client={client} undo={<UndoBar view={view} client={client} />}>
            <MoreDrawer view={view} client={client} />
          </mod.Host>
        ) : (
          <Info title="Unknown game" body="" />
        )}
      </>
    );
  }
  return (
    <main className="host-main">
      <DeskStrip view={view} client={client} />
      <CaseVerdicts view={view} client={client} />
      <SecretDesk view={view} client={client} />
      <RuleProposals view={view} client={client} />
      <DeskStatus view={view} client={client} />
      {view.phase === 'lobby' && <DeskLobby view={view} client={client} />}
      {view.phase === 'roundEnd' && <DeskRound view={view} />}
      {view.phase === 'awards' && <DeskAwards view={view} />}
      {(view.phase === 'awards' || view.phase === 'finale' || (view.phase === 'transition' && !entry)) && <DeskStandings view={view} client={client} />}
      <MoreDrawer view={view} client={client} />
    </main>
  );
}

/** One-step undo for the latest grading decision, only while nothing else has happened since. */
function UndoBar({ view, client }: { view: HostView; client: ShowClient }) {
  const act = useAction(client);
  if (!view.undo) return null;
  return (
    <div className="undo-bar">
      <button className="btn btn-small btn-block" data-testid="host-undo" disabled={act.busy} onClick={() => act.run({ type: 'show.undo', rev: view.undo!.rev })}>
        ↶ Undo: {view.undo.label}
      </button>
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}

/**
 * Private guest (Arsenal) bank import. Alise pastes or picks the JSON file;
 * it's validated on the server and saved to data/private (git-ignored). Only a
 * status is ever shown here — never the questions.
 */
function PrivateBankCard({ view, client }: { view: HostView; client: ShowClient }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [done, setDone] = useState(false);
  const act = useAction(client);
  const st = view.privateGuestBank;
  const submit = async () => {
    setDone(false);
    await act.run({ type: 'admin.importGuestBank', text });
    setDone(true);
  };
  return (
    <div className="card stack" data-testid="host-private-bank">
      <div className="label">Private Arsenal bank (Specialist Round guest)</div>
      <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }} data-testid="host-private-bank-status">
        {st.loaded ? `✓ ${st.count} questions loaded${st.importedAt ? ` (imported ${new Date(st.importedAt).toLocaleString('en-GB')})` : ''}` : '✗ Not loaded — the guest turn will use DUMMY questions'}
      </p>
      {view.mode === 'rehearsal' && <p style={{ margin: 0, fontSize: 14 }}>Rehearsal always uses dummy questions; the private bank is only used in the live show.</p>}
      {!open ? (
        <button className="btn btn-small btn-block" data-testid="host-private-bank-open" onClick={() => setOpen(true)}>{st.loaded ? 'Replace' : 'Import'} private bank… (Arron, look away!)</button>
      ) : (
        <>
          <p style={{ margin: 0, fontSize: 14 }}>Paste the JSON or choose the file. Exactly 30 questions, each with "id", "question", "answer" and optional "accept" list. Example: docs/games/07-arsenal-bank.example.json.</p>
          <input type="file" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
          <textarea className="field" rows={5} style={{ fontSize: 14, minHeight: 100 }} value={text} onChange={(e) => setText(e.target.value)} placeholder='{ "questions": [ { "id": "ars-01", "question": "…", "answer": "…", "accept": [] } ] }' data-testid="host-private-bank-text" />
          {act.err && <div className="error-text" style={{ whiteSpace: 'pre-line', fontSize: 14 }} data-testid="host-private-bank-error">{act.err}</div>}
          {done && !act.err && <div className="host-status" data-testid="host-private-bank-ok">✓ Imported and saved privately.</div>}
          <button className="btn btn-primary btn-block" data-testid="host-private-bank-submit" disabled={act.busy || !text.trim()} onClick={() => void submit()}>Validate &amp; import</button>
          <button className="btn btn-small btn-block" onClick={() => { setOpen(false); setText(''); setDone(false); act.clear(); }}>Close</button>
        </>
      )}
    </div>
  );
}

/**
 * Always-visible strip while rehearsing (Phase 2.2 quick rehearsal): real or
 * simulated seats (lobby), skip the opening, jump to a round, reset — and the
 * way back to the live show. Everything else on the desk is the real show.
 */
function RehearsalBanner({ view, client }: { view: HostView; client: ShowClient }) {
  const act = useAction(client);
  const [jump, setJump] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const sim = view.sim;
  const opening = ['lobby', 'trailer', 'contestantIntros', 'hostEntrance', 'headmaster'].includes(view.phase);
  const registered = view.contestants.length === view.contestantCount && view.contestants.every((c) => c.registered);
  return (
    <div className="rehearsal-banner" data-testid="host-rehearsal-banner">
      <span>🎭 REHEARSAL — practice only, scores don’t count</span>
      {view.phase === 'lobby' && sim && (
        <span className="rehearsal-seats" data-testid="host-sim-seats">
          {view.production.roster.map((r) => {
            const isSim = sim.seats.includes(r.id);
            const realJoined = !isSim && r.claimed;
            return (
              <button
                key={r.id}
                className="btn btn-small"
                data-testid={`host-sim-${r.id}`}
                data-sim={isSim ? 'sim' : 'real'}
                disabled={act.busy || realJoined}
                title={realJoined ? 'Joined from a real phone' : undefined}
                onClick={() => act.run({ type: 'show.simSeat', contestantId: r.id, sim: !isSim })}
              >
                {r.actualName}: {isSim ? '🤖 Simulated' : realJoined ? '📱 Real (joined)' : '📱 Real'}
              </button>
            );
          })}
        </span>
      )}
      <span className="rehearsal-actions">
        {opening && registered && view.phase !== 'headmaster' && (
          <button className="btn btn-small" data-testid="host-skip-opening" disabled={act.busy} onClick={() => act.run({ type: 'show.jumpToGame', gameIndex: 0 })}>
            ⏭ Skip opening
          </button>
        )}
        {registered && (
          <>
            <select className="field" data-testid="host-jump-select" value={jump} onChange={(e) => setJump(e.target.value)} style={{ width: 'auto', minHeight: 36, padding: '2px 8px', fontSize: 15 }}>
              <option value="">Jump to round…</option>
              {view.lineup.filter((g) => g.implemented).map((g) => (
                <option key={g.id} value={g.index}>{padCode(g.code)} · {g.title}</option>
              ))}
              <option value={view.lineup.length}>Awards &amp; finale</option>
            </select>
            <button className="btn btn-small" data-testid="host-jump-go" disabled={act.busy || jump === ''} onClick={async () => { await act.run({ type: 'show.jumpToGame', gameIndex: Number(jump) }); setJump(''); }}>
              Go
            </button>
          </>
        )}
        {['headmaster', 'houseRulesIntro', 'actTitle', 'gameIntro', 'game', 'roundEnd', 'transition', 'wheel'].includes(view.phase) && (view.sim?.seated.length ?? 0) > 0 && (
          <>
            <button className="btn btn-small" data-testid="host-sim-claim" disabled={act.busy} title="A simulated seat claims one of its secret missions" onClick={() => act.run({ type: 'show.simMission', kind: 'claim' })}>🤖 Sim claim</button>
            <button className="btn btn-small" data-testid="host-sim-meeting" disabled={act.busy} title="A simulated seat calls an emergency meeting" onClick={() => act.run({ type: 'show.simMission', kind: 'meeting' })}>🤖 Sim meeting</button>
          </>
        )}
        {!confirmReset ? (
          <button className="btn btn-small" data-testid="host-rehearsal-reset" disabled={act.busy} onClick={() => setConfirmReset(true)}>↺ Reset</button>
        ) : (
          <>
            <button className="btn btn-small btn-primary" data-testid="host-rehearsal-reset-confirm" disabled={act.busy} onClick={async () => { await act.run({ type: 'show.rehearsalReset' }); setConfirmReset(false); }}>
              Reset to lobby (keep seats)
            </button>
            <button className="btn btn-small" onClick={() => setConfirmReset(false)}>Cancel</button>
          </>
        )}
        <button className="btn btn-small" data-testid="host-exit-rehearsal" disabled={act.busy} onClick={() => act.run({ type: 'show.exitRehearsal' })}>
          Back to live show
        </button>
      </span>
      {act.err && <div className="error-text" style={{ flexBasis: '100%' }}>{act.err}</div>}
    </div>
  );
}

/**
 * Entry point for rehearsal mode. It can only be entered while the live show is
 * still in its lobby, and needs a confirmation — so it can't be triggered by
 * accident once the real show is under way.
 */
function RehearsalModeCard({ view, client }: { view: HostView; client: ShowClient }) {
  const [confirming, setConfirming] = useState(false);
  const act = useAction(client);
  if (view.mode === 'rehearsal') return null;
  const locked = view.phase !== 'lobby';
  return (
    <div className="card stack" data-testid="host-rehearsal-mode">
      <div className="label">Rehearsal mode</div>
      {locked ? (
        <p style={{ margin: 0, fontSize: 15 }} data-testid="host-rehearsal-locked">
          🔒 Locked — the live show has started. Rehearsal is only available from the live lobby.
        </p>
      ) : !confirming ? (
        <>
          <p style={{ margin: 0, fontSize: 15 }}>A separate practice session with its own join code, contestants and scores. The live show is untouched and waiting when you come back.</p>
          <button className="btn btn-small btn-block" data-testid="host-enter-rehearsal" onClick={() => setConfirming(true)}>Enter rehearsal mode…</button>
        </>
      ) : (
        <>
          <p style={{ margin: 0, fontWeight: 700 }}>Switch the TV and all phones to the rehearsal session?</p>
          <button className="btn btn-primary btn-block" data-testid="host-enter-rehearsal-confirm" disabled={act.busy} onClick={async () => { await act.run({ type: 'show.enterRehearsal' }); setConfirming(false); }}>
            Yes, start rehearsing
          </button>
          <button className="btn btn-small btn-block" onClick={() => setConfirming(false)}>Cancel</button>
        </>
      )}
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}

/** Rehearsal control: jump straight to any implemented game's intro (contestants kept). */
function RehearsalJump({ view, client }: { view: HostView; client: ShowClient }) {
  const [target, setTarget] = useState<number | null>(null);
  const [reset, setReset] = useState(false);
  const act = useAction(client);
  const games = view.lineup.filter((g) => g.implemented);
  const chosen = target === null ? null : target === view.lineup.length ? { index: target, code: '—', title: 'the awards & grand finale', id: 'end', implemented: true } : view.lineup[target];
  return (
    <div className="card stack" data-testid="host-rehearsal">
      <div className="label">Rehearsal: jump to a game</div>
      {!chosen ? (
        <>
          <p style={{ margin: 0, fontSize: 15 }}>For practice runs. Goes to the game's intro screen; contestants stay joined.</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {games.map((g) => (
              <button key={g.id} className="btn btn-small" data-testid={`host-jump-${g.index + 1}`} onClick={() => { setTarget(g.index); setReset(false); }}>
                {padCode(g.code)} · {g.title}
              </button>
            ))}
            <button className="btn btn-small" data-testid="host-jump-end" onClick={() => { setTarget(view.lineup.length); setReset(false); }}>
              🏆 Awards &amp; finale
            </button>
          </div>
        </>
      ) : (
        <>
          <p style={{ margin: 0, fontWeight: 700 }}>
            Jump to Game {padCode(chosen.code)} — {chosen.title}?
            {view.phase === 'game' ? ' The game in progress will be abandoned.' : ''}
          </p>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
            <input type="checkbox" checked={reset} onChange={(e) => setReset(e.target.checked)} style={{ width: 22, height: 22 }} data-testid="host-jump-reset" />
            Also reset all scores to zero
          </label>
          <button
            className="btn btn-primary btn-block"
            data-testid="host-jump-confirm"
            disabled={act.busy}
            onClick={async () => {
              await act.run({ type: 'show.jumpToGame', gameIndex: chosen.index, resetScores: reset });
              setTarget(null);
            }}
          >
            Yes, jump to {chosen.title}
          </button>
          <button className="btn btn-small btn-block" onClick={() => setTarget(null)}>Cancel</button>
        </>
      )}
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}

function Info({ title, body }: { title: string; body: string }) {
  return (
    <section className="card stack">
      <h2 className="display" style={{ fontSize: 34, margin: 0 }}>{title}</h2>
      {body && <p style={{ margin: 0 }}>{body}</p>}
    </section>
  );
}

/** Secondary info and recovery controls, kept out of the way of the main flow. */
function MoreDrawer({ view, client }: { view: HostView; client: ShowClient }) {
  const [open, setOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const act = useAction(client);
  return (
    <section className="more">
      <button className="btn btn-ghost btn-block" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? 'Hide' : 'Scores, devices & recovery'} {open ? '▲' : '▼'}
      </button>
      {open && (
        <div className="stack" style={{ marginTop: 16 }}>
          <div className="card">
            <div className="label">Points (private to host)</div>
            <table className="scores" data-testid="host-scores">
              <tbody>
                {view.contestants.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span className="dot" style={{ background: colourById(c.colour).hex }} /> {c.name}
                    </td>
                    <td className="display" style={{ textAlign: 'right', fontSize: 26 }} data-testid={`score-${c.name}`}>
                      {view.totals[c.id] ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card">
            <div className="label">Connected devices</div>
            <ul className="devices" data-testid="host-devices">
              {view.devices.map((d) => (
                <li key={d.id}>
                  <span className="tag">{d.role}</span> {d.label}
                  <span style={{ marginLeft: 'auto', fontWeight: 800, color: (d.latencyMs ?? 0) > 250 ? 'var(--incorrect)' : 'var(--correct)' }}>
                    {d.latencyMs == null ? '…' : `${d.latencyMs} ms`}
                  </span>
                </li>
              ))}
            </ul>
            <p style={{ fontSize: 14, margin: '8px 0 0' }}>Every phone listed here can talk to the laptop. Under ~150 ms is great.</p>
          </div>
          {view.phase !== 'lobby' && (
            <div className="card stack">
              <div className="label">Contestant lost their phone?</div>
              <p style={{ margin: 0, fontSize: 15 }}>Release their seat, then they open the join link on any phone and tap their name. Points are kept.</p>
              {view.contestants.map((c) => (
                <button key={c.id} className="btn btn-small btn-block" disabled={c.seatReleased || act.busy} onClick={() => act.run({ type: 'show.releaseSeat', contestantId: c.id })}>
                  {c.seatReleased ? `${c.name}: seat released — waiting` : `Release ${c.name}'s seat`} {c.connected ? '' : '(offline)'}
                </button>
              ))}
            </div>
          )}
          <DeskMedia view={view} />
          <PrivateBankCard view={view} client={client} />
          <RehearsalModeCard view={view} client={client} />
          {view.mode === 'rehearsal' && <RehearsalJump view={view} client={client} />}
          <div className="card stack">
            <div className="label">Danger zone</div>
            {!confirmNew ? (
              <button className="btn btn-small btn-block" onClick={() => setConfirmNew(true)}>New show session…</button>
            ) : (
              <>
                <p style={{ margin: 0, fontWeight: 700 }}>This wipes contestants and points and shows a new QR code. Sure?</p>
                <button className="btn btn-incorrect btn-block" onClick={() => { setConfirmNew(false); void act.run({ type: 'show.newSession' }); }}>
                  Yes, start a new session
                </button>
                <button className="btn btn-small btn-block" onClick={() => setConfirmNew(false)}>Cancel</button>
              </>
            )}
          </div>
          {act.err && <div className="error-text">{act.err}</div>}
        </div>
      )}
    </section>
  );
}

