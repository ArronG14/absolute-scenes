import { useState, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { brand } from '../../config/brand';
import { SHOW_CONFIG } from '../../config/show';
import { CONTESTANT_COLOURS, colourById } from '../../shared/palette';
import type { GuestView, PlayerView } from '../../shared/types';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { useWakeLock } from '../components/useWakeLock';
import { CLIENT_GAMES } from '../games/registry';
import { useShowClient, type ShowClient } from '../net/client';
import './play.css';
import { PrivilegeCard, RoundEndPhone, RulesButton, RulesSheet, Shield } from './SocialPhone';

export function PlayApp() {
  const { client, status, view, error } = useShowClient('play', 'qb.token.player');
  useWakeLock(true);
  if (!view) return <ConnectionBanner status={status} />;
  if (view.role === 'player') {
    return (
      <>
        <ConnectionBanner status={status} compact />
        <PlayerShell view={view} client={client} />
      </>
    );
  }
  if (view.role !== 'guest') return null;
  return (
    <>
      <ConnectionBanner status={status} compact />
      <Join view={view} client={client} error={error} />
    </>
  );
}

function urlSession(): string | null {
  return new URLSearchParams(location.search).get('s');
}

function Join({ view, client, error }: { view: GuestView; client: ShowClient; error: string | null }) {
  const [name, setName] = useState('');
  const [colour, setColour] = useState<string | null>(null);
  // Phones opened from the live QR still carry the live code in their URL; rehearsal uses its own session.
  const sessionId = view.mode === 'rehearsal' ? view.sessionId : (urlSession() ?? view.sessionId);
  const released = view.contestants.filter((c) => c.seatReleased);
  const takenNow = colour && view.takenColours.includes(colour);

  if (!view.joinOpen) {
    return (
      <div className="page halftone play-guest">
        <div className="card stack">
          <div className="label">{brand.showName}</div>
          {released.length ? (
            <>
              <h1 className="display" style={{ fontSize: 40, margin: 0 }}>Rejoin the show</h1>
              <p style={{ margin: 0 }}>Tap your name to carry on from this phone.</p>
              {released.map((c) => (
                <button
                  key={c.id}
                  className="btn btn-block btn-xl"
                  style={{ background: colourById(c.colour).hex, color: colourById(c.colour).ink }}
                  onClick={() => client.claim(sessionId, c.id)}
                >
                  I'm {c.name}
                </button>
              ))}
            </>
          ) : (
            <>
              <h1 className="display" style={{ fontSize: 40, margin: 0 }}>{view.phase === 'lobby' ? 'All seats taken' : 'Show in progress'}</h1>
              <p style={{ margin: 0 }}>
                {view.phase === 'lobby'
                  ? `All ${view.contestantCount} contestant places are filled.`
                  : 'If this is your seat, ask the host to release it so you can rejoin from this phone.'}
              </p>
            </>
          )}
          {error && <div className="error-text">{error}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="page halftone play-guest">
      {view.mode === 'rehearsal' && <div className="rehearsal-chip" data-testid="play-rehearsal">🎭 Rehearsal — practice only. Any live-show seat is kept safe.</div>}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && colour) client.join(sessionId, name, colour);
        }}
      >
        <div>
          <div className="display" style={{ fontSize: 38, lineHeight: 0.9, textTransform: 'uppercase' }}>{brand.showName}</div>
          <div className="serif" style={{ fontSize: 22 }}>{brand.edition}</div>
        </div>
        <label className="stack" style={{ display: 'block' }}>
          <span className="label">Your name</span>
          <input
            className="field"
            data-testid="join-name"
            value={name}
            maxLength={SHOW_CONFIG.maxNameLength}
            autoComplete="nickname"
            autoCapitalize="words"
            enterKeyHint="next"
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sam"
          />
        </label>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="label" style={{ marginBottom: 8 }}>Pick your colour</legend>
          <div className="swatches">
            {CONTESTANT_COLOURS.map((c) => {
              const taken = view.takenColours.includes(c.id);
              return (
                <button
                  type="button"
                  key={c.id}
                  data-testid={`colour-${c.id}`}
                  className="swatch"
                  aria-pressed={colour === c.id}
                  aria-label={`${c.name}${taken ? ' (taken)' : ''}`}
                  disabled={taken}
                  style={{ background: c.hex, color: c.ink } as CSSProperties}
                  onClick={() => setColour(c.id)}
                >
                  {taken ? '✗' : colour === c.id ? '✓' : ''}
                  <span className="swatch-name">{c.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        {takenNow && <div className="error-text">Someone just took that colour — pick another.</div>}
        {error && <div className="error-text" data-testid="join-error">{error}</div>}
        <button className="btn btn-primary btn-block btn-xl" data-testid="join-submit" type="submit" disabled={!name.trim() || !colour || !!takenNow}>
          I'm in!
        </button>
      </form>
    </div>
  );
}

function PlayerShell({ view, client }: { view: PlayerView; client: ShowClient }) {
  const col = colourById(view.me.colour);
  const [rulesOpen, setRulesOpen] = useState(false);
  const entry = view.lineup[view.gameIndex];
  let content: ReactNode;
  switch (view.phase) {
    case 'lobby':
      content = <Waiting big="You're in!" small="Waiting for the host to start the show." />;
      break;
    case 'trailer':
      content = <Waiting big="Eyes on the telly" small="The show is about to begin…" />;
      break;
    case 'welcome':
      content = <Waiting big="Welcome!" small="Watch out for the Headmaster…" />;
      break;
    case 'houseRulesIntro':
      content = <Waiting big="House Rules" small="Tap RULES at the top any time to check them." />;
      break;
    case 'roundEnd':
      content = <RoundEndPhone view={view} />;
      break;
    case 'gameIntro':
      content = <Waiting big={`Game ${entry?.code ?? view.gameIndex + 1}`} small={entry?.title ?? ''} />;
      break;
    case 'game': {
      const mod = entry && CLIENT_GAMES[entry.id];
      content = mod ? <mod.Play view={view} client={client} /> : null;
      break;
    }
    case 'transition':
      content = <Waiting big="Breather" small="The next game is on its way." />;
      break;
  }
  return (
    <div className="play" data-testid="player-shell" style={{ ['--me' as string]: col.hex, ['--me-ink' as string]: col.ink } as CSSProperties}>
      <header className="play-header">
        <span className="play-name" data-testid="player-name">{view.me.name}</span>
        <Shield count={view.social?.immunity ?? 0} />
        <RulesButton view={view} onOpen={() => setRulesOpen(!rulesOpen)} />
        <span className="tag">{view.mode === 'rehearsal' ? '🎭 Rehearsal' : brand.showName}</span>
      </header>
      {/* The sheet floats over the game; the game screen stays mounted (no lost lock-ins or buzzes). */}
      {rulesOpen && <RulesSheet view={view} onClose={() => setRulesOpen(false)} />}
      {view.social?.paused && view.phase === 'game' && <div className="paused-strip" data-testid="player-paused">⏸ Paused — hang tight</div>}
      <div className="play-body">
        <PrivilegeCard view={view} client={client} />
        {content}
      </div>
    </div>
  );
}

export function Waiting({ big, small }: { big: string; small?: string }) {
  return (
    <motion.div className="play-waiting" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} data-testid="player-waiting">
      <div className="display" style={{ fontSize: 54, textTransform: 'uppercase' }}>{big}</div>
      {small && <p style={{ fontSize: 20, fontWeight: 650, margin: '10px 0 0' }}>{small}</p>}
    </motion.div>
  );
}
