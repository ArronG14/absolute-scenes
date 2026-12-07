/**
 * Text outline built from shadows. Use more `steps` for very thick outlines
 * (≥ ~6px), where eight directions leave notches in concave curves. -webkit-text-stroke on the variable display
 * font shows its internal contour overlaps (e.g. on "4" and "L"), so use this.
 */
export const inkOutline = (w: number, color = '#1a1714', drop = 0, steps = 8) =>
  [
    ...Array.from({ length: steps }, (_, i) => (i * 360) / steps).map((deg) => {
      const r = (deg * Math.PI) / 180;
      return `${(Math.cos(r) * w).toFixed(1)}px ${(Math.sin(r) * w).toFixed(1)}px 0 ${color}`;
    }),
    ...(drop ? [`${drop}px ${drop}px 0 ${color}`] : []),
  ].join(', ');
