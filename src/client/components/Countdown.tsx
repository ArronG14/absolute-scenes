import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { play } from '../design/sound';
import { useServerNow, type ShowClient } from '../net/client';

export function secondsLeft(deadline: number | null, now: number): number {
  if (!deadline) return 0;
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

/** Oversized TV countdown: a chunky ring that drains, with a slamming number. */
export function BigCountdown({
  client,
  deadline,
  total,
  startsAt,
  size = 300,
  sound = false,
}: {
  client: ShowClient;
  deadline: number | null;
  total: number;
  startsAt?: number | null;
  size?: number;
  sound?: boolean;
}) {
  const now = useServerNow(client);
  const notStarted = startsAt != null && now < startsAt;
  const secs = notStarted ? total : secondsLeft(deadline, now);
  const frac = notStarted || !deadline ? 1 : Math.max(0, Math.min(1, (deadline - now) / (total * 1000)));
  const last = useRef(secs);
  useEffect(() => {
    if (sound && secs !== last.current && secs <= 5 && secs > 0 && !notStarted) play('tick');
    if (sound && secs === 0 && last.current > 0 && !notStarted) play('timeup');
    last.current = secs;
  }, [secs, sound, notStarted]);
  const r = 44;
  const c = 2 * Math.PI * r;
  const urgent = secs <= 5 && !notStarted;
  return (
    <div data-testid="countdown" data-seconds={secs} style={{ width: size, height: size, position: 'relative' }}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
        <circle cx="50" cy="50" r={r + 3} fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
        <circle
          cx="50"
          cy="50"
          r={r - 6}
          fill="none"
          stroke={urgent ? 'var(--tomato)' : 'var(--theme-accent-2)'}
          strokeWidth="12"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac) * ((r - 6) / r)}
          style={{ strokeDasharray: 2 * Math.PI * (r - 6), strokeDashoffset: 2 * Math.PI * (r - 6) * (1 - frac) }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
        <motion.span
          key={secs}
          initial={{ scale: 1.5, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 600, damping: 20 }}
          className="display"
          style={{ fontSize: size * 0.46, color: urgent ? 'var(--tomato)' : 'var(--ink)' }}
        >
          {secs}
        </motion.span>
      </div>
    </div>
  );
}

/** Compact countdown for phones. */
export function SmallCountdown({ client, deadline, startsAt }: { client: ShowClient; deadline: number | null; startsAt?: number | null }) {
  const now = useServerNow(client, 200);
  if (startsAt != null && now < startsAt) return null;
  const secs = secondsLeft(deadline, now);
  return (
    <span data-testid="phone-countdown" className="display" style={{ fontSize: 44, minWidth: 64, textAlign: 'right' }}>
      {secs}
      <span style={{ fontSize: 20 }}>s</span>
    </span>
  );
}
