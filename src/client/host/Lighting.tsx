/**
 * Room Lighting Effects (12 Dec, docs/31-room-lighting.md): the Host's only lighting controls.
 * The header chip shows the state and switches effects off/on in one tap; the panel adds Restore Default
 * Lighting, Recapture Default Lighting and (rehearsal / lobby only) a test pad. Nothing to configure.
 */
import { colourById } from '../../shared/palette';
import type { HostView } from '../../shared/types';
import type { ShowClient } from '../net/client';
import { useAction } from './shared';

const zoneName = { bars: 'Light bars', downs: 'Downlights', kitchen: 'Kitchen', table: 'Table' } as const;
type ZoneId = keyof typeof zoneName;

function state(v: HostView['lighting']): { label: string; tone: 'on' | 'off' | 'warn' } {
  if (!v?.configured) return { label: 'unavailable', tone: 'warn' };
  const found = Object.values(v.zones).some((z) => z?.found);
  if (!v.enabled) return { label: 'off', tone: 'off' };
  if (!found) return { label: 'not found', tone: 'warn' };
  return { label: v.active ? 'on · playing' : 'on', tone: 'on' };
}

/** Always visible in the host header: one tap switches every effect off (and restores the room) or back on. */
export function LightingChip({ view, client }: { view: HostView; client: ShowClient }) {
  const act = useAction(client);
  const v = view.lighting;
  if (!v) return null;
  const st = state(v);
  return (
    <button
      type="button"
      className={`light-chip light-chip-${st.tone}`}
      data-testid="host-lighting-chip"
      data-enabled={v.enabled ? 'yes' : 'no'}
      aria-pressed={v.enabled}
      disabled={act.busy || !v.configured}
      title={v.enabled ? 'Room Lighting Effects are on — tap to switch them off and restore the room' : 'Room Lighting Effects are off — tap to switch them on'}
      onClick={() => act.run({ type: 'lighting.set', enabled: !v.enabled })}
    >
      💡 {st.label}
    </button>
  );
}

export function LightingPanel({ view, client }: { view: HostView; client: ShowClient }) {
  const act = useAction(client);
  const v = view.lighting;
  if (!v) return null;
  const st = state(v);
  const testable = view.mode === 'rehearsal' || view.phase === 'lobby';
  const test = (kind: string, contestantId?: string) => act.run({ type: 'lighting.test', kind, contestantId: contestantId ?? null });
  return (
    <div className="card stack" data-testid="host-lighting">
      <div className="label">Room Lighting Effects</div>
      <label className="row" style={{ gap: 12, alignItems: 'center', fontWeight: 800 }}>
        <input type="checkbox" data-testid="host-lighting-toggle" checked={v.enabled} disabled={act.busy || !v.configured} onChange={(e) => act.run({ type: 'lighting.set', enabled: e.target.checked })} style={{ width: 26, height: 26 }} />
        Effects {v.enabled ? 'on' : 'off'} <span className={`light-chip light-chip-${st.tone}`} style={{ pointerEvents: 'none' }}>{st.label}</span>
      </label>
      <div style={{ fontSize: 14 }} data-testid="host-lighting-zones">
        {(Object.keys(zoneName) as ZoneId[]).filter((z) => v.zones[z]).map((z) => (
          <div key={z} className="row" style={{ gap: 8, alignItems: 'center', margin: '4px 0' }} data-testid={`host-lighting-zone-${z}`}>
            <span style={{ flex: 1, opacity: 0.85 }}>
              <b>{zoneName[z]}</b>: {v.zones[z]!.found ? `found${v.zones[z]!.ip ? ` (${v.zones[z]!.ip})` : ''}` : 'not found'} · default {v.zones[z]!.captured ? 'captured' : 'not captured yet'}
            </span>
            <button className="btn btn-small" data-testid={`host-lighting-identify-${z}`} disabled={act.busy || !v.zones[z]!.found} title="Blinks this zone magenta/white, then puts it back" onClick={() => act.run({ type: 'lighting.identify', zone: z })}>Identify</button>
          </div>
        ))}
        {v.zones.kitchen && v.zones.table && (
          <button className="btn btn-small" data-testid="host-lighting-swap" disabled={act.busy} title="Use this if Identify showed the kitchen and table lights the wrong way round" onClick={() => act.run({ type: 'lighting.swap' })}>
            Swap kitchen ⇄ table{v.swapped ? ' (swapped)' : ''}
          </button>
        )}
        {v.capturedAt && <div style={{ opacity: 0.8 }}>Defaults captured {new Date(v.capturedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
        {v.note && <div className="error-text" style={{ marginTop: 4 }}>{v.note}</div>}
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-small" data-testid="host-lighting-restore" disabled={act.busy} onClick={() => act.run({ type: 'lighting.restore' })}>Restore Default Lighting</button>
        <button className="btn btn-small" data-testid="host-lighting-recapture" disabled={act.busy} title="Set the room how you want it first — this becomes the default the show returns to" onClick={() => act.run({ type: 'lighting.recapture' })}>Recapture Default Lighting</button>
      </div>
      {testable && v.enabled && (
        <div className="stack" style={{ gap: 6 }} data-testid="host-lighting-tests">
          <div className="label">Test the lights (rehearsal)</div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {view.contestants.map((c) => (
              <button key={c.id} className="btn btn-small" data-testid={`host-lighting-test-buzz-${c.id}`} disabled={act.busy} onClick={() => test('buzz', c.id)}>
                <span className="dot" style={{ background: colourById(c.colour).hex }} /> Buzz {c.name}
              </button>
            ))}
            <button className="btn btn-small" data-testid="host-lighting-test-correct" disabled={act.busy} onClick={() => test('correct')}>✅ Correct</button>
            <button className="btn btn-small" data-testid="host-lighting-test-incorrect" disabled={act.busy} onClick={() => test('incorrect')}>❌ Incorrect</button>
            {view.contestants[0] && <button className="btn btn-small" data-testid="host-lighting-test-round" disabled={act.busy} onClick={() => test('round', view.contestants[0].id)}>🏆 Round winner</button>}
            <button className="btn btn-small" data-testid="host-lighting-test-alarm" disabled={act.busy} onClick={() => test('alarm')}>🚨 Rule-break alarm</button>
            <button className="btn btn-small" data-testid="host-lighting-test-headmaster" disabled={act.busy} onClick={() => test('headmaster')}>🔔 Headmaster</button>
            {view.contestants[0] && <button className="btn btn-small" data-testid="host-lighting-test-intro" disabled={act.busy} onClick={() => test('intro', view.contestants[0].id)}>🎬 Intro (no TV)</button>}
            <button className="btn btn-small" data-testid="host-lighting-test-host-intro" disabled={act.busy} onClick={() => test('hostIntro')}>🎬 Your intro (no TV)</button>
          </div>
          <div style={{ fontSize: 13, opacity: 0.75 }}>For the real thing in sync with the TV: Jump to a buzzer round (sims buzz), run the opening ceremony, or a 🏆 Finale scenario.</div>
        </div>
      )}
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}
