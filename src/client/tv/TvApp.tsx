import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { brand } from '../../config/brand';
import type { TvView } from '../../shared/types';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { PinGate } from '../components/PinGate';
import { QrCode } from '../components/QrCode';
import { Circle, HalfCircle, Pill, Squiggle, Starburst } from '../components/Shapes';
import { Stage } from '../components/Stage';
import { useWakeLock } from '../components/useWakeLock';
import { Wordmark } from '../components/Wordmark';
import { audioReady, play, unlockAudio } from '../design/sound';
import { themeStyle } from '../design/themes';
import { CLIENT_GAMES } from '../games/registry';
import { useShowClient, type ShowClient } from '../net/client';
import { useMediaPreload } from '../media/clips';
import { TvSocialLayer } from './Overlays';
import { TvHouseRulesIntro, TvRoundEnd, TvTrailerScene, TvWelcome } from './ShowScenes';

export function TvApp() {
  const { client, status, role, view, error } = useShowClient('tv', 'qb.token.tv');
  useWakeLock(true);
  if (!view) return <ConnectionBanner status={status} />;
  if (role !== 'tv' || view.role !== 'tv') return <PinGate client={client} as="tv" error={error} />;
  const gameId = view.lineup[view.gameIndex]?.id;
  return (
    <>
      <Stage style={themeStyle(view.phase === 'game' || view.phase === 'gameIntro' ? gameId : null)}>
        <TvScene view={view} client={client} />
        {/* Whole-show takeovers sit above the scene, which stays mounted underneath (exact restore). */}
        <TvSocialLayer view={view} />
        <MediaPreloader client={client} media={view.media} />
        {view.mode === 'rehearsal' && (
          <div
            data-testid="tv-rehearsal-badge"
            className="display"
            style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', zIndex: 95, background: 'var(--sunflower)', color: 'var(--ink)', border: '5px solid var(--ink)', borderTop: 0, padding: '4px 28px 8px', fontSize: 34, textTransform: 'uppercase', letterSpacing: '0.04em' }}
          >
            Rehearsal — practice only
          </div>
        )}
      </Stage>
      <SoundPrompt />
      <ConnectionBanner status={status} />
    </>
  );
}

/** Decodes the current music game's files on the TV and reports readiness to the host. Renders nothing. */
function MediaPreloader({ client, media }: { client: ShowClient; media: string[] }) {
  useMediaPreload(client, media ?? []);
  return null;
}

/** Browsers block audio until a click. One click on the TV enables sound for the whole show. */
function SoundPrompt() {
  const [ready, setReady] = useState(audioReady());
  useEffect(() => {
    const t = setInterval(() => setReady(audioReady()), 1000);
    return () => clearInterval(t);
  }, []);
  if (ready) return null;
  return (
    <button
      className="btn btn-primary"
      data-testid="enable-sound"
      style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 999 }}
      onClick={() => {
        void unlockAudio().then(() => {
          setReady(audioReady());
          play('lock');
        });
        void document.documentElement.requestFullscreen?.().catch(() => undefined);
      }}
    >
      🔊 Enable sound &amp; fullscreen
    </button>
  );
}

function sceneKey(view: TvView): string {
  if (view.phase === 'game') {
    // Each game exposes a step key (cursor / number) so the TV wipes between questions.
    const g = view.game as { cursor?: number; number?: number; complete?: boolean } | null;
    return `game-${view.gameIndex}-${g?.cursor ?? g?.number ?? 0}-${g?.complete ? 'end' : ''}`;
  }
  if (view.phase === 'roundEnd') return `roundEnd-${view.gameIndex}-${view.social?.round?.stage === 'draw' ? 'draw' : 'main'}`;
  return `${view.phase}-${view.gameIndex}`;
}

/** Wipes between scenes with a sliding colour panel. */
export function SceneWipe({ sceneKey, children }: { sceneKey: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={sceneKey} style={{ position: 'absolute', inset: 0 }} initial="enter" animate="show" exit="exit">
        <motion.div
          style={{ position: 'absolute', inset: 0 }}
          variants={{ enter: { opacity: 0, scale: 1.02 }, show: { opacity: 1, scale: 1, transition: { delay: 0.18, duration: 0.25 } }, exit: { opacity: 0, transition: { duration: 0.15 } } }}
        >
          {children}
        </motion.div>
        <motion.div
          aria-hidden
          style={{ position: 'absolute', inset: 0, background: 'var(--theme-accent)', zIndex: 80, borderLeft: '12px solid var(--ink)', borderRight: '12px solid var(--ink)' }}
          variants={{ enter: { x: '-105%' }, show: { x: '105%', transition: { duration: 0.5, ease: [0.7, 0, 0.3, 1] } }, exit: { x: '105%' } }}
        />
      </motion.div>
    </AnimatePresence>
  );
}

function TvScene({ view, client }: { view: TvView; client: ShowClient }) {
  const entry = view.lineup[view.gameIndex];
  let scene: ReactNode;
  switch (view.phase) {
    case 'lobby':
      scene = <TvLobby view={view} />;
      break;
    case 'trailer':
      scene = <TvTrailerScene view={view} placeholder={<TvTrailer />} />;
      break;
    case 'welcome':
      scene = <TvWelcome view={view} />;
      break;
    case 'houseRulesIntro':
      scene = <TvHouseRulesIntro view={view} />;
      break;
    case 'roundEnd':
      scene = <TvRoundEnd view={view} client={client} />;
      break;
    case 'gameIntro': {
      const Intro = (entry && CLIENT_GAMES[entry.id]?.Intro) || TvGameIntro;
      scene = <Intro number={entry?.code ?? String(view.gameIndex + 1)} title={entry?.title ?? ''} />;
      break;
    }
    case 'game': {
      const mod = entry && CLIENT_GAMES[entry.id];
      scene = mod ? <mod.Tv view={view} client={client} /> : null;
      break;
    }
    case 'transition':
      scene = <TvTransition view={view} />;
      break;
  }
  return <SceneWipe sceneKey={sceneKey(view)}>{scene}</SceneWipe>;
}

export function joinUrl(view: { lanAddresses: string[]; sessionId: string }): string {
  const isLocal = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
  const host = isLocal ? (view.lanAddresses[0] ?? location.hostname) : location.hostname;
  const port = location.port ? `:${location.port}` : '';
  return `${location.protocol}//${host}${port}/play?s=${view.sessionId}`;
}

function TvLobby({ view }: { view: TvView }) {
  const url = joinUrl(view);
  const noLan = !view.lanAddresses.length;
  return (
    <div className="halftone" style={{ position: 'absolute', inset: 0 }}>
      <Circle size={520} fill="var(--cobalt)" style={{ position: 'absolute', left: -170, bottom: -190 }} />
      <Starburst size={260} fill="var(--sunflower)" style={{ position: 'absolute', right: 70, top: 40 }} />
      <HalfCircle size={300} fill="var(--mint)" style={{ position: 'absolute', right: 380, bottom: -2 }} />
      <Squiggle width={360} color="var(--tomato)" style={{ position: 'absolute', left: 120, top: 90 }} />

      <motion.div
        initial={{ rotate: -10, y: 60, opacity: 0 }}
        animate={{ rotate: -3, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 16 }}
        style={{
          position: 'absolute',
          left: 700,
          top: 150,
          background: '#fff',
          border: '8px solid var(--ink)',
          boxShadow: '22px 22px 0 var(--ink)',
          padding: 30,
        }}
      >
        <div
          className="display"
          style={{
            position: 'absolute',
            top: -58,
            left: 40,
            right: 40,
            textAlign: 'center',
            background: 'var(--sunflower)',
            border: '6px solid var(--ink)',
            fontSize: 64,
            padding: '6px 0 10px',
            textTransform: 'uppercase',
            transform: 'rotate(2deg)',
          }}
        >
          {brand.joinPrompt}
        </div>
        <div data-testid="join-qr">
          <QrCode value={url} size={560} />
        </div>
      </motion.div>

      <div style={{ position: 'absolute', left: 120, top: 190, width: 500 }}>
        <div className="display" style={{ fontSize: 40, textTransform: 'uppercase', fontStretch: '90%' }}>{brand.showName}</div>
        <div className="serif" style={{ fontSize: 46, lineHeight: 1.1, marginTop: 8 }}>{brand.edition}</div>
      </div>
      <div
        data-testid="join-url"
        style={{ position: 'absolute', left: 700, top: 940, width: 636, textAlign: 'center', fontSize: 28, fontWeight: 700, color: noLan ? 'var(--incorrect)' : 'var(--ink-soft)' }}
      >
        {noLan ? '⚠ No Wi-Fi address found — check the laptop network' : url.replace(/^https?:\/\//, '')}
      </div>
    </div>
  );
}

function TvTrailer() {
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'var(--cobalt)', overflow: 'hidden' }} className="halftone">
      <motion.div
        initial={{ scale: 3, rotate: -20, opacity: 0 }}
        animate={{ scale: 1, rotate: -4, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 120, damping: 14 }}
        style={{ position: 'absolute', left: 160, top: 250 }}
      >
        <Wordmark size={230} color="var(--cream)" shadow="var(--ink)" />
      </motion.div>
      <motion.div
        initial={{ x: 900 }}
        animate={{ x: 0 }}
        transition={{ delay: 0.6, type: 'spring', stiffness: 140, damping: 18 }}
        style={{ position: 'absolute', right: 120, bottom: 120 }}
      >
        <Pill bg="var(--sunflower)" color="var(--ink)" style={{ fontSize: 44, padding: '8px 30px', borderWidth: 6 }}>
          {brand.edition}
        </Pill>
      </motion.div>
      <motion.div
        animate={{ rotate: [0, 360] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
        style={{ position: 'absolute', right: 140, top: 80 }}
      >
        <Starburst size={240} fill="var(--tomato)" />
      </motion.div>
      <div data-testid="trailer-placeholder" style={{ position: 'absolute', left: 60, top: 50, fontWeight: 800, fontSize: 28, color: 'var(--cream)', border: '3px dashed var(--cream)', padding: '8px 18px' }}>
        TRAILER PLACEHOLDER — final trailer to be supplied
      </div>
    </div>
  );
}

function TvGameIntro({ number, title }: { number: string; title: string }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'var(--theme-accent)' }} className="halftone">
      <motion.div
        initial={{ y: 400, rotate: 8 }}
        animate={{ y: 0, rotate: -6 }}
        transition={{ type: 'spring', stiffness: 160, damping: 15 }}
        className="display"
        style={{ position: 'absolute', left: 60, top: 0, fontSize: 760, color: 'var(--theme-bg)', WebkitTextStroke: '12px var(--ink)', lineHeight: 1 }}
      >
        {String(number).padStart(2, '0')}
      </motion.div>
      <div style={{ position: 'absolute', left: 820, top: 230, right: 100 }}>
        <div className="label" style={{ fontSize: 34, color: 'var(--ink)' }}>Game {number}</div>
        <motion.h1
          data-testid="game-intro-title"
          initial={{ x: 200, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.25, type: 'spring', stiffness: 200, damping: 20 }}
          className="display"
          style={{ fontSize: 150, margin: '10px 0 40px', textTransform: 'uppercase' }}
        >
          {title}
        </motion.h1>
        <div style={{ background: 'var(--paper)', border: '6px solid var(--ink)', boxShadow: 'var(--drop-l)', padding: '24px 32px', fontSize: 34, fontWeight: 600, maxWidth: 860 }}>
          Rules / mini-trailer placeholder
        </div>
      </div>
    </div>
  );
}

function TvTransition({ view }: { view: TvView }) {
  const next = view.lineup[view.gameIndex];
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'var(--ink)', color: 'var(--cream)' }}>
      <Circle size={700} fill="var(--tomato)" style={{ position: 'absolute', right: -200, top: -200 }} />
      <div style={{ position: 'absolute', left: 120, top: 300, right: 560 }}>
        <div className="serif" style={{ fontSize: 72 }}>{next ? 'Next up…' : 'That’s all, folks'}</div>
        {next && (
          <>
            <div className="label" style={{ fontSize: 34, color: 'var(--sunflower)', marginTop: 30 }}>Game {next.code}</div>
            <h1 data-testid="next-game-title" className="display" style={{ fontSize: 160, margin: '10px 0', textTransform: 'uppercase' }}>
              {next.title}
            </h1>
            {!next.implemented && (
              <div data-testid="transition-placeholder" style={{ fontSize: 32, border: '3px dashed var(--cream)', display: 'inline-block', padding: '8px 20px', marginTop: 20 }}>
                TRANSITION PLACEHOLDER — game coming soon
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
