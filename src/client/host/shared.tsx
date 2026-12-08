import { useState, type ReactNode } from 'react';
import type { ShowAction } from '../../shared/protocol';
import type { ShowClient } from '../net/client';

/** Wraps an async action with in-flight state and error toast. Prevents double-taps. */
export function useAction(client: ShowClient) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** Resolves true when the server accepted the action. */
  const run = async (action: ShowAction): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    setErr(null);
    const r = await client.act(action);
    setBusy(false);
    if (!r.ok) setErr(r.reason);
    return r.ok;
  };
  return { run, busy, err, clear: () => setErr(null) };
}


export function ActionBar({ children, error }: { children: ReactNode; error?: string | null }) {
  if (!children && !error) return null;
  return (
    <div className="host-actions">
      {error && <div className="error-text" role="alert" data-testid="host-error">{error}</div>}
      {children}
    </div>
  );
}

