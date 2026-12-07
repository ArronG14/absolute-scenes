import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

const W = 1920;
const H = 1080;

/**
 * Fixed 1920×1080 broadcast canvas scaled to fit any screen (letterboxed).
 * Design every TV composition in these units.
 */
export function Stage({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--ink)', overflow: 'hidden' }}>
      <div
        data-testid="tv-stage"
        style={{
          width: W,
          height: H,
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: 'center',
          overflow: 'hidden',
          background: 'var(--theme-bg)',
          ...style,
        }}
      >
        {children}
      </div>
    </div>
  );
}
