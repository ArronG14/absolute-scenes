/**
 * TV production kit: the shared building blocks of the Phase 2 broadcast
 * look (bold British Saturday-night telly): outlined condensed type, rotating
 * sunbursts, stage spotlights, marquee bulbs, rubber stamps and nameplates.
 * Everything is designed at 1920×1080 inside <Stage>.
 */
import { motion } from 'motion/react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { colourOfId, Portrait } from '../components/Portrait';

export const INK = '#1a1714';
export const CREAM = '#f5ecd7';
export const PAPER = '#fffaf0';
export const YELLOW = '#f5b700';
export const RED = '#e23b2e';
export const COBALT = '#2f4fd8';
export const PINK = '#ff4f8b';
export const MINT = '#36c28a';
export const GOLD = '#f7cd68';
export const PURPLE = '#4b1d7a';
export const NAVY = '#14214a';

/**
 * Host experience amendment (10 Dec): a held announcement plays its entrance (alarms, flashes, pulses) once, then
 * SETTLES into a still final frame for as long as the Host keeps it up — nothing keeps looping. Reconnect-safe:
 * measured from the server's shownAt, so a TV that rejoins a long-held moment shows it settled straight away.
 */
export function useSettled(shownAt: number | null | undefined, serverNow: number, ms = 4500): boolean {
  const left = shownAt == null ? 0 : ms - (serverNow - shownAt);
  const [settled, setSettled] = useState(left <= 0);
  useEffect(() => {
    if (left <= 0) return setSettled(true);
    const t = setTimeout(() => setSettled(true), left);
    return () => clearTimeout(t);
  }, [shownAt]); // eslint-disable-line react-hooks/exhaustive-deps
  return settled;
}

export const full: CSSProperties = { position: 'absolute', inset: 0, overflow: 'hidden' };

/** Big outlined display type. */
export function Big({ children, size = 160, colour = '#fff', outline = INK, rotate = 0, testid, style, from = 'slam', delay = 0 }: { children: ReactNode; size?: number; colour?: string; outline?: string; rotate?: number; testid?: string; style?: CSSProperties; from?: 'slam' | 'rise' | 'none'; delay?: number }) {
  const initial = from === 'slam' ? { scale: 2.6, rotate: rotate * 4 - 8, opacity: 0 } : from === 'rise' ? { y: 80, opacity: 0, rotate } : false;
  return (
    <motion.div
      data-testid={testid}
      initial={initial}
      animate={{ scale: 1, rotate, opacity: 1, y: 0 }}
      transition={{ ...(from === 'slam' ? spring.slam : spring.soft), delay }}
      className="display"
      style={{ fontSize: size, lineHeight: 0.86, textTransform: 'uppercase', color: colour, textShadow: inkOutline(Math.max(3, size / 28), outline, size / 13, 24), textAlign: 'center', ...style }}
    >
      {children}
    </motion.div>
  );
}

/** A slowly rotating flat sunburst behind a moment. */
export function Sunburst({ colour = 'rgba(255,255,255,0.12)', rays = 24, speed = 60, size = 3000, style }: { colour?: string; rays?: number; speed?: number; size?: number; style?: CSSProperties }) {
  const paths = Array.from({ length: rays }, (_, i) => {
    const a0 = (i / rays) * Math.PI * 2;
    const a1 = ((i + 0.5) / rays) * Math.PI * 2;
    return `M0 0 L${Math.cos(a0) * 100} ${Math.sin(a0) * 100} L${Math.cos(a1) * 100} ${Math.sin(a1) * 100} Z`;
  });
  return (
    <motion.svg aria-hidden viewBox="-100 -100 200 200" width={size} height={size} animate={{ rotate: 360 }} transition={{ duration: speed, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -size / 2, marginTop: -size / 2, ...style }}>
      {paths.map((d, i) => (
        <path key={i} d={d} fill={colour} />
      ))}
    </motion.svg>
  );
}

/** Theatre spotlight cones sweeping from the top. */
export function Spotlights({ count = 4, colour = 'rgba(255,240,200,0.16)', sweep = 14, style }: { count?: number; colour?: string; sweep?: number; style?: CSSProperties }) {
  return (
    <div aria-hidden style={{ ...full, pointerEvents: 'none', ...style }}>
      {Array.from({ length: count }, (_, i) => {
        const x = ((i + 0.5) / count) * 1920;
        return (
          <motion.div
            key={i}
            animate={{ rotate: [(i % 2 ? -1 : 1) * sweep, (i % 2 ? 1 : -1) * sweep, (i % 2 ? -1 : 1) * sweep] }}
            transition={{ duration: 7 + i, repeat: Infinity, ease: 'easeInOut' }}
            style={{ position: 'absolute', left: x - 260, top: -120, width: 520, height: 1400, transformOrigin: '50% 0%', background: `linear-gradient(180deg, ${colour}, transparent 85%)`, clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)', filter: 'blur(6px)' }}
          />
        );
      })}
    </div>
  );
}

/** A row of chasing marquee bulbs. */
export function Bulbs({ n = 30, vertical = false, length = 1920, colour = '#ffe08a', style }: { n?: number; vertical?: boolean; length?: number; colour?: string; style?: CSSProperties }) {
  return (
    <div aria-hidden style={{ position: 'absolute', display: 'flex', flexDirection: vertical ? 'column' : 'row', justifyContent: 'space-between', ...(vertical ? { height: length } : { width: length }), ...style }}>
      {Array.from({ length: n }, (_, i) => (
        <motion.span key={i} animate={{ opacity: [0.35, 1, 0.35] }} transition={{ duration: 1, repeat: Infinity, delay: (i % 3) * 0.33 }} style={{ width: 22, height: 22, borderRadius: '50%', background: colour, boxShadow: `0 0 18px ${colour}`, border: `3px solid ${INK}` }} />
      ))}
    </div>
  );
}

/** A rubber stamp that slams on. */
export function Stamp({ children, colour = RED, size = 180, rotate = -14, delay = 0, testid, style }: { children: ReactNode; colour?: string; size?: number; rotate?: number; delay?: number; testid?: string; style?: CSSProperties }) {
  return (
    <motion.div
      data-testid={testid}
      initial={{ scale: 3.2, rotate: rotate - 25, opacity: 0 }}
      animate={{ scale: 1, rotate, opacity: 1 }}
      transition={{ ...spring.slam, delay }}
      className="display"
      style={{ display: 'inline-block', color: colour, border: `${size / 14}px solid ${colour}`, borderRadius: size / 10, padding: `${size * 0.02}px ${size * 0.18}px ${size * 0.08}px`, fontSize: size, lineHeight: 1, textTransform: 'uppercase', background: 'rgba(255,255,255,0.06)', ...style }}
    >
      {children}
    </motion.div>
  );
}

/** Contestant nameplate in their colour. */
export function NamePlate({ name, colour, size = 100, delay = 0.2, testid, rotate = -2 }: { name: string; colour: string; size?: number; delay?: number; testid?: string; rotate?: number }) {
  const c = colourOfId(colour);
  return (
    <motion.span
      data-testid={testid}
      initial={{ y: 120, opacity: 0, rotate: rotate - 6 }}
      animate={{ y: 0, opacity: 1, rotate }}
      transition={{ ...spring.pop, delay }}
      className="display"
      style={{ display: 'inline-block', background: c.hex, color: c.ink, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '4px 40px 12px', fontSize: size, textTransform: 'uppercase', lineHeight: 1, whiteSpace: 'nowrap' }}
    >
      {name}
    </motion.span>
  );
}

/** Portrait + nameplate, the standard "this person" block. */
export function PersonBlock({ name, colour, portrait, size = 300, plate = 90, delay = 0, shape = 'circle', testid }: { name: string; colour: string; portrait: string | null; size?: number; plate?: number; delay?: number; shape?: 'circle' | 'square' | 'mugshot'; testid?: string }) {
  return (
    <div data-testid={testid} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
      <motion.div initial={{ scale: 0, rotate: -15 }} animate={{ scale: 1, rotate: shape === 'mugshot' ? 0 : -3 }} transition={{ ...spring.pop, delay }}>
        <Portrait src={portrait} name={name} colour={colour} size={size} shape={shape} />
      </motion.div>
      <NamePlate name={name} colour={colour} size={plate} delay={delay + 0.2} />
    </div>
  );
}

/** Diagonal hazard stripes. */
export const Stripes = ({ a, b, w = 70, opacity = 1, animate = false }: { a: string; b: string; w?: number; opacity?: number; animate?: boolean }) => (
  <motion.div
    aria-hidden
    animate={animate ? { backgroundPositionX: ['0px', `${w * 2 * 1.414}px`] } : undefined}
    transition={animate ? { duration: 1, repeat: Infinity, ease: 'linear' } : undefined}
    style={{ position: 'absolute', inset: 0, opacity, background: `repeating-linear-gradient(-45deg, ${a} 0 ${w}px, ${b} ${w}px ${w * 2}px)` }}
  />
);

/** Halftone dot texture overlay. */
export const Halftone = ({ colour = 'rgba(26,23,20,0.12)', size = 16, style }: { colour?: string; size?: number; style?: CSSProperties }) => (
  <div aria-hidden style={{ ...full, backgroundImage: `radial-gradient(${colour} 22%, transparent 24%)`, backgroundSize: `${size}px ${size}px`, pointerEvents: 'none', ...style }} />
);
