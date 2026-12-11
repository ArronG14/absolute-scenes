/**
 * Host experience amendment (10 Dec): the ONE Forfeits section at the top of the host desk. Collapsed, each
 * person is a chip with what they owe (obligations, and shots where those differ); tap a chip for the
 * individual obligations and why each was incurred, with the settlement buttons. Resolved obligations live in a
 * collapsible history underneath. Everything here is a view of the existing records (forfeitBook) and every
 * button is an existing server action — served stays outstanding until the Host presses ✓ Served.
 */
import { useState } from 'react';
import { HOST_ID } from '../../shared/social';
import type { HostView } from '../../shared/types';
import { Portrait } from '../components/Portrait';
import type { ShowClient } from '../net/client';
import { forfeitBook, resolutionLabel, type Obligation, type PersonForfeits } from './forfeitBook';
import { Fold, useAction, usePref } from './shared';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function ForfeitsPanel({ view, client }: { view: HostView; client: ShowClient }) {
  const s = view.social;
  const people = forfeitBook(s, view.contestants, s.hostName);
  const owed = people.reduce((n, p) => n + p.outstanding.length, 0);
  const shots = people.reduce((n, p) => n + p.units, 0);
  const history = people.flatMap((p) => p.history.map((o) => ({ o, p }))).sort((a, b) => b.o.at - a.o.at);
  const nameOf = (id: string) => (id === HOST_ID ? s.hostName : (view.contestants.find((c) => c.id === id)?.name ?? id));
  // 11 Dec: the whole section folds away (remembered on this device); collapsed, the header still says what's owed.
  const [open, setOpen] = usePref<boolean>('ff.section', false);
  // Nothing to owe yet during registration and the opening ceremony.
  if (!owed && !history.length && ['lobby', 'trailer', 'contestantIntros', 'hostEntrance'].includes(view.phase)) return null;
  return (
    <section className={`ff ${open ? '' : 'ff-collapsed'}`} data-testid="host-forfeits" data-owed={owed} data-shots={shots} data-open={open ? 'yes' : 'no'}>
      <button type="button" className="ff-head" aria-expanded={open} data-testid="host-forfeits-toggle" onClick={() => setOpen(!open)}>
        <span className="ff-title">🥃 Forfeits</span>
        <span className={`ff-total ${owed ? 'ff-total-owed' : ''}`} data-testid="host-forfeits-total">
          {owed ? `${owed} outstanding${shots !== owed ? ` · ${plural(shots, 'shot')}` : ''}` : 'All clear'}
        </span>
        {!open && owed > 0 && <span className="ff-who">{people.filter((p) => p.outstanding.length).map((p) => `${p.isHost ? 'you' : p.name} ${p.outstanding.length}`).join(' · ')}</span>}
        <span className="ff-chev" aria-hidden>{open ? '▾' : '▸'}</span>
      </button>
      {open && (
      <>
      <div className="ff-people">
        {people.map((p) => (
          <PersonRow key={p.id} p={p} view={view} client={client} nameOf={nameOf} />
        ))}
      </div>
      {history.length > 0 && (
        <Fold id="ff-history" title="Completed forfeits" badge={history.length} defaultOpen={false} testid="host-ff-history">
          <div className="ff-history">
            {history.map(({ o, p }) => (
              <HistoryRow key={`${o.kind}-${o.id}`} o={o} p={p} client={client} nameOf={nameOf} />
            ))}
          </div>
        </Fold>
      )}
      </>
      )}
    </section>
  );
}

function PersonRow({ p, view, client, nameOf }: { p: PersonForfeits; view: HostView; client: ShowClient; nameOf: (id: string) => string }) {
  const [open, setOpen] = usePref<boolean>(`ff.open.${p.id}`, false);
  const n = p.outstanding.length;
  const label = p.isHost ? `${p.name} (you)` : p.name;
  return (
    <div className={`ff-person ${open ? 'ff-person-open' : ''} ${n ? '' : 'ff-person-clear'}`} data-testid={`host-ff-${p.name}`} data-owed={n} data-shots={p.units}>
      <button type="button" className="ff-chip" aria-expanded={open} data-testid={`host-ff-toggle-${p.name}`} onClick={() => setOpen(!open)}>
        {p.isHost ? <span className="ff-host-mark" aria-hidden>🎤</span> : <Portrait src={p.portrait} name={p.name} colour={p.colour} size={34} border={2} shadow={false} />}
        <span className="ff-name">{label}</span>
        <span className="ff-count" data-testid={`host-ff-count-${p.name}`}>{n}</span>
        {p.units !== n && <span className="ff-units">{plural(p.units, 'shot')}</span>}
        <span className="ff-chev" aria-hidden>{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <div className="ff-detail" data-testid={`host-ff-detail-${p.name}`}>
          {n === 0 && <div className="ff-empty">Nothing outstanding.</div>}
          {p.outstanding.map((o) => (
            <OwedItem key={`${o.kind}-${o.id}`} o={o} p={p} view={view} client={client} label={label} nameOf={nameOf} />
          ))}
        </div>
      )}
    </div>
  );
}

function OwedItem({ o, p, view, client, label }: { o: Obligation; p: PersonForfeits; view: HostView; client: ShowClient; label: string; nameOf: (id: string) => string }) {
  const act = useAction(client);
  const [confirm, setConfirm] = useState(false);
  const social = (action: Record<string, unknown>) => act.run({ type: 'social', action: action as never });
  const shields = p.isHost ? 0 : (view.social.immunity[p.id]?.balance ?? 0);
  const canShield = shields > 0 && o.kind === 'rule';
  return (
    <div className="ff-item" data-testid={`host-owed-${p.name}`} data-owed={o.id} data-kind={o.kind}>
      <div className="ff-item-what">
        <b>{o.title}</b>
        {o.units > 1 && <span className="ff-pill">×{o.units} shots</span>}
        <div className="ff-origin">{o.origin}</div>
      </div>
      <div className="ff-item-actions">
        <button className="btn btn-small btn-correct ff-served" data-testid="host-shot-taken" disabled={act.busy} aria-label={`${label}: served`} onClick={() => social({ type: 'clearForfeit', kind: o.kind, id: o.id })}>✓ Served</button>
        {canShield && <button className="btn btn-small" data-testid="host-use-immunity" disabled={act.busy} onClick={() => social({ type: 'redeemImmunity', incidentId: o.id })}>🛡 Immunity ({shields})</button>}
        {confirm ? (
          <button className="btn btn-small" data-testid="host-shot-cancel-confirm" disabled={act.busy} style={{ background: 'var(--incorrect)', color: '#fff' }} onClick={async () => { await social({ type: 'cancelForfeit', kind: o.kind, id: o.id }); setConfirm(false); }}>Waive it?</button>
        ) : (
          <button className="btn btn-small btn-ghost" data-testid="host-shot-cancel" disabled={act.busy} title="Waive it: issued in error or not wanted — NOT counted as served" onClick={() => setConfirm(true)}>Waive</button>
        )}
        {o.kind !== 'extra' && (
          <button className="btn btn-small btn-ghost" data-testid={o.kind === 'rule' ? 'host-incident-undo' : 'host-headmaster-undo'} disabled={act.busy} title="Recorded by mistake: removes the offence itself" onClick={() => social(o.kind === 'rule' ? { type: 'voidIncident', incidentId: o.id } : { type: 'voidHeadmaster', lossId: o.id })}>↶ Undo offence</button>
        )}
      </div>
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}

function HistoryRow({ o, p, client, nameOf }: { o: Obligation; p: PersonForfeits; client: ShowClient; nameOf: (id: string) => string }) {
  const act = useAction(client);
  const undoable = o.kind !== 'extra' && o.status !== 'immunity';
  return (
    <div className="ff-hist" data-testid={`host-ff-done-${p.name}`} data-status={o.status}>
      <span className="ff-hist-who">{p.isHost ? `${p.name} (you)` : p.name}</span>
      <span className="ff-hist-what">{o.title}{o.units > 1 ? ` ×${o.units}` : ''}</span>
      <span className="ff-hist-how">{resolutionLabel(o, nameOf)}</span>
      {undoable && <button className="btn btn-small btn-ghost" disabled={act.busy} title="Recorded by mistake: removes the offence itself" onClick={() => act.run({ type: 'social', action: (o.kind === 'rule' ? { type: 'voidIncident', incidentId: o.id } : { type: 'voidHeadmaster', lossId: o.id }) as never })}>↶</button>}
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}
