/**
 * Shared timeline maths for the cinematic introductions (Alise, Keisha…). Each intro is a pure function of the
 * narration position `t` (seconds) read every frame from the ceremony's own clock.
 */
import { useEffect, useState, type CSSProperties } from 'react';

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** 0→1 progress of t through [a, b]. */
export const p = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeIn = (x: number) => x * x * x;
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const backOut = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
/** Fade in over `fin` from `a`, fade out over `fout` ending at `b`. */
export const win = (t: number, a: number, b: number, fin = 0.35, fout = 0.35) => Math.min(p(t, a, a + fin), 1 - p(t, b - fout, b));
export const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
/** A small decaying shake after an impact at `at` (px). */
export const shake = (t: number, at: number, amp = 10, len = 0.35) => {
  const k = t - at;
  if (k < 0 || k > len) return 0;
  return Math.sin(k * 80) * amp * (1 - k / len);
};
export const full: CSSProperties = { position: 'absolute', inset: 0 };

/** Reads the narration clock every animation frame. */
export function useFrameTime(getPos: () => number) {
  const [t, setT] = useState(getPos);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setT(getPos());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [getPos]);
  return t;
}
