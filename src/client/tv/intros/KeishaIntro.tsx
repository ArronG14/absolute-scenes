/**
 * Opening ceremony — Keisha's cinematic introduction (producer, 11 Dec): "Organised Mess", representing New York
 * City. Her own visual language — New York signage and tabloid energy crossed with her card's colour-coded planner
 * world: everything starts neatly organised and escalates into glorious mess. Choreographed to her ACTUAL recording
 * (media/show/introduce-keisha.mp3, 51.41 s); the grand reveal is the 2 train pulling in and its doors opening on
 * her card, with sticky-note confetti.
 *
 * Like Alise's: a pure function of the narration position `t`, read every frame from the ceremony clock (replay- and
 * reconnect-exact), no extra media, soft pulses only (no strobing). Her name never appears before the payoff.
 * Phrase timings: `AT` below (speech-energy alignment of the recording, 11 Dec).
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { CeremonyPerson } from '../../../shared/types';
import { inkOutline } from '../../design/outline';
import { backOut, clamp, easeIn, easeInOut, easeOut, full, lerp, p, shake, useFrameTime, win } from './motion';

/** Seconds into the narration (measured). */
export const AT = {
  andNow: 0.16,
  contestant: 1.2,
  two: 2.5,
  representing: 3.42,
  apple: 4.56,
  nyc: 5.86,
  dramatics: 7.66,
  dramaticsHit: 8.3,
  mountain: 9.6,
  erupt: 10.6,
  molehill: 11.4,
  survived: 13.36,
  twelve: 15.8,
  enters: 17.92,
  undisputed: 19.64,
  champion: 20.8,
  overreacting: 21.46,
  twoPlusTwo: 23.54,
  emergency: 25.82,
  ai: 28.2,
  point: 29.84,
  hair: 31.32,
  intervention: 34.24,
  panic: 36.7,
  panicHit: 37.3,
  overthinking: 38.36,
  overthinkingHit: 39.3,
  queen: 40.34,
  mess: 42.34,
  ladies: 44.44,
  noise: 46.38,
  theOne: 47.44,
  theOnly: 48.4,
  name: 49.54,
  nameEnd: 50.86,
};
/** The train has carried us through its doors onto her card by here. */
export const KEISHA_DONE = 51.3;

const INK = '#111111';
const PAPER = '#fdfbf3';
const TAXI = '#f7b500';
const SUBWAY_RED = '#ee352e';
const SIGN_GREEN = '#0f6b3a';
const NOTES = ['#ffe94a', '#ff8fc7', '#7cc6ff', '#8ee07c', '#ffb347'];
const HELV = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const SERIF = "'DM Serif Display', Georgia, serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

const Layer = ({ o = 1, style, children }: { o?: number; style?: CSSProperties; children: ReactNode }) =>
  o <= 0.001 ? null : <div style={{ ...full, opacity: o, ...style }}>{children}</div>;

/** Black embossed label-maker tape — her card's signature, used for the big words. */
function Tape({ text, shown = text.length, size = 64, colour = '#111', ink = '#fff', style }: { text: string; shown?: number; size?: number; colour?: string; ink?: string; style?: CSSProperties }) {
  return (
    <div style={{ display: 'inline-block', background: `linear-gradient(180deg, ${colour} 0%, ${colour} 70%, rgba(0,0,0,0.35) 100%)`, border: '4px solid #000', borderRadius: 8, padding: `${size * 0.14}px ${size * 0.4}px ${size * 0.2}px`, boxShadow: '10px 12px 0 rgba(0,0,0,0.45)', ...style }}>
      <span style={{ fontFamily: MONO, fontWeight: 900, fontSize: size, letterSpacing: '0.14em', color: ink, whiteSpace: 'pre', textShadow: '0 2px 0 rgba(255,255,255,0.35), 0 -2px 0 rgba(0,0,0,0.6)' }}>
        {text.slice(0, Math.max(0, Math.floor(shown)))}
        <span style={{ opacity: 0 }}>{text.slice(Math.max(0, Math.floor(shown)))}</span>
      </span>
    </div>
  );
}

/** The NYC subway route bullet (the 2 line is red). */
const Bullet = ({ size, children = '2', bg = SUBWAY_RED, style }: { size: number; children?: ReactNode; bg?: string; style?: CSSProperties }) => (
  <div style={{ width: size, height: size, borderRadius: '50%', background: bg, display: 'grid', placeItems: 'center', fontFamily: HELV, fontWeight: 700, fontSize: size * 0.72, color: '#fff', lineHeight: 1, boxShadow: `0 ${size * 0.04}px 0 rgba(0,0,0,0.35)`, ...style }}>{children}</div>
);

/** Big condensed headline in the show's display face with an ink outline. */
const Head = ({ children, size, colour = '#fff', style }: { children: ReactNode; size: number; colour?: string; style?: CSSProperties }) => (
  <div className="display" style={{ fontSize: size, lineHeight: 0.92, textTransform: 'uppercase', textAlign: 'center', color: colour, textShadow: `${inkOutline(Math.max(3, size * 0.025), '#000', size * 0.04, 16)}, 0 0 ${size * 0.25}px rgba(0,0,0,0.45)`, ...style }}>{children}</div>
);

const Kick = ({ children, colour = '#fff', size = 34, style }: { children: ReactNode; colour?: string; size?: number; style?: CSSProperties }) => (
  <div style={{ fontFamily: HELV, fontWeight: 700, fontSize: size, letterSpacing: '0.32em', textTransform: 'uppercase', textAlign: 'center', color: colour, ...style }}>{children}</div>
);

// ---------------------------------------------------------------- sticky-note particles (the mess)

type Note = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; size: number; colour: string; life: number; max: number; flutter: number };

function NoteBurst({ getPos }: { getPos: () => number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const notes: Note[] = [];
    const fired = new Set<string>();
    let lastWall = performance.now();
    let last = getPos();
    let raf = 0;
    const burst = (cx: number, cy: number, n: number, speed: number, up: number) => {
      for (let i = 0; i < n && notes.length < 500; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random());
        notes.push({ x: cx + (Math.random() - 0.5) * 120, y: cy + (Math.random() - 0.5) * 120, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9, size: 26 + Math.random() * 34, colour: NOTES[i % NOTES.length], life: 0, max: 3.4 + Math.random(), flutter: Math.random() * 6.28 });
      }
    };
    const loop = () => {
      const t = getPos();
      const wall = performance.now();
      const dt = Math.min(0.05, (wall - lastWall) / 1000);
      lastWall = wall;
      if (t < last - 0.5) {
        notes.length = 0;
        fired.clear();
      }
      last = t;
      const once = (k: string, at: number, fn: () => void) => {
        if (!fired.has(k) && t >= at && t - at < 0.6) {
          fired.add(k);
          fn();
        }
      };
      once('mess', AT.mess, () => burst(960, 560, 150, 1300, 300));
      once('doors', AT.name + 0.1, () => {
        burst(960, 560, 120, 1500, 500);
        for (const x of [180, 1740]) burst(x, 1000, 50, 900, 900);
      });
      ctx.clearRect(0, 0, 1920, 1080);
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.life += dt;
        if (n.life > n.max) {
          notes.splice(i, 1);
          continue;
        }
        n.vx *= 1 - 1.4 * dt;
        n.vy = Math.min(n.vy + 1100 * dt, 260 + Math.sin(n.life * 5 + n.flutter) * 80);
        n.x += n.vx * dt + Math.sin(n.life * 4 + n.flutter) * 40 * dt;
        n.y += n.vy * dt;
        n.rot += n.vr * dt;
        n.vr *= 1 - 0.8 * dt;
        ctx.globalAlpha = clamp(Math.min(n.life / 0.15, (n.max - n.life) / 0.6));
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.rotate(n.rot);
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(n.life * 3 + n.flutter)));
        ctx.fillStyle = n.colour;
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-n.size / 2, -n.size / 2, n.size, n.size);
        ctx.strokeRect(-n.size / 2, -n.size / 2, n.size, n.size);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(-n.size / 2, -n.size / 2, n.size, n.size * 0.18);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [getPos]);
  return <canvas ref={ref} width={1920} height={1080} aria-hidden style={{ ...full, zIndex: 60, pointerEvents: 'none' }} />;
}

// ---------------------------------------------------------------- the sequence

export function KeishaSequence({ getPos, person }: { getPos: () => number; person: CeremonyPerson }) {
  const t = useFrameTime(getPos);
  void person;
  if (t >= KEISHA_DONE) return null;
  const sx = shake(t, AT.two, 10) + shake(t, AT.erupt, 16, 0.5) + shake(t, AT.emergency, 12) + shake(t, AT.panicHit, 8) + shake(t, AT.mess, 14) + shake(t, AT.theOnly + 0.9, 18, 0.5);
  const sy = shake(t + 0.04, AT.erupt, 10, 0.5) + shake(t + 0.04, AT.theOnly + 0.9, 8, 0.5);
  const open = t >= AT.name - 0.05; // from here the layer is see-through where the train isn't
  const bg =
    t < 3.3 ? '#0c0c0e'
    : t < 7.6 ? 'linear-gradient(180deg, #0b1236 0%, #2a1d5c 55%, #c2410c 100%)'
    : t < 9.5 ? 'radial-gradient(ellipse at 50% 30%, #3a0d0d 0%, #120404 70%, #050101 100%)'
    : t < 12.9 ? 'linear-gradient(180deg, #8fd3ff 0%, #d7f0ff 55%, #6cbf4e 56%, #3f8f2e 100%)'
    : t < 17.9 ? 'radial-gradient(ellipse at 50% 40%, #b31b1b 0%, #4a0707 70%, #1a0202 100%)'
    : t < 23.2 ? 'radial-gradient(ellipse at 50% 30%, #2a2a33 0%, #0e0e12 70%, #050506 100%)'
    : t < AT.emergency ? '#eef1f4'
    : t < 27.9 ? '#2a0404'
    : t < 36.4 ? 'linear-gradient(180deg, #e9ecef 0%, #d6dbe0 100%)'
    : t < 40.2 ? 'radial-gradient(ellipse at 50% 45%, #2a1a40 0%, #0d0716 75%, #050208 100%)'
    : t < 43.6 ? '#b98a4e'
    : open ? 'transparent'
    : '#0a0a0c';
  return (
    <div data-testid="keisha-sequence" data-t={t.toFixed(1)} style={{ ...full, background: open ? 'transparent' : '#000', overflow: 'hidden', zIndex: 5, pointerEvents: 'none' }}>
      <div style={{ ...full, background: bg }} />
      <div style={{ ...full, transform: `translate(${sx}px, ${sy}px)` }}>
        {t >= -0.5 && t < 3.5 && <ShotTwo t={t} />}
        {t >= 3.2 && t < 7.7 && <ShotApple t={t} />}
        {t >= 7.5 && t < 9.6 && <ShotDramatics t={t} />}
        {t >= 9.4 && t < 13.0 && <ShotMolehill t={t} />}
        {t >= 13.2 && t < 18.1 && <ShotFight t={t} />}
        {t >= 17.8 && t < 23.3 && <ShotBelt t={t} />}
        {t >= 23.3 && t < 28.0 && <ShotEmergency t={t} />}
        {t >= 27.9 && t < 36.5 && <ShotAI t={t} />}
        {t >= 36.4 && t < 40.4 && <ShotPanic t={t} />}
        {t >= 40.2 && t < 43.9 && <ShotMess t={t} />}
        {t >= 43.4 && <ShotSubway t={t} />}
      </div>
      {/* her line's bullet rides in the corner, like a station sign, from "Number two" to the platform */}
      {t > 3.0 && t < 43.4 && (
        <div style={{ position: 'absolute', left: 36, top: 30, zIndex: 50, opacity: win(t, 3.0, 43.4, 0.4, 0.4), display: 'flex', alignItems: 'center', gap: 12 }}>
          <Bullet size={74} />
          <span style={{ fontFamily: HELV, fontWeight: 700, fontSize: 22, color: '#fff', letterSpacing: '0.08em', textShadow: '0 2px 4px rgba(0,0,0,0.6)' }}>CONTESTANT</span>
        </div>
      )}
      <NoteBurst getPos={getPos} />
    </div>
  );
}

// ---- 0 – 3.5  "And now… contestant NUMBER TWO!"
function ShotTwo({ t }: { t: number }) {
  const typed1 = clamp((t - AT.andNow) / 0.55) * 8;
  const typed2 = clamp((t - AT.contestant) / 0.7) * 10;
  const roll = easeOut(p(t, AT.two - 0.25, AT.two + 0.35));
  const land = backOut(p(t, AT.two + 0.15, AT.two + 0.5));
  const out = easeInOut(p(t, 3.0, 3.45));
  return (
    <Layer>
      <div style={{ position: 'absolute', left: 260, top: 300, transform: `rotate(-3deg) translateY(${-roll * 140}px)`, opacity: 1 - out }}>
        <Tape text="AND NOW…" shown={typed1} size={70} />
      </div>
      <div style={{ position: 'absolute', left: 380, top: 440, transform: `rotate(2deg) translateY(${-roll * 140}px)`, opacity: (t > AT.contestant - 0.05 ? 1 : 0) * (1 - out) }}>
        <Tape text="CONTESTANT" shown={typed2} size={86} colour={TAXI} ink="#111" />
      </div>
      {t > AT.two - 0.3 && (
        <div style={{ position: 'absolute', left: lerp(lerp(2100, 1180, roll), 36, out), top: lerp(lerp(380, 420, land), 30, out), transform: `rotate(${(1 - roll) * 540}deg) scale(${lerp(lerp(1, 1.08, land) , 74 / 480, out)})`, transformOrigin: '0 0' }}>
          <Bullet size={480} />
        </div>
      )}
      {t > AT.two + 0.15 && t < AT.two + 0.8 && <div aria-hidden style={{ position: 'absolute', left: 1420 - 600 * p(t, AT.two + 0.15, AT.two + 0.8), top: 660 - 600 * p(t, AT.two + 0.15, AT.two + 0.8), width: 1200 * p(t, AT.two + 0.15, AT.two + 0.8), height: 1200 * p(t, AT.two + 0.15, AT.two + 0.8), borderRadius: '50%', border: `${10 * (1 - p(t, AT.two + 0.15, AT.two + 0.8))}px solid ${SUBWAY_RED}` }} />}
    </Layer>
  );
}

// ---- 3.2 – 7.7  "Representing… THE BIG APPLE… NEW YORK CITY!"
const TOWERS: [number, number, number, 'flat' | 'empire' | 'chrysler'][] = [
  [0, 160, 330, 'flat'], [150, 110, 460, 'flat'], [250, 140, 380, 'flat'], [380, 120, 720, 'empire'], [520, 150, 420, 'flat'], [660, 100, 520, 'flat'],
  [1180, 130, 470, 'flat'], [1300, 110, 660, 'chrysler'], [1420, 150, 400, 'flat'], [1560, 120, 540, 'flat'], [1680, 160, 360, 'flat'], [1830, 120, 450, 'flat'],
];
function Skyline({ lit }: { lit: number }) {
  return (
    <svg width={1920} height={760} viewBox="0 0 1920 760" style={{ position: 'absolute', left: 0, bottom: 0 }} aria-hidden>
      {TOWERS.map(([x, w, h, kind], i) => {
        const top = 760 - h;
        return (
          <g key={i}>
            {kind === 'empire' && <path d={`M${x + w / 2 - 6} ${top - 160} L${x + w / 2 + 6} ${top - 160} L${x + w / 2 + 16} ${top - 60} L${x + w / 2 + 34} ${top - 60} L${x + w / 2 + 34} ${top} L${x + w / 2 - 34} ${top} L${x + w / 2 - 34} ${top - 60} L${x + w / 2 - 16} ${top - 60} Z`} fill="#0a0d24" stroke="#000" strokeWidth={3} />}
            {kind === 'chrysler' && <path d={`M${x + w / 2} ${top - 200} L${x + w / 2 + 40} ${top - 40} L${x + w / 2 + 40} ${top} L${x + w / 2 - 40} ${top} L${x + w / 2 - 40} ${top - 40} Z`} fill="#0a0d24" stroke="#c9d1e8" strokeWidth={3} />}
            <rect x={x} y={top} width={w} height={h} fill="#0a0d24" stroke="#000" strokeWidth={3} />
            {Array.from({ length: Math.floor(h / 34) }, (_, r) =>
              Array.from({ length: Math.floor(w / 28) }, (_, c) => ((r * 7 + c * 3 + i) % 5 < 2 ? <rect key={`${r}-${c}`} x={x + 8 + c * 28} y={top + 14 + r * 34} width={14} height={18} fill={TAXI} opacity={lit * 0.75} /> : null)),
            )}
          </g>
        );
      })}
    </svg>
  );
}
function ShotApple({ t }: { t: number }) {
  const o = win(t, 3.2, 7.7, 0.3, 0.3);
  const rise = easeOut(p(t, AT.apple - 0.1, AT.apple + 0.9));
  const sign = backOut(p(t, AT.nyc, AT.nyc + 0.45));
  const swing = t > AT.nyc ? Math.sin((t - AT.nyc) * 6) * 6 * Math.exp(-(t - AT.nyc) * 2) : 0;
  return (
    <Layer o={o}>
      <Kick style={{ position: 'absolute', left: 0, right: 0, top: 120, opacity: p(t, AT.representing, AT.representing + 0.3) }}>Representing</Kick>
      {/* the apple rises over Manhattan like a harvest moon */}
      <svg width={520} height={540} viewBox="0 0 520 540" style={{ position: 'absolute', left: 700, top: lerp(760, 190, rise), filter: 'drop-shadow(0 0 60px rgba(255,60,40,0.55))' }} aria-hidden>
        <defs>
          <radialGradient id="appleRed" cx="35%" cy="30%" r="70%">
            <stop offset="0" stopColor="#ff8a7a" />
            <stop offset="0.4" stopColor="#e0201a" />
            <stop offset="1" stopColor="#6e0606" />
          </radialGradient>
        </defs>
        <path d="M260 120 C 180 60, 40 90, 40 260 C 40 420, 150 520, 230 500 C 250 495, 270 495, 290 500 C 370 520, 480 420, 480 260 C 480 90, 340 60, 260 120 Z" fill="url(#appleRed)" stroke="#2a0202" strokeWidth={8} />
        <path d="M262 122 C 258 80, 268 40, 290 14" fill="none" stroke="#3a2412" strokeWidth={14} strokeLinecap="round" />
        <path d="M292 60 C 340 20, 400 30, 420 60 C 380 92, 330 92, 292 60 Z" fill="#3f9a2e" stroke="#123d0d" strokeWidth={6} />
        <ellipse cx={160} cy={220} rx={44} ry={70} fill="rgba(255,255,255,0.35)" transform="rotate(-24 160 220)" />
      </svg>
      <Skyline lit={p(t, AT.apple, AT.apple + 1)} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 200, opacity: p(t, AT.apple + 0.3, AT.apple + 0.6) }}>
        <Head size={110} colour={TAXI}>The Big Apple</Head>
      </div>
      {sign > 0 && (
        <div style={{ position: 'absolute', left: 560, top: 620, transform: `rotate(${swing}deg) scale(${lerp(0.4, 1, sign)})`, transformOrigin: '50% 0', opacity: clamp(sign * 2) }}>
          <div style={{ width: 800, background: SIGN_GREEN, border: '6px solid #fff', outline: '5px solid #0b3a20', borderRadius: 14, padding: '18px 0 22px', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.6)' }}>
            <div style={{ fontFamily: HELV, fontWeight: 700, fontSize: 112, color: '#fff', lineHeight: 1 }}>New York City</div>
          </div>
        </div>
      )}
    </Layer>
  );
}

// ---- 7.5 – 9.6  "The queen of dramatics!"
function ShotDramatics({ t }: { t: number }) {
  const o = win(t, 7.5, 9.6, 0.2, 0.3);
  const drop = backOut(p(t, AT.dramatics - 0.05, AT.dramatics + 0.45));
  const hit = backOut(p(t, AT.dramaticsHit, AT.dramaticsHit + 0.3));
  return (
    <Layer o={o}>
      <div aria-hidden style={{ position: 'absolute', left: 960 - 520, top: -100, width: 1040, height: 1300, background: 'radial-gradient(ellipse at 50% 40%, rgba(255,240,200,0.35), transparent 60%)' }} />
      <div style={{ position: 'absolute', left: 660, top: lerp(-900, 90, drop), width: 600, transform: 'rotate(-2deg)', boxShadow: '24px 30px 0 rgba(0,0,0,0.6)' }}>
        <div style={{ background: TAXI, padding: '14px 24px', borderBottom: '6px solid #111', fontFamily: HELV, fontWeight: 800, fontSize: 30, letterSpacing: '0.3em', color: '#111' }}>BROADWAY</div>
        <div style={{ background: '#111', padding: '34px 30px 40px', textAlign: 'center' }}>
          <div style={{ fontFamily: HELV, fontSize: 22, letterSpacing: '0.4em', color: '#bbb' }}>NOW PLAYING · INDEFINITELY</div>
          <div style={{ fontFamily: SERIF, fontSize: 62, color: '#fff', marginTop: 24, lineHeight: 1 }}>The Queen of</div>
          <div style={{ fontFamily: SERIF, fontSize: 118, color: '#ffd23f', lineHeight: 1, transform: `scale(${hit ? lerp(1.35, 1, hit) : 1.35})`, opacity: hit }}>Dramatics</div>
          <div style={{ fontFamily: HELV, fontSize: 24, color: '#ddd', marginTop: 26 }}>★★★★★ “Exhausting.” — Everyone</div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginTop: 20, fontSize: 60 }}>🎭</div>
        </div>
      </div>
    </Layer>
  );
}

// ---- 9.4 – 13.0  "The master of making a mountain out of a molehill!"
function ShotMolehill({ t }: { t: number }) {
  const o = win(t, 9.4, 13.0, 0.25, 0.3);
  const grow = easeOut(p(t, AT.erupt, AT.erupt + 0.9));
  const popMole = backOut(p(t, AT.mountain, AT.mountain + 0.4));
  const h = lerp(60, 520, grow);
  const w = lerp(160, 1500, grow);
  return (
    <Layer o={o}>
      <Kick colour="#123" style={{ position: 'absolute', left: 0, right: 0, top: 60, opacity: win(t, AT.mountain, AT.erupt + 0.4, 0.3, 0.3) }}>The master of making a</Kick>
      <Head size={120} style={{ position: 'absolute', left: 0, right: 0, top: 660, opacity: p(t, AT.erupt, AT.erupt + 0.3) }}>A Mountain</Head>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ ...full }} aria-hidden>
        <defs>
          <linearGradient id="rock" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8a7866" />
            <stop offset="0.5" stopColor="#6b5a4a" />
            <stop offset="0.5" stopColor="#4f4236" />
            <stop offset="1" stopColor="#3e342a" />
          </linearGradient>
        </defs>
        <path d={`M ${960 - w / 2} 600 Q ${960 - w * 0.2} ${600 - h * 0.6}, 960 ${600 - h} Q ${960 + w * 0.2} ${600 - h * 0.6}, ${960 + w / 2} 600 Z`} fill={grow > 0.05 ? 'url(#rock)' : '#7a5230'} stroke="#2a1d10" strokeWidth={6} />
        {grow > 0.3 && <path d={`M ${960 - w * 0.09} ${600 - h * 0.78} L 960 ${600 - h} L ${960 + w * 0.09} ${600 - h * 0.78} Q 960 ${600 - h * 0.72}, ${960 - w * 0.09} ${600 - h * 0.78} Z`} fill="#fff" stroke="#2a1d10" strokeWidth={4} opacity={p(t, AT.erupt + 0.3, AT.erupt + 0.6)} />}
        {grow > 0.6 && (
          <g transform={`translate(960 ${600 - h})`} opacity={p(t, AT.erupt + 0.6, AT.erupt + 0.9)}>
            <line x1={0} y1={0} x2={0} y2={-90} stroke="#222" strokeWidth={5} />
            <path d="M0 -90 L 70 -72 L 0 -54 Z" fill={SUBWAY_RED} stroke="#222" strokeWidth={3} />
          </g>
        )}
        {/* the mole, before it all got out of hand */}
        {grow < 0.15 && (
          <g transform={`translate(960 ${560 - popMole * 30})`}>
            <ellipse cx={0} cy={0} rx={34} ry={28} fill="#4a3a30" stroke="#1a120c" strokeWidth={4} />
            <circle cx={-12} cy={-6} r={4} fill="#fff" />
            <circle cx={12} cy={-6} r={4} fill="#fff" />
            <ellipse cx={0} cy={8} rx={9} ry={6} fill="#ff9aa8" />
          </g>
        )}
      </svg>
      {/* the measurements */}
      <div style={{ position: 'absolute', left: 1280, top: 520, fontFamily: MONO, fontWeight: 800, fontSize: 30, color: '#123', background: 'rgba(255,255,255,0.85)', border: '3px solid #123', padding: '6px 14px', opacity: win(t, AT.mountain + 0.2, AT.erupt + 0.2, 0.2, 0.15) }}>ACTUAL PROBLEM: 2 cm</div>
      <div style={{ position: 'absolute', left: 1240, top: 330, fontFamily: MONO, fontWeight: 800, fontSize: 40, color: '#fff', background: SUBWAY_RED, border: '4px solid #111', padding: '8px 18px', opacity: p(t, AT.erupt + 0.4, AT.erupt + 0.7), transform: 'rotate(3deg)' }}>PERCEIVED: 8,849 m</div>
      <Kick colour="#fff" size={44} style={{ position: 'absolute', left: 0, right: 0, top: 820, opacity: p(t, AT.molehill, AT.molehill + 0.3), textShadow: '0 3px 0 #000' }}>…out of a molehill</Kick>
    </Layer>
  );
}

// ---- 13.2 – 18.1  "Having successfully survived a twelve-month battle with unemployment…"
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function ShotFight({ t }: { t: number }) {
  const o = win(t, 13.2, 18.1, 0.3, 0.3);
  const slam = backOut(p(t, AT.survived, AT.survived + 0.4));
  const page = Math.min(11, Math.floor(clamp((t - AT.twelve) / 1.5) * 12));
  const stamp = backOut(p(t, 17.3, 17.55));
  return (
    <Layer o={o}>
      {/* fight-night poster */}
      <div style={{ position: 'absolute', left: 140, top: 110, width: 900, transform: `rotate(-2deg) scale(${lerp(1.3, 1, slam)})`, opacity: clamp(slam * 2), background: '#f3e6c8', border: '8px solid #111', boxShadow: '20px 24px 0 rgba(0,0,0,0.55)', padding: '26px 34px 34px' }}>
        <div style={{ fontFamily: HELV, fontWeight: 900, fontSize: 30, letterSpacing: '0.14em', color: SUBWAY_RED, textAlign: 'center', whiteSpace: 'nowrap' }}>TONIGHT · MADISON SQUARE SOFA</div>
        <div className="display" style={{ fontSize: 120, lineHeight: 0.9, color: '#111', textAlign: 'center', textTransform: 'uppercase', marginTop: 16 }}>Contestant Nº 2</div>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 70, color: SUBWAY_RED, textAlign: 'center' }}>vs</div>
        <div className="display" style={{ fontSize: 120, lineHeight: 0.9, color: '#111', textAlign: 'center', textTransform: 'uppercase' }}>Unemployment</div>
        <div style={{ fontFamily: HELV, fontWeight: 800, fontSize: 34, letterSpacing: '0.2em', color: '#111', textAlign: 'center', marginTop: 20 }}>12 ROUNDS · ONE ROUND A MONTH</div>
      </div>
      {/* the wall calendar flips through the year */}
      <div style={{ position: 'absolute', left: 1180, top: 200, width: 560, opacity: p(t, AT.twelve - 0.4, AT.twelve), transform: 'rotate(3deg)' }}>
        <div style={{ height: 40, background: '#222', borderRadius: '10px 10px 0 0', display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
          {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ width: 16, height: 34, borderRadius: 8, background: '#999', border: '3px solid #111', marginTop: -30 }} />)}
        </div>
        <div style={{ background: PAPER, border: '6px solid #111', borderTop: 0, padding: '18px 26px 26px', boxShadow: '14px 16px 0 rgba(0,0,0,0.5)', position: 'relative' }}>
          <div className="display" key={page} style={{ fontSize: 150, lineHeight: 1, color: '#111', textAlign: 'center' }}>{MONTHS[page]}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, marginTop: 10 }}>
            {Array.from({ length: 28 }, (_, i) => <div key={i} style={{ height: 34, border: '2px solid #ccc', fontFamily: MONO, fontSize: 14, color: '#888', padding: 2 }}>{i + 1}</div>)}
          </div>
          {stamp > 0 && (
            <div style={{ position: 'absolute', left: 40, top: 150, transform: `rotate(-14deg) scale(${lerp(2.2, 1, stamp)})`, opacity: clamp(stamp), border: '10px solid #18a35e', borderRadius: 12, padding: '4px 22px 10px', color: '#18a35e', fontFamily: HELV, fontWeight: 900, fontSize: 92, background: 'rgba(255,255,255,0.75)' }}>SURVIVED</div>
          )}
        </div>
      </div>
    </Layer>
  );
}

// ---- 17.8 – 23.3  "…she enters tonight's competition as the UNDISPUTED world champion of overreacting!"
function ShotBelt({ t }: { t: number }) {
  const o = win(t, 17.8, 23.3, 0.3, 0.3);
  const ropes = easeOut(p(t, AT.enters, AT.enters + 0.8));
  const belt = backOut(p(t, AT.undisputed, AT.undisputed + 0.5));
  const champ = p(t, AT.champion, AT.champion + 0.3);
  const over = backOut(p(t, AT.overreacting, AT.overreacting + 0.35));
  // seismograph: calm, then off the scale on "overreacting"
  const pts = Array.from({ length: 121 }, (_, i) => {
    const x = i * 16;
    const k = (t * 3 + i * 0.25) % 6.28;
    const amp = lerp(4, 210, p(t, AT.overreacting, AT.overreacting + 0.3)) * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + t * 9)));
    return `${x},${1000 + Math.sin(k * 3 + i) * Math.min(amp, 70)}`;
  }).join(' ');
  return (
    <Layer o={o}>
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 800 + i * 50, height: 12, background: ['#e23b2e', '#fff', '#2f4fd8'][i], transform: `scaleX(${ropes})`, boxShadow: '0 4px 0 rgba(0,0,0,0.4)' }} />
      ))}
      <Kick style={{ position: 'absolute', left: 0, right: 0, top: 70, opacity: win(t, AT.enters, AT.undisputed + 0.2, 0.3, 0.2) }}>She enters tonight’s competition as…</Kick>
      <Kick colour={TAXI} size={48} style={{ position: 'absolute', left: 0, right: 0, top: 60, opacity: p(t, AT.undisputed, AT.undisputed + 0.3) }}>The Undisputed</Kick>
      {/* the championship belt */}
      <svg width={1400} height={460} viewBox="0 0 1400 460" style={{ position: 'absolute', left: 260, top: lerp(1100, 150, belt) }} aria-hidden>
        <defs>
          <linearGradient id="beltGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3bf" />
            <stop offset="0.45" stopColor="#e9b949" />
            <stop offset="1" stopColor="#7a5208" />
          </linearGradient>
        </defs>
        <rect x={0} y={150} width={1400} height={160} rx={30} fill="#1a1a1a" stroke="#000" strokeWidth={6} />
        {[180, 1220].map((cx) => <rect key={cx} x={cx - 110} y={130} width={220} height={200} rx={26} fill="url(#beltGold)" stroke="#3a2706" strokeWidth={6} />)}
        <ellipse cx={700} cy={230} rx={330} ry={220} fill="url(#beltGold)" stroke="#3a2706" strokeWidth={8} />
        <ellipse cx={700} cy={230} rx={280} ry={180} fill="none" stroke="#3a2706" strokeWidth={4} />
        <text x={700} y={190} textAnchor="middle" fontFamily={HELV} fontWeight={900} fontSize={44} letterSpacing={6} fill="#3a2706" opacity={champ}>WORLD CHAMPION</text>
        <text x={700} y={290} textAnchor="middle" fontFamily={SERIF} fontSize={120} fill="#3a2706">Nº 2</text>
      </svg>
      {over > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 610, transform: `scale(${lerp(1.6, 1, over)}) rotate(-2deg)`, opacity: clamp(over * 1.5) }}>
          <Head size={150} colour={SUBWAY_RED}>Of Overreacting!</Head>
        </div>
      )}
      <svg width={1920} height={1080} style={{ ...full }} aria-hidden>
        <polyline points={pts} fill="none" stroke={TAXI} strokeWidth={5} opacity={0.85} />
      </svg>
      <div style={{ position: 'absolute', right: 40, bottom: 30, fontFamily: MONO, fontWeight: 800, fontSize: 26, color: TAXI, opacity: p(t, AT.overreacting, AT.overreacting + 0.3) }}>RICHTER: OFF THE SCALE</div>
    </Layer>
  );
}

// ---- 23.3 – 28.0  "Capable of turning two plus two… into a NATIONAL EMERGENCY!"
function ShotEmergency({ t }: { t: number }) {
  const o = win(t, 23.3, 28.0, 0.25, 0.3);
  const alarm = t >= AT.emergency;
  const k = p(t, AT.emergency, AT.emergency + 0.4);
  const pulse = alarm ? 0.5 + 0.5 * Math.cos((t - AT.emergency) * Math.PI * 1.2) : 0; // two slow sweeps, never a strobe
  const ticker = ((t - AT.emergency) * 260) % 2400;
  return (
    <Layer o={o}>
      {/* the whiteboard: perfectly calm maths */}
      <div style={{ position: 'absolute', left: 360, top: 160, width: 1200, height: 560, background: '#fff', border: '14px solid #c9ced6', borderRadius: 10, boxShadow: '0 24px 40px rgba(0,0,0,0.25)', transform: alarm ? `rotate(${lerp(0, -6, k)}deg) translateY(${lerp(0, 40, k)}px)` : undefined, display: 'grid', placeItems: 'center' }}>
        <div style={{ fontFamily: SERIF, fontSize: 260, color: '#1f4fd8', letterSpacing: '0.06em' }}>
          <span style={{ opacity: p(t, 24.18, 24.3) }}>2</span>
          <span style={{ opacity: p(t, 24.55, 24.7) }}> + 2</span>
          <span style={{ opacity: p(t, 25.16, 25.3) }}> =</span>
          {alarm && <span style={{ color: SUBWAY_RED, opacity: k }}> ?!</span>}
        </div>
      </div>
      <Kick colour="#334" style={{ position: 'absolute', left: 0, right: 0, top: 70, opacity: win(t, AT.twoPlusTwo, AT.emergency + 0.1, 0.3, 0.15) }}>Capable of turning</Kick>
      {alarm && (
        <>
          <div aria-hidden style={{ ...full, background: `rgba(226,30,20,${0.25 + 0.2 * pulse})` }} />
          {[200, 1720].map((x) => <div key={x} aria-hidden style={{ position: 'absolute', left: x - 260, top: -260, width: 520, height: 520, borderRadius: '50%', background: `radial-gradient(circle, rgba(255,170,40,${0.75 * pulse}), transparent 65%)` }} />)}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, background: '#111', color: '#fff', fontFamily: HELV, fontWeight: 800, fontSize: 30, letterSpacing: '0.3em', textAlign: 'center', padding: '12px 0', borderBottom: `6px solid ${SUBWAY_RED}`, transform: `translateY(${(1 - k) * -80}px)` }}>⚠ EMERGENCY BROADCAST ⚠</div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 720, transform: `translateX(${(1 - easeOut(k)) * -1920}px)` }}>
            <div style={{ background: SUBWAY_RED, borderTop: '8px solid #fff', borderBottom: '8px solid #fff', padding: '14px 0 18px' }}>
              <Head size={150}>National Emergency</Head>
            </div>
            <div style={{ background: '#111', overflow: 'hidden', height: 64 }}>
              <div style={{ whiteSpace: 'nowrap', fontFamily: HELV, fontWeight: 700, fontSize: 38, color: TAXI, transform: `translateX(${1920 - ticker}px)`, lineHeight: '64px' }}>BREAKING: 2 + 2 STILL EQUALS 4 · OFFICIALS URGE CALM · SITUATION DESCRIBED AS “A LOT” · MORE TO FOLLOW ·</div>
            </div>
          </div>
        </>
      )}
    </Layer>
  );
}

// ---- 27.9 – 36.5  "A woman whose relationship with artificial intelligence… even washing her hair… requires technological intervention."
const HISTORY = ['what should I eat for dinner', 'rewrite this text so it sounds chill', 'is he annoyed with me', 'what does “k.” mean', 'plan my week but make it cute'];
function ShotAI({ t }: { t: number }) {
  const o = win(t, 27.9, 36.5, 0.4, 0.3);
  const msgs = Math.floor(lerp(212, 1284, easeOut(p(t, AT.ai, AT.hair))));
  const scroll = easeInOut(p(t, AT.point, AT.hair)) * 260;
  const typed = clamp((t - AT.hair) / 1.2) * 'how do I wash my hair'.length;
  const thinking = t > 32.4 && t < AT.intervention;
  const reply = backOut(p(t, AT.intervention, AT.intervention + 0.4));
  const steps = Math.min(4, Math.floor(clamp((t - AT.intervention - 0.4) / 1.2) * 4));
  return (
    <Layer o={o}>
      <Kick colour="#55606b" style={{ position: 'absolute', left: 0, right: 0, top: 60, opacity: p(t, AT.ai, AT.ai + 0.5) }}>A relationship with artificial intelligence</Kick>
      <div style={{ position: 'absolute', right: 70, top: 130, fontFamily: MONO, fontWeight: 800, fontSize: 26, color: '#55606b', textAlign: 'right' }}>MESSAGES TODAY<br /><span style={{ fontSize: 56, color: '#111' }}>{msgs.toLocaleString('en-GB')}</span></div>
      <div style={{ position: 'absolute', left: 560, top: 150, width: 800, height: 820, background: '#fff', borderRadius: 36, border: '6px solid #111', boxShadow: '0 30px 60px rgba(0,0,0,0.18)', overflow: 'hidden' }}>
        <div style={{ height: 84, borderBottom: '3px solid #e3e6ea', display: 'flex', alignItems: 'center', gap: 14, padding: '0 28px', fontFamily: HELV, fontWeight: 700, fontSize: 30, color: '#111' }}>
          <span style={{ fontSize: 34 }}>✦</span> Assistant
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 84, bottom: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 26, transform: `translateY(${-scroll}px)` }}>
            {HISTORY.map((h) => (
              <div key={h} style={{ alignSelf: 'flex-end', maxWidth: 560, background: '#2f4fd8', color: '#fff', borderRadius: 22, padding: '14px 22px', fontFamily: HELV, fontSize: 28 }}>{h}</div>
            ))}
            {typed > 0 && <div style={{ alignSelf: 'flex-end', maxWidth: 560, background: '#2f4fd8', color: '#fff', borderRadius: 22, padding: '16px 24px', fontFamily: HELV, fontWeight: 700, fontSize: 36 }}>{'how do I wash my hair'.slice(0, Math.floor(typed))}</div>}
            {thinking && <div style={{ alignSelf: 'flex-start', background: '#eef0f3', borderRadius: 22, padding: '16px 24px', fontFamily: HELV, fontSize: 30, color: '#55606b' }}>Thinking{'.'.repeat(1 + (Math.floor(t * 3) % 3))}</div>}
            {reply > 0 && (
              <div style={{ alignSelf: 'flex-start', maxWidth: 640, background: '#eef0f3', borderRadius: 22, padding: '18px 24px 20px', fontFamily: HELV, fontSize: 28, color: '#111', transform: `scale(${lerp(0.8, 1, reply)})`, transformOrigin: 'left top', opacity: clamp(reply * 2) }}>
                <div style={{ fontWeight: 800 }}>Great question! Here’s a simple 47-step plan 🧴</div>
                {['Step 1: Locate your hair.', 'Step 2: Locate water.', 'Step 3: Introduce them.', 'Step 4: Do not panic.'].slice(0, steps).map((s) => <div key={s} style={{ marginTop: 6 }}>{s}</div>)}
              </div>
            )}
          </div>
        </div>
      </div>
      <Kick colour="#111" size={42} style={{ position: 'absolute', left: 0, right: 0, top: 990, opacity: p(t, AT.intervention + 0.2, AT.intervention + 0.6) }}>Technological intervention required</Kick>
    </Layer>
  );
}

// ---- 36.4 – 40.4  "The princess of panic! The duchess of overthinking!"
const THOUGHTS = ['what did she MEAN', 'is it the emoji', 'draft 14', 'screenshot sent to 3 chats', 'they hate me', 'read at 9:41', 'should I call', 'too late to call', 'what if', 'voice note?', 'delete it', 'no, keep it'];
function ShotPanic({ t }: { t: number }) {
  const o = win(t, 36.4, 40.4, 0.25, 0.3);
  const press = t > AT.panicHit ? Math.max(0, 1 - (t - AT.panicHit) / 0.25) : 0;
  const ring = p(t, AT.panicHit, AT.panicHit + 0.7);
  const btnIn = backOut(p(t, AT.panic, AT.panic + 0.4));
  const toMap = easeInOut(p(t, AT.overthinking - 0.1, AT.overthinking + 0.4));
  return (
    <Layer o={o}>
      {/* the panic button, with its tiara */}
      <div style={{ position: 'absolute', left: lerp(760, 140, toMap), top: lerp(420, 600, toMap), transform: `scale(${lerp(btnIn * 1.7, 0.6, toMap)})`, transformOrigin: '50% 50%' }}>
        <svg width={400} height={380} viewBox="0 0 400 380" aria-hidden>
          <path d="M120 70 L 150 20 L 180 60 L 200 10 L 220 60 L 250 20 L 280 70 Z" fill="#ffd86a" stroke="#5a3d08" strokeWidth={5} />
          <ellipse cx={200} cy={300} rx={180} ry={60} fill="#444" stroke="#111" strokeWidth={6} />
          <ellipse cx={200} cy={lerp(230, 262, press)} rx={150} ry={56} fill="#e23b2e" stroke="#111" strokeWidth={6} />
          <rect x={50} y={lerp(230, 262, press)} width={300} height={lerp(70, 38, press)} fill="#b71c13" />
          <ellipse cx={200} cy={lerp(230, 262, press)} rx={150} ry={56} fill="#e23b2e" stroke="#111" strokeWidth={6} />
          <text x={200} y={lerp(248, 280, press)} textAnchor="middle" fontFamily={HELV} fontWeight={900} fontSize={54} fill="#fff">PANIC</text>
        </svg>
        {ring > 0 && ring < 1 && <div aria-hidden style={{ position: 'absolute', left: 200 - 400 * ring, top: 250 - 400 * ring, width: 800 * ring, height: 800 * ring, borderRadius: '50%', border: `${8 * (1 - ring)}px solid rgba(226,59,46,${1 - ring})` }} />}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 110, opacity: win(t, AT.panic, AT.overthinking + 0.1, 0.25, 0.2) }}>
        <Kick colour="#ffb3d1" size={40}>The Princess of</Kick>
        <Head size={170} colour="#ff4f8b" style={{ marginTop: 6 }}>Panic!</Head>
      </div>
      {/* the overthinking mind-map: one text, a thousand branches */}
      {toMap > 0 && (
        <svg width={1920} height={1080} style={{ ...full }} aria-hidden>
          {THOUGHTS.map((_, i) => {
            const k = p(t, AT.overthinking + i * 0.1, AT.overthinking + 0.35 + i * 0.1);
            const a = -Math.PI / 2 + (i - (THOUGHTS.length - 1) / 2) * 0.27;
            const r = 260 + (i % 3) * 110;
            return <line key={i} x1={1140} y1={640} x2={1140 + Math.cos(a) * r * 1.42 * k} y2={640 + Math.sin(a) * r * k} stroke="#b46cff" strokeWidth={4} opacity={0.8} />;
          })}
        </svg>
      )}
      {toMap > 0 && (
        <>
          <div style={{ position: 'absolute', left: 1000, top: 600, width: 280, background: '#fff', border: '5px solid #111', borderRadius: 16, padding: '10px 14px', fontFamily: HELV, fontWeight: 800, fontSize: 26, textAlign: 'center', opacity: toMap }}>💬 “ok.”</div>
          {THOUGHTS.map((s, i) => {
            const k = backOut(p(t, AT.overthinking + 0.25 + i * 0.1, AT.overthinking + 0.5 + i * 0.1));
            const a = -Math.PI / 2 + (i - (THOUGHTS.length - 1) / 2) * 0.27;
            const r = 260 + (i % 3) * 110;
            return k > 0 ? (
              <div key={s} style={{ position: 'absolute', left: 1140 + Math.cos(a) * r * 1.42 - 120, top: 640 + Math.sin(a) * r - 22, width: 240, transform: `scale(${k})`, background: NOTES[i % NOTES.length], border: '3px solid #111', borderRadius: 999, padding: '6px 12px', fontFamily: HELV, fontWeight: 700, fontSize: 20, textAlign: 'center', boxShadow: '4px 4px 0 rgba(0,0,0,0.4)' }}>{s}</div>
            ) : null;
          })}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 880, opacity: p(t, AT.overthinkingHit - 0.2, AT.overthinkingHit + 0.2) }}>
            <Kick colour="#d9c2ff" size={34}>The Duchess of</Kick>
            <Head size={110} colour="#b46cff">Overthinking</Head>
          </div>
        </>
      )}
    </Layer>
  );
}

// ---- 40.2 – 43.9  "The undisputed queen of ORGANISED MESS!"
const COLS = ['TO DO', 'DOING', 'PANIC'];
function ShotMess({ t }: { t: number }) {
  const o = win(t, 40.2, 43.9, 0.2, 0.4);
  const exploded = t >= AT.mess;
  const boom = easeOut(p(t, AT.mess, AT.mess + 0.8));
  const label = backOut(p(t, AT.mess + 0.05, AT.mess + 0.4));
  return (
    <Layer o={o}>
      <div aria-hidden style={{ ...full, backgroundImage: 'radial-gradient(rgba(70,40,10,0.35) 1.5px, transparent 2px)', backgroundSize: '9px 11px' }} />
      <Kick colour="#fff" size={40} style={{ position: 'absolute', left: 0, right: 0, top: 40, opacity: p(t, AT.queen, AT.queen + 0.3), textShadow: '0 3px 0 #000' }}>The undisputed queen of</Kick>
      {/* the perfectly organised board… */}
      {COLS.map((c, ci) => (
        <div key={c} style={{ position: 'absolute', left: 200 + ci * 520, top: 130, width: 480, opacity: exploded ? 1 - boom : 1 }}>
          <div style={{ background: '#111', color: '#fff', fontFamily: MONO, fontWeight: 900, fontSize: 34, letterSpacing: '0.2em', textAlign: 'center', padding: '8px 0', border: '4px solid #000' }}>{c}</div>
        </div>
      ))}
      {Array.from({ length: 15 }, (_, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const inK = backOut(p(t, AT.queen + i * 0.07, AT.queen + 0.3 + i * 0.07));
        const x0 = 220 + col * 520 + (row % 2) * 220;
        const y0 = 220 + row * 150;
        const ang = (i * 2.399) % 6.28;
        const fly = exploded ? boom : 0;
        return (
          <div key={i} style={{ position: 'absolute', left: x0 + Math.cos(ang) * 1400 * fly, top: y0 + Math.sin(ang) * 900 * fly - 200 * fly, width: 200, height: 130, transform: `scale(${inK}) rotate(${lerp(((i * 7) % 6) - 3, ((i * 97) % 120) - 60, fly)}deg)`, background: NOTES[col + (row % 2)], border: '4px solid #111', boxShadow: '6px 8px 0 rgba(0,0,0,0.4)', fontFamily: HELV, fontWeight: 700, fontSize: 20, padding: 10, color: '#111' }}>
            {['Plan the plan', 'Colour-code it', 'Re-colour-code', 'Spreadsheet', 'Back-up plan', 'Panic', 'Label it', 'Group chat', 'Plan B', 'Plan B2', 'Label the labels', 'Panic (cont.)', 'Tidy', 'Un-tidy', 'Start again'][i]}
          </div>
        );
      })}
      {label > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 330, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30, transform: `scale(${lerp(1.8, 1, label)})`, opacity: clamp(label * 1.5) }}>
          <Tape text="ORGANISED" size={150} style={{ transform: 'rotate(-3deg)' }} />
          <Tape text="MESS" size={210} colour="#2f4fd8" style={{ transform: 'rotate(2deg)' }} />
        </div>
      )}
    </Layer>
  );
}

// ---- 43.4 – 51.3  The platform: "LADIES AND GENTLEMEN… MAKE SOME NOISE FOR THE ONE… THE ONLY… KEISHAAAA!"
function Train({ arrive, doors, through }: { arrive: number; doors: number; through: number }) {
  // Car is 2600 wide; doors centred. Arrives from the right at speed and stops exactly centred.
  const x = lerp(2200, 0, easeOut(arrive));
  const blur = (1 - easeOut(arrive)) * 24;
  const leaf = easeInOut(doors) * 290;
  return (
    <div style={{ position: 'absolute', left: -340 + x, top: -10, width: 2600, height: 1100, transform: `scale(${lerp(1, 3.2, easeIn(through))})`, transformOrigin: `${1300 - x}px 550px`, opacity: 1 - p(through, 0.55, 1), filter: blur > 0.5 ? `blur(${blur}px)` : undefined, zIndex: 40 }}>
      {/* the stainless body (a hole where the doors are) */}
      {[
        [0, 1300 - 300],
        [1300 + 300, 1000],
      ].map(([l, w]) => (
        <div key={l} style={{ position: 'absolute', left: l, top: 0, width: w, height: 1100, background: 'repeating-linear-gradient(90deg, #c9ced6 0 18px, #aeb4bd 18px 22px, #d8dde3 22px 40px)', border: '6px solid #222', borderTop: '16px solid #8b939e' }}>
          {/* window band */}
          <div style={{ position: 'absolute', left: 60, right: 60, top: 230, height: 280, display: 'flex', gap: 40 }}>
            {[0, 1, 2].map((i) => <div key={i} style={{ flex: 1, background: 'linear-gradient(180deg, #ffe9b0, #f7c46a)', border: '8px solid #333', borderRadius: 18, boxShadow: 'inset 0 0 40px rgba(0,0,0,0.25)' }} />)}
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 580, height: 22, background: SUBWAY_RED }} />
        </div>
      ))}
      {/* the 2 sign by the door */}
      <div style={{ position: 'absolute', left: 1300 + 330, top: 110, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Bullet size={90} />
        <span style={{ fontFamily: HELV, fontWeight: 700, fontSize: 40, color: '#111' }}>Contestant Line</span>
      </div>
      {/* the light inside, revealed as the doors part */}
      {/* the doors */}
      {[-1, 1].map((side) => (
        <div key={side} style={{ position: 'absolute', left: side < 0 ? 1000 - leaf : 1300 + leaf, top: 0, width: 300, height: 1100, background: 'repeating-linear-gradient(90deg, #cfd4db 0 18px, #b6bcc5 18px 22px)', border: '6px solid #222', borderTop: '16px solid #8b939e' }}>
          <div style={{ position: 'absolute', left: 40, right: 40, top: 230, height: 360, background: 'linear-gradient(180deg, #ffe9b0, #f7c46a)', border: '8px solid #333', borderRadius: 16 }} />
          <div style={{ position: 'absolute', left: side < 0 ? 'auto' : 0, right: side < 0 ? 0 : 'auto', top: 0, bottom: 0, width: 14, background: '#1a1a1a' }} />
        </div>
      ))}
    </div>
  );
}
function ShotSubway({ t }: { t: number }) {
  const inn = p(t, 43.4, 44.3);
  const headlight = easeIn(p(t, AT.noise, AT.theOnly + 0.6));
  const arrive = p(t, AT.theOnly + 0.15, AT.name - 0.1);
  const doors = p(t, AT.name, AT.name + 0.45);
  const through = p(t, AT.name + 0.4, KEISHA_DONE - 0.05);
  const stopped = t >= AT.name - 0.1;
  const lines: [number, number, ReactNode][] = [
    [AT.ladies, AT.noise, <span key="l">LADIES &amp; GENTLEMEN</span>],
    [AT.noise, AT.theOne, <span key="n">MAKE SOME NOISE FOR</span>],
    [AT.theOne, AT.theOnly, <span key="o">THE ONE…</span>],
    [AT.theOnly, AT.name + 0.2, <span key="y">THE ONLY…</span>],
  ];
  return (
    <div style={{ ...full }}>
      {/* the station: tiled wall, mosaic band, platform edge — hidden once the train fills the frame */}
      {!stopped && (
        <div style={{ ...full, opacity: inn }}>
          <div aria-hidden style={{ ...full, background: '#f2f0e8', backgroundImage: 'linear-gradient(#d9d5c7 2px, transparent 2px), linear-gradient(90deg, #d9d5c7 2px, transparent 2px)', backgroundSize: '64px 32px' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 160, height: 300, background: '#6b1d1d', borderTop: '14px solid #c99a3a', borderBottom: '14px solid #c99a3a', backgroundImage: 'linear-gradient(rgba(0,0,0,0.15) 2px, transparent 2px), linear-gradient(90deg, rgba(0,0,0,0.15) 2px, transparent 2px)', backgroundSize: '22px 22px', display: 'grid', placeItems: 'center' }}>
            {lines.map(([a, b, node]) => {
              const k = win(t, a - 0.05, b, 0.2, 0.2);
              return k > 0 ? (
                <div key={a} className="display" style={{ position: 'absolute', fontSize: a === AT.theOnly ? 200 : a === AT.theOne ? 180 : 120, color: '#f2f0e8', letterSpacing: '0.06em', opacity: k, transform: `scale(${lerp(0.96, 1.03, p(t, a, b))})`, textShadow: '0 6px 0 rgba(0,0,0,0.35)' }}>
                  {node}
                </div>
              ) : null;
            })}
          </div>
          {/* station name sign */}
          <div style={{ position: 'absolute', left: 140, top: 540, display: 'flex', alignItems: 'center', gap: 18, background: '#111', padding: '14px 28px', border: '4px solid #fff', opacity: p(t, 43.6, 44.2) }}>
            <Bullet size={70} />
            <span style={{ fontFamily: HELV, fontWeight: 700, fontSize: 48, color: '#fff' }}>Contestant Nº 2 · All stops</span>
          </div>
          {/* the platform and its yellow edge */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 860, bottom: 0, background: '#7d7d7d' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 860, height: 40, background: `repeating-linear-gradient(90deg, ${TAXI} 0 20px, #d49a00 20px 24px)` }} />
          {/* headlights washing along the tiles from the tunnel */}
          <div aria-hidden style={{ position: 'absolute', right: -400 + headlight * 200, top: 300, width: 1400 * (0.3 + headlight), height: 700, background: `radial-gradient(ellipse at 100% 50%, rgba(255,250,220,${0.75 * headlight}), transparent 65%)`, mixBlendMode: 'screen' }} />
        </div>
      )}
      {t >= AT.theOnly + 0.15 && <Train arrive={arrive} doors={doors} through={through} />}
      {/* the light from inside the carriage as the doors open */}
      {doors > 0 && <div aria-hidden style={{ ...full, zIndex: 45, background: `radial-gradient(ellipse at 50% 55%, rgba(255,248,225,${0.6 * (1 - p(t, AT.name + 0.2, AT.name + 1.1))}), transparent 55%)` }} />}
    </div>
  );
}
