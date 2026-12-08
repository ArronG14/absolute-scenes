import { useState } from 'react';
import { brand } from '../../config/brand';
import type { ShowClient } from '../net/client';

/** PIN entry for privileged devices (host phone and TV laptop). */
export function PinGate({ client, as, error }: { client: ShowClient; as: 'host' | 'tv'; error: string | null }) {
  const [pin, setPin] = useState('');
  return (
    <div className="page halftone" style={{ display: 'grid', placeItems: 'center', background: as === 'tv' ? 'var(--cobalt)' : 'var(--sunflower)' }}>
      <form
        className="card stack"
        style={{ width: 'min(420px, 100%)' }}
        onSubmit={(e) => {
          e.preventDefault();
          client.auth(pin.trim(), as);
        }}
      >
        <div className="label">{brand.shortName}</div>
        <h1 className="display" style={{ fontSize: 48, margin: 0 }}>
          {as === 'host' ? 'Host sign-in' : 'Connect the TV'}
        </h1>
        <p style={{ margin: 0 }}>Enter the host PIN shown in the server terminal.</p>
        <input
          className="field"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="Host PIN"
          placeholder="••••••"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          style={{ letterSpacing: '0.3em', textAlign: 'center', fontSize: 32 }}
          autoFocus
        />
        {error && <div className="error-text">{error}</div>}
        <button className="btn btn-primary btn-block btn-xl" type="submit" disabled={!pin.trim()}>
          {as === 'host' ? 'Open host panel' : 'Start TV display'}
        </button>
      </form>
    </div>
  );
}
