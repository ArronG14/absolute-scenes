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
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import type { IntroCueSheet, IntroReactionEvent } from '../../shared/production';
import type { TvCeremonyView, TvView } from '../../shared/types';
import { playCue, playVoice, stopVoice, voiceClock } from '../audio/showAudio';
import { Particles } from '../components/Particles';
import { mediaUrl } from '../media/clips';
import type { ShowClient } from '../net/client';
import { IntroCard } from './IntroCards';
import { ALISE_DONE, AT as ALISE_AT, AliseSequence } from './intros/AliseIntro';
import { KEISHA_DONE, AT as KEISHA_AT, KeishaSequence } from './intros/KeishaIntro';
import { KEIRA_DONE, AT as KEIRA_AT, KeiraSequence } from './intros/KeiraIntro';
import { HOST_DONE, AT as HOST_AT, HostSequence, type CastMember } from './intros/HostIntro';
import type { CeremonyPerson } from '../../shared/types';

/** Bespoke cinematic introductions (11 Dec): each needs its real recording; the others keep the classic reveal. */
const CINEMATICS: Record<string, { Seq: (props: { getPos: () => number; person: CeremonyPerson; cast?: CastMember[] }) => ReactElement | null; name: number; nameEnd: number; done: number }> = {
  alise: { Seq: AliseSequence, name: ALISE_AT.name, nameEnd: ALISE_AT.nameEnd, done: ALISE_DONE },
  keisha: { Seq: KeishaSequence, name: KEISHA_AT.name, nameEnd: KEISHA_AT.nameEnd, done: KEISHA_DONE },
  keira: { Seq: KeiraSequence, name: KEIRA_AT.name, nameEnd: KEIRA_AT.nameEnd, done: KEIRA_DONE },
  // The Host: his card appears only as the LED wall shatters on "GILL" (his entrance into the room).
  host: { Seq: HostSequence, name: HOST_AT.gill, nameEnd: HOST_AT.nameEnd, done: HOST_DONE },
};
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
  // One reader for both the 15 fps cue checks and anything that animates every frame (Alise's sequence).
  const read = useRef<() => number>(() => -Infinity);
  read.current = () => {
    if (!c) return -Infinity;
    if (!playing) return Infinity;
    const audio = usingAudio.current && fileUrl ? voiceClock(fileUrl) : null;
    return audio ? audio.position : (client.now() - c.at - c.blackoutMs) / 1000;
  };
  const getPos = useCallback(() => read.current(), []);
  return { pos: read.current(), getPos };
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
  const { pos, getPos } = useNarrationClock(c, client, sheet, fileUrl);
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
  // Producer, 11 Dec: Alise's introduction is a choreographed motion-graphics sequence over her real recording,
  // ending in a theatre-curtain reveal (the card appears behind the curtains just before they fly open). The cues
  // reported to the server, the music and the host's controls are unchanged. Without the real file → as before.
  const cine = c.person ? CINEMATICS[host ? 'host' : c.person.id] : undefined;
  const cinematic = !!cine && c.step === 'playing' && !!fileUrl && sheet.duration >= cine.nameEnd && pos < cine.done;
  const cardShown = revealed && (!cinematic || pos >= cine!.name - 0.25);
  const lights = !cinematic && (stage === 'spotlights' || (revealed && c.step === 'playing' && pos < sheet.reveal + 1.2));
  // Fresh = this TV is watching the reveal happen (animate in); otherwise the held composition appears settled.
  const fresh = c.step === 'playing' && pos - sheet.reveal < 3;
  const celebrate = stage === 'celebrate' || (c.step !== 'playing' && c.liveAt !== null && client.now() - c.liveAt < 2000);
  return (
    <div data-testid="tv-ceremony" data-stage={stage} data-instance={c.instance} data-person={c.person?.id ?? ''} style={{ position: 'absolute', inset: 0, background: '#000', overflow: 'hidden' }}>
      {!revealed && !cinematic && <div data-testid="ceremony-black" style={{ position: 'absolute', inset: 0, background: '#000' }} />}
      {cardShown && c.person && (
        <motion.div key={`card-${c.instance}`} initial={fresh ? { opacity: 0, filter: 'brightness(2.2)' } : false} animate={{ opacity: 1, filter: 'brightness(1)' }} transition={{ duration: 1.1 }} style={{ position: 'absolute', inset: 0 }}>
          <IntroCard p={c.person} fresh={fresh} />
        </motion.div>
      )}
      {cinematic && cine && c.person && <cine.Seq key={`cine-${c.instance}`} getPos={getPos} person={c.person} cast={view.contestants} />}
      {lights && <SweepingLights count={host ? 7 : 5} converge={host ? pos >= (sheet.converge ?? sheet.reveal) || revealed : revealed} />}
      {revealed && stage === 'celebrate' && (
        <>
          <Particles preset={host ? 'fireworks' : 'confetti'} intensity={host ? 1.4 : 1.2} />
          {host && <Particles preset="cannons" intensity={1.2} />}
        </>
      )}
      {revealed && !celebrate && <Particles preset="gold" intensity={host ? 0.5 : 0.3} />}
      {c.step === 'live' && c.number !== null && c.liveAt !== null && <HandoverReminder key={c.instance} number={c.number} liveAt={c.liveAt} client={client} />}
      {revealed && c.number !== null && <IntroReactions key={`react-${c.instance}`} reactions={c.reactions} client={client} />}
    </div>
  );
}

/**
 * Intro reactions (9 Dec): broadcast overlays fired from the other contestants' phones. A transparent layer above
 * the card that never dims, blurs or moves it: hearts and applause rise up the outer edges (left/right gutters),
 * confetti fires from the bottom corners and briefly arcs across. Particles are capped so repeated taps can't take
 * over the moment. Recent-only (a reconnecting TV never replays old ones); keyed per person, so moving on clears it.
 */
const MAX_PARTICLES = 90;
const HEART_COLOURS = ['#e8333a', '#ff4f8b', '#ff7eb6', '#d81b4a', '#ffb3d1'];
const CONFETTI_COLOURS = ['#ff5a5f', '#ffc93c', '#36c28a', '#3d7dff', '#b46cff', '#ff8fc7'];
const HEART_PATH = 'M50 88 C20 66 4 50 4 30 C4 15 16 4 30 4 C39 4 46 9 50 17 C54 9 61 4 70 4 C84 4 96 15 96 30 C96 50 80 66 50 88 Z';

type Part = { key: string; x: number; delay: number; dur: number; size: number; colour: string; tx: number; peak: number; spin: number; round?: boolean };
type Burst = { id: number; kind: IntroReactionEvent['kind']; parts: Part[]; until: number };

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** A lane in the outer gutters, clear of the card's photo, name and profile text. */
const edgeX = () => (Math.random() < 0.5 ? rnd(34, 86) : rnd(1834, 1886));

function makeParts(r: IntroReactionEvent, budget: number): Part[] {
  const out: Part[] = [];
  const n = (want: number) => Math.min(want, budget);
  if (r.kind === 'heart') {
    for (let i = 0; i < n(7); i++) out.push({ key: `h${i}`, x: edgeX(), delay: i * 0.12 + rnd(0, 0.15), dur: rnd(2.4, 3.2), size: rnd(40, 66), colour: HEART_COLOURS[i % HEART_COLOURS.length], tx: rnd(-14, 14), peak: rnd(160, 380), spin: rnd(-16, 16) });
  } else if (r.kind === 'clap') {
    for (let i = 0; i < n(5); i++) out.push({ key: `c${i}`, x: edgeX(), delay: i * 0.16 + rnd(0, 0.1), dur: rnd(2.2, 2.8), size: rnd(50, 66), colour: '', tx: rnd(-10, 10), peak: rnd(300, 520), spin: rnd(-10, 10) });
  } else {
    const per = Math.floor(n(32) / 2);
    for (const side of [0, 1])
      for (let i = 0; i < per; i++) {
        const dir = side === 0 ? 1 : -1;
        out.push({ key: `f${side}-${i}`, x: side === 0 ? 30 : 1890, delay: rnd(0, 0.18), dur: rnd(2.0, 2.8), size: rnd(12, 22), colour: CONFETTI_COLOURS[(i + side) % CONFETTI_COLOURS.length], tx: dir * rnd(120, 640), peak: rnd(220, 620), spin: rnd(360, 900) * dir, round: i % 4 === 0 });
      }
  }
  return out;
}

function IntroReactions({ reactions, client }: { reactions: IntroReactionEvent[]; client: ShowClient }) {
  const seen = useRef(new Set<number>());
  const [bursts, setBursts] = useState<Burst[]>([]);
  const live = useRef<Burst[]>([]);
  live.current = bursts;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const now = Date.now();
    let current = live.current.filter((b) => b.until > now);
    let used = current.reduce((n, b) => n + b.parts.length, 0);
    const added: Burst[] = [];
    for (const r of reactions) {
      if (seen.current.has(r.id)) continue;
      seen.current.add(r.id);
      if (client.now() - r.at > 2500) continue;
      const parts = makeParts(r, MAX_PARTICLES - used);
      if (!parts.length) continue;
      used += parts.length;
      added.push({ id: r.id, kind: r.kind, parts, until: now + Math.max(...parts.map((p) => (p.delay + p.dur) * 1000)) + 100 });
    }
    if (!added.length) return;
    current = [...current, ...added];
    setBursts(current);
    // Not cleared on the next view update (that would strand finished bursts); the timers go with the component.
    timers.current.push(setTimeout(() => setBursts((b) => b.filter((x) => x.until > Date.now())), Math.max(...added.map((b) => b.until)) - now + 50));
  }, [reactions]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (
    <div data-testid="tv-reactions" data-particles={bursts.reduce((n, b) => n + b.parts.length, 0)} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40, overflow: 'hidden' }}>
      {bursts.map((b) => (
        <div key={b.id} data-testid={`tv-reaction-${b.kind}`}>
          {b.kind === 'heart' &&
            b.parts.map((p) => (
              <motion.svg
                key={p.key}
                viewBox="0 0 100 92"
                width={p.size}
                height={p.size * 0.92}
                initial={{ x: p.x - p.size / 2, y: 1100, scale: 0.5, rotate: 0, opacity: 0 }}
                animate={{ x: [p.x - p.size / 2, p.x - p.size / 2 + p.tx * 0.5, p.x - p.size / 2 - p.tx * 0.3, p.x - p.size / 2 + p.tx], y: [1100, 760, 520, p.peak], scale: [0.5, 1, 1, 0.9], rotate: [0, p.spin, -p.spin, p.spin / 2], opacity: [0, 1, 0.85, 0] }}
                transition={{ duration: p.dur, delay: p.delay, ease: 'easeOut', times: [0, 0.3, 0.62, 1] }}
                style={{ position: 'absolute', left: 0, top: 0 }}
              >
                <path d={HEART_PATH} fill={p.colour} stroke="#1a1714" strokeWidth={6} strokeLinejoin="round" />
                <path d="M24 22 C18 26 16 32 17 38" fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={6} strokeLinecap="round" />
              </motion.svg>
            ))}
          {b.kind === 'clap' &&
            b.parts.map((p) => (
              <motion.div
                key={p.key}
                initial={{ x: p.x - p.size / 2, y: 1100, opacity: 0 }}
                animate={{ x: p.x - p.size / 2 + p.tx, y: [1100, 880, p.peak], opacity: [0, 1, 1, 0] }}
                transition={{ duration: p.dur, delay: p.delay, ease: 'easeOut', opacity: { duration: p.dur, delay: p.delay, times: [0, 0.15, 0.7, 1] } }}
                style={{ position: 'absolute', left: 0, top: 0, width: p.size, height: p.size }}
              >
                <motion.div animate={{ scale: [1, 1.22, 0.94, 1.22, 1], rotate: [p.spin, -p.spin, p.spin, -p.spin, p.spin] }} transition={{ duration: 0.55, repeat: Infinity, ease: 'easeInOut', delay: p.delay }} style={{ fontSize: p.size, lineHeight: 1, filter: 'drop-shadow(4px 5px 0 rgba(26,23,20,0.55))' }}>
                  👏
                </motion.div>
              </motion.div>
            ))}
          {b.kind === 'confetti' && (
            <>
              {[30, 1890].map((cx) => (
                <motion.div key={`puff${cx}`} initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 2.6, opacity: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }} style={{ position: 'absolute', left: cx - 70, top: 1010, width: 140, height: 140, borderRadius: '50%', border: '6px solid #fff4dc' }} />
              ))}
              {b.parts.map((p) => (
                <motion.span
                  key={p.key}
                  initial={{ x: p.x, y: 1090, rotate: 0, opacity: 1 }}
                  animate={{ x: [p.x, p.x + p.tx * 0.8, p.x + p.tx], y: [1090, p.peak, 1180], rotate: p.spin, opacity: [1, 1, 0.9] }}
                  transition={{ duration: p.dur, delay: p.delay, times: [0, 0.32, 1], ease: ['easeOut', 'easeIn'] }}
                  style={{ position: 'absolute', left: 0, top: 0, width: p.size, height: p.round ? p.size : p.size * 0.55, borderRadius: p.round ? '50%' : 2, background: p.colour, border: '2.5px solid #1a1714' }}
                />
              ))}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
