import { useEffect, useState, type ReactNode } from 'react';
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


// ---------------------------------------------------------------- host workspace preferences (10 Dec)

const PREF = 'qb.host.pref.';
const prefListeners = new Map<string, Set<() => void>>();

/**
 * A host-only layout preference (section open/closed, dock position) remembered on THIS device across game
 * transitions, navigation and reloads. Pure presentation: it never touches the show state.
 */
export function usePref<T extends string | boolean>(key: string, initial: T): [T, (v: T) => void] {
  const read = (): T => {
    try {
      const raw = localStorage.getItem(PREF + key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  };
  const [value, setValue] = useState<T>(read);
  useEffect(() => {
    const on = () => setValue(read());
    const set = prefListeners.get(key) ?? new Set();
    set.add(on);
    prefListeners.set(key, set);
    return () => void set.delete(on);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (v: T) => {
    try {
      localStorage.setItem(PREF + key, JSON.stringify(v));
    } catch {
      /* private mode: still works for this page */
    }
    setValue(v);
    prefListeners.get(key)?.forEach((f) => f());
  };
  return [value, save];
}

/**
 * A collapsible host section. Collapsing only hides it: everything inside keeps working, and `badge` /
 * `attention` keep anything urgent visible on the header while it is closed.
 */
export function Fold({ id, title, defaultOpen, badge, attention = false, forceOpen = false, children, testid }: { id: string; title: ReactNode; defaultOpen: boolean; badge?: ReactNode; attention?: boolean; forceOpen?: boolean; children: ReactNode; testid?: string }) {
  const [saved, setOpen] = usePref<boolean>(`fold.${id}`, defaultOpen);
  // A decision only this section can take (e.g. a VAR verdict) opens it, without changing the saved preference.
  const open = saved || forceOpen;
  return (
    <section className={`fold ${open ? 'fold-open' : ''} ${attention ? 'fold-attention' : ''}`} data-testid={testid ?? `host-fold-${id}`} data-open={open ? 'yes' : 'no'}>
      <button type="button" className="fold-head" aria-expanded={open} data-testid={`host-fold-${id}-toggle`} onClick={() => setOpen(!open)}>
        <span className="fold-title">{title}</span>
        {badge !== undefined && badge !== null && badge !== false && <span className="fold-badge">{badge}</span>}
        <span className="fold-chev" aria-hidden>{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="fold-body">{children}</div>}
    </section>
  );
}
