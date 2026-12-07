import type { CSSProperties } from 'react';

/** Playful geometric decoration. Flat fills + ink outlines; never glowing. */
type P = { size?: number; fill?: string; style?: CSSProperties; stroke?: number };

export function Starburst({ size = 200, fill = 'var(--sunflower)', style, stroke = 5, points = 14 }: P & { points?: number }) {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 48 : 36;
    const a = (Math.PI * i) / points;
    pts.push(`${50 + r * Math.sin(a)},${50 - r * Math.cos(a)}`);
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={style} aria-hidden>
      <polygon points={pts.join(' ')} fill={fill} stroke="var(--ink)" strokeWidth={(stroke * 100) / size} strokeLinejoin="round" />
    </svg>
  );
}

export function Circle({ size = 200, fill = 'var(--cobalt)', style, stroke = 5 }: P) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={style} aria-hidden>
      <circle cx="50" cy="50" r={50 - (stroke * 50) / size} fill={fill} stroke="var(--ink)" strokeWidth={(stroke * 100) / size} />
    </svg>
  );
}

export function HalfCircle({ size = 200, fill = 'var(--tomato)', style, stroke = 5 }: P) {
  const sw = (stroke * 100) / size;
  return (
    <svg viewBox="0 0 100 52" width={size} height={size * 0.52} style={style} aria-hidden>
      <path d={`M ${sw / 2} 50 A ${50 - sw / 2} ${50 - sw / 2} 0 0 1 ${100 - sw / 2} 50 Z`} fill={fill} stroke="var(--ink)" strokeWidth={sw} strokeLinejoin="round" />
    </svg>
  );
}

export function Squiggle({ width = 300, color = 'var(--ink)', style, stroke = 8 }: { width?: number; color?: string; style?: CSSProperties; stroke?: number }) {
  return (
    <svg viewBox="0 0 300 40" width={width} height={(width * 40) / 300} style={style} aria-hidden>
      <path d="M5 20 Q 30 0 55 20 T 105 20 T 155 20 T 205 20 T 255 20 T 295 20" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
    </svg>
  );
}

export function Pill({ children, bg = 'var(--ink)', color = 'var(--cream)', style }: { children: React.ReactNode; bg?: string; color?: string; style?: CSSProperties }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.4em',
        background: bg,
        color,
        border: 'var(--line) solid var(--ink)',
        borderRadius: 999,
        padding: '0.2em 0.8em',
        fontWeight: 700,
        ...style,
      }}
    >
      {children}
    </span>
  );
}
