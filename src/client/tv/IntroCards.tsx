/**
 * Phase 2.1 flagship: four bespoke, dimensional introduction cards — one art
 * direction per two-word theme (not one template with swapped colours).
 *
 *   Alise  · Expensive Chaos  — black-lacquer luxury: gilded frame, crown,
 *            swing price tag, flying banknotes/cards/receipts, gold rays.
 *   Keisha · Organised Mess   — a corkboard planner: pinned polaroid, colour-
 *            coded folders (TO DO → PANIC), label-maker name, subway sign.
 *   Keira  · Barely Surviving — twilight sea: life ring, plasters, 1 % battery,
 *            caution tape, a Heathrow plane towing HOUNSLOW, a daydream cloud.
 *   Arron  · Calculated Chaos — the grandest: blueprint drafting table,
 *            precision bezel, gears, 3D trophy + crown, engineering title block.
 *
 * Full 1920×1080 compositions built from layered DOM/SVG planes in CSS 3D
 * (perspective + translateZ for real parallax depth) with metallic/material
 * gradients and hard ink outlines, plus small three.js objects (Glossy3D,
 * which simply disappears without WebGL — the card never depends on it).
 * Everything settles into a still composition for the live speech; the
 * bottom band stays clear for the "please continue" reminder.
 *
 * `fresh` = mounted at the live reveal cue (animate in); otherwise the card
 * appears already settled (TV reconnect, replay of a held card).
 */
import { motion, type Transition } from 'motion/react';
import { memo, type CSSProperties, type ReactNode } from 'react';
import { brand } from '../../config/brand';
import type { CeremonyPerson } from '../../shared/types';
import { Glossy3D } from '../components/Glossy3D';
import { Portrait, colourOfId } from '../components/Portrait';
import { inkOutline } from '../design/outline';

const INK = '#1a1714';
const CREAM = '#fff4dc';
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export interface CardProps {
  p: CeremonyPerson;
  fresh: boolean;
}

// ---------------------------------------------------------------- shared helpers

/** Largest font size (px) that fits `text` in `width` for a display face (approximate advance). */
export const fitSize = (text: string, width: number, max: number, perChar = 0.56) => Math.max(40, Math.min(max, Math.floor(width / Math.max(1, text.length * perChar))));

/**
 * Production acceptance, 10 Dec: the card names who is being introduced (their actual name, the hero type the
 * narration lands on) AND the nickname the show calls them from now on — each card gives the nickname its own
 * bespoke piece (gilt plaque, HELLO sticker, boarding pass). No nickname chosen = the card as before.
 */
export const heroName = (p: CeremonyPerson) => (p.actualName || p.name).trim();
export const nicknameOf = (p: CeremonyPerson): string | null => {
  if (p.isHost || !p.actualName) return null;
  const n = p.name.trim();
  return n && n.toLowerCase() !== p.actualName.trim().toLowerCase() ? n : null;
};

const extrude = (depth: number, side: string, outline: number) =>
  [inkOutline(outline, INK, 0, 16), ...Array.from({ length: depth }, (_, i) => `${i + 1}px ${i + 1}px 0 ${side}`), `${depth + 2}px ${depth + 2}px 0 ${INK}`].join(', ');

/** Metallic display type: an extruded solid layer with a gradient face on top. */
export function MetalText({ children, size, face, side, depth = 10, outline = 6, style, testid, align = 'left' }: { children: string; size: number; face: string; side: string; depth?: number; outline?: number; style?: CSSProperties; testid?: string; align?: 'left' | 'center' }) {
  const common: CSSProperties = { fontSize: size, lineHeight: 0.92, whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: '-0.01em', textAlign: align };
  return (
    <div data-testid={testid} style={{ position: 'relative', ...style }}>
      <div aria-hidden className="display" style={{ ...common, color: side, textShadow: extrude(depth, side, outline) }}>{children}</div>
      <div className="display" style={{ ...common, position: 'absolute', inset: 0, background: face, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{children}</div>
    </div>
  );
}

export const GOLD_FACE = 'linear-gradient(180deg, #fff7cf 0%, #ffd86a 30%, #d49a1c 52%, #ffe9a0 64%, #b67a10 100%)';
export const GOLD_BAND = 'linear-gradient(135deg, #6e4a0c 0%, #ffe8a3 18%, #c48f1c 36%, #fff3bf 52%, #a8740f 70%, #ffd978 86%, #6e4a0c 100%)';

/** A 3D stage: perspective camera with a slow, small settle (never drifts during the speech). */
function Stage3D({ children, fresh, from = { rotateY: -10, rotateX: 6, z: -400 } }: { children: ReactNode; fresh: boolean; from?: { rotateY: number; rotateX: number; z: number } }) {
  return (
    <div style={{ position: 'absolute', inset: 0, perspective: 1900, perspectiveOrigin: '50% 40%' }}>
      <motion.div
        initial={fresh ? { rotateY: from.rotateY, rotateX: from.rotateX, z: from.z, opacity: 0 } : false}
        animate={{ rotateY: 0, rotateX: 0, z: 0, opacity: 1 }}
        transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
        style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d' }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/** A positioned plane at depth z (px towards the camera). */
function Plane({ x, y, z = 0, rot = 0, w, h, children, style, enter, fresh, delay = 0, testid }: { x: number; y: number; z?: number; rot?: number; w?: number; h?: number; children?: ReactNode; style?: CSSProperties; enter?: Record<string, number>; fresh: boolean; delay?: number; testid?: string }) {
  const t: Transition = { type: 'spring', stiffness: 150, damping: 17, delay };
  return (
    <motion.div
      data-testid={testid}
      initial={fresh ? { opacity: 0, x: 0, y: 0, rotate: rot, z, ...enter } : false}
      animate={{ opacity: 1, x: 0, y: 0, rotate: rot, z, scale: 1 }}
      transition={t}
      style={{ position: 'absolute', left: x, top: y, width: w, height: h, transformStyle: 'preserve-3d', ...style }}
    >
      {children}
    </motion.div>
  );
}

/** Gentle ambient float for decorative objects (not text). */
function Float({ children, amp = 10, dur = 5, delay = 0, spin = 0, style }: { children: ReactNode; amp?: number; dur?: number; delay?: number; spin?: number; style?: CSSProperties }) {
  return (
    <motion.div animate={{ y: [0, -amp, 0], rotate: [0, spin, 0] }} transition={{ duration: dur, repeat: Infinity, ease: 'easeInOut', delay }} style={style}>
      {children}
    </motion.div>
  );
}

const Label = ({ children, colour, size = 26, style }: { children: ReactNode; colour: string; size?: number; style?: CSSProperties }) => (
  <div className="display" style={{ fontSize: size, letterSpacing: '0.28em', textTransform: 'uppercase', color: colour, lineHeight: 1, ...style }}>{children}</div>
);

const icksText = (p: CeremonyPerson) => p.icks.filter(Boolean);

// ================================================================= ALISE — EXPENSIVE CHAOS

function Banknote({ w = 220, rot = 0, tint = '#7fb58a' }: { w?: number; rot?: number; tint?: string }) {
  const h = w * 0.52;
  return (
    <svg width={w} height={h} viewBox="0 0 220 114" style={{ transform: `rotate(${rot}deg)`, filter: `drop-shadow(6px 8px 0 rgba(0,0,0,0.45))` }} aria-hidden>
      <rect x="2" y="2" width="216" height="110" rx="6" fill={tint} stroke={INK} strokeWidth="4" />
      <rect x="14" y="14" width="192" height="86" rx="4" fill="none" stroke="#2c5a3a" strokeWidth="2" strokeDasharray="4 3" />
      <circle cx="160" cy="57" r="30" fill="#e8f1df" stroke="#2c5a3a" strokeWidth="2" />
      <text x="160" y="70" textAnchor="middle" fontSize="38" fontWeight="900" fill="#2c5a3a" fontFamily="Georgia, serif">£</text>
      <text x="30" y="46" fontSize="26" fontWeight="900" fill="#2c5a3a" fontFamily="Georgia, serif">50</text>
      <text x="30" y="96" fontSize="13" fill="#2c5a3a" fontFamily="Georgia, serif" letterSpacing="2">BANK OF CHAOS</text>
    </svg>
  );
}

function CreditCard({ w = 230, rot = 0 }: { w?: number; rot?: number }) {
  return (
    <div style={{ width: w, height: w * 0.63, borderRadius: 16, border: `4px solid ${INK}`, background: 'linear-gradient(135deg, #111 0%, #3a3a3a 45%, #0b0b0b 100%)', transform: `rotate(${rot}deg)`, position: 'relative', boxShadow: '8px 10px 0 rgba(0,0,0,0.5)', overflow: 'hidden' }} aria-hidden>
      <div style={{ position: 'absolute', left: 18, top: w * 0.2, width: w * 0.2, height: w * 0.15, borderRadius: 6, background: GOLD_BAND, border: `2px solid ${INK}` }} />
      <div style={{ position: 'absolute', left: 18, bottom: 16, fontFamily: MONO, fontSize: w * 0.075, color: '#e9d9a6', letterSpacing: 2 }}>•••• 0001</div>
      <div className="display" style={{ position: 'absolute', right: 14, top: 10, fontSize: w * 0.1, color: '#e9d9a6', letterSpacing: '0.1em' }}>BLACK</div>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.22) 45%, transparent 60%)' }} />
    </div>
  );
}

function Diamond({ s = 90 }: { s?: number }) {
  return (
    <svg width={s} height={s * 0.85} viewBox="0 0 100 85" aria-hidden style={{ filter: 'drop-shadow(5px 6px 0 rgba(0,0,0,0.5))' }}>
      <polygon points="20,2 80,2 98,28 50,83 2,28" fill="#bfefff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <polygon points="20,2 35,28 50,2" fill="#e9fbff" />
      <polygon points="50,2 65,28 80,2" fill="#e9fbff" />
      <polyline points="2,28 98,28" stroke={INK} strokeWidth="3" fill="none" />
      <polyline points="35,28 50,83 65,28" stroke={INK} strokeWidth="2" fill="none" />
      <polygon points="65,28 98,28 50,83" fill="#8fd8f0" opacity="0.7" />
    </svg>
  );
}

function ShoppingBag({ s = 150, colour }: { s?: number; colour: string }) {
  return (
    <svg width={s} height={s * 1.15} viewBox="0 0 100 115" aria-hidden style={{ filter: 'drop-shadow(6px 8px 0 rgba(0,0,0,0.5))' }}>
      <path d="M32 30 C32 8, 68 8, 68 30" fill="none" stroke={INK} strokeWidth="6" />
      <path d="M32 30 C32 8, 68 8, 68 30" fill="none" stroke="#e9c46a" strokeWidth="3" />
      <rect x="10" y="28" width="80" height="84" fill={colour} stroke={INK} strokeWidth="5" />
      <rect x="10" y="28" width="80" height="14" fill="rgba(0,0,0,0.15)" />
      <text x="50" y="82" textAnchor="middle" fontSize="20" fontFamily="Georgia, serif" fontStyle="italic" fill="#fff6dc">Sale</text>
    </svg>
  );
}

export const AliseCard = memo(function AliseCard({ p, fresh }: CardProps) {
  const col = colourOfId(p.colour);
  const hero = heroName(p);
  const nick = nicknameOf(p);
  const nameSize = fitSize(hero, 960, nick ? 160 : 210, 0.6);
  // With a nickname plaque under the name, the receipt and the invitation drop to make room.
  const dy = nick ? 84 : 0;
  const ick = icksText(p)[0] ?? '';
  return (
    <div data-testid="intro-card" data-theme="expensive-chaos" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'radial-gradient(ellipse at 30% 40%, #2a1d12 0%, #120c08 55%, #050403 100%)' }}>
      {/* marble veining */}
      <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0, opacity: 0.55, mixBlendMode: 'screen' }} aria-hidden>
        <filter id="marble">
          <feTurbulence type="turbulence" baseFrequency="0.0016 0.006" numOctaves="4" seed="11" />
          <feColorMatrix values="0 0 0 0 0.95  0 0 0 0 0.78  0 0 0 0 0.45  0 0 0 -60 3.2" />
        </filter>
        <rect width="1920" height="1080" filter="url(#marble)" />
      </svg>
      {/* gold rays behind the frame */}
      <motion.div aria-hidden initial={fresh ? { opacity: 0, rotate: -20 } : false} animate={{ opacity: 0.5, rotate: 0 }} transition={{ duration: 2.5 }} style={{ position: 'absolute', left: 470 - 1100, top: 520 - 1100, width: 2200, height: 2200, borderRadius: '50%', background: 'repeating-conic-gradient(from 0deg, rgba(255,214,120,0.22) 0deg 5deg, transparent 5deg 15deg)', maskImage: 'radial-gradient(circle, black 15%, transparent 60%)', WebkitMaskImage: 'radial-gradient(circle, black 15%, transparent 60%)' }} />
      <Stage3D fresh={fresh} from={{ rotateY: 14, rotateX: 8, z: -500 }}>
        {/* flying chaos — far layer */}
        {[
          { x: 1500, y: 40, z: -500, r: -18, el: <Banknote w={200} rot={10} /> },
          { x: 720, y: 880, z: -400, r: 12, el: <Banknote w={180} rot={-14} tint="#c2a1d6" /> },
          { x: 30, y: 60, z: -300, r: 0, el: <Diamond s={80} /> },
          { x: 1840, y: 560, z: -350, r: 0, el: <Diamond s={70} /> },
        ].map((o, i) => (
          <Plane key={`f${i}`} x={o.x} y={o.y} z={o.z} rot={o.r} fresh={fresh} enter={{ y: -300, rotate: o.r - 120 }} delay={0.2 + i * 0.1} style={{ filter: 'blur(2px)', opacity: 0.85 }}>
            <Float amp={14} dur={6 + i} delay={i * 0.4} spin={8}>{o.el}</Float>
          </Plane>
        ))}
        {/* the gilded frame */}
        <Plane x={150} y={130} z={60} rot={-3} fresh={fresh} enter={{ y: 140, scale: 0.7, rotate: -18 }} delay={0.05} testid="intro-frame">
          <div style={{ transform: 'rotateY(12deg) rotateX(2deg)', transformStyle: 'preserve-3d' }}>
            <div style={{ padding: 34, background: GOLD_BAND, border: `8px solid ${INK}`, borderRadius: 18, boxShadow: `inset 0 0 0 6px rgba(255,255,255,0.25), inset 0 0 30px rgba(0,0,0,0.45), 24px 30px 0 ${INK}, 40px 60px 80px rgba(0,0,0,0.6)` }}>
              <div style={{ padding: 20, background: col.hex, border: `6px solid ${INK}`, boxShadow: 'inset 0 0 40px rgba(0,0,0,0.45)' }}>
                <Portrait src={p.portrait} name={p.name} colour={p.colour} size={500} shape="square" border={6} shadow={false} style={{ borderRadius: 4, height: 620 }} testid="intro-portrait" />
              </div>
            </div>
            {/* specular sweep across the gilt */}
            <motion.div aria-hidden initial={{ x: -700 }} animate={{ x: 900 }} transition={{ duration: 2.4, delay: fresh ? 1.4 : 0, ease: 'easeInOut' }} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.4) 50%, transparent 60%)', pointerEvents: 'none' }} />
          </div>
        </Plane>
        {/* crown on the frame */}
        <Plane x={470} y={10} z={160} rot={14} fresh={fresh} enter={{ y: -400 }} delay={0.9}>
          <Glossy3D kind="crown" size={300} spin={0.35} wobble={0.1} />
        </Plane>
        {/* swing price tag: the theme */}
        <Plane x={95} y={735} z={180} rot={-7} fresh={fresh} enter={{ y: -200, rotate: 30 }} delay={1.1} testid="intro-theme">
          <svg width="40" height="120" style={{ position: 'absolute', left: 150, top: -110 }} aria-hidden>
            <path d="M20 0 C 5 40, 35 70, 20 120" stroke="#e9d9a6" strokeWidth="4" fill="none" />
          </svg>
          <div style={{ position: 'relative', width: 420, background: CREAM, border: `6px solid ${INK}`, borderRadius: '12px 12px 12px 12px', clipPath: 'polygon(14% 0, 100% 0, 100% 100%, 14% 100%, 0 50%)', padding: '22px 26px 24px 78px', boxShadow: `12px 14px 0 ${INK}` }}>
            <div style={{ position: 'absolute', left: 28, top: '50%', width: 24, height: 24, marginTop: -12, borderRadius: '50%', border: `5px solid ${INK}`, background: '#3b2a14' }} />
            <div style={{ fontFamily: MONO, fontSize: 17, letterSpacing: 2, color: '#7a5a1a', whiteSpace: 'nowrap' }}>THEME · PRICE ON REQUEST</div>
            <div className="display" style={{ fontSize: 62, lineHeight: 0.92, color: INK, textTransform: 'uppercase', marginTop: 6 }}>{p.theme || 'Expensive Chaos'}</div>
          </div>
        </Plane>
        {/* right column: representing + name */}
        <Plane x={880} y={70} z={40} fresh={fresh} enter={{ x: 200 }} delay={0.5} testid="intro-representing">
          <Label colour="#e9c46a" size={28}>Representing</Label>
          <div className="display" style={{ fontSize: fitSize(p.representing, 960, 74, 0.55), color: CREAM, textTransform: 'uppercase', lineHeight: 1, marginTop: 10, textShadow: `4px 4px 0 ${INK}` }}>{p.representing}</div>
        </Plane>
        <Plane x={872} y={200} z={120} fresh={fresh} enter={{ x: 500, scale: 1.4 }} delay={0.25}>
          <MetalText size={nameSize} face={GOLD_FACE} side="#6b4a10" depth={14} outline={7} testid="intro-name">{hero}</MetalText>
        </Plane>
        {/* the nickname: a gilt-framed black-lacquer plaque with a gold seal */}
        {nick && (
          <Plane x={872} y={372} z={150} rot={-1.5} fresh={fresh} enter={{ x: 600, rotate: 8 }} delay={0.55} testid="intro-nickname">
            <div style={{ display: 'inline-flex', alignItems: 'center', padding: 8, background: GOLD_BAND, border: `6px solid ${INK}`, borderRadius: 14, boxShadow: `16px 18px 0 ${INK}, 30px 40px 60px rgba(0,0,0,0.55)` }}>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 26, background: 'linear-gradient(180deg, #1d140c 0%, #0b0806 100%)', border: `4px solid ${INK}`, borderRadius: 8, padding: '14px 40px 18px 22px', boxShadow: 'inset 0 0 0 2px rgba(255,216,106,0.35)' }}>
                <div aria-hidden style={{ flex: 'none', width: 92, height: 92, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff3bf 0%, #e9c46a 35%, #a8740f 80%)', border: `5px solid ${INK}`, display: 'grid', placeItems: 'center', boxShadow: 'inset 0 0 0 6px rgba(110,74,12,0.45)' }}>
                  <span className="display" style={{ fontSize: 30, color: '#3b2a0a', letterSpacing: '0.04em' }}>AKA</span>
                </div>
                <div>
                  <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 7, color: '#e9c46a', whiteSpace: 'nowrap' }}>✦ NICKNAME ✦</div>
                  <div className="display" data-testid="intro-nickname-text" style={{ fontSize: fitSize(nick, 760, 104, 0.58), lineHeight: 0.95, color: CREAM, textTransform: 'uppercase', whiteSpace: 'nowrap', marginTop: 4, textShadow: `0 3px 0 #6b4a10, 0 6px 0 ${INK}` }}>{nick}</div>
                </div>
              </div>
            </div>
            {/* specular sweep across the plaque */}
            <motion.div aria-hidden initial={{ x: -500 }} animate={{ x: 900 }} transition={{ duration: 2.2, delay: fresh ? 1.8 : 0, ease: 'easeInOut' }} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(105deg, transparent 42%, rgba(255,255,255,0.28) 50%, transparent 58%)', pointerEvents: 'none' }} />
          </Plane>
        )}
        {/* receipt: the Biggest Ick */}
        <Plane x={890} y={470 + dy} z={90} rot={3} fresh={fresh} enter={{ y: 300, rotate: -20 }} delay={1.4} testid="intro-ick">
          <div style={{ width: 420, background: '#fbfaf3', color: INK, fontFamily: MONO, padding: '22px 26px 46px', border: `5px solid ${INK}`, borderBottom: 'none', clipPath: 'polygon(0 0, 100% 0, 100% 100%, 95% 97%, 90% 100%, 85% 97%, 80% 100%, 75% 97%, 70% 100%, 65% 97%, 60% 100%, 55% 97%, 50% 100%, 45% 97%, 40% 100%, 35% 97%, 30% 100%, 25% 97%, 20% 100%, 15% 97%, 10% 100%, 5% 97%, 0 100%)', boxShadow: `14px 16px 0 rgba(0,0,0,0.5)` }}>
            <div style={{ textAlign: 'center', fontSize: 22, letterSpacing: 4 }}>★ RECEIPT ★</div>
            <div style={{ borderTop: `3px dashed ${INK}`, margin: '12px 0' }} />
            <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 3 }}>BIGGEST ICK</div>
            <div style={{ fontSize: ick.length > 60 ? 30 : 34, fontWeight: 800, lineHeight: 1.18, marginTop: 8 }}>{ick}</div>
            <div style={{ borderTop: `3px dashed ${INK}`, margin: '14px 0 10px' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, fontWeight: 800 }}><span>TOTAL</span><span>NON-REFUNDABLE</span></div>
          </div>
        </Plane>
        {/* invitation card: opening message */}
        {p.quote && (
          <Plane x={1350} y={455 + dy} z={70} rot={-2} fresh={fresh} enter={{ y: 300, rotate: 15 }} delay={1.7} testid="intro-quote">
            <div style={{ width: 500, padding: 10, background: GOLD_BAND, border: `6px solid ${INK}`, boxShadow: `14px 16px 0 ${INK}` }}>
              <div style={{ background: CREAM, border: `3px solid ${INK}`, padding: '20px 26px 26px', position: 'relative' }}>
                <Label colour="#8a6212" size={20}>Opening message</Label>
                <div className="serif" style={{ fontSize: p.quote.length > 90 ? 36 : 44, lineHeight: 1.16, color: INK, marginTop: 10 }}>“{p.quote}”</div>
              </div>
            </div>
          </Plane>
        )}
        {/* flying chaos — near layer */}
        {[
          { x: 640, y: 860, z: 260, r: -24, el: <CreditCard w={200} rot={-8} /> },
          { x: 1600, y: 250, z: 220, r: 14, el: <ShoppingBag s={120} colour={col.hex} /> },
          { x: 690, y: 30, z: 240, r: 0, el: <Banknote w={170} rot={-30} /> },
          { x: 1840, y: 870, z: 200, r: 0, el: <Diamond s={64} /> },
        ].map((o, i) => (
          <Plane key={`n${i}`} x={o.x} y={o.y} z={o.z} rot={o.r} fresh={fresh} enter={{ x: (i % 2 ? 600 : -600), y: -200, rotate: o.r + 200 }} delay={0.6 + i * 0.12}>
            <Float amp={16} dur={4.5 + i * 0.7} delay={i * 0.3} spin={-6}>{o.el}</Float>
          </Plane>
        ))}
      </Stage3D>
    </div>
  );
});

// ================================================================= KEISHA — ORGANISED MESS

const TABS: [string, string][] = [
  ['To do', '#7fd1ae'],
  ['Urgent', '#ffd24d'],
  ['Very urgent', '#ff9a3d'],
  ['Panic', '#ff5a5f'],
];

function Pushpin({ colour = '#e4362b' }: { colour?: string }) {
  return (
    <div aria-hidden style={{ width: 54, height: 54, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, #fff 0 8%, ${colour} 30%, #7a1410 100%)`, border: `4px solid ${INK}`, boxShadow: `6px 10px 0 rgba(0,0,0,0.35)` }} />
  );
}

export const KeishaCard = memo(function KeishaCard({ p, fresh }: CardProps) {
  const col = colourOfId(p.colour);
  const hero = heroName(p);
  const nick = nicknameOf(p);
  const nameSize = fitSize(hero, 860, 150, 0.68);
  const ick = icksText(p)[0] ?? '';
  return (
    <div data-testid="intro-card" data-theme="organised-mess" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#b98a4e' }}>
      {/* cork texture + frame */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(70,40,10,0.35) 1.5px, transparent 2px), radial-gradient(rgba(255,230,180,0.25) 1px, transparent 1.6px)', backgroundSize: '9px 11px, 13px 7px', backgroundPosition: '0 0, 4px 3px' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 0 0 26px #6b4320, inset 0 0 0 32px #1a1714, inset 0 0 220px rgba(40,20,0,0.55)' }} />
      {/* graph-paper planner sheet behind everything */}
      <div aria-hidden style={{ position: 'absolute', left: 760, top: 60, width: 1100, height: 900, background: '#fdfbf3', border: `5px solid ${INK}`, transform: 'rotate(1.2deg)', backgroundImage: 'linear-gradient(rgba(47,79,216,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(47,79,216,0.14) 1px, transparent 1px)', backgroundSize: '32px 32px', boxShadow: `14px 16px 0 rgba(0,0,0,0.3)` }} />
      <Stage3D fresh={fresh} from={{ rotateY: -12, rotateX: 10, z: -450 }}>
        {/* colour-coded folders fanned behind the polaroid */}
        {TABS.map(([t, c], i) => (
          <Plane key={t} x={70 + i * 24} y={170 + i * 34} z={-60 + i * 10} rot={-14 + i * 6} fresh={fresh} enter={{ x: -500, rotate: -60 }} delay={0.15 + i * 0.12}>
            <div style={{ position: 'relative', width: 600, height: 700, background: c, border: `5px solid ${INK}`, borderRadius: 10, boxShadow: `10px 10px 0 rgba(0,0,0,0.35)` }}>
              <div className="display" style={{ position: 'absolute', right: 30 + i * 8, top: -54, padding: '6px 22px 4px', background: c, border: `5px solid ${INK}`, borderBottom: 'none', borderRadius: '12px 12px 0 0', fontSize: 30, textTransform: 'uppercase', color: INK }}>{t}</div>
            </div>
          </Plane>
        ))}
        {/* polaroid */}
        <Plane x={150} y={190} z={120} rot={-5} fresh={fresh} enter={{ y: -700, rotate: 25 }} delay={0.4} testid="intro-frame">
          <div style={{ background: '#fffef8', padding: '30px 30px 110px', border: `5px solid ${INK}`, boxShadow: `18px 22px 0 ${INK}, 30px 50px 60px rgba(0,0,0,0.45)`, position: 'relative' }}>
            <Portrait src={p.portrait} name={p.name} colour={p.colour} size={470} shape="square" border={5} shadow={false} style={{ borderRadius: 2, height: 520 }} testid="intro-portrait" />
            {!nick && <div className="serif" style={{ position: 'absolute', left: 0, right: 0, bottom: 26, textAlign: 'center', fontSize: 46, color: INK, transform: 'rotate(-2deg)' }}>exhibit A: {p.name}</div>}
            <div style={{ position: 'absolute', left: '50%', top: -26, marginLeft: -27 }}><Pushpin /></div>
            {/* washi tape */}
            <div aria-hidden style={{ position: 'absolute', right: -46, top: 18, width: 160, height: 46, background: `repeating-linear-gradient(45deg, ${col.hex}cc 0 14px, #ffffffaa 14px 28px)`, transform: 'rotate(38deg)', border: `2px solid rgba(26,23,20,0.4)` }} />
          </div>
        </Plane>
        {/* subway sign: representing */}
        <Plane x={820} y={100} z={60} rot={-1} fresh={fresh} enter={{ x: 400 }} delay={0.6} testid="intro-representing">
          <div style={{ background: '#111', color: '#fff', border: `5px solid ${INK}`, padding: '14px 26px 18px', boxShadow: `10px 10px 0 rgba(0,0,0,0.4)`, minWidth: 620 }}>
            <div style={{ borderTop: '4px solid #fff', marginBottom: 10 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {['#fccc0a', '#ee352e', '#0039a6'].map((bg, i) => (
                <span key={bg} style={{ width: 62, height: 62, borderRadius: '50%', background: bg, display: 'grid', placeItems: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 38, color: i === 0 ? '#111' : '#fff' }}>{'K★2'[i]}</span>
              ))}
              <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: fitSize(p.representing, 560, 66, 0.55), marginLeft: 10 }}>{p.representing}</span>
            </div>
            <div style={{ fontFamily: SANS, fontSize: 22, opacity: 0.8, marginTop: 6 }}>Representing · all stops, all drama</div>
          </div>
        </Plane>
        {/* label-maker name */}
        <Plane x={810} y={290} z={140} rot={-2.5} fresh={fresh} enter={{ x: 900 }} delay={0.3}>
          <div data-testid="intro-name" style={{ display: 'inline-block', background: `linear-gradient(180deg, ${col.hex} 0%, ${col.hex} 70%, rgba(0,0,0,0.25) 100%)`, border: `6px solid ${INK}`, borderRadius: 8, padding: '10px 40px 16px', boxShadow: `14px 14px 0 ${INK}` }}>
            <span className="display" style={{ fontSize: nameSize, lineHeight: 1, letterSpacing: '0.12em', textTransform: 'uppercase', color: col.ink, whiteSpace: 'nowrap', textShadow: col.ink === '#FFFFFF' ? `0 -2px 0 rgba(0,0,0,0.5), 0 3px 0 rgba(255,255,255,0.35)` : `0 3px 0 rgba(255,255,255,0.55), 0 -2px 0 rgba(0,0,0,0.25)` }}>{hero}</span>
          </div>
        </Plane>
        {/* the nickname: a HELLO name sticker slapped across the bottom of the polaroid */}
        {nick && (
          <Plane x={250} y={668} z={190} rot={-6} fresh={fresh} enter={{ y: 300, scale: 1.6, rotate: -30 }} delay={0.75} testid="intro-nickname">
            <div style={{ width: 640, background: '#fff', border: `6px solid ${INK}`, borderRadius: 28, overflow: 'hidden', boxShadow: `14px 16px 0 ${INK}, 24px 34px 40px rgba(0,0,0,0.35)` }}>
              <div style={{ background: '#e4362b', borderBottom: `5px solid ${INK}`, padding: '8px 0 10px', textAlign: 'center', color: '#fff' }}>
                <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 56, lineHeight: 0.9, letterSpacing: '0.06em' }}>HELLO</div>
                <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 26, letterSpacing: '0.04em' }}>my nickname is</div>
              </div>
              <div style={{ position: 'relative', height: 134, display: 'grid', placeItems: 'center', padding: '0 24px' }}>
                {/* highlighter swipe behind the marker writing */}
                <div aria-hidden style={{ position: 'absolute', left: 34, right: 34, top: 44, height: 62, background: `${col.hex}66`, transform: 'rotate(-1.5deg)', borderRadius: 6 }} />
                <div className="display" data-testid="intro-nickname-text" style={{ position: 'relative', fontSize: fitSize(nick, 580, 108, 0.6), lineHeight: 1, color: INK, textTransform: 'uppercase', whiteSpace: 'nowrap', transform: 'rotate(-2deg)' }}>{nick}</div>
              </div>
              <div aria-hidden style={{ height: 18, background: '#e4362b', borderTop: `5px solid ${INK}` }} />
            </div>
          </Plane>
        )}
        {/* folder divider: the theme */}
        <Plane x={1250} y={555} z={160} rot={3} fresh={fresh} enter={{ y: 400 }} delay={0.9} testid="intro-theme">
          <div style={{ position: 'relative', width: 560, background: '#f3d99b', border: `5px solid ${INK}`, borderRadius: 8, padding: '22px 28px', boxShadow: `10px 10px 0 rgba(0,0,0,0.4)` }}>
            <div className="display" style={{ position: 'absolute', left: 24, top: -46, padding: '4px 18px', background: '#f3d99b', border: `5px solid ${INK}`, borderBottom: 'none', borderRadius: '10px 10px 0 0', fontSize: 26, textTransform: 'uppercase' }}>Theme</div>
            <div className="display" style={{ fontSize: 70, lineHeight: 0.92, textTransform: 'uppercase', color: INK }}>{p.theme || 'Organised Mess'}</div>
            <div style={{ fontFamily: MONO, fontSize: 20, marginTop: 6, color: '#6b4a10' }}>FILED UNDER: everything, simultaneously</div>
          </div>
        </Plane>
        {/* sticky note: Biggest Ick */}
        <Plane x={810} y={500} z={110} rot={-4} fresh={fresh} enter={{ y: 500, rotate: -40 }} delay={1.2} testid="intro-ick">
          <div style={{ width: 400, minHeight: 360, background: 'linear-gradient(180deg, #fff27a 0%, #ffe94a 85%, #f2d520 100%)', border: `5px solid ${INK}`, padding: '28px 26px', boxShadow: `12px 16px 0 rgba(0,0,0,0.4)`, position: 'relative' }}>
            <div aria-hidden style={{ position: 'absolute', left: 130, top: -22, width: 140, height: 40, background: 'rgba(255,255,255,0.65)', border: '2px solid rgba(26,23,20,0.35)', transform: 'rotate(-3deg)' }} />
            <div className="display" style={{ fontSize: 40, color: '#d1241c', textTransform: 'uppercase', lineHeight: 1 }}>Biggest ick!!</div>
            <div style={{ borderTop: '3px solid #d1241c', width: 260, margin: '8px 0 14px' }} />
            <div className="display" style={{ fontSize: ick.length > 50 ? 36 : 42, lineHeight: 1.1, color: INK, fontWeight: 600 }}>{ick}</div>
          </div>
        </Plane>
        {/* notebook page: opening message */}
        {p.quote && (
          <Plane x={1250} y={745} z={90} rot={-1.5} fresh={fresh} enter={{ x: 700 }} delay={1.5} testid="intro-quote">
            <div style={{ width: 580, background: '#fffef8', border: `5px solid ${INK}`, padding: '18px 26px 20px 70px', position: 'relative', backgroundImage: 'linear-gradient(transparent 46px, rgba(47,79,216,0.25) 46px, rgba(47,79,216,0.25) 48px, transparent 48px)', backgroundSize: '100% 48px', boxShadow: `10px 12px 0 rgba(0,0,0,0.4)` }}>
              <div aria-hidden style={{ position: 'absolute', left: 52, top: 0, bottom: 0, borderLeft: '3px solid rgba(226,59,46,0.55)' }} />
              {[30, 110, 190].map((t) => <div key={t} aria-hidden style={{ position: 'absolute', left: 14, top: t, width: 22, height: 22, borderRadius: '50%', background: '#b98a4e', border: `3px solid ${INK}` }} />)}
              <div style={{ fontFamily: MONO, fontSize: 18, color: '#2f4fd8' }}>NOTE TO SELF — OPENING MESSAGE</div>
              <div className="serif" style={{ fontSize: p.quote.length > 90 ? 34 : 40, lineHeight: 1.2, color: INK, marginTop: 6 }}>“{p.quote}”</div>
            </div>
          </Plane>
        )}
        {/* desk clutter */}
        <Plane x={640} y={900} z={200} rot={-24} fresh={fresh} enter={{ y: 300 }} delay={1.8}>
          <div aria-hidden style={{ width: 300, height: 46, borderRadius: 23, background: `linear-gradient(180deg, #ffeb3b, #f2c500)`, border: `5px solid ${INK}`, position: 'relative', boxShadow: '8px 8px 0 rgba(0,0,0,0.35)' }}>
            <div style={{ position: 'absolute', right: -40, top: 4, width: 60, height: 28, background: '#1a1714', clipPath: 'polygon(0 0, 100% 30%, 100% 70%, 0 100%)' }} />
          </div>
        </Plane>
        {[[1800, 80, 18], [720, 70, -30], [1830, 980, 40]].map(([x, y, r], i) => (
          <Plane key={i} x={x} y={y} z={180} rot={r} fresh={fresh} enter={{ scale: 0 }} delay={2 + i * 0.1}>
            <svg width="40" height="110" viewBox="0 0 40 110" aria-hidden><path d="M12 100 L12 20 A8 8 0 0 1 28 20 L28 86 A5 5 0 0 1 18 86 L18 30" fill="none" stroke="#9aa3ad" strokeWidth="5" strokeLinecap="round" /></svg>
          </Plane>
        ))}
      </Stage3D>
    </div>
  );
});

// ================================================================= KEIRA — BARELY SURVIVING

function LifeRing({ size, children }: { size: number; children: ReactNode }) {
  const ring = size * 0.14;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'repeating-conic-gradient(from 22deg, #ff5a1f 0deg 45deg, #fff8ef 45deg 90deg)', border: `8px solid ${INK}`, boxShadow: `22px 26px 0 ${INK}, 30px 50px 70px rgba(0,0,0,0.45)` }} />
      {/* torus shading */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: `radial-gradient(circle at 50% 50%, transparent ${50 - (ring / size) * 100 - 1}%, rgba(0,0,0,0.35) ${50 - (ring / size) * 100}%, rgba(255,255,255,0.35) ${50 - (ring / size) * 50}%, rgba(0,0,0,0.3) 49%, transparent 50%)` }} />
      {/* rope */}
      <svg width={size} height={size} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={size / 2 - ring / 2 - 4} fill="none" stroke="#e8d7b0" strokeWidth="9" strokeDasharray="34 26" />
        <circle cx={size / 2} cy={size / 2} r={size / 2 - ring / 2 - 4} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="34 26" />
      </svg>
      <div style={{ position: 'absolute', inset: ring, borderRadius: '50%', overflow: 'hidden', border: `7px solid ${INK}` }}>{children}</div>
    </div>
  );
}

function Plaster({ rot, style }: { rot: number; style?: CSSProperties }) {
  return (
    <div aria-hidden style={{ position: 'absolute', width: 190, height: 58, borderRadius: 29, background: '#f2c9a0', border: `4px solid ${INK}`, transform: `rotate(${rot}deg)`, boxShadow: '5px 6px 0 rgba(0,0,0,0.3)', ...style }}>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 8, bottom: 8, borderRadius: 6, background: '#e8b48a', backgroundImage: 'radial-gradient(rgba(26,23,20,0.35) 1.5px, transparent 2px)', backgroundSize: '9px 9px' }} />
    </div>
  );
}

function Plane747({ w = 260 }: { w?: number }) {
  return (
    <svg width={w} height={w * 0.42} viewBox="0 0 260 110" aria-hidden style={{ filter: 'drop-shadow(5px 6px 0 rgba(0,0,0,0.35))' }}>
      <path d="M10 58 C 40 46, 190 44, 236 50 C 252 52, 256 62, 240 66 C 190 72, 40 72, 10 64 Z" fill="#f4f6fb" stroke={INK} strokeWidth="4" />
      <path d="M120 54 L 160 6 L 178 8 L 158 54 Z" fill="#cfd6e6" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M120 64 L 150 104 L 168 102 L 150 64 Z" fill="#cfd6e6" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M14 58 L 6 26 L 26 28 L 40 54 Z" fill="#2f4fd8" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      {Array.from({ length: 9 }, (_, i) => <circle key={i} cx={70 + i * 16} cy={56} r={3.4} fill="#2f4fd8" />)}
    </svg>
  );
}

export const KeiraCard = memo(function KeiraCard({ p, fresh }: CardProps) {
  const col = colourOfId(p.colour);
  const hero = heroName(p);
  const nick = nicknameOf(p);
  const nameSize = fitSize(hero, 930, nick ? 170 : 200, 0.6);
  // With the boarding pass under the name, the hazard board and the daydream drop to make room.
  const dy = nick ? 120 : 0;
  const ick = icksText(p)[0] ?? '';
  return (
    <div data-testid="intro-card" data-theme="barely-surviving" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(180deg, #23214f 0%, #5a3b7a 38%, #e26d5c 70%, #ffb36b 100%)' }}>
      {/* stars + sun */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(#fff 1.4px, transparent 2px)', backgroundSize: '90px 70px', opacity: 0.35, maskImage: 'linear-gradient(180deg, black 0%, transparent 45%)', WebkitMaskImage: 'linear-gradient(180deg, black 0%, transparent 45%)' }} />
      <div aria-hidden style={{ position: 'absolute', left: 1180, top: 700, width: 420, height: 420, borderRadius: '50%', background: 'radial-gradient(circle, #fff0b3 0%, #ffc86b 60%, rgba(255,160,90,0) 72%)' }} />
      {/* sea: three parallax wave bands */}
      {[
        { top: 820, c: '#2b5f9e', d: 9, amp: 18 },
        { top: 880, c: '#1f4a82', d: 7, amp: 24 },
        { top: 950, c: '#163a69', d: 6, amp: 30 },
      ].map((w, i) => (
        <motion.svg key={i} width="2200" height="300" viewBox="0 0 2200 300" aria-hidden animate={{ x: [0, -120, 0] }} transition={{ duration: w.d, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', left: -140, top: w.top }}>
          <path d={`M0 ${40} ${Array.from({ length: 23 }, (_, k) => `Q ${k * 100 + 50} ${k % 2 ? 40 + w.amp : 40 - w.amp} ${(k + 1) * 100} 40`).join(' ')} L 2200 300 L 0 300 Z`} fill={w.c} stroke={INK} strokeWidth="5" />
        </motion.svg>
      ))}
      <Stage3D fresh={fresh} from={{ rotateY: 10, rotateX: -8, z: -500 }}>
        {/* caution tape across the top-left corner: the theme */}
        <Plane x={-60} y={96} z={220} rot={-7} fresh={fresh} enter={{ x: -900 }} delay={0.9} testid="intro-theme">
          <div style={{ width: 900, height: 92, background: 'repeating-linear-gradient(45deg, #ffd23f 0 44px, #1a1714 44px 88px)', border: `5px solid ${INK}`, display: 'grid', placeItems: 'center', boxShadow: '10px 12px 0 rgba(0,0,0,0.35)' }}>
            <span className="display" style={{ background: '#ffd23f', padding: '0 24px', fontSize: 58, lineHeight: 1.1, color: INK, textTransform: 'uppercase', border: `4px solid ${INK}` }}>⚠ {p.theme || 'Barely Surviving'}</span>
          </div>
        </Plane>
        {/* life ring + portrait, bobbing on the sea */}
        <Plane x={130} y={240} z={110} rot={-4} fresh={fresh} enter={{ y: 700, rotate: 30 }} delay={0.2} testid="intro-frame">
          <motion.div animate={{ y: [0, -10, 0], rotate: [-1.2, 1.2, -1.2] }} transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'relative' }}>
            <LifeRing size={680}>
              <Portrait src={p.portrait} name={p.name} colour={p.colour} size={500} border={0} shadow={false} testid="intro-portrait" />
            </LifeRing>
            <Plaster rot={-36} style={{ left: 30, top: 120 }} />
            <Plaster rot={28} style={{ right: 20, top: 520 }} />
          </motion.div>
        </Plane>
        {/* plane towing the representing banner */}
        <Plane x={1080} y={40} z={80} fresh={fresh} enter={{ x: 1200 }} delay={0.4} testid="intro-representing">
          <Float amp={6} dur={5}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ position: 'relative', background: CREAM, border: `5px solid ${INK}`, padding: '8px 26px 12px', boxShadow: '8px 8px 0 rgba(0,0,0,0.35)', clipPath: 'polygon(0 0, 100% 0, 96% 50%, 100% 100%, 0 100%)' }}>
                <Label colour="#5a3b7a" size={20}>Representing</Label>
                <div className="display" style={{ fontSize: fitSize(p.representing, 470, 64, 0.55), lineHeight: 1, textTransform: 'uppercase', color: INK }}>{p.representing}</div>
              </div>
              <svg width="70" height="20" aria-hidden><line x1="0" y1="10" x2="70" y2="10" stroke={INK} strokeWidth="3" strokeDasharray="6 4" /></svg>
              <div style={{ transform: 'scaleX(-1)' }}><Plane747 w={250} /></div>
            </div>
          </Float>
        </Plane>
        {/* battery 1% */}
        <Plane x={880} y={220} z={60} fresh={fresh} enter={{ scale: 0 }} delay={1.1}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ position: 'relative', width: 150, height: 66, border: `6px solid ${INK}`, borderRadius: 12, background: CREAM }}>
              <motion.div animate={{ opacity: [1, 0.35, 1] }} transition={{ duration: 2.2, repeat: Infinity }} style={{ position: 'absolute', left: 6, top: 6, bottom: 6, width: 12, background: '#e23b2e', borderRadius: 3 }} />
              <div style={{ position: 'absolute', right: -18, top: 16, width: 12, height: 22, background: INK, borderRadius: 3 }} />
            </div>
            <span className="display" style={{ fontSize: 44, color: CREAM, textShadow: `3px 3px 0 ${INK}` }}>1% · send help</span>
          </div>
        </Plane>
        {/* name */}
        <Plane x={870} y={310} z={150} rot={-2} fresh={fresh} enter={{ y: -300, rotate: 10 }} delay={0.3}>
          <motion.div animate={{ rotate: [-0.6, 0.6, -0.6] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
            <div data-testid="intro-name" className="display" style={{ fontSize: nameSize, lineHeight: 0.92, textTransform: 'uppercase', color: col.hex, whiteSpace: 'nowrap', textShadow: extrude(14, '#2a1a3a', 7) }}>{hero}</div>
          </motion.div>
        </Plane>
        {/* the nickname: a Heathrow boarding pass, one-way */}
        {nick && (
          <Plane x={884} y={478} z={170} rot={1.5} fresh={fresh} enter={{ x: 900, rotate: 20 }} delay={0.6} testid="intro-nickname">
            <div style={{ display: 'flex', width: 700, background: CREAM, border: `6px solid ${INK}`, borderRadius: 16, overflow: 'hidden', boxShadow: `14px 14px 0 ${INK}` }}>
              <div style={{ flex: 1, padding: '12px 24px 16px', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 18, letterSpacing: 2, color: '#5a3b7a', fontWeight: 800 }}>
                  <span>BOARDING PASS</span>
                  <span>LHR → ANYWHERE</span>
                </div>
                <div style={{ fontFamily: MONO, fontSize: 18, letterSpacing: 3, color: INK, marginTop: 8, opacity: 0.75 }}>NICKNAME</div>
                <div className="display" data-testid="intro-nickname-text" style={{ fontSize: fitSize(nick, 540, 96, 0.58), lineHeight: 0.98, color: INK, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{nick}</div>
              </div>
              {/* the torn-off stub */}
              <div style={{ flex: 'none', width: 118, background: col.hex, borderLeft: `5px dashed ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, color: col.ink }}>
                <span style={{ fontSize: 44, lineHeight: 1 }}>✈</span>
                <span style={{ fontFamily: MONO, fontSize: 16, fontWeight: 800, letterSpacing: 2 }}>ONE WAY</span>
              </div>
            </div>
          </Plane>
        )}
        {/* hazard board: Biggest Ick */}
        <Plane x={880} y={560 + dy} z={100} rot={2} fresh={fresh} enter={{ y: 500 }} delay={1.3} testid="intro-ick">
          <div style={{ width: 440, background: '#ffd23f', border: `6px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}` }}>
            <div aria-hidden style={{ height: 30, background: 'repeating-linear-gradient(45deg, #1a1714 0 18px, #ffd23f 18px 36px)', borderBottom: `5px solid ${INK}` }} />
            <div style={{ padding: '16px 24px 22px' }}>
              <div className="display" style={{ fontSize: 40, lineHeight: 1, textTransform: 'uppercase', color: INK }}>⚠ Biggest ick</div>
              <div className="display" style={{ fontSize: ick.length > 60 ? 32 : 38, lineHeight: 1.12, color: INK, marginTop: 10, fontWeight: 600 }}>{ick}</div>
            </div>
          </div>
        </Plane>
        {/* daydream cloud: opening message */}
        {p.quote && (
          <Plane x={1330} y={440 + dy} z={120} rot={-1} fresh={fresh} enter={{ scale: 0.3, y: 200 }} delay={1.6} testid="intro-quote">
            <Float amp={8} dur={6.5}>
              <div style={{ position: 'relative', width: 560, height: 400 }}>
                <svg width="560" height="400" viewBox="0 0 560 400" aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: 'drop-shadow(12px 14px 0 rgba(0,0,0,0.3))' }}>
                  <path d="M110 330 C 40 340, 10 280, 50 240 C 0 200, 30 130, 95 135 C 95 70, 170 40, 220 80 C 250 20, 350 20, 375 75 C 430 30, 520 60, 505 135 C 565 160, 565 240, 510 260 C 540 320, 480 365, 420 340 C 390 390, 300 395, 270 350 C 230 390, 140 385, 110 330 Z" fill="#fff" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
                  <circle cx="60" cy="380" r="22" fill="#fff" stroke={INK} strokeWidth="6" />
                  <circle cx="18" cy="420" r="13" fill="#fff" stroke={INK} strokeWidth="5" />
                  <circle cx="-14" cy="448" r="7" fill="#fff" stroke={INK} strokeWidth="4" />
                </svg>
                <div style={{ position: 'absolute', left: 92, top: 96, width: 390, height: 230, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <Label colour="#5a3b7a" size={18}>Daydreaming out loud</Label>
                  <div className="serif" style={{ fontSize: p.quote.length > 100 ? 27 : p.quote.length > 60 ? 32 : 40, lineHeight: 1.14, color: INK, marginTop: 8 }}>“{p.quote}”</div>
                </div>
              </div>
            </Float>
          </Plane>
        )}
      </Stage3D>
    </div>
  );
});

// ================================================================= ARRON — CALCULATED CHAOS (the host)

function Gear({ size, teeth = 14, colour = 'rgba(160,200,255,0.5)', speed = 30, reverse = false }: { size: number; teeth?: number; colour?: string; speed?: number; reverse?: boolean }) {
  const r1 = 50;
  const r2 = 42;
  const pts: string[] = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2;
    const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 ? r2 : r1;
    pts.push(`${50 + Math.cos(a0) * r},${50 + Math.sin(a0) * r}`, `${50 + Math.cos(a1) * r},${50 + Math.sin(a1) * r}`);
  }
  return (
    <motion.svg width={size} height={size} viewBox="0 0 100 100" aria-hidden animate={{ rotate: reverse ? -360 : 360 }} transition={{ duration: speed, repeat: Infinity, ease: 'linear' }}>
      <polygon points={pts.join(' ')} fill="none" stroke={colour} strokeWidth="1.6" />
      <circle cx="50" cy="50" r="26" fill="none" stroke={colour} strokeWidth="1.4" />
      <circle cx="50" cy="50" r="8" fill="none" stroke={colour} strokeWidth="1.4" />
      {[0, 60, 120].map((a) => <line key={a} x1={50 + Math.cos((a * Math.PI) / 180) * 8} y1={50 + Math.sin((a * Math.PI) / 180) * 8} x2={50 + Math.cos((a * Math.PI) / 180) * 26} y2={50 + Math.sin((a * Math.PI) / 180) * 26} stroke={colour} strokeWidth="1.4" />)}
    </motion.svg>
  );
}

function Bezel({ size, children }: { size: number; children: ReactNode }) {
  const ticks = Array.from({ length: 120 }, (_, i) => i);
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      {/* rotating outer scale */}
      <motion.svg width={size} height={size} viewBox="0 0 200 200" aria-hidden animate={{ rotate: 360 }} transition={{ duration: 120, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', inset: 0 }}>
        <circle cx="100" cy="100" r="98" fill="#0b1f45" stroke="#f7cd68" strokeWidth="1.5" />
        {ticks.map((i) => {
          const a = (i / 120) * Math.PI * 2;
          const long = i % 10 === 0;
          return <line key={i} x1={100 + Math.cos(a) * 97} y1={100 + Math.sin(a) * 97} x2={100 + Math.cos(a) * (long ? 88 : 92)} y2={100 + Math.sin(a) * (long ? 88 : 92)} stroke="#f7cd68" strokeWidth={long ? 1.3 : 0.6} />;
        })}
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
          return <text key={i} x={100 + Math.cos(a) * 81} y={100 + Math.sin(a) * 81 + 2.5} fontSize="7" textAnchor="middle" fill="#f7cd68" fontFamily={MONO}>{i * 30}</text>;
        })}
      </motion.svg>
      {/* gold bezel */}
      <div aria-hidden style={{ position: 'absolute', inset: size * 0.115, borderRadius: '50%', background: GOLD_BAND, border: `7px solid ${INK}`, boxShadow: `inset 0 0 0 5px rgba(255,255,255,0.25), inset 0 0 26px rgba(0,0,0,0.5), 0 0 0 6px #0b1f45, 0 30px 70px rgba(0,0,0,0.6)` }} />
      <div style={{ position: 'absolute', inset: size * 0.165, borderRadius: '50%', overflow: 'hidden', border: `7px solid ${INK}` }}>{children}</div>
      {/* crosshair */}
      <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {[[100, 0, 100, 30], [100, 170, 100, 200], [0, 100, 30, 100], [170, 100, 200, 100]].map(([a, b, c, d], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} stroke="#f7cd68" strokeWidth="1.2" />)}
      </svg>
    </div>
  );
}

export const HostCard = memo(function HostCard({ p, fresh }: CardProps) {
  const icks = icksText(p);
  const nameSize = fitSize(p.name, 1500, 200, 0.6);
  return (
    <div data-testid="intro-card" data-theme="calculated-chaos" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 38%, #1d4a96 0%, #0f2c62 45%, #071533 100%)' }}>
      {/* blueprint grid */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(150,190,255,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(150,190,255,0.10) 1px, transparent 1px), linear-gradient(rgba(150,190,255,0.22) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(150,190,255,0.22) 1.5px, transparent 1.5px)', backgroundSize: '24px 24px, 24px 24px, 120px 120px, 120px 120px' }} />
      {/* construction drawing (draws itself) */}
      <svg width="1920" height="1080" viewBox="0 0 1920 1080" aria-hidden style={{ position: 'absolute', inset: 0 }}>
        {[
          'M 960 440 m -470 0 a 470 470 0 1 0 940 0 a 470 470 0 1 0 -940 0',
          'M 120 860 L 1800 860',
          'M 300 120 L 1620 760',
          'M 1620 120 L 300 760',
          'M 640 60 L 640 1020',
          'M 1280 60 L 1280 1020',
        ].map((d, i) => (
          <motion.path key={i} d={d} fill="none" stroke="rgba(170,205,255,0.35)" strokeWidth={i === 0 ? 2 : 1.4} strokeDasharray={i ? '10 8' : undefined} initial={fresh ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 2.4, delay: 0.2 + i * 0.25, ease: 'easeInOut' }} />
        ))}
        <g fontFamily={MONO} fill="rgba(190,215,255,0.55)" fontSize="22">
          <text x="80" y="1000">Ø 940 — TOLERANCE ± 0.01 BANTER</text>
          <text x="1340" y="1000">SCALE 1:1 · SHEET 26 OF 26</text>
          <text x="90" y="120">CHAOS = ∫ banter · dt</text>
          <text x="1460" y="110">P(host wins) = 0</text>
        </g>
      </svg>
      <div aria-hidden style={{ position: 'absolute', left: -60, top: 640, opacity: 0.9 }}><Gear size={360} /></div>
      <div aria-hidden style={{ position: 'absolute', left: 230, top: 840, opacity: 0.9 }}><Gear size={220} teeth={10} reverse speed={18} /></div>
      <div aria-hidden style={{ position: 'absolute', right: -80, top: -60, opacity: 0.9 }}><Gear size={380} teeth={16} speed={40} /></div>
      <Stage3D fresh={fresh} from={{ rotateY: 0, rotateX: 16, z: -700 }}>
        {/* top designation */}
        <Plane x={0} y={24} z={60} w={1920} fresh={fresh} enter={{ y: -160 }} delay={0.3}>
          <div style={{ textAlign: 'center' }}>
            <span className="display" style={{ display: 'inline-block', background: '#f7cd68', color: INK, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '6px 40px 10px', fontSize: 54, letterSpacing: '0.3em', textTransform: 'uppercase' }}>★ Your host ★</span>
          </div>
        </Plane>
        {/* the bezel + portrait (centre) */}
        <Plane x={960 - 330} y={120} z={140} fresh={fresh} enter={{ scale: 0.2, rotate: -180 }} delay={0.05} testid="intro-frame">
          <Bezel size={660}>
            <Portrait src={p.portrait} name={p.name} colour="ink" size={480} border={0} shadow={false} testid="intro-portrait" />
          </Bezel>
        </Plane>
        {/* 3D trophy + crown */}
        <Plane x={1380} y={470} z={240} fresh={fresh} enter={{ x: 500, y: 200 }} delay={0.7}>
          <Glossy3D kind="trophy" size={330} spin={0.5} />
        </Plane>
        <Plane x={960 - 100} y={78} z={260} rot={-6} fresh={fresh} enter={{ y: -400 }} delay={1.0}>
          <Glossy3D kind="crown" size={200} spin={0.4} wobble={0.08} />
        </Plane>
        {/* representing: Jamaica ribbon */}
        <Plane x={70} y={170} z={90} rot={-3} fresh={fresh} enter={{ x: -700 }} delay={0.9} testid="intro-representing">
          <div style={{ width: 470, border: `6px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, overflow: 'hidden' }}>
            <div style={{ position: 'relative', height: 120, background: '#009b3a' }}>
              <svg width="460" height="120" viewBox="0 0 460 120" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }} aria-hidden>
                <polygon points="0,0 230,60 0,120" fill="#000" />
                <polygon points="460,0 230,60 460,120" fill="#000" />
                <line x1="0" y1="0" x2="460" y2="120" stroke="#fed100" strokeWidth="22" />
                <line x1="460" y1="0" x2="0" y2="120" stroke="#fed100" strokeWidth="22" />
              </svg>
            </div>
            <div style={{ background: CREAM, padding: '10px 22px 14px' }}>
              <Label colour="#0f2c62" size={22}>Representing</Label>
              <div className="display" style={{ fontSize: fitSize(p.representing, 420, 84, 0.58), lineHeight: 1, textTransform: 'uppercase', color: INK }}>{p.representing}</div>
            </div>
          </div>
        </Plane>
        {/* engineering title block: the theme */}
        <Plane x={70} y={520} z={70} rot={-1} fresh={fresh} enter={{ y: 500 }} delay={1.2} testid="intro-theme">
          <div style={{ width: 500, background: '#0b1f45', border: `5px solid #f7cd68`, outline: `6px solid ${INK}`, color: '#e8f0ff', fontFamily: MONO, boxShadow: `14px 14px 0 ${INK}` }}>
            {[
              ['PROJECT', brand.abbreviation],
              ['DRAWN BY', 'A. GILL'],
              ['SCALE', 'UNNECESSARY'],
            ].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', borderBottom: '2px solid rgba(247,205,104,0.6)', fontSize: 22 }}>
                <span style={{ width: 160, padding: '8px 12px', borderRight: '2px solid rgba(247,205,104,0.6)', color: '#f7cd68' }}>{k}</span>
                <span style={{ padding: '8px 12px', fontWeight: 700 }}>{v}</span>
              </div>
            ))}
            <div style={{ padding: '10px 14px 16px' }}>
              <div style={{ fontSize: 20, color: '#f7cd68', letterSpacing: 3 }}>THEME</div>
              <div className="display" style={{ fontSize: 62, lineHeight: 0.95, textTransform: 'uppercase', color: '#fff' }}>{p.theme || 'Calculated Chaos'}</div>
            </div>
          </div>
        </Plane>
        {/* known issues: both icks */}
        <Plane x={1330} y={190} z={90} rot={2} fresh={fresh} enter={{ x: 700 }} delay={1.4} testid="intro-ick">
          <div style={{ width: 520, background: '#f4f7ff', border: `6px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, color: INK, position: 'relative' }}>
            <div style={{ background: '#e23b2e', color: '#fff', padding: '10px 22px', borderBottom: `5px solid ${INK}` }}>
              <div className="display" style={{ fontSize: 42, textTransform: 'uppercase', lineHeight: 1 }}>Known issues</div>
              <div style={{ fontFamily: MONO, fontSize: 18, letterSpacing: 2 }}>(BIGGEST ICKS · WON’T FIX)</div>
            </div>
            <div style={{ padding: '14px 22px 22px' }}>
              {icks.map((t, i) => (
                <div key={t} style={{ display: 'flex', gap: 14, alignItems: 'baseline', padding: '10px 0', borderBottom: i < icks.length - 1 ? '2px dashed rgba(26,23,20,0.35)' : undefined }}>
                  <span style={{ fontFamily: MONO, fontSize: 24, fontWeight: 800, color: '#e23b2e' }}>#{String(i + 1).padStart(3, '0')}</span>
                  <span className="display" style={{ fontSize: 40, lineHeight: 1.05 }}>{t}</span>
                </div>
              ))}
            </div>
            <div className="display" style={{ position: 'absolute', right: -20, bottom: -30, transform: 'rotate(-12deg)', border: '5px solid #e23b2e', color: '#e23b2e', padding: '2px 14px', fontSize: 34, background: 'rgba(244,247,255,0.9)' }}>REJECTED</div>
          </div>
        </Plane>
        {/* the name: huge extruded gold */}
        <Plane x={0} y={770} z={200} w={1920} fresh={fresh} enter={{ scale: 2.4, y: -80 }} delay={0.15}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <MetalText size={nameSize} face={GOLD_FACE} side="#5d3d06" depth={20} outline={9} testid="intro-name" align="center">{p.name}</MetalText>
          </div>
        </Plane>
      </Stage3D>
    </div>
  );
});

/** Picks the bespoke card for this person (by theme, then id), with a sensible default. */
export function IntroCard({ p, fresh }: CardProps) {
  const theme = p.theme.toLowerCase();
  if (p.isHost || theme.includes('calculated')) return <HostCard p={p} fresh={fresh} />;
  if (theme.includes('expensive') || p.id === 'alise') return <AliseCard p={p} fresh={fresh} />;
  if (theme.includes('organised') || theme.includes('organized') || p.id === 'keisha') return <KeishaCard p={p} fresh={fresh} />;
  return <KeiraCard p={p} fresh={fresh} />;
}
