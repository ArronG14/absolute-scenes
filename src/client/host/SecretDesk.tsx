import { useState } from 'react';
import type { HostView } from '../../shared/types';
import type { MissionEvent } from '../../shared/missions';
import type { ShowClient } from '../net/client';
import { useSocial } from './ChaosPanel';

/**
 * Phase 3.3 host desk: the moment on the TV (memory challenge, completion claim, emergency meeting → VAR →
 * private mission selection) with its ONE decision, plus a compact pending-events queue (who, what, can it
 * be shown now, hold / void / penalty fallback) and Identity Crisis nickname approvals. Private to the host.
 */
export function SecretDesk({ view, client }: { view: HostView; client: ShowClient }) {
  const { social, busy, err } = useSocial(client);
  const soc = view.social;
  const sec = view.secret;
  const m = soc.missions;
  if (!sec) return null; // an older server (before Phase 3.3) sends no secret view
  const name = (id: string | null) => view.contestants.find((c) => c.id === id)?.name ?? id ?? '';
  const def = (id: string | null) => sec.defs.find((d) => d.id === id);
  const on = soc.overlays.find((o) => o.shownAt !== null) ?? null;
  const ev = (id: unknown) => m?.events.find((e) => e.id === id) ?? null;
  const memory = soc.memory?.challenges.at(-1);
  const memOn = on?.kind === 'memory' && memory && on.id === memory.overlayId ? memory : null;
  const pending = (m?.events ?? []).filter((e) => ['queued', 'presenting', 'var', 'selecting'].includes(e.status)).sort((a, b) => a.seq - b.seq);
  const choosing = (m?.events ?? []).filter((e) => e.status === 'denied' && e.consequence && !e.consequence.choice);
  const nicks = (m?.nicknames ?? []).filter((n) => n.status === 'pending');
  const plan = sec.memoryPlan;
  const current = on && (on.kind === 'missionClaim' || on.kind === 'emergency') ? ev(on.data.eventId) : null;

  const practice = view.phase === 'practice' ? soc.practice : null;
  if (!practice && !memOn && !current && !pending.length && !choosing.length && !nicks.length && !(plan && plan.status === 'armed' && view.phase === 'game')) return null;

  return (
    <section className="card stack secret-desk" data-testid="host-secret-desk">
      {practice && (
        <div className="stack" data-testid="host-practice-panel">
          <div className="label">🧪 Practice Mode — who has tried what (nothing counts)</div>
          <table className="scores" style={{ fontSize: 15 }}>
            <tbody>
              {view.contestants.map((c) => (
                <tr key={c.id} data-testid={`host-practice-${c.id}`}>
                  <td><b>{c.name}</b></td>
                  {['report', 'claim', 'meeting', 'bounty'].map((k) => (
                    <td key={k}>{(practice.used[c.id] ?? []).includes(k) ? '✅' : '·'} {k === 'report' ? 'Report' : k === 'claim' ? 'Mission claim' : k === 'meeting' ? 'Meeting' : 'Bounty'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <small>You can demo “Caught by” (RULE BREAK!), VAR and a practice bounty (Chaos drawer) too. Everything is discarded when you end practice.</small>
        </div>
      )}
      {memOn && <MemoryControls view={view} client={client} />}
      {current && <EventControls e={current} view={view} client={client} />}

      {pending.filter((e) => e.id !== current?.id).length > 0 && (
        <div className="stack" data-testid="host-secret-queue">
          <div className="label">🤫 Waiting ({pending.filter((e) => e.id !== current?.id).length}) — in the order they came in</div>
          {pending.filter((e) => e.id !== current?.id).map((e, i) => (
            <div key={e.id} className="chaos-recent-row" data-testid={`host-secret-event-${e.id}`}>
              <span>
                <b>{i + 1}.</b> {e.practice ? '🧪 ' : ''}{e.kind === 'claim' ? `${name(e.by)} claims “${e.practice ? 'a practice mission' : def(e.missionId)?.title}”` : `🚨 ${name(e.by)} → emergency meeting on ${name(e.accusedId)}`}
                <small style={{ display: 'block', opacity: 0.75 }}>{e.held ? '⏸ held by you' : i === 0 && !current ? (sec.presentable ? 'Goes on the TV now' : 'Waits for a safe moment (nothing live)') : 'Behind the one above'}</small>
              </span>
              <span className="row" style={{ gap: 6 }}>
                {e.status === 'queued' && <button className="btn btn-small" data-testid="host-secret-hold" disabled={busy} onClick={() => social({ type: 'missionHold', eventId: e.id, held: !e.held })}>{e.held ? '▶ Release' : '⏸ Hold'}</button>}
                <button className="btn btn-small btn-ghost" data-testid="host-secret-void" disabled={busy} title="Technical / stale — never a failed accusation" onClick={() => social({ type: 'missionVoid', eventId: e.id })}>Void</button>
              </span>
            </div>
          ))}
        </div>
      )}

      {choosing.map((e) => (
        <div key={e.id} className="chaos-recent-row" data-testid="host-consequence-wait">
          <span>⏳ {name(e.by)} is choosing their penalty (−5 secret points or take a shot)</span>
          <span className="row" style={{ gap: 6 }}>
            <button className="btn btn-small" disabled={busy} onClick={() => social({ type: 'missionConsequence', eventId: e.id, choice: 'points' })}>−5 for them</button>
            <button className="btn btn-small" disabled={busy} onClick={() => social({ type: 'missionConsequence', eventId: e.id, choice: 'forfeit' })}>Shot for them</button>
          </span>
        </div>
      ))}

      {nicks.map((n) => (
        <div key={n.id} className="chaos-recent-row" data-testid="host-nickname">
          <span>🤫 {name(n.contestantId)} wants to be called <b>“{n.name}”</b> (private)</span>
          <span className="row" style={{ gap: 6 }}>
            <button className="btn btn-small" data-testid="host-nickname-approve" disabled={busy} onClick={() => social({ type: 'nicknameDecision', id: n.id, approve: true })}>Approve</button>
            <button className="btn btn-small btn-ghost" disabled={busy} onClick={() => social({ type: 'nicknameDecision', id: n.id, approve: false })}>No</button>
          </span>
        </div>
      ))}

      {!memOn && plan && plan.status === 'armed' && view.phase === 'game' && (
        <div className="chaos-recent-row" data-testid="host-memory-armed">
          {plan.queued ? (
            <span data-testid="host-memory-queued">🧠 <i>Were You Paying Attention?</i> is <b>queued</b> — it goes up at the next safe moment (when nothing is live on the TV).</span>
          ) : plan.eligible ? (
            <span>🧠 <i>Were You Paying Attention?</i> — one per round, only when you trigger it ({plan.eligible} possible question{plan.eligible === 1 ? '' : 's'}). Not triggered = skipped.</span>
          ) : (
            <span data-testid="host-memory-none">🧠 <i>Were You Paying Attention?</i> — no question available this round: {plan.reason}.</span>
          )}
          <span className="row" style={{ gap: 6 }}>
            {!plan.queued && <button className="btn btn-small" data-testid="host-memory-launch" disabled={busy || !plan.eligible} onClick={() => social({ type: 'memoryLaunch' })}>Trigger now</button>}
            <button className="btn btn-small btn-ghost" data-testid="host-memory-skip" disabled={busy} onClick={() => social({ type: 'memorySkip' })}>{plan.queued ? 'Cancel' : 'Skip'}</button>
          </span>
        </div>
      )}
      {err && <div className="error-text" data-testid="host-secret-error">{err}</div>}
    </section>
  );
}

function EventControls({ e, view, client }: { e: MissionEvent; view: HostView; client: ShowClient }) {
  const { social, busy } = useSocial(client);
  const m = view.social.missions!;
  const name = (id: string | null) => view.contestants.find((c) => c.id === id)?.name ?? '';
  const def = (id: string | null) => view.secret.defs.find((d) => d.id === id);
  if (e.kind === 'claim') {
    const d = def(e.missionId);
    return (
      <div className="stack" data-testid="host-claim">
        <div className="label" style={{ color: '#6b2bb8' }}>🤫 MISSION COMPLETED? — {name(e.by)}{e.practice ? ' · 🧪 PRACTICE' : ''}</div>
        {e.practice ? (
          <div style={{ fontSize: 16 }}>A practice claim — no real mission involved. Approve, deny or try the VAR; nothing counts.</div>
        ) : (
          <>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{d?.title} <span className="tag">{d?.tier} · {d?.points} pts</span></div>
            <div style={{ fontSize: 16 }}>{d?.objective}</div>
          </>
        )}
        {e.status === 'presenting' && (
          <button className="btn" data-testid="host-claim-var" disabled={busy} style={{ background: '#1a1714', color: '#f7cd68' }} onClick={() => social({ type: 'claimVar', eventId: e.id })}>📹 Initiate VAR Check (optional)</button>
        )}
        {e.status === 'var' && <div className="tag" data-testid="host-claim-var-on">📹 VAR check on the TV — give your verdict</div>}
        {e.status === 'presenting' || e.status === 'var' ? (
          <div className="chaos-row">
            <button className="btn btn-xl" data-testid="host-claim-approve" disabled={busy} style={{ flex: 1, background: '#2f8a4e', color: '#fff', minHeight: 64 }} onClick={() => social({ type: 'missionVerdict', eventId: e.id, approve: true })}>✓ Approve</button>
            <button className="btn btn-xl" data-testid="host-claim-deny" disabled={busy} style={{ flex: 1, minHeight: 64 }} onClick={() => social({ type: 'missionVerdict', eventId: e.id, approve: false })}>✕ Deny</button>
          </div>
        ) : null}
        <small>Approve reveals the objective on the TV (never the points). Deny keeps it secret — no penalty, they can try again.</small>
      </div>
    );
  }
  const eligible = (m.assigned[e.accusedId!] ?? []).filter((id) => m.records[id] && (m.records[id].status === 'active' || m.records[id].status === 'claimed'));
  return (
    <div className="stack" data-testid="host-meeting">
      <div className="label" style={{ color: '#b3261e' }}>🚨 EMERGENCY MEETING — {name(e.by)} vs {name(e.accusedId)}</div>
      {e.status === 'presenting' && (
        <>
          <div style={{ fontSize: 16 }}>Let {name(e.by)} name ONE specific mission out loud (vague guesses or lists don’t count). Then:</div>
          <button className="btn btn-xl" data-testid="host-meeting-var" disabled={busy} style={{ background: '#1a1714', color: '#f7cd68', minHeight: 64 }} onClick={() => social({ type: 'meetingVar', eventId: e.id })}>📹 Initiate VAR Check</button>
        </>
      )}
      {e.status === 'var' && (
        <>
          {e.practice ? (
            <div style={{ fontSize: 15 }}>🧪 Practice meeting — Confirm or Deny; no mission is chosen or revealed, no penalty.</div>
          ) : (
            <>
              <div style={{ fontSize: 15 }}>{name(e.accusedId)}’s unresolved missions (private):</div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>{eligible.map((id) => <li key={id}><b>{def(id)?.title}</b> — {def(id)?.objective}</li>)}</ul>
            </>
          )}
          <div className="chaos-row">
            <button className="btn btn-xl" data-testid="host-meeting-confirm" disabled={busy} style={{ flex: 1, background: '#2f8a4e', color: '#fff', minHeight: 64 }} onClick={() => social({ type: 'meetingVerdict', eventId: e.id, confirm: true })}>Confirm</button>
            <button className="btn btn-xl" data-testid="host-meeting-deny" disabled={busy} style={{ flex: 1, minHeight: 64 }} onClick={() => social({ type: 'meetingVerdict', eventId: e.id, confirm: false })}>Deny</button>
          </div>
        </>
      )}
      {e.status === 'selecting' && (
        <>
          <div style={{ fontSize: 16, fontWeight: 800 }}>Which mission did {name(e.by)} expose? (the TV stays in VAR)</div>
          {eligible.map((id) => (
            <button key={id} className="btn btn-block" data-testid={`host-meeting-pick-${id}`} disabled={busy} style={{ textAlign: 'left', minHeight: 56 }} onClick={() => social({ type: 'meetingSelect', eventId: e.id, missionId: id })}>
              <b>{def(id)?.title}</b> <span className="tag">{def(id)?.points} pts</span>
              <span style={{ display: 'block', fontSize: 13 }}>{def(id)?.objective}</span>
            </button>
          ))}
          <button className="btn btn-small btn-ghost" data-testid="host-meeting-back" disabled={busy} onClick={() => social({ type: 'meetingVerdict', eventId: e.id, back: true })}>◀ Back to Confirm / Deny</button>
        </>
      )}
      <button className="btn btn-small btn-ghost" disabled={busy} onClick={() => social({ type: 'missionVoid', eventId: e.id })}>Void (technical problem — no penalty)</button>
    </div>
  );
}

function MemoryControls({ view, client }: { view: HostView; client: ShowClient }) {
  const { social, busy } = useSocial(client);
  const [excuse, setExcuse] = useState(false);
  const c = view.social.memory!.challenges.at(-1)!;
  const name = (id: string) => view.contestants.find((x) => x.id === id)?.name ?? id;
  return (
    <div className="stack" data-testid="host-memory">
      <div className="label">🧠 WERE YOU PAYING ATTENTION?</div>
      <div style={{ fontSize: 18, fontWeight: 800 }}>{c.question}</div>
      <div style={{ fontSize: 15 }}>Answer: <b>{'ABCD'[c.answer]}. {c.options[c.answer]}</b></div>
      <div style={{ fontSize: 14 }}>
        {view.contestants.map((x) => (
          <span key={x.id} className="tag" style={{ marginRight: 6 }}>
            {x.name}: {c.answers[x.id] ? (c.closedAt ? (c.answers[x.id].option === c.answer ? '✅' : '❌') : '🔒') : c.closedAt ? '— (−5)' : '…'}
            {c.excused.includes(x.id) ? ' excused' : ''}
          </span>
        ))}
      </div>
      <small>{c.closedAt ? '+15 correct · −5 wrong or no answer · excused 0 (championship only). The TV shows THE VERDICT, then IT WAS RIGHT THERE… and holds — Continue clears it.' : '17 seconds (or until everyone has answered), then it scores itself.'}</small>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <button className="btn btn-small btn-ghost" data-testid="host-memory-excuse" disabled={busy} onClick={() => setExcuse(!excuse)}>Technical problem…</button>
        {excuse && view.contestants.filter((x) => !c.excused.includes(x.id)).map((x) => (
          <button key={x.id} className="btn btn-small" data-testid={`host-memory-excuse-${x.id}`} disabled={busy} onClick={() => social({ type: 'memoryExcuse', challengeId: c.id, contestantId: x.id })}>Excuse {name(x.id)}</button>
        ))}
        {excuse && <button className="btn btn-small" style={{ background: '#e23b2e', color: '#fff' }} data-testid="host-memory-void" disabled={busy} onClick={() => social({ type: 'memoryVoid', challengeId: c.id })}>Void the whole question</button>}
      </div>
    </div>
  );
}
