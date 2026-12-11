/**
 * A contestant's portrait (Phase 2 §1.1: the same face everywhere). Their
 * uploaded photo, or a bold monogram in their colour when there isn't one
 * (or it fails to load). Shapes: circle, rounded square, or 'mugshot'
 * (with a height chart behind, for the RULE BREAK! booking photo).
 */
import { useState, type CSSProperties } from 'react';
import { HOST_COLOUR, colourById } from '../../shared/palette';

const INK = '#1a1714';

/**
 * The Host's monogram (his actual name's initials, e.g. "AG"), set from each view the server sends
 * (`social.hostInitials`). Any portrait in the Host's colour — or named "The Host" — uses it, never "TH".
 */
let hostMonogram: string | null = null;
export function setHostMonogram(m: string | null | undefined) {
  if (m) hostMonogram = m;
}

export function colourOfId(id: string | null | undefined) {
  if (!id) return { hex: '#d9cfb8', ink: INK };
  if (id === 'ink') return { hex: INK, ink: '#f5ecd7' };
  return colourById(id);
}

export function Portrait({
  src,
  name,
  colour,
  size = 240,
  shape = 'circle',
  border = 8,
  shadow = true,
  style,
  testid,
}: {
  src: string | null | undefined;
  name: string;
  colour: string;
  size?: number;
  shape?: 'circle' | 'square' | 'mugshot';
  border?: number;
  shadow?: boolean;
  style?: CSSProperties;
  testid?: string;
}) {
  const [broken, setBroken] = useState(false);
  const c = colourOfId(colour);
  const radius = shape === 'circle' ? '50%' : shape === 'square' ? size * 0.12 : 6;
  const isHost = colour === HOST_COLOUR.id || (hostMonogram !== null && /^the host$/i.test(name.trim()));
  const initials = isHost && hostMonogram ? hostMonogram : name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <div
      data-testid={testid}
      style={{
        position: 'relative',
        width: size,
        height: shape === 'mugshot' ? size * 1.2 : size,
        borderRadius: radius,
        border: `${border}px solid ${INK}`,
        boxShadow: shadow ? `${size * 0.05}px ${size * 0.05}px 0 ${INK}` : undefined,
        overflow: 'hidden',
        background: shape === 'mugshot' ? '#e9e2d0' : c.hex,
        flex: 'none',
        ...style,
      }}
    >
      {shape === 'mugshot' && (
        <div aria-hidden style={{ position: 'absolute', inset: 0, background: `repeating-linear-gradient(0deg, transparent 0 ${size * 0.11}px, rgba(26,23,20,0.35) ${size * 0.11}px ${size * 0.11 + 2}px)` }} />
      )}
      {src && !broken ? (
        <img src={src} alt="" onError={() => setBroken(true)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: shape === 'mugshot' ? 'contrast(1.1) saturate(0.85)' : undefined }} />
      ) : (
        <div className="display" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: shape === 'mugshot' ? INK : c.ink, fontSize: size * 0.42, lineHeight: 1, background: shape === 'mugshot' ? c.hex : undefined }}>
          {initials || '?'}
        </div>
      )}
    </div>
  );
}
