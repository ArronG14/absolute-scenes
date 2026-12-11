/**
 * Opening ceremony — the HOST'S cinematic introduction (producer, 11 Dec): "Calculated Chaos", representing Jamaica.
 * The climax of the opening, and a different scale from the contestants': WrestleMania main-event entrance meets an
 * Olympics opening ceremony meets a blockbuster. An arena assembles itself as the commentary escalates, a HYPE
 * METER climbs from 0 to 100 and overflows, and on "ARRON… GILL!" — the moment he walks into the room — a colossal
 * LED wall fires his name in fireworks and SHATTERS onto his card, into the existing stadium applause.
 *
 * Choreographed to his ACTUAL recording (media/show/host-entrance.mp3, 85.63 s; word timings from a local
 * transcription, see docs/27-host-intro.md). Same engine as the contestants': a pure function of the narration
 * clock, no extra media, soft blooms (no strobing). His name never appears before the payoff.
 */
import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { CeremonyPerson } from '../../../shared/types';
import { Portrait } from '../../components/Portrait';
import { inkOutline } from '../../design/outline';
import { GOLD_BAND, GOLD_FACE, MetalText } from '../IntroCards';
import { backOut, clamp, easeIn, easeInOut, easeOut, full, lerp, p, shake, useFrameTime, win } from './motion';

/** Seconds into the narration (word-level transcription of the recording; JAMAICA from its energy peak). */
export const AT = {
  there: 0.0,
  contestants: 3.06,
  but: 4.8,
  mastermind: 7.84,
  representing: 10.58,
  island: 11.78,
  jamaica: 12.98,
  hostMost: 14.32,
  architect: 16.04,
  anarchy: 17.14,
  minister: 18.14,
  complications: 19.76,
  olympic: 21.4,
  gold: 21.98,
  overengineering: 23.52,
  fucking: 25.22,
  everything: 25.96,
  man: 26.68,
  quiz: 29.14,
  software: 30.96,
  project: 32.12,
  eligible: 33.34,
  win: 35.72,
  arsenal: 36.8,
  countless: 39.32,
  complaining: 41.42,
  eleven: 42.18,
  exists: 44.46,
  master: 45.7,
  harbinger: 47.72,
  champion: 49.56,
  trend: 51.48,
  record: 52.92,
  history: 54.46,
  game: 55.52,
  king: 57.58,
  calculated: 59.18,
  hero: 61.04,
  inspiration: 62.16,
  global: 63.74,
  wonder: 65.72,
  phenomenon: 67.74,
  supreme: 70.44,
  authority: 72.32,
  ladies: 75.6,
  noise: 77.24,
  theOne: 78.44,
  theOnly: 79.18,
  unrivalled: 80.24,
  arron: 83.02,
  gill: 83.96,
  nameEnd: 84.92,
};
/** The shattered wall has cleared onto his card by here (the file ends at 85.63). */
export const HOST_DONE = 85.5;

export type CastMember = { id: string; name: string; colour: string; portrait: string | null };

const INK = '#0a0a0f';
const GOLD = '#f7cd68';
const JA_GREEN = '#009b3a';
const JA_GOLD = '#fed100';
const BLUEPRINT = '#0f3b7a';
const BP_LINE = 'rgba(190,220,255,0.55)';
const RED = '#e23b2e';
const HELV = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const SERIF = "'DM Serif Display', Georgia, serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

const Layer = ({ o = 1, style, children }: { o?: number; style?: CSSProperties; children: ReactNode }) =>
  o <= 0.001 ? null : <div style={{ ...full, opacity: o, ...style }}>{children}</div>;
const Kick = ({ children, colour = '#fff', size = 36, style }: { children: ReactNode; colour?: string; size?: number; style?: CSSProperties }) => (
  <div style={{ fontFamily: HELV, fontWeight: 800, fontSize: size, letterSpacing: '0.36em', textTransform: 'uppercase', textAlign: 'center', color: colour, textShadow: '0 3px 12px rgba(0,0,0,0.6)', ...style }}>{children}</div>
);
const Slam = ({ children, size, colour = '#fff', style }: { children: ReactNode; size: number; colour?: string; style?: CSSProperties }) => (
  <div className="display" style={{ fontSize: size, lineHeight: 0.9, textTransform: 'uppercase', textAlign: 'center', color: colour, textShadow: `${inkOutline(Math.max(4, size * 0.03), INK, size * 0.05, 16)}, 0 0 ${size * 0.3}px rgba(0,0,0,0.5)`, ...style }}>{children}</div>
);
const Gold = ({ children, size, align = 'center' as const }: { children: string; size: number; align?: 'left' | 'center' }) => (
  <MetalText size={size} face={GOLD_FACE} side="#5d3d06" depth={Math.round(size / 12)} outline={Math.max(6, size / 22)} align={align}>{children}</MetalText>
);

// ---------------------------------------------------------------- pyro, fireworks, confetti and the shattering wall

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; c: string; kind: 'spark' | 'conf' | 'shard'; rot: number; vr: number; pts?: number[] };
const FIRE = ['#fff3bf', '#ffd86a', '#ff9a3c', '#ff6b3c', '#ffffff'];
const CONF = ['#ffd86a', '#fff3bf', '#009b3a', '#fed100', '#e23b2e', '#3d7dff', '#ffffff'];

function Pyro({ getPos }: { getPos: () => number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const sp: Spark[] = [];
    const fired = new Set<string>();
    let lastWall = performance.now();
    let last = getPos();
    let raf = 0;
    // One shared glass gradient for every shard (in each shard's own rotated space).
    const shardFill = ctx.createLinearGradient(-60, -60, 60, 60);
    shardFill.addColorStop(0, '#2a3150');
    shardFill.addColorStop(0.5, '#0d0f1a');
    shardFill.addColorStop(1, '#3a4570');
    // Performance (11 Dec): fewer, brighter sparks; additive blending instead of per-spark shadow blur.
    const firework = (x: number, y: number, n = 90, v = 700, palette = FIRE) => {
      n = Math.round(n * 0.6);
      for (let i = 0; i < n && sp.length < 900; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.1;
        const s = v * (0.55 + Math.random() * 0.45);
        sp.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 1.3 + Math.random() * 0.6, size: 2.5 + Math.random() * 2.5, c: palette[i % palette.length], kind: 'spark', rot: 0, vr: 0 });
      }
    };
    const column = (x: number, n = 70) => {
      n = Math.round(n * 0.55);
      for (let i = 0; i < n && sp.length < 900; i++) sp.push({ x: x + (Math.random() - 0.5) * 50, y: 1080, vx: (Math.random() - 0.5) * 160, vy: -900 - Math.random() * 900, life: 0, max: 1.2 + Math.random() * 0.5, size: 3 + Math.random() * 4, c: FIRE[i % FIRE.length], kind: 'spark', rot: 0, vr: 0 });
    };
    const confetti = (n: number) => {
      for (const side of [-1, 1])
        for (let i = 0; i < n && sp.length < 900; i++) sp.push({ x: 960 + side * 900, y: 1080, vx: -side * (300 + Math.random() * 900), vy: -1100 - Math.random() * 900, life: 0, max: 4.5, size: 10 + Math.random() * 14, c: CONF[i % CONF.length], kind: 'conf', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16 });
    };
    const shatter = () => {
      // the LED wall breaks into ~140 shards flying out from the centre
      for (let gx = 0; gx < 14; gx++)
        for (let gy = 0; gy < 10; gy++) {
          const x = gx * 137 + 68;
          const y = gy * 108 + 54;
          const dx = x - 960;
          const dy = y - 540;
          const d = Math.hypot(dx, dy) || 1;
          const v = 900 + Math.random() * 900;
          const n = 4 + Math.floor(Math.random() * 2);
          const pts = Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
            const r = 50 + Math.random() * 45;
            return [Math.cos(a) * r, Math.sin(a) * r];
          }).flat();
          sp.push({ x, y, vx: (dx / d) * v, vy: (dy / d) * v - 200, life: 0, max: 1.6, size: 1, c: '#10131f', kind: 'shard', rot: 0, vr: (Math.random() - 0.5) * 10, pts });
        }
    };
    const loop = () => {
      const t = getPos();
      const wall = performance.now();
      const dt = Math.min(0.05, (wall - lastWall) / 1000);
      lastWall = wall;
      if (t < last - 0.5) {
        sp.length = 0;
        fired.clear();
      }
      last = t;
      const once = (k: string, at: number, fn: () => void) => {
        if (!fired.has(k) && t >= at && t - at < 0.6) {
          fired.add(k);
          fn();
        }
      };
      // the escalation: every big title gets its pyro, and it keeps getting bigger
      once('jam', AT.jamaica, () => { column(260, 50); column(1660, 50); });
      once('trend', AT.trend, () => { column(200); column(1720); });
      once('record', AT.record, () => { column(500); column(1420); });
      once('history', AT.history, () => { column(200); column(960); column(1720); });
      once('game', AT.game, () => { column(350); column(1570); firework(960, 260); });
      once('king', AT.calculated, () => { for (const x of [200, 600, 1320, 1720]) column(x, 90); firework(480, 240, 110); firework(1440, 240, 110); });
      once('hero', AT.hero, () => firework(960, 300, 120, 800));
      once('insp', AT.inspiration, () => { firework(420, 260); firework(1500, 260); });
      once('global', AT.global, () => { firework(300, 300); firework(960, 200); firework(1620, 300); });
      once('wonder', AT.wonder, () => { for (const x of [200, 520, 960, 1400, 1720]) column(x, 80); });
      once('phenom', AT.phenomenon + 0.4, () => { for (let i = 0; i < 5; i++) firework(240 + i * 360, 180 + (i % 2) * 140, 100, 750); });
      once('ladies', AT.ladies, () => { column(160, 90); column(1760, 90); });
      once('noise', AT.noise, () => { column(160, 90); column(560, 70); column(1360, 70); column(1760, 90); });
      once('one', AT.theOne, () => firework(960, 240, 130, 850));
      once('only', AT.theOnly, () => { firework(500, 260, 120); firework(1420, 260, 120); });
      once('unriv', AT.unrivalled, () => { for (const x of [160, 560, 960, 1360, 1760]) column(x, 100); });
      // ARRON: his name in fireworks across the wall; GILL: the wall shatters
      once('arron', AT.arron, () => { for (let i = 0; i < 7; i++) firework(260 + i * 233, 200 + ((i * 37) % 3) * 90, 90, 650, i % 2 ? CONF : FIRE); });
      once('gill', AT.gill, () => {
        shatter();
        for (const x of [120, 420, 760, 1160, 1500, 1800]) column(x, 120);
        confetti(140);
        for (let i = 0; i < 6; i++) firework(200 + i * 300, 160 + (i % 2) * 140, 120, 900, CONF);
      });
      once('gill2', AT.gill + 0.6, () => { confetti(90); firework(960, 200, 160, 1000, CONF); });
      ctx.clearRect(0, 0, 1920, 1080);
      for (let i = sp.length - 1; i >= 0; i--) {
        const s = sp[i];
        s.life += dt;
        if (s.life > s.max) {
          sp.splice(i, 1);
          continue;
        }
        if (s.kind === 'spark') {
          s.vy += 900 * dt;
          s.vx *= 1 - 1.2 * dt;
        } else if (s.kind === 'conf') {
          s.vy = Math.min(s.vy + 1400 * dt, 340);
          s.vx *= 1 - 1.5 * dt;
        } else {
          s.vy += 1200 * dt;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vr * dt;
        const a = clamp(Math.min(s.life / 0.06, (s.max - s.life) / 0.5));
        ctx.globalAlpha = a;
        if (s.kind === 'spark') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = s.c;
          ctx.lineWidth = s.size * 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        } else if (s.kind === 'conf') {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.scale(1, Math.cos(s.rot * 1.6));
          ctx.fillStyle = s.c;
          ctx.fillRect(-s.size / 2, -s.size / 4, s.size, s.size / 2);
          ctx.restore();
        } else if (s.pts) {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.beginPath();
          for (let k = 0; k < s.pts.length; k += 2) (k ? ctx.lineTo : ctx.moveTo).call(ctx, s.pts[k], s.pts[k + 1]);
          ctx.closePath();
          ctx.fillStyle = shardFill;
          ctx.fill();
          ctx.strokeStyle = '#ffd86a';
          ctx.lineWidth = 3;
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
  return <canvas ref={ref} width={1920} height={1080} aria-hidden style={{ ...full, zIndex: 70, pointerEvents: 'none' }} />;
}

// ---------------------------------------------------------------- the sequence

export function HostSequence({ getPos, person, cast = [] }: { getPos: () => number; person: CeremonyPerson; cast?: CastMember[] }) {
  const t = useFrameTime(getPos);
  void person;
  if (t >= HOST_DONE) return null;
  // Camera: impacts get heavier as the hype climbs.
  const hits = [AT.jamaica, AT.trend, AT.record, AT.history, AT.game, AT.calculated, AT.hero, AT.wonder, AT.phenomenon, AT.supreme, AT.ladies, AT.noise, AT.theOne, AT.theOnly, AT.unrivalled, AT.arron];
  let sx = 0;
  let sy = 0;
  hits.forEach((h, i) => {
    sx += shake(t, h, 6 + i * 0.9);
    sy += shake(t + 0.04, h, 4 + i * 0.6);
  });
  sx += shake(t, AT.gill, 34, 0.7);
  sy += shake(t + 0.04, AT.gill, 22, 0.7);
  const open = t >= AT.gill - 0.02;
  const bg =
    t < 10.4 ? 'radial-gradient(ellipse at 50% 45%, #1a1d2e 0%, #07080d 75%, #000 100%)'
    : t < 14.2 ? 'linear-gradient(180deg, #0a2a12 0%, #0b5a2a 40%, #f2a93b 75%, #ffd86a 100%)'
    : t < 21.2 ? `linear-gradient(180deg, ${BLUEPRINT} 0%, #0a2a5c 100%)`
    : t < 26.6 ? 'radial-gradient(ellipse at 50% 40%, #2a2410 0%, #0d0b05 70%, #000 100%)'
    : t < 36.4 ? '#0d1117'
    : t < 45.5 ? 'linear-gradient(180deg, #1c1f26 0%, #0e1015 100%)'
    : t < 74.6 ? 'radial-gradient(ellipse at 50% 30%, #1b1030 0%, #08060f 65%, #000 100%)'
    : open ? 'transparent'
    : '#000';
  const hype = Math.round(lerp(0, 100, clamp(p(t, AT.representing, AT.unrivalled) ** 0.8)));
  return (
    <div data-testid="host-sequence" data-t={t.toFixed(1)} style={{ ...full, background: open ? 'transparent' : '#000', overflow: 'hidden', zIndex: 5, pointerEvents: 'none' }}>
      <div style={{ ...full, background: bg }} />
      <div style={{ ...full, transform: `translate(${sx}px, ${sy}px)`, willChange: 'transform' }}>
        {t >= -0.5 && t < 10.6 && <ShotPrologue t={t} cast={cast} />}
        {t >= 10.3 && t < 14.5 && <ShotJamaica t={t} />}
        {t >= 14.1 && t < 21.4 && <ShotBlueprint t={t} />}
        {t >= 21.2 && t < 26.8 && <ShotOlympic t={t} />}
        {t >= 26.5 && t < 36.6 && <ShotCode t={t} />}
        {t >= 36.4 && t < 45.8 && <ShotArsenal t={t} />}
        {t >= 45.5 && t < 75.0 && <ShotArena t={t} />}
        {t >= 74.4 && <ShotFinale t={t} />}
      </div>
      {/* the HYPE METER: it only goes up */}
      {t > 10.4 && t < AT.gill && (
        <div style={{ position: 'absolute', right: 40, top: 30, zIndex: 80, width: 300, opacity: win(t, 10.4, AT.gill, 0.4, 0.05) }}>
          <div style={{ fontFamily: HELV, fontWeight: 900, fontSize: 20, letterSpacing: '0.3em', color: GOLD, textShadow: '0 2px 6px rgba(0,0,0,0.7)' }}>HYPE METER</div>
          <div style={{ marginTop: 6, height: 26, border: '3px solid #fff', borderRadius: 14, overflow: 'hidden', background: 'rgba(0,0,0,0.5)' }}>
            <div style={{ width: `${hype}%`, height: '100%', background: `linear-gradient(90deg, ${JA_GREEN}, ${JA_GOLD}, ${RED})` }} />
          </div>
          <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 28, color: '#fff', textAlign: 'right', marginTop: 4, textShadow: '0 2px 6px rgba(0,0,0,0.7)' }}>{t > AT.arron - 0.3 ? '∞ OVERFLOW' : `${hype}%`}</div>
        </div>
      )}
      <Pyro getPos={getPos} />
    </div>
  );
}

// ---- 0 – 10.6  "And there they are… your three contestants! But no evening… without the mastermind behind it all."
function ShotPrologue({ t, cast }: { t: number; cast: CastMember[] }) {
  const line = easeOut(p(t, 0.2, 1.4));
  const away = easeInOut(p(t, AT.but - 0.1, AT.but + 0.9));
  const grid = p(t, 5.4, 7.0);
  const sil = backOut(p(t, AT.mastermind - 0.1, AT.mastermind + 0.6));
  return (
    <Layer o={1 - p(t, 10.2, 10.6)}>
      <Kick colour={GOLD} size={30} style={{ position: 'absolute', left: 0, right: 0, top: 120, opacity: win(t, 0.1, AT.but + 0.4, 0.4, 0.4) }}>And there they are</Kick>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', gap: 80 }}>
        {cast.slice(0, 3).map((c, i) => {
          const k = backOut(p(t, 0.6 + i * 0.35, 1.1 + i * 0.35));
          return (
            <div key={c.id} style={{ textAlign: 'center', transform: `translateY(${(1 - clamp(k)) * 300 + away * (i === 1 ? -900 : 900)}px) translateX(${away * (i - 1) * 600}px) scale(${lerp(0.6, 1, clamp(k))})`, opacity: clamp(k * 2) * (1 - away) }}>
              <div style={{ padding: 10, background: GOLD_BAND, border: '6px solid #000', boxShadow: '14px 16px 0 rgba(0,0,0,0.6)' }}>
                <Portrait src={c.portrait} name={c.name} colour={c.colour} size={340} shape="square" border={4} shadow={false} />
              </div>
              <div className="display" style={{ fontSize: 56, color: '#fff', marginTop: 14, textShadow: inkOutline(4, INK, 5, 12), textTransform: 'uppercase' }}>{c.name}</div>
            </div>
          );
        })}
      </div>
      <Kick colour="#fff" size={52} style={{ position: 'absolute', left: 0, right: 0, top: 820, opacity: win(t, AT.contestants - 0.2, AT.but + 0.3, 0.3, 0.4) }}>Your three contestants!</Kick>
      {/* "but…": the lights go out, a blueprint grid draws itself, a silhouette behind frosted glass */}
      <div aria-hidden style={{ ...full, opacity: grid * 0.9, backgroundImage: `linear-gradient(${BP_LINE} 1px, transparent 1px), linear-gradient(90deg, ${BP_LINE} 1px, transparent 1px)`, backgroundSize: '60px 60px', maskImage: `radial-gradient(circle at 50% 50%, black ${grid * 60}%, transparent ${grid * 80}%)`, WebkitMaskImage: `radial-gradient(circle at 50% 50%, black ${grid * 60}%, transparent ${grid * 80}%)` }} />
      <div aria-hidden style={{ position: 'absolute', left: 960 - 760 * line, width: 1520 * line, top: 560, height: 2, background: GOLD, opacity: (1 - away) * 0.6 }} />
      {sil > 0 && (
        <div style={{ position: 'absolute', left: 660, top: 180, width: 600, height: 700, transform: `scale(${lerp(0.7, 1, sil)})`, opacity: clamp(sil) }}>
          <div style={{ ...full, background: 'rgba(200,220,255,0.08)', border: '4px solid rgba(255,255,255,0.35)', backdropFilter: 'blur(6px)' }} />
          <svg width={600} height={700} viewBox="0 0 600 700" style={{ ...full }} aria-hidden>
            <ellipse cx={300} cy={220} rx={110} ry={130} fill="#000" opacity={0.85} />
            <path d="M80 700 C 90 470, 200 380, 300 380 C 400 380, 510 470, 520 700 Z" fill="#000" opacity={0.85} />
          </svg>
          <div style={{ position: 'absolute', left: 60, top: 300, transform: 'rotate(-14deg)', border: `10px solid ${RED}`, padding: '4px 30px 10px', fontFamily: HELV, fontWeight: 900, fontSize: 88, color: RED, background: 'rgba(0,0,0,0.4)' }}>CLASSIFIED</div>
          <Kick colour={GOLD} size={34} style={{ position: 'absolute', left: -200, right: -200, top: 740 }}>The mastermind behind it all</Kick>
        </div>
      )}
    </Layer>
  );
}

// ---- 10.3 – 14.5  "Representing the beautiful island of… JAMAICA!"
function ShotJamaica({ t }: { t: number }) {
  const o = win(t, 10.3, 14.5, 0.3, 0.3);
  const flag = easeOut(p(t, AT.island, AT.jamaica + 0.2));
  const slam = backOut(p(t, AT.jamaica, AT.jamaica + 0.35));
  const wave = (i: number) => Math.sin(t * 3 + i * 0.6) * 18 * flag;
  return (
    <Layer o={o}>
      <Kick colour="#fff" size={40} style={{ position: 'absolute', left: 0, right: 0, top: 90, opacity: p(t, AT.representing, AT.representing + 0.3) }}>Representing the beautiful island of…</Kick>
      {/* the sun */}
      <div aria-hidden style={{ position: 'absolute', left: 960 - 330, top: lerp(1000, 520, easeOut(p(t, AT.representing, AT.jamaica))), width: 660, height: 660, borderRadius: '50%', background: 'radial-gradient(circle, #fff6cf 0%, #ffd86a 45%, rgba(255,170,40,0) 70%)' }} />
      {/* the flag: unfurls as rippling strips */}
      <div style={{ position: 'absolute', left: 260, top: 230, width: 1400, height: 700, display: 'flex', clipPath: `inset(0 ${(1 - flag) * 100}% 0 0)` }}>
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} style={{ width: 140, height: 700, transform: `translateY(${wave(i * 2)}px)`, position: 'relative', overflow: 'hidden', willChange: 'transform' }}>
            <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 1, background: `rgba(${Math.sin(t * 3 + i * 1.2) > 0 ? '255,255,255' : '0,0,0'},${Math.abs(Math.sin(t * 3 + i * 1.2)) * 0.1})` }} />
            <svg width={1400} height={700} viewBox="0 0 1400 700" style={{ position: 'absolute', left: -i * 140, top: 0 }} aria-hidden>
              <rect width={1400} height={700} fill={JA_GREEN} />
              <path d="M0 0 L 700 350 L 0 700 Z" fill="#000" />
              <path d="M1400 0 L 700 350 L 1400 700 Z" fill="#000" />
              <path d="M0 0 L 90 0 L 1400 655 L 1400 700 L 1310 700 L 0 45 Z" fill={JA_GOLD} />
              <path d="M1400 0 L 1310 0 L 0 655 L 0 700 L 90 700 L 1400 45 Z" fill={JA_GOLD} />
            </svg>
          </div>
        ))}
      </div>
      {slam > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 370, transform: `scale(${lerp(2.6, 1, slam)})`, opacity: clamp(slam * 1.5), willChange: 'transform, opacity' }}>
          <Gold size={330}>Jamaica!</Gold>
        </div>
      )}
      {slam > 0 && slam < 1 && <div aria-hidden style={{ ...full, background: `radial-gradient(circle, rgba(255,240,190,${0.6 * (1 - slam)}), transparent 60%)` }} />}
    </Layer>
  );
}

// ---- 14.1 – 21.4  "The host with the most! The architect of anarchy! The minister of unnecessary complications!"
function ShotBlueprint({ t }: { t: number }) {
  const o = win(t, 14.1, 21.4, 0.25, 0.3);
  const a1 = backOut(p(t, AT.hostMost, AT.hostMost + 0.4));
  const a2 = backOut(p(t, AT.anarchy - 0.1, AT.anarchy + 0.3));
  const a3 = backOut(p(t, AT.complications - 0.2, AT.complications + 0.3));
  const collapse = easeIn(p(t, AT.anarchy, AT.anarchy + 1.0));
  const machine = p(t, AT.minister, 21.0);
  const title = t < AT.architect ? 0 : t < AT.minister ? 1 : 2;
  const titles: [string, string, number][] = [['The host with the', 'MOST', a1], ['The architect of', 'ANARCHY', a2], ['The minister of', 'UNNECESSARY COMPLICATIONS', a3]];
  return (
    <Layer o={o}>
      <div aria-hidden style={{ ...full, backgroundImage: `linear-gradient(${BP_LINE} 1px, transparent 1px), linear-gradient(90deg, ${BP_LINE} 1px, transparent 1px), linear-gradient(rgba(190,220,255,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(190,220,255,0.18) 1px, transparent 1px)`, backgroundSize: '120px 120px, 120px 120px, 24px 24px, 24px 24px' }} />
      {/* the drawing: a tidy building, which then calculates itself into chaos, then a needless machine */}
      <svg width={1920} height={1080} style={{ ...full }} aria-hidden>
        <g stroke="#e8f2ff" strokeWidth={4} fill="none" opacity={1 - p(t, AT.minister - 0.2, AT.minister + 0.2)}>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={760} y={820 - (i + 1) * 110} width={400} height={110} transform={`rotate(${collapse * (i % 2 ? 1 : -1) * (6 + i * 5)} 960 ${820 - i * 110}) translate(${collapse * (i - 2) * 60} ${collapse * i * 30})`} />
          ))}
          <line x1={700} y1={820} x2={1220} y2={820} />
          {/* dimension lines */}
          <line x1={720} y1={270} x2={720} y2={820} strokeDasharray="10 8" />
          <text x={690} y={560} fill="#e8f2ff" stroke="none" fontFamily={MONO} fontSize={26} transform="rotate(-90 690 560)">550 mm (approx.)</text>
        </g>
        {/* the machine of unnecessary complications */}
        {machine > 0 && (
          <g stroke="#e8f2ff" strokeWidth={4} fill="none">
            {[
              [520, 520, 90], [700, 440, 60], [840, 560, 80], [1020, 470, 55], [1160, 590, 90], [1340, 480, 70],
            ].map(([cx, cy, r], i) => {
              const k = clamp(machine * 6 - i);
              const teeth = 10;
              const rot = t * (i % 2 ? -60 : 60);
              return (
                <g key={i} transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${k})`} opacity={k}>
                  <circle r={r} />
                  <circle r={r * 0.3} />
                  {Array.from({ length: teeth }, (_, j) => <rect key={j} x={-8} y={-r - 16} width={16} height={18} transform={`rotate(${(j * 360) / teeth})`} />)}
                </g>
              );
            })}
            <path d={`M 400 760 L 620 760 L 700 700 L 900 700 L 980 780 L 1200 780 L 1300 700 L 1520 700`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - easeOut(machine)} />
            <text x={1540} y={710} fill="#e8f2ff" stroke="none" fontFamily={MONO} fontSize={26} opacity={p(t, 20.4, 20.8)}>→ switches on a light</text>
          </g>
        )}
      </svg>
      {/* the title block */}
      {titles.map(([small, big, k], i) =>
        i === title && k > 0 ? (
          <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: 70, transform: `scale(${lerp(1.5, 1, k)})`, opacity: clamp(k * 2) }}>
            <Kick colour="#cfe3ff" size={36}>{small}</Kick>
            <Slam size={i === 2 ? 120 : 190} colour="#fff" style={{ marginTop: 8 }}>{big}</Slam>
          </div>
        ) : null,
      )}
      <div style={{ position: 'absolute', right: 50, bottom: 40, width: 460, border: '3px solid #e8f2ff', fontFamily: MONO, fontSize: 20, color: '#e8f2ff', background: 'rgba(15,59,122,0.7)' }}>
        <div style={{ display: 'flex', borderBottom: '3px solid #e8f2ff' }}><span style={{ flex: 1, padding: '6px 10px', borderRight: '3px solid #e8f2ff' }}>PROJECT: QUIZ NIGHT</span><span style={{ padding: '6px 10px' }}>REV. 847</span></div>
        <div style={{ padding: '6px 10px' }}>DRAWN BY: THE HOST · SCALE: UNHINGED</div>
      </div>
    </Layer>
  );
}

// ---- 21.2 – 26.8  "An Olympic gold medallist in the art of overengineering absolutely FUCKING everything!"
const RING_COLOURS = ['#0085c7', '#111', '#df0024', '#f4c300', '#009f3d'];
function ShotOlympic({ t }: { t: number }) {
  const o = win(t, 21.2, 26.8, 0.25, 0.3);
  const rings = easeOut(p(t, AT.olympic, AT.gold + 0.6));
  const medal = backOut(p(t, AT.gold, AT.gold + 0.5));
  const words = p(t, AT.overengineering, AT.overengineering + 0.3);
  const bleep = t >= AT.fucking;
  const every = backOut(p(t, AT.everything, AT.everything + 0.3));
  return (
    <Layer o={o}>
      {/* the rings — made of gears */}
      <svg width={1200} height={500} viewBox="0 0 1200 500" style={{ position: 'absolute', left: 360, top: 90, transform: `scale(${lerp(0.4, 1, rings)})`, opacity: rings }} aria-hidden>
        {RING_COLOURS.map((c, i) => {
          const cx = 250 + (i % 3) * 350 + (i >= 3 ? 175 : 0);
          const cy = i >= 3 ? 290 : 160;
          const rot = t * (i % 2 ? -40 : 40);
          return (
            <g key={i} transform={`translate(${cx} ${cy}) rotate(${rot})`}>
              <circle r={140} fill="none" stroke={c === '#111' ? '#e8e8e8' : c} strokeWidth={26} />
              {Array.from({ length: 16 }, (_, j) => <rect key={j} x={-12} y={-172} width={24} height={30} fill={c === '#111' ? '#e8e8e8' : c} transform={`rotate(${j * 22.5})`} />)}
            </g>
          );
        })}
      </svg>
      {/* the podium */}
      <div style={{ position: 'absolute', left: 660, top: 760, width: 600, display: 'flex', alignItems: 'flex-end', gap: 10, opacity: p(t, AT.olympic, AT.olympic + 0.4) }}>
        {[[160, '2'], [260, '1'], [110, '3']].map(([h, n]) => (
          <div key={n as string} style={{ flex: 1, height: h as number, background: n === '1' ? GOLD_BAND : '#cfd4db', border: '6px solid #000', display: 'grid', placeItems: 'center', fontFamily: SERIF, fontSize: 90, color: '#111' }}>{n}</div>
        ))}
      </div>
      {medal > 0 && (
        <svg width={260} height={330} viewBox="0 0 260 330" style={{ position: 'absolute', left: 1360, top: lerp(-400, 690, medal), transform: 'rotate(-8deg)' }} aria-hidden>
          <path d="M70 0 L 130 110 L 190 0 Z" fill={JA_GREEN} stroke="#000" strokeWidth={4} />
          <circle cx={130} cy={210} r={110} fill="#e9b949" stroke="#5a3d08" strokeWidth={8} />
          <text x={130} y={200} textAnchor="middle" fontFamily={HELV} fontWeight={900} fontSize={26} fill="#5a3d08">OVER-</text>
          <text x={130} y={232} textAnchor="middle" fontFamily={HELV} fontWeight={900} fontSize={26} fill="#5a3d08">ENGINEERING</text>
        </svg>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 620, opacity: words }}>
        <Kick colour={GOLD} size={34}>Olympic gold · the art of overengineering</Kick>
        <div style={{ marginTop: 14, transform: `scale(${every ? lerp(1.5, 1, every) : 1})` }}>
          <Slam size={110} colour="#fff">
            Absolutely{' '}
            <span style={{ position: 'relative', display: 'inline-block' }}>
              <span style={{ opacity: bleep ? 0.15 : 1 }}>F***ING</span>
              {bleep && <span style={{ position: 'absolute', inset: '6px -12px', background: RED, display: 'grid', placeItems: 'center', fontFamily: HELV, fontSize: 48, letterSpacing: '0.2em', color: '#fff', textShadow: 'none', border: '5px solid #000' }}>BLEEP</span>}
            </span>{' '}
            <span style={{ opacity: every ? 1 : 0, color: JA_GOLD }}>everything!</span>
          </Slam>
        </div>
      </div>
    </Layer>
  );
}

// ---- 26.5 – 36.6  "A man who turned a simple family quiz night into a FULL-SCALE software engineering project… for a competition he isn't even eligible to win."
const CODE = [
  "import { everything } from './overkill';",
  'export const SHOW_CONFIG = { games: 10, acts: 3, chill: false };',
  '// TODO: simplify (never)',
  "server.on('connection', (ws) => authoritative(ws));",
  'const view = filterPerRole(state, role); // privacy first',
  'ledger.award(uniqueKey, points); // idempotent, obviously',
  "describe('a family quiz night', () => { /* 385 tests */ });",
  "await test.e2e({ browsers: ['chromium', 'webkit'] });",
  'git commit -m "one more tiny thing"',
];
function ShotCode({ t }: { t: number }) {
  const o = win(t, 26.5, 36.6, 0.3, 0.3);
  const lines = Math.floor(clamp((t - AT.quiz) / 3) * CODE.length);
  const stats = easeOut(p(t, AT.software, AT.project + 0.4));
  const verdict = backOut(p(t, AT.eligible + 0.1, AT.eligible + 0.5));
  const deadpan = t >= AT.eligible;
  const commits = Math.floor(lerp(12, 1847, stats));
  const loc = Math.floor(lerp(400, 61204, stats));
  return (
    <Layer o={o}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 40, opacity: win(t, AT.man, AT.eligible, 0.3, 0.3) }}>
        <Kick colour="#8b949e" size={32}>A simple family quiz night</Kick>
        <Slam size={96} colour="#58a6ff" style={{ marginTop: 8, opacity: p(t, AT.software - 0.3, AT.software) }}>Full-scale software engineering project</Slam>
      </div>
      <div style={{ position: 'absolute', left: 180, top: 260, width: 1100, height: 640, background: '#0d1117', border: '4px solid #30363d', borderRadius: 14, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,0.6)', opacity: deadpan ? 0.25 : 1 }}>
        <div style={{ height: 44, background: '#161b22', display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px' }}>
          {['#ff5f56', '#ffbd2e', '#27c93f'].map((c) => <span key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c }} />)}
          <span style={{ fontFamily: MONO, fontSize: 20, color: '#8b949e', marginLeft: 14 }}>quiz-night / src / engine / show.ts</span>
        </div>
        <div style={{ padding: '18px 24px', fontFamily: MONO, fontSize: 24, lineHeight: 1.75, color: '#c9d1d9' }}>
          {CODE.slice(0, lines).map((l, i) => (
            <div key={i} style={{ whiteSpace: 'nowrap' }}>
              <span style={{ color: '#484f58', marginRight: 22 }}>{String(i + 1).padStart(3, ' ')}</span>
              <span style={{ color: l.startsWith('//') || l.startsWith('git') ? '#8b949e' : '#c9d1d9' }}>{l}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 1340, top: 300, width: 420, display: 'flex', flexDirection: 'column', gap: 18, opacity: stats * (deadpan ? 0.25 : 1) }}>
        {[['COMMITS', commits.toLocaleString('en-GB')], ['LINES OF CODE', loc.toLocaleString('en-GB')], ['TESTS PASSING', '385 ✓'], ['BROWSERS', '2'], ['DAYS TO SHOWTIME', '1']].map(([k, v]) => (
          <div key={k} style={{ background: '#161b22', border: '3px solid #30363d', borderRadius: 10, padding: '10px 18px' }}>
            <div style={{ fontFamily: HELV, fontWeight: 800, fontSize: 18, letterSpacing: '0.2em', color: '#8b949e' }}>{k}</div>
            <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 44, color: '#3fb950' }}>{v}</div>
          </div>
        ))}
      </div>
      {/* the deadpan line, in code */}
      {verdict > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 430, textAlign: 'center', transform: `scale(${lerp(1.3, 1, verdict)})`, opacity: clamp(verdict * 2) }}>
          <div style={{ display: 'inline-block', background: '#0d1117', border: '4px solid #f85149', borderRadius: 14, padding: '26px 44px', fontFamily: MONO, fontSize: 56, color: '#c9d1d9', boxShadow: '0 30px 80px rgba(0,0,0,0.7)' }}>
            <span style={{ color: '#ff7b72' }}>const</span> hostCanWin = <span style={{ color: '#79c0ff' }}>false</span>;
            <div style={{ fontSize: 30, color: '#3fb950', marginTop: 14, opacity: p(t, AT.win, AT.win + 0.3) }}>✓ host excluded from the championship</div>
          </div>
        </div>
      )}
    </Layer>
  );
}

// ---- 36.4 – 45.8  "A lifelong Arsenal supporter, dedicating countless hours… complaining about eleven men… who don't even know he exists."
function ShotArsenal({ t }: { t: number }) {
  const o = win(t, 36.4, 45.8, 0.5, 0.3);
  const board = easeOut(p(t, AT.arsenal, AT.arsenal + 0.8));
  const hours = Math.floor(lerp(0, 14_000, easeOut(p(t, AT.countless, AT.complaining))));
  const magnets = Math.min(11, Math.floor(clamp((t - AT.eleven + 0.3) / 0.6) * 11));
  const msg = backOut(p(t, AT.complaining, AT.complaining + 0.4));
  const read = t >= AT.exists;
  const XY: [number, number][] = [[50, 88], [20, 68], [40, 70], [60, 70], [80, 68], [30, 48], [50, 45], [70, 48], [25, 25], [50, 20], [75, 25]];
  return (
    <Layer o={o}>
      {/* rain on the window */}
      <div aria-hidden style={{ ...full, backgroundImage: 'linear-gradient(100deg, transparent 0 48%, rgba(180,200,230,0.18) 49%, transparent 50%)', backgroundSize: '40px 120px', backgroundPosition: `0 ${(t * 600) % 120}px` }} />
      <Kick colour="#aeb7c6" size={32} style={{ position: 'absolute', left: 0, right: 0, top: 60, opacity: p(t, AT.arsenal, AT.arsenal + 0.4) }}>A lifelong Arsenal supporter</Kick>
      {/* the tactics board: eleven red magnets */}
      <div style={{ position: 'absolute', left: 200, top: lerp(1100, 170, board), width: 760, height: 820, background: '#1f6b34', border: '10px solid #e8e8e8', borderRadius: 10, boxShadow: '0 30px 60px rgba(0,0,0,0.6)', overflow: 'hidden' }}>
        <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: '50%', borderTop: '4px solid rgba(255,255,255,0.7)' }} />
        <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: 180, height: 180, marginLeft: -90, marginTop: -90, border: '4px solid rgba(255,255,255,0.7)', borderRadius: '50%' }} />
        {XY.slice(0, magnets).map(([x, y], i) => (
          <div key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: 56, height: 56, marginLeft: -28, marginTop: -28, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #ff8a7a, #c8102e 60%, #6e0606)', border: '4px solid #fff', boxShadow: '0 6px 0 rgba(0,0,0,0.4)', display: 'grid', placeItems: 'center', fontFamily: HELV, fontWeight: 900, fontSize: 20, color: '#fff' }}>{i + 1}</div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 1040, top: 200, width: 700 }}>
        <div style={{ fontFamily: HELV, fontWeight: 800, fontSize: 22, letterSpacing: '0.24em', color: '#aeb7c6' }}>HOURS SPENT COMPLAINING</div>
        <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 96, color: '#fff' }}>{hours.toLocaleString('en-GB')}+</div>
        {msg > 0 && (
          <div style={{ marginTop: 40, transform: `scale(${lerp(0.7, 1, msg)})`, transformOrigin: 'left top', opacity: clamp(msg * 2) }}>
            <div style={{ fontFamily: HELV, fontWeight: 700, fontSize: 22, color: '#aeb7c6' }}>To: 11 men</div>
            <div style={{ marginTop: 10, background: '#2f4fd8', color: '#fff', borderRadius: 26, padding: '20px 28px', fontFamily: HELV, fontSize: 38, lineHeight: 1.25, maxWidth: 640 }}>are you even TRYING?? 😤 that was a 50/50 ball and you just WATCHED it</div>
            <div style={{ fontFamily: HELV, fontSize: 26, color: read ? '#f85149' : '#aeb7c6', marginTop: 10, textAlign: 'right', maxWidth: 640 }}>{read ? 'Delivered · Not read · They don’t know you exist' : 'Delivered'}</div>
          </div>
        )}
      </div>
    </Layer>
  );
}

// ---- 45.5 – 75.0  THE ARENA: master of ceremonies → … → the self-appointed SUPREME AUTHORITY
const WONDERS = ['🏛', '🗿', '🏯', '🕌', '🏟', '⛩', '🗼'];
function ShotArena({ t }: { t: number }) {
  const o = win(t, 45.5, 75.0, 0.4, 0.5);
  const build = easeOut(p(t, AT.master, AT.trend));
  const crowd = p(t, AT.harbinger, AT.trend);
  const lights = p(t, AT.master, AT.champion);
  // what the jumbotron says
  type Beat = { at: number; to: number; node: ReactNode };
  const beats: Beat[] = [
    { at: AT.master, to: AT.harbinger, node: <><Kick colour={GOLD} size={30}>The master of</Kick><Slam size={150}>Ceremonies</Slam></> },
    { at: AT.harbinger, to: AT.champion, node: <><Kick colour={GOLD} size={30}>The harbinger of</Kick><Slam size={170} colour="#ff9a3c">Chaos</Slam></> },
    { at: AT.champion, to: AT.trend, node: <><Kick colour={GOLD} size={30}>The people’s</Kick><Slam size={170}>Champion</Slam></> },
    { at: AT.trend, to: AT.record, node: <TrendSetter t={t} /> },
    { at: AT.record, to: AT.history, node: <RecordBreaker t={t} /> },
    { at: AT.history, to: AT.game, node: <HistoryMaker t={t} /> },
    { at: AT.game, to: AT.king, node: <GameChanger t={t} /> },
    { at: AT.king, to: AT.hero, node: <King t={t} /> },
    { at: AT.hero, to: AT.inspiration, node: <Hero t={t} /> },
    { at: AT.inspiration, to: AT.global, node: <Inspiration t={t} /> },
    { at: AT.global, to: AT.wonder, node: <Global t={t} /> },
    { at: AT.wonder, to: AT.phenomenon, node: <Wonder t={t} /> },
    { at: AT.phenomenon, to: AT.supreme, node: <Phenomenon t={t} /> },
    { at: AT.supreme, to: 75.0, node: <Supreme t={t} /> },
  ];
  const cur = beats.find((b) => t >= b.at - 0.05 && t < b.to);
  const fresh = cur ? backOut(p(t, cur.at - 0.05, cur.at + 0.3)) : 0;
  const intensity = p(t, AT.trend, AT.supreme); // the spectacle only escalates
  return (
    <Layer o={o}>
      {/* searchlights fanning over the crowd */}
      {Array.from({ length: 5 }, (_, i) => {
        const swing = Math.sin(t * (0.6 + i * 0.09) + i * 1.3) * (22 + intensity * 14);
        return <div key={i} aria-hidden style={{ position: 'absolute', left: 200 + i * 380 - 80, top: 1080, width: 160, height: 1250, transformOrigin: '50% 0', transform: `rotate(${180 + swing}deg)`, background: `radial-gradient(ellipse 50% 85% at 50% 0%, rgba(${i % 2 ? '255,236,190' : '190,215,255'},${0.26 * lights}) 0%, transparent 100%)`, willChange: 'transform' }} />;
      })}
      {/* lighting truss */}
      <div aria-hidden style={{ position: 'absolute', left: 60, right: 60, top: lerp(-120, 30, build), height: 40, background: 'repeating-linear-gradient(60deg, #3a3f4d 0 6px, transparent 6px 22px), repeating-linear-gradient(-60deg, #3a3f4d 0 6px, transparent 6px 22px)', borderTop: '6px solid #4a5060', borderBottom: '6px solid #4a5060' }} />
      {Array.from({ length: 12 }, (_, i) => <div key={i} aria-hidden style={{ position: 'absolute', left: 110 + i * 150, top: lerp(-80, 76, build), width: 40, height: 40, borderRadius: '50%', background: (Math.floor(t * 6) + i) % 3 === 0 ? '#fff3bf' : '#5a4a2a', boxShadow: (Math.floor(t * 6) + i) % 3 === 0 ? '0 0 30px 10px rgba(255,214,120,0.7)' : 'none' }} />)}
      {/* the jumbotron's glow: a soft layer that only changes opacity (cheap), behind the screen */}
      <div aria-hidden style={{ position: 'absolute', left: 160, top: lerp(1050, 50, build), width: 1600, height: 860, background: 'radial-gradient(ellipse at 50% 45%, rgba(255,200,90,0.55), transparent 62%)', opacity: 0.35 + intensity * 0.65, willChange: 'opacity' }} />
      {/* the jumbotron */}
      <div style={{ position: 'absolute', left: 260, top: lerp(1200, 150, build), width: 1400, height: 640, transform: `scale(${lerp(1, 1.22, intensity) * (1 + 0.05 * (1 - clamp(fresh)))})`, transformOrigin: '50% 45%', background: '#06070c', border: '14px solid #2a2f3d', borderRadius: 18, boxShadow: '0 30px 80px rgba(0,0,0,0.8)', overflow: 'hidden', willChange: 'transform' }}>
        <div aria-hidden style={{ ...full, backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1.5px)', backgroundSize: '6px 6px' }} />
        {cur && (
          <div key={cur.at} style={{ ...full, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', transform: `scale(${lerp(1.5, 1, fresh)})`, opacity: clamp(fresh * 2), willChange: 'transform, opacity' }}>
            {cur.node}
          </div>
        )}
      </div>
      {/* the crowd: rows of silhouettes, arms up as it builds */}
      {/* Performance: the crowd is one memoised layer that bounces as a whole (no per-figure redraw every frame). */}
      <div style={{ position: 'absolute', left: 0, bottom: 0, width: 1920, height: 300, transform: `translateY(${(1 - crowd) * 300 + Math.abs(Math.sin(t * 5)) * -8 * (0.4 + intensity)}px)`, willChange: 'transform' }}>
        <Crowd level={Math.round(intensity * 5)} />
      </div>
      {/* the seven wonders' plinths appear for "eighth wonder" — and stay */}
      {t >= AT.wonder - 0.1 && t < AT.supreme && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 820, display: 'flex', justifyContent: 'center', gap: 26 }}>
          {[...WONDERS, '?'].map((w, i) => {
            const k = backOut(p(t, AT.wonder + i * 0.12, AT.wonder + 0.3 + i * 0.12));
            const eighth = i === 7;
            return (
              <div key={i} style={{ width: 150, height: 150, transform: `scale(${clamp(k)})`, background: eighth ? GOLD_BAND : '#2a2f3d', border: '5px solid #000', borderRadius: 12, display: 'grid', placeItems: 'center', fontSize: eighth ? 96 : 80, color: '#111', fontFamily: SERIF, boxShadow: eighth ? '0 0 50px rgba(255,214,120,0.9)' : 'none' }}>{w}</div>
            );
          })}
        </div>
      )}
    </Layer>
  );
}

/** The crowd: more arms go up as the hype level rises. Re-renders only on a new level; the whole layer bounces. */
const Crowd = memo(function Crowd({ level }: { level: number }) {
  const intensity = level / 5;
  return (
    <svg width={1920} height={300} viewBox="0 0 1920 300" aria-hidden>
      {Array.from({ length: 48 }, (_, i) => {
        const x = i * 40 + (i % 2) * 10;
        const up = (i * 7) % 5 < 1 + intensity * 4;
        return (
          <g key={i} transform={`translate(${x} 0)`} fill="#000">
            <circle cx={20} cy={170} r={18} />
            <rect x={4} y={190} width={32} height={120} rx={12} />
            {up && <rect x={-4} y={120} width={10} height={70} rx={5} transform="rotate(-14 0 190)" />}
            {up && <rect x={34} y={120} width={10} height={70} rx={5} transform="rotate(14 40 190)" />}
            {up && i % 6 === 0 && <rect x={40} y={92} width={8} height={30} rx={4} fill="#fff3bf" />}
          </g>
        );
      })}
    </svg>
  );
});

// Jumbotron beats: each escalates the absurdity.
function TrendSetter({ t }: { t: number }) {
  const k = easeOut(p(t, AT.trend, AT.trend + 1.2));
  return (
    <>
      <svg width={1200} height={300} viewBox="0 0 1200 300" aria-hidden style={{ position: 'absolute', top: 60 }}>
        <polyline points="0,280 200,250 400,240 600,200 800,140 1000,60 1200,-200" fill="none" stroke="#3fb950" strokeWidth={14} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} />
      </svg>
      <Slam size={190} colour="#3fb950" style={{ marginTop: 160 }}>The Trend Setter!</Slam>
    </>
  );
}
function RecordBreaker({ t }: { t: number }) {
  return (
    <>
      <Kick colour={GOLD} size={34}>New world record</Kick>
      <Slam size={190}>The Record Breaker!</Slam>
      <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 48, color: '#ff9a3c', marginTop: 16 }}>{(9.58 - p(t, AT.record, AT.history) * 9.57).toFixed(2)} s</div>
    </>
  );
}
function HistoryMaker({ t }: { t: number }) {
  const carve = p(t, AT.history, AT.game);
  return (
    <div style={{ background: 'linear-gradient(180deg, #b9ab92, #8a7c63)', border: '10px solid #5c5240', borderRadius: '50% 50% 10px 10px / 18% 18% 10px 10px', padding: '50px 80px 40px', clipPath: `inset(0 0 ${(1 - easeOut(carve * 1.6)) * 100}% 0)` }}>
      <div style={{ fontFamily: SERIF, fontSize: 150, color: '#3a3226', textShadow: '0 3px 0 rgba(255,255,255,0.35), 0 -2px 0 rgba(0,0,0,0.35)', textAlign: 'center' }}>The History Maker</div>
    </div>
  );
}
function GameChanger({ t }: { t: number }) {
  const flip = easeOut(p(t, AT.game, AT.game + 0.8));
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 46px)', transform: `perspective(900px) rotateX(${flip * 160}deg) translateY(${-flip * 120}px)`, marginBottom: 40 }}>
        {Array.from({ length: 64 }, (_, i) => <div key={i} style={{ width: 46, height: 46, background: (Math.floor(i / 8) + i) % 2 ? '#eee' : '#333' }} />)}
      </div>
      <Slam size={190} colour={JA_GOLD}>The Game Changer!</Slam>
    </>
  );
}
function King({ t }: { t: number }) {
  const crown = backOut(p(t, AT.calculated - 0.3, AT.calculated + 0.2));
  return (
    <>
      <div style={{ fontSize: 160, transform: `translateY(${lerp(-400, 0, crown)}px) rotate(${lerp(-30, -6, crown)}deg)` }}>👑</div>
      <Kick colour={GOLD} size={34}>The undisputed king of</Kick>
      <div style={{ marginTop: 10, opacity: p(t, AT.calculated - 0.1, AT.calculated + 0.1) }}>
        <Gold size={150}>Calculated Chaos</Gold>
      </div>
    </>
  );
}
function Hero({ t }: { t: number }) {
  const k = backOut(p(t, AT.hero, AT.hero + 0.3));
  return (
    <div style={{ background: '#ffd23f', border: '12px solid #000', padding: '30px 70px', transform: `rotate(-4deg) scale(${lerp(0.4, 1, k)})`, boxShadow: '20px 20px 0 #e23b2e', backgroundImage: 'radial-gradient(rgba(226,59,46,0.4) 3px, transparent 4px)', backgroundSize: '18px 18px' }}>
      <div className="display" style={{ fontSize: 60, color: '#e23b2e', textShadow: inkOutline(3, '#000', 4, 12), textAlign: 'center' }}>KA-POW!</div>
      <Slam size={210} colour="#fff">Your Hero!</Slam>
    </div>
  );
}
function Inspiration({ t }: { t: number }) {
  return (
    <div style={{ ...full, display: 'grid', placeItems: 'center', background: `linear-gradient(180deg, #ffb36b ${lerp(80, 0, p(t, AT.inspiration, AT.inspiration + 0.8))}%, #e26d5c, #5a3b7a)` }}>
      <div style={{ textAlign: 'center' }}>
        <Kick colour="#fff" size={30}>Believe · Achieve · Overengineer</Kick>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 170, color: '#fff', textShadow: '0 8px 30px rgba(0,0,0,0.4)' }}>Your Inspiration</div>
      </div>
    </div>
  );
}
function Global({ t }: { t: number }) {
  const covers = Math.floor(clamp((t - AT.global) / 1.6) * 9);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0 }}>
        {Array.from({ length: covers }, (_, i) => (
          <div key={i} style={{ position: 'absolute', left: 60 + (i % 5) * 270, top: 40 + Math.floor(i / 5) * 300, width: 220, height: 290, background: ['#e23b2e', '#111', '#f5b700', '#2f4fd8', '#009b3a'][i % 5], border: '6px solid #fff', transform: `rotate(${((i * 37) % 20) - 10}deg)`, padding: 10, boxShadow: '0 10px 20px rgba(0,0,0,0.5)' }}>
            <div style={{ fontFamily: SERIF, fontSize: 40, color: '#fff' }}>{['TIME', 'VOGUE', 'FORBES', 'WIRED', 'GQ', 'TIME', 'RS', 'ESQ', 'NME'][i]}</div>
            <div style={{ fontFamily: HELV, fontWeight: 800, fontSize: 18, color: '#fff', marginTop: 140 }}>HOST OF THE YEAR</div>
          </div>
        ))}
      </div>
      <Slam size={170} style={{ position: 'relative' }}>A Global Sensation!</Slam>
    </>
  );
}
function Wonder({ t }: { t: number }) {
  void t;
  return (
    <>
      <Kick colour={GOLD} size={34}>The</Kick>
      <Slam size={160}>Eighth Wonder</Slam>
      <Kick colour={GOLD} size={34} style={{ marginTop: 10 }}>of the world</Kick>
    </>
  );
}
function Phenomenon({ t }: { t: number }) {
  const k = p(t, AT.phenomenon, AT.phenomenon + 1.6);
  return (
    <>
      <div aria-hidden style={{ position: 'absolute', left: lerp(-200, 1500, k), top: lerp(-100, 420, k), width: 260, height: 12, background: 'linear-gradient(90deg, transparent, #fff3bf)', transform: 'rotate(18deg)', boxShadow: '0 0 30px 10px rgba(255,243,191,0.8)', borderRadius: 6 }} />
      <Kick colour={GOLD} size={30}>A once-in-a-lifetime</Kick>
      <Slam size={190}>Phenomenon!</Slam>
      <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 36, color: '#aeb7c6', marginTop: 16 }}>NEXT SIGHTING: NEVER</div>
    </>
  );
}
function Supreme({ t }: { t: number }) {
  const carve = easeOut(p(t, AT.supreme, AT.authority + 0.4));
  const stamp = backOut(p(t, 71.0, 71.3));
  return (
    <div style={{ ...full, display: 'grid', placeItems: 'center', background: 'radial-gradient(ellipse at 50% 30%, #3a3226, #120e08)' }}>
      <div style={{ textAlign: 'center', position: 'relative' }}>
        <div style={{ fontSize: 120 }}>⚖️</div>
        <div style={{ fontFamily: SERIF, fontSize: 130, color: '#e8dcc0', letterSpacing: '0.06em', textShadow: '0 4px 0 #000, 0 -2px 0 rgba(255,255,255,0.25)', clipPath: `inset(0 ${(1 - carve) * 100}% 0 0)` }}>SUPREME AUTHORITY</div>
        <Kick colour="#bfa98a" size={30} style={{ marginTop: 10, opacity: p(t, 73.0, 73.5) }}>of tonight’s competition</Kick>
        {stamp > 0 && <div style={{ position: 'absolute', right: 10, top: -10, transform: `rotate(10deg) scale(${lerp(2.4, 1, stamp)})`, opacity: clamp(stamp), border: `8px solid ${RED}`, borderRadius: 10, padding: '2px 18px 8px', color: RED, fontFamily: HELV, fontWeight: 900, fontSize: 48 }}>SELF-APPOINTED</div>}
      </div>
    </div>
  );
}

// ---- 74.4 → the entrance: "LADIES AND GENTLEMEN! … THE UNRIVALLED HOST FOR THIS EVENING! … ARRON… GILL!"
function ShotFinale({ t }: { t: number }) {
  const inn = p(t, AT.ladies - 0.3, AT.ladies + 0.3);
  const beat = t < AT.ladies ? Math.max(0, Math.cos((t - 74.4) * Math.PI * 1.8)) : 0; // the heartbeat in the dark
  const pyroGlow = (at: number) => Math.max(0, 1 - (t - at) / 0.8) * (t >= at ? 1 : 0);
  const glow = Math.max(pyroGlow(AT.ladies), pyroGlow(AT.noise), pyroGlow(AT.theOne), pyroGlow(AT.theOnly), pyroGlow(AT.unrivalled));
  const lines: [number, number, ReactNode][] = [
    [AT.ladies, AT.noise, <Slam key="l" size={170}>Ladies &amp; Gentlemen!</Slam>],
    [AT.noise, AT.theOne, <Slam key="n" size={150} colour={JA_GOLD}>Make some noise for…</Slam>],
    [AT.theOne, AT.theOnly, <Gold key="o" size={260}>The One!</Gold>],
    [AT.theOnly, AT.unrivalled, <Gold key="y" size={290}>The Only!</Gold>],
    [AT.unrivalled, AT.arron, <><Kick key="u1" colour={GOLD} size={46}>The unrivalled</Kick><Slam key="u2" size={190}>Host for this evening!</Slam></>],
  ];
  const arron = backOut(p(t, AT.arron, AT.arron + 0.35));
  const shattered = t >= AT.gill;
  const lasers = p(t, AT.noise, AT.noise + 0.6);
  return (
    <div style={{ ...full }}>
      {/* the heartbeat in the long dramatic pause */}
      {t < AT.ladies && <div aria-hidden style={{ ...full, background: `radial-gradient(circle at 50% 50%, rgba(226,59,46,${0.22 * beat}), transparent 45%)` }} />}
      {!shattered && (
        <div style={{ ...full, opacity: inn }}>
          {/* lasers */}
          <svg width={1920} height={1080} style={{ ...full }} aria-hidden>
            {Array.from({ length: 14 }, (_, i) => {
              const a = Math.sin(t * 1.4 + i * 0.7) * 0.6;
              const ox = i % 2 ? 0 : 1920;
              return <line key={i} x1={ox} y1={1080} x2={960 + Math.sin(a + i) * 900} y2={-50} stroke={i % 3 === 0 ? '#3fb950' : i % 3 === 1 ? JA_GOLD : '#ff3b3b'} strokeWidth={5} opacity={0.6 * lasers} />;
            })}
          </svg>
          {/* the colossal LED wall (its glow is a separate layer that only changes opacity) */}
          <div aria-hidden style={{ position: 'absolute', left: -80, top: -120, width: 2080, height: 1220, background: 'radial-gradient(ellipse at 50% 45%, rgba(255,200,90,0.7), transparent 60%)', opacity: 0.4 + glow * 0.6 }} />
          <div style={{ position: 'absolute', left: 120, top: 80, width: 1680, height: 820, background: '#05060b', border: '16px solid #2a2f3d', borderRadius: 20, overflow: 'hidden' }}>
            <div aria-hidden style={{ ...full, backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1.6px)', backgroundSize: '7px 7px' }} />
            {lines.map(([a, b, node]) => {
              const k = win(t, a - 0.05, b + 0.05, 0.12, 0.12);
              return k > 0 ? <div key={a} style={{ ...full, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', opacity: k, transform: `scale(${lerp(1.2, 1, backOut(p(t, a, a + 0.3)))})`, willChange: 'transform, opacity' }}>{node}</div> : null;
            })}
            {arron > 0 && (
              <div style={{ ...full, display: 'grid', placeItems: 'center', transform: `scale(${lerp(2.4, 1, arron)})`, opacity: clamp(arron * 1.5), willChange: 'transform, opacity' }}>
                <Gold size={380}>Arron</Gold>
              </div>
            )}
          </div>
          {/* pyro towers */}
          {[60, 1820].map((x) => (
            <div key={x}>
              <div aria-hidden style={{ position: 'absolute', left: x - 200, top: 380, width: 400, height: 500, background: 'radial-gradient(ellipse at 50% 100%, rgba(255,150,40,0.85), transparent 65%)', opacity: 0.3 + glow * 0.7 }} />
              <div aria-hidden style={{ position: 'absolute', left: x - 40, top: 700, width: 80, height: 380, background: 'linear-gradient(180deg, #2a2f3d, #111)', border: '4px solid #000' }} />
            </div>
          ))}
          {/* smoke rolling across the stage */}
          <div aria-hidden style={{ position: 'absolute', left: -200, right: -200, bottom: -80, height: 360, background: 'radial-gradient(ellipse at 30% 60%, rgba(220,220,235,0.35), transparent 60%), radial-gradient(ellipse at 70% 70%, rgba(220,220,235,0.3), transparent 60%)', transform: `translateX(${Math.sin(t * 0.5) * 120}px)`, willChange: 'transform' }} />
          {/* the whole arena flashes gold on each line — one soft bloom, never a strobe */}
          <div aria-hidden style={{ ...full, background: `radial-gradient(circle at 50% 45%, rgba(255,240,200,${0.25 * glow}), transparent 70%)` }} />
        </div>
      )}
      {/* GILL: the wall is gone — a white-gold blast as it shatters onto his card */}
      {shattered && <div aria-hidden style={{ ...full, zIndex: 65, background: `radial-gradient(circle at 50% 50%, rgba(255,252,240,${0.95 * (1 - p(t, AT.gill, AT.gill + 0.5))}), rgba(255,214,120,${0.5 * (1 - p(t, AT.gill, AT.gill + 0.9))}) 40%, transparent 75%)` }} />}
      {/* his name: ARRON on the wall… GILL lands as the wall goes */}
      {shattered && t < HOST_DONE && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 360, zIndex: 66, opacity: 1 - p(t, AT.gill + 0.6, HOST_DONE), transform: `scale(${lerp(1.6, 1.15, easeOut(p(t, AT.gill, AT.gill + 0.4)))})`, willChange: 'transform, opacity' }}>
          <Gold size={300}>Arron Gill!</Gold>
        </div>
      )}
    </div>
  );
}
