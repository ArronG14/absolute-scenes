import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

const DURATION = 1.9;

/**
 * Full-screen CORRECT / INCORRECT stamp. Presentation only: it plays once
 * when `eventKey` changes (and the event is recent), fades itself out with
 * keyframes, then unmounts. No exit animation, so two judgements in quick
 * succession can never overlap.
 */
export function JudgementOverlay({ eventKey, correct, active }: { eventKey: string | null; correct: boolean; active: boolean }) {
  const [shown, setShown] = useState<{ key: string; correct: boolean } | null>(null);
  useEffect(() => {
    if (!eventKey || !active) return;
    setShown({ key: eventKey, correct });
    const t = setTimeout(() => setShown((s) => (s?.key === eventKey ? null : s)), DURATION * 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventKey]);
  if (!shown) return null;
  const ok = shown.correct;
  return (
    <motion.div
      key={shown.key}
      data-testid={ok ? 'judgement-correct' : 'judgement-incorrect'}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: DURATION, times: [0, 0.06, 0.85, 1] }}
      style={{ position: 'absolute', inset: 0, zIndex: 50, display: 'grid', placeItems: 'center', background: 'rgba(26,23,20,0.35)', pointerEvents: 'none' }}
    >
      <motion.div
        initial={{ scale: 0.3, rotate: ok ? -14 : 10, y: 80 }}
        animate={{ scale: 1, rotate: ok ? -4 : 3, y: 0, x: ok ? 0 : [0, -26, 22, -14, 8, 0] }}
        transition={{ type: 'spring', stiffness: 520, damping: 16, x: { duration: 0.5, delay: 0.15 } }}
        className="display"
        style={{
          background: ok ? 'var(--correct)' : 'var(--incorrect)',
          color: '#fff',
          fontSize: ok ? 300 : 250,
          padding: '10px 70px 30px',
          border: '10px solid var(--ink)',
          boxShadow: '22px 22px 0 var(--ink)',
          textTransform: 'uppercase',
        }}
      >
        {ok ? 'Correct' : 'Incorrect'}
      </motion.div>
    </motion.div>
  );
}
