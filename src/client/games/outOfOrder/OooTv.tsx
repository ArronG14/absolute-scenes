import { motion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { OooTvView, OrderResult } from '../../../engine/games/outOfOrder/engine';
import { colourById } from '../../../shared/palette';
import type { ContestantPublic, TvView } from '../../../shared/types';
import { ContestantSlab } from '../../components/ContestantSlab';
import { BigCountdown } from '../../components/Countdown';
import { isRecent, spring } from '../../design/motion';
import { sequenceElapsed, stepDelay, useCue } from '../../design/sequence';
import { play } from '../../design/sound';
import { CARD_COLOURS } from '../../design/themes';
import { inkOutline } from '../../design/outline';
import { useServerNow, type ShowClient } from '../../net/client';

/**
 * Game 03 TV: physical playing cards on a scrapbook timeline. Signature moment:
 * the cards lift and travel one by one into chronological order, then each gets
 * its date rubber-stamped.
 */
type Props = { view: TvView; client: ShowClient };

const CARD_W = 318;
const CARD_H = 430;
const GAP = 28;
const LEFT = 112;
const TOP = 236;
const slotX = (slot: number) => LEFT + slot * (CARD_W + GAP);
const TILTS = [-2.2, 1.6, -1.1, 2.1, -1.6];

// Reveal choreography (seconds from revealedAt)
const T_TRAVEL = 0.5;
const T_TRAVEL_STEP = 0.5;
const T_DATES = T_TRAVEL + 5 * T_TRAVEL_STEP + 0.3;
const T_DATE_STEP = 0.4;
const T_RESULTS = T_DATES + 5 * T_DATE_STEP + 0.3;
const T_PERFECT = T_RESULTS + 0.5;

const scrapbook: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background: '#f4ead6',
  backgroundImage:
    'linear-gradient(rgba(127,155,200,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(127,155,200,0.16) 1px, transparent 1px)',
  backgroundSize: '48px 48px',
};

export function cardFont(text: string) {
  const n = text.length;
  return n <= 28 ? 42 : n <= 45 ? 37 : n <= 62 ? 32 : n <= 80 ? 28 : 25;
}

export function OooTv({ view, client }: Props) {
  const g = view.game as OooTvView;
  if (!g) return null;
  if (g.complete || !g.run) return <OooComplete g={g} />;
  return <OooTable view={view} client={client} g={g} />;
}

function Header({ g, right }: { g: OooTvView; right?: React.ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 40, display: 'flex', alignItems: 'flex-start', gap: 30 }}>
      <div style={{ flex: 1 }}>
        <div className="display" style={{ fontSize: 76, textTransform: 'uppercase', lineHeight: 0.9 }}>
          Out <span className="serif" style={{ textTransform: 'none', fontSize: 64 }}>of</span> Order
        </div>
        <div className="serif" style={{ fontSize: 44, marginTop: 10 }}>{g.instruction}</div>
      </div>
      <div
        className="display"
        data-testid="ooo-set-number"
        style={{ background: '#e8b62d', border: '5px solid var(--ink)', boxShadow: 'var(--drop)', padding: '6px 22px 10px', fontSize: 48, transform: 'rotate(3deg)', marginTop: 8 }}
      >
        SET {g.number}/{g.total}
      </div>
      {right}
    </div>
  );
}

function OooTable({ view, client, g }: Props & { g: OooTvView }) {
  const now = useServerNow(client, 250);
  const run = g.run!;
  const events = g.events;
  const revealed = run.status === 'revealed' && g.reveal;
  const elapsed = revealed ? sequenceElapsed(run.revealedAt, view.serverNow, 20_000) : 0;
  const entering = run.status === 'open' && isRecent(run.startedAt, view.serverNow, 3000);
  const arranging = run.status === 'open' && run.opensAt !== null && now >= run.opensAt;
  const answer = g.reveal?.answer ?? [];

  useCue('shuffle', run.startedAt, run.status === 'open', view.serverNow, run.startedAt);
  useCue('lock', Object.values(run.locked).filter(Boolean).length, run.status === 'open', view.serverNow, view.serverNow);
  useRevealSounds(run.revealedAt, !!revealed, view.serverNow, g.reveal?.results);

  return (
    <div style={scrapbook} data-testid="ooo-table">
      <Header g={g} right={run.status === 'open' ? <div style={{ marginTop: -14 }}><BigCountdown client={client} deadline={run.deadline} startsAt={run.opensAt} total={g.arrangeSeconds} size={170} sound={arranging} /></div> : null} />

      {run.status === 'ready' && (
        <div data-testid="ooo-ready" style={{ position: 'absolute', left: LEFT, right: LEFT, top: TOP + 60, display: 'flex', gap: GAP }}>
          {CARD_COLOURS.map((c, i) => (
            <div key={i} style={{ width: CARD_W, height: CARD_H - 80, background: c, border: '6px solid var(--ink)', boxShadow: 'var(--drop-l)', transform: `rotate(${TILTS[i]}deg)`, display: 'grid', placeItems: 'center', backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.18) 0 14px, transparent 14px 28px)' }}>
              <span className="display" style={{ fontSize: 150, color: 'var(--paper)', textShadow: inkOutline(5) }}>?</span>
            </div>
          ))}
        </div>
      )}

      {events?.map((e, displayIdx) => {
        const chrono = answer.indexOf(e.id);
        const slot = revealed ? chrono : displayIdx;
        const travelDelay = stepDelay(T_TRAVEL + chrono * T_TRAVEL_STEP, elapsed);
        const instant = elapsed === Infinity;
        return (
          <motion.div
            key={e.id}
            data-testid={`ooo-card-${e.id}`}
            data-slot={slot}
            initial={entering ? { x: slotX(displayIdx), y: 760, rotate: TILTS[displayIdx] * 6, opacity: 0 } : false}
            animate={{
              x: slotX(slot),
              y: revealed && !instant ? [0, -110, -110, 0] : 0,
              rotate: revealed ? 0 : TILTS[displayIdx],
              scale: revealed && !instant ? [1, 1.08, 1.08, 1] : 1,
              // The travelling card always rides on top, then settles in chronological stacking order.
              zIndex: revealed && !instant ? [1, 50, 50, 20 + chrono] : revealed ? 20 + chrono : 1,
              opacity: 1,
            }}
            transition={
              revealed
                ? { duration: instant ? 0 : 0.6, delay: travelDelay, times: [0, 0.25, 0.75, 1], ease: 'easeInOut', x: { duration: instant ? 0 : 0.6, delay: travelDelay, ease: [0.5, 0, 0.3, 1] }, zIndex: { duration: instant ? 0 : 0.6, delay: travelDelay, times: [0, 0.05, 0.95, 1] } }
                : { ...spring.soft, delay: entering ? displayIdx * 0.13 : 0 }
            }
            style={{
              position: 'absolute',
              left: 0,
              top: TOP,
              width: CARD_W,
              height: CARD_H,
              background: CARD_COLOURS[displayIdx],
              border: '6px solid var(--ink)',
              boxShadow: '10px 10px 0 var(--ink)',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <span className="display" style={{ alignSelf: 'flex-start', width: 64, height: 64, display: 'grid', placeItems: 'center', background: 'var(--paper)', border: '4px solid var(--ink)', borderRadius: '50%', fontSize: 40 }}>
              {e.label}
            </span>
            <p style={{ margin: '18px 0 0', fontSize: cardFont(e.text), fontWeight: 760, lineHeight: 1.08, color: 'var(--ink)', textWrap: 'balance' as CSSProperties['textWrap'] }}>{e.text}</p>
            {revealed && (
              <motion.div
                data-testid={`ooo-date-${e.id}`}
                initial={instant ? false : { scale: 2.6, opacity: 0, rotate: 8 }}
                animate={{ scale: 1, opacity: 1, rotate: -7 }}
                transition={{ type: 'spring', stiffness: 700, damping: 22, delay: stepDelay(T_DATES + chrono * T_DATE_STEP, elapsed) }}
                className="display"
                style={{ marginTop: 'auto', alignSelf: 'center', color: '#c32626', border: '6px double #c32626', background: 'rgba(255,250,240,0.92)', padding: '2px 18px 8px', fontSize: 46, textTransform: 'uppercase', whiteSpace: 'nowrap' }}
              >
                {g.reveal!.dates[e.id]}
              </motion.div>
            )}
          </motion.div>
        );
      })}

      <Timeline revealed={!!revealed} elapsed={elapsed} />

      <div style={{ position: 'absolute', left: LEFT, right: LEFT, bottom: 34, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        {view.contestants.map((c, i) => {
          const r = g.reveal?.results[c.id];
          return (
            <ContestantSlab
              key={c.id}
              contestant={c}
              width={540}
              status={revealed ? undefined : run.status === 'ready' ? 'Shuffling…' : run.locked[c.id] ? '🔒 Timeline locked' : arranging ? 'Arranging…' : 'Get ready…'}
              points={revealed && r && (elapsed === Infinity || now - (run.revealedAt ?? 0) > T_RESULTS * 1000) ? r.total || undefined : undefined}
            >
              {revealed && r && <ResultRow r={r} delay={stepDelay(T_RESULTS + i * 0.2, elapsed)} />}
            </ContestantSlab>
          );
        })}
      </div>

      {revealed && <PerfectCelebration contestants={view.contestants} results={g.reveal!.results} elapsed={elapsed} />}
    </div>
  );
}

function ResultRow({ r, delay }: { r: OrderResult; delay: number }) {
  return (
    <motion.div data-testid="ooo-result" data-correct={r.correct} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }} style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 4 }}>
      <div style={{ display: 'flex', gap: 5 }}>
        {r.positions.map((ok, i) => (
          <span key={i} style={{ width: 26, height: 26, border: '3px solid var(--ink)', background: ok ? 'var(--correct)' : 'var(--incorrect)' }} />
        ))}
      </div>
      <span style={{ fontSize: 28, fontWeight: 800 }}>
        {r.correct}/5 · {r.base}
        {r.bonus ? ` + ${r.bonus} bonus` : ''} = {r.total}
      </span>
    </motion.div>
  );
}

function Timeline({ revealed, elapsed }: { revealed: boolean; elapsed: number }) {
  const y = TOP + CARD_H + 34;
  const x1 = LEFT;
  const x2 = slotX(4) + CARD_W;
  return (
    <svg width={1920} height={110} style={{ position: 'absolute', left: 0, top: y - 30 }} aria-hidden>
      <motion.line
        x1={x1}
        y1={30}
        x2={x2 - 20}
        y2={30}
        stroke="var(--ink)"
        strokeWidth={8}
        strokeLinecap="round"
        initial={false}
        animate={{ pathLength: 1 }}
      />
      <polygon points={`${x2},30 ${x2 - 34},12 ${x2 - 34},48`} fill="var(--ink)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${slotX(i) + CARD_W / 2} 30)`}>
          <motion.circle r={26} fill={revealed ? '#e8b62d' : 'var(--paper)'} stroke="var(--ink)" strokeWidth={5} initial={false} animate={{ scale: revealed && elapsed !== Infinity ? [1, 1.3, 1] : 1 }} transition={{ delay: stepDelay(T_TRAVEL + i * T_TRAVEL_STEP + 0.5, elapsed), duration: 0.3 }} />
          <text textAnchor="middle" dy={12} fontFamily="var(--font-display)" fontWeight={800} fontSize={34}>
            {i + 1}
          </text>
        </g>
      ))}
      <text x={x1} y={92} fontFamily="var(--font-body)" fontWeight={800} fontSize={22} letterSpacing="0.14em">EARLIEST</text>
      <text x={x2} y={92} textAnchor="end" fontFamily="var(--font-body)" fontWeight={800} fontSize={22} letterSpacing="0.14em">LATEST</text>
    </svg>
  );
}

/** PERFECT TIMELINE! +10 — one banner per perfect contestant, so simultaneous perfects all get their moment. */
function PerfectCelebration({ contestants, results, elapsed }: { contestants: ContestantPublic[]; results: Record<string, OrderResult>; elapsed: number }) {
  const perfect = contestants.filter((c) => results[c.id]?.correct === 5);
  const [visible, setVisible] = useState(elapsed < T_PERFECT + 3.2);
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setVisible(false), Math.max(0, (T_PERFECT + 3.2 - (elapsed === Infinity ? 99 : elapsed)) * 1000));
    return () => clearTimeout(t);
  }, [visible, elapsed]);
  if (!perfect.length || !visible || elapsed === Infinity) return null;
  return (
    <motion.div
      data-testid="ooo-perfect"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ delay: stepDelay(T_PERFECT, elapsed), duration: 3.2, times: [0, 0.08, 0.85, 1] }}
      style={{ position: 'absolute', inset: 0, zIndex: 60, background: 'rgba(26,23,20,0.45)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26, pointerEvents: 'none' }}
    >
      {perfect.map((c, i) => {
        const col = colourById(c.colour);
        return (
          <motion.div
            key={c.id}
            data-testid={`ooo-perfect-${c.name}`}
            initial={{ x: i % 2 ? 1400 : -1400, rotate: i % 2 ? 8 : -8 }}
            animate={{ x: 0, rotate: i % 2 ? 2 : -2 }}
            transition={{ ...spring.slam, delay: stepDelay(T_PERFECT + 0.1 + i * 0.25, elapsed) }}
            style={{ background: col.hex, color: col.ink, border: '10px solid var(--ink)', boxShadow: '18px 18px 0 var(--ink)', padding: perfect.length > 1 ? '10px 50px 16px' : '20px 70px 30px', textAlign: 'center' }}
          >
            <div className="display" style={{ fontSize: perfect.length > 1 ? 84 : 150, textTransform: 'uppercase', lineHeight: 0.95 }}>Perfect timeline!</div>
            <div className="display" style={{ fontSize: perfect.length > 1 ? 56 : 90, textTransform: 'uppercase' }}>
              {c.name} +{results[c.id].total} points
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  );
}

/** Card-slide per travel, a stamp per date, and the perfect fanfare — only for a fresh reveal. */
function useRevealSounds(revealedAt: number | null, revealed: boolean, serverNow: number, results?: Record<string, OrderResult>) {
  const last = useRef(revealedAt);
  useEffect(() => {
    if (!revealed || revealedAt === last.current) return;
    last.current = revealedAt;
    if (!isRecent(revealedAt, serverNow, 1500)) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (sec: number, cue: Parameters<typeof play>[0]) => timers.push(setTimeout(() => play(cue), sec * 1000));
    for (let i = 0; i < 5; i++) at(T_TRAVEL + i * T_TRAVEL_STEP, 'cardslide');
    for (let i = 0; i < 5; i++) at(T_DATES + i * T_DATE_STEP, 'datestamp');
    at(T_RESULTS, 'reveal');
    if (results && Object.values(results).some((r) => r.correct === 5)) at(T_PERFECT, 'perfect');
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealedAt, revealed]);
}

function OooComplete({ g }: { g: OooTvView }) {
  return (
    <div style={scrapbook} data-testid="game-complete">
      <div style={{ position: 'absolute', left: LEFT, top: 300 }}>
        <div className="serif" style={{ fontSize: 80 }}>Back in order:</div>
        <div className="display" style={{ fontSize: 200, textTransform: 'uppercase', lineHeight: 0.9 }}>{g.gameTitle}</div>
        <div style={{ fontSize: 44, fontWeight: 700, marginTop: 24 }}>All {g.total} sets done. Time well spent.</div>
      </div>
    </div>
  );
}

/** Themed intro: five cards fanned out of order. */
export function OooIntro({ number }: { number: number; title: string }) {
  const numbers = [3, 1, 5, 2, 4];
  return (
    <div style={scrapbook} data-testid="game-intro">
      <div style={{ position: 'absolute', left: LEFT, top: 90 }}>
        <div className="label" style={{ fontSize: 30, color: 'var(--ink)' }}>Game {String(number).padStart(2, '0')}</div>
        <motion.h1 data-testid="game-intro-title" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.soft} className="display" style={{ fontSize: 210, margin: 0, textTransform: 'uppercase', lineHeight: 0.9 }}>
          Out <span className="serif" style={{ textTransform: 'none', fontSize: 170 }}>of</span> Order
        </motion.h1>
      </div>
      {numbers.map((n, i) => (
        <motion.div
          key={n}
          initial={{ y: 600, rotate: 0 }}
          animate={{ y: 0, rotate: (i - 2) * 9 }}
          transition={{ ...spring.soft, delay: 0.2 + i * 0.12 }}
          style={{ position: 'absolute', left: 760 + i * 180, top: 500, width: 260, height: 360, background: CARD_COLOURS[i], border: '6px solid var(--ink)', boxShadow: 'var(--drop-l)', transformOrigin: '50% 140%', display: 'grid', placeItems: 'center' }}
        >
          <span className="display" style={{ fontSize: 200, color: 'var(--paper)', textShadow: inkOutline(6) }}>{n}</span>
        </motion.div>
      ))}
      <div style={{ position: 'absolute', left: LEFT, top: 560, width: 380, fontSize: 30, fontWeight: 650, lineHeight: 1.25 }}>
        Five events from 2026. Put them in order, earliest to latest. 60 seconds.
        <div style={{ marginTop: 18, border: '3px dashed var(--ink)', padding: '8px 14px', fontSize: 24 }}>RULES / MINI-TRAILER PLACEHOLDER</div>
      </div>
    </div>
  );
}
