import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { ShotResult, SitdTvView } from '../../../engine/games/shotInTheDark/engine';
import { colourById } from '../../../shared/palette';
import type { ContestantPublic, TvView } from '../../../shared/types';
import { ContestantSlab } from '../../components/ContestantSlab';
import { BigCountdown } from '../../components/Countdown';
import { isRecent, spring } from '../../design/motion';
import { sequenceElapsed, stepDelay, useCue } from '../../design/sequence';
import { play } from '../../design/sound';
import { CARNIVAL } from '../../design/themes';
import { inkOutline } from '../../design/outline';
import { useServerNow, type ShowClient } from '../../net/client';

/**
 * Game 04 TV: retro carnival target game on deep green. Guesses are revealed
 * together and HELD (answer hidden) for banter; the host then reveals the answer
 * with a slot-machine rolling number, followed by escalating precision
 * celebrations — up to a full-screen BULLSEYE jackpot.
 */
type Props = { view: TvView; client: ShowClient };

export const fmt = (n: number) => n.toLocaleString('en-GB');

export { inkOutline };

// Results choreography (seconds from resultsAt)
/** Until T_REVEAL the answer is a magnitude-free scramble (no digit count, commas or decimals). */
const T_REVEAL = 1.9;
const T_SETTLE = 2.6;
const T_DETAILS = 2.9;
const T_TIERS = 3.6;
const T_BULLSEYE = 4.3;
const BULLSEYE_LEN = 3.4;

export const TIER_LABEL: Record<string, string> = {
  nice: 'Nice guess!',
  impressive: 'Impressively close!',
  ridiculous: 'Absolutely ridiculous!',
  bullseye: 'Bullseye!',
};

const greenStage: CSSProperties = { position: 'absolute', inset: 0, background: CARNIVAL.green, color: CARNIVAL.cream, overflow: 'hidden' };

/** Concentric target rings: the game's signature motif. */
export function Rings({ cx, cy, max = 1100, step = 110, style }: { cx: number; cy: number; max?: number; step?: number; style?: CSSProperties; spin?: boolean }) {
  const rings = [];
  for (let r = max, i = 0; r > 0; r -= step, i++) rings.push({ r, i });
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', ...style }} aria-hidden>
      {rings.map(({ r, i }) => (
        <circle key={r} cx={cx} cy={cy} r={r} fill={i % 2 ? '#1c4239' : '#16342e'} stroke="rgba(245,185,0,0.16)" strokeWidth={3} />
      ))}
    </svg>
  );
}

export function TargetIcon({ size = 54 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <circle cx="50" cy="50" r="46" fill={CARNIVAL.cream} stroke="#1a1714" strokeWidth="6" />
      <circle cx="50" cy="50" r="31" fill={CARNIVAL.vermilion} stroke="#1a1714" strokeWidth="5" />
      <circle cx="50" cy="50" r="15" fill={CARNIVAL.gold} stroke="#1a1714" strokeWidth="5" />
    </svg>
  );
}

function Header({ g }: { g: SitdTvView }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 110, top: 46, display: 'flex', alignItems: 'center', gap: 16 }}>
        <TargetIcon />
        <span className="display" style={{ fontSize: 46, color: CARNIVAL.gold, textTransform: 'uppercase', letterSpacing: '0.02em' }}>
          A Shot <span className="serif" style={{ textTransform: 'none', color: CARNIVAL.cream }}>in the</span> Dark
        </span>
      </div>
      <div data-testid="sitd-number" style={{ position: 'absolute', right: 110, top: 30, display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span className="label" style={{ color: CARNIVAL.gold, fontSize: 22 }}>Question</span>
        <span className="display" style={{ fontSize: 96, color: CARNIVAL.green, textShadow: inkOutline(3, CARNIVAL.cream) }}>{String(g.number).padStart(2, '0')}</span>
        <span className="display" style={{ fontSize: 40, color: CARNIVAL.cream, opacity: 0.5 }}>/{g.total}</span>
      </div>
    </>
  );
}

export function SitdTv({ view, client }: Props) {
  const g = view.game as SitdTvView;
  if (!g) return null;
  if (g.complete || !g.run) return <SitdComplete g={g} />;
  return <SitdStage view={view} client={client} g={g} />;
}

function qSize(text: string, small: boolean) {
  const n = text.length;
  if (small) return n < 80 ? 50 : n < 120 ? 44 : 38;
  return n < 60 ? 96 : n < 90 ? 84 : n < 120 ? 74 : 66;
}

function SitdStage({ view, client, g }: Props & { g: SitdTvView }) {
  const now = useServerNow(client, 100);
  const run = g.run!;
  const phase = run.status;
  const resultsElapsed = phase === 'results' ? sequenceElapsed(run.resultsAt, view.serverNow, 30_000) : 0;
  const liveElapsed = phase === 'results' && run.resultsAt ? (resultsElapsed === Infinity ? Infinity : (now - run.resultsAt) / 1000) : 0;
  const q = g.question;

  useCue('whoosh', run.startedAt, phase === 'open', view.serverNow, run.startedAt);
  useCue('lock', Object.values(run.locked).filter(Boolean).length, phase === 'open', view.serverNow, view.serverNow);
  useCue('reveal', run.guessesAt, phase === 'guesses', view.serverNow, run.guessesAt);
  useResultSounds(run.resultsAt, phase === 'results', view.serverNow, g.results);

  return (
    <div style={greenStage} data-testid="sitd-stage" data-phase={phase}>
      <Rings cx={1700} cy={1050} spin={phase === 'open'} />
      <div className="halftone" style={{ position: 'absolute', inset: 0, opacity: 0.25, filter: 'invert(1)' }} />
      <Header g={g} />

      {phase === 'ready' && (
        <motion.div data-testid="question-ready" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} style={{ position: 'absolute', left: 110, top: 260 }}>
          <div className="display" style={{ fontSize: 340, color: CARNIVAL.gold, textShadow: inkOutline(7, '#1a1714', 14), lineHeight: 0.9 }}>Q{g.number}</div>
          <div className="serif" style={{ fontSize: 90 }}>Take a shot…</div>
        </motion.div>
      )}

      {phase === 'open' && q && (
        <>
          <motion.p data-testid="question-text" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.soft} className="display" style={{ position: 'absolute', left: 110, top: 200, width: 1250, margin: 0, fontSize: qSize(q.text, false), lineHeight: 1.04, fontStretch: '85%', fontWeight: 760, textWrap: 'balance' as CSSProperties['textWrap'] }}>
            {q.text}
          </motion.p>
          <div style={{ position: 'absolute', right: 140, top: 230 }}>
            <BigCountdown client={client} deadline={run.deadline} total={g.guessSeconds} size={320} sound />
          </div>
          <div style={{ position: 'absolute', left: 110, right: 110, bottom: 50, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            {view.contestants.map((c) => (
              <ContestantSlab key={c.id} contestant={c} width={540} status={run.locked[c.id] ? '🔒 Guess locked in' : 'Thinking…'} />
            ))}
          </div>
        </>
      )}

      {(phase === 'guesses' || phase === 'results') && q && g.guesses && (
        <>
          <p className="display" style={{ position: 'absolute', left: 110, right: 110, top: 150, margin: 0, fontSize: qSize(q.text, true), lineHeight: 1.05, fontStretch: '88%', fontWeight: 720, textAlign: 'center', textWrap: 'balance' as CSSProperties['textWrap'] }}>
            {q.text}
          </p>
          <AnswerPanel g={g} elapsed={resultsElapsed} />
          <div style={{ position: 'absolute', left: 110, right: 110, top: 520, display: 'flex', justifyContent: 'space-between' }}>
            {view.contestants.map((c, i) => (
              <GuessCard
                key={c.id}
                c={c}
                index={i}
                guess={g.guesses![c.id] ?? null}
                unit={q.unit}
                result={g.results?.[c.id] ?? null}
                elapsed={resultsElapsed}
                fresh={isRecent(run.guessesAt, view.serverNow, 3000)}
              />
            ))}
          </div>
          {phase === 'results' && g.results && <BullseyeSequence contestants={view.contestants} results={g.results} liveElapsed={liveElapsed} />}
        </>
      )}
    </div>
  );
}

function AnswerPanel({ g, elapsed }: { g: SitdTvView; elapsed: number }) {
  const revealed = g.answer !== null;
  return (
    <div data-testid="sitd-answer-panel" style={{ position: 'absolute', left: 460, width: 1000, top: 270, height: 210, background: CARNIVAL.greenDeep, border: `6px solid ${CARNIVAL.gold}`, boxShadow: '12px 12px 0 #0b1a17', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
      <div className="label" style={{ position: 'absolute', top: -20, left: '50%', transform: 'translateX(-50%)', background: CARNIVAL.gold, color: '#1a1714', border: '4px solid #1a1714', padding: '4px 18px', fontSize: 22, whiteSpace: 'nowrap' }}>
        {revealed ? 'The answer' : 'The guesses are in'}
      </div>
      {revealed ? (
        <div data-testid="sitd-answer" data-value={g.answer} style={{ display: 'flex', alignItems: 'baseline', gap: 18 }}>
          <AnswerReveal value={g.answer!} elapsed={elapsed} />
          <span className="serif" style={{ fontSize: 46, color: CARNIVAL.cream }}>{g.question?.unit}</span>
        </div>
      ) : (
        <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.6, repeat: Infinity }} className="display" style={{ fontSize: 120, color: CARNIVAL.gold, letterSpacing: '0.1em' }}>
          ? ? ?
        </motion.div>
      )}
    </div>
  );
}

/**
 * The answer reveal. Final amendment 3.2: until T_REVEAL the panel shows a scramble
 * whose length, separators and decimals change every frame, so nothing about the
 * answer's magnitude leaks; only then do the real reels appear and settle (fast).
 */
function AnswerReveal({ value, elapsed }: { value: number; elapsed: number }) {
  const remaining = elapsed === Infinity ? 0 : Math.max(0, T_REVEAL - elapsed);
  const [revealed, setRevealed] = useState(remaining === 0);
  useEffect(() => {
    if (revealed) return;
    const t = setTimeout(() => setRevealed(true), remaining * 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!revealed) return <Scrambler size={140} />;
  return <RollingNumber value={value} size={140} delay={0} fast instant={elapsed === Infinity || elapsed > T_SETTLE + 1} />;
}

/** A random-length, random-format number, re-rolled ~16 times a second (presentation only). */
function scrambleText(): string {
  const r = Math.random();
  const len = 1 + Math.floor(Math.random() * 7);
  let digits = '';
  for (let i = 0; i < len; i++) digits += String(i === 0 && len > 1 ? 1 + Math.floor(Math.random() * 9) : Math.floor(Math.random() * 10));
  let out = r < 0.5 ? Number(digits).toLocaleString('en-GB') : digits;
  if (r > 0.75) out += '.' + String(Math.floor(Math.random() * 100)).padStart(1 + Math.floor(Math.random() * 2), '0');
  return out;
}

function Scrambler({ size }: { size: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const step = (t: number) => {
      if (t - last > 60 && ref.current) {
        ref.current.textContent = scrambleText();
        last = t;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <motion.span
      ref={ref}
      data-testid="sitd-scramble"
      className="display"
      animate={{ opacity: [0.65, 1, 0.65], scale: [0.97, 1.03, 0.97] }}
      transition={{ duration: 0.5, repeat: Infinity }}
      style={{ display: 'inline-block', minWidth: 600, textAlign: 'center', fontSize: size, lineHeight: 1.05, color: CARNIVAL.gold, fontVariantNumeric: 'tabular-nums', filter: 'blur(1.5px)' }}
      aria-hidden
    >
      ?
    </motion.span>
  );
}

/** Slot-machine reels: every digit spins, settling left to right. */
export function RollingNumber({ value, size, delay, instant, fast }: { value: number; size: number; delay: number; instant: boolean; fast?: boolean }) {
  const chars = fmt(value).split('');
  let k = 0;
  const h = size * 1.05;
  return (
    <span className="display" style={{ display: 'inline-flex', fontSize: size, lineHeight: `${h}px`, color: CARNIVAL.gold, fontVariantNumeric: 'tabular-nums' }} aria-label={fmt(value)}>
      {chars.map((ch, i) => {
        if (!/\d/.test(ch)) return <span key={i}>{ch}</span>;
        const d = Number(ch);
        const col = k++;
        return (
          <span key={i} style={{ display: 'inline-block', height: h, overflow: 'hidden', width: '0.62em', textAlign: 'center' }}>
            <motion.span
              style={{ display: 'flex', flexDirection: 'column' }}
              initial={instant ? { y: -(20 + d) * h } : { y: 0 }}
              animate={{ y: -(20 + d) * h }}
              transition={instant ? { duration: 0 } : fast ? { delay: delay + col * 0.05, duration: 0.5 + col * 0.03, ease: [0.12, 0.8, 0.3, 1] } : { delay: delay + col * 0.16, duration: 1.3 + col * 0.12, ease: [0.12, 0.8, 0.3, 1] }}
            >
              {Array.from({ length: 30 }, (_, n) => (
                <span key={n} style={{ height: h, display: 'block' }}>{n % 10}</span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

function CountUp({ to, fresh }: { to: number; fresh: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!fresh || !ref.current) return;
    const el = ref.current;
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 900);
      el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, fresh]);
  return <span ref={ref}>{fmt(to)}</span>;
}

function guessSize(n: number) {
  const len = fmt(n).length;
  return len <= 5 ? 120 : len <= 7 ? 100 : len <= 9 ? 82 : len <= 12 ? 62 : 48;
}

function GuessCard({ c, index, guess, unit, result, elapsed, fresh }: { c: ContestantPublic; index: number; guess: number | null; unit: string; result: ShotResult | null; elapsed: number; fresh: boolean }) {
  const col = colourById(c.colour);
  const tier = result?.tier ?? null;
  const shake = tier === 'ridiculous' || tier === 'bullseye';
  return (
    <motion.div
      data-testid={`sitd-card-${c.name}`}
      data-tier={tier ?? ''}
      initial={fresh ? { y: 300, opacity: 0, rotate: -6 } : false}
      animate={{ y: 0, opacity: 1, rotate: [-1.5, 1, -0.5][index], x: shake && elapsed !== Infinity ? [0, -14, 12, -8, 5, 0] : 0 }}
      transition={{ ...spring.pop, delay: fresh ? index * 0.18 : 0, x: { delay: stepDelay(T_TIERS, elapsed), duration: 0.5 } }}
      style={{ position: 'relative', width: 540, minHeight: 420, background: CARNIVAL.cream, color: '#1a1714', border: `6px solid ${tier === 'bullseye' ? CARNIVAL.gold : '#1a1714'}`, boxShadow: '12px 12px 0 #0b1a17' }}
    >
      {tier === 'ridiculous' && (
        <motion.div initial={{ scale: 0, rotate: 0 }} animate={{ scale: 1, rotate: 360 }} transition={{ delay: stepDelay(T_TIERS, elapsed), duration: 0.8 }} style={{ position: 'absolute', inset: -60, zIndex: 0, background: `repeating-conic-gradient(${CARNIVAL.gold} 0 10deg, ${CARNIVAL.vermilion} 10deg 20deg)`, borderRadius: '50%' }} />
      )}
      <div className="display" style={{ position: 'relative', zIndex: 1, background: col.hex, color: col.ink, padding: '10px 22px 12px', fontSize: c.name.length > 11 ? 46 : 56, textTransform: 'uppercase', borderBottom: '5px solid #1a1714', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {c.name}
      </div>
      <div style={{ position: 'relative', zIndex: 1, background: CARNIVAL.cream, padding: tier ? '16px 22px 58px' : '16px 22px 18px', textAlign: 'center' }}>
        <div className="label" style={{ color: '#4a433b' }}>Guess</div>
        {guess === null ? (
          <div className="display" style={{ fontSize: 72, color: '#9a9083', padding: '18px 0' }}>NO GUESS</div>
        ) : (
          <div className="display" data-testid={`sitd-guess-${c.name}`} style={{ fontSize: guessSize(guess), lineHeight: 1, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
            <CountUp to={guess} fresh={fresh} />
          </div>
        )}
        <div className="serif" style={{ fontSize: 28 }}>{guess === null ? '' : unit}</div>
        <AnimatePresence>
          {result && (
            <motion.div key="r" data-testid={`sitd-result-${c.name}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: stepDelay(T_DETAILS + index * 0.25, elapsed) }} style={{ marginTop: 10 }}>
              {result.guess !== null ? (
                <div style={{ fontSize: 28, fontWeight: 800 }}>
                  Off by {fmt(result.absError!)} · {result.pctError! < 0.01 && result.absError! > 0 ? '<0.01' : result.pctError!.toFixed(2)}%
                </div>
              ) : (
                <div style={{ fontSize: 28, fontWeight: 800 }}>No guess, no points</div>
              )}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
                <Chip bg={result.placement ? CARNIVAL.gold : '#d9cfbb'}>{result.rank === 1 ? 'Closest' : result.rank === 2 ? '2nd' : result.rank ? 'Furthest' : '—'} +{result.placement}</Chip>
                <Chip bg={result.precision ? CARNIVAL.vermilion : '#d9cfbb'} color={result.precision ? '#fff' : undefined}>Bonus +{result.precision}</Chip>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {result && (
        <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 10 }} transition={{ ...spring.pop, delay: stepDelay(T_DETAILS + 0.3 + index * 0.25, elapsed) }} className="display" data-testid={`sitd-total-${c.name}`} style={{ position: 'absolute', zIndex: 2, right: -34, top: -44, width: 140, height: 140, borderRadius: '50%', background: CARNIVAL.gold, border: '6px solid #1a1714', display: 'grid', placeItems: 'center', fontSize: 58, boxShadow: '6px 6px 0 #0b1a17' }}>
          +{result.total}
        </motion.div>
      )}
      {tier && <TierRibbon tier={tier} points={result?.precision ?? 0} delay={stepDelay(T_TIERS, elapsed)} />}
    </motion.div>
  );
}

function Chip({ children, bg, color }: { children: ReactNode; bg: string; color?: string }) {
  return (
    <span style={{ background: bg, color: color ?? '#1a1714', border: '3px solid #1a1714', padding: '2px 12px', fontWeight: 800, fontSize: 24, textTransform: 'uppercase' }}>{children}</span>
  );
}

/** Escalating precision banners: bigger, louder and wilder as the bonus grows. */
function TierRibbon({ tier, points, delay }: { tier: NonNullable<ShotResult['tier']>; points: number; delay: number }) {
  const style: Record<string, { size: number; bg: string; color: string; rot: number }> = {
    nice: { size: 34, bg: CARNIVAL.gold, color: '#1a1714', rot: -3 },
    impressive: { size: 40, bg: CARNIVAL.vermilion, color: '#fff', rot: -5 },
    ridiculous: { size: 44, bg: '#1a1714', color: CARNIVAL.gold, rot: -7 },
    bullseye: { size: 54, bg: CARNIVAL.gold, color: '#1a1714', rot: -6 },
  };
  const s = style[tier];
  return (
    <motion.div
      data-testid={`sitd-tier-${tier}`}
      initial={{ scale: tier === 'nice' ? 0.5 : 2.4, opacity: 0, rotate: s.rot * 3 }}
      animate={{ scale: 1, opacity: 1, rotate: s.rot }}
      transition={{ type: 'spring', stiffness: tier === 'nice' ? 400 : 650, damping: tier === 'nice' ? 20 : 14, delay }}
      className="display"
      style={{ position: 'absolute', zIndex: 2, left: -20, right: -20, bottom: -36, textAlign: 'center', background: s.bg, color: s.color, border: '5px solid #1a1714', boxShadow: '6px 6px 0 #0b1a17', fontSize: s.size, padding: '6px 10px 10px', textTransform: 'uppercase', whiteSpace: 'nowrap' }}
    >
      {TIER_LABEL[tier]} +{points}
    </motion.div>
  );
}

/** One full-screen jackpot per bullseye, played in turn so simultaneous bullseyes each get their moment. */
function BullseyeSequence({ contestants, results, liveElapsed }: { contestants: ContestantPublic[]; results: Record<string, ShotResult>; liveElapsed: number }) {
  const winners = contestants.filter((c) => results[c.id]?.tier === 'bullseye');
  if (!winners.length || liveElapsed === Infinity) return null;
  const idx = Math.floor((liveElapsed - T_BULLSEYE) / BULLSEYE_LEN);
  const active = liveElapsed >= T_BULLSEYE && idx < winners.length ? winners[idx] : null;
  return <AnimatePresence>{active && <BullseyeTakeover key={active.id} c={active} total={results[active.id].total} />}</AnimatePresence>;
}

const seeded = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function BullseyeTakeover({ c, total }: { c: ContestantPublic; total: number }) {
  const col = colourById(c.colour);
  const confettiColours = [CARNIVAL.gold, CARNIVAL.vermilion, CARNIVAL.cream, '#2f4fd8', '#36c28a', '#f78fb3'];
  return (
    <motion.div
      data-testid={`sitd-bullseye-${c.name}`}
      initial={{ clipPath: 'circle(0% at 50% 50%)' }}
      animate={{ clipPath: 'circle(150% at 50% 50%)' }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      transition={{ duration: 0.55, ease: [0.7, 0, 0.3, 1] }}
      style={{ position: 'absolute', inset: 0, zIndex: 90, background: col.hex, color: col.ink, overflow: 'hidden' }}
    >
      {[900, 720, 540, 360, 200].map((r, i) => (
        <motion.div
          key={r}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 200, damping: 14 }}
          style={{ position: 'absolute', left: 960 - r, top: 540 - r, width: r * 2, height: r * 2, borderRadius: '50%', border: '14px solid #1a1714', background: i % 2 ? CARNIVAL.cream : 'transparent', opacity: i % 2 ? 0.25 : 1 }}
        />
      ))}
      {Array.from({ length: 70 }, (_, i) => (
        <motion.span
          key={i}
          initial={{ y: -80 - seeded(i, 1) * 400, x: seeded(i, 2) * 1920, rotate: 0 }}
          animate={{ y: 1180, rotate: 360 + seeded(i, 3) * 720 }}
          transition={{ duration: 1.8 + seeded(i, 4) * 1.6, delay: seeded(i, 5) * 0.8, ease: 'linear' }}
          style={{ position: 'absolute', top: 0, left: 0, width: 16 + seeded(i, 6) * 18, height: 10 + seeded(i, 7) * 10, background: confettiColours[i % confettiColours.length], border: '2px solid #1a1714' }}
        />
      ))}
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <motion.div initial={{ scale: 0.2, rotate: -20 }} animate={{ scale: 1, rotate: -4 }} transition={{ ...spring.slam, delay: 0.25 }}>
          <div className="display" style={{ fontSize: 300, lineHeight: 0.9, textTransform: 'uppercase', color: CARNIVAL.gold, textShadow: inkOutline(8, '#1a1714', 18) }}>Bullseye!</div>
          <div className="display" style={{ fontSize: 110, textTransform: 'uppercase', marginTop: 20, background: '#1a1714', color: CARNIVAL.gold, padding: '6px 40px 14px', display: 'inline-block', transform: 'rotate(2deg)' }}>
            {c.name} +{total} points
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function useResultSounds(resultsAt: number | null, active: boolean, serverNow: number, results: Record<string, ShotResult> | null) {
  const last = useRef(resultsAt);
  useEffect(() => {
    if (!active || resultsAt === last.current) return;
    last.current = resultsAt;
    if (!isRecent(resultsAt, serverNow, 1500) || !results) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (sec: number, cue: Parameters<typeof play>[0]) => timers.push(setTimeout(() => play(cue), sec * 1000));
    at(0, 'drumroll');
    at(T_SETTLE, 'correct');
    const tiers = Object.values(results).map((r) => r.tier);
    const best = (['ridiculous', 'impressive', 'nice'] as const).find((t) => tiers.includes(t));
    if (best) at(T_TIERS, best);
    const bulls = tiers.filter((t) => t === 'bullseye').length;
    for (let i = 0; i < bulls; i++) at(T_BULLSEYE + i * BULLSEYE_LEN, 'bullseye');
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultsAt, active]);
}

function SitdComplete({ g }: { g: SitdTvView }) {
  return (
    <div style={greenStage} data-testid="game-complete">
      <Rings cx={960} cy={540} spin />
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div className="serif" style={{ fontSize: 80 }}>Lights up on</div>
          <div className="display" style={{ fontSize: 190, color: CARNIVAL.gold, textTransform: 'uppercase', lineHeight: 0.9, textShadow: inkOutline(6, '#1a1714', 12) }}>{g.gameTitle}</div>
          <div style={{ fontSize: 44, fontWeight: 700, marginTop: 20 }}>All {g.total} questions fired.</div>
        </div>
      </div>
    </div>
  );
}

export function SitdIntro({ number }: { number: string; title: string }) {
  return (
    <div style={greenStage} data-testid="game-intro">
      <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.1, ease: [0.2, 0.9, 0.3, 1] }} style={{ position: 'absolute', inset: 0 }}>
        <Rings cx={1440} cy={560} max={900} step={100} spin />
      </motion.div>
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring.slam, delay: 0.6 }} style={{ position: 'absolute', left: 1300, top: 420 }}>
        <TargetIcon size={280} />
      </motion.div>
      <div style={{ position: 'absolute', left: 110, top: 250, width: 1100 }}>
        <div className="label" style={{ fontSize: 30, color: CARNIVAL.gold }}>Game {String(number).padStart(2, '0')}</div>
        <motion.h1 data-testid="game-intro-title" initial={{ x: -200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring.soft} className="display" style={{ fontSize: 190, margin: '10px 0 30px', lineHeight: 0.88, textTransform: 'uppercase', color: CARNIVAL.gold, textShadow: inkOutline(6, '#1a1714', 12) }}>
          A Shot <span className="serif" style={{ textTransform: 'none', color: CARNIVAL.cream }}>in the</span> Dark
        </motion.h1>
        <p style={{ fontSize: 34, fontWeight: 650, maxWidth: 820, margin: 0 }}>Ten impossible numbers. Guess on your phone. Closest wins, get scarily close for a bonus.</p>
        <div style={{ marginTop: 20, border: `3px dashed ${CARNIVAL.cream}`, display: 'inline-block', padding: '8px 16px', fontSize: 24 }}>RULES / MINI-TRAILER PLACEHOLDER</div>
      </div>
    </div>
  );
}
