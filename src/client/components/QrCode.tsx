import QR from 'qrcode';
import { useMemo } from 'react';

/**
 * Custom-styled QR code: rounded dot modules in ink with chunky finder
 * squares in an accent colour. Error correction 'Q' keeps it scannable.
 */
export function QrCode({ value, size = 520, accent = 'var(--tomato)' }: { value: string; size?: number; accent?: string }) {
  const { n, cells } = useMemo(() => {
    const qr = QR.create(value, { errorCorrectionLevel: 'Q' });
    const n = qr.modules.size;
    const cells: [number, number][] = [];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const inFinder = (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
        if (!inFinder && qr.modules.get(x, y)) cells.push([x, y]);
      }
    return { n, cells };
  }, [value]);
  const quiet = 2;
  const vb = n + quiet * 2;
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`} transform={`translate(${x + quiet} ${y + quiet})`}>
      <rect x={0.5} y={0.5} width={6} height={6} rx={1.6} fill="none" stroke="var(--ink)" strokeWidth={1} />
      <rect x={2} y={2} width={3} height={3} rx={0.8} fill={accent} stroke="var(--ink)" strokeWidth={0.35} />
    </g>
  );
  return (
    <svg viewBox={`0 0 ${vb} ${vb}`} width={size} height={size} role="img" aria-label={`QR code for ${value}`} data-qr-value={value}>
      <rect width={vb} height={vb} fill="#fff" />
      {cells.map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x + quiet + 0.5} cy={y + quiet + 0.5} r={0.46} fill="var(--ink)" />
      ))}
      {finder(0, 0)}
      {finder(n - 7, 0)}
      {finder(0, n - 7)}
    </svg>
  );
}
