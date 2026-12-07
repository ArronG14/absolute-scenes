import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import { colourById } from '../../shared/palette';
import type { ContestantPublic } from '../../shared/types';
import { spring } from '../design/motion';

/** TV contestant identity block: colour slab, name, status line, optional points pop. */
export function ContestantSlab({
  contestant,
  status,
  dimmed,
  points,
  highlight,
  children,
  width = 520,
}: {
  contestant: ContestantPublic;
  status?: ReactNode;
  dimmed?: boolean;
  points?: number;
  highlight?: boolean;
  children?: ReactNode;
  width?: number;
}) {
  const col = colourById(contestant.colour);
  return (
    <motion.div
      data-testid={`slab-${contestant.name}`}
      layout
      animate={{ y: highlight ? -18 : 0, opacity: dimmed ? 0.45 : 1, rotate: highlight ? -1.5 : 0 }}
      transition={spring.soft}
      style={{
        position: 'relative',
        width,
        background: col.hex,
        color: col.ink,
        border: 'var(--line-thick) solid var(--ink)',
        boxShadow: 'var(--drop-l)',
        padding: '18px 26px 20px',
        filter: dimmed ? 'grayscale(0.7)' : undefined,
      }}
    >
      <div className="display" style={{ fontSize: contestant.name.length > 11 ? 52 : 64, lineHeight: '64px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'uppercase' }}>
        {contestant.name}
      </div>
      {status && <div style={{ fontSize: 30, fontWeight: 700, marginTop: 6, minHeight: 40 }}>{status}</div>}
      {children}
      <AnimatePresence>
        {!!points && (
          <motion.div
            key="pts"
            data-testid={`points-${contestant.name}`}
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 8 }}
            exit={{ scale: 0 }}
            transition={spring.pop}
            className="display"
            style={{
              position: 'absolute',
              right: -30,
              top: -44,
              background: 'var(--sunflower)',
              color: 'var(--ink)',
              border: 'var(--line-thick) solid var(--ink)',
              borderRadius: '50%',
              width: 130,
              height: 130,
              display: 'grid',
              placeItems: 'center',
              fontSize: 56,
              boxShadow: 'var(--drop)',
            }}
          >
            +{points}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
