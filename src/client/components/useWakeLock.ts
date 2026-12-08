import { useEffect } from 'react';

/**
 * Best-effort Screen Wake Lock (Phase 2.1). Works in secure contexts only —
 * the TV at http://localhost, not phones over plain http on the LAN, where
 * it silently does nothing (the TV reminder and host recovery cover that).
 * Re-acquired whenever the page becomes visible/focused again (browsers drop
 * the lock when a page is hidden); released on unmount. Errors are ignored.
 */
export function useWakeLock(enabled = true) {
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let disposed = false;
    const request = async () => {
      if (disposed || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch {
        /* denied, unsupported or insecure context — fine */
      }
    };
    const onVis = () => void request();
    void request();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    window.addEventListener('pageshow', onVis);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
      window.removeEventListener('pageshow', onVis);
      void lock?.release().catch(() => undefined);
    };
  }, [enabled]);
}
