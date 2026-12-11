/**
 * Opening ceremony — Alise's cinematic introduction (producer, 11 Dec): "Expensive Chaos" treated with absurd
 * prestige. A bespoke motion-graphics sequence choreographed to the announcer's ACTUAL recording
 * (media/show/introduce-alise.mp3, 47.49 s), then a theatre-curtain grand reveal of her card.
 *
 * Everything is a pure function of the narration position `t` (seconds), read every animation frame from the same
 * clock the ceremony uses (the playing file's Web Audio position, or the server-synced wall clock). So it is
 * frame-accurate to the voice, replays exactly from the top when the Host replays the intro, and a TV that
 * reconnects mid-way joins at the right shot. No extra media: SVG, CSS 3D, canvas particles, one three.js crown.
 * No strobing: every flash is a single soft bloom.
 *
 * Phrase timings (speech-energy alignment of the recording, 11 Dec): see `AT` below.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { CeremonyPerson } from '../../../shared/types';
import { Glossy3D } from '../../components/Glossy3D';
import { colourOfId } from '../../components/Portrait';
import { GOLD_BAND, GOLD_FACE, MetalText } from '../IntroCards';

/** Seconds into the narration (measured). */
export const AT = {
  contestant: 0.14,
  numberOne: 1.2,
  representing: 2.84,
  rastas: 4.0,
  hostess: 5.96,
  mostess: 7.16,
  dragons: 8.06,
  dragonsHit: 8.9,
  postcode: 10.2,
  spending: 12.36,
  dubai: 13.46,
  millionaire: 14.08,
  olympic: 15.46,
  gold: 16.24,
  uncovering: 17.06,
  never: 18.8,
  firstClass: 20.64,
  firstClassHit: 20.92,
  legal: 22.3,
  gavel: 22.74,
  family: 24.9,
  arguments: 26.2,
  insists: 27.86,
  care: 29.16,
  despite: 30.58,
  overwhelming: 31.0,
  queen: 33.54,
  empress: 35.96,
  chaos: 38.22,
  ladies: 40.38,
  noise: 42.44,
  theOne: 43.52,
  theOnly: 44.46,
  name: 45.68,
  nameEnd: 47.14,
};
/** The curtains are fully open (and this layer gives way to the card) by here. */
export const ALISE_DONE = 47.6;

// ---------------------------------------------------------------- timeline helpers

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** 0→1 progress of t through [a, b]. */
const p = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeIn = (x: number) => x * x * x;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const backOut = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
/** Fade in over `fin` from `a`, fade out over `fout` ending at `b`. */
const win = (t: number, a: number, b: number, fin = 0.35, fout = 0.35) => Math.min(p(t, a, a + fin), 1 - p(t, b - fout, b));
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
/** A small decaying shake after an impact at `at` (px). */
const shake = (t: number, at: number, amp = 10, len = 0.35) => {
  const k = t - at;
  if (k < 0 || k > len) return 0;
  return Math.sin(k * 80) * amp * (1 - k / len);
};

const INK = '#0b0806';
const CREAM = '#fff4dc';
const GOLD = '#e9c46a';
const DEEP_GOLD = '#b8860b';
const SERIF = "'DM Serif Display', Georgia, serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const full: CSSProperties = { position: 'absolute', inset: 0 };

/** Reads the narration clock every animation frame. */
function useFrameTime(getPos: () => number) {
  const [t, setT] = useState(getPos);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setT(getPos());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [getPos]);
  return t;
}

const Layer = ({ o = 1, style, children }: { o?: number; style?: CSSProperties; children: ReactNode }) =>
  o <= 0.001 ? null : <div style={{ ...full, opacity: o, ...style }}>{children}</div>;

/** Letter-spaced small caps label. */
const Kicker = ({ children, size = 34, colour = GOLD, spacing = 0.5, style }: { children: ReactNode; size?: number; colour?: string; spacing?: number; style?: CSSProperties }) => (
  <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: size, letterSpacing: `${spacing}em`, textTransform: 'uppercase', color: colour, textAlign: 'center', ...style }}>{children}</div>
);

/** Gilded serif headline (a gold face with a dark bevel). */
const Gilt = ({ children, size, style }: { children: ReactNode; size: number; style?: CSSProperties }) => (
  <div
    style={{
      fontFamily: SERIF,
      fontSize: size,
      lineHeight: 0.95,
      textAlign: 'center',
      background: GOLD_FACE,
      WebkitBackgroundClip: 'text',
      backgroundClip: 'text',
      color: 'transparent',
      filter: 'drop-shadow(0 4px 0 #5a3d08) drop-shadow(0 14px 30px rgba(0,0,0,0.6))',
      ...style,
    }}
  >
    {children}
  </div>
);

/** A soft sweep of light across whatever is under it (used once per impact, never looped). */
const Sheen = ({ x, w = 220, angle = 18, o = 0.55 }: { x: number; w?: number; angle?: number; o?: number }) => (
  <div aria-hidden style={{ position: 'absolute', top: -200, bottom: -200, left: x, width: w, transform: `rotate(${angle}deg)`, background: `linear-gradient(90deg, transparent, rgba(255,250,225,${o}), transparent)`, mixBlendMode: 'screen', pointerEvents: 'none' }} />
);

// ---------------------------------------------------------------- the particle canvas (dust, bubbles, embers, coins, vortex, confetti)

type Pt = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; kind: 'dust' | 'bubble' | 'ember' | 'coin' | 'note' | 'doc' | 'confetti'; rot: number; vr: number; colour: string; orbit?: { r: number; a: number; w: number } };
const CONFETTI = ['#ffd86a', '#fff3bf', '#e9c46a', '#b8860b', '#fff4dc', '#f7cd68'];

function Particles({ getPos }: { getPos: () => number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const pts: Pt[] = [];
    let last = getPos();
    let lastWall = performance.now();
    let raf = 0;
    const fired = new Set<string>();
    const add = (q: Partial<Pt> & Pick<Pt, 'kind' | 'x' | 'y'>) => pts.length < 900 && pts.push({ vx: 0, vy: 0, life: 0, max: 3, size: 4, rot: Math.random() * 6.28, vr: 0, colour: GOLD, ...q });
    const once = (key: string, t: number, at: number, fn: () => void) => {
      // Fires when the clock crosses `at` while playing (never as a replay burst on a late join).
      if (!fired.has(key) && t >= at && t - at < 0.6) {
        fired.add(key);
        fn();
      }
    };
    const loop = () => {
      const t = getPos();
      const wall = performance.now();
      const dt = Math.min(0.05, (wall - lastWall) / 1000);
      lastWall = wall;
      if (t < last - 0.5) {
        pts.length = 0; // replayed from the top
        fired.clear();
      }
      last = t;
      // ---- emitters
      const rate = (n: number) => Math.random() < n * dt;
      if (t > -1 && t < 45.6 && rate(18)) add({ kind: 'dust', x: 760 + Math.random() * 400 + (Math.random() - 0.5) * 600, y: 1080 + 10, vx: (Math.random() - 0.5) * 12, vy: -20 - Math.random() * 30, max: 14, size: 1 + Math.random() * 2.5, colour: 'rgba(255,236,190,0.55)' });
      if (t > AT.hostess && t < 7.95) for (let i = 0; i < 3; i++) if (rate(30)) add({ kind: 'bubble', x: 560 + Math.random() * 800, y: 1100, vx: (Math.random() - 0.5) * 20, vy: -160 - Math.random() * 220, max: 4, size: 3 + Math.random() * 9, colour: 'rgba(255,243,191,0.9)' });
      if (t > AT.dragons && t < 9.95) for (let i = 0; i < 4; i++) if (rate(40)) add({ kind: 'ember', x: Math.random() * 1920, y: 1100, vx: 60 + Math.random() * 120, vy: -200 - Math.random() * 260, max: 2.6, size: 2 + Math.random() * 4, colour: Math.random() < 0.5 ? '#ff9a3c' : '#ffd86a' });
      once('millionaire', t, AT.millionaire, () => {
        for (let i = 0; i < 170; i++) {
          const coin = i % 4 !== 0;
          add({ kind: coin ? 'coin' : 'note', x: Math.random() * 1920, y: -60 - Math.random() * 900, vx: (Math.random() - 0.5) * 80, vy: 260 + Math.random() * 380, max: 4.5, size: coin ? 22 + Math.random() * 18 : 70 + Math.random() * 30, vr: (Math.random() - 0.5) * 10, colour: coin ? GOLD : '#c9b26b' });
        }
      });
      if (t > AT.empress && t < AT.chaos) {
        for (let i = 0; i < 2; i++)
          if (rate(26)) {
            const k = Math.random();
            add({ kind: k < 0.55 ? 'coin' : k < 0.8 ? 'note' : 'doc', x: 960, y: 540, max: 9, size: k < 0.55 ? 20 + Math.random() * 16 : 60 + Math.random() * 26, vr: (Math.random() - 0.5) * 6, colour: GOLD, orbit: { r: 980 + Math.random() * 200, a: Math.random() * 6.28, w: 1.1 + Math.random() * 0.9 } });
          }
      }
      once('chaos', t, AT.chaos, () => {
        for (const q of pts)
          if (q.orbit) {
            const out = 900 + Math.random() * 900;
            q.vx = Math.cos(q.orbit.a) * out;
            q.vy = Math.sin(q.orbit.a) * out;
            q.orbit = undefined;
            q.max = q.life + 1.6;
          }
      });
      once('name', t, AT.name, () => {
        for (const side of [-1, 1])
          for (let i = 0; i < 130; i++)
            add({ kind: 'confetti', x: 960 + side * 760, y: 1080, vx: -side * (250 + Math.random() * 700), vy: -900 - Math.random() * 900, max: 4.2, size: 10 + Math.random() * 12, vr: (Math.random() - 0.5) * 16, colour: CONFETTI[i % CONFETTI.length] });
        for (let i = 0; i < 90; i++) {
          const a = Math.random() * 6.28;
          const v = 300 + Math.random() * 900;
          add({ kind: 'confetti', x: 960, y: 520, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 300, max: 3.6, size: 8 + Math.random() * 10, vr: (Math.random() - 0.5) * 16, colour: CONFETTI[i % CONFETTI.length] });
        }
      });
      // ---- update + draw
      ctx.clearRect(0, 0, 1920, 1080);
      for (let i = pts.length - 1; i >= 0; i--) {
        const q = pts[i];
        q.life += dt;
        if (q.life > q.max) {
          pts.splice(i, 1);
          continue;
        }
        if (q.orbit) {
          q.orbit.r = Math.max(80, q.orbit.r - 260 * dt);
          q.orbit.a += q.orbit.w * dt * (900 / Math.max(160, q.orbit.r));
          q.x = 960 + Math.cos(q.orbit.a) * q.orbit.r;
          q.y = 540 + Math.sin(q.orbit.a) * q.orbit.r * 0.55;
        } else {
          if (q.kind === 'coin' || q.kind === 'note' || q.kind === 'confetti' || q.kind === 'doc') q.vy += (q.kind === 'confetti' ? 900 : 300) * dt;
          if (q.kind === 'confetti') {
            q.vx *= 1 - 1.6 * dt;
            q.vy = Math.min(q.vy, 380);
          }
          q.x += q.vx * dt;
          q.y += q.vy * dt;
        }
        q.rot += q.vr * dt;
        const fade = Math.min(1, q.life / 0.25, (q.max - q.life) / 0.6);
        ctx.globalAlpha = clamp(fade);
        if (q.kind === 'dust' || q.kind === 'ember' || q.kind === 'bubble') {
          ctx.beginPath();
          ctx.arc(q.x, q.y, q.size, 0, 6.283);
          if (q.kind === 'bubble') {
            ctx.strokeStyle = q.colour;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          } else {
            ctx.fillStyle = q.colour;
            ctx.shadowColor = q.colour;
            ctx.shadowBlur = q.kind === 'ember' ? 12 : 6;
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        } else if (q.kind === 'coin') {
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.scale(Math.cos(q.rot), 1);
          const g = ctx.createLinearGradient(-q.size, -q.size, q.size, q.size);
          g.addColorStop(0, '#fff3bf');
          g.addColorStop(0.5, '#e9b949');
          g.addColorStop(1, '#8a5f0b');
          ctx.fillStyle = g;
          ctx.strokeStyle = '#3b2706';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, q.size / 2, 0, 6.283);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, q.size / 3.2, 0, 6.283);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          if (q.kind === 'confetti') {
            ctx.scale(1, Math.cos(q.rot * 1.7));
            ctx.fillStyle = q.colour;
            ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2);
          } else {
            const w = q.size;
            const h = q.kind === 'note' ? w * 0.48 : w * 1.3;
            ctx.fillStyle = q.kind === 'note' ? '#d9c98a' : '#fbfaf3';
            ctx.strokeStyle = '#2a1d0b';
            ctx.lineWidth = 2;
            ctx.fillRect(-w / 2, -h / 2, w, h);
            ctx.strokeRect(-w / 2, -h / 2, w, h);
            ctx.strokeStyle = q.kind === 'note' ? '#8a6a1a' : '#9a958a';
            if (q.kind === 'note') {
              ctx.beginPath();
              ctx.arc(0, 0, h * 0.28, 0, 6.283);
              ctx.stroke();
            } else for (let k = 1; k < 5; k++) ctx.strokeRect(-w * 0.35, -h / 2 + (h * k) / 5.5, w * 0.7, 0.5);
          }
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [getPos]);
  return <canvas ref={ref} width={1920} height={1080} aria-hidden style={{ ...full, zIndex: 30, pointerEvents: 'none' }} />;
}

// ---------------------------------------------------------------- set pieces (SVG)

/** A laurel branch of gilded leaves; `grow` 0→1 reveals the leaves from the base up. */
function Laurel({ grow, flip = false }: { grow: number; flip?: boolean }) {
  const leaves = 11;
  return (
    <g transform={flip ? 'translate(600,0) scale(-1,1)' : undefined}>
      <path d="M300 560 C 150 520, 70 380, 110 170" fill="none" stroke="#8a5f0b" strokeWidth={7} strokeLinecap="round" strokeDasharray={600} strokeDashoffset={600 * (1 - clamp(grow * 1.3))} />
      {Array.from({ length: leaves }, (_, i) => {
        const k = i / (leaves - 1);
        const show = clamp((grow - k * 0.75) / 0.25);
        const x = 300 - 190 * Math.sin(k * 1.35) - 10 * k;
        const y = 560 - 390 * k;
        const a = -40 - 50 * k;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${a}) scale(${show})`} opacity={show}>
            <ellipse cx={-34} cy={0} rx={38} ry={13} fill="url(#leafGold)" stroke="#5a3d08" strokeWidth={3} transform="rotate(-28)" />
            <ellipse cx={30} cy={-6} rx={34} ry={12} fill="url(#leafGold)" stroke="#5a3d08" strokeWidth={3} transform="rotate(32)" />
          </g>
        );
      })}
    </g>
  );
}

/** Stylised dragon silhouette (generic wings and tail — no franchise imagery). */
const DRAGON = 'M20 200 C 120 180, 200 150, 260 120 C 300 60, 380 10, 470 0 C 430 60, 420 100, 430 130 C 500 90, 600 70, 700 80 C 620 120, 560 160, 530 200 C 600 210, 660 240, 700 290 C 620 270, 560 262, 500 262 C 470 300, 420 330, 360 340 C 300 380, 200 400, 80 380 C 160 360, 230 330, 270 290 C 200 280, 110 250, 20 200 Z';

/** The Dubai skyline in silhouette (generic towers, one needle). */
function Skyline({ rise }: { rise: number }) {
  const towers: [number, number, number][] = [
    [0, 140, 300], [120, 90, 420], [205, 120, 360], [330, 80, 520], [415, 110, 440], [540, 70, 600], [620, 130, 380],
    [1180, 120, 460], [1300, 90, 560], [1395, 140, 400], [1540, 85, 620], [1630, 120, 470], [1760, 160, 360],
  ];
  return (
    <svg width={1920} height={900} viewBox="0 0 1920 900" style={{ position: 'absolute', left: 0, bottom: 0, transform: `translateY(${(1 - easeOut(rise)) * 700}px)` }} aria-hidden>
      <defs>
        <linearGradient id="towerGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9a0" />
          <stop offset="0.35" stopColor="#c48f1c" />
          <stop offset="1" stopColor="#1a1206" />
        </linearGradient>
      </defs>
      {towers.map(([x, w, h], i) => (
        <g key={i}>
          <rect x={x} y={900 - h} width={w} height={h} fill="url(#towerGold)" stroke="#2a1d0b" strokeWidth={4} />
          {Array.from({ length: Math.floor(h / 46) }, (_, r) => (
            <rect key={r} x={x + 14} y={900 - h + 20 + r * 46} width={w - 28} height={10} fill="rgba(255,250,220,0.35)" />
          ))}
        </g>
      ))}
      {/* the needle */}
      <path d="M960 40 L 980 330 L 1010 330 L 1030 560 L 1070 560 L 1100 900 L 820 900 L 850 560 L 890 560 L 910 330 L 940 330 Z" fill="url(#towerGold)" stroke="#2a1d0b" strokeWidth={5} />
      <path d="M960 40 L 962 0" stroke="#ffe9a0" strokeWidth={6} />
    </svg>
  );
}

/** Pleated red velvet curtain half (left or right), with a gold fringe. */
function Curtain({ side, open, sway }: { side: 'left' | 'right'; open: number; sway: number }) {
  const left = side === 'left';
  const x = (left ? -1 : 1) * easeInOut(open) * 1040;
  const skew = (left ? -1 : 1) * (Math.sin(open * Math.PI) * 9 + sway);
  return (
    <div
      aria-hidden
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        [left ? 'left' : 'right']: 0,
        width: 990,
        transform: `translateX(${x}px) skewX(${skew}deg)`,
        transformOrigin: left ? 'top left' : 'top right',
        background: `repeating-linear-gradient(90deg, #4a0408 0px, #8e0f18 38px, #c4202c 62px, #8e0f18 86px, #4a0408 124px)`,
        boxShadow: left ? 'inset -40px 0 80px rgba(0,0,0,0.65), 18px 0 40px rgba(0,0,0,0.6)' : 'inset 40px 0 80px rgba(0,0,0,0.65), -18px 0 40px rgba(0,0,0,0.6)',
        zIndex: 20,
      }}
    >
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 46, background: 'repeating-linear-gradient(90deg, #ffd86a 0 6px, #b8860b 6px 10px)', boxShadow: '0 -6px 14px rgba(0,0,0,0.5)' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.55), transparent 18%, transparent 70%, rgba(0,0,0,0.45))' }} />
    </div>
  );
}

// ---------------------------------------------------------------- the sequence

export function AliseSequence({ getPos, person }: { getPos: () => number; person: CeremonyPerson }) {
  const t = useFrameTime(getPos);
  const accent = colourOfId(person.colour).hex;
  if (t >= ALISE_DONE) return null;

  // Camera: a slow push through every shot plus a small shake on the big impacts.
  const sx = shake(t, AT.numberOne, 12) + shake(t, AT.millionaire, 10) + shake(t, AT.never, 14) + shake(t, AT.gavel, 8) + shake(t, AT.chaos, 16) + shake(t, AT.name, 10);
  const sy = shake(t + 0.05, AT.numberOne, 8) + shake(t + 0.05, AT.chaos, 10) + shake(t + 0.05, AT.never, 6);

  // Background colour script (black lacquer is home; each shot lights its own world).
  const bg =
    t < AT.hostess - 0.2 ? 'radial-gradient(ellipse at 50% 45%, #1d1408 0%, #080503 60%, #000 100%)'
    : t < 7.9 ? 'radial-gradient(ellipse at 50% 70%, #3a2a0c 0%, #120b04 60%, #000 100%)'
    : t < 9.95 ? `radial-gradient(ellipse at 50% 100%, rgba(255,120,30,${0.55 * win(t, 7.9, 9.95, 0.3, 0.4)}) 0%, #1a0703 55%, #000 100%)`
    : t < AT.spending ? 'linear-gradient(180deg, #8b8a86 0%, #b9b5ac 60%, #a39e93 100%)'
    : t < 15.4 ? `linear-gradient(180deg, #120a03 0%, #5a3208 ${lerp(70, 35, p(t, 12.4, 13.6))}%, #e8a33a 100%)`
    : t < 20.4 ? 'radial-gradient(ellipse at 50% 35%, #182447 0%, #0a1020 60%, #020308 100%)'
    : t < 27.6 ? 'radial-gradient(ellipse at 50% 40%, #213a2c 0%, #0c1711 60%, #030604 100%)'
    : t < 30.4 ? 'radial-gradient(ellipse at 50% 50%, #3a4048 0%, #15181c 70%, #08090b 100%)'
    : t < 33.3 ? 'radial-gradient(ellipse at 50% 50%, #2b1b10 0%, #120a05 70%, #050302 100%)'
    : t < 35.8 ? 'radial-gradient(ellipse at 50% 35%, #6e0c14 0%, #2a0306 60%, #0a0102 100%)'
    : t < 39.4 ? 'radial-gradient(ellipse at 50% 50%, #2a1d08 0%, #0b0703 60%, #000 100%)'
    : t < AT.name - 0.1 ? '#000'
    : 'transparent'; // the curtains part onto her card, which is already on the stage behind them

  return (
    <div data-testid="alise-sequence" data-t={t.toFixed(1)} style={{ ...full, background: t < AT.name - 0.1 ? '#000' : 'transparent', overflow: 'hidden', zIndex: 5, pointerEvents: 'none' }}>
      <svg width={0} height={0} aria-hidden style={{ position: 'absolute' }}>
        <defs>
          <linearGradient id="leafGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3bf" />
            <stop offset="0.5" stopColor="#e9b949" />
            <stop offset="1" stopColor="#8a5f0b" />
          </linearGradient>
        </defs>
      </svg>
      <div style={{ ...full, background: bg, transition: t < AT.name - 0.2 ? 'background 0.35s linear' : 'none' }} />
      <div style={{ ...full, transform: `translate(${sx}px, ${sy}px)` }}>
        {t >= -0.5 && t < 2.9 && <ShotNumberOne t={t} />}
        {t >= 2.6 && t < 5.95 && <ShotRastas t={t} />}
        {t >= 5.7 && t < 8.0 && <ShotHostess t={t} />}
        {t >= 7.8 && t < 10.0 && <ShotDragons t={t} />}
        {t >= 9.95 && t < 12.6 && <ShotPostcode t={t} />}
        {t >= 12.3 && t < 15.6 && <ShotDubai t={t} />}
        {t >= 15.3 && t < 20.5 && <ShotGold t={t} accent={accent} />}
        {t >= 20.4 && t < 27.7 && <ShotLaw t={t} />}
        {t >= 27.5 && t < 30.6 && <ShotCare t={t} />}
        {t >= 30.3 && t < 33.5 && <ShotEvidence t={t} />}
        {t >= 33.3 && t < 36.0 && <ShotQueen t={t} />}
        {t >= 35.8 && t < 39.6 && <ShotEmpress t={t} />}
        {t >= 40.1 && <ShotTheatre t={t} />}
      </div>
      <Particles getPos={getPos} />
      {/* film grain + vignette: one consistent lens over everything */}
      <div aria-hidden style={{ ...full, zIndex: 40, pointerEvents: 'none', opacity: 1 - p(t, AT.name, AT.name + 1.2), background: 'radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)' }} />
    </div>
  );
}

// ---- 0.0 – 2.9  "Contestant… NUMBER ONE!"
function ShotNumberOne({ t }: { t: number }) {
  const line = easeOut(p(t, 0.15, 1.0));
  const hit = p(t, AT.numberOne, AT.numberOne + 0.4);
  const out = p(t, 2.35, 2.85);
  return (
    <Layer o={1 - out}>
      {/* the gold light-line */}
      <div style={{ position: 'absolute', left: 960 - 760 * line, width: 1520 * line, top: 539, height: 3, background: 'linear-gradient(90deg, transparent, #ffe9a0, transparent)', boxShadow: '0 0 30px 6px rgba(255,214,120,0.55)', opacity: 1 - hit * 0.85 }} />
      <Kicker size={40} spacing={lerp(0.4, 0.75, p(t, 0.2, 2.4))} style={{ position: 'absolute', left: 0, right: 0, top: 220 - hit * 60, opacity: win(t, 0.25, 3, 0.5, 0.01), color: CREAM }}>
        Contestant
      </Kicker>
      {hit > 0 && (
        <>
          <div style={{ position: 'absolute', left: 960 - 900 * hit, top: 540 - 900 * hit, width: 1800 * hit, height: 1800 * hit, borderRadius: '50%', border: `${8 * (1 - hit) + 1}px solid rgba(255,220,140,${0.7 * (1 - hit)})` }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 250, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 30, transform: `scale(${lerp(1.8, 1, backOut(hit)) * (1 + out * 2.2)})`, transformOrigin: '50% 60%', opacity: hit }}>
            <div style={{ fontFamily: SERIF, fontSize: 170, color: GOLD, marginBottom: 90, fontStyle: 'italic' }}>Nº</div>
            <div style={{ position: 'relative', overflow: 'hidden' }}>
              <MetalText size={640} face={GOLD_FACE} side="#6b4a10" depth={20} outline={9}>1</MetalText>
              <Sheen x={lerp(-300, 520, p(t, AT.numberOne + 0.2, AT.numberOne + 1.0))} />
            </div>
          </div>
        </>
      )}
    </Layer>
  );
}

// ---- 2.6 – 5.95  "Representing… THE READING RASTAS!"
function ShotRastas({ t }: { t: number }) {
  const grow = easeOut(p(t, AT.representing, AT.rastas));
  const ribbon = easeOut(p(t, AT.rastas, AT.rastas + 0.55));
  const stamp = backOut(p(t, 4.45, 4.75));
  const o = win(t, 2.6, 5.95, 0.3, 0.4);
  const push = lerp(0.92, 1.06, p(t, 2.6, 5.95));
  return (
    <Layer o={o} style={{ transform: `scale(${push})` }}>
      <Kicker size={36} spacing={0.6} style={{ position: 'absolute', left: 0, right: 0, top: 80, opacity: p(t, 2.9, 3.3), color: CREAM }}>Representing</Kicker>
      <svg width={600} height={600} viewBox="0 0 600 600" style={{ position: 'absolute', left: 660, top: 150 }} aria-hidden>
        <Laurel grow={grow} />
        <Laurel grow={grow} flip />
        {/* shield + monogram */}
        <g transform={`translate(300 300) scale(${easeOut(p(t, 3.0, 3.6))})`}>
          <path d="M-130 -150 L 130 -150 L 130 10 C 130 110, 40 160, 0 185 C -40 160, -130 110, -130 10 Z" fill="#0e0a05" stroke="url(#leafGold)" strokeWidth={14} />
          <path d="M-104 -124 L 104 -124 L 104 8 C 104 92, 32 134, 0 154 C -32 134, -104 92, -104 8 Z" fill="none" stroke="#5a3d08" strokeWidth={3} />
          <text x={0} y={40} textAnchor="middle" fontFamily={SERIF} fontSize={150} fill="url(#leafGold)">RR</text>
          {/* tiny team-colour bar */}
          <rect x={-60} y={-104} width={40} height={10} fill="#c8102e" />
          <rect x={-20} y={-104} width={40} height={10} fill="#ffd100" />
          <rect x={20} y={-104} width={40} height={10} fill="#009b3a" />
        </g>
      </svg>
      {/* the ribbon */}
      <div style={{ position: 'absolute', left: 960 - 760, width: 1520, top: 720, height: 170, clipPath: `inset(0 ${50 * (1 - ribbon)}% 0 ${50 * (1 - ribbon)}%)`, transform: `scale(${1 + 0.18 * (1 - stamp)})` }}>
        <svg width={1520} height={170} viewBox="0 0 1520 170" aria-hidden style={{ position: 'absolute', inset: 0 }}>
          <path d="M0 40 L 120 40 L 90 95 L 120 150 L 0 150 Z" fill="#6e0a12" stroke="#2a0306" strokeWidth={4} />
          <path d="M1520 40 L 1400 40 L 1430 95 L 1400 150 L 1520 150 Z" fill="#6e0a12" stroke="#2a0306" strokeWidth={4} />
          <path d="M100 20 Q 760 -10 1420 20 L 1420 140 Q 760 110 100 140 Z" fill="#9b111e" stroke="url(#leafGold)" strokeWidth={8} />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 34, textAlign: 'center', fontFamily: SERIF, fontSize: 86, letterSpacing: '0.04em', color: CREAM, textShadow: '0 4px 0 #4a0408' }}>THE READING RASTAS</div>
      </div>
    </Layer>
  );
}

// ---- 5.7 – 8.0  "The hostess with the mostess!"
function ShotHostess({ t }: { t: number }) {
  const lift = easeInOut(p(t, AT.hostess + 0.05, AT.hostess + 0.75));
  const o = win(t, 5.7, 8.0, 0.25, 0.3);
  const pop = backOut(p(t, AT.mostess, AT.mostess + 0.35));
  return (
    <Layer o={o}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 210, opacity: lift }}>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 120, color: CREAM, textAlign: 'center', textShadow: '0 0 40px rgba(255,214,120,0.45)' }}>The hostess</div>
        <div style={{ fontFamily: SERIF, fontSize: 60, color: GOLD, textAlign: 'center', letterSpacing: '0.3em', margin: '6px 0' }}>WITH THE</div>
        <div style={{ transform: `scale(${pop ? lerp(0.6, 1, pop) : 0.6})`, opacity: pop }}>
          <Gilt size={210}>MOSTESS</Gilt>
        </div>
      </div>
      {/* the silver cloche lifting off its platter */}
      <svg width={760} height={420} viewBox="0 0 760 420" style={{ position: 'absolute', left: 580, top: 640 }} aria-hidden>
        <defs>
          <linearGradient id="silver" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.45" stopColor="#c9ccd2" />
            <stop offset="1" stopColor="#5d6168" />
          </linearGradient>
        </defs>
        <ellipse cx={380} cy={330} rx={360} ry={46} fill="url(#silver)" stroke="#2a2c30" strokeWidth={5} />
        <g transform={`translate(0 ${-lift * 520}) rotate(${-lift * 14} 380 300)`} opacity={1 - p(t, AT.hostess + 0.5, AT.hostess + 0.9)}>
          <path d="M70 320 C 70 120, 690 120, 690 320 Z" fill="url(#silver)" stroke="#2a2c30" strokeWidth={6} />
          <circle cx={380} cy={140} r={26} fill="url(#silver)" stroke="#2a2c30" strokeWidth={5} />
        </g>
      </svg>
      <div aria-hidden style={{ position: 'absolute', left: 560, right: 560, top: 640, height: 300, background: 'radial-gradient(ellipse at 50% 100%, rgba(255,236,170,0.55), transparent 70%)', opacity: lift * (1 - p(t, 7.4, 8)) }} />
    </Layer>
  );
}

// ---- 7.8 – 10.0  "The Mother of Dragons!"
function ShotDragons({ t }: { t: number }) {
  const o = win(t, 7.8, 10.0, 0.25, 0.4);
  const fly = p(t, AT.dragons - 0.1, 9.7);
  const hit = backOut(p(t, AT.dragonsHit, AT.dragonsHit + 0.3));
  return (
    <Layer o={o}>
      <svg width={720} height={420} viewBox="0 0 720 420" style={{ position: 'absolute', left: lerp(-800, 1900, easeInOut(fly)), top: lerp(260, 60, fly), transform: `scale(${lerp(0.7, 1.5, fly)}) rotate(${lerp(8, -10, fly)}deg)`, filter: 'drop-shadow(0 0 18px rgba(255,120,30,0.9)) drop-shadow(0 30px 40px rgba(0,0,0,0.7))' }} aria-hidden>
        <defs>
          <linearGradient id="dragonFire" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff7a1a" />
            <stop offset="0.5" stopColor="#7a1a05" />
            <stop offset="1" stopColor="#1a0503" />
          </linearGradient>
        </defs>
        <path d={DRAGON} fill="url(#dragonFire)" stroke="#ffb347" strokeWidth={6} strokeLinejoin="round" />
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 380 }}>
        <Kicker size={44} spacing={0.5} colour="#ffcf8a" style={{ opacity: p(t, AT.dragons, AT.dragons + 0.3) }}>The Mother of</Kicker>
        <div style={{ transform: `scale(${hit ? lerp(1.4, 1, hit) : 1.4})`, opacity: hit, marginTop: 10 }}>
          <div style={{ fontFamily: SERIF, fontSize: 250, lineHeight: 1, textAlign: 'center', background: 'linear-gradient(180deg, #fff3bf 0%, #ffb347 45%, #e2521b 75%, #7a1a05 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 0 30px rgba(255,120,30,0.6)) drop-shadow(0 6px 0 #3a0c02)' }}>DRAGONS</div>
        </div>
      </div>
    </Layer>
  );
}

// ---- 9.95 – 12.6  "A woman with a Reading postcode…" (deliberately humble)
function ShotPostcode({ t }: { t: number }) {
  const inn = easeOut(p(t, AT.postcode - 0.1, AT.postcode + 0.5));
  const whip = easeIn(p(t, AT.spending - 0.05, AT.spending + 0.25));
  const swing = Math.sin((t - AT.postcode) * 3.2) * 2.2 * Math.exp(-(t - AT.postcode) * 0.9);
  return (
    <Layer o={1 - p(t, 12.35, 12.6)} style={{ transform: `translateX(${-whip * 1900}px)` }}>
      <div style={{ position: 'absolute', left: 560, top: 380, width: 800, transform: `translateY(${(1 - inn) * 60}px) rotate(${swing}deg)`, transformOrigin: '50% -200px', opacity: inn }}>
        <div style={{ position: 'absolute', left: 150, top: -400, width: 14, height: 400, background: '#5f6266' }} />
        <div style={{ position: 'absolute', right: 150, top: -400, width: 14, height: 400, background: '#5f6266' }} />
        <div style={{ background: '#fdfdfb', border: '10px solid #111', borderRadius: 10, padding: '22px 40px 26px', boxShadow: '0 20px 40px rgba(0,0,0,0.25)' }}>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 120, color: '#111', letterSpacing: '-0.01em', lineHeight: 1 }}>Reading</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 10 }}>
            <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: 64, color: '#c8102e' }}>RG</span>
            <span style={{ fontFamily: SANS, fontSize: 30, color: '#444' }}>Borough Council</span>
          </div>
        </div>
      </div>
    </Layer>
  );
}

// ---- 12.3 – 15.6  "…and the spending habits of a Dubai MILLIONAIRE!"
function ShotDubai({ t }: { t: number }) {
  const rise = p(t, AT.spending, 14.0);
  const o = win(t, 12.3, 15.6, 0.15, 0.4);
  const dubai = easeOut(p(t, AT.dubai, AT.dubai + 0.4));
  const mill = backOut(p(t, AT.millionaire, AT.millionaire + 0.35));
  const count = Math.floor(9_999_999 * easeIn(p(t, 12.6, AT.millionaire)));
  return (
    <Layer o={o}>
      <div aria-hidden style={{ position: 'absolute', left: 760, top: lerp(700, 240, easeOut(rise)), width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, #fff6cf 0%, #ffc85a 45%, rgba(255,160,40,0) 70%)' }} />
      <Skyline rise={rise} />
      <Kicker size={40} spacing={0.35} colour={CREAM} style={{ position: 'absolute', left: 0, right: 0, top: 100, opacity: p(t, 12.5, 12.9) }}>The spending habits of a</Kicker>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, opacity: dubai, transform: `translateY(${(1 - dubai) * 30}px)` }}>
        <Gilt size={130} style={{ letterSpacing: '0.35em' }}>DUBAI</Gilt>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', opacity: mill, transform: `scale(${mill ? lerp(1.6, 1, mill) : 1.6})` }}>
        <div style={{ position: 'relative', overflow: 'hidden', padding: '0 20px' }}>
          <MetalText size={250} face={GOLD_FACE} side="#5d3d06" depth={16} outline={8} align="center">Millionaire!</MetalText>
          <Sheen x={lerp(-400, 1700, p(t, AT.millionaire + 0.15, AT.millionaire + 1.1))} w={260} />
        </div>
      </div>
      {/* the meter */}
      <div style={{ position: 'absolute', right: 40, top: 26, fontFamily: MONO, fontSize: 30, fontWeight: 800, color: '#ffe9a0', background: 'rgba(0,0,0,0.55)', border: '3px solid #b8860b', borderRadius: 10, padding: '8px 18px', opacity: p(t, 12.6, 12.9) }}>
        SPENT TODAY £{count.toLocaleString('en-GB')}
      </div>
    </Layer>
  );
}

// ---- 15.3 – 20.5  "An Olympic gold medallist in uncovering information she was NEVER supposed to know."
function ShotGold({ t, accent }: { t: number; accent: string }) {
  const o = win(t, 15.3, 20.5, 0.3, 0.4);
  const k = t - AT.olympic;
  const swing = k < 0 ? -60 : -60 * Math.exp(-k * 1.6) * Math.cos(k * 4.2);
  const drop = easeOut(p(t, AT.olympic, AT.olympic + 0.6));
  const aside = easeInOut(p(t, AT.uncovering, AT.uncovering + 0.6));
  const unredact = p(t, 17.6, 18.5);
  const stamp = backOut(p(t, AT.never, AT.never + 0.22));
  const files = ['CLASSIFIED', 'FAMILY ONLY', 'DO NOT TELL HER', 'SEALED']; // never her name before the payoff
  const secrets = [
    ['the surprise party', 'the real price', 'who ate the last one', 'the group chat'],
    ['the other group chat', 'the seating plan', 'what was REALLY said', 'the receipts'],
    ['the Christmas list', 'the second group chat', 'the actual budget', 'the voice notes'],
    ['everything', 'all of it', 'yes, that too', 'she already knows'],
  ];
  return (
    <Layer o={o}>
      {/* the medal on its ribbon */}
      <div style={{ position: 'absolute', left: lerp(760, 300, aside), top: lerp(-600, 60, drop), width: 400, transform: `rotate(${swing}deg) scale(${lerp(1, 0.78, aside)})`, transformOrigin: '50% 0' }}>
        <div style={{ margin: '0 auto', width: 120, height: 420, background: `linear-gradient(90deg, ${accent} 0 33%, #fff4dc 33% 66%, ${accent} 66%)`, border: '4px solid #2a1d0b', borderTop: 0 }} />
        <svg width={400} height={400} viewBox="0 0 400 400" style={{ marginTop: -40 }} aria-hidden>
          <defs>
            <path id="rim" d="M200 200 m -150 0 a 150 150 0 1 1 300 0 a 150 150 0 1 1 -300 0" />
          </defs>
          <circle cx={200} cy={200} r={190} fill="url(#leafGold)" stroke="#5a3d08" strokeWidth={8} />
          <circle cx={200} cy={200} r={125} fill="none" stroke="#5a3d08" strokeWidth={4} />
          <text fontFamily={SANS} fontWeight={800} fontSize={24} letterSpacing={5} fill="#5a3d08">
            <textPath href="#rim">OLYMPIC CHAMPION · INFORMATION RETRIEVAL ·</textPath>
          </text>
          <text x={200} y={228} textAnchor="middle" fontFamily={SERIF} fontSize={110} fill="#5a3d08">1st</text>
        </svg>
        <div style={{ position: 'absolute', left: 0, top: 380, width: 400, height: 400, overflow: 'hidden', borderRadius: '50%', pointerEvents: 'none' }}>
          <Sheen x={lerp(-300, 520, p(t, AT.gold, AT.gold + 0.7))} />
        </div>
      </div>
      <Kicker size={36} spacing={0.4} colour={CREAM} style={{ position: 'absolute', left: 0, right: 0, top: 70, opacity: win(t, 15.5, 17.2, 0.3, 0.3) }}>Olympic gold medallist</Kicker>
      {/* the files she was never supposed to see */}
      {files.map((f, i) => {
        const fin = easeOut(p(t, AT.uncovering + i * 0.18, AT.uncovering + 0.5 + i * 0.18));
        return (
          <div key={f} style={{ position: 'absolute', left: 860 + i * 230, top: 280 + (i % 2) * 70, width: 300, transform: `translateY(${(1 - fin) * 700}px) rotate(${-8 + i * 5}deg)`, opacity: fin, background: '#e8c98a', border: '5px solid #3a2a10', borderRadius: 6, padding: '16px 18px 22px', boxShadow: '10px 12px 0 rgba(0,0,0,0.45)' }}>
            <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 22, color: '#a01d14', letterSpacing: '0.12em' }}>{f}</div>
            {[0, 1, 2, 3].map((r) => (
              <div key={r} style={{ position: 'relative', height: 26, marginTop: 8, fontFamily: MONO, fontSize: 19, fontWeight: 700, color: '#1a1206', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                {secrets[i][r]}
                <div style={{ position: 'absolute', inset: '3px 0', background: '#111', transform: `scaleX(${1 - clamp(unredact * 1.6 - r * 0.15)})`, transformOrigin: 'right' }} />
              </div>
            ))}
          </div>
        );
      })}
      {stamp > 0 && (
        <div style={{ position: 'absolute', left: 300, top: 660, whiteSpace: 'nowrap', transform: `rotate(-6deg) scale(${lerp(2.4, 1, stamp)})`, opacity: clamp(stamp), border: '12px solid #e0261f', borderRadius: 14, padding: '10px 34px 16px', color: '#e0261f', fontFamily: SANS, fontWeight: 900, fontSize: 92, letterSpacing: '0.04em', background: 'rgba(20,0,0,0.35)' }}>
          NEVER SUPPOSED TO KNOW
        </div>
      )}
    </Layer>
  );
}

// ---- 20.4 – 27.7  "A FIRST-CLASS law graduate… exclusively to winning family arguments!"
function ShotLaw({ t }: { t: number }) {
  const o = win(t, 20.4, 27.7, 0.3, 0.4);
  const cert = backOut(p(t, AT.firstClass, AT.firstClass + 0.5));
  const gavelK = t - AT.gavel;
  // Raised (+38°) → strikes the block exactly on the beat (0°) → a small rebound.
  const gavel = gavelK < -0.3 ? 38 : gavelK < 0 ? lerp(38, 0, easeIn(p(t, AT.gavel - 0.3, AT.gavel))) : 9 * Math.exp(-gavelK * 6) * Math.abs(Math.sin(gavelK * 14));
  const board = easeOut(p(t, AT.family, AT.family + 0.5));
  const tip = easeInOut(p(t, AT.arguments - 0.2, AT.arguments + 0.4));
  const won = Math.floor(lerp(0, 247, easeOut(p(t, AT.family + 0.2, AT.arguments + 0.3))));
  const closed = backOut(p(t, 26.55, 26.8));
  const certAside = easeInOut(p(t, AT.legal, AT.legal + 0.6));
  return (
    <Layer o={o}>
      {/* the certificate */}
      <div style={{ position: 'absolute', left: lerp(460, 120, certAside), top: lerp(170, 150, certAside), width: 1000, transform: `scale(${lerp(0.5, 1, cert) * lerp(1, 0.7, certAside)}) rotate(${lerp(-6, -2, cert)}deg)`, transformOrigin: '0 0', opacity: clamp(cert) }}>
        <div style={{ background: '#fbf6e6', border: '14px double #8a5f0b', padding: '36px 50px 44px', textAlign: 'center', boxShadow: '20px 24px 0 rgba(0,0,0,0.5)' }}>
          <div style={{ fontFamily: SERIF, fontSize: 40, color: '#5a3d08', letterSpacing: '0.2em' }}>BACHELOR OF LAWS</div>
          <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 36, color: '#3a2a10', margin: '10px 0' }}>with</div>
          <div style={{ fontFamily: SERIF, fontSize: 120, color: '#1a1206', lineHeight: 1 }}>First Class</div>
          <div style={{ fontFamily: SERIF, fontSize: 52, color: '#1a1206' }}>Honours</div>
          <div style={{ fontFamily: SANS, fontSize: 22, color: '#5a3d08', marginTop: 16, letterSpacing: '0.3em' }}>AWARDED TO CONTESTANT Nº 1</div>
        </div>
        <svg width={170} height={230} viewBox="0 0 170 230" style={{ position: 'absolute', right: 40, bottom: -90 }} aria-hidden>
          <path d="M55 110 L 30 225 L 70 195 L 85 228 L 100 195 L 140 225 L 115 110 Z" fill="#9b111e" stroke="#2a0306" strokeWidth={4} />
          <circle cx={85} cy={85} r={78} fill="url(#leafGold)" stroke="#5a3d08" strokeWidth={6} />
          <text x={85} y={102} textAnchor="middle" fontFamily={SERIF} fontSize={52} fill="#5a3d08">1st</text>
        </svg>
      </div>
      {/* the gavel */}
      <svg width={420} height={320} viewBox="0 0 420 320" style={{ position: 'absolute', left: 1380, top: 140, opacity: p(t, AT.legal, AT.legal + 0.3) }} aria-hidden>
        <rect x={20} y={262} width={170} height={40} rx={8} fill="#5b3216" stroke="#1a0d05" strokeWidth={5} />
        <g transform={`translate(360 200) rotate(${gavel})`}>
          <rect x={-250} y={-11} width={250} height={22} rx={10} fill="#7a4520" stroke="#1a0d05" strokeWidth={5} />
          <rect x={-300} y={-62} width={78} height={124} rx={16} fill="#8b4f25" stroke="#1a0d05" strokeWidth={6} />
          <rect x={-300} y={-62} width={78} height={22} rx={8} fill="url(#leafGold)" stroke="#1a0d05" strokeWidth={4} />
          <rect x={-300} y={40} width={78} height={22} rx={8} fill="url(#leafGold)" stroke="#1a0d05" strokeWidth={4} />
        </g>
      </svg>
      {gavelK > 0 && gavelK < 0.6 && <div aria-hidden style={{ position: 'absolute', left: 1480 - 200 * p(t, AT.gavel, AT.gavel + 0.6), top: 420 - 200 * p(t, AT.gavel, AT.gavel + 0.6), width: 400 * p(t, AT.gavel, AT.gavel + 0.6), height: 400 * p(t, AT.gavel, AT.gavel + 0.6), borderRadius: '50%', border: `4px solid rgba(255,230,170,${1 - p(t, AT.gavel, AT.gavel + 0.6)})` }} />}
      <Kicker size={34} spacing={0.3} colour={CREAM} style={{ position: 'absolute', left: 1180, right: 60, top: 520, textAlign: 'left', opacity: win(t, AT.legal + 0.2, 25.0, 0.3, 0.3) }}>Legal expertise dedicated to…</Kicker>
      {/* the scoreboard + the scales */}
      <div style={{ position: 'absolute', left: 860, top: 560, width: 980, opacity: board, transform: `translateY(${(1 - board) * 80}px)` }}>
        <div style={{ background: '#0c0a08', border: '6px solid #b8860b', borderRadius: 14, padding: '18px 30px', boxShadow: '0 0 40px rgba(255,214,120,0.25)' }}>
          <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 34, color: GOLD, letterSpacing: '0.3em' }}>FAMILY ARGUMENTS</div>
          <div style={{ display: 'flex', gap: 60, marginTop: 8, fontFamily: MONO, fontWeight: 800, fontSize: 84, color: '#ffe9a0' }}>
            <span>WON {won}</span>
            <span style={{ color: '#7d7466' }}>LOST 0</span>
          </div>
        </div>
      </div>
      <svg width={420} height={300} viewBox="0 0 420 300" style={{ position: 'absolute', left: 1420, top: 790, opacity: board }} aria-hidden>
        <rect x={204} y={40} width={12} height={240} fill="url(#leafGold)" stroke="#5a3d08" strokeWidth={3} />
        <rect x={140} y={270} width={140} height={20} rx={6} fill="url(#leafGold)" stroke="#5a3d08" strokeWidth={3} />
        <g transform={`rotate(${tip * 16} 210 50)`}>
          <rect x={40} y={46} width={340} height={10} fill="url(#leafGold)" stroke="#5a3d08" strokeWidth={3} />
          <path d="M40 56 L 10 130 L 70 130 Z" fill="none" stroke="#e9c46a" strokeWidth={3} />
          <path d="M380 56 L 350 130 L 410 130 Z" fill="none" stroke="#e9c46a" strokeWidth={3} />
          <ellipse cx={40} cy={132} rx={44} ry={10} fill="url(#leafGold)" />
          <ellipse cx={380} cy={132} rx={44} ry={10} fill="url(#leafGold)" />
        </g>
      </svg>
      {closed > 0 && (
        <div style={{ position: 'absolute', left: 260, top: 760, transform: `rotate(-6deg) scale(${lerp(2, 1, closed)})`, opacity: clamp(closed), border: '10px solid #e9c46a', borderRadius: 12, padding: '6px 30px 12px', color: '#e9c46a', fontFamily: SANS, fontWeight: 900, fontSize: 96, letterSpacing: '0.06em' }}>
          CASE CLOSED
        </div>
      )}
    </Layer>
  );
}

// ---- 27.5 – 30.6  "A woman who insists she doesn't care…" (restraint)
function ShotCare({ t }: { t: number }) {
  const o = win(t, 27.5, 30.6, 0.6, 0.3);
  return (
    <Layer o={o} style={{ transform: `scale(${lerp(1, 1.08, p(t, 27.5, 30.6))})` }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 420, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 110, color: '#d6d9de', opacity: p(t, AT.care - 0.2, AT.care + 0.5) }}>“I don’t care.”</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 580, textAlign: 'center', fontFamily: SANS, fontSize: 28, letterSpacing: '0.4em', color: '#8a9099', opacity: p(t, AT.insists, AT.insists + 0.6) }}>A SWORN STATEMENT</div>
    </Layer>
  );
}

// ---- 30.3 – 33.5  "Despite OVERWHELMING evidence to the contrary."
const EXHIBITS = ['📸', '💬', '🧾', '📱', '🗂', '🔍', '🕵️', '📸', '💬', '📝', '🎙', '📸', '💬', '🧾', '📱', '🔍', '📸', '💬', '🗂', '📝', '📸', '💬', '📱', '🧾'];
function ShotEvidence({ t }: { t: number }) {
  const o = win(t, 30.3, 33.5, 0.2, 0.35);
  const tape = easeOut(p(t, AT.overwhelming, AT.overwhelming + 0.45));
  return (
    <Layer o={o}>
      <div aria-hidden style={{ ...full, background: 'radial-gradient(#5a3b1c 1.4px, transparent 2px)', backgroundSize: '10px 12px', opacity: 0.35 }} />
      {/* the quote, pinned as exhibit one */}
      <div style={{ position: 'absolute', left: 760, top: 420, width: 400, background: '#fbfaf3', padding: '20px 24px', fontFamily: SERIF, fontStyle: 'italic', fontSize: 44, color: '#222', transform: 'rotate(-3deg)', boxShadow: '8px 10px 0 rgba(0,0,0,0.5)', zIndex: 2 }}>
        “I don’t care.”
        <div style={{ fontFamily: SANS, fontStyle: 'normal', fontWeight: 900, fontSize: 18, color: '#a01d14', letterSpacing: '0.2em', marginTop: 6 }}>EXHIBIT A</div>
      </div>
      {EXHIBITS.map((e, i) => {
        const at = AT.despite + i * 0.085;
        const k = easeOut(p(t, at, at + 0.25));
        if (k <= 0) return null;
        const ang = (i * 137.5 * Math.PI) / 180;
        const r = 260 + (i % 6) * 70;
        const x = 960 + Math.cos(ang) * r * 1.5 - 90;
        const y = 540 + Math.sin(ang) * r * 0.8 - 70;
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y, width: 180, transform: `scale(${lerp(1.8, 1, k)}) rotate(${((i * 53) % 24) - 12}deg)`, opacity: k, background: '#fbfaf3', border: '4px solid #1a1714', padding: '8px 8px 10px', textAlign: 'center', boxShadow: '6px 8px 0 rgba(0,0,0,0.45)' }}>
            <div style={{ fontSize: 72, lineHeight: 1.1 }}>{e}</div>
            <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 16, letterSpacing: '0.15em', color: '#a01d14' }}>EXHIBIT {String.fromCharCode(66 + i)}</div>
          </div>
        );
      })}
      <svg width={1920} height={1080} style={{ ...full }} aria-hidden>
        {EXHIBITS.slice(0, 14).map((_, i) => {
          const k = p(t, AT.despite + 0.4 + i * 0.06, AT.despite + 0.7 + i * 0.06);
          const ang = (i * 137.5 * Math.PI) / 180;
          const r = 260 + (i % 6) * 70;
          return <line key={i} x1={960} y1={530} x2={960 + (Math.cos(ang) * r * 1.5) * k} y2={530 + (Math.sin(ang) * r * 0.8) * k} stroke="#c8102e" strokeWidth={3} opacity={0.85} />;
        })}
      </svg>
      <div style={{ position: 'absolute', left: -40, right: -40, top: 860, height: 110, background: 'repeating-linear-gradient(-45deg, #ffd23f 0 44px, #1a1714 44px 88px)', transform: `rotate(-3deg) scaleX(${tape})`, transformOrigin: 'left', display: 'grid', placeItems: 'center', boxShadow: '0 10px 24px rgba(0,0,0,0.5)' }}>
        <span style={{ background: '#ffd23f', border: '5px solid #1a1714', padding: '2px 26px 6px', fontFamily: SANS, fontWeight: 900, fontSize: 60, color: '#1a1714', opacity: p(t, AT.overwhelming + 0.25, AT.overwhelming + 0.5) }}>OVERWHELMING EVIDENCE</span>
      </div>
    </Layer>
  );
}

// ---- 33.3 – 36.0  "The queen of cross-examination!"
function ShotQueen({ t }: { t: number }) {
  const o = win(t, 33.3, 36.0, 0.25, 0.3);
  const crown = easeOut(p(t, AT.queen - 0.1, AT.queen + 0.9));
  const words = backOut(p(t, 34.5, 34.85));
  return (
    <Layer o={o}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} aria-hidden style={{ position: 'absolute', left: 960 - 60, top: -200, width: 120, height: 1500, transformOrigin: '50% 0', transform: `rotate(${(i - 2) * 14 * crown}deg)`, background: 'linear-gradient(180deg, rgba(255,230,170,0.4), transparent 70%)', filter: 'blur(6px)' }} />
      ))}
      <div style={{ position: 'absolute', left: 960 - 210, top: lerp(-420, 70, crown) }}>
        <Glossy3D kind="crown" size={420} spin={0.5} wobble={0.06} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 520 }}>
        <Kicker size={46} spacing={0.5} colour={CREAM} style={{ opacity: p(t, AT.queen, AT.queen + 0.4) }}>The Queen of</Kicker>
        <div style={{ transform: `scale(${words ? lerp(1.4, 1, words) : 1.4})`, opacity: words, marginTop: 14 }}>
          <Gilt size={150}>Cross-Examination</Gilt>
        </div>
      </div>
    </Layer>
  );
}

// ---- 35.8 – 39.6  "The undisputed empress of EXPENSIVE CHAOS!"
function ShotEmpress({ t }: { t: number }) {
  const o = win(t, 35.8, 39.6, 0.25, 0.35);
  const slam = backOut(p(t, AT.chaos, AT.chaos + 0.32));
  const rays = p(t, AT.chaos, AT.chaos + 0.6);
  return (
    <Layer o={o}>
      <div aria-hidden style={{ position: 'absolute', left: 960 - 1400, top: 540 - 1400, width: 2800, height: 2800, borderRadius: '50%', transform: `rotate(${(t - 36) * 12}deg)`, background: 'repeating-conic-gradient(from 0deg, rgba(255,214,120,0.18) 0deg 4deg, transparent 4deg 12deg)', opacity: 0.4 + rays * 0.6, maskImage: 'radial-gradient(circle, black 10%, transparent 55%)', WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 55%)' }} />
      <Kicker size={44} spacing={0.5} colour={CREAM} style={{ position: 'absolute', left: 0, right: 0, top: 250, opacity: p(t, AT.empress, AT.empress + 0.4) }}>The undisputed empress of</Kicker>
      {slam > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 340, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${lerp(2.2, 1, slam)})`, opacity: clamp(slam * 1.5) }}>
          <MetalText size={230} face={GOLD_BAND} side="#4a3006" depth={22} outline={10} align="center">Expensive</MetalText>
          <MetalText size={290} face={GOLD_FACE} side="#4a3006" depth={24} outline={10} align="center">Chaos</MetalText>
        </div>
      )}
      {rays > 0 && rays < 1 && <div aria-hidden style={{ ...full, background: `radial-gradient(circle at 50% 50%, rgba(255,240,200,${0.5 * (1 - rays)}), transparent 60%)` }} />}
    </Layer>
  );
}

// ---- 40.1 – 47.6  "LADIES AND GENTLEMEN… MAKE SOME NOISE FOR THE ONE… THE ONLY… ALIIIISE!"
function ShotTheatre({ t }: { t: number }) {
  const inn = easeOut(p(t, 40.1, 40.7));
  const open = p(t, AT.name, AT.name + 1.1);
  const tremble = t > AT.theOnly && t < AT.name ? Math.sin(t * 40) * 0.8 * p(t, AT.theOnly, AT.name) : 0;
  const bulbsOn = p(t, AT.ladies, AT.ladies + 0.6);
  const chase = Math.floor(t * 8);
  // Spotlights sweep the curtain, then converge on centre stage for "THE ONLY…".
  const conv = easeInOut(p(t, AT.theOnly - 0.4, AT.name - 0.1));
  const spot = (i: number) => {
    const sweep = Math.sin((t - 41) * 1.3 + i * 2.1) * 520;
    return lerp(960 + sweep, 960, conv);
  };
  const burst = p(t, AT.name, AT.name + 0.9);
  const lines: [number, number, ReactNode][] = [
    [AT.ladies, AT.noise, <Gilt key="l" size={150} style={{ fontStyle: 'italic' }}>Ladies &amp; Gentlemen</Gilt>],
    [AT.noise, AT.theOne, <Kicker key="n" size={64} spacing={0.25} colour={CREAM}>Make some noise for</Kicker>],
    [AT.theOne, AT.theOnly, <Gilt key="o" size={200}>The One…</Gilt>],
    [AT.theOnly, AT.name, <Gilt key="y" size={250}>The Only…</Gilt>],
  ];
  return (
    <div style={{ ...full, opacity: inn }}>
      {/* the stage behind the curtain: a gold bloom where she'll appear */}
      {burst > 0 && <div aria-hidden style={{ ...full, zIndex: 10, background: `radial-gradient(circle at 50% 50%, rgba(255,246,214,${0.85 * (1 - burst)}), rgba(255,200,90,${0.35 * (1 - burst)}) 35%, transparent 70%)` }} />}
      <div style={{ ...full, zIndex: 20, transform: `rotate(${tremble * 0.1}deg)` }}>
        <Curtain side="left" open={open} sway={tremble} />
        <Curtain side="right" open={open} sway={tremble} />
      </div>
      {/* valance + marquee bulbs */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 150, zIndex: 25, background: 'repeating-linear-gradient(90deg, #5a0509 0 60px, #8e0f18 60px 120px)', borderBottom: '10px solid #b8860b', boxShadow: '0 14px 30px rgba(0,0,0,0.7)', transform: `translateY(${-easeIn(p(t, AT.name + 0.4, ALISE_DONE)) * 180}px)` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 14, display: 'flex', justifyContent: 'space-around' }}>
          {Array.from({ length: 28 }, (_, i) => {
            const on = bulbsOn > 0 && (i + chase) % 3 !== 0;
            return <span key={i} style={{ width: 22, height: 22, borderRadius: '50%', background: on ? '#fff3bf' : '#5a4a2a', boxShadow: on ? '0 0 14px 4px rgba(255,214,120,0.8)' : 'none' }} />;
          })}
        </div>
      </div>
      {/* footlights */}
      <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 260, zIndex: 24, background: `linear-gradient(0deg, rgba(255,214,120,${0.35 * bulbsOn}), transparent)`, opacity: 1 - open }} />
      {/* spotlights on the velvet */}
      {t < AT.name + 0.6 &&
        [0, 1, 2].map((i) => (
          <div key={i} aria-hidden style={{ position: 'absolute', zIndex: 26, left: spot(i) - lerp(220, 340, conv), top: 540 - lerp(220, 340, conv), width: lerp(440, 680, conv), height: lerp(440, 680, conv), borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,244,214,0.42) 0%, rgba(255,244,214,0.12) 55%, transparent 70%)', mixBlendMode: 'screen', opacity: p(t, 41, 41.5) * (1 - p(t, AT.name, AT.name + 0.6)) }} />
        ))}
      {/* the words on the curtain */}
      {lines.map(([a, b, node]) => {
        const k = win(t, a - 0.05, b + 0.1, 0.25, 0.2);
        return k > 0 ? (
          <div key={a} style={{ position: 'absolute', left: 0, right: 0, top: 380, zIndex: 27, opacity: k, transform: `scale(${lerp(0.94, 1.04, p(t, a, b))})` }}>
            {node}
          </div>
        ) : null;
      })}
    </div>
  );
}
