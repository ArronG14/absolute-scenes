import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import type { TvView } from '../../shared/types';
import { preloadShowAudio } from '../audio/showAudio';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { PinGate } from '../components/PinGate';
import { Stage } from '../components/Stage';
import { useWakeLock } from '../components/useWakeLock';
import { audioReady, play, unlockAudio } from '../design/sound';
import { themeStyle } from '../design/themes';
import { CLIENT_GAMES } from '../games/registry';
import { useShowClient, type ShowClient } from '../net/client';
import { useMediaPreload } from '../media/clips';
import { TvAudioDirector } from './AudioDirector';
import { TvAwards } from './Awards';
import { TvCredits, TvFinale } from './Finale';
import { TvGameIntro, TvHouseRulesIntro } from './GameIntro';
import { TvActTitle, TvHeadmasterIntro, TvHostEntrance, TvLobby, TvTrailer, TvTransition } from './Opening';
import { TvCeremony } from './Ceremony';
import { TvSocialLayer } from './Overlays';
import { ChaosBanners, FreedomToasts, TvWheel } from './Chaos';
import { TvRoundEnd } from './RoundEnd';
import { Declassified, PlantedProp, PracticeBadge, PracticeScene } from './Secret';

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
        <ChaosBanners view={view} client={client} />
        <FreedomToasts view={view} />
        <TvSocialLayer view={view} client={client} />
        <PracticeBadge view={view} />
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
      <TvAudioDirector view={view} client={client} />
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

/** Browsers block audio until a click. One click on the TV enables sound for the whole show (and decodes the cue library). */
function SoundPrompt() {
  const [ready, setReady] = useState(audioReady());
  useEffect(() => {
    if (ready) preloadShowAudio();
    const t = setInterval(() => setReady(audioReady()), 1000);
    return () => clearInterval(t);
  }, [ready]);
  if (ready) return null;
  return (
    <button
      className="btn btn-primary"
      data-testid="enable-sound"
      style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 999 }}
      onClick={() => {
        void unlockAudio().then(() => {
          setReady(audioReady());
          preloadShowAudio();
          play('lock');
        });
        void document.documentElement.requestFullscreen?.().catch(() => undefined);
      }}
    >
      🔊 Enable sound &amp; fullscreen
    </button>
  );
}

/** Where each planted detail sits — corners the compositions leave free (checked on screenshots). */
export function plantedPlacement(scene: string): React.CSSProperties {
  if (scene === 'opening:welcome') return { right: 70, bottom: 70 };
  if (scene === 'opening:headmaster') return { right: 120, bottom: 70 };
  if (scene === 'opening:houseRules') return { right: 60, bottom: 50 };
  if (scene === 'opening:wheel') return { left: 60, bottom: 60 };
  if (scene.startsWith('title:')) return { right: 80, bottom: 70 };
  if (scene.startsWith('demo:')) return { right: 60, top: 40 };
  return { left: 50, bottom: 50 }; // ready:
}

function plantedScene(view: TvView): { scene: string; style: React.CSSProperties } | null {
  const id = view.lineup[view.gameIndex]?.id ?? '';
  const at = (scene: string) => ({ scene, style: plantedPlacement(scene) });
  switch (view.phase) {
    case 'hostEntrance':
      return at('opening:welcome');
    case 'headmaster':
      return at('opening:headmaster');
    case 'houseRulesIntro':
      return at('opening:houseRules');
    case 'wheel': {
      const w = view.social?.chaos.wheel;
      return w && w.first && (w.stage === 'intro' || w.stage === 'demos') ? at('opening:wheel') : null;
    }
    case 'gameIntro': {
      const st = view.production.gameIntro?.stage;
      return st === 'title' || st === 'demo' || st === 'ready' ? at(`${st}:${id}`) : null;
    }
  }
  return null;
}

/** Evidence recorded by the server when the scene counted (memory.sceneData) — Correction 03. */
export interface Evidence {
  scene: string;
  at: number;
  gameIndex: number;
  demoStep: number;
  rules: TvView['social']['rules'];
}

/**
 * Correction 03 — IT WAS RIGHT THERE…: the original scene rebuilt with the SAME components and the state recorded
 * when it was on the TV (old timestamps, so it renders settled and silent), plus its planted detail in the same spot.
 */
export function EvidenceScene({ evidence, view, client }: { evidence: Evidence; view: TvView; client: ShowClient }) {
  const old = evidence.at;
  const [kind, gameId] = evidence.scene.split(':');
  let v: TvView = { ...view, serverNow: view.serverNow, social: { ...view.social, overlay: null, rules: evidence.rules }, production: { ...view.production, phaseAt: old, hostEntranceAt: old } };
  let scene: ReactNode = null;
  if (evidence.scene === 'opening:welcome') scene = <TvHostEntrance view={{ ...v, phase: 'hostEntrance' }} client={client} />;
  else if (evidence.scene === 'opening:headmaster') scene = <TvHeadmasterIntro view={{ ...v, phase: 'headmaster' }} />;
  else if (evidence.scene === 'opening:houseRules') scene = <TvHouseRulesIntro view={{ ...v, phase: 'houseRulesIntro' }} />;
  else if (evidence.scene === 'opening:wheel') {
    v = { ...v, phase: 'wheel', social: { ...v.social, chaos: { ...v.social.chaos, wheel: { gameIndex: evidence.gameIndex, stage: 'intro', at: old, first: true, spun: [], demo: null, spunAt: {} } } } };
    scene = <TvWheel view={v} />;
  } else {
    const stage = kind as 'title' | 'demo' | 'ready';
    v = { ...v, phase: 'gameIntro', gameIndex: evidence.gameIndex, production: { ...v.production, gameIntro: { stage, at: old, demoStep: evidence.demoStep, demoAt: old } } };
    scene = <div style={{ position: 'absolute', inset: 0, ...themeStyle(gameId) }}><TvGameIntro view={v} /></div>;
  }
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }} data-testid="tv-evidence-scene" data-scene={evidence.scene}>
      {scene}
      <PlantedProp scene={evidence.scene} style={plantedPlacement(evidence.scene)} />
    </div>
  );
}

function sceneKey(view: TvView): string {
  const p = view.production;
  switch (view.phase) {
    case 'game': {
      // Each game exposes a step key (cursor / number) so the TV wipes between questions.
      const g = view.game as { cursor?: number; number?: number; complete?: boolean } | null;
      return `game-${view.gameIndex}-${g?.cursor ?? g?.number ?? 0}-${g?.complete ? 'end' : ''}`;
    }
    case 'roundEnd': {
      const st = view.social?.round?.stage;
      return `roundEnd-${view.gameIndex}-${st === 'draw' ? 'draw' : st === 'holding' ? 'hold' : 'main'}`;
    }
    case 'contestantIntros':
      // One continuous scene: the ceremony handles its own blackouts between people.
      return 'ceremony';
    case 'gameIntro':
      return `gameIntro-${view.gameIndex}-${p.gameIntro?.stage}`;
    case 'awards':
      return `awards-${p.awards?.index ?? 0}`;
    case 'finale':
      return `finale-${p.finale?.step}`;
    case 'lobby':
      return `lobby-${p.allRegistered ? 'ready' : 'reg'}`;
    case 'hostEntrance':
      return 'hostEntrance';
    case 'declassified':
      return `declassified-${p.declassified?.step ?? 0}`;
    default:
      return `${view.phase}-${view.gameIndex}`;
  }
}

/** Wipes between scenes with a sliding colour panel. */
export function SceneWipe({ sceneKey, children, plain = false }: { sceneKey: string; children: ReactNode; plain?: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={sceneKey} style={{ position: 'absolute', inset: 0 }} initial="enter" animate="show" exit="exit">
        <motion.div
          style={{ position: 'absolute', inset: 0 }}
          variants={{ enter: { opacity: 0, scale: 1.02 }, show: { opacity: 1, scale: 1, transition: { delay: plain ? 0 : 0.18, duration: plain ? 0 : 0.25 } }, exit: { opacity: 0, transition: { duration: plain ? 0 : 0.15 } } }}
        >
          {children}
        </motion.div>
        {!plain && (
          <motion.div
            aria-hidden
            style={{ position: 'absolute', inset: 0, background: 'var(--theme-accent)', zIndex: 80, borderLeft: '12px solid var(--ink)', borderRight: '12px solid var(--ink)' }}
            variants={{ enter: { x: '-105%' }, show: { x: '105%', transition: { duration: 0.5, ease: [0.7, 0, 0.3, 1] } }, exit: { x: '105%' } }}
          />
        )}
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
      scene = <TvTrailer view={view} client={client} />;
      break;
    case 'hostEntrance':
      scene = <TvHostEntrance view={view} client={client} />;
      break;
    case 'contestantIntros':
      scene = <TvCeremony view={view} client={client} />;
      break;
    case 'headmaster':
      scene = <TvHeadmasterIntro view={view} />;
      break;
    case 'actTitle':
      scene = <TvActTitle view={view} />;
      break;
    case 'gameIntro':
      scene = <TvGameIntro view={view} />;
      break;
    case 'houseRulesIntro':
      scene = <TvHouseRulesIntro view={view} />;
      break;
    case 'roundEnd':
      scene = <TvRoundEnd view={view} client={client} />;
      break;
    case 'game': {
      const mod = entry && CLIENT_GAMES[entry.id];
      scene = mod ? <mod.Tv view={view} client={client} /> : null;
      break;
    }
    case 'transition':
      scene = <TvTransition view={view} />;
      break;
    case 'awards':
      scene = <TvAwards view={view} client={client} />;
      break;
    case 'finale':
      scene = <TvFinale view={view} client={client} />;
      break;
    case 'credits':
      scene = <TvCredits view={view} client={client} />;
      break;
    case 'wheel':
      scene = <TvWheel view={view} />;
      break;
    case 'declassified':
      scene = <Declassified view={view} />;
      break;
    case 'practice':
      scene = <PracticeScene view={view} />;
      break;
  }
  // Phase 3.3: the small production details "Were You Paying Attention?" asks about (same scene keys as the server).
  const planted = plantedScene(view);
  // The finale's own cuts (blackout, the champion) must be instantaneous — no colour wipe.
  return (
    <SceneWipe sceneKey={sceneKey(view)} plain={view.phase === 'finale' || view.phase === 'trailer' || view.phase === 'contestantIntros'}>
      {scene}
      {planted && <PlantedProp scene={planted.scene} style={planted.style} />}
    </SceneWipe>
  );
}
