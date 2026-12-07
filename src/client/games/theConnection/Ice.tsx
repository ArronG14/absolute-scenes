import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { isFrozen, type Freeze } from '../../../engine/games/theConnection/engine';
import { play } from '../../design/sound';
import { EVIDENCE } from '../../design/themes';

/**
 * Game 05 signature effect. Frost creeps across whatever this overlays (a TV
 * nameplate or the phone buzzer) while the contestant is frozen. When the
 * freeze ends naturally (next clue or timer) the ice cracks and shatters; if
 * it disappears because the host pressed Undo it simply fades. Purely visual —
 * the server enforces eligibility. Reduced motion → plain static status.
 */
export function freezeLabel(f: Freeze | null | undefined, clues: number, now: number, short = false): string | null {
  if (!isFrozen(f, clues, now) || !f) return null;
  if (f.type === 'clue') return short ? 'Until next clue' : 'Frozen — until next clue';
  const secs = Math.max(1, Math.ceil((f.until - now) / 1000));
  return short ? `${secs}` : `Frozen — ${secs}`;
}

const CRYSTALS = (
  <svg viewBox="0 0 200 100" preserveAspectRatio="none" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }} aria-hidden>
    <g stroke="#fff" strokeWidth="1.2" fill="none" opacity="0.85" strokeLinecap="round">
      <path d="M0 0 L40 26 L58 22 M40 26 L44 48 M22 14 L18 34 M58 22 L84 30" />
      <path d="M200 0 L168 22 L150 16 M168 22 L160 46 M184 10 L196 32" />
      <path d="M0 100 L30 78 L52 84 M30 78 L26 58 M12 88 L4 70" />
      <path d="M200 100 L172 80 L150 86 M172 80 L178 60 M188 92 L198 74" />
      <path d="M90 0 L100 18 L118 12 M100 18 L96 34" />
      <path d="M110 100 L104 82 L86 88 M104 82 L112 66" />
    </g>
    <g fill="#fff" opacity="0.55">
      {[12, 40, 70, 120, 150, 182].map((x, i) => (
        <circle key={x} cx={x} cy={i % 2 ? 70 : 30} r={1.6} />
      ))}
    </g>
  </svg>
);

const SHARDS = [
  'polygon(0 0, 38% 0, 22% 45%)',
  'polygon(38% 0, 70% 0, 50% 40%, 22% 45%)',
  'polygon(70% 0, 100% 0, 100% 35%, 50% 40%)',
  'polygon(0 0, 22% 45%, 0 70%)',
  'polygon(22% 45%, 50% 40%, 60% 75%, 30% 100%, 0 100%, 0 70%)',
  'polygon(50% 40%, 100% 35%, 100% 70%, 60% 75%)',
  'polygon(60% 75%, 100% 70%, 100% 100%, 30% 100%)',
];

export function IceLayer({
  freeze,
  clues,
  now,
  round = false,
  label,
  sound = false,
  style,
  testId,
  overlay = 'solid',
}: {
  freeze: Freeze | null | undefined;
  clues: number;
  now: number;
  round?: boolean;
  label: string | null;
  sound?: boolean;
  style?: CSSProperties;
  testId?: string;
  /** 'veil' keeps whatever is underneath (e.g. the contestant's name) readable. */
  overlay?: 'solid' | 'veil';
}) {
  const frozen = isFrozen(freeze, clues, now);
  const reduce = useReducedMotion();
  const last = useRef<{ freeze: Freeze | null | undefined; frozen: boolean }>({ freeze, frozen });
  const [shatterKey, setShatterKey] = useState<number | null>(null);

  useEffect(() => {
    const prev = last.current;
    if (frozen && !prev.frozen && sound) play('freeze');
    if (!frozen && prev.frozen && prev.freeze) {
      const f = prev.freeze;
      const natural = f.type === 'timed' ? now >= f.until : clues >= f.untilClue;
      if (natural) {
        setShatterKey(now);
        if (sound) play('shatter');
        setTimeout(() => setShatterKey(null), 900);
      }
    }
    last.current = { freeze, frozen };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frozen, freeze?.at]);

  const radius = round ? '50%' : 0;
  return (
    <>
      <AnimatePresence>
        {frozen && (
          <motion.div
            key={freeze?.at ?? 0}
            data-testid={testId}
            data-frozen="true"
            initial={reduce ? { opacity: 0 } : { clipPath: 'circle(0% at 0% 0%)' }}
            animate={reduce ? { opacity: 1 } : { clipPath: 'circle(150% at 0% 0%)' }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            transition={{ duration: 0.9, ease: [0.3, 0.7, 0.2, 1] }}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 5,
              borderRadius: radius,
              overflow: 'hidden',
              background: overlay === 'veil' ? 'rgba(189,233,245,0.42)' : 'rgba(189,233,245,0.9)',
              boxShadow: 'inset 0 0 0 4px rgba(255,255,255,0.75)',
              display: 'grid',
              placeItems: overlay === 'veil' ? 'end start' : 'center',
              color: EVIDENCE.navy,
              pointerEvents: 'none',
              ...style,
            }}
          >
            {CRYSTALS}
            {label && (
              <span
                className="display"
                style={
                  overlay === 'veil'
                    ? { position: 'relative', textTransform: 'uppercase', lineHeight: 1, margin: '0 0 16px 22px', background: EVIDENCE.frost, color: EVIDENCE.navy, border: `3px solid ${EVIDENCE.navy}`, padding: '2px 12px 6px' }
                    : { position: 'relative', textTransform: 'uppercase', textAlign: 'center', lineHeight: 1, padding: '0 8px' }
                }
              >
                ❄ {label}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {shatterKey !== null && !reduce && (
        <div data-testid={testId ? `${testId}-shatter` : undefined} style={{ position: 'absolute', inset: 0, zIndex: 6, pointerEvents: 'none', borderRadius: radius }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }} aria-hidden>
            <motion.path d="M22 45 L50 40 L60 75 M50 40 L70 0 M22 45 L0 70 M60 75 L30 100 M50 40 L100 35" stroke="#fff" strokeWidth="1.5" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.15 }} />
          </svg>
          {SHARDS.map((clip, i) => {
            const angle = (i / SHARDS.length) * Math.PI * 2;
            return (
              <motion.div
                key={i}
                initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                animate={{ x: Math.cos(angle) * 70, y: Math.sin(angle) * 45 + 40, rotate: (i % 2 ? 1 : -1) * (30 + i * 10), scale: 0.6, opacity: 0 }}
                transition={{ delay: 0.15, duration: 0.65, ease: 'easeOut' }}
                style={{ position: 'absolute', inset: 0, clipPath: clip, background: 'rgba(189,233,245,0.95)', border: '2px solid #fff' }}
              />
            );
          })}
        </div>
      )}
    </>
  );
}
