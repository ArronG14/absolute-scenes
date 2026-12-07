import { motion } from 'motion/react';
import { useState, type CSSProperties } from 'react';
import type { MediaStatusItem } from '../../../shared/types';

/**
 * Shared music-show pieces for Games 06A/06B: a flat outlined vinyl record,
 * an equaliser, and the host's audio readiness panel.
 */
export const INK = '#1a1714';

export function Vinyl({ size, label, labelInk = INK, spinning, style }: { size: number; label: string; labelInk?: string; spinning: boolean; style?: CSSProperties }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="-100 -100 200 200"
      aria-hidden
      animate={spinning ? { rotate: 360 } : { rotate: 0 }}
      transition={spinning ? { duration: 1.8, repeat: Infinity, ease: 'linear' } : { duration: 0.6 }}
      style={style}
    >
      <circle r="97" fill={INK} stroke={INK} strokeWidth="4" />
      {[86, 76, 66, 56].map((r) => (
        <circle key={r} r={r} fill="none" stroke="#3b3631" strokeWidth="1.6" />
      ))}
      <path d="M -60 -60 A 85 85 0 0 1 10 -84" fill="none" stroke="#5a544d" strokeWidth="5" strokeLinecap="round" />
      <circle r="36" fill={label} stroke={INK} strokeWidth="4" />
      <rect x="-22" y="-5" width="44" height="10" rx="3" fill={labelInk} opacity="0.35" />
      <circle r="5" fill={INK} />
    </motion.svg>
  );
}

/** Flat equaliser bars; they bounce while `playing` (reduced motion → still). */
export function Equaliser({ bars = 14, width, height, colours, playing }: { bars?: number; width: number; height: number; colours: string[]; playing: boolean }) {
  const w = width / bars;
  return (
    <div style={{ width, height, display: 'flex', alignItems: 'flex-end', gap: w * 0.18 }} aria-hidden>
      {Array.from({ length: bars }, (_, i) => {
        const peaks = [0.35, 0.9, 0.55, 1, 0.45, 0.8].map((p, k) => Math.max(0.12, (p + ((i * 7 + k * 3) % 5) * 0.08) % 1));
        return (
          <motion.div
            key={i}
            animate={playing ? { height: peaks.map((p) => p * height) } : { height: height * 0.12 }}
            transition={playing ? { duration: 0.9 + (i % 4) * 0.13, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' } : { duration: 0.3 }}
            style={{ flex: 1, background: colours[i % colours.length], border: `4px solid ${INK}`, borderBottomWidth: 0 }}
          />
        );
      })}
    </div>
  );
}

/** Host: audio readiness for one game's tracks (placeholder / real / missing, and what the TV decoded). */
export function MediaReadiness({ items, gameId, currentId }: { items: MediaStatusItem[]; gameId: string; currentId: string }) {
  const [open, setOpen] = useState(false);
  const mine = items.filter((i) => i.gameId === gameId);
  const cur = mine.find((i) => i.id === currentId);
  const problems = mine.filter((i) => !i.exists || (i.tv && !i.tv.ok)).length;
  const placeholders = mine.filter((i) => i.placeholder).length;
  return (
    <section className="card stack" data-testid="host-media" style={{ padding: 12 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="label">Audio</span>
        {cur && <MediaBadge item={cur} />}
        <span style={{ fontSize: 13, fontWeight: 700, marginLeft: 'auto' }}>
          {problems ? `⚠ ${problems} problem${problems > 1 ? 's' : ''}` : '✓ all files present'}
          {placeholders ? ` · ${placeholders}/${mine.length} placeholder` : ''}
        </span>
        <button className="btn btn-small btn-ghost" data-testid="host-media-toggle" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'All tracks'}</button>
      </div>
      {open && (
        <div style={{ fontSize: 14 }} data-testid="host-media-list">
          {mine.map((i) => (
            <div key={i.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '3px 0', borderBottom: '1px solid rgba(0,0,0,0.1)' }}>
              <b style={{ width: 52 }}>{i.id}</b>
              <MediaBadge item={i} />
              <span style={{ marginLeft: 'auto', fontSize: 12 }}>{i.src}</span>
            </div>
          ))}
          <p style={{ margin: '6px 0 0', fontSize: 12 }}>“TV ✓” means the TV's browser decoded the file. The TV checks while the game's intro or game is on screen.</p>
        </div>
      )}
    </section>
  );
}

export function MediaBadge({ item }: { item: MediaStatusItem }) {
  const bad = !item.exists || (item.tv && !item.tv.ok);
  const bg = bad ? 'var(--tomato)' : item.placeholder ? 'var(--sunflower)' : 'var(--mint)';
  const what = !item.exists ? 'MISSING' : item.placeholder ? 'PLACEHOLDER' : 'REAL';
  const tv = !item.exists ? '' : item.tv ? (item.tv.ok ? ` · TV ✓ ${item.tv.durationSec?.toFixed(1)}s` : ` · TV ✗ ${item.tv.error ?? ''}`) : ' · TV not checked';
  return (
    <span className="tag" data-testid={`media-badge-${item.id}`} data-state={bad ? 'bad' : item.placeholder ? 'placeholder' : 'real'} style={{ background: bg, color: INK }}>
      {what}
      {tv}
    </span>
  );
}
