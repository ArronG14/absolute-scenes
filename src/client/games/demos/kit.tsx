/**
 * Building blocks for the native animated gameplay demonstrations (Phase 2
 * §3): mock phones with taps, a mini TV, buzzers, score pops, ticks and
 * crosses. Demos use dummy content only and never touch game state; each
 * step re-mounts (key = the host's demoAt) so "replay" simply restarts it.
 */
import { motion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';
import { colourOfId } from '../../components/Portrait';
import { spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';

export const INK = '#1a1714';
export const CREAM = '#f5ecd7';

export interface DemoPerson {
  name: string;
  colour: string;
}

export interface DemoProps {
  people: DemoPerson[];
}

export interface DemoStep {
  caption: ReactNode;
  Scene: (p: DemoProps) => ReactNode;
}

export interface GameDemo {
  /** Emoji/glyph motif for the title sequence. */
  motif: string;
  tagline: string;
  steps: DemoStep[];
}

/** A contestant phone in their colour. `children` is the screen. */
export function MockPhone({ person, children, x, y, scale = 1, delay = 0, rotate = 0, testid }: { person: DemoPerson; children?: ReactNode; x: number; y: number; scale?: number; delay?: number; rotate?: number; testid?: string }) {
  const c = colourOfId(person.colour);
  return (
    <motion.div
      data-testid={testid}
      initial={{ y: 400, opacity: 0, rotate: rotate - 8 }}
      animate={{ y: 0, opacity: 1, rotate }}
      transition={{ ...spring.soft, delay }}
      style={{ position: 'absolute', left: x, top: y, width: 300, height: 560, transform: `scale(${scale})`, transformOrigin: 'top left' }}
    >
      <div style={{ position: 'absolute', inset: 0, background: INK, borderRadius: 46, boxShadow: `14px 14px 0 rgba(0,0,0,0.35)` }} />
      <div style={{ position: 'absolute', left: 14, top: 14, right: 14, bottom: 14, borderRadius: 34, background: c.hex, color: c.ink, overflow: 'hidden' }}>
        <div className="display" style={{ padding: '18px 22px 6px', fontSize: 26, textTransform: 'uppercase', borderBottom: `3px solid rgba(0,0,0,0.2)` }}>{person.name}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 62, bottom: 0 }}>{children}</div>
      </div>
      <div style={{ position: 'absolute', left: 115, top: 22, width: 70, height: 10, borderRadius: 6, background: '#000' }} />
    </motion.div>
  );
}

/** A finger tap: travels in, presses (ripple), leaves. Coordinates relative to the parent. */
export function Tap({ x, y, delay = 0, hold = 0.25 }: { x: number; y: number; delay?: number; hold?: number }) {
  return (
    <>
      <motion.div
        aria-hidden
        initial={{ x: x + 160, y: y + 260, opacity: 0 }}
        animate={{ x: [x + 160, x, x, x + 120], y: [y + 260, y, y, y + 220], opacity: [0, 1, 1, 0], scale: [1, 1, 0.85, 1] }}
        transition={{ duration: 1.2 + hold, delay, times: [0, 0.4, 0.4 + hold / (1.2 + hold), 1] }}
        style={{ position: 'absolute', left: 0, top: 0, fontSize: 90, zIndex: 20, filter: 'drop-shadow(4px 6px 0 rgba(0,0,0,0.35))' }}
      >
        👆
      </motion.div>
      <motion.div
        aria-hidden
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1.8], opacity: [0.9, 0] }}
        transition={{ duration: 0.6, delay: delay + 0.48 }}
        style={{ position: 'absolute', left: x + 5, top: y - 10, width: 70, height: 70, marginLeft: -35, marginTop: -35, borderRadius: '50%', border: `6px solid ${INK}`, zIndex: 19 }}
      />
    </>
  );
}

/** Big round buzzer for a phone screen. */
export function Buzzer({ pressedAt, label = 'BUZZ' }: { pressedAt?: number; label?: string }) {
  return (
    <motion.div
      animate={pressedAt !== undefined ? { scale: [1, 0.85, 1.08, 1] } : undefined}
      transition={{ delay: pressedAt, duration: 0.45 }}
      className="display"
      style={{ position: 'absolute', left: 36, top: 120, width: 200, height: 200, borderRadius: '50%', background: '#e23b2e', color: '#fff', border: `8px solid ${INK}`, boxShadow: `0 12px 0 ${INK}`, display: 'grid', placeItems: 'center', fontSize: 54 }}
    >
      {label}
    </motion.div>
  );
}

/** A chunky phone button. */
export function PhoneBtn({ children, y, selectedAt, colour = CREAM, h = 70, testid }: { children: ReactNode; y: number; selectedAt?: number; colour?: string; h?: number; testid?: string }) {
  return (
    <motion.div
      data-testid={testid}
      initial={{ background: colour }}
      animate={selectedAt !== undefined ? { background: [colour, colour, INK], color: [INK, INK, CREAM], scale: [1, 0.94, 1] } : undefined}
      transition={{ delay: selectedAt, duration: 0.3 }}
      className="display"
      style={{ position: 'absolute', left: 20, right: 20, top: y, height: h, border: `5px solid ${INK}`, borderRadius: 14, display: 'grid', placeItems: 'center', fontSize: 30, color: INK, textTransform: 'uppercase' }}
    >
      {children}
    </motion.div>
  );
}

/** A floating +N / −N points pop. */
export function PointsPop({ value, x, y, delay = 0, size = 90 }: { value: number; x: number; y: number; delay?: number; size?: number }) {
  const good = value >= 0;
  return (
    <motion.div
      initial={{ scale: 0, y: 30, opacity: 0 }}
      animate={{ scale: [0, 1.3, 1], y: 0, opacity: 1 }}
      transition={{ delay, duration: 0.5 }}
      className="display"
      style={{ position: 'absolute', left: x, top: y, fontSize: size, color: good ? '#36c28a' : '#e23b2e', textShadow: inkOutline(size / 20, INK, size / 10, 20), zIndex: 15, whiteSpace: 'nowrap' }}
    >
      {good ? '+' : '−'}
      {Math.abs(value)}
    </motion.div>
  );
}

export function Mark({ ok, x, y, delay = 0, size = 90, inline = false }: { ok: boolean; x: number; y: number; delay?: number; size?: number; inline?: boolean }) {
  return (
    <motion.div
      initial={{ scale: 0, rotate: -30 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ ...spring.pop, delay }}
      className="display"
      style={{ position: inline ? 'relative' : 'absolute', left: inline ? undefined : x, top: inline ? undefined : y, width: size, height: size, borderRadius: '50%', background: ok ? '#36c28a' : '#e23b2e', color: '#fff', border: `6px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: size * 0.6, zIndex: 16 }}
    >
      {ok ? '✓' : '✗'}
    </motion.div>
  );
}

/** A small "the telly" panel for what the TV would show during play. */
export function MiniTv({ x, y, w = 760, h = 430, children, bg = CREAM, delay = 0 }: { x: number; y: number; w?: number; h?: number; children?: ReactNode; bg?: string; delay?: number }) {
  return (
    <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring.soft, delay }} style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
      <div style={{ position: 'absolute', inset: 0, background: INK, borderRadius: 18, boxShadow: '16px 16px 0 rgba(0,0,0,0.35)' }} />
      <div style={{ position: 'absolute', inset: 14, borderRadius: 8, background: bg, overflow: 'hidden' }}>{children}</div>
      <div style={{ position: 'absolute', left: w / 2 - 70, bottom: -34, width: 140, height: 34, background: INK }} />
    </motion.div>
  );
}

/** Reveals children after a delay (no exit). */
export function After({ delay, children, style }: { delay: number; children: ReactNode; style?: CSSProperties }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay, duration: 0.2 }} style={{ position: 'absolute', inset: 0, ...style }}>
      {children}
    </motion.div>
  );
}

/** Text that types itself. */
export function Typewriter({ text, delay = 0, cps = 12, style }: { text: string; delay?: number; cps?: number; style?: CSSProperties }) {
  return (
    <span style={style}>
      {text.split('').map((ch, i) => (
        <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + i / cps, duration: 0.01 }}>
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

export const fallbackPeople = (people: DemoPerson[]): DemoPerson[] => {
  const base = people.length >= 3 ? people : [...people, { name: 'Player 1', colour: 'tomato' }, { name: 'Player 2', colour: 'cobalt' }, { name: 'Player 3', colour: 'mint' }];
  return base.slice(0, 3);
};
