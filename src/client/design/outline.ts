/**
 * Text outline built from shadows. -webkit-text-stroke on the variable display
 * font shows its internal contour overlaps (e.g. on "4" and "L"), so use this.
 */
export const inkOutline = (w: number, color = '#1a1714', drop = 0) =>
  [
    ...[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
      const r = (deg * Math.PI) / 180;
      return `${(Math.cos(r) * w).toFixed(1)}px ${(Math.sin(r) * w).toFixed(1)}px 0 ${color}`;
    }),
    ...(drop ? [`${drop}px ${drop}px 0 ${color}`] : []),
  ].join(', ');
