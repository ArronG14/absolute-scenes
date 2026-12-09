/**
 * THE GRAND FINALE (Phase 2 §8) — the flagship.
 *   Act I   The night in numbers: real aggregate stats, one at a time, full
 *           screen, over escalating music → "AND IT ALL COMES DOWN TO THIS."
 *   Act II  CLACK (theatre lights off) → instant black → 2 s absolute silence
 *           → bass impact → the owner's finale trailer → back automatically.
 *   Act III The concealed podium; host reveals third; then the champion with
 *           the runner-up confirmed alongside.
 *   Act IV  OVERALL GRAND MOTHERFUCKING WINNER: gold-framed portrait from the
 *           dark, metallic type, 3D trophy + crown, fireworks, cannons,
 *           volumetric light, a crescendo and excessive applause.
 * Then the final standings and the closing credits.
 * Every stage derives from server timestamps, so a reconnecting TV lands in
 * the right place; nothing here can change a score.
 */
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { brand } from '../../config/brand';
import type { PodiumEntry, RetroStat } from '../../shared/production';
import type { TvView } from '../../shared/types';
import { masterLevel, playCue, stopAll } from '../audio/showAudio';
import { ShowLogo } from '../components/ShowLogo';
import { useVideoVolume } from './Opening';
import { Glossy3D } from '../components/Glossy3D';
import { Particles } from '../components/Particles';
import { Portrait } from '../components/Portrait';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { mediaUrl } from '../media/clips';
import { useServerNow, type ShowClient } from '../net/client';
import { goldText } from './Awards';
import { useShowCue } from './AudioDirector';
import { RETRO } from './finaleTiming';
import { CREAM, GOLD, INK, NamePlate, Spotlights, Sunburst, YELLOW, full } from './kit';

export function TvFinale({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale;
  if (!f) return null;
  if (f.step === 'retro') return <ActOneTwo view={view} client={client} />;
  if (f.step === 'champion') return <Champion view={view} client={client} />;
  if (f.step === 'standings') return <Standings view={view} />;
  return <Podium view={view} />;
}

// ---------------------------------------------------------------- Acts I & II

function ActOneTwo({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale!;
  const now = useServerNow(client, 100);
  const t = now - f.startedAt;
  const n = f.retro.length;
  const total = RETRO.total(n);
  const fresh = isRecent(f.startedAt, view.serverNow, RETRO.trailerAt(n) + 30 * 60_000);
  // CLACK → black → silence → impact (once each, only live, never on reconnect replay)
  const fired = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const once = (k: string, at: number, fn: () => void) => {
      if (fired.current[k] || t < at || t > at + 1500) return;
      fired.current[k] = true;
      fn();
    };
    once('clack', total, () => {
      stopAll(); // absolute silence
      playCue('clack');
    });
    once('impact', total + RETRO.blackSilence, () => playCue('bassImpact'));
  }, [Math.floor(t / 100)]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!fresh) return <TrailerAct view={view} client={client} offsetMs={0} />;
  if (t < RETRO.intro)
    return (
      <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage="retro-intro">
        <Spotlights count={3} colour="rgba(255,255,255,0.1)" />
        <motion.div initial={{ opacity: 0, letterSpacing: '0.8em' }} animate={{ opacity: 1, letterSpacing: '0.25em' }} transition={{ duration: 2.2 }} className="display" style={{ position: 'absolute', left: 0, right: 0, top: 420, textAlign: 'center', fontSize: 90, color: CREAM }}>
          THE NIGHT IN NUMBERS
        </motion.div>
      </div>
    );
  const k = Math.floor((t - RETRO.intro) / RETRO.perStat);
  if (k < n) return <RetroCard key={k} stat={f.retro[k]} index={k} />;
  if (t < total)
    return (
      <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage="comes-down">
        <motion.div animate={{ opacity: [0.3, 0.7, 0.3] }} transition={{ duration: 2, repeat: Infinity }} style={{ ...full, background: 'radial-gradient(circle at 50% 50%, rgba(247,205,104,0.25), transparent 60%)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300, textAlign: 'center' }}>
          {['And it all', 'comes down', 'to this.'].map((l, i) => (
            <motion.div key={l} initial={{ opacity: 0, scale: 1.4, filter: 'blur(12px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ delay: i * 1.1, duration: 1 }} className="display" style={{ ...goldText(170), textTransform: 'uppercase' }}>
              {l}
            </motion.div>
          ))}
        </div>
      </div>
    );
  if (t < total + RETRO.blackSilence + RETRO.impactLead) return <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage="blackout" />;
  return <TrailerAct view={view} client={client} offsetMs={t - RETRO.trailerAt(n)} />;
}

const RETRO_LOOKS: { bg: string; fg: string; accent: string }[] = [
  { bg: '#0b0b12', fg: CREAM, accent: GOLD },
  { bg: '#14214a', fg: '#fff', accent: '#7fd1ff' },
  { bg: '#2a0d16', fg: '#fff', accent: '#ff8aa0' },
  { bg: '#0d2a1f', fg: '#fff', accent: '#7ff0b8' },
  { bg: '#1b1030', fg: '#fff', accent: '#c9a4ff' },
];

/** Director's Cut: one motif per locked statistic. */
const RETRO_MOTIF: Record<string, string> = { thinIce: '🟨', earlyBath: '🟥', rounds: '🏁', challenges: '❓', correct: '✅', buzzes: '🔴', offences: '🚨', detentions: '🔔', accusations: '👉', bounties: '🎯', powers: '⚡', duration: '⏱' };

/** "2:14:05" / "48:12" → seconds (the duration counts up like the numbers do). */
const clockSeconds = (v: string) => (/^\d+(:\d{2}){1,2}$/.test(v) ? v.split(':').reduce((a, x) => a * 60 + Number(x), 0) : null);
const clockText = (sec: number, withHours: boolean) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const x = sec % 60;
  return withHours ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};

function RetroCard({ stat, index }: { stat: RetroStat; index: number }) {
  const look = RETRO_LOOKS[index % RETRO_LOOKS.length];
  const clock = clockSeconds(stat.value);
  const target = clock ?? Number(stat.value);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const x = Math.min(1, (performance.now() - t0) / 1400);
      setShown(Math.round(target * (1 - Math.pow(1 - x, 3))));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    playCue('tick');
    return () => cancelAnimationFrame(raf);
  }, [target]);
  const drift = index % 2 === 0 ? -1 : 1;
  return (
    <div style={{ ...full, background: `radial-gradient(ellipse at 50% 45%, ${look.accent}22, ${look.bg} 65%)` }} data-testid="tv-finale" data-stage="retro" data-stat={stat.id}>
      <Spotlights count={3} colour={`${look.accent}18`} sweep={8} />
      <motion.div initial={{ x: drift * 260, opacity: 0, scale: 1.15 }} animate={{ x: 0, opacity: 0.09, scale: 1 }} transition={{ duration: 3.6 }} className="display" style={{ position: 'absolute', left: 0, right: 0, top: -130, textAlign: 'center', fontSize: 1100, lineHeight: 1, color: look.accent }}>
        {stat.value}
      </motion.div>
      <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 70, textAlign: 'center', fontSize: 34, letterSpacing: '0.4em', color: look.fg, opacity: 0.6 }}>THE NIGHT IN NUMBERS · {index + 1}</div>
      <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.25 }} style={{ position: 'absolute', left: 0, right: 0, top: 120, textAlign: 'center', fontSize: 96 }} aria-hidden>
        {RETRO_MOTIF[stat.id] ?? '★'}
      </motion.div>
      <div style={{ position: 'absolute', left: 140, right: 140, top: 230, textAlign: 'center' }}>
        <motion.div initial={{ scale: 1.6, opacity: 0, filter: 'blur(10px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 0.7 }} className="display" data-testid="tv-retro-value" style={{ fontSize: 340, lineHeight: 0.9, color: look.accent, textShadow: `0 0 60px ${look.accent}55` }}>
          {clock !== null ? clockText(shown, stat.value.split(':').length === 3) : Number.isFinite(target) ? shown : stat.value}
        </motion.div>
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6, duration: 0.8 }} className="display" style={{ fontSize: 80, lineHeight: 1, color: look.fg, textTransform: 'uppercase', marginTop: 20 }}>
          {stat.label}
        </motion.div>
        {stat.people?.length ? (
          <div data-testid="tv-retro-people" style={{ display: 'flex', justifyContent: 'center', gap: 40, marginTop: 30 }}>
            {stat.people.map((p, i) => (
              <motion.div key={p.id} initial={{ y: 60, opacity: 0, rotate: -6 }} animate={{ y: 0, opacity: 1, rotate: i % 2 ? 3 : -3 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.9 + i * 0.15 }} style={{ textAlign: 'center' }}>
                <Portrait src={p.portrait} name={p.name} colour={p.colour} size={stat.people!.length > 2 ? 170 : 210} />
                <div className="display" style={{ fontSize: 50, color: look.fg, textTransform: 'uppercase', marginTop: 8 }}>{p.name}</div>
              </motion.div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const PLACEHOLDER_TRAILER_MS = 7000;

function TrailerAct({ view, client, offsetMs }: { view: TvView; client: ShowClient; offsetMs: number }) {
  const f = view.production.finale!;
  const m = view.production.media.finaleTrailer;
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const reported = useRef(false);
  const report = () => {
    if (reported.current) return;
    reported.current = true;
    void client.act({ type: 'tv.mediaEnded', slot: 'finaleTrailer', startedAt: f.startedAt });
  };
  const useVideo = m.exists && !!m.src && !failed;
  useEffect(() => {
    if (!useVideo || !ref.current) return;
    const v = ref.current;
    v.currentTime = Math.max(0, offsetMs / 1000);
    v.volume = masterLevel();
    void v.play().catch(() => setFailed(true));
  }, [useVideo]); // eslint-disable-line react-hooks/exhaustive-deps
  useVideoVolume(ref, view);
  useEffect(() => {
    if (useVideo) return;
    const timer = setTimeout(report, Math.max(0, PLACEHOLDER_TRAILER_MS - Math.max(0, offsetMs)));
    return () => clearTimeout(timer);
  }, [useVideo]); // eslint-disable-line react-hooks/exhaustive-deps
  if (useVideo)
    return (
      <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage="trailer">
        <video ref={ref} src={mediaUrl(m.src!)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} playsInline preload="auto" onEnded={report} onError={() => setFailed(true)} />
      </div>
    );
  // Fallback (no trailer supplied / playback failed): a native cinematic beat, then on to the podium.
  return (
    <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage="trailer-fallback">
      <Spotlights count={3} colour="rgba(247,205,104,0.16)" sweep={6} />
      <motion.div initial={{ opacity: 0, scale: 1.2 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 2.5 }} style={{ position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center' }}>
        <div className="display" style={{ ...goldText(170), textTransform: 'uppercase' }}>The Championship</div>
        <div className="serif" style={{ fontSize: 60, color: CREAM, marginTop: 20 }}>Three contestants. One crown.</div>
      </motion.div>
      <div style={{ position: 'absolute', right: 40, bottom: 30, fontSize: 20, color: '#555', fontWeight: 700 }}>Finale trailer not supplied — media/show/finale-trailer.mp4</div>
    </div>
  );
}

// ---------------------------------------------------------------- Act III: the podium

const PODIUM_X = [ // display order: 2nd (left), 1st (centre), 3rd (right)
  { idx: 1, x: 260, h: 300 },
  { idx: 0, x: 760, h: 420 },
  { idx: 2, x: 1260, h: 220 },
];

function Podium({ view }: { view: TvView }) {
  const f = view.production.finale!;
  const podium = f.podium;
  useShowCue(f.step === 'third' ? 'thirdReveal' : null, f.at, view.serverNow);
  const fresh = isRecent(f.at, view.serverNow, 5000);
  return (
    <div style={{ ...full, background: '#030308' }} data-testid="tv-finale" data-stage={f.step}>
      <Spotlights count={3} colour="rgba(200,215,255,0.13)" sweep={18} />
      <motion.div initial={fresh && f.step === 'podium' ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 3 }} style={full}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 50, textAlign: 'center' }}>
          <div className="display" style={{ ...goldText(110), textTransform: 'uppercase' }}>{f.step === 'podium' ? 'The final three' : 'Two contenders remain'}</div>
        </div>
        {PODIUM_X.map(({ idx, x, h }, k) => {
          const e = podium[idx] ?? null;
          const isThird = idx === podium.length - 1;
          return (
            <div key={idx} style={{ position: 'absolute', left: x, bottom: 0, width: 400 }}>
              <motion.div initial={fresh && f.step === 'podium' ? { y: 600 } : false} animate={{ y: 0 }} transition={{ duration: 2.2, delay: 0.4 + k * 0.3, ease: [0.2, 0.8, 0.2, 1] }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, background: 'linear-gradient(180deg, #2a2a35, #121218)', border: `6px solid #444`, borderBottom: 0, display: 'grid', placeItems: 'center' }}>
                <span className="display" style={{ fontSize: 180, color: '#3a3a48' }}>{idx + 1}</span>
              </motion.div>
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: h + 30, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                {e ? <Revealed e={e} label={isThird ? 'Third place' : undefined} /> : <Hidden />}
              </div>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}

function Hidden() {
  return (
    <motion.div animate={{ opacity: [0.45, 0.8, 0.45] }} transition={{ duration: 2.4, repeat: Infinity }} style={{ width: 260, height: 260, borderRadius: '50%', background: '#15151c', border: '8px solid #333', display: 'grid', placeItems: 'center' }}>
      <span className="display" style={{ fontSize: 170, color: '#333' }}>?</span>
    </motion.div>
  );
}

const rankLabel = (e: PodiumEntry, all: (PodiumEntry | null)[]) => {
  const joint = all.filter((x) => x && x.rank === e.rank).length > 1;
  const base = e.rank === 1 ? 'Champion' : e.rank === 2 ? 'Runner-up' : 'Third place';
  return joint ? `Joint ${base.toLowerCase()}` : base;
};

function Revealed({ e, label }: { e: PodiumEntry; label?: string }) {
  return (
    <motion.div initial={{ scale: 0, y: 100 }} animate={{ scale: 1, y: 0 }} transition={spring.slam} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }} data-testid={`tv-podium-${e.name}`}>
      <Portrait src={e.portrait} name={e.name} colour={e.colour} size={240} />
      <NamePlate name={e.name} colour={e.colour} size={60} />
      <div className="display" style={{ fontSize: 56, color: GOLD }}>{e.score} pts</div>
      {label && <div className="display" style={{ fontSize: 40, color: CREAM, textTransform: 'uppercase' }}>{label}</div>}
    </motion.div>
  );
}

// ---------------------------------------------------------------- Act IV: the champion

function Champion({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale!;
  const now = useServerNow(client, 150);
  const fresh = isRecent(f.at, view.serverNow, 20_000);
  const t = fresh ? (now - f.at) / 1000 : 99;
  const podium = f.podium.filter(Boolean) as PodiumEntry[];
  const champs = podium.filter((p) => p.rank === 1);
  const runners = podium.filter((p) => p.rank !== 1 && p.rank === Math.min(...podium.filter((x) => x.rank !== 1).map((x) => x.rank)));
  const second = runners.length ? runners : podium.slice(1, 2);
  const margin = champs.length === 1 && second[0] ? champs[0].score - second[0].score : 0;
  useShowCue('fireworks', f.at, view.serverNow, 2600, 20_000);
  useShowCue('applauseHuge', f.at, view.serverNow, 2700, 20_000);
  useShowCue('confettiPop', f.at, view.serverNow, 2600, 20_000);
  const fired = useRef(false);
  useEffect(() => {
    if (!fresh || fired.current) return;
    fired.current = true;
    const id = setTimeout(() => playCue('applauseHuge', { gain: 0.8 }), 9000);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 0–2.6 s: both remaining podium places flip at once (runner-up confirmed alongside the champion).
  if (t < 2.6)
    return (
      <div style={{ ...full, background: '#030308' }} data-testid="tv-finale" data-stage="champion-flip">
        <Spotlights count={4} colour="rgba(255,240,200,0.2)" sweep={25} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 220, display: 'flex', justifyContent: 'center', gap: 140 }}>
          {podium.slice(0, 2).map((e) => (
            <motion.div key={e.id} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ duration: 0.6, delay: 0.5 }}>
              <Revealed e={e} label={rankLabel(e, podium)} />
            </motion.div>
          ))}
        </div>
      </div>
    );
  const big = champs.length > 1 ? 380 : 560;
  return (
    <div style={{ ...full, background: '#050302', perspective: 1600 }} data-testid="tv-finale" data-stage="champion" data-champion={champs.map((c) => c.name).join(',')}>
      {/* volumetric-style light beams */}
      {[...Array(7)].map((_, i) => (
        <motion.div key={i} aria-hidden animate={{ rotate: [(i - 3) * 9 - 6, (i - 3) * 9 + 6, (i - 3) * 9 - 6], opacity: [0.25, 0.5, 0.25] }} transition={{ duration: 5 + i * 0.7, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', left: 960 - 200, top: -200, width: 400, height: 1700, transformOrigin: '50% 0%', background: `linear-gradient(180deg, rgba(255,226,150,0.35), rgba(255,226,150,0) 80%)`, clipPath: 'polygon(46% 0, 54% 0, 100% 100%, 0 100%)', filter: 'blur(10px)', mixBlendMode: 'screen' }} />
      ))}
      <Sunburst colour="rgba(247,205,104,0.07)" speed={18} size={3400} />
      <Particles preset="fireworks" burstAt={200} />
      <Particles preset="cannons" burstAt={300} colors={['#f7cd68', '#fff1b8', '#ffffff', '#e9a400', '#ff4f8b', '#2f4fd8']} />
      <Particles preset="gold" intensity={1.8} />
      <Particles preset="confetti" intensity={1.2} colors={['#f7cd68', '#fff1b8', '#ffffff', '#e9a400']} />
      {/* camera push-in */}
      <motion.div initial={fresh ? { scale: 1.35 } : false} animate={{ scale: [1.0, 1.04, 1.0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} style={full}>
        <motion.div initial={fresh ? { opacity: 0, y: -60, letterSpacing: '0.5em' } : false} animate={{ opacity: 1, y: 0, letterSpacing: '0.04em' }} transition={{ duration: 1.4 }} style={{ position: 'absolute', left: 0, right: 0, top: 26, textAlign: 'center' }}>
          <div className="display" data-testid="tv-champion-title" style={{ ...goldText(96), textTransform: 'uppercase' }}>Overall grand motherfucking winner</div>
        </motion.div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 175, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 60 }}>
          <div style={{ marginRight: -40, zIndex: 2 }}>
            <Glossy3D kind="trophy" size={champs.length > 1 ? 300 : 430} spin={1} tilt={0.15} />
          </div>
          {champs.map((c, i) => (
            <motion.div key={c.id} initial={fresh ? { scale: 0.2, opacity: 0, filter: 'brightness(0)' } : false} animate={{ scale: 1, opacity: 1, filter: 'brightness(1)' }} transition={{ duration: 1.6, delay: 0.2 + i * 0.3, ease: [0.2, 0.8, 0.2, 1] }} style={{ position: 'relative' }}>
              <div style={{ padding: 22, background: 'linear-gradient(135deg, #fff6d0, #f7cd68 30%, #a67c1a 55%, #ffe9a3 75%, #c99a2e)', border: `8px solid ${INK}`, boxShadow: `0 0 90px rgba(247,205,104,0.6), 24px 24px 0 ${INK}` }}>
                <Portrait src={c.portrait} name={c.name} colour={c.colour} size={big} shape="square" border={8} shadow={false} testid="tv-champion-portrait" />
              </div>
              <motion.div initial={{ y: -500, rotate: -40 }} animate={{ y: 0, rotate: -16 }} transition={{ ...spring.slam, delay: 1.4 }} style={{ position: 'absolute', left: -150, top: -90 }}>
                <Glossy3D kind="crown" size={250} spin={0.6} tilt={0.35} />
              </motion.div>
            </motion.div>
          ))}
          <div style={{ marginLeft: -40, zIndex: 2 }}>
            <Glossy3D kind="star" size={champs.length > 1 ? 260 : 340} spin={-0.9} />
          </div>
        </div>
        <motion.div initial={fresh ? { scale: 3, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring.slam, delay: 1.9 }} style={{ position: 'absolute', left: 0, right: 0, top: champs.length > 1 ? 640 : 790, textAlign: 'center' }}>
          <div className="display" data-testid="tv-champion-name" style={{ ...goldText(champs.map((c) => c.name).join(' & ').length > 14 ? 150 : 200), textTransform: 'uppercase' }}>
            {champs.map((c) => c.name).join(' & ')}
          </div>
        </motion.div>
        <motion.div initial={fresh ? { opacity: 0, y: 30 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 24, display: 'flex', justifyContent: 'center', gap: 40, alignItems: 'center' }}>
          <span className="display" style={{ fontSize: 54, color: YELLOW, textShadow: inkOutline(3, INK, 6) }}>
            {champs[0]?.score} pts{margin > 0 ? ` · won by ${margin}` : champs.length > 1 ? ' · a dead heat' : ''}
          </span>
          {second[0] && champs.length === 1 && (
            <span data-testid="tv-runner-up" className="display" style={{ fontSize: 40, color: CREAM, background: 'rgba(255,255,255,0.08)', border: '3px solid rgba(255,255,255,0.3)', padding: '4px 20px 8px' }}>
              Runner-up: {second.map((s) => s.name).join(' & ')} ({second[0].score})
            </span>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------- final standings

function Standings({ view }: { view: TvView }) {
  const podium = view.production.finale!.podium.filter(Boolean) as PodiumEntry[];
  return (
    <div style={{ ...full, background: 'radial-gradient(ellipse at 50% 30%, #2a2010, #050403 70%)' }} data-testid="tv-finale" data-stage="standings">
      <Particles preset="gold" intensity={0.8} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 50, textAlign: 'center' }}>
        <div className="display" style={{ ...goldText(120), textTransform: 'uppercase' }}>Final standings</div>
      </div>
      {PODIUM_X.map(({ idx, x, h }) => {
        const e = podium[idx];
        if (!e) return null;
        return (
          <div key={idx} style={{ position: 'absolute', left: x, bottom: 0, width: 400 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, background: idx === 0 ? 'linear-gradient(180deg, #f7cd68, #a67c1a)' : idx === 1 ? 'linear-gradient(180deg, #e8e8f0, #8c8c99)' : 'linear-gradient(180deg, #e0a070, #8a4f22)', border: `7px solid ${INK}`, borderBottom: 0, display: 'grid', placeItems: 'center' }}>
              <span className="display" style={{ fontSize: 170, color: '#fff', textShadow: inkOutline(6, INK, 10) }}>{e.rank}{podium.filter((p) => p.rank === e.rank).length > 1 ? '=' : ''}</span>
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: h + 30, display: 'flex', justifyContent: 'center' }}>
              <Revealed e={e} label={rankLabel(e, podium)} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- credits

const rollStyle: CSSProperties = { textAlign: 'center', color: CREAM };

export function TvCredits({ view }: { view: TvView }) {
  const c = view.production.credits;
  const games = view.lineup.filter((g) => g.implemented);
  if (!c) return null;
  const host = view.production.hostFullName;
  return (
    <div style={{ ...full, background: '#050403' }} data-testid="tv-credits">
      <Particles preset="snow" intensity={0.5} />
      <motion.div initial={{ y: 1100 }} animate={{ y: -2900 }} transition={{ duration: 55, ease: 'linear' }} style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
        <div style={rollStyle}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <ShowLogo width={900} animate={false} testid="credits-logo" />
          </div>
          <div className="serif" style={{ fontSize: 50, marginTop: 10 }}>{brand.showDate}</div>
          <Credit role="Hosted, directed and unnecessarily overproduced by" names={[host]} />
          <Credit role="Starring" names={c.contestants.map((x) => x.name)} />
          <Credit role="Featuring" names={games.map((g) => g.title)} small />
          <Credit role="The Headmaster Rule" names={[`${view.production.hostName}’s hand, on his head`]} />
          <Credit role="Laws of the land" names={['Passed, broken and repealed by everyone present']} />
          <Credit role="Music & sound" names={['Composed and synthesised in-house, at considerable expense to nobody']} small />
          <Credit role="Legal" names={['No intellectual reputations were preserved in the making of this programme.', 'Every forfeit was a shot. Diplomatic Immunity was the only way out.']} small />
          <div className="display" style={{ ...goldText(220), textTransform: 'uppercase', marginTop: 260 }}>{brand.signOff}</div>
        </div>
      </motion.div>
    </div>
  );
}

function Credit({ role, names, small }: { role: string; names: string[]; small?: boolean }) {
  return (
    <div style={{ marginTop: 130 }}>
      <div className="label" style={{ fontSize: 34, color: GOLD, letterSpacing: '0.2em' }}>{role}</div>
      {names.map((n) => (
        <div key={n} className="display" style={{ fontSize: small ? 54 : 90, lineHeight: 1.1, textTransform: small ? undefined : 'uppercase', marginTop: 8 }}>{n}</div>
      ))}
    </div>
  );
}
