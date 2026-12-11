/**
 * Opening ceremony — Keira's cinematic introduction (producer, 11 Dec): "Barely Surviving", representing Hounslow.
 * Her own visual language: a dreamy, pastel, slightly delirious in-flight daydream over Hounslow — skywriting,
 * Heathrow jets, Roman marble for a 50 % Latin result, loo-roll map pins, soft-focus dream bubbles, a vital-signs
 * monitor on 1 % — ending in an aircraft cabin where the window blind snaps up on her card.
 *
 * The commentary was recovered from her ACTUAL recording (media/show/introduce-keira.mp3, 55.8 s) by local
 * transcription (faster-whisper, small.en, on this laptop) with word-level timestamps; see docs/26-keira-intro.md.
 * Same engine as Alise's and Keisha's: a pure function of the narration clock, no extra media, soft pulses only.
 * Her name never appears before the payoff.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { CeremonyPerson } from '../../../shared/types';
import { inkOutline } from '../../design/outline';
import { backOut, clamp, easeIn, easeInOut, easeOut, full, lerp, p, shake, useFrameTime, win } from './motion';

/** Seconds into the narration (word-level transcription of the recording). */
export const AT = {
  finally: 0.0,
  contestant: 1.58,
  three: 2.62,
  representing: 4.28,
  magnificent: 5.08,
  hounslow: 6.78,
  duchess: 7.96,
  delusion: 8.96,
  queen: 10.0,
  priorities: 10.94,
  academic: 12.92,
  powerhouse: 13.58,
  achievement: 15.82,
  remains: 16.4,
  fifty: 17.92,
  latin: 20.3,
  woman: 21.78,
  defecating: 24.62,
  geographical: 26.86,
  because: 28.38,
  needs: 29.4,
  shit1: 29.9,
  shit2: 32.08,
  daydreaming: 33.12,
  physical: 36.58,
  partTime: 38.62,
  procrastination: 40.28,
  ambassador: 42.44,
  absent: 43.44,
  undisputed: 45.0,
  barely: 46.78,
  surviving: 47.3,
  ladies: 49.36,
  noise: 51.08,
  theOne: 52.26,
  theOnly: 53.14,
  name: 54.2,
  nameEnd: 55.3,
};
/** The camera has flown through the window onto her card by here. */
export const KEIRA_DONE = 55.75;

const LILAC = '#c8b6ff';
const PEACH = '#ffc9a8';
const SKY = '#a8d8ff';
const NAVY = '#23214f';
const PLUM = '#5a3b7a';
const CORAL = '#e26d5c';
const CAUTION = '#ffd23f';
const INK = '#1a1714';
const SERIF = "'DM Serif Display', Georgia, serif";
const HELV = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

const Layer = ({ o = 1, style, children }: { o?: number; style?: CSSProperties; children: ReactNode }) =>
  o <= 0.001 ? null : <div style={{ ...full, opacity: o, ...style }}>{children}</div>;

/** Dreamy, iridescent script — her signature face. */
const Dream = ({ children, size, style }: { children: ReactNode; size: number; style?: CSSProperties }) => (
  <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: size, lineHeight: 0.95, textAlign: 'center', background: 'linear-gradient(100deg, #fff 0%, #ffd6f2 25%, #c8b6ff 50%, #a8d8ff 75%, #fff 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 4px 0 rgba(90,59,122,0.55)) drop-shadow(0 0 30px rgba(255,255,255,0.45))', ...style }}>{children}</div>
);
const Kick = ({ children, colour = '#fff', size = 34, style }: { children: ReactNode; colour?: string; size?: number; style?: CSSProperties }) => (
  <div style={{ fontFamily: HELV, fontWeight: 700, fontSize: size, letterSpacing: '0.34em', textTransform: 'uppercase', textAlign: 'center', color: colour, textShadow: '0 2px 10px rgba(0,0,0,0.25)', ...style }}>{children}</div>
);
const Head = ({ children, size, colour = '#fff', style }: { children: ReactNode; size: number; colour?: string; style?: CSSProperties }) => (
  <div className="display" style={{ fontSize: size, lineHeight: 0.92, textTransform: 'uppercase', textAlign: 'center', color: colour, textShadow: inkOutline(Math.max(3, size * 0.025), INK, size * 0.04, 16), ...style }}>{children}</div>
);

/** A soft cumulus cloud. */
const Cloud = ({ x, y, s = 1, o = 0.9 }: { x: number; y: number; s?: number; o?: number }) => (
  <svg width={360 * s} height={170 * s} viewBox="0 0 360 170" style={{ position: 'absolute', left: x, top: y, opacity: o, filter: 'blur(1px)' }} aria-hidden>
    <path d="M60 150 C 10 150, 0 100, 40 86 C 30 40, 90 20, 120 50 C 140 6, 220 6, 236 52 C 270 26, 340 50, 320 100 C 360 110, 350 150, 310 150 Z" fill="#fff" />
  </svg>
);

/** A jet in silhouette (generic). */
const Jet = ({ w, colour = '#fff', style }: { w: number; colour?: string; style?: CSSProperties }) => (
  <svg width={w} height={w * 0.36} viewBox="0 0 300 108" style={style} aria-hidden>
    <path d="M6 58 C 40 50, 200 46, 268 50 C 290 52, 298 58, 290 62 C 270 66, 200 66, 40 66 Z" fill={colour} stroke={INK} strokeWidth={3} />
    <path d="M140 56 L 96 6 L 120 6 L 190 54 Z" fill={colour} stroke={INK} strokeWidth={3} />
    <path d="M140 62 L 100 104 L 124 104 L 186 64 Z" fill={colour} stroke={INK} strokeWidth={3} />
    <path d="M24 56 L 6 24 L 22 24 L 50 54 Z" fill={colour} stroke={INK} strokeWidth={3} />
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <circle key={i} cx={200 + i * 9} cy={55} r={2.4} fill={PLUM} />)}
  </svg>
);

// ---------------------------------------------------------------- paper planes + clouds at the reveal; dust always

type Bit = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; s: number; kind: 'plane' | 'puff' | 'mote'; life: number; max: number; c: string };

function Drift({ getPos }: { getPos: () => number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const bits: Bit[] = [];
    const fired = new Set<string>();
    let lastWall = performance.now();
    let last = getPos();
    let raf = 0;
    const loop = () => {
      const t = getPos();
      const wall = performance.now();
      const dt = Math.min(0.05, (wall - lastWall) / 1000);
      lastWall = wall;
      if (t < last - 0.5) {
        bits.length = 0;
        fired.clear();
      }
      last = t;
      if (t < AT.name && Math.random() < 16 * dt && bits.length < 400) bits.push({ x: Math.random() * 1920, y: 1100, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, rot: 0, vr: 0, s: 1 + Math.random() * 2.5, kind: 'mote', life: 0, max: 12, c: 'rgba(255,255,255,0.7)' });
      if (!fired.has('name') && t >= AT.name + 0.15 && t - AT.name < 0.8) {
        fired.add('name');
        for (let i = 0; i < 70; i++) {
          const a = Math.random() * Math.PI * 2;
          const v = 500 + Math.random() * 1100;
          bits.push({ x: 960, y: 540, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 120, rot: a, vr: (Math.random() - 0.5) * 2, s: 26 + Math.random() * 26, kind: 'plane', life: 0, max: 3 + Math.random(), c: ['#fff', '#ffd6f2', '#c8b6ff', '#a8d8ff', '#ffc9a8'][i % 5] });
        }
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * Math.PI * 2;
          bits.push({ x: 960, y: 540, vx: Math.cos(a) * 700, vy: Math.sin(a) * 450, rot: 0, vr: 0, s: 60 + Math.random() * 70, kind: 'puff', life: 0, max: 1.8, c: '#fff' });
        }
      }
      ctx.clearRect(0, 0, 1920, 1080);
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.life += dt;
        if (b.life > b.max) {
          bits.splice(i, 1);
          continue;
        }
        if (b.kind === 'plane') {
          b.vx *= 1 - 0.9 * dt;
          b.vy = b.vy * (1 - 0.9 * dt) + 40 * dt;
          b.rot = Math.atan2(b.vy, b.vx);
        } else if (b.kind === 'puff') {
          b.vx *= 1 - 2.5 * dt;
          b.vy *= 1 - 2.5 * dt;
          b.s += 60 * dt;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        ctx.globalAlpha = clamp(Math.min(b.life / 0.2, (b.max - b.life) / 0.7));
        if (b.kind === 'mote' || b.kind === 'puff') {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.s, 0, 6.283);
          ctx.fillStyle = b.kind === 'puff' ? 'rgba(255,255,255,0.55)' : b.c;
          ctx.fill();
        } else {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.rot);
          ctx.beginPath();
          ctx.moveTo(b.s, 0);
          ctx.lineTo(-b.s * 0.7, -b.s * 0.55);
          ctx.lineTo(-b.s * 0.35, 0);
          ctx.lineTo(-b.s * 0.7, b.s * 0.55);
          ctx.closePath();
          ctx.fillStyle = b.c;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.5;
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(b.s, 0);
          ctx.lineTo(-b.s * 0.35, 0);
          ctx.stroke();
          ctx.restore();
        }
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

export function KeiraSequence({ getPos, person }: { getPos: () => number; person: CeremonyPerson }) {
  const t = useFrameTime(getPos);
  void person;
  if (t >= KEIRA_DONE) return null;
  const sx = shake(t, AT.hounslow, 14, 0.6) + shake(t, AT.fifty, 8) + shake(t, AT.shit1, 6) + shake(t, AT.barely + 0.5, 10) + shake(t, AT.name, 8);
  const sy = shake(t + 0.05, AT.hounslow, 9, 0.6);
  const open = t >= AT.name - 0.05;
  const bg =
    t < 4.1 ? 'linear-gradient(180deg, #8e7cc3 0%, #c8b6ff 40%, #ffc9a8 85%, #ffe3c9 100%)'
    : t < 7.7 ? 'linear-gradient(180deg, #23214f 0%, #5a3b7a 45%, #e26d5c 80%, #ffb36b 100%)'
    : t < 12.7 ? 'radial-gradient(ellipse at 50% 40%, #ffe6f6 0%, #d9c8ff 45%, #a89be6 100%)'
    : t < 21.4 ? 'radial-gradient(ellipse at 50% 35%, #f6efe2 0%, #ddd2bd 60%, #b9ab92 100%)'
    : t < 32.8 ? 'linear-gradient(180deg, #a8d8ff 0%, #d9efff 60%, #f3faff 100%)'
    : t < 40.0 ? 'radial-gradient(ellipse at 50% 45%, #fff4fb 0%, #ffd6f2 40%, #c8b6ff 100%)'
    : t < 48.3 ? 'radial-gradient(ellipse at 50% 45%, #2b2550 0%, #15122e 70%, #0b0a1a 100%)'
    : open ? 'transparent'
    : '#0d0c1c';
  return (
    <div data-testid="keira-sequence" data-t={t.toFixed(1)} style={{ ...full, background: open ? 'transparent' : '#000', overflow: 'hidden', zIndex: 5, pointerEvents: 'none' }}>
      <div style={{ ...full, background: bg }} />
      <div style={{ ...full, transform: `translate(${sx}px, ${sy}px)` }}>
        {t >= -0.5 && t < 4.3 && <ShotSkywrite t={t} />}
        {t >= 4.0 && t < 7.8 && <ShotHounslow t={t} />}
        {t >= 7.7 && t < 12.8 && <ShotDuchess t={t} />}
        {t >= 12.6 && t < 21.5 && <ShotLatin t={t} />}
        {t >= 21.4 && t < 32.9 && <ShotAnywhere t={t} />}
        {t >= 32.7 && t < 40.2 && <ShotDaydream t={t} />}
        {t >= 39.9 && t < 48.6 && <ShotSurviving t={t} />}
        {t >= 48.2 && <ShotCabin t={t} />}
      </div>
      {/* the battery that's been on 1 % all night, in the corner throughout */}
      {t > 4.0 && t < 48.3 && (
        <div style={{ position: 'absolute', right: 40, top: 30, zIndex: 50, display: 'flex', alignItems: 'center', gap: 10, opacity: win(t, 4.0, 48.3, 0.4, 0.4), fontFamily: HELV, fontWeight: 800, fontSize: 24, color: '#fff', textShadow: '0 2px 6px rgba(0,0,0,0.5)' }}>
          <span>1%</span>
          <div style={{ position: 'relative', width: 64, height: 30, border: '4px solid #fff', borderRadius: 7, boxShadow: '0 2px 6px rgba(0,0,0,0.4)' }}>
            <div style={{ position: 'absolute', left: 3, top: 3, bottom: 3, width: 6, background: '#e23b2e', borderRadius: 2, opacity: 0.6 + 0.4 * Math.cos(t * 2.2) }} />
            <div style={{ position: 'absolute', right: -10, top: 6, width: 5, height: 10, background: '#fff', borderRadius: 2 }} />
          </div>
        </div>
      )}
      <Drift getPos={getPos} />
    </div>
  );
}

// ---- 0 – 4.3  "And finally… contestant number three"
function ShotSkywrite({ t }: { t: number }) {
  const fly = p(t, 0.4, 3.6);
  const write = p(t, AT.contestant, AT.three + 0.5);
  const out = p(t, 3.9, 4.3);
  // the contrail traces a looping "3" behind the plane
  const path = 'M 640 330 C 760 220, 1040 220, 1040 360 C 1040 470, 860 480, 820 480 C 900 480, 1100 500, 1100 640 C 1100 800, 780 820, 640 700';
  return (
    <Layer o={1 - out}>
      <Cloud x={lerp(-100, 80, fly)} y={120} s={1.4} o={0.85} />
      <Cloud x={lerp(1500, 1300, fly)} y={680} s={1.8} o={0.8} />
      <Cloud x={lerp(1200, 1050, fly)} y={70} s={1} o={0.7} />
      <Kick colour={PLUM} size={40} style={{ position: 'absolute', left: 0, right: 0, top: 70, opacity: win(t, 0.1, 4.3, 0.4, 0.4) }}>And finally…</Kick>
      <svg width={1920} height={1080} style={{ ...full }} aria-hidden>
        <path d={path} fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth={46} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - easeInOut(write)} style={{ filter: 'blur(3px)' }} />
        <path d={path} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth={80} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - easeInOut(write)} style={{ filter: 'blur(14px)' }} />
      </svg>
      {write > 0 && write < 1 && (() => {
        // the little jet at the head of the contrail (approximate along the 3)
        const k = easeInOut(write);
        const x = k < 0.45 ? lerp(640, 1040, k / 0.45) : lerp(1100, 640, (k - 0.45) / 0.55);
        const y = k < 0.45 ? lerp(330, 480, k / 0.45) : lerp(480, 700, (k - 0.45) / 0.55);
        return <Jet w={150} style={{ position: 'absolute', left: x - 75, top: y - 30, transform: k < 0.45 ? 'none' : 'scaleX(-1)' }} />;
      })()}
      <div style={{ position: 'absolute', left: 1180, top: 470, opacity: p(t, AT.three, AT.three + 0.4) }}>
        <Kick colour={PLUM} size={46} style={{ textAlign: 'left' }}>Contestant</Kick>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 90, color: '#fff', textShadow: `0 4px 0 ${PLUM}` }}>number three</div>
      </div>
    </Layer>
  );
}

// ---- 4.0 – 7.8  "representing the magnificent borough of Hounslow"
function ShotHounslow({ t }: { t: number }) {
  const o = win(t, 4.0, 7.8, 0.3, 0.3);
  const sign = backOut(p(t, AT.representing, AT.representing + 0.5));
  const jet = easeIn(p(t, AT.hounslow - 0.9, AT.hounslow + 0.5));
  const sparkle = p(t, AT.magnificent, AT.magnificent + 0.6);
  return (
    <Layer o={o}>
      {/* runway approach lights */}
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} aria-hidden style={{ position: 'absolute', left: 960 - 20 - i * 30 * 0, top: 1040 - i * 40, width: 40 + i * 4, height: 10, marginLeft: -i * 2, background: '#ffe9a0', borderRadius: 5, boxShadow: '0 0 18px 6px rgba(255,233,160,0.7)', opacity: 0.4 + 0.6 * ((Math.floor(t * 8) - i) % 9 === 0 ? 1 : 0.3) }} />
      ))}
      <Kick style={{ position: 'absolute', left: 0, right: 0, top: 90, opacity: p(t, AT.representing, AT.representing + 0.3) }}>Representing</Kick>
      <div style={{ position: 'absolute', left: 460, top: 230, width: 1000, transform: `scale(${lerp(0.5, 1, sign)})`, opacity: clamp(sign * 2) }}>
        <div style={{ background: '#fff', border: `10px solid ${INK}`, borderRadius: 16, padding: '24px 40px 30px', textAlign: 'center', boxShadow: '0 30px 60px rgba(0,0,0,0.5)' }}>
          <div style={{ fontFamily: HELV, fontWeight: 700, fontSize: 40, color: '#444' }}>Welcome to the</div>
          <div style={{ position: 'relative', display: 'inline-block', fontFamily: SERIF, fontStyle: 'italic', fontSize: 70, color: PLUM, margin: '6px 0' }}>
            magnificent
            {sparkle > 0 && sparkle < 1 && ['✦', '✧', '✦'].map((s, i) => <span key={i} style={{ position: 'absolute', left: `${20 + i * 35}%`, top: -30 - 40 * sparkle, fontSize: 40, color: CAUTION, opacity: 1 - sparkle }}>{s}</span>)}
          </div>
          <div style={{ fontFamily: HELV, fontWeight: 700, fontSize: 44, color: '#444' }}>London Borough of</div>
          <div className="display" style={{ fontSize: 170, lineHeight: 1, color: INK, letterSpacing: '0.02em' }}>HOUNSLOW</div>
          <div style={{ fontFamily: HELV, fontSize: 26, color: '#777', marginTop: 6 }}>Twinned with the 05:50 from Heathrow</div>
        </div>
      </div>
      {/* the jet roaring in low over the sign on "Hounslow" */}
      {jet > 0 && <Jet w={lerp(300, 2400, jet)} colour="#f3f3f7" style={{ position: 'absolute', left: lerp(1900, -1200, jet), top: lerp(80, -380, jet), filter: 'drop-shadow(0 30px 30px rgba(0,0,0,0.5))' }} />}
    </Layer>
  );
}

// ---- 7.7 – 12.8  "the Duchess of Delusion, the Queen of Questionable Priorities"
const PRIORITIES = ['Nap', 'Snacks', 'Nap (again)', 'Watch one episode (six)', 'Plan to be productive', '…', 'Survive'];
function ShotDuchess({ t }: { t: number }) {
  const o = win(t, 7.7, 12.8, 0.3, 0.3);
  const del = backOut(p(t, AT.delusion, AT.delusion + 0.4));
  const toList = easeInOut(p(t, AT.queen - 0.1, AT.queen + 0.4));
  return (
    <Layer o={o}>
      <Cloud x={120} y={140} s={1.2} o={0.7} />
      <Cloud x={1450} y={760} s={1.6} o={0.7} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: lerp(300, 90, toList), transform: `scale(${lerp(1, 0.55, toList)})`, transformOrigin: '50% 0' }}>
        <Kick colour={PLUM} size={44} style={{ opacity: p(t, AT.duchess, AT.duchess + 0.3) }}>The Duchess of</Kick>
        <div style={{ transform: `scale(${del ? lerp(1.4, 1, del) : 1.4})`, opacity: del }}>
          <Dream size={230}>Delusion</Dream>
        </div>
      </div>
      {toList > 0 && (
        <div style={{ position: 'absolute', left: 560, top: lerp(1100, 330, toList), width: 800, background: '#fff', border: `6px solid ${INK}`, borderRadius: 18, padding: '22px 36px 26px', boxShadow: `14px 16px 0 ${PLUM}`, transform: 'rotate(-1.5deg)' }}>
          <div style={{ fontFamily: HELV, fontWeight: 800, fontSize: 28, letterSpacing: '0.24em', color: PLUM }}>QUESTIONABLE PRIORITIES</div>
          {PRIORITIES.map((s, i) => {
            const k = p(t, AT.priorities + i * 0.12, AT.priorities + 0.2 + i * 0.12);
            return (
              <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 10, opacity: k, transform: `translateX(${(1 - k) * 40}px)` }}>
                <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 30, color: CORAL, width: 50 }}>{s === 'Survive' ? '47.' : `${i + 1}.`}</span>
                <span style={{ fontFamily: SERIF, fontSize: 40, color: INK }}>{s}</span>
              </div>
            );
          })}
        </div>
      )}
    </Layer>
  );
}

// ---- 12.6 – 21.5  "an academic powerhouse whose crowning intellectual achievement remains an astonishing 50 % in her Year 9 Latin test"
function ShotLatin({ t }: { t: number }) {
  const o = win(t, 12.6, 21.5, 0.3, 0.3);
  const cols = easeOut(p(t, AT.academic, AT.academic + 0.8));
  const bust = backOut(p(t, AT.powerhouse, AT.powerhouse + 0.5));
  const paper = backOut(p(t, AT.remains, AT.remains + 0.5));
  const ring = p(t, AT.fifty, AT.fifty + 0.5);
  const roman = p(t, AT.fifty - 0.1, AT.fifty + 0.2);
  const decode = p(t, 18.9, 19.3);
  return (
    <Layer o={o}>
      {/* the temple of learning */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} aria-hidden style={{ position: 'absolute', left: 150 + i * 300, top: lerp(1100, 160, cols), width: 110, height: 820, background: 'repeating-linear-gradient(90deg, #f4efe4 0 16px, #ddd5c4 16px 22px)', border: `5px solid #9c8f78`, borderRadius: 4, opacity: 0.85 }} />
      ))}
      <div aria-hidden style={{ position: 'absolute', left: 80, right: 80, top: lerp(-200, 90, cols), height: 90, background: '#efe8da', border: '5px solid #9c8f78', clipPath: 'polygon(0 100%, 50% 0, 100% 100%)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 210, opacity: win(t, AT.academic, AT.remains + 0.2, 0.3, 0.3) }}>
        <Kick colour="#6b5a3a" size={40}>An academic</Kick>
        <Head size={170} colour="#f4efe4" style={{ textShadow: inkOutline(5, '#6b5a3a', 8, 16) }}>Powerhouse</Head>
        <Kick colour="#6b5a3a" size={30} style={{ marginTop: 20, opacity: p(t, AT.achievement - 0.6, AT.achievement) }}>Crowning intellectual achievement:</Kick>
      </div>
      {/* a marble bust in a laurel crown */}
      <svg width={300} height={360} viewBox="0 0 300 360" style={{ position: 'absolute', left: 810, top: lerp(1100, 560, bust), opacity: 1 - p(t, AT.remains, AT.remains + 0.3) }} aria-hidden>
        <ellipse cx={150} cy={120} rx={78} ry={96} fill="#f4efe4" stroke="#9c8f78" strokeWidth={5} />
        <path d="M60 330 C 60 230, 240 230, 240 330 Z" fill="#f4efe4" stroke="#9c8f78" strokeWidth={5} />
        <rect x={120} y={200} width={60} height={50} fill="#f4efe4" stroke="#9c8f78" strokeWidth={5} />
        <path d="M70 70 C 110 30, 190 30, 230 70" fill="none" stroke="#5f9a4a" strokeWidth={14} strokeDasharray="18 8" />
        <rect x={40} y={330} width={220} height={26} fill="#ddd5c4" stroke="#9c8f78" strokeWidth={5} />
      </svg>
      {/* the exam paper */}
      {paper > 0 && (
        <div style={{ position: 'absolute', left: 500, top: lerp(-900, 230, paper), width: 920, transform: `rotate(${lerp(-12, -3, paper)}deg)`, background: '#fbfaf3', border: `5px solid ${INK}`, padding: '28px 40px 34px', boxShadow: '20px 24px 0 rgba(0,0,0,0.3)', backgroundImage: 'linear-gradient(transparent 46px, rgba(47,79,216,0.2) 46px, rgba(47,79,216,0.2) 48px, transparent 48px)', backgroundSize: '100% 48px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: HELV, fontWeight: 800, fontSize: 30, color: INK }}>
            <span>LATIN — YEAR 9</span>
            <span style={{ color: '#777' }}>Name: Contestant Nº 3</span>
          </div>
          <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 40, color: '#444', marginTop: 30 }}>1. Translate: “Veni, vidi, vici.”</div>
          <div style={{ fontFamily: "'Comic Sans MS', 'Chalkboard SE', cursive", fontSize: 40, color: '#2f4fd8', marginTop: 10 }}>I came, I saw, I had a little sit down.</div>
          <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 40, color: '#444', marginTop: 26 }}>2. Decline “mensa”.</div>
          <div style={{ fontFamily: "'Comic Sans MS', 'Chalkboard SE', cursive", fontSize: 40, color: '#2f4fd8', marginTop: 10 }}>No thank you.</div>
          {/* the red-pen mark: L % (= 50 %) */}
          <div style={{ position: 'absolute', right: 40, top: 110, textAlign: 'center' }}>
            <svg width={320} height={220} viewBox="0 0 320 220" aria-hidden style={{ position: 'absolute', left: -20, top: -30 }}>
              <ellipse cx={160} cy={110} rx={150} ry={95} fill="none" stroke="#d01e1e" strokeWidth={9} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - easeOut(ring)} transform="rotate(-8 160 110)" />
            </svg>
            <div style={{ fontFamily: SERIF, fontSize: 150, color: '#d01e1e', lineHeight: 1, opacity: roman, transform: `scale(${lerp(1.6, 1, easeOut(roman))}) rotate(-6deg)`, width: 280 }}>{decode > 0.5 ? '50%' : 'L%'}</div>
            <div style={{ fontFamily: "'Comic Sans MS', 'Chalkboard SE', cursive", fontSize: 34, color: '#d01e1e', marginTop: 8, opacity: p(t, AT.latin, AT.latin + 0.3) }}>“Satis.” (= enough)</div>
          </div>
        </div>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 930, opacity: p(t, AT.fifty, AT.fifty + 0.3) }}>
        <Kick colour="#6b5a3a" size={36}>Astonishing</Kick>
      </div>
    </Layer>
  );
}

// ---- 21.4 – 32.9  "a woman with a rather extraordinary penchant for defecating in absolutely any geographical location…"
const PINS: [number, number][] = [[-0.55, -0.2], [-0.2, -0.45], [0.25, -0.3], [0.5, 0.1], [-0.4, 0.35], [0.1, 0.45], [-0.05, 0.05], [0.62, -0.42], [-0.68, 0.05], [0.35, 0.55], [-0.25, 0.62], [0.72, 0.32], [-0.62, -0.5], [0.05, -0.62]];
function ShotAnywhere({ t }: { t: number }) {
  const o = win(t, 21.4, 32.9, 0.3, 0.3);
  const globe = easeOut(p(t, AT.woman, AT.woman + 0.8));
  const spin = (t - AT.woman) * 14;
  const poster = easeInOut(p(t, AT.because - 0.2, AT.because + 0.4));
  const medal = backOut(p(t, AT.geographical, AT.geographical + 0.5));
  const line1 = p(t, AT.needs - 0.4, AT.needs);
  const line2 = p(t, 30.5, 30.8);
  return (
    <Layer o={o}>
      {/* the globe and its pins */}
      <div style={{ position: 'absolute', left: lerp(560, 120, poster), top: lerp(140, 240, poster), transform: `scale(${lerp(globe, 0.62, poster)})`, transformOrigin: '50% 50%' }}>
        <svg width={800} height={800} viewBox="-400 -400 800 800" aria-hidden>
          <defs>
            <radialGradient id="sea" cx="35%" cy="30%" r="75%">
              <stop offset="0" stopColor="#bfe6ff" />
              <stop offset="1" stopColor="#3b82c4" />
            </radialGradient>
            <clipPath id="globeClip"><circle r={360} /></clipPath>
          </defs>
          <circle r={360} fill="url(#sea)" stroke={INK} strokeWidth={8} />
          <g clipPath="url(#globeClip)" transform={`translate(${((spin * 6) % 720) - 360} 0)`}>
            {[-720, 0, 720].map((dx) => (
              <g key={dx} transform={`translate(${dx} 0)`} fill="#8ee07c" stroke={INK} strokeWidth={5}>
                <path d="M-260 -160 C -180 -240, -60 -220, -40 -140 C -20 -60, -120 -20, -160 40 C -200 100, -300 60, -300 -40 Z" />
                <path d="M40 -220 C 140 -260, 260 -200, 240 -100 C 220 -20, 120 0, 80 -60 C 40 -110, -20 -180, 40 -220 Z" />
                <path d="M60 60 C 120 40, 200 80, 180 180 C 160 260, 80 280, 40 200 C 10 140, 20 80, 60 60 Z" />
              </g>
            ))}
          </g>
          {PINS.map(([px, py], i) => {
            const k = backOut(p(t, AT.defecating + i * 0.16, AT.defecating + 0.3 + i * 0.16));
            return k > 0 ? (
              <g key={i} transform={`translate(${px * 400} ${py * 400 - (1 - clamp(k)) * 200}) scale(${clamp(k)})`}>
                <path d="M0 0 L -16 -40 L 16 -40 Z" fill="#e23b2e" stroke={INK} strokeWidth={3} />
                <circle cy={-54} r={22} fill="#fff" stroke={INK} strokeWidth={4} />
                <circle cy={-54} r={7} fill="#ddd" stroke={INK} strokeWidth={2} />
              </g>
            ) : null;
          })}
        </svg>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 60, opacity: win(t, AT.woman, AT.because, 0.3, 0.3) }}>
        <Kick colour="#2f4f7a" size={34}>A rather extraordinary penchant for</Kick>
        <Kick colour="#2f4f7a" size={34} style={{ marginTop: 10, opacity: p(t, AT.defecating, AT.defecating + 0.3) }}>defecating in absolutely any</Kick>
        <Head size={120} colour="#fff" style={{ marginTop: 10, opacity: p(t, AT.geographical, AT.geographical + 0.3) }}>Geographical location</Head>
      </div>
      {/* gold medal: any location */}
      {medal > 0 && (
        <div style={{ position: 'absolute', left: lerp(1400, 420, poster), top: lerp(640, 700, poster), transform: `scale(${lerp(0.4, 1, medal) * lerp(1, 0.8, poster)}) rotate(8deg)`, zIndex: 3 }}>
          <svg width={300} height={360} viewBox="0 0 300 360" aria-hidden>
            <path d="M100 0 L 150 120 L 200 0 Z" fill="#2f4fd8" stroke={INK} strokeWidth={4} />
            <circle cx={150} cy={220} r={120} fill="#e9b949" stroke="#5a3d08" strokeWidth={8} />
            <circle cx={150} cy={220} r={90} fill="none" stroke="#5a3d08" strokeWidth={4} />
            <text x={150} y={200} textAnchor="middle" fontFamily={HELV} fontWeight={900} fontSize={30} fill="#5a3d08">GOLD</text>
            <text x={150} y={240} textAnchor="middle" fontFamily={HELV} fontWeight={800} fontSize={20} fill="#5a3d08">ANY LOCATION</text>
            <text x={150} y={272} textAnchor="middle" fontSize={34}>🧻</text>
          </svg>
        </div>
      )}
      {/* the motivational poster */}
      {poster > 0 && (
        <div style={{ position: 'absolute', left: 780, top: 150, width: 1000, opacity: poster, transform: `translateX(${(1 - poster) * 300}px)` }}>
          <div style={{ background: '#111', border: '14px solid #111', outline: '4px solid #fff', outlineOffset: -24, padding: '50px 50px 60px', textAlign: 'center', boxShadow: '0 30px 60px rgba(0,0,0,0.4)' }}>
            <div style={{ height: 280, background: 'linear-gradient(180deg, #ffb36b, #e26d5c 60%, #5a3b7a)', border: '3px solid #fff', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', left: '50%', bottom: 0, width: 240, height: 120, marginLeft: -120, background: '#111', clipPath: 'polygon(0 100%, 50% 0, 100% 100%)' }} />
              <div style={{ position: 'absolute', left: '50%', bottom: 110, marginLeft: -10, fontSize: 60 }}>🚩</div>
            </div>
            <div style={{ fontFamily: SERIF, fontSize: 64, color: '#fff', letterSpacing: '0.12em', marginTop: 30, opacity: line1 }}>DETERMINATION</div>
            <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 40, color: '#ddd', marginTop: 10, opacity: line1 }}>
              When a girl needs to{' '}
              <span style={{ position: 'relative', display: 'inline-block' }}>
                go
                {t > AT.shit1 && <span style={{ position: 'absolute', inset: '-4px -10px', background: '#e23b2e', color: '#fff', fontFamily: HELV, fontStyle: 'normal', fontWeight: 900, fontSize: 22, display: 'grid', placeItems: 'center', letterSpacing: '0.1em' }}>BLEEP</span>}
              </span>
              …
            </div>
            <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 40, color: '#ddd', marginTop: 6, opacity: line2 }}>
              …a girl is going to{' '}
              <span style={{ position: 'relative', display: 'inline-block' }}>
                go
                {t > AT.shit2 - 0.05 && <span style={{ position: 'absolute', inset: '-4px -10px', background: '#e23b2e', color: '#fff', fontFamily: HELV, fontStyle: 'normal', fontWeight: 900, fontSize: 22, display: 'grid', placeItems: 'center', letterSpacing: '0.1em' }}>BLEEP</span>}
              </span>
              .
            </div>
          </div>
        </div>
      )}
    </Layer>
  );
}

// ---- 32.7 – 40.2  "a woman who spends so much time daydreaming, her presence in the physical world is largely considered a part-time commitment"
const DREAMS = ['🏝', '🦄', '🍰', '✈️', '🛌', '🌈', '🐶', '👑'];
function ShotDaydream({ t }: { t: number }) {
  const o = win(t, 32.7, 40.2, 0.6, 0.3);
  const drift = t - AT.daydreaming;
  const contract = backOut(p(t, AT.physical - 0.2, AT.physical + 0.4));
  const stamp = backOut(p(t, AT.partTime, AT.partTime + 0.25));
  return (
    <Layer o={o} style={{ filter: `blur(${lerp(0, 1.2, p(t, AT.daydreaming, AT.physical))}px)` }}>
      {DREAMS.map((d, i) => {
        const a = i * 0.785 + drift * 0.22;
        const r = 360 + (i % 2) * 120;
        return (
          <div key={i} style={{ position: 'absolute', left: 960 + Math.cos(a) * r * 1.6 - 90, top: 520 + Math.sin(a) * r * 0.75 - 90 + Math.sin(drift * 1.3 + i) * 16, width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, rgba(255,255,255,0.95), rgba(255,214,242,0.6) 60%, rgba(200,182,255,0.4))', border: '4px solid rgba(255,255,255,0.9)', display: 'grid', placeItems: 'center', fontSize: 80, opacity: p(t, AT.daydreaming + i * 0.15, AT.daydreaming + 0.4 + i * 0.15), boxShadow: '0 10px 30px rgba(90,59,122,0.25)' }}>{d}</div>
        );
      })}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 160 }}>
        <Kick colour={PLUM} size={38} style={{ opacity: p(t, AT.daydreaming, AT.daydreaming + 0.4) }}>So much time</Kick>
        <Dream size={190} style={{ opacity: p(t, 34.6, 35.0) }}>daydreaming…</Dream>
      </div>
      {contract > 0 && (
        <div style={{ position: 'absolute', left: 610, top: lerp(1100, 520, contract), width: 700, background: '#fff', border: `5px solid ${INK}`, padding: '22px 30px 28px', boxShadow: `12px 14px 0 ${PLUM}`, transform: 'rotate(-2deg)' }}>
          <div style={{ fontFamily: HELV, fontWeight: 900, fontSize: 26, letterSpacing: '0.2em', color: PLUM }}>CONTRACT OF PRESENCE</div>
          <div style={{ fontFamily: SERIF, fontSize: 36, color: INK, marginTop: 10 }}>Role: in the physical world</div>
          <div style={{ fontFamily: SERIF, fontSize: 36, color: INK }}>Hours: when convenient</div>
          {stamp > 0 && <div style={{ position: 'absolute', right: 20, top: 30, transform: `rotate(-12deg) scale(${lerp(2.2, 1, stamp)})`, opacity: clamp(stamp), border: `8px solid ${CORAL}`, borderRadius: 10, padding: '2px 18px 8px', color: CORAL, fontFamily: HELV, fontWeight: 900, fontSize: 64 }}>PART-TIME</div>}
        </div>
      )}
    </Layer>
  );
}

// ---- 39.9 – 48.6  "The Princess of Procrastination, the ambassador of absentmindedness, the undisputed queen of BARELY SURVIVING"
const LOST = ['🔑', '📱', '👛', '🕶', '🎧', '💳'];
function ShotSurviving({ t }: { t: number }) {
  const o = win(t, 39.9, 48.6, 0.3, 0.4);
  const bar = Math.min(99, Math.floor(lerp(0, 99, easeOut(p(t, AT.procrastination, 41.6)))));
  const snooze = t > 41.7 ? Math.floor((t - 41.7) / 0.3) : 0;
  const lostK = p(t, AT.ambassador, AT.undisputed);
  const final = backOut(p(t, AT.barely, AT.barely + 0.35));
  const tape = easeOut(p(t, AT.barely - 0.1, AT.barely + 0.4));
  // the heart monitor: steady, then "barely"
  const beat = (x: number) => {
    const k = (x / 300 + t * 1.3) % 1;
    const amp = t > AT.surviving ? 0.25 : 1;
    return k > 0.4 && k < 0.45 ? -120 * amp : k > 0.45 && k < 0.5 ? 80 * amp : 0;
  };
  const ecg = Array.from({ length: 97 }, (_, i) => `${i * 20},${880 + beat(i * 20)}`).join(' ');
  return (
    <Layer o={o}>
      {/* the princess of procrastination: a loading bar that never quite finishes */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 110, opacity: win(t, AT.procrastination, AT.ambassador + 0.1, 0.3, 0.3) }}>
        <Kick colour="#ffd6f2" size={38}>The Princess of</Kick>
        <Dream size={150}>Procrastination</Dream>
        <div style={{ margin: '40px auto 0', width: 900, height: 50, border: '5px solid #fff', borderRadius: 30, overflow: 'hidden' }}>
          <div style={{ width: `${bar}%`, height: '100%', background: 'linear-gradient(90deg, #c8b6ff, #ffd6f2)' }} />
        </div>
        <div style={{ textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 34, color: '#fff', marginTop: 14 }}>{bar}% · Remind me later {snooze > 0 ? `(×${snooze})` : ''}</div>
      </div>
      {/* the ambassador of absentmindedness: everything drifts off */}
      {lostK > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 120, opacity: win(t, AT.ambassador, AT.undisputed + 0.1, 0.3, 0.3) }}>
          <Kick colour="#a8d8ff" size={38}>The Ambassador of</Kick>
          <Dream size={140}>Absentmindedness</Dream>
          {LOST.map((e, i) => (
            <div key={e} style={{ position: 'absolute', left: 300 + i * 250, top: lerp(320, -200, easeIn(clamp(lostK * 1.4 - i * 0.08))), fontSize: 90, transform: `rotate(${lostK * (i % 2 ? 60 : -60)}deg)`, opacity: 1 - clamp(lostK * 1.4 - i * 0.08 - 0.5) }}>{e}</div>
          ))}
          <div style={{ position: 'absolute', left: 760, top: 380, width: 400, background: '#fff', border: `5px solid ${INK}`, borderRadius: 10, padding: '10px 0', textAlign: 'center', fontFamily: HELV, fontWeight: 900, fontSize: 34, letterSpacing: '0.2em', color: INK, opacity: p(t, AT.absent, AT.absent + 0.3) }}>LOST &amp; FOUND</div>
        </div>
      )}
      {/* the queen of barely surviving */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, opacity: p(t, AT.undisputed, AT.undisputed + 0.3) }}>
        <Kick colour="#fff" size={40}>The undisputed queen of</Kick>
      </div>
      {tape > 0 && [-4, 4].map((r, i) => (
        <div key={r} style={{ position: 'absolute', left: -60, right: -60, top: 300 + i * 420, height: 90, background: `repeating-linear-gradient(45deg, ${CAUTION} 0 44px, ${INK} 44px 88px)`, transform: `rotate(${r}deg) scaleX(${tape})`, transformOrigin: i ? 'right' : 'left', border: `4px solid ${INK}`, boxShadow: '0 10px 20px rgba(0,0,0,0.4)' }} />
      ))}
      {final > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 350, transform: `scale(${lerp(1.7, 1, final)})`, opacity: clamp(final * 1.5) }}>
          <Head size={230} colour={CAUTION}>Barely</Head>
          <Head size={230} colour="#fff" style={{ marginTop: -10 }}>Surviving</Head>
        </div>
      )}
      {/* the vitals */}
      <svg width={1920} height={1080} style={{ ...full }} aria-hidden>
        <polyline points={ecg} fill="none" stroke="#36c28a" strokeWidth={5} opacity={0.85 * p(t, AT.undisputed - 0.4, AT.undisputed)} style={{ filter: 'drop-shadow(0 0 6px #36c28a)' }} />
      </svg>
      <div style={{ position: 'absolute', left: 60, bottom: 40, fontFamily: MONO, fontWeight: 800, fontSize: 26, color: '#36c28a', opacity: p(t, AT.undisputed, AT.undisputed + 0.3) }}>VITALS: TECHNICALLY PRESENT · WILL TO LIVE: LOW · SNACKS: CRITICAL</div>
    </Layer>
  );
}

// ---- 48.2 – 55.75  The cabin: "LADIES AND GENTLEMEN… MAKE SOME NOISE FOR THE ONE… THE ONLY… KEIRAAA!"
const WIN_W = 660;
const WIN_H = 780;
function ShotCabin({ t }: { t: number }) {
  const inn = p(t, 48.2, 49.0);
  const shadeDown = easeInOut(p(t, AT.theOne - 0.1, AT.theOne + 0.7)); // "prepare for landing": the blind comes down
  const shadeUp = easeOut(p(t, AT.name, AT.name + 0.35)); // and on her name it snaps up
  const shade = shadeDown * (1 - shadeUp);
  const through = easeIn(p(t, AT.name + 0.3, KEIRA_DONE - 0.05));
  const revealed = t >= AT.name;
  const rush = (t * 900) % 2400;
  const lines: [number, number, ReactNode][] = [
    [AT.ladies, AT.noise, 'Ladies & Gentlemen'],
    [AT.noise, AT.theOne, 'Make some noise for'],
    [AT.theOne, AT.theOnly, 'The one…'],
    [AT.theOnly, AT.name + 0.1, 'The only…'],
  ];
  const hole = `radial-gradient(ellipse ${WIN_W / 2 - 4}px ${WIN_H / 2 - 4}px at 50% 50%, transparent 99%, black 100%)`;
  return (
    <div style={{ ...full, opacity: inn }}>
      {/* through the window: dusk clouds rushing past (until the blind lifts onto her card) */}
      {t < AT.name + 0.45 && (
        <div style={{ position: 'absolute', left: 960 - WIN_W / 2, top: 540 - WIN_H / 2, width: WIN_W, height: WIN_H, borderRadius: '50%', overflow: 'hidden', background: revealed ? 'transparent' : 'linear-gradient(180deg, #5a3b7a 0%, #e26d5c 60%, #ffb36b 100%)', zIndex: 41 }}>
          {!revealed && [0, 1, 2, 3].map((i) => <Cloud key={i} x={((i * 600 - rush) % 2400) + 1400 - 1200} y={120 + i * 170} s={1.6} o={0.85} />)}
          <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, height: `${shade * 100}%`, background: 'repeating-linear-gradient(180deg, #e9e6df 0 30px, #d6d2c8 30px 34px)', borderBottom: '10px solid #b9b4a8', boxShadow: '0 6px 12px rgba(0,0,0,0.3)' }} />
        </div>
      )}
      {/* the cabin wall around the window — then the camera flies through the window */}
      <div style={{ ...full, transform: `scale(${lerp(1, 3.4, through)})`, transformOrigin: '50% 50%', opacity: 1 - p(through, 0.6, 1), zIndex: 40 }}>
        <div style={{ ...full, background: 'linear-gradient(180deg, #f1eee6 0%, #e3dfd4 60%, #cfc9bb 100%)', WebkitMaskImage: hole, maskImage: hole }} />
        {/* the window frame */}
        <div aria-hidden style={{ position: 'absolute', left: 960 - WIN_W / 2 - 40, top: 540 - WIN_H / 2 - 40, width: WIN_W + 80, height: WIN_H + 80, borderRadius: '50%', border: '40px solid #d9d4c7', boxShadow: 'inset 0 0 0 6px #b9b4a8, 0 0 0 6px #b9b4a8, inset 0 0 40px rgba(0,0,0,0.25)' }} />
        {/* overhead panel: the seatbelt sign glows */}
        <div style={{ position: 'absolute', left: 1440, top: 120, width: 340, background: '#2a2d33', border: `5px solid ${INK}`, borderRadius: 16, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ width: 70, height: 70, borderRadius: 12, background: t > AT.ladies ? '#ffe9a0' : '#555', boxShadow: t > AT.ladies ? '0 0 26px 6px rgba(255,233,160,0.7)' : 'none', display: 'grid', placeItems: 'center', fontSize: 40 }}>💺</div>
          <div style={{ fontFamily: HELV, fontWeight: 800, fontSize: 22, color: t > AT.ladies ? '#ffe9a0' : '#888', letterSpacing: '0.1em' }}>FASTEN<br />SEATBELTS</div>
        </div>
        {/* the in-flight screen: the announcement */}
        <div style={{ position: 'absolute', left: 120, top: 330, width: 340, background: '#111', border: `6px solid ${INK}`, borderRadius: 18, padding: '18px 22px', boxShadow: '0 10px 30px rgba(0,0,0,0.3)' }}>
          <div style={{ fontFamily: HELV, fontWeight: 800, fontSize: 18, letterSpacing: '0.2em', color: '#8fd3ff' }}>CABIN ANNOUNCEMENT</div>
          <div style={{ fontFamily: HELV, fontSize: 22, color: '#ddd', marginTop: 8 }}>Flight QB003 · Hounslow</div>
          <div style={{ fontFamily: HELV, fontSize: 22, color: '#ddd' }}>Final approach</div>
          <div style={{ marginTop: 14, height: 10, background: '#333', borderRadius: 6 }}>
            <div style={{ width: `${lerp(70, 100, p(t, AT.ladies, AT.name))}%`, height: '100%', background: '#8fd3ff', borderRadius: 6 }} />
          </div>
        </div>
      </div>
      {/* the announcement lines, on the cabin wall above the window */}
        {lines.map(([a, b, text]) => {
          const k = win(t, a - 0.05, b, 0.2, 0.2);
          return k > 0 ? (
            <div key={a} style={{ position: 'absolute', left: 0, right: 0, top: a >= AT.theOne ? 400 : 26, zIndex: 46, opacity: k, transform: `scale(${lerp(0.96, 1.04, p(t, a, b))})` }}>
              {a >= AT.theOne ? <Head size={a === AT.theOnly ? 230 : 200} colour={PLUM}>{text}</Head> : <Dream size={92} style={{ filter: `drop-shadow(0 4px 0 ${PLUM})` }}>{text}</Dream>}
            </div>
          ) : null;
        })}
      {/* sunlight floods in as the blind lifts */}
      {revealed && <div aria-hidden style={{ ...full, zIndex: 45, background: `radial-gradient(ellipse at 50% 50%, rgba(255,246,220,${0.7 * (1 - p(t, AT.name + 0.1, AT.name + 1.0))}), transparent 60%)` }} />}
    </div>
  );
}
