/**
 * The Big Fam Quiz of the Year 2026 — the show's own logo (Phase 2.1),
 * drawn natively so it is crisp at any size and can animate: a chunky,
 * extruded "BIG FAM / QUIZ" lock-up with an "of the Year" ribbon and a
 * 2026 starburst. All copy comes from src/config/brand.ts.
 *
 *   <ShowLogo width={1100} />            hero lock-up (TV)
 *   <ShowLogo width={300} animate={false} />  static (phones, host)
 *   <CompactLogo />                       one-line mark for headers
 *
 * Designed on an 880 × 640 box and scaled, so proportions never drift.
 */
import { motion } from 'motion/react';
import type { CSSProperties } from 'react';
import { brand } from '../../config/brand';
import { inkOutline } from '../design/outline';

const INK = '#1a1714';
const CREAM = '#fff4dc';
const SUN = '#ffd23f';
const TOMATO = '#ec3b2f';
const COBALT = '#2443c8';
const GOLD = '#f7c548';

/** Solid 3D extrusion (stacked hard shadows) + ink outline. */
function extrude(depth: number, side: string, outline: number) {
  const layers = Array.from({ length: depth }, (_, i) => `${i + 1}px ${i + 1}px 0 ${side}`);
  return [inkOutline(outline, INK, 0, 16), ...layers, `${depth + 2}px ${depth + 2}px 0 ${INK}`, `${depth + 14}px ${depth + 16}px 0 rgba(0,0,0,0.28)`].join(', ');
}

function Starburst({ size, children, style }: { size: number; children: React.ReactNode; style?: CSSProperties }) {
  const pts = Array.from({ length: 32 }, (_, i) => {
    const r = i % 2 ? 0.8 : 1;
    const a = (i / 32) * Math.PI * 2;
    return `${50 + Math.cos(a) * 48 * r},${50 + Math.sin(a) * 48 * r}`;
  }).join(' ');
  return (
    <div style={{ position: 'absolute', width: size, height: size, ...style }}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: `drop-shadow(10px 12px 0 ${INK})` }} aria-hidden>
        <polygon points={pts} fill={GOLD} stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
        <circle cx={50} cy={50} r={33} fill="none" stroke={INK} strokeWidth={1.6} strokeDasharray="2 3" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{children}</div>
    </div>
  );
}

function Ribbon({ width, height, children, style }: { width: number; height: number; children: React.ReactNode; style?: CSSProperties }) {
  const tail = height * 0.55;
  return (
    <div style={{ position: 'absolute', width, height, ...style }}>
      <svg viewBox={`0 0 ${width} ${height + 24}`} width={width} height={height + 24} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden>
        {/* folded tails */}
        <polygon points={`${-tail},${18} ${tail * 0.9},${18} ${tail * 0.9},${height + 22} ${-tail},${height + 22} ${-tail * 0.55},${(height + 40) / 2}`} fill="#162c8f" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <polygon points={`${width + tail},${18} ${width - tail * 0.9},${18} ${width - tail * 0.9},${height + 22} ${width + tail},${height + 22} ${width + tail * 0.55},${(height + 40) / 2}`} fill="#162c8f" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <rect x={0} y={0} width={width} height={height} fill={COBALT} stroke={INK} strokeWidth={6} />
        <rect x={10} y={8} width={width - 20} height={height - 16} fill="none" stroke={CREAM} strokeWidth={2} strokeDasharray="6 6" opacity={0.7} />
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height, display: 'grid', placeItems: 'center' }}>{children}</div>
    </div>
  );
}

export function ShowLogo({ width = 1000, animate = true, delay = 0, testid = 'show-logo', style }: { width?: number; animate?: boolean; delay?: number; testid?: string; style?: CSSProperties }) {
  const k = width / 880;
  const L = brand.logo;
  const pop = (d: number, from: Record<string, number>) =>
    animate
      ? { initial: { opacity: 0, ...from }, animate: { opacity: 1, x: 0, y: 0, scale: 1, rotate: (from.rest ?? 0) }, transition: { type: 'spring' as const, stiffness: 260, damping: 16, delay: delay + d } }
      : { initial: false as const, animate: { rotate: from.rest ?? 0 } };
  return (
    <div data-testid={testid} role="img" aria-label={brand.showName} style={{ position: 'relative', width, height: 640 * k, ...style }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 880, height: 640, transform: `scale(${k})`, transformOrigin: '0 0' }}>
        {/* THE */}
        <motion.div {...pop(0, { y: -80, rest: -6 })} className="display" style={{ position: 'absolute', left: 34, top: 6, background: TOMATO, color: CREAM, border: `6px solid ${INK}`, borderRadius: 40, padding: '0 26px 6px', fontSize: 64, lineHeight: 1.1, textTransform: 'uppercase', boxShadow: `8px 8px 0 ${INK}`, textShadow: inkOutline(2.5, INK, 0, 12) }}>
          {L.kicker}
        </motion.div>
        {/* BIG FAM */}
        <motion.div {...pop(0.12, { x: -260, rest: -3 })} className="display" style={{ position: 'absolute', left: 30, top: 60, fontSize: 236, lineHeight: 0.9, letterSpacing: '-0.01em', color: SUN, textTransform: 'uppercase', whiteSpace: 'nowrap', textShadow: extrude(16, '#c7801b', 7) }}>
          {L.top}
        </motion.div>
        {/* QUIZ */}
        <motion.div {...pop(0.3, { y: 220, scale: 0.6, rest: -3 })} className="display" style={{ position: 'absolute', left: 40, top: 250, fontSize: 330, lineHeight: 0.84, letterSpacing: '-0.015em', color: TOMATO, textTransform: 'uppercase', whiteSpace: 'nowrap', textShadow: extrude(20, '#8f1d16', 8) }}>
          {L.main}
        </motion.div>
        {/* of the Year ribbon */}
        <motion.div {...pop(0.55, { x: 300, rest: -3 })} style={{ position: 'absolute', left: 120, top: 528 }}>
          <Ribbon width={560} height={92}>
            <span className="serif" style={{ fontSize: 66, color: CREAM, fontStyle: 'italic', whiteSpace: 'nowrap', textShadow: `3px 3px 0 ${INK}` }}>{L.ribbon}</span>
          </Ribbon>
        </motion.div>
        {/* 2026 starburst */}
        <motion.div {...pop(0.75, { scale: 0, rest: 12 })} style={{ position: 'absolute', left: 588, top: 272, width: 250, height: 250 }}>
          <Starburst size={250}>
            <span className="display" style={{ fontSize: 78, color: INK, lineHeight: 1, letterSpacing: '-0.02em', transform: 'rotate(-4deg)' }}>{L.year}</span>
          </Starburst>
        </motion.div>
        {/* sparkles */}
        {[
          [800, 120, 54],
          [690, 22, 34],
          [8, 470, 40],
        ].map(([x, y, s], i) => (
          <motion.svg
            key={i}
            viewBox="0 0 40 40"
            width={s}
            height={s}
            aria-hidden
            style={{ position: 'absolute', left: x, top: y, overflow: 'visible' }}
            initial={animate ? { scale: 0, rotate: -90 } : false}
            animate={animate ? { scale: [0, 1.2, 1], rotate: 0 } : undefined}
            transition={{ delay: delay + 0.9 + i * 0.12, duration: 0.6 }}
          >
            <path d="M20 0 L25 15 L40 20 L25 25 L20 40 L15 25 L0 20 L15 15 Z" fill={CREAM} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          </motion.svg>
        ))}
      </div>
    </div>
  );
}

/** One-line mark for headers: "BIG FAM QUIZ" + a tiny 26 badge. */
export function CompactLogo({ size = 26, light = false, testid }: { size?: number; light?: boolean; testid?: string }) {
  return (
    <span data-testid={testid} aria-label={brand.showName} style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3, whiteSpace: 'nowrap' }}>
      <span className="display" style={{ fontSize: size, lineHeight: 1, textTransform: 'uppercase', color: light ? SUN : INK, textShadow: light ? inkOutline(size / 14, INK, size / 10, 12) : `${size / 12}px ${size / 12}px 0 ${TOMATO}` }}>
        {brand.logo.top} <span style={{ color: TOMATO, textShadow: light ? inkOutline(size / 14, INK, size / 10, 12) : `${size / 12}px ${size / 12}px 0 ${INK}` }}>{brand.logo.main}</span>
      </span>
      <span className="display" style={{ fontSize: size * 0.55, lineHeight: 1, background: GOLD, color: INK, border: `${Math.max(2, size / 12)}px solid ${INK}`, borderRadius: 999, padding: `${size * 0.08}px ${size * 0.22}px`, transform: 'rotate(8deg)' }}>
        {brand.logo.year.slice(-2)}
      </span>
    </span>
  );
}
