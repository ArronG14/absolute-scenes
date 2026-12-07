import { brand } from '../../config/brand';

/** The show wordmark. Reads all copy from the central brand config. */
export function Wordmark({ size = 160, shadow = 'var(--tomato)', color = 'var(--ink)' }: { size?: number; shadow?: string; color?: string }) {
  return (
    <div aria-label={brand.showName} style={{ lineHeight: 0.84 }}>
      {brand.showNameLines.map((line, i) => (
        <div
          key={line}
          className="display"
          style={{
            fontSize: size,
            color,
            textShadow: `${size * 0.045}px ${size * 0.045}px 0 ${shadow}`,
            marginLeft: i * size * 0.35,
            textTransform: 'uppercase',
          }}
        >
          {line}
        </div>
      ))}
    </div>
  );
}

export function MiniMark({ color = 'var(--ink)' }: { color?: string }) {
  return (
    <span className="display" style={{ fontSize: 30, color, textTransform: 'uppercase', letterSpacing: '0.01em' }}>
      {brand.showName}
    </span>
  );
}
