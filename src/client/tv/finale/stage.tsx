/**
 * Shared cinematic pieces for the closing ceremony (12 Dec): the black-and-gold
 * championship stage, volumetric beams, gold-framed portraits on plinths,
 * odometer counters, medals and flashes. Pure presentation.
 */
import { motion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';
import { colourById } from '../../../shared/palette';
import { Portrait } from '../../components/Portrait';
import { INK, full } from '../kit';

export const METAL = {
  gold: 'linear-gradient(135deg, #fff6d0 0%, #f7cd68 22%, #a67c1a 48%, #ffe9a3 66%, #c99a2e 84%, #7a5a10 100%)',
  silver: 'linear-gradient(135deg, #ffffff 0%, #d9dde6 24%, #8a8f9c 50%, #f4f6fa 68%, #a9aebb 86%, #6c7180 100%)',
  bronze: 'linear-gradient(135deg, #ffe0c2 0%, #e0a070 24%, #8a4f22 50%, #f2b98a 68%, #b06a33 86%, #5c3214 100%)',
};
export type Metal = keyof typeof METAL;
export const METAL_TEXT: Record<Metal, string> = {
  gold: 'linear-gradient(180deg, #fff6d0 0%, #f7cd68 38%, #b8860b 52%, #ffe9a3 70%, #c99a2e 100%)',
  silver: 'linear-gradient(180deg, #ffffff 0%, #e4e7ee 38%, #8d93a1 52%, #f3f5f9 70%, #a5aab6 100%)',
  bronze: 'linear-gradient(180deg, #ffe6cc 0%, #e8a874 38%, #94511f 52%, #f5c296 70%, #b87035 100%)',
};
/** Solid metal tones (for text inside composited layers, where gradient-clipped text can fail). */
export const METAL_SOLID: Record<Metal, string> = { gold: '#f7cd68', silver: '#e4e7ee', bronze: '#eaa36c' };
export const METAL_GLOW: Record<Metal, string> = { gold: 'rgba(247,205,104,', silver: 'rgba(220,228,245,', bronze: 'rgba(232,150,90,' };

export const metalText = (size: number, metal: Metal = 'gold', glow = 0.35): CSSProperties => ({
  fontSize: size,
  lineHeight: 0.9,
  background: METAL_TEXT[metal],
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  filter: `drop-shadow(0 ${Math.max(2, size / 40)}px 0 rgba(30,20,4,0.9)) drop-shadow(0 0 ${Math.round(size / 5)}px ${METAL_GLOW[metal]}${glow}))`,
  textTransform: 'uppercase',
});

/** The championship room: black, a warm haze, a reflective floor and a vignette. */
export function GoldRoom({ glow = 0.18, floor = true, tint = 'gold', children, style }: { glow?: number; floor?: boolean; tint?: Metal; children?: ReactNode; style?: CSSProperties }) {
  const g = METAL_GLOW[tint];
  return (
    <div style={{ ...full, background: '#030201', ...style }}>
      <div aria-hidden style={{ ...full, background: `radial-gradient(ellipse 70% 55% at 50% 38%, ${g}${glow}), transparent 70%)` }} />
      {floor && <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, background: `linear-gradient(180deg, transparent, ${g}0.07) 40%, rgba(0,0,0,0.6))`, borderTop: `1px solid ${g}0.25)` }} />}
      {children}
      <div aria-hidden style={{ ...full, pointerEvents: 'none', background: 'radial-gradient(ellipse 85% 75% at 50% 50%, transparent 55%, rgba(0,0,0,0.85) 100%)' }} />
    </div>
  );
}

/** A volumetric light shaft from above (angle in degrees, 0 = straight down). */
export function Beam({ x, angle = 0, width = 360, opacity = 0.5, colour = 'rgba(255,226,150,0.55)', height = 1500, top = -180, blur = 10, style }: { x: number; angle?: number; width?: number; opacity?: number; colour?: string; height?: number; top?: number; blur?: number; style?: CSSProperties }) {
  return (
    <div
      aria-hidden
      style={{ position: 'absolute', left: x - width / 2, top, width, height, transformOrigin: '50% 0%', transform: `rotate(${angle}deg)`, opacity, background: `linear-gradient(180deg, ${colour}, rgba(255,226,150,0) 85%)`, clipPath: 'polygon(45% 0, 55% 0, 100% 100%, 0 100%)', filter: `blur(${blur}px)`, mixBlendMode: 'screen', pointerEvents: 'none', ...style }}
    />
  );
}

/** A pool of light on the floor. */
export function Pool({ x, y, w = 520, h = 120, opacity = 0.6, colour = 'rgba(255,230,160,0.6)' }: { x: number; y: number; w?: number; h?: number; opacity?: number; colour?: string }) {
  return <div aria-hidden style={{ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: '50%', opacity, background: `radial-gradient(ellipse, ${colour}, transparent 70%)`, filter: 'blur(4px)', pointerEvents: 'none' }} />;
}

/** Portrait in a bevelled metal frame with an engraved name bar. */
export function FramedPortrait({ person, size = 320, metal = 'gold', dim = 0, name = true, testid, nameSize }: { person: { name: string; colour: string; portrait: string | null }; size?: number; metal?: Metal; dim?: number; name?: boolean; testid?: string; nameSize?: number }) {
  const hex = colourById(person.colour).hex;
  const pad = Math.max(8, size * 0.045);
  return (
    <div data-testid={testid} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', filter: dim ? `brightness(${1 - dim}) saturate(${1 - dim * 0.7})` : undefined, transition: 'filter 0.12s' }}>
      <div style={{ padding: pad, background: METAL[metal], border: `${Math.max(4, size * 0.018)}px solid #120c02`, boxShadow: `0 0 ${size * 0.25}px ${METAL_GLOW[metal]}0.35), 0 ${size * 0.06}px 0 #000` }}>
        <div style={{ position: 'relative', border: `${Math.max(3, size * 0.012)}px solid ${hex}` }}>
          <Portrait src={person.portrait} name={person.name} colour={person.colour} size={size} shape="square" border={0} shadow={false} />
          <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, rgba(255,255,255,0.18), transparent 35%, transparent 70%, rgba(0,0,0,0.25))' }} />
        </div>
      </div>
      {name && (
        <div className="display" style={{ marginTop: size * 0.05, padding: `${size * 0.012}px ${size * 0.08}px ${size * 0.025}px`, background: '#0c0905', border: `3px solid ${METAL_GLOW[metal]}0.7)`, fontSize: nameSize ?? Math.max(34, size * 0.17), lineHeight: 0.95, textTransform: 'uppercase', color: METAL_SOLID[metal], textShadow: `0 2px 0 rgba(30,20,4,0.9), 0 0 18px ${METAL_GLOW[metal]}0.45)`, whiteSpace: 'nowrap' }}>
          {person.name}
        </div>
      )}
    </div>
  );
}

/** A monolithic plinth (equal for everyone until a place is known). */
export function Plinth({ width = 360, height = 220, metal, label, style }: { width?: number; height?: number; metal?: Metal; label?: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ width, height, position: 'relative', background: metal ? METAL[metal] : 'linear-gradient(180deg, #1d1a14, #0b0906)', border: `4px solid ${metal ? '#120c02' : 'rgba(247,205,104,0.35)'}`, borderBottom: 0, boxShadow: metal ? `0 0 80px ${METAL_GLOW[metal]}0.35)` : 'inset 0 1px 0 rgba(255,236,190,0.25)', display: 'grid', placeItems: 'center', ...style }}>
      <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 10, background: metal ? 'rgba(255,255,255,0.45)' : 'rgba(247,205,104,0.28)' }} />
      {label}
    </div>
  );
}

const digitMetal = (metal: Metal): CSSProperties => ({ background: METAL_TEXT[metal], WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' });

/** A rolling odometer: each digit column spins into place (staggered, heavier digits first). */
export function Odometer({ value, size = 300, colour, metal, duration = 1.6, delay = 0, testid }: { value: string; size?: number; colour?: string; metal?: Metal; duration?: number; delay?: number; testid?: string }) {
  const chars = value.split('');
  const h = size * 1.0;
  return (
    <div data-testid={testid} aria-label={value} className="display" style={{ display: 'inline-flex', lineHeight: `${h}px`, height: h, overflow: 'hidden', fontSize: size, color: colour ?? '#fff', filter: metal ? `drop-shadow(0 ${size / 40}px 0 rgba(30,20,4,0.9)) drop-shadow(0 0 ${size / 6}px ${METAL_GLOW[metal]}0.35))` : undefined }}>
      {chars.map((ch, i) => {
        const d = Number(ch);
        if (!/\d/.test(ch)) return <span key={i} style={metal ? { ...digitMetal(metal), lineHeight: `${h}px` } : undefined}>{ch}</span>;
        const loops = 2 + (chars.length - i);
        const stops = loops * 10 + d;
        return (
          <span key={i} style={{ display: 'inline-block', height: h, overflow: 'hidden' }}>
            <motion.span initial={{ y: 0 }} animate={{ y: -stops * h }} transition={{ duration, delay: delay + i * 0.08, ease: [0.15, 0.85, 0.25, 1] }} style={{ display: 'flex', flexDirection: 'column' }}>
              {Array.from({ length: stops + 1 }, (_, k) => (
                <span key={k} style={{ height: h, display: 'block', ...(metal ? digitMetal(metal) : {}), lineHeight: `${h}px` }}>{k % 10}</span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </div>
  );
}

/** A medal on a ribbon (bronze / silver / gold), spinning on its axis. */
export function Medal({ metal, size = 220, label, spin = true }: { metal: Metal; size?: number; label?: string; spin?: boolean }) {
  const ribbon = metal === 'gold' ? ['#b0001e', '#2f4fd8'] : metal === 'silver' ? ['#2f4fd8', '#f5ecd7'] : ['#7a1f1f', '#d47a3a'];
  return (
    <div style={{ position: 'relative', width: size, height: size * 1.45, perspective: 800 }} aria-hidden>
      <div style={{ position: 'absolute', left: size * 0.22, top: 0, width: size * 0.26, height: size * 0.62, background: ribbon[0], transform: 'skewX(14deg)', border: `3px solid ${INK}` }} />
      <div style={{ position: 'absolute', right: size * 0.22, top: 0, width: size * 0.26, height: size * 0.62, background: ribbon[1], transform: 'skewX(-14deg)', border: `3px solid ${INK}` }} />
      <motion.div animate={spin ? { rotateY: [0, 360] } : undefined} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', left: 0, top: size * 0.45, width: size, height: size, borderRadius: '50%', background: METAL[metal], border: `${size * 0.03}px solid #1a1004`, boxShadow: `0 0 ${size * 0.4}px ${METAL_GLOW[metal]}0.55), inset 0 0 0 ${size * 0.07}px rgba(255,255,255,0.18)`, display: 'grid', placeItems: 'center' }}>
        <span className="display" style={{ fontSize: size * 0.42, color: 'rgba(40,24,4,0.78)', textShadow: '0 2px 0 rgba(255,255,255,0.35)' }}>{label ?? (metal === 'gold' ? '1' : metal === 'silver' ? '2' : '3')}</span>
      </motion.div>
    </div>
  );
}

/** A full-screen flash (white → metal tint) at a moment, keyed so it plays once. */
export function Flash({ id, metal = 'gold', duration = 0.9 }: { id: string | number; metal?: Metal; duration?: number }) {
  return <motion.div key={id} aria-hidden initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration, ease: 'easeOut' }} style={{ ...full, zIndex: 60, pointerEvents: 'none', background: `radial-gradient(circle at 50% 45%, #ffffff 0%, ${METAL_GLOW[metal]}0.95) 45%, ${METAL_GLOW[metal]}0.6) 100%)` }} />;
}

/** A light ring expanding from a point (shockwave). */
export function Shockwave({ id, x, y, colour = 'rgba(255,230,160,0.9)', size = 2400, duration = 1.2 }: { id: string | number; x: number; y: number; colour?: string; size?: number; duration?: number }) {
  return <motion.div key={id} aria-hidden initial={{ scale: 0, opacity: 1 }} animate={{ scale: 1, opacity: 0 }} transition={{ duration, ease: 'easeOut' }} style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: '50%', border: `14px solid ${colour}`, boxShadow: `0 0 80px ${colour}`, pointerEvents: 'none', zIndex: 50 }} />;
}

/** 0..1 eased progress of `t` between a and b. */
export const prog = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / Math.max(0.0001, b - a)));
export const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** Decaying pulse (1 at a beat, fading over `len` s) from the most recent beat before t. */
export function beatPulse(t: number, beats: number[], len = 0.7): { k: number; index: number } {
  let index = -1;
  for (let i = 0; i < beats.length; i++) if (beats[i] <= t) index = i;
  if (index < 0) return { k: 0, index };
  const since = t - beats[index];
  return { k: Math.max(0, 1 - since / len), index };
}
