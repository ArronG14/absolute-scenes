import { Reorder, motion, useDragControls } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { OooPlayerView } from '../../../engine/games/outOfOrder/engine';
import type { PlayerView } from '../../../shared/types';
import { SmallCountdown } from '../../components/Countdown';
import { spring } from '../../design/motion';
import { CARD_COLOURS } from '../../design/themes';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';

type Props = { view: PlayerView; client: ShowClient };
type Ev = { id: string; label: string; text: string };

/** Game 03 phone: drag cards by their handle (or use ▲▼) into earliest → latest, then lock in. */
export function OooPlay({ view, client }: Props) {
  const g = view.game as OooPlayerView;
  if (!g) return null;
  if (g.complete) return <Waiting big="All in order" small="That's every set done." />;
  if (g.status === 'ready' || !g.events) return <Waiting big="Shuffling the cards…" small={`Set ${g.number} of ${g.total} is coming up.`} />;
  if (g.reveal) return <OooResult g={g} />;
  return <OooArrange key={g.sid} g={g} client={client} />;
}

function OooArrange({ g, client }: { g: OooPlayerView; client: ShowClient }) {
  const now = useServerNow(client, 150);
  const [order, setOrder] = useState<string[]>(g.order ?? g.events!.map((e) => e.id));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = g.status === 'open' && g.opensAt !== null && now >= g.opensAt && !g.locked;
  const byId = Object.fromEntries(g.events!.map((e, i) => [e.id, { ...e, colour: CARD_COLOURS[i] }]));

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const update = (next: string[]) => {
    setOrder(next);
    if (timer.current) clearTimeout(timer.current);
    // Drafts sync so the latest acknowledged order is submitted at the deadline.
    timer.current = setTimeout(() => void client.game({ type: 'reorder', sid: g.sid, order: next }), 180);
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  };
  const lock = async () => {
    if (timer.current) clearTimeout(timer.current);
    setBusy(true);
    const r = await client.game({ type: 'lock', sid: g.sid, order });
    setBusy(false);
    setErr(r.ok ? null : r.reason);
  };

  return (
    <div className="ooo-phone" data-testid="ooo-phone">
      <div className="answer-panel-top" style={{ color: 'inherit' }}>
        <span className="label" style={{ color: 'inherit' }}>
          Set {g.number}/{g.total} · {g.locked ? 'Locked — waiting for the others' : open ? 'Drag into order' : 'Get ready…'}
        </span>
        <SmallCountdown client={client} deadline={g.deadline} startsAt={g.opensAt} />
      </div>
      <div className="ooo-end">▲ Earliest</div>
      <Reorder.Group axis="y" values={order} onReorder={open ? update : () => undefined} className="ooo-list" as="ol">
        {order.map((id, i) => (
          <OooItem key={id} ev={byId[id]} index={i} total={order.length} disabled={!open || busy} onMove={move} />
        ))}
      </Reorder.Group>
      <div className="ooo-end">▼ Latest</div>
      {err && <div className="error-text">{err}</div>}
      {!g.locked && (
        <button className="btn btn-primary btn-block btn-xl" data-testid="ooo-lock" disabled={!open || busy} onClick={() => void lock()}>
          Lock in timeline 🔒
        </button>
      )}
    </div>
  );
}

function OooItem({ ev, index, total, disabled, onMove }: { ev: Ev & { colour: string }; index: number; total: number; disabled: boolean; onMove: (i: number, d: -1 | 1) => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={ev.id}
      dragListener={false}
      dragControls={controls}
      className="ooo-item"
      data-testid={`ooo-item-${ev.id}`}
      data-index={index}
      style={{ ['--card' as string]: ev.colour }}
      whileDrag={{ scale: 1.04, rotate: -1.5, boxShadow: '8px 10px 0 #1a1714', zIndex: 5 }}
    >
      <span className="ooo-pos">{index + 1}</span>
      <span className="ooo-text">
        <span className="ooo-label">{ev.label}</span> {ev.text}
      </span>
      <span className="ooo-controls">
        <button type="button" aria-label={`Move ${ev.text} earlier`} data-testid={`ooo-up-${ev.id}`} disabled={disabled || index === 0} onClick={() => onMove(index, -1)}>
          ▲
        </button>
        <button type="button" aria-label={`Move ${ev.text} later`} data-testid={`ooo-down-${ev.id}`} disabled={disabled || index === total - 1} onClick={() => onMove(index, 1)}>
          ▼
        </button>
      </span>
      <span
        className="ooo-handle"
        data-testid={`ooo-handle-${ev.id}`}
        aria-hidden
        onPointerDown={(e) => {
          if (disabled) return;
          e.preventDefault();
          controls.start(e);
        }}
        style={{ opacity: disabled ? 0.3 : 1 }}
      >
        ⠿
      </span>
    </Reorder.Item>
  );
}

function OooResult({ g }: { g: OooPlayerView }) {
  const r = g.reveal!;
  const byId = Object.fromEntries(g.events!.map((e, i) => [e.id, { ...e, colour: CARD_COLOURS[i] }]));
  const perfect = r.result?.correct === 5;
  return (
    <div className="ooo-phone" data-testid="player-result" data-correct={r.result?.correct ?? 0}>
      <motion.div className={`result ${perfect ? 'good' : 'bad'}`} initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring.pop} style={{ margin: 0, padding: '14px 12px' }}>
        <div className="display" style={{ fontSize: perfect ? 46 : 40, textTransform: 'uppercase' }}>{perfect ? 'Perfect timeline!' : `${r.result?.correct ?? 0} of 5 in place`}</div>
        <div className="display" style={{ fontSize: 30 }}>
          +{r.result?.total ?? 0} {r.result?.bonus ? `(${r.result.base} + ${r.result.bonus} bonus)` : ''}
        </div>
      </motion.div>
      <div className="label" style={{ color: 'inherit' }}>Your timeline → correct order</div>
      <ol className="ooo-list">
        {r.answer.map((id, i) => {
          const mine = r.submitted?.[i];
          const ok = mine === id;
          return (
            <li key={id} className="ooo-item ooo-item-result" style={{ ['--card' as string]: byId[id].colour }}>
              <span className="ooo-pos" style={{ background: ok ? 'var(--correct)' : 'var(--incorrect)', color: '#fff' }}>{ok ? '✓' : '✗'}</span>
              <span className="ooo-text">
                <strong>{r.dates[id]}</strong> — {byId[id].text}
                {!ok && mine && <span className="ooo-yours">You had: {byId[mine]?.label}. {byId[mine]?.text}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
