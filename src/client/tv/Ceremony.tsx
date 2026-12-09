/**
 * Phase 2.1 opening ceremony on the TV (docs/12-phase-2-1.md).
 *
 * Each introduction: 2 s of black → the narration plays → screen stays
 * COMPLETELY black (music only) → sweeping spotlights → name reveal: the
 * bespoke card → applause/celebration from the name's end → after the
 * minimum applause the TV tells the server (the live speech unlocks on the
 * contestant's phone) and the music fades right down. The card then holds,
 * untouched, until the contestant hands over. Host: same shape, grander,
 * ~18 s of stadium applause, then his card holds for Continue show.
 *
 * Timing comes from the narration's ACTUAL playback position (the Web Audio
 * clock of the playing file). If the file is missing or audio is locked the
 * same cue sheet runs on the server-synchronised wall clock (and with no
 * file at all, a short native fallback), so the ceremony never stalls; the
 * host also has End applause / Replay / Hand over on the desk.
 */
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { INTRO_REACTION_EMOJI, type IntroCueSheet, type IntroReactionEvent } from '../../shared/production';
import { colourById } from '../../shared/palette';
import type { ContestantPublic, TvCeremonyView, TvView } from '../../shared/types';
import { playCue, playVoice, stopVoice, voiceClock } from '../audio/showAudio';
import { Particles } from '../components/Particles';
import { mediaUrl } from '../media/clips';
import type { ShowClient } from '../net/client';
import { IntroCard } from './IntroCards';
import { setCeremonyStage } from './ceremonyStage';

/** When the recording is missing entirely: a short native beat so nothing waits 50 s in silence. */
const NO_FILE: IntroCueSheet = { duration: 4, build: [0], spotlights: 0.5, reveal: 2.5, nameEnd: 4, applause: 5 };
const DEFAULT_SHEET: IntroCueSheet = { duration: 30, build: [20], spotlights: 24, reveal: 27, nameEnd: 29, applause: 5 };

export type CeremonyStageName = 'blackout' | 'narration' | `build${number}` | 'spotlights' | 'reveal' | 'celebrate' | 'speech' | 'hostReady';

/** Where we are in the choreography for a narration position (seconds; negative = still in the 2 s blackout). */
export function stageAt(pos: number, cues: IntroCueSheet, host: boolean): CeremonyStageName {
  if (pos < 0) return 'blackout';
  const nameEnd = Math.min(cues.nameEnd, cues.duration);
  if (pos >= nameEnd + cues.applause) return 'speech';
  if (pos >= nameEnd) return 'celebrate';
  if (pos >= cues.reveal) return 'reveal';
  if (pos >= cues.spotlights) return 'spotlights';
  const passed = cues.build.filter((b) => pos >= b).length;
  if (passed === 0) return 'narration';
  // Contestants have one build (straight to a strong level); the host escalates through five.
  return host ? `build${Math.min(5, passed)}` : 'build3';
}

/** The narration clock: actual audio position when the file is playing on this TV, else server wall clock. */
function useNarrationClock(c: TvCeremonyView | null, client: ShowClient, sheet: IntroCueSheet, fileUrl: string | null) {
  const [, setFrame] = useState(0);
  const usingAudio = useRef(false);
  const playing = c?.step === 'playing';
  useEffect(() => {
    usingAudio.current = false;
    if (!c || !playing || !fileUrl) return;
    let cancelled = false;
    const startAt = c.at + c.blackoutMs;
    const go = async () => {
      const late = Math.max(0, (client.now() - startAt) / 1000);
      if (late >= sheet.duration - 0.2) return; // TV (re)joined after the narration: carry on silently
      const ok = await playVoice(fileUrl, late, { duckTo: 0.8 });
      if (!cancelled) usingAudio.current = ok;
    };
    const t = setTimeout(() => void go(), Math.max(0, startAt - client.now()));
    return () => {
      cancelled = true;
      clearTimeout(t);
      stopVoice();
      usingAudio.current = false;
    };
  }, [c?.instance, playing, fileUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  // ~15 fps re-render for cue checks (the cards themselves are memoised).
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      if (ts - last > 66) {
        last = ts;
        setFrame((n) => n + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, c?.instance]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return -Infinity;
  if (!playing) return Infinity;
  const audio = usingAudio.current && fileUrl ? voiceClock(fileUrl) : null;
  return audio ? audio.position : (client.now() - c.at - c.blackoutMs) / 1000;
}

/** Sweeping theatre spotlights on black. `converge` pulls every beam onto the reveal position. */
function SweepingLights({ count, converge, warm = true }: { count: number; converge: boolean; warm?: boolean }) {
  const colour = warm ? 'rgba(255,236,190,0.42)' : 'rgba(210,225,255,0.4)';
  return (
    <div aria-hidden data-testid="ceremony-spotlights" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {Array.from({ length: count }, (_, i) => {
        const x = ((i + 0.5) / count) * 1920;
        const base = (i - (count - 1) / 2) * 9;
        const aim = Math.atan2(960 - x, 900) * (-180 / Math.PI);
        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, rotate: base - 25 }}
            animate={converge ? { opacity: 1, rotate: aim } : { opacity: [0, 1, 1], rotate: [base - 25, base + 25, base - 25] }}
            transition={converge ? { duration: 1.6, ease: [0.3, 0, 0.2, 1] } : { duration: 5 + i * 0.6, repeat: Infinity, ease: 'easeInOut' }}
            style={{ position: 'absolute', left: x - 170, top: -140, width: 340, height: 1500, transformOrigin: '50% 0', background: `linear-gradient(180deg, ${colour} 0%, rgba(255,255,255,0.08) 70%, transparent 100%)`, clipPath: 'polygon(44% 0, 56% 0, 100% 100%, 0 100%)', filter: 'blur(6px)', mixBlendMode: 'screen' }}
          />
        );
      })}
      {converge && (
        <motion.div initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 0.8, scale: 1 }} transition={{ duration: 1.6 }} style={{ position: 'absolute', left: 960 - 520, top: 420 - 360, width: 1040, height: 720, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(255,240,200,0.45) 0%, transparent 65%)' }} />
      )}
    </div>
  );
}

/** Subtle lower-third while the active contestant's live speech waits for her handover (never audible, never progresses). */
function HandoverReminder({ number, liveAt, client }: { number: number; liveAt: number; client: ShowClient }) {
  const [show, setShow] = useState(() => client.now() - liveAt >= 8000);
  useEffect(() => {
    if (show) return;
    const t = setTimeout(() => setShow(true), Math.max(0, 8000 - (client.now() - liveAt)));
    return () => clearTimeout(t);
  }, [liveAt, show]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!show) return null;
  return (
    <motion.div
      data-testid="tv-handover-reminder"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      style={{ position: 'absolute', left: 0, right: 0, bottom: 28, display: 'flex', justifyContent: 'center', zIndex: 20, pointerEvents: 'none' }}
    >
      <motion.div animate={{ y: [0, -4, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }} style={{ display: 'flex', alignItems: 'center', gap: 18, background: 'rgba(16,14,12,0.86)', color: '#fff4dc', border: '4px solid #fff4dc', borderRadius: 999, padding: '12px 34px 14px 22px', boxShadow: '0 10px 30px rgba(0,0,0,0.45)' }}>
        <span aria-hidden style={{ fontSize: 40 }}>📱</span>
        <span className="display" style={{ fontSize: 40, letterSpacing: '0.02em' }}>Contestant {number}, please continue on your device.</span>
      </motion.div>
    </motion.div>
  );
}

export function TvCeremony({ view, client }: { view: TvView; client: ShowClient }) {
  const c = view.production.ceremony;
  const fileUrl = c?.voice.exists && c.voice.src ? mediaUrl(c.voice.src) : null;
  // No recording at all: a short native beat (or the configured sheet if it's already that short, e.g. tests).
  const sheet: IntroCueSheet = !fileUrl ? (c?.cues && c.cues.duration <= NO_FILE.duration ? c.cues : { ...NO_FILE, applause: c?.cues?.applause ?? NO_FILE.applause }) : (c?.cues ?? DEFAULT_SHEET);
  const host = c?.number === null;
  const pos = useNarrationClock(c, client, sheet, fileUrl);
  const stage: CeremonyStageName = !c || c.step === 'hostReady' ? 'hostReady' : c.step === 'playing' ? stageAt(pos, sheet, host) : 'speech';

  // Music follows the stage (AudioDirector reads it); stings fire on live crossings only.
  useEffect(() => {
    setCeremonyStage(c ? { instance: c.instance, stage, host } : null);
  }, [c?.instance, stage, host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setCeremonyStage(null), []);
  const lastStage = useRef<{ inst: number; stage: string } | null>(null);
  useEffect(() => {
    if (!c) return;
    const prev = lastStage.current;
    lastStage.current = { inst: c.instance, stage };
    if (!prev || prev.inst !== c.instance || prev.stage === stage || c.step !== 'playing') return;
    if (stage === 'spotlights') playCue('spotlightOn');
    if (stage === 'reveal') {
      playCue(host ? 'trophyReveal' : 'bassImpact');
      if (host) playCue('confettiPop', { gain: 0.8 });
    }
    if (stage === 'celebrate') {
      if (host) {
        playCue('stadiumCheer');
        playCue('fireworks', { gain: 0.6 });
      } else {
        playCue('applause');
        playCue('confettiPop');
      }
    }
  }, [stage, c?.instance]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reports to the server (once per instance; the server refuses stale/duplicates anyway).
  const reported = useRef<{ inst: number; reveal: boolean; done: boolean }>({ inst: -1, reveal: false, done: false });
  useEffect(() => {
    if (!c || c.step !== 'playing') return;
    if (reported.current.inst !== c.instance) reported.current = { inst: c.instance, reveal: !!c.revealedAt, done: false };
    const r = reported.current;
    if (!r.reveal && pos >= sheet.reveal) {
      r.reveal = true;
      if (!c.revealedAt) void client.act({ type: 'tv.introCue', instance: c.instance, cue: 'reveal' });
    }
    if (!r.done && stage === 'speech') {
      r.done = true;
      void client.act({ type: 'tv.introCue', instance: c.instance, cue: 'applauseDone' });
    }
  });

  if (!c) return <div style={{ position: 'absolute', inset: 0, background: '#000' }} />;
  const revealed = stage === 'reveal' || stage === 'celebrate' || stage === 'speech';
  const lights = stage === 'spotlights' || (revealed && c.step === 'playing' && pos < sheet.reveal + 1.2);
  // Fresh = this TV is watching the reveal happen (animate in); otherwise the held composition appears settled.
  const fresh = c.step === 'playing' && pos - sheet.reveal < 3;
  const celebrate = stage === 'celebrate' || (c.step !== 'playing' && c.liveAt !== null && client.now() - c.liveAt < 2000);
  return (
    <div data-testid="tv-ceremony" data-stage={stage} data-instance={c.instance} data-person={c.person?.id ?? ''} style={{ position: 'absolute', inset: 0, background: '#000', overflow: 'hidden' }}>
      {!revealed && <div data-testid="ceremony-black" style={{ position: 'absolute', inset: 0, background: '#000' }} />}
      {revealed && c.person && (
        <motion.div key={`card-${c.instance}`} initial={fresh ? { opacity: 0, filter: 'brightness(2.2)' } : false} animate={{ opacity: 1, filter: 'brightness(1)' }} transition={{ duration: 1.1 }} style={{ position: 'absolute', inset: 0 }}>
          <IntroCard p={c.person} fresh={fresh} />
        </motion.div>
      )}
      {lights && <SweepingLights count={host ? 7 : 5} converge={host ? pos >= (sheet.converge ?? sheet.reveal) || revealed : revealed} />}
      {revealed && stage === 'celebrate' && (
        <>
          <Particles preset={host ? 'fireworks' : 'confetti'} intensity={host ? 1.4 : 1.2} />
          {host && <Particles preset="cannons" intensity={1.2} />}
        </>
      )}
      {revealed && !celebrate && <Particles preset="gold" intensity={host ? 0.5 : 0.3} />}
      {c.step === 'live' && c.number !== null && c.liveAt !== null && <HandoverReminder key={c.instance} number={c.number} liveAt={c.liveAt} client={client} />}
      {revealed && <IntroReactions key={`react-${c.instance}`} reactions={c.reactions} contestants={view.contestants} client={client} />}
    </div>
  );
}

type LiveReaction = IntroReactionEvent & { x: number; drift: number; hex: string; ink: string };

/**
 * Reactions from the other contestants' phones (FaceTime-style): each one floats up from the bottom in the
 * sender's colour; 🎉 also fires a small confetti burst. Recent-only: a reconnecting TV never replays old ones.
 */
function IntroReactions({ reactions, contestants, client }: { reactions: IntroReactionEvent[]; contestants: ContestantPublic[]; client: ShowClient }) {
  const seen = useRef(new Set<number>());
  const [live, setLive] = useState<LiveReaction[]>([]);
  useEffect(() => {
    const fresh: LiveReaction[] = [];
    for (const r of reactions) {
      if (seen.current.has(r.id)) continue;
      seen.current.add(r.id);
      if (client.now() - r.at > 2500) continue;
      const col = colourById(contestants.find((x) => x.id === r.cid)?.colour);
      fresh.push({ ...r, x: 140 + Math.random() * 1640, drift: (Math.random() - 0.5) * 220, hex: col.hex, ink: col.ink });
    }
    if (!fresh.length) return;
    setLive((l) => [...l.slice(-30), ...fresh]);
    const ids = new Set(fresh.map((f) => f.id));
    setTimeout(() => setLive((l) => l.filter((x) => !ids.has(x.id))), 3600);
  }, [reactions]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-testid="tv-reactions" data-count={live.length} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40 }}>
      {live.map((r) => (
        <div key={r.id}>
          <motion.div
            data-testid={`tv-reaction-${r.kind}`}
            initial={{ x: r.x, y: 1120, scale: 0.4, rotate: 0, opacity: 1 }}
            animate={{ x: r.x + r.drift, y: 260, scale: [0.4, 1.15, 1], rotate: r.drift / 12, opacity: [1, 1, 0] }}
            transition={{ duration: 3.2, ease: 'easeOut', opacity: { times: [0, 0.75, 1], duration: 3.2 } }}
            style={{ position: 'absolute', left: -65, top: 0, width: 130, height: 130, borderRadius: '50%', background: r.hex, border: '6px solid #1a1714', boxShadow: '8px 8px 0 #1a1714', display: 'grid', placeItems: 'center', fontSize: 74, lineHeight: 1 }}
          >
            {INTRO_REACTION_EMOJI[r.kind]}
          </motion.div>
          {r.kind === 'confetti' &&
            Array.from({ length: 18 }, (_, i) => {
              const a = (i / 18) * Math.PI * 2;
              return (
                <motion.span
                  key={i}
                  aria-hidden
                  initial={{ x: r.x, y: 900, rotate: 0, opacity: 1 }}
                  animate={{ x: r.x + Math.cos(a) * (220 + (i % 3) * 70), y: [900, 900 + Math.sin(a) * 260 - 220, 1150], rotate: 540, opacity: [1, 1, 0] }}
                  transition={{ duration: 1.8, ease: 'easeOut' }}
                  style={{ position: 'absolute', left: -12, top: 0, width: 24, height: 14, background: ['#ff5a5f', '#ffc93c', '#36c28a', '#3d7dff', '#b46cff'][i % 5], border: '3px solid #1a1714' }}
                />
              );
            })}
        </div>
      ))}
    </div>
  );
}
