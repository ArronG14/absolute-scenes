import { brand } from '../config/brand';
import { TvApp } from './tv/TvApp';
import { HostApp } from './host/HostApp';
import { PlayApp } from './play/PlayApp';
import { CheckApp } from './CheckApp';
import { ShowLogo } from './components/ShowLogo';

/** Tiny path router: each device opens its own URL. */
export function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/tv') return <TvApp />;
  if (path === '/host') return <HostApp />;
  if (path === '/play') return <PlayApp />;
  if (path === '/check') return <CheckApp />;
  return (
    <div className="page halftone" style={{ display: 'grid', placeItems: 'center' }}>
      <div className="stack" style={{ width: 'min(520px, 100%)' }}>
        <ShowLogo width={420} />
        <p className="serif" style={{ fontSize: 26, margin: 0 }}>{brand.edition}</p>
        <a className="btn btn-primary btn-block" href="/tv">TV display</a>
        <a className="btn btn-go btn-block" href="/host">Host panel</a>
        <a className="btn btn-block" href="/play">Join as contestant</a>
        <a className="btn btn-ghost btn-block" href="/check">Network check</a>
      </div>
    </div>
  );
}
