import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { SpecParticipant, SpecTvView, TurnSummary } from '../../../engine/games/specialistRound/engine';
import { HOST_COLOUR, colourById } from '../../../shared/palette';
import type { TvView } from '../../../shared/types';
import { isRecent, spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { useCue } from '../../design/sequence';
import { play } from '../../design/sound';
import { SPOT } from '../../design/themes';
import { Portrait } from '../../components/Portrait';
import { FinalResults, HostResults, PredictionReveal, PredictionSettle, PredictionStatus, SpecWheel, Standings, Surprise, onWheel } from './SpecFinal';
import { useServerNow, type ShowClient } from '../../net/client';

/**
 * Game 07 TV: a Mastermind-style spotlight round inside the show's colourful
 * identity. Dark ink stage, a flat spotlight cone in the contestant's colour,
 * an enormous countdown and three live counters. Never shows questions or
 * answers — the TV presents the performance, the host reads the questions.
 */
type Props = { view: TvView; client: ShowClient };

const stage: CSSProperties = { position: 'absolute', inset: 0, background: SPOT.bg, color: SPOT.cream, overflow: 'hidden' };

export const mmss = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

/** Flat spotlight: a translucent cone and a floor pool in the contestant's colour (no glows). */
export function Spotlight({ colour, x = 960, width = 900, opacity = 0.2 }: { colour: string; x?: number; width?: number; opacity?: number }) {
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
      <polygon points={`${x - 90},0 ${x + 90},0 ${x + width / 2},1000 ${x - width / 2},1000`} fill={colour} opacity={opacity} />
      <ellipse cx={x} cy={1000} rx={width / 2 + 20} ry={70} fill={colour} opacity={opacity + 0.15} />
    </svg>
  );
}

/** A plain, iconic chair silhouette (not any show's specific prop). */
function Chair({ x = 960, scale = 1, colour = SPOT.bgDeep }: { x?: number; scale?: number; colour?: string }) {
  return (
    <svg width={360 * scale} height={360 * scale} viewBox="0 0 360 360" style={{ position: 'absolute', left: x - 180 * scale, top: 1000 - 330 * scale }} aria-hidden>
      <path d="M95 30 Q180 0 265 30 L250 200 L110 200 Z" fill={colour} stroke="#000" strokeWidth="8" />
      <rect x="70" y="190" width="220" height="50" rx="18" fill={colour} stroke="#000" strokeWidth="8" />
      <rect x="170" y="240" width="20" height="70" fill={colour} stroke="#000" strokeWidth="6" />
      <path d="M100 330 L180 300 L260 330" fill="none" stroke="#000" strokeWidth="14" strokeLinecap="round" />
    </svg>
  );
}

function Header({ right }: { right?: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 46, display: 'flex', alignItems: 'center' }}>
      <span className="display" style={{ fontSize: 44, color: SPOT.gold, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
        Specialist <span className="serif" style={{ textTransform: 'none', color: SPOT.cream }}>Subjects</span>
      </span>
      <div style={{ flex: 1 }} />
      {right}
    </div>
  );
}

export function SpecTv({ view, client }: Props) {
  const g = view.game as SpecTvView;
  const now = useServerNow(client, 250);
  if (!g) return null;
  if (g.leaderboard) return <FinalResults g={g} view={view} />;
  const hc = g.hostChallenge;
  if (hc?.results) return <HostResults g={g} view={view} client={client} />;
  const p = g.chair;
  if (!p || !g.turn) {
    if (hc && !hc.started && !g.current) return <Surprise g={g} view={view} client={client} />;
    if (hc?.done) return <HostResults g={g} view={view} client={client} />;
    if (g.allDone) return <Standings g={g} view={view} />;
    return <SpecWheel g={g} view={view} client={client} />;
  }
  if (g.turn.status === 'preview') {
    if (p.guest) return <TitleCard p={p} portrait={view.production?.media?.hostPortrait ?? null} />;
    if (onWheel(g, now)) return <SpecWheel g={g} view={view} client={client} />;
    if (g.predictions?.revealAt != null) return <PredictionReveal g={g} view={view} client={client} />;
    return (
      <>
        <TitleCard p={p} portrait={view.contestants.find((c) => c.id === p.id)?.portrait ?? null} />
        <PredictionStatus g={g} view={view} />
      </>
    );
  }
  if (g.turn.status === 'done') return <Results p={p} g={g} view={view} serverNow={view.serverNow} />;
  return <Active p={p} g={g} client={client} serverNow={view.serverNow} />;
}

function NameTag({ p, size = 120 }: { p: SpecParticipant; size?: number }) {
  return (
    <span className="display" style={{ fontSize: size, textTransform: 'uppercase', lineHeight: 0.92, color: SPOT.cream, textShadow: inkOutline(Math.max(3, size / 30), '#000', size / 14) }}>
      {p.name}
    </span>
  );
}

/** The Host's turn: he is the benchmark, never a contestant. */
function GuestBadge() {
  return (
    <span className="display" style={{ alignSelf: 'flex-start', background: HOST_COLOUR.hex, color: HOST_COLOUR.ink, border: '4px solid #000', padding: '2px 14px 6px', fontSize: 30, textTransform: 'uppercase', transform: 'rotate(-4deg)', display: 'inline-block' }}>
      The benchmark
    </span>
  );
}

function TitleCard({ p, portrait }: { p: SpecParticipant; portrait: string | null }) {
  const col = colourById(p.colour);
  useEffect(() => play('spotlight'), []);
  return (
    <div style={stage} data-testid="spec-title-card">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
        <Spotlight colour={col.hex} width={1100} opacity={0.24} />
      </motion.div>
      <Chair scale={0.72} />
      <Header right={p.guest ? <GuestBadge /> : null} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center' }}>
        <motion.div initial={{ scale: 1.6, opacity: 0, letterSpacing: '0.2em' }} animate={{ scale: 1, opacity: 1, letterSpacing: '0em' }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 40 }}>
          <Portrait src={portrait} name={p.name} colour={p.colour} size={190} border={8} />
          <NameTag p={p} size={190} />
        </motion.div>
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }} className="serif" style={{ fontSize: 64, marginTop: 30 }}>
          Specialist subject:
        </motion.div>
        <motion.div
          data-testid="spec-subject"
          initial={{ scale: 0.4, opacity: 0, rotate: -4 }}
          animate={{ scale: 1, opacity: 1, rotate: -1.5 }}
          transition={{ ...spring.slam, delay: 1 }}
          className="display"
          style={{ display: 'inline-block', marginTop: 12, background: SPOT.gold, color: '#000', border: '7px solid #000', boxShadow: '14px 14px 0 #000', padding: '10px 40px 18px', fontSize: p.subject.length > 20 ? 78 : 110, textTransform: 'uppercase', lineHeight: 0.95, maxWidth: 1600 }}
        >
          {p.subject}
        </motion.div>
      </div>
    </div>
  );
}

const COUNTER = [
  { key: 'correct', label: 'Correct', colour: SPOT.correct },
  { key: 'incorrect', label: 'Incorrect', colour: SPOT.incorrect },
  { key: 'passed', label: 'Passed', colour: SPOT.pass },
] as const;

function Counters({ summary, last, compact = false }: { summary: TurnSummary; last: string | null; compact?: boolean }) {
  return (
    <div style={{ display: 'flex', gap: compact ? 24 : 40, justifyContent: 'center' }}>
      {COUNTER.map((c) => {
        const n = summary[c.key];
        return (
          <div key={c.key} data-testid={`spec-count-${c.key}`} data-count={n} style={{ width: compact ? 300 : 400, background: SPOT.bgDeep, border: `6px solid ${c.colour}`, boxShadow: '10px 10px 0 #000', textAlign: 'center', padding: compact ? '6px 0 12px' : '10px 0 18px' }}>
            <div className="label" style={{ color: c.colour, fontSize: compact ? 20 : 26 }}>{c.label}</div>
            <motion.div
              key={n}
              initial={last === c.key ? { scale: 1.5, color: c.colour } : false}
              animate={{ scale: 1, color: SPOT.cream }}
              transition={{ type: 'spring', stiffness: 700, damping: 18 }}
              className="display"
              style={{ fontSize: compact ? 96 : 150, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}
            >
              {n}
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

function Active({ p, g, client, serverNow }: { p: SpecParticipant; g: SpecTvView; client: ShowClient; serverNow: number }) {
  const now = useServerNow(client, 100);
  const t = g.turn!;
  const col = colourById(p.colour);
  const left = Math.max(0, (t.deadline ?? now) - now);
  const expired = left <= 0;
  const urgent = !expired && left <= 10_000;
  const frac = Math.min(1, left / (g.turnSeconds * 1000));
  const last = t.lastResult?.result === 'pass' ? 'passed' : (t.lastResult?.result ?? null);

  // Judgement cues: one short sound per accepted judgement (never queued).
  const cue = t.lastResult?.result === 'correct' ? 'specCorrect' : t.lastResult?.result === 'incorrect' ? 'specWrong' : 'specPass';
  useCue(cue, t.lastResult?.seq, !!t.lastResult, serverNow, t.lastResult?.at);
  // Final-ten-seconds ticking and the horn at zero (only for a live, recent turn).
  const secs = Math.ceil(left / 1000);
  const lastSec = useRef(secs);
  useEffect(() => {
    if (secs !== lastSec.current && isRecent(t.startedAt, serverNow, g.turnSeconds * 1000 + 5000)) {
      if (secs <= 10 && secs > 0) play('tick');
      if (secs === 0 && lastSec.current > 0) play('horn');
    }
    lastSec.current = secs;
  }, [secs, t.startedAt, serverNow, g.turnSeconds]);

  return (
    <div style={stage} data-testid="spec-active" data-expired={expired}>
      <Spotlight colour={col.hex} x={960} width={1400} opacity={0.14} />
      <motion.div
        aria-hidden
        animate={urgent ? { opacity: [0, 0.9, 0] } : { opacity: expired ? 1 : 0 }}
        transition={urgent ? { duration: 1, repeat: Infinity } : { duration: 0.2 }}
        style={{ position: 'absolute', inset: 0, border: `18px solid ${SPOT.incorrect}`, pointerEvents: 'none', zIndex: 5 }}
      />
      <Header right={<span className="display" data-testid="spec-qnum" style={{ fontSize: 40 }}>Question {Math.min(t.index + 1, t.total)}<span style={{ opacity: 0.45 }}> / {t.total}</span></span>} />
      <div style={{ position: 'absolute', left: 110, top: 120, display: 'flex', alignItems: 'baseline', gap: 26 }}>
        <NameTag p={p} size={96} />
        {p.guest && <GuestBadge />}
        <span className="serif" style={{ fontSize: 46 }}>on <span style={{ color: SPOT.gold }}>{p.subject}</span></span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 245, textAlign: 'center' }}>
        <motion.div
          data-testid="spec-clock"
          data-ms={left}
          animate={urgent ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={urgent ? { duration: 1, repeat: Infinity } : undefined}
          className="display"
          style={{ fontSize: 330, lineHeight: 0.9, fontVariantNumeric: 'tabular-nums', color: expired || urgent ? SPOT.incorrect : SPOT.cream, textShadow: inkOutline(6, '#000', 16) }}
        >
          {mmss(left)}
        </motion.div>
        <div style={{ margin: '26px auto 0', width: 1300, height: 34, border: '6px solid #000', background: SPOT.bgDeep, boxShadow: '8px 8px 0 #000' }}>
          <div style={{ width: `${frac * 100}%`, height: '100%', background: urgent ? SPOT.incorrect : col.hex, transition: 'width 120ms linear' }} />
        </div>
      </div>
      <AnimatePresence>
        {expired && (
          <motion.div
            data-testid="spec-finish-question"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            exit={{ opacity: 0 }}
            transition={spring.slam}
            className="display"
            style={{ position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', background: SPOT.incorrect, color: '#fff', borderTop: '7px solid #000', borderBottom: '7px solid #000', fontSize: 70, padding: '4px 0 12px', textTransform: 'uppercase', zIndex: 6 }}
          >
            Finish the question
          </motion.div>
        )}
      </AnimatePresence>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 60 }}>
        <Counters summary={t.summary} last={last} />
      </div>
      <Milestone t={t} serverNow={serverNow} />
    </div>
  );
}

/** Brief, non-blocking milestone banner (corner) when a correct answer reaches 10/15/20/25/30. */
function Milestone({ t, serverNow }: { t: NonNullable<SpecTvView['turn']>; serverNow: number }) {
  const m = t.summary.milestones.at(-1);
  const hit = !!m && t.lastResult?.result === 'correct' && t.summary.correct === m.correct;
  useCue('milestone', hit ? t.lastResult?.seq : null, hit, serverNow, t.lastResult?.at);
  return (
    <AnimatePresence>
      {hit && isRecent(t.lastResult?.at, serverNow, 2600) && (
        <motion.div
          key={m.correct}
          data-testid="spec-milestone"
          initial={{ x: 500, rotate: 6 }}
          animate={{ x: 0, rotate: -3 }}
          exit={{ opacity: 0 }}
          transition={spring.pop}
          className="display"
          style={{ position: 'absolute', right: 60, top: 150, zIndex: 7, background: SPOT.gold, color: '#000', border: '7px solid #000', boxShadow: '12px 12px 0 #000', padding: '6px 30px 12px', fontSize: 64, textTransform: 'uppercase', textAlign: 'center', lineHeight: 0.95 }}
        >
          {m.correct} correct!
          <div style={{ fontSize: 46 }}>+{m.bonus} bonus</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Results({ p, g, view, serverNow }: { p: SpecParticipant; g: SpecTvView; view: TvView; serverNow: number }) {
  const t = g.turn!;
  const s = t.summary;
  const col = colourById(p.colour);
  const fresh = isRecent(t.finishedAt, serverNow, 4000);
  const clean = s.achievements.includes('CLEAN SWEEP');
  const perfect = !clean && s.achievements.includes('PERFECT ROUND');
  useCue(clean ? 'fanfare' : 'reveal', t.finishedAt, true, serverNow, t.finishedAt, 300);
  return (
    <div style={stage} data-testid="spec-results">
      <Spotlight colour={col.hex} width={1500} opacity={0.18} />
      <Header right={<span className="display" data-testid="spec-end-reason" style={{ fontSize: 46, color: t.endReason === 'time' ? SPOT.incorrect : SPOT.correct }}>{t.endReason === 'time' ? 'TIME’S UP' : `ALL ${t.total} ANSWERED!`}</span>} />
      <div style={{ position: 'absolute', left: 110, top: 130, display: 'flex', alignItems: 'baseline', gap: 26 }}>
        <NameTag p={p} size={110} />
        {p.guest && <GuestBadge />}
        <span className="serif" style={{ fontSize: 46 }}>on <span style={{ color: SPOT.gold }}>{p.subject}</span></span>
      </div>
      <div style={{ position: 'absolute', left: 110, top: 290, display: 'flex', alignItems: 'center', gap: 50 }}>
        <motion.div initial={fresh ? { scale: 0, rotate: -20 } : false} animate={{ scale: 1, rotate: -3 }} transition={{ ...spring.pop, delay: 0.2 }} style={{ width: 300, height: 300, borderRadius: '50%', background: SPOT.gold, color: '#000', border: '8px solid #000', boxShadow: '12px 12px 0 #000', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div>
            <div className="display" data-testid="spec-points" style={{ fontSize: 150, lineHeight: 0.9 }}>{s.points}</div>
            <div className="label" style={{ color: '#000', fontSize: 22 }}>{s.points === 1 ? 'point' : 'points'}</div>
          </div>
        </motion.div>
        <div>
          <motion.div
            data-testid="spec-title"
            initial={fresh ? { x: 300, opacity: 0 } : false}
            animate={{ x: 0, opacity: 1 }}
            transition={{ ...spring.slam, delay: 0.5 }}
            className="display"
            style={{ fontSize: s.title.length > 16 ? 92 : 120, textTransform: 'uppercase', lineHeight: 0.92, color: SPOT.cream, textShadow: inkOutline(4, '#000', 10), maxWidth: 1350 }}
          >
            {s.title}
          </motion.div>
          <div style={{ fontSize: 34, fontWeight: 700, marginTop: 16 }} data-testid="spec-breakdown">
            {s.resolved} of {t.total} resolved · {s.accuracy === null ? 'no answers given' : `${s.accuracy}% accuracy`}
          </div>
          <div style={{ fontSize: 30, fontWeight: 700, marginTop: 8 }} data-testid="spec-score-breakdown">
            {s.correct} × 5 = {s.base}
            {s.milestones.map((m) => ` · +${m.bonus} (${m.correct} correct)`).join('')}
            {s.perfectBonus ? ` · +${s.perfectBonus} perfect round` : ''}
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 16 }}>
            {s.achievements.map((a, i) => (
              <motion.span key={a} data-testid={`spec-achievement-${a.replace(' ', '-').toLowerCase()}`} initial={fresh ? { scale: 0 } : false} animate={{ scale: 1, rotate: i ? 3 : -3 }} transition={{ ...spring.pop, delay: 1 + i * 0.2 }} className="display" style={{ background: a === 'CLEAN SWEEP' ? SPOT.gold : SPOT.correct, color: a === 'CLEAN SWEEP' ? '#000' : '#fff', border: '5px solid #000', boxShadow: '6px 6px 0 #000', padding: '4px 18px 8px', fontSize: 40 }}>
                ★ {a}
              </motion.span>
            ))}
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 60 }}>
        <Counters summary={s} last={null} compact />
      </div>
      <PredictionSettle g={g} view={view} fresh={isRecent(t.finishedAt, serverNow, 8000)} />
      {fresh && (clean || perfect) && <Celebration clean={clean} colour={col.hex} />}
    </div>
  );
}

/** Clean Sweep: a big full-screen moment. Perfect Round: a smaller banner. Never both. */
function Celebration({ clean, colour }: { clean: boolean; colour: string }) {
  return (
    <motion.div
      data-testid={clean ? 'spec-clean-sweep' : 'spec-perfect-round'}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ delay: 1.4, duration: clean ? 4 : 2.6, times: [0, 0.08, 0.85, 1] }}
      style={{ position: 'absolute', inset: 0, zIndex: 20, display: 'grid', placeItems: 'center', background: clean ? colour : 'rgba(0,0,0,0.45)', pointerEvents: 'none' }}
    >
      {clean &&
        Array.from({ length: 60 }, (_, i) => (
          <motion.span
            key={i}
            initial={{ y: -100, x: ((i * 97) % 1920), rotate: 0 }}
            animate={{ y: 1180, rotate: 540 }}
            transition={{ delay: 1.4 + (i % 12) * 0.08, duration: 2 + (i % 5) * 0.3, ease: 'linear' }}
            style={{ position: 'absolute', top: 0, left: 0, width: 22, height: 12, background: [SPOT.gold, SPOT.cream, SPOT.correct, '#fff'][i % 4], border: '2px solid #000' }}
          />
        ))}
      <motion.div initial={{ scale: 0.3, rotate: -10 }} animate={{ scale: 1, rotate: -3 }} transition={{ ...spring.slam, delay: 1.5 }} className="display" style={{ fontSize: clean ? 260 : 170, color: SPOT.gold, textShadow: inkOutline(8, '#000', 16), textTransform: 'uppercase', textAlign: 'center', lineHeight: 0.9 }}>
        {clean ? 'Clean sweep!' : 'Perfect round!'}
      </motion.div>
    </motion.div>
  );
}

export function SpecIntro({ number }: { number: string; title: string }) {
  return (
    <div style={stage} data-testid="game-intro">
      <Spotlight colour={SPOT.gold} x={1400} width={900} opacity={0.18} />
      <Chair x={1400} scale={1.1} />
      <div style={{ position: 'absolute', left: 110, top: 150, width: 980 }}>
        <div className="label" style={{ fontSize: 30, color: SPOT.gold }}>Game {String(number).padStart(2, '0')}</div>
        <motion.h1 data-testid="game-intro-title" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={spring.soft} className="display" style={{ margin: '8px 0 30px', fontSize: 190, lineHeight: 0.86, textTransform: 'uppercase', color: SPOT.cream, textShadow: inkOutline(6, '#000', 14) }}>
          The Specialist <span className="serif" style={{ textTransform: 'none', color: SPOT.gold, textShadow: 'none' }}>Round</span>
        </motion.h1>
        <p style={{ fontSize: 34, fontWeight: 650, lineHeight: 1.3, margin: 0 }}>The wheel picks who’s next. Two minutes in the chair: <b>5 points</b> a correct answer, bonuses at 10, 15, 20, 25 and 30 correct, +10 for a perfect round. Everyone else predicts: <b>Back Your Boy</b> (15+) or <b>Calling Bullshit</b> — right call +20, wrong call −20.</p>
      </div>
    </div>
  );
}
