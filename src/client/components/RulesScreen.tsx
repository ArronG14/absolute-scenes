import { motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { spring } from '../design/motion';
import { inkOutline } from '../design/outline';

/**
 * Reusable native TV rules screen (show-wide requirement: every game opens
 * with a short animated rules screen the host talks through at their own
 * pace). It is shown during the show's `gameIntro` phase, so it stays up until
 * the host taps Start game — it never starts gameplay or a timer itself.
 *
 * Give it the game's palette, a title and up to three steps, each with a
 * looping example `visual`. Loops are plain state/keyframe animations, so the
 * global MotionConfig reducedMotion="user" calms them automatically.
 */
/** "1" → "01", "6A" → "06A". */
export const padCode = (code: string) => code.replace(/^\d+/, (d) => d.padStart(2, '0'));

export interface RulesPalette {
  bg: string;
  text: string;
  /** Title fill (defaults to `text`); use a light colour on light backgrounds so the ink outline reads. */
  title?: string;
  accent: string;
  panel: string;
  panelText: string;
  ink: string;
}

export interface RulesStep {
  heading: string;
  body: ReactNode;
  visual: ReactNode;
}

export function RulesScreen({
  number,
  title,
  tagline,
  steps,
  footnote,
  palette: p,
  backdrop,
}: {
  number: string;
  title: ReactNode;
  tagline?: ReactNode;
  steps: RulesStep[];
  footnote?: ReactNode;
  palette: RulesPalette;
  backdrop?: ReactNode;
}) {
  const cols = steps.length;
  const width = cols === 3 ? 540 : cols === 2 ? 800 : 1200;
  return (
    <div data-testid="rules-screen" style={{ position: 'absolute', inset: 0, background: p.bg, color: p.text, overflow: 'hidden' }}>
      {backdrop}
      <div style={{ position: 'absolute', left: 110, top: 60, right: 110, display: 'flex', alignItems: 'flex-end', gap: 40 }}>
        <div>
          <div className="label" style={{ fontSize: 28, color: p.accent }}>Game {padCode(number)} · How to play</div>
          <motion.h1
            data-testid="game-intro-title"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring.soft}
            className="display"
            style={{ margin: '4px 0 0', fontSize: 150, lineHeight: 0.86, textTransform: 'uppercase', color: p.title ?? p.text, textShadow: inkOutline(5, p.ink, 12) }}
          >
            {title}
          </motion.h1>
        </div>
        {tagline && (
          <motion.div initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring.soft, delay: 0.3 }} className="serif" style={{ fontSize: 50, lineHeight: 1.05, marginLeft: 'auto', maxWidth: 640, textAlign: 'right', color: p.accent }}>
            {tagline}
          </motion.div>
        )}
      </div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 270, display: 'flex', gap: 45, justifyContent: 'center' }}>
        {steps.map((s, i) => (
          <motion.div
            key={s.heading}
            data-testid={`rules-step-${i + 1}`}
            initial={{ opacity: 0, y: 80, rotate: i % 2 ? 2 : -2 }}
            animate={{ opacity: 1, y: 0, rotate: i % 2 ? 0.8 : -0.8 }}
            transition={{ ...spring.soft, delay: 0.5 + i * 0.35 }}
            style={{ width, background: p.panel, color: p.panelText, border: `7px solid ${p.ink}`, boxShadow: `16px 16px 0 ${p.ink}`, display: 'flex', flexDirection: 'column' }}
          >
            <div style={{ height: 290, borderBottom: `7px solid ${p.ink}`, position: 'relative', overflow: 'hidden', background: p.bg }}>{s.visual}</div>
            <div style={{ padding: '20px 28px 26px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <span className="display" style={{ width: 64, height: 64, borderRadius: '50%', background: p.accent, color: p.ink, border: `5px solid ${p.ink}`, display: 'grid', placeItems: 'center', fontSize: 40, flex: 'none' }}>{i + 1}</span>
                <span className="display" style={{ fontSize: 50, textTransform: 'uppercase', lineHeight: 0.95 }}>{s.heading}</span>
              </div>
              <div style={{ fontSize: 29, fontWeight: 650, lineHeight: 1.22, marginTop: 12 }}>{s.body}</div>
            </div>
          </motion.div>
        ))}
      </div>
      {footnote && (
        <motion.div
          data-testid="rules-footnote"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring.soft, delay: 0.6 + cols * 0.35 }}
          style={{ position: 'absolute', left: 110, right: 110, bottom: 56, display: 'flex', alignItems: 'center', gap: 24, border: `6px solid ${p.ink}`, background: p.accent, color: p.ink, boxShadow: `10px 10px 0 ${p.ink}`, padding: '14px 28px', fontSize: 32, fontWeight: 700 }}
        >
          {footnote}
        </motion.div>
      )}
    </div>
  );
}

/** Steps through `frames` on a loop (for rules-screen examples). */
export function useLoop<T>(frames: readonly T[], ms: number): T {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % frames.length), ms);
    return () => clearInterval(t);
  }, [frames.length, ms]);
  return frames[i];
}
