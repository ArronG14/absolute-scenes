/**
 * Canvas particle effects for the TV (confetti cannons, golden dust,
 * fireworks, sparks, ticker-tape). One canvas, a bounded particle budget,
 * requestAnimationFrame, stops when unmounted. Reduced motion → a calm,
 * small budget. Drawn at 1920×1080 stage coordinates.
 */
import { useEffect, useRef, type CSSProperties } from 'react';

export type ParticlePreset = 'confetti' | 'cannons' | 'gold' | 'fireworks' | 'sparks' | 'embers' | 'snow';

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  shape: 0 | 1 | 2; // rect, circle, streak
  g: number;
  drag: number;
  twinkle: number;
}

const CONFETTI = ['#f5b700', '#e8513a', '#2f4fd8', '#36c28a', '#f78fb3', '#ff8a1f', '#fffaf0', '#7e2f7a'];
const GOLDS = ['#ffd76a', '#f5b700', '#fff1b8', '#e9a400', '#ffffff'];

export function Particles({
  preset,
  colors,
  width = 1920,
  height = 1080,
  intensity = 1,
  burstAt = 0,
  style,
}: {
  preset: ParticlePreset;
  colors?: string[];
  width?: number;
  height?: number;
  /** 0..2 — scales emission. */
  intensity?: number;
  /** Delay (ms) before a burst preset fires. */
  burstAt?: number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const k = (reduce ? 0.25 : 1) * intensity;
    const pal = colors ?? (preset === 'gold' || preset === 'embers' ? GOLDS : CONFETTI);
    const ps: P[] = [];
    const pick = () => pal[Math.floor(Math.random() * pal.length)];
    const add = (p: Partial<P> & { x: number; y: number }) => {
      if (ps.length > 1400) return;
      ps.push({ vx: 0, vy: 0, life: 0, max: 3, size: 10, color: pick(), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, shape: 0, g: 600, drag: 0.6, twinkle: 0, ...p });
    };
    const cannon = (x: number, dir: number, n: number) => {
      for (let i = 0; i < n * k; i++) {
        const a = -Math.PI / 2 + dir * (0.25 + Math.random() * 0.55);
        const sp = 900 + Math.random() * 1300;
        add({ x, y: height + 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, max: 4 + Math.random() * 2, size: 10 + Math.random() * 14, shape: Math.random() < 0.7 ? 0 : 1, g: 900, drag: 1.4 });
      }
    };
    const firework = (x: number, y: number) => {
      const col = pick();
      const n = (70 + Math.random() * 50) * k;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.1;
        const sp = 250 + Math.random() * 420;
        add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, max: 1.4 + Math.random() * 0.9, size: 3 + Math.random() * 3, color: Math.random() < 0.15 ? '#ffffff' : col, shape: 2, g: 260, drag: 1.6, twinkle: Math.random() });
      }
    };
    let last = performance.now();
    const start = last;
    let acc = 0;
    let fired = false;
    let nextFw = 0;
    let raf = 0;
    const step = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000;
      acc += dt;
      // Emission
      if (preset === 'confetti') {
        while (acc > 0.016) {
          acc -= 0.016;
          for (let i = 0; i < 2 * k; i++) add({ x: Math.random() * width, y: -30, vx: (Math.random() - 0.5) * 120, vy: 150 + Math.random() * 180, max: 8, size: 10 + Math.random() * 12, shape: Math.random() < 0.8 ? 0 : 1, g: 60, drag: 0.4 });
        }
      } else if (preset === 'snow') {
        while (acc > 0.05) {
          acc -= 0.05;
          add({ x: Math.random() * width, y: -20, vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 60, max: 18, size: 3 + Math.random() * 5, shape: 1, g: 0, drag: 0, color: '#ffffff', twinkle: Math.random() });
        }
      } else if (preset === 'gold' || preset === 'embers') {
        while (acc > 0.03) {
          acc -= 0.03;
          for (let i = 0; i < 1.5 * k; i++)
            add({ x: Math.random() * width, y: preset === 'embers' ? height + 10 : Math.random() * height, vx: (Math.random() - 0.5) * 30, vy: preset === 'embers' ? -60 - Math.random() * 80 : -15 - Math.random() * 25, max: 3 + Math.random() * 4, size: 2 + Math.random() * 4, shape: 1, g: 0, drag: 0, twinkle: Math.random() });
        }
      } else if (preset === 'sparks') {
        while (acc > 0.02) {
          acc -= 0.02;
          for (let i = 0; i < 3 * k; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 200 + Math.random() * 500;
            add({ x: width / 2, y: height / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, max: 0.8 + Math.random() * 0.6, size: 3, shape: 2, g: 300, drag: 1 });
          }
        }
      } else if (preset === 'cannons' && !fired && t * 1000 >= burstAt) {
        fired = true;
        cannon(80, 1, 220);
        cannon(width - 80, -1, 220);
        cannon(width * 0.3, 0.4, 90);
        cannon(width * 0.7, -0.4, 90);
      } else if (preset === 'fireworks' && t * 1000 >= burstAt && t >= nextFw) {
        nextFw = t + 0.35 + Math.random() * 0.55;
        firework(200 + Math.random() * (width - 400), 120 + Math.random() * (height * 0.45));
      }
      // Physics + draw
      ctx.clearRect(0, 0, width, height);
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life += dt;
        if (p.life > p.max || p.y > height + 80) {
          ps.splice(i, 1);
          continue;
        }
        p.vx -= p.vx * p.drag * dt;
        p.vy -= p.vy * p.drag * dt;
        p.vy += p.g * dt;
        if (preset === 'confetti' || preset === 'cannons') p.vx += Math.sin(t * 3 + p.rot) * 40 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const fade = Math.min(1, (p.max - p.life) / 0.6);
        const tw = p.twinkle ? 0.55 + 0.45 * Math.sin(t * 12 + p.twinkle * 20) : 1;
        ctx.globalAlpha = Math.max(0, fade * tw);
        ctx.fillStyle = p.color;
        if (p.shape === 0) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, Math.cos(p.rot * 1.7));
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          ctx.restore();
        } else if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [preset, intensity, burstAt, width, height]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} width={width} height={height} aria-hidden style={{ position: 'absolute', inset: 0, width, height, pointerEvents: 'none', ...style }} />;
}
