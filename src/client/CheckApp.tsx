import { useEffect, useState } from 'react';
import { brand } from '../config/brand';
import { useShowClient } from './net/client';

/**
 * Network check: open on each phone before the show. Proves the phone can
 * reach the laptop over this Wi-Fi (some guest networks block device-to-device
 * traffic) and measures round-trip latency. The host sees it under Devices.
 */
export function CheckApp() {
  const { status, rtt } = useShowClient('check', 'qb.token.check');
  const [samples, setSamples] = useState<number[]>([]);
  const [http, setHttp] = useState<'pending' | 'ok' | 'fail'>('pending');
  useEffect(() => {
    if (rtt != null) setSamples((s) => [...s.slice(-19), rtt]);
  }, [rtt]);
  useEffect(() => {
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => setHttp(r.ok ? 'ok' : 'fail'))
      .catch(() => setHttp('fail'));
  }, []);
  const avg = samples.length ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : null;
  const worst = samples.length ? Math.max(...samples) : null;
  const ok = status === 'open' && http === 'ok';
  const verdict = !ok ? 'Not connected yet' : avg != null && avg < 150 ? 'All good — ready to play' : avg != null ? 'Connected, but slow' : 'Measuring…';
  return (
    <div className="page halftone" style={{ background: ok ? 'var(--mint)' : 'var(--sunflower)', display: 'grid', placeItems: 'center' }}>
      <div className="card stack" style={{ width: 'min(440px, 100%)' }} data-testid="network-check">
        <div className="label">{brand.abbreviation} · Network check</div>
        <h1 className="display" style={{ fontSize: 44, margin: 0 }} data-testid="check-verdict">{verdict}</h1>
        <ul style={{ margin: 0, paddingLeft: 20, fontWeight: 700, lineHeight: 1.7 }}>
          <li>Page loaded from laptop: {http === 'ok' ? '✓' : http === 'fail' ? '✗' : '…'}</li>
          <li>Live connection: {status === 'open' ? '✓' : '… ' + status}</li>
          <li>Latency: {avg != null ? `${avg} ms average, ${worst} ms worst (${samples.length} pings)` : '…'}</li>
        </ul>
        <p style={{ margin: 0, fontSize: 15 }}>
          If this page won't load at all, the phone and laptop can't see each other: make sure both are on the same Wi-Fi (not a guest network with “client isolation”), or use a phone hotspot / travel router.
        </p>
      </div>
    </div>
  );
}
