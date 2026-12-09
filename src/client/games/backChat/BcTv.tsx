import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { BcPublicTurn, BcTvPlay } from '../../../engine/games/backChat/engine';
import { colourById } from '../../../shared/palette';
import type { TvView } from '../../../shared/types';
import { Portrait } from '../../components/Portrait';
import { RulesScreen } from '../../components/RulesScreen';
import { isRecent, spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { useCue, useEventCue } from '../../design/sequence';
import { useServerNow, type ShowClient } from '../../net/client';
import { fetchClip, playBuffer, stopPlayback } from './audio';

/**
 * Game 09 Back Chat — TV. A late-night "rewind" studio: deep ink-violet,
 * hot coral, acid yellow and mint, mirrored typography and chunky waveforms;
 * each turn's betting window turns the room into a miniature emerald-and-gold
 * casino. The TV never shows the secret name before the verdict, never a
 * stake or prediction before settlement, and never a running total.
 */
export const BC = { bg: '#1c1238', bg2: '#2a1b52', coral: '#ff5a5f', yellow: '#ffd23f', mint: '#3ee6b0', cream: '#fff6e5', ink: '#140c26', felt: '#0d5a3c', felt2: '#0a4a31', gold: '#e8b84a', goldDark: '#a8781c' };
const INK = BC.ink;
const stage: CSSProperties = { position: 'absolute', inset: 0, background: BC.bg, color: BC.cream, overflow: 'hidden' };

type G = {
  viewer: 'tv';
  settings: { betSeconds: number; maxStake: number };
  order: string[];
  turn: BcPublicTurn;
  complete: boolean;
  history: { index: number; guesserId: string; championId: string | null; name: string; correct: boolean | null; points: number; settlements: { id: string; amount: number }[] }[];
};

export type Person = { id: string; name: string; colour: string; portrait: string | null };
export function usePeople(view: { contestants: { id: string; name: string; colour: string; portrait?: string | null }[] }, hostName: string, hostPortrait: string | null) {
  return (id: string | null | undefined): Person =>
    id === 'host'
      ? { id: 'host', name: hostName, colour: 'ink', portrait: hostPortrait }
      : (() => {
          const c = view.contestants.find((x) => x.id === id);
          return { id: id ?? '', name: c?.name ?? '—', colour: c?.colour ?? 'ink', portrait: c?.portrait ?? null };
        })();
}

/** Mirrored ("backwards") display text. */
export function Backwards({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <span style={{ display: 'inline-block', transform: 'scaleX(-1)', ...style }}>{children}</span>;
}

/** A chunky flat waveform that dances while `active`. */
export function Wave({ bars = 28, active, colour = BC.mint, height = 160, width = 900, reverse = false }: { bars?: number; active: boolean; colour?: string; height?: number; width?: number; reverse?: boolean }) {
  const w = width / bars;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: w * 0.28, height, width, flexDirection: reverse ? 'row-reverse' : 'row' }} aria-hidden>
      {Array.from({ length: bars }, (_, i) => {
        const base = 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6));
        return (
          <motion.div
            key={i}
            animate={active ? { scaleY: [base, 0.15 + Math.random() * 0.85, base] } : { scaleY: base * 0.35 }}
            transition={active ? { duration: 0.35 + (i % 5) * 0.07, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
            style={{ width: w * 0.72, height, background: colour, border: `4px solid ${INK}`, borderRadius: 8, transformOrigin: 'center' }}
          />
        );
      })}
    </div>
  );
}

function Title({ turn }: { turn: BcPublicTurn }) {
  return (
    <div style={{ position: 'absolute', left: 90, right: 90, top: 46, display: 'flex', alignItems: 'center', zIndex: 4 }}>
      <span className="display" style={{ fontSize: 50, color: BC.yellow, textShadow: inkOutline(3, INK, 6), letterSpacing: '0.02em' }}>
        BACK <Backwards style={{ color: BC.coral }}>CHAT</Backwards>
      </span>
      <div style={{ flex: 1 }} />
      <span className="display" data-testid="bc-turn-count" style={{ fontSize: 36, background: BC.cream, color: INK, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '2px 18px 6px', marginRight: 330 }}>
        TURN {turn.index + 1}<span style={{ opacity: 0.45 }}> / {turn.total}</span>
      </span>
    </div>
  );
}

function Who({ p, size = 300, label, tilt = 0, delay = 0 }: { p: Person; size?: number; label?: string; tilt?: number; delay?: number }) {
  const col = colourById(p.colour);
  return (
    <motion.div initial={{ y: 80, opacity: 0, rotate: tilt * 2 }} animate={{ y: 0, opacity: 1, rotate: tilt }} transition={{ ...spring.pop, delay }} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      {label && <div className="label" style={{ color: BC.yellow, fontSize: 24, letterSpacing: '0.2em' }}>{label}</div>}
      <Portrait src={p.portrait} name={p.name} colour={p.colour} size={size} border={10} />
      <div className="display" style={{ fontSize: Math.max(44, size * 0.2), background: col.hex, color: col.ink, border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '2px 22px 8px', textTransform: 'uppercase', marginTop: -10 }}>{p.name}</div>
    </motion.div>
  );
}

const Big = ({ children, colour = BC.cream, size = 110, style }: { children: ReactNode; colour?: string; size?: number; style?: CSSProperties }) => (
  <div className="display" style={{ fontSize: size, lineHeight: 0.95, color: colour, textShadow: inkOutline(5, INK, 10), textTransform: 'uppercase', textAlign: 'center', ...style }}>{children}</div>
);

/** TV playback of the reconstruction / original, driven by the server's tvPlay command (never replayed on reconnect). */
function useTvAudio(tvPlay: BcTvPlay | null, client: ShowClient, mode: 'live' | 'rehearsal' | undefined) {
  const last = useRef<number | null>(tvPlay?.seq ?? null);
  useEffect(() => {
    if (!tvPlay || tvPlay.seq === last.current) return;
    last.current = tvPlay.seq;
    if (tvPlay.kind === 'stop' || !tvPlay.clipId || !tvPlay.clip) {
      stopPlayback();
      return;
    }
    const late = Math.max(0, (client.now() - tvPlay.at) / 1000);
    if (late * 1000 > tvPlay.durationMs - 50) return;
    const kind = tvPlay.clip;
    void fetchClip(client, mode, tvPlay.clipId, kind).then(
      (buf) => playBuffer(buf, `${tvPlay.clipId}:${kind}`, late + (client.now() - tvPlay.at) / 1000 - late, true),
      () => undefined,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tvPlay?.seq]);
  useEffect(() => () => stopPlayback(), []);
}

export function BcTv({ view, client }: { view: TvView; client: ShowClient }) {
  const g = view.game as G | null;
  const now = useServerNow(client, 100);
  const person = usePeople(view, view.social.hostName, view.production?.media?.hostPortrait ?? null);
  useTvAudio(g?.turn.tvPlay ?? null, client, view.mode);
  if (!g) return <div style={stage} />;
  const t = g.turn;
  if (g.complete) return <Recap g={g} person={person} />;
  const guesser = person(t.guesserId);
  const champion = t.championId ? person(t.championId) : null;
  const playing = !!t.tvPlay && t.tvPlay.kind === 'play' && now < t.tvPlay.at + t.tvPlay.durationMs + 200;
  return (
    <div style={stage} data-testid="bc-tv" data-stage={t.stage}>
      <Rewind />
      <Title turn={t} />
      <AnimatePresence mode="wait">
        <motion.div key={`${t.index}-${scene(t)}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} style={{ position: 'absolute', inset: 0 }}>
          {scene(t) === 'champion' && <ChampionScene guesser={guesser} />}
          {scene(t) === 'seat' && <SeatScene guesser={guesser} champion={champion!} />}
          {scene(t) === 'record' && <RecordScene guesser={guesser} champion={champion!} done={t.hasOriginal} />}
          {scene(t) === 'listen' && <ListenScene guesser={guesser} playing={playing} />}
          {scene(t) === 'casino' && <Casino g={g} t={t} now={now} person={person} />}
          {scene(t) === 'reveal' && <RevealScene guesser={guesser} playing={playing} revealed={t.revealedAt !== null} />}
          {scene(t) === 'verdict' && <VerdictScene t={t} guesser={guesser} person={person} now={now} playing={playing} />}
          {scene(t) === 'skipped' && <Big style={{ position: 'absolute', left: 0, right: 0, top: 440 }}>Turn skipped</Big>}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const scene = (t: BcPublicTurn) => {
  if (t.stage === 'betting') return 'casino';
  if (t.stage === 'reveal' && t.revealedAt === null && t.betting?.closedAt && isRecentClose(t)) return 'casino';
  return t.stage === 'reveal' ? 'reveal' : t.stage;
};
// Bets Closed lingers for a moment before the reveal scene.
const isRecentClose = (t: BcPublicTurn) => !!t.betting?.closedAt && Date.now() - t.betting.closedAt < 1800;

function Rewind() {
  // Big flat rewind chevrons drifting backwards across the back wall.
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, opacity: 0.16, overflow: 'hidden' }}>
      {Array.from({ length: 6 }, (_, row) => (
        <motion.div key={row} initial={{ x: 0 }} animate={{ x: -480 }} transition={{ duration: 9 + row, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', top: row * 190 - 40, left: 0, whiteSpace: 'nowrap', fontSize: 200, lineHeight: 1, color: row % 2 ? BC.coral : BC.mint }} className="display">
          {'◀◀ '.repeat(14)}
        </motion.div>
      ))}
    </div>
  );
}

function ChampionScene({ guesser }: { guesser: Person }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 200, display: 'flex', justifyContent: 'center' }}>
        <Who p={guesser} size={360} label="Guessing now" />
      </div>
      <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.4 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 90 }}>
        <Big size={86} colour={BC.yellow}>Choosing a champion…</Big>
      </motion.div>
    </>
  );
}

function SeatScene({ guesser, champion }: { guesser: Person; champion: Person }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 190, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 120 }}>
        <Who p={guesser} size={300} label="Guesser" tilt={-2} />
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring.slam, delay: 0.3 }} className="display" style={{ fontSize: 150, color: BC.coral, textShadow: inkOutline(5, INK, 10) }}>&amp;</motion.div>
        <Who p={champion} size={300} label="Champion" tilt={2} delay={0.15} />
      </div>
      <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.6 }} style={{ position: 'absolute', left: 260, right: 260, bottom: 70, background: BC.yellow, color: INK, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '20px 30px 26px', textAlign: 'center', transform: 'rotate(-1deg)' }}>
        <div className="display" style={{ fontSize: 76, lineHeight: 1 }}>🎧 {guesser.name}: to the guessing seat</div>
        <div style={{ fontSize: 34, fontWeight: 750, marginTop: 6 }}>Headphones on — no peeking, no listening in.</div>
      </motion.div>
    </>
  );
}

function RecordScene({ guesser, champion, done }: { guesser: Person; champion: Person; done: boolean }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 160, top: 220 }}>
        <Who p={champion} size={330} label="Champion" tilt={-2} />
      </div>
      <div style={{ position: 'absolute', left: 760, right: 120, top: 250, display: 'flex', flexDirection: 'column', gap: 34 }}>
        <Big size={96} colour={BC.yellow} style={{ textAlign: 'left' }}>{done ? 'Got it.' : 'Recording the secret name…'}</Big>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
          <motion.div animate={done ? { scale: 1 } : { scale: [1, 1.12, 1] }} transition={{ duration: 0.9, repeat: done ? 0 : Infinity }} style={{ width: 120, height: 120, borderRadius: '50%', background: done ? BC.mint : BC.coral, border: `8px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: 64 }}>🎙️</motion.div>
          <Wave active={!done} width={760} height={130} colour={BC.coral} />
        </div>
        <div style={{ fontSize: 36, fontWeight: 750, opacity: 0.85 }}>🎧 {guesser.name} can’t hear a thing. Can they?</div>
      </div>
    </>
  );
}

function ListenScene({ guesser, playing }: { guesser: Person; playing: boolean }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 170, display: 'flex', justifyContent: 'center' }}>
        <Who p={guesser} size={280} label="Back in their seat" />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 640, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30 }}>
        <Wave active={playing} width={1300} height={120} colour={BC.mint} reverse />
        <Big size={80} colour={BC.mint}>
          <Backwards>{playing ? 'Playing backwards' : 'Listen backwards'}</Backwards>
        </Big>
        <div style={{ fontSize: 36, fontWeight: 750 }}>Headphones off. {guesser.name} plays it as many times as they like — then one attempt to say it back.</div>
      </div>
    </>
  );
}

/** The miniature casino every turn: emerald felt, gold, chips, a 20-second clock and statuses only. */
function Casino({ g, t, now, person }: { g: G; t: BcPublicTurn; now: number; person: (id: string) => Person }) {
  const b = t.betting!;
  const closed = b.closedAt !== null;
  const left = Math.max(0, Math.ceil((b.deadline - now) / 1000));
  const frac = closed ? 0 : Math.max(0, Math.min(1, (b.deadline - now) / (g.settings.betSeconds * 1000)));
  useEventCue('betFlash', b.openedAt, now);
  useCue('tick', closed ? null : left, !closed && left <= 5 && left > 0, now, now);
  useEventCue('lock', b.closedAt, now);
  const bettors = Object.keys(b.status);
  return (
    <div style={{ position: 'absolute', inset: 0, background: BC.felt }} data-testid="bc-casino" data-closed={closed ? 'yes' : 'no'}>
      <Felt />
      <Chips />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 60, textAlign: 'center' }}>
        <motion.div initial={{ scale: 2.2, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={spring.slam} className="display" style={{ display: 'inline-block', fontSize: 132, color: BC.gold, textShadow: inkOutline(6, INK, 12), letterSpacing: '0.02em' }}>
          BETS ARE OPEN
        </motion.div>
        <div style={{ fontSize: 34, fontWeight: 800, color: BC.cream, marginTop: 4 }}>Will {person(t.guesserId).name} get it right? Up to {g.settings.maxStake} points, on your phone.</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 360, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 120 }}>
        {bettors.slice(0, 1).map((id) => <Bettor key={id} p={person(id)} status={b.status[id]} />)}
        <Clock left={left} frac={frac} closed={closed} />
        {bettors.slice(1).map((id) => <Bettor key={id} p={person(id)} status={b.status[id]} />)}
      </div>
      <AnimatePresence>
        {closed && (
          <motion.div key="closed" initial={{ scale: 3, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} transition={spring.slam} data-testid="bc-bets-closed" style={{ position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center' }}>
            <span className="display" style={{ fontSize: 150, color: BC.cream, background: '#b3262c', border: `10px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '0 50px 14px' }}>BETS CLOSED</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Felt() {
  return (
    <svg aria-hidden width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
      <ellipse cx={960} cy={1150} rx={1250} ry={560} fill={BC.felt2} stroke={BC.gold} strokeWidth={14} />
      <ellipse cx={960} cy={1150} rx={1180} ry={500} fill="none" stroke={BC.goldDark} strokeWidth={4} strokeDasharray="18 16" />
      {Array.from({ length: 9 }, (_, i) => (
        <text key={i} x={130 + i * 210} y={1030} fontSize={70} fill={BC.felt} stroke={BC.goldDark} strokeWidth={2} fontFamily="serif">{['♠', '♥', '♣', '♦'][i % 4]}</text>
      ))}
    </svg>
  );
}

function Chips() {
  const chips = [
    { x: 120, y: 170, c: BC.coral, d: 0.1 },
    { x: 1700, y: 200, c: BC.gold, d: 0.25 },
    { x: 220, y: 760, c: BC.mint, d: 0.4 },
    { x: 1600, y: 780, c: BC.cream, d: 0.55 },
    { x: 1460, y: 120, c: BC.yellow, d: 0.7 },
  ];
  return (
    <>
      {chips.map((k, i) => (
        <motion.div key={i} initial={{ y: -500, rotate: -180 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 13, delay: k.d }} style={{ position: 'absolute', left: k.x, top: k.y }}>
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 14 + i * 3, repeat: Infinity, ease: 'linear' }} style={{ width: 120, height: 120, borderRadius: '50%', background: k.c, border: `8px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, display: 'grid', placeItems: 'center' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', border: `6px dashed ${INK}`, opacity: 0.6 }} />
          </motion.div>
        </motion.div>
      ))}
      {['A♠', 'K♥', 'Q♣'].map((card, i) => (
        <motion.div key={card} initial={{ x: 900, y: -300, rotate: 40 }} animate={{ x: 0, y: 0, rotate: -12 + i * 12 }} transition={{ ...spring.soft, delay: 0.3 + i * 0.12 }} style={{ position: 'absolute', left: 820 + i * 70, top: 760, width: 140, height: 200, background: BC.cream, border: `6px solid ${INK}`, borderRadius: 14, boxShadow: `6px 6px 0 ${INK}`, display: 'grid', placeItems: 'center', fontSize: 64, color: i === 1 ? '#c8102e' : INK }} className="display">
          {card}
        </motion.div>
      ))}
    </>
  );
}

function Clock({ left, frac, closed }: { left: number; frac: number; closed: boolean }) {
  const r = 150;
  const C = 2 * Math.PI * r;
  return (
    <div data-testid="bc-clock" style={{ position: 'relative', width: 380, height: 380 }}>
      <svg width={380} height={380} viewBox="0 0 380 380" aria-hidden>
        <circle cx={190} cy={190} r={r + 24} fill={INK} />
        <circle cx={190} cy={190} r={r} fill={BC.felt2} stroke={BC.goldDark} strokeWidth={30} />
        <circle cx={190} cy={190} r={r} fill="none" stroke={left <= 5 && !closed ? BC.coral : BC.gold} strokeWidth={30} strokeDasharray={`${C * frac} ${C}`} transform="rotate(-90 190 190)" style={{ transition: 'stroke-dasharray 0.12s linear' }} />
      </svg>
      <div className="display" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: closed ? 76 : 170, color: BC.cream, textShadow: inkOutline(5, INK, 10) }}>{closed ? '🔒' : left}</div>
    </div>
  );
}

const STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  deciding: { label: 'Deciding…', bg: BC.cream, fg: INK },
  locked: { label: '🔒 Bet locked', bg: BC.gold, fg: INK },
  skipped: { label: 'Sitting out', bg: '#6d7b74', fg: '#fff' },
  none: { label: 'No bet', bg: '#6d7b74', fg: '#fff' },
};

function Bettor({ p, status }: { p: Person; status: string }) {
  const s = STATUS[status] ?? STATUS.deciding;
  return (
    <div data-testid={`bc-bettor-${p.id}`} data-status={status} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
      <Portrait src={p.portrait} name={p.name} colour={p.colour} size={230} border={10} />
      <div className="display" style={{ fontSize: 50, color: BC.cream, textShadow: inkOutline(3, INK, 6), textTransform: 'uppercase' }}>{p.name}</div>
      <motion.div key={status} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={spring.pop} className="display" style={{ fontSize: 38, background: s.bg, color: s.fg, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '2px 18px 6px', minWidth: 260, textAlign: 'center' }}>
        {status === 'deciding' ? <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 1, repeat: Infinity }}>{s.label}</motion.span> : s.label}
      </motion.div>
    </div>
  );
}

function RevealScene({ guesser, playing, revealed }: { guesser: Person; playing: boolean; revealed: boolean }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 140, top: 230 }}>
        <Who p={guesser} size={300} label="Guesser" tilt={-2} />
      </div>
      <div style={{ position: 'absolute', left: 700, right: 100, top: 250, display: 'flex', flexDirection: 'column', gap: 40 }} data-testid="bc-reveal" data-playing={playing ? 'yes' : 'no'}>
        <Big size={88} colour={BC.yellow} style={{ textAlign: 'left' }}>{playing ? 'The reconstruction' : revealed ? 'Well? Who is it?' : 'Their attempt, reversed…'}</Big>
        <Wave active={playing} width={1000} height={200} colour={BC.mint} />
        {!playing && revealed && <div style={{ fontSize: 40, fontWeight: 800 }}>{guesser.name}: one answer, out loud.</div>}
      </div>
    </>
  );
}

function VerdictScene({ t, guesser, person, now, playing }: { t: BcPublicTurn; guesser: Person; person: (id: string) => Person; now: number; playing: boolean }) {
  const v = t.verdict!;
  useEventCue(v.correct ? 'tuneWin' : 'nope', v.at, now);
  useEventCue(v.settlements.length ? 'chaching' : 'whoosh', v.at, now, 1600);
  const fresh = isRecent(v.at, now, 4000);
  return (
    <div data-testid="bc-verdict" data-correct={v.correct ? 'yes' : 'no'} data-points={v.points}>
      <motion.div initial={fresh ? { scale: 2.6, opacity: 0, rotate: -10 } : false} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={spring.slam} style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center' }}>
        <div className="label" style={{ color: BC.yellow, fontSize: 28, letterSpacing: '0.25em' }}>The name was</div>
        <div className="display" data-testid="bc-answer" style={{ display: 'inline-block', fontSize: v.name.length > 14 ? 130 : 160, lineHeight: 1, color: INK, background: BC.cream, border: `10px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '10px 50px 24px', marginTop: 14, textTransform: 'uppercase' }}>{v.name}</div>
      </motion.div>
      <motion.div initial={fresh ? { x: -800 } : false} animate={{ x: 0 }} transition={{ ...spring.slam, delay: fresh ? 0.6 : 0 }} style={{ position: 'absolute', left: 140, top: 540, display: 'flex', alignItems: 'center', gap: 40 }}>
        <Portrait src={guesser.portrait} name={guesser.name} colour={guesser.colour} size={220} border={10} />
        <div>
          <div className="display" style={{ fontSize: 120, lineHeight: 0.9, color: v.correct ? BC.mint : BC.coral, textShadow: inkOutline(5, INK, 10) }}>{v.correct ? 'CORRECT!' : 'NOPE.'}</div>
          <div className="display" data-testid="bc-points" style={{ fontSize: 80, color: BC.cream, textShadow: inkOutline(4, INK, 8) }}>{v.correct ? `+${v.points} points` : 'No points'}</div>
        </div>
      </motion.div>
      <div style={{ position: 'absolute', right: 120, top: 560, display: 'flex', flexDirection: 'column', gap: 22 }} data-testid="bc-settlements">
        {v.settlements.map((s, i) => {
          const p = person(s.id);
          const win = s.amount > 0;
          return (
            <motion.div key={s.id} initial={fresh ? { x: 700, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.pop, delay: fresh ? 1.4 + i * 0.25 : 0 }} style={{ display: 'flex', alignItems: 'center', gap: 20, background: BC.felt, border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '10px 24px 10px 12px' }}>
              <Portrait src={p.portrait} name={p.name} colour={p.colour} size={96} border={6} shadow={false} />
              <span className="display" style={{ fontSize: 44, color: BC.cream, textTransform: 'uppercase' }}>{p.name}</span>
              <span className="display" style={{ fontSize: 64, color: win ? BC.gold : BC.coral, textShadow: inkOutline(3, INK, 6), minWidth: 130, textAlign: 'right' }}>{win ? `+${s.amount}` : `−${Math.abs(s.amount)}`}</span>
            </motion.div>
          );
        })}
      </div>
      {!v.correct && (
        <div style={{ position: 'absolute', left: 140, bottom: 60, display: 'flex', alignItems: 'center', gap: 26 }} data-testid="bc-original" data-playing={playing ? 'yes' : 'no'}>
          <span className="display" style={{ fontSize: 40, color: BC.yellow }}>{playing ? '▶ What it really sounded like' : 'The original'}</span>
          <Wave active={playing} width={600} height={70} bars={20} colour={BC.yellow} />
        </div>
      )}
    </div>
  );
}

function Recap({ g, person }: { g: G; person: (id: string) => Person }) {
  const byGuesser = g.order.map((id) => ({ p: person(id), turns: g.history.filter((h) => h.guesserId === id) }));
  return (
    <div style={stage} data-testid="bc-recap">
      <Rewind />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 60 }}>
        <Big size={110} colour={BC.yellow}>That’s Back Chat</Big>
      </div>
      <div style={{ position: 'absolute', left: 100, right: 100, top: 260, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 40 }}>
        {byGuesser.map(({ p, turns }) => (
          <div key={p.id} style={{ background: BC.bg2, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 14 }}>
              <Portrait src={p.portrait} name={p.name} colour={p.colour} size={90} border={6} shadow={false} />
              <span className="display" style={{ fontSize: 48, textTransform: 'uppercase' }}>{p.name}</span>
            </div>
            {turns.map((h) => (
              <div key={h.index} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 30, fontWeight: 750, padding: '6px 0', borderTop: '2px solid rgba(255,255,255,0.15)' }}>
                <span>{h.correct === null ? '—' : h.correct ? '✓' : '✗'} {h.name}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function RuleVisual({ top, line, colour, felt = false }: { top: string; line: ReactNode; colour: string; felt?: boolean }) {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, background: felt ? BC.felt : 'transparent' }}>
      <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.6, repeat: Infinity }} style={{ fontSize: 120, lineHeight: 1 }}>{top}</motion.div>
      <div className="display" style={{ fontSize: 58, color: colour, textShadow: inkOutline(3, INK, 6) }}>{line}</div>
    </div>
  );
}

/** The ready card (rules screen) — the full walkthrough is the animated demo. */
export function BcIntro({ number }: { number: string; title: string }) {
  return (
    <RulesScreen
      number={number}
      palette={{ bg: BC.bg, text: BC.cream, title: BC.yellow, accent: BC.coral, panel: BC.cream, panelText: INK, ink: INK }}
      backdrop={<Rewind />}
      title={<>Back <Backwards style={{ color: BC.coral }}>Chat</Backwards></>}
      tagline="Say it. Reverse it. Guess it."
      steps={[
        { heading: 'Pick a champion', body: <>They privately record a famous name. You hear it <b>backwards</b> — as often as you like.</>, visual: <RuleVisual top="🎙️" line={<Backwards>EMAN</Backwards>} colour={BC.coral} /> },
        { heading: 'One attempt', body: <>Say what you heard, backwards. We reverse <b>your</b> attempt — and the room hears it.</>, visual: <RuleVisual top="🔁" line="ONE GO" colour={BC.mint} /> },
        { heading: 'Bets are open', body: <>The other two get <b>20 seconds</b> to bet up to <b>20 points</b>: will you get it? Name it right: <b>+10</b>.</>, visual: <RuleVisual top="🎰" line="20s · 1–20" colour={BC.gold} felt /> },
      ]}
    />
  );
}
