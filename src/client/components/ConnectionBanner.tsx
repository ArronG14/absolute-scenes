import type { ConnStatus } from '../net/client';

/** Unmissable but unobtrusive reconnecting notice. */
export function ConnectionBanner({ status, compact }: { status: ConnStatus; compact?: boolean }) {
  if (status === 'open') return null;
  return (
    <div
      role="status"
      data-testid="reconnecting"
      style={{
        position: 'fixed',
        left: '50%',
        top: compact ? 8 : 16,
        transform: 'translateX(-50%)',
        zIndex: 1000,
        background: 'var(--ink)',
        color: 'var(--sunflower)',
        border: 'var(--line) solid var(--sunflower)',
        padding: compact ? '6px 14px' : '10px 22px',
        fontWeight: 800,
        borderRadius: 999,
        whiteSpace: 'nowrap',
      }}
    >
      {status === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
    </div>
  );
}
