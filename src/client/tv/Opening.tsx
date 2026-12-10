/**
 * Opening ceremony and between-game TV scenes (Phase 2 §2–3): registration
 * lobby, the opening trailer, the host entrance, contestant introductions,
 * the Headmaster chalkboard, act title cards and "next up" transitions.
 * Each is host-paced; internal animation runs from server timestamps.
 */
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { brand } from '../../config/brand';
import type { TvView } from '../../shared/types';
import { masterLevel, playCue } from '../audio/showAudio';
import { Particles } from '../components/Particles';
import { ShowLogo } from '../components/ShowLogo';
import { QrCode } from '../components/QrCode';
import { padCode } from '../components/RulesScreen';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { type ShowClient } from '../net/client';
import { mediaUrl } from '../media/clips';
import { useShowCue } from './AudioDirector';
import { Big, Bulbs, COBALT, CREAM, GOLD, Halftone, INK, NamePlate, PINK, RED, Spotlights, Stamp, Sunburst, YELLOW, full } from './kit';

export function joinUrl(view: { lanAddresses: string[]; sessionId: string; httpsPort?: number | null }): string {
  const isLocal = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
  const host = isLocal ? (view.lanAddresses[0] ?? location.hostname) : location.hostname;
  // Phase 3.1: phones join over HTTPS only while an enabled game needs it (Back Chat microphones); the server
  // sends httpsPort only then (lineup.ts → needsSecureContext). Otherwise the QR stays on plain http.
  if (view.httpsPort) return `https://${host}:${view.httpsPort}/play?s=${view.sessionId}`;
  const port = location.port ? `:${location.port}` : '';
  return `${location.protocol}//${host}${port}/play?s=${view.sessionId}`;
}

/** Plays a cue when a counter goes up while this screen is showing (not on first mount for counters > 1). */
function useCueOnIncrease(n: number, cue: string) {
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (last.current !== null && n > last.current) playCue(cue);
    else if (last.current === null && cue === 'slam') playCue(cue);
    last.current = n;
  }, [n, cue]);
}

// ---------------------------------------------------------------- lobby

export function TvLobby({ view }: { view: TvView }) {
  const p = view.production;
  const regCount = p.roster.filter((r) => r.registered).length;
  useCueOnIncrease(regCount, 'registered');
  // Phase 3.3: the lobby holds until everyone is READY (briefing read); the TV only knows joining / getting ready / ready.
  const allReady = p.allRegistered && Object.values(p.readiness ?? {}).every((x) => x === 'ready');
  if (allReady) return <AllRegistered view={view} />;
  const url = joinUrl(view);
  const noLan = !view.lanAddresses.length;
  return (
    <div style={{ ...full, background: COBALT }} data-testid="tv-lobby">
      <Sunburst colour="rgba(255,255,255,0.07)" speed={90} />
      <Halftone colour="rgba(0,0,0,0.14)" />
      <Bulbs n={34} style={{ left: 0, top: 18 }} />
      <Bulbs n={34} style={{ left: 0, bottom: 18 }} />
      <div style={{ position: 'absolute', left: 80, top: 70 }}>
        <ShowLogo width={860} />
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="serif" style={{ fontSize: 44, color: CREAM, marginTop: 28, marginLeft: 30, textShadow: `3px 3px 0 ${INK}` }}>{brand.tagline}</motion.div>
      </div>
      <div style={{ position: 'absolute', left: 110, bottom: 110, display: 'flex', gap: 30 }} data-testid="tv-registration">
        {p.roster.map((r, i) => (
          <motion.div key={r.id} data-testid={`tv-reg-${r.actualName}`} data-state={r.registered ? 'ready' : r.claimed ? 'registering' : 'waiting'} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1, rotate: [-2, 1.5, -1][i] }} transition={{ ...spring.soft, delay: 0.3 + i * 0.15 }} style={{ width: 300, background: r.registered ? YELLOW : CREAM, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '14px 20px 18px' }}>
            <div className="display" style={{ fontSize: 58, textTransform: 'uppercase', lineHeight: 1 }}>{r.actualName}</div>
            <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>
              {r.registered && p.readiness?.[r.id] === 'ready' ? '✓ Ready' : r.registered ? (
                <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }}>📱 Getting ready…</motion.span>
              ) : r.claimed ? (
                <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }}>✍️ Registering…</motion.span>
              ) : 'Scan to join'}
            </div>
          </motion.div>
        ))}
      </div>
      <motion.div initial={{ rotate: 12, y: 120, opacity: 0 }} animate={{ rotate: 3, y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }} style={{ position: 'absolute', right: 150, top: 160, background: '#fff', border: `9px solid ${INK}`, boxShadow: `24px 24px 0 ${INK}`, padding: 28 }}>
        <div className="display" style={{ position: 'absolute', top: -60, left: 30, right: 30, textAlign: 'center', background: PINK, color: '#fff', border: `6px solid ${INK}`, fontSize: 62, padding: '4px 0 10px', textTransform: 'uppercase', transform: 'rotate(-2deg)', textShadow: inkOutline(2.5, INK, 4) }}>{brand.joinPrompt}</div>
        <div data-testid="join-qr">
          <QrCode value={url} size={540} />
        </div>
        <div data-testid="join-url" style={{ textAlign: 'center', fontSize: 26, fontWeight: 800, marginTop: 12, color: noLan ? RED : INK }}>
          {noLan ? '⚠ No Wi-Fi address found — check the laptop network' : url.replace(/^https?:\/\//, '')}
        </div>
      </motion.div>
    </div>
  );
}

function AllRegistered({ view }: { view: TvView }) {
  useCueOnIncrease(1, 'slam');
  return (
    <div style={{ ...full, background: INK }} data-testid="tv-all-registered">
      <Sunburst colour="rgba(245,183,0,0.12)" speed={40} />
      <Spotlights count={5} />
      <div style={{ position: 'absolute', left: 60, top: 40 }}>
        <ShowLogo width={300} animate={false} testid="tv-all-registered-logo" />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150 }}>
        <Big size={170} colour={YELLOW} testid="tv-all-registered-title">All contestants</Big>
        <Big size={220} delay={0.25}>ready</Big>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 640, display: 'flex', justifyContent: 'center', gap: 80 }}>
        {view.production.roster.map((r, i) => (
          <motion.div key={r.id} initial={{ y: 300, rotate: 20 }} animate={{ y: [0, -14, 0], rotate: [-3, 3, -3][i] }} transition={{ y: { duration: 2.4, repeat: Infinity, delay: i * 0.3 }, rotate: spring.soft }} style={{ textAlign: 'center' }}>
            <div className="display" style={{ width: 220, height: 220, borderRadius: '50%', background: CREAM, border: `8px solid ${INK}`, boxShadow: `12px 12px 0 ${YELLOW}`, display: 'grid', placeItems: 'center', fontSize: 150, color: INK }}>?</div>
            <div className="display" style={{ fontSize: 44, color: CREAM, marginTop: 18, textTransform: 'uppercase' }}>Contestant {i + 1}</div>
          </motion.div>
        ))}
      </div>
      <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2, repeat: Infinity }} className="serif" style={{ position: 'absolute', bottom: 50, left: 0, right: 0, textAlign: 'center', fontSize: 50, color: CREAM }}>
        The show is about to begin…
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------- opening trailer

const PLACEHOLDER_MS = 9000;

/** Keeps an owner video at the host's master volume / mute. */
export function useVideoVolume(ref: React.RefObject<HTMLVideoElement | null>, view: TvView) {
  const a = view.social?.audio;
  useEffect(() => {
    if (ref.current) ref.current.volume = masterLevel();
  }, [a?.master, a?.muted]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function TvTrailer({ view, client }: { view: TvView; client: ShowClient }) {
  const at = view.social.trailerAt ?? null;
  const m = view.production.media.openingTrailer;
  const ref = useRef<HTMLVideoElement>(null);
  const reported = useRef<number | null>(null);
  const [failed, setFailed] = useState(false);
  const report = () => {
    if (!at || reported.current === at) return;
    reported.current = at;
    void client.act({ type: 'tv.mediaEnded', slot: 'openingTrailer', startedAt: at });
  };
  const useVideo = m.exists && m.src && !failed;
  useEffect(() => {
    if (!at || !useVideo || !ref.current) return;
    const v = ref.current;
    const late = Math.max(0, (client.now() - at) / 1000);
    v.currentTime = late;
    v.volume = masterLevel();
    void v.play().catch(() => setFailed(true));
  }, [at, useVideo]); // eslint-disable-line react-hooks/exhaustive-deps
  // The finished video's own audio, at the host's master volume (it can't route through Web Audio).
  useVideoVolume(ref, view);
  // Placeholder: a short native teaser, then on to the host entrance.
  useEffect(() => {
    if (!at || useVideo) return;
    const left = PLACEHOLDER_MS - (client.now() - at);
    const t = setTimeout(report, Math.max(0, left));
    return () => clearTimeout(t);
  }, [at, useVideo]); // eslint-disable-line react-hooks/exhaustive-deps
  if (useVideo)
    return (
      <div style={{ ...full, background: '#000' }} data-testid="trailer-video">
        <video ref={ref} src={mediaUrl(m.src!)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} playsInline preload="auto" onEnded={report} onError={() => setFailed(true)} />
        {!at && <Standby />}
      </div>
    );
  if (!at) return <Standby />;
  return <TrailerPlaceholder at={at} serverNow={view.serverNow} />;
}

function Standby() {
  return (
    <div style={{ ...full, background: '#000', display: 'grid', placeItems: 'center' }} data-testid="trailer-standby">
      <motion.div animate={{ opacity: [0.2, 0.7, 0.2] }} transition={{ duration: 3, repeat: Infinity }} className="display" style={{ fontSize: 60, color: '#333', textTransform: 'uppercase', letterSpacing: '0.3em' }}>
        Lights down
      </motion.div>
    </div>
  );
}

function TrailerPlaceholder({ at, serverNow }: { at: number; serverNow: number }) {
  const fresh = isRecent(at, serverNow, PLACEHOLDER_MS);
  useShowCue('actTitle', at, serverNow);
  return (
    <div style={{ ...full, background: '#000' }} data-testid="trailer-placeholder">
      <Spotlights count={3} colour="rgba(255,255,255,0.12)" />
      {fresh && (
        <motion.div initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 2, duration: 0.4 }} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <div className="serif" style={{ fontSize: 80, color: CREAM }}>Tonight…</div>
        </motion.div>
      )}
      <div style={{ position: 'absolute', left: 960 - 500, top: 210 }}>
        <ShowLogo width={1000} delay={fresh ? 2.3 : 0} animate={fresh} />
      </div>
      <div style={{ position: 'absolute', right: 60, bottom: 40, fontSize: 22, color: '#666', fontWeight: 700 }}>Opening trailer not supplied yet — media/show/opening-trailer.mp4</div>
    </div>
  );
}

// ---------------------------------------------------------------- live host welcome (Phase 2.1)

/** After the host's own entrance: the show's title card while he delivers his live welcome. */
export function TvHostEntrance({ view }: { view: TvView; client: ShowClient }) {
  const p = view.production;
  const at = p.hostEntranceAt ?? p.phaseAt;
  const fresh = isRecent(at, view.serverNow, 6000);
  useShowCue('introSting', at, view.serverNow, 150);
  return (
    <div style={{ ...full, background: COBALT }} data-testid="tv-host-entrance">
      <Sunburst colour="rgba(255,255,255,0.08)" speed={70} />
      <Halftone colour="rgba(0,0,0,0.12)" />
      <Bulbs n={34} style={{ left: 0, top: 18 }} />
      <Bulbs n={34} style={{ left: 0, bottom: 18 }} />
      <Particles preset="gold" intensity={0.6} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 70, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Big size={96} colour={CREAM} from={fresh ? 'rise' : 'none'}>Welcome to</Big>
        <div style={{ marginTop: 10 }}>
          <ShowLogo width={1020} animate={fresh} delay={0.3} testid="tv-welcome-logo" />
        </div>
        <motion.div initial={fresh ? { opacity: 0, y: 30 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: fresh ? 1.4 : 0 }} style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 22 }}>
          <span className="serif" style={{ fontSize: 54, color: CREAM, textShadow: `3px 3px 0 ${INK}` }}>with your host</span>
          <NamePlate name={p.hostFullName} colour="sunflower" size={70} delay={fresh ? 1.5 : 0} testid="tv-host-name" />
        </motion.div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the Headmaster (chalkboard)

export function TvHeadmasterIntro({ view }: { view: TvView }) {
  const host = view.social.hostName;
  useShowCue('schoolBell', view.production.phaseAt, view.serverNow, 200);
  const lines = [`${host} silently puts a hand on his head.`, 'Notice? Copy him — quietly.', 'Last one to notice gets DETENTION.'];
  return (
    <div style={{ ...full, background: '#6b4423' }} data-testid="tv-welcome">
      <div style={{ position: 'absolute', left: 70, top: 60, right: 70, bottom: 60, background: '#1f4d3a', border: `22px solid #8a5a2b`, boxShadow: `inset 0 0 120px rgba(0,0,0,0.5), 16px 16px 0 ${INK}` }}>
        <div aria-hidden style={{ ...full, opacity: 0.12, backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '6px 6px' }} />
        <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }} style={{ position: 'absolute', left: 80, top: 50, fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: 130, color: '#f3f1e7', textShadow: '0 0 2px rgba(255,255,255,0.6)' }}>
          The Headmaster Rule
        </motion.div>
        <motion.div aria-hidden initial={{ y: -300, rotate: -20 }} animate={{ y: 0, rotate: 8 }} transition={{ ...spring.slam, delay: 0.6 }} style={{ position: 'absolute', right: 110, top: 50, fontSize: 210 }}>🫳</motion.div>
        <div style={{ position: 'absolute', left: 100, top: 300, right: 100, display: 'flex', flexDirection: 'column', gap: 34 }}>
          {lines.map((l, i) => (
            <motion.div key={l} initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 1.2, delay: 1 + i * 1.3, ease: 'linear' }} style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: 72, color: '#f3f1e7' }}>
              {i + 1}. {l}
            </motion.div>
          ))}
        </div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 5.2 }} style={{ position: 'absolute', right: 120, bottom: 70 }}>
          <Stamp size={90} colour="#f3f1e7" rotate={-6}>All night. Every night.</Stamp>
        </motion.div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- act titles

export function TvActTitle({ view }: { view: TvView }) {
  const a = view.production.act;
  const fresh = isRecent(a?.at, view.serverNow, 9000);
  if (!a) return null;
  const d = fresh ? 2.1 : 0;
  return (
    <div style={{ ...full, background: '#120d1c' }} data-testid="tv-act-title" data-act={a.numeral}>
      <Spotlights count={4} colour="rgba(247,205,104,0.18)" />
      <Particles preset="gold" intensity={0.7} />
      {/* Curtains part */}
      {[0, 1].map((side) => (
        <motion.div key={side} initial={fresh ? { x: 0 } : { x: side ? 1000 : -1000 }} animate={{ x: side ? 1000 : -1000 }} transition={{ duration: 1.6, delay: fresh ? 0.4 : 0, ease: [0.6, 0, 0.3, 1] }} style={{ position: 'absolute', top: 0, bottom: 0, [side ? 'right' : 'left']: 0, width: 980, zIndex: 5, background: 'repeating-linear-gradient(90deg, #8e1020 0 60px, #b3172b 60px 100px, #8e1020 100px 140px)', borderLeft: side ? `10px solid ${INK}` : undefined, borderRight: side ? undefined : `10px solid ${INK}` }} />
      ))}
      <Bulbs n={34} style={{ left: 0, top: 24 }} colour={GOLD} />
      <Bulbs n={34} style={{ left: 0, bottom: 24 }} colour={GOLD} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center' }}>
        <motion.div initial={fresh ? { opacity: 0, letterSpacing: '1em' } : false} animate={{ opacity: 1, letterSpacing: '0.3em' }} transition={{ delay: d - 0.6, duration: 1 }} className="display" style={{ fontSize: 70, color: CREAM, textTransform: 'uppercase' }}>
          {a.title}
        </motion.div>
        <Big size={420} colour={GOLD} delay={d} testid="tv-act-numeral">{a.numeral}</Big>
        <motion.div initial={fresh ? { opacity: 0, y: 40 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: d + 0.5 }} className="serif" style={{ fontSize: 90, color: CREAM }}>
          {a.subtitle}
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 110, display: 'flex', justifyContent: 'center', gap: 36 }}>
        {a.games.map((g, i) => (
          <motion.div key={g.code} initial={fresh ? { y: 120, opacity: 0 } : false} animate={{ y: 0, opacity: 1, rotate: [-2, 1.5, -1, 2][i % 4] }} transition={{ ...spring.soft, delay: d + 0.9 + i * 0.15 }} style={{ background: CREAM, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${GOLD}`, padding: '8px 22px 12px', minWidth: 260, textAlign: 'center' }}>
            <div className="display" style={{ fontSize: 34, color: RED }}>GAME {padCode(g.code)}</div>
            <div className="display" style={{ fontSize: 34, textTransform: 'uppercase', lineHeight: 1 }}>{g.title}</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- between games

export function TvTransition({ view }: { view: TvView }) {
  const next = view.lineup[view.gameIndex];
  const fresh = isRecent(view.production.phaseAt, view.serverNow, 5000);
  useShowCue('whooshUp', view.production.phaseAt, view.serverNow);
  if (!next)
    return (
      <div style={{ ...full, background: INK }} data-testid="tv-transition-awards">
        <Spotlights count={5} colour="rgba(247,205,104,0.18)" />
        <Particles preset="gold" />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300 }}>
          <Big size={110} colour={CREAM} from="rise">That’s the games done.</Big>
          <Big size={200} colour={GOLD} delay={0.4}>Now… the awards</Big>
        </div>
      </div>
    );
  return (
    <div style={{ ...full, background: '#1d2340' }} data-testid="tv-transition">
      <Sunburst colour="rgba(255,255,255,0.05)" speed={50} />
      <motion.div initial={fresh ? { x: -1920 } : false} animate={{ x: 0 }} transition={{ duration: 0.6, ease: [0.7, 0, 0.3, 1] }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 760, background: YELLOW, borderRight: `14px solid ${INK}` }}>
        <motion.div initial={fresh ? { scale: 0, rotate: -90 } : false} animate={{ scale: 1, rotate: -8 }} transition={{ ...spring.pop, delay: 0.4 }} className="display" style={{ position: 'absolute', left: 40, top: 190, fontSize: 600, lineHeight: 1, color: '#fff', textShadow: inkOutline(14, INK, 28, 28) }}>
          {padCode(next.code)}
        </motion.div>
      </motion.div>
      <div style={{ position: 'absolute', left: 860, right: 90, top: 260 }}>
        <Big size={90} colour={CREAM} from="rise" style={{ textAlign: 'left' }}>Next up…</Big>
        <motion.h1 initial={fresh ? { x: 400, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.5 }} data-testid="next-game-title" className="display" style={{ margin: '20px 0', fontSize: next.title.length > 22 ? 120 : 160, lineHeight: 0.9, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(6, INK, 12, 24) }}>
          {next.title}
        </motion.h1>
        {!next.implemented && (
          <div data-testid="transition-placeholder">
            <Stamp size={70} colour={PINK} rotate={-4}>Coming soon</Stamp>
          </div>
        )}
      </div>
    </div>
  );
}
