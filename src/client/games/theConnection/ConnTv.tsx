import { AnimatePresence, motion } from 'motion/react';
import type { CSSProperties } from 'react';
import { isFrozen, type ConnPublicRun, type ConnTvView } from '../../../engine/games/theConnection/engine';
import { colourById } from '../../../shared/palette';
import type { ContestantPublic, TvView } from '../../../shared/types';
import { ContestantSlab } from '../../components/ContestantSlab';
import { isRecent, spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { sequenceElapsed, stepDelay, useCue } from '../../design/sequence';
import { EVIDENCE } from '../../design/themes';
import { useServerNow, type ShowClient } from '../../net/client';
import { IceLayer, freezeLabel } from './Ice';

/**
 * Game 05 TV: a detective's evidence board on deep navy. Three pinned evidence
 * cards flip over one at a time; two hint strips wait underneath; red string
 * links the pins when the connection is cracked. Wrong answers freeze the
 * contestant's nameplate under creeping frost until it shatters.
 */
type Props = { view: TvView; client: ShowClient };

const CARD_W = 500;
const CARD_H = 330;
const GAP = 60;
const LEFT = (1920 - (3 * CARD_W + 2 * GAP)) / 2;
const TOP = 200;
const cardX = (i: number) => LEFT + i * (CARD_W + GAP);
const TILT = [-2, 1.2, -1.4];
const pin = (i: number) => ({ x: cardX(i) + CARD_W / 2, y: TOP + 26 });

const board: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background: EVIDENCE.navy,
  color: EVIDENCE.cream,
  backgroundImage:
    'radial-gradient(rgba(245,236,215,0.07) 1.2px, transparent 1.4px), linear-gradient(rgba(245,236,215,0.035) 2px, transparent 2px), linear-gradient(90deg, rgba(245,236,215,0.035) 2px, transparent 2px)',
  backgroundSize: '16px 16px, 120px 120px, 120px 120px',
};

function clueFont(text: string) {
  const n = text.length;
  return n <= 10 ? 76 : n <= 16 ? 66 : n <= 22 ? 56 : 48;
}

export function ConnTv({ view, client }: Props) {
  const g = view.game as ConnTvView;
  if (!g) return null;
  if (g.complete || !g.run) return <ConnComplete g={g} />;
  return <ConnBoard view={view} client={client} g={g} />;
}

function Header({ g, run }: { g: ConnTvView; run: ConnPublicRun }) {
  return (
    <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 44, display: 'flex', alignItems: 'center', gap: 22 }}>
      <span className="display" style={{ fontSize: 54, color: EVIDENCE.mustard, textTransform: 'uppercase', letterSpacing: '0.01em' }}>
        The <span className="serif" style={{ textTransform: 'none', color: EVIDENCE.cream }}>Connection</span>
      </span>
      <span className="display" data-testid="conn-number" style={{ fontSize: 40, color: EVIDENCE.cream }}>
        {String(g.number).padStart(2, '0')}
        <span style={{ opacity: 0.45 }}> / {g.total}</span>
      </span>
      <div style={{ display: 'flex', gap: 7, marginLeft: 6 }}>
        {Array.from({ length: g.total }, (_, i) => (
          <span key={i} style={{ width: 16, height: 16, borderRadius: '50%', border: `3px solid ${EVIDENCE.cream}`, background: i + 1 < g.number ? EVIDENCE.cream : i + 1 === g.number ? EVIDENCE.mustard : 'transparent' }} />
        ))}
      </div>
      <div style={{ flex: 1 }} />
      {run.pointsNow !== null && (
        <motion.span
          key={run.pointsNow}
          data-testid="conn-worth"
          initial={{ scale: 1.6, rotate: -8 }}
          animate={{ scale: 1, rotate: 3 }}
          transition={spring.pop}
          className="display"
          style={{ background: EVIDENCE.mustard, color: EVIDENCE.ink, border: `5px solid ${EVIDENCE.ink}`, boxShadow: `6px 6px 0 #0d1524`, padding: '4px 20px 8px', fontSize: 40, textTransform: 'uppercase' }}
        >
          Worth +{run.buzzPoints ?? run.pointsNow}
        </motion.span>
      )}
    </div>
  );
}

function EvidenceCard({ index, text, revealed, fresh }: { index: number; text: string | null; revealed: boolean; fresh: boolean }) {
  return (
    <div style={{ position: 'absolute', left: cardX(index), top: TOP, width: CARD_W, height: CARD_H, perspective: 1400 }}>
      <motion.div
        data-testid={`conn-card-${index + 1}`}
        data-revealed={revealed}
        initial={false}
        animate={{ rotateY: revealed ? 0 : 180, rotate: TILT[index] }}
        transition={fresh ? { type: 'spring', stiffness: 160, damping: 17 } : { duration: 0 }}
        style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d' }}
      >
        {/* front: the clue */}
        <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', background: EVIDENCE.cream, color: EVIDENCE.ink, border: `7px solid ${EVIDENCE.ink}`, boxShadow: `14px 14px 0 #0d1524`, display: 'grid', placeItems: 'center', padding: '50px 30px 30px', textAlign: 'center' }}>
          <span className="label" style={{ position: 'absolute', top: 54, left: 0, right: 0, color: '#7a6f60', fontSize: 20 }}>Clue {index + 1}</span>
          {text && (
            <span className="display" style={{ fontSize: clueFont(text), lineHeight: 0.98, textTransform: 'uppercase', fontStretch: '82%' }}>
              {text}
            </span>
          )}
        </div>
        {/* back: concealed evidence */}
        <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: EVIDENCE.navyLight, border: `7px solid ${EVIDENCE.ink}`, boxShadow: `14px 14px 0 #0d1524`, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: 14, border: `3px dashed rgba(245,236,215,0.35)` }} />
          <span className="display" style={{ fontSize: 230, color: EVIDENCE.navyLight, textShadow: inkOutline(5, EVIDENCE.mustard) }}>{index + 1}</span>
          <span className="display" style={{ position: 'absolute', left: -40, right: -40, top: 214, transform: 'rotate(-8deg)', background: EVIDENCE.mustard, color: EVIDENCE.ink, textAlign: 'center', fontSize: 30, letterSpacing: '0.3em', padding: '2px 0 6px', borderTop: `4px solid ${EVIDENCE.ink}`, borderBottom: `4px solid ${EVIDENCE.ink}` }}>
            EVIDENCE
          </span>
        </div>
      </motion.div>
      {/* push pin */}
      <svg width={50} height={50} viewBox="0 0 50 50" style={{ position: 'absolute', left: CARD_W / 2 - 25, top: 2, zIndex: 3 }} aria-hidden>
        <circle cx="25" cy="25" r="16" fill={EVIDENCE.string} stroke={EVIDENCE.ink} strokeWidth="5" />
        <circle cx="20" cy="20" r="5" fill="#fff" opacity="0.6" />
      </svg>
    </div>
  );
}

function HintStrip({ index, text, available }: { index: number; text: string | null; available: boolean }) {
  const w = 760;
  return (
    <motion.div
      data-testid={`conn-hint-${index + 1}`}
      data-revealed={!!text}
      initial={false}
      animate={{ scale: text ? 1 : 0.98, opacity: text ? 1 : available ? 0.7 : 0.4 }}
      transition={spring.pop}
      style={{
        position: 'absolute',
        top: 600,
        left: index === 0 ? 1920 / 2 - w - 20 : 1920 / 2 + 20,
        width: w,
        minHeight: 96,
        display: 'flex',
        alignItems: 'center',
        gap: 18,
        padding: '10px 22px',
        background: text ? EVIDENCE.mustard : 'transparent',
        color: text ? EVIDENCE.ink : EVIDENCE.cream,
        border: text ? `5px solid ${EVIDENCE.ink}` : `4px dashed rgba(245,236,215,0.5)`,
        boxShadow: text ? `8px 8px 0 #0d1524` : 'none',
      }}
    >
      <span className="display" style={{ fontSize: 30, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Hint {index + 1}</span>
      <span style={{ fontSize: text ? 34 : 24, fontWeight: 750, lineHeight: 1.15 }}>{text ?? (available ? 'Available' : 'After clue 3')}</span>
    </motion.div>
  );
}

function ConnBoard({ view, client, g }: Props & { g: ConnTvView }) {
  const now = useServerNow(client, 200);
  const run = g.run!;
  const resolved = run.status === 'resolved';
  const correct = run.resolution?.type === 'correct' ? run.resolution : null;
  const elapsed = resolved ? sequenceElapsed(run.resolution?.at, view.serverNow) : 0;
  const winner = view.contestants.find((c) => c.id === (run.winner ?? correct?.contestantId));
  const lastAttempt = run.attempts[run.attempts.length - 1];

  useCue('flip', `${run.clues}-${run.hints}`, run.status !== 'ready', view.serverNow, run.revealedAt);
  useCue('buzz', run.buzzedAt, run.status === 'buzzed', view.serverNow, run.buzzedAt);
  useCue('incorrect', run.judgedAt, !!lastAttempt && !lastAttempt.correct && run.status === 'live', view.serverNow, run.judgedAt);
  useCue('string', run.resolution?.at, resolved, view.serverNow, run.resolution?.at);
  useCue(correct ? 'correct' : 'reveal', run.resolution?.at, resolved, view.serverNow, run.resolution?.at, 900);

  return (
    <div style={board} data-testid="conn-board">
      <Header g={g} run={run} />
      {[0, 1, 2].map((i) => (
        <EvidenceCard
          key={i}
          index={i}
          text={run.revealedClues[i] ?? null}
          revealed={i < run.revealedClues.length}
          fresh={isRecent(run.revealedAt, view.serverNow, 3000) || isRecent(run.resolution?.at, view.serverNow, 3000)}
        />
      ))}
      {run.status === 'ready' && (
        <div data-testid="question-ready" className="serif" style={{ position: 'absolute', left: 0, right: 0, top: 590, textAlign: 'center', fontSize: 70, color: EVIDENCE.cream }}>
          What connects the evidence?
        </div>
      )}
      {run.status !== 'ready' && !resolved && [0, 1].map((i) => <HintStrip key={i} index={i} text={run.revealedHints[i] ?? null} available={run.clues >= 3 && run.hints === i} />)}

      {resolved && <Strings colour={correct ? EVIDENCE.string : EVIDENCE.cream} dashed={!correct} elapsed={elapsed} />}
      {resolved && run.answer && (
        <motion.div
          data-testid="conn-answer"
          data-winner={correct ? winner?.name : ''}
          initial={{ y: 80, opacity: 0, rotate: 2 }}
          animate={{ y: 0, opacity: 1, rotate: -1.5 }}
          transition={{ ...spring.pop, delay: stepDelay(0.9, elapsed) }}
          style={{ position: 'absolute', left: 300, right: 300, top: 572, textAlign: 'center', background: EVIDENCE.ink, border: `7px solid ${EVIDENCE.mustard}`, boxShadow: '14px 14px 0 #0d1524', padding: '10px 30px 18px' }}
        >
          <div className="label" style={{ color: EVIDENCE.mustard, fontSize: 24 }}>{correct ? 'Connection cracked' : 'The connection was'}</div>
          <div className="display" style={{ fontSize: run.answer.length > 10 ? 120 : 150, lineHeight: 0.95, color: EVIDENCE.cream, textTransform: 'uppercase' }}>{run.answer}</div>
          {correct && winner && (
            <motion.div
              data-testid="conn-winner"
              initial={{ scale: 0, rotate: -15 }}
              animate={{ scale: 1, rotate: 4 }}
              transition={{ ...spring.pop, delay: stepDelay(1.5, elapsed) }}
              className="display"
              style={{ position: 'absolute', right: -40, top: -46, background: colourById(winner.colour).hex, color: colourById(winner.colour).ink, border: `6px solid ${EVIDENCE.ink}`, padding: '6px 22px 10px', fontSize: 50, textTransform: 'uppercase', boxShadow: '8px 8px 0 #0d1524' }}
            >
              {winner.name} +{correct.points}
            </motion.div>
          )}
        </motion.div>
      )}

      <AnimatePresence>
        {run.status === 'buzzed' && winner && (
          <motion.div
            key={run.buzzedAt}
            data-testid="conn-answering"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            exit={{ opacity: 0 }}
            transition={spring.slam}
            className="display"
            style={{ position: 'absolute', left: 0, right: 0, top: 728, textAlign: 'center', background: colourById(winner.colour).hex, color: colourById(winner.colour).ink, borderTop: `6px solid ${EVIDENCE.ink}`, borderBottom: `6px solid ${EVIDENCE.ink}`, fontSize: 52, padding: '4px 0 10px', textTransform: 'uppercase' }}
          >
            {winner.name} is answering · for {run.buzzPoints} points
          </motion.div>
        )}
      </AnimatePresence>

      <div style={{ position: 'absolute', left: LEFT, right: LEFT, bottom: 40, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        {view.contestants.map((c) => (
          <Nameplate key={c.id} c={c} run={run} now={now} />
        ))}
      </div>
    </div>
  );
}

function Nameplate({ c, run, now }: { c: ContestantPublic; run: ConnPublicRun; now: number }) {
  const f = run.freezes[c.id];
  const frozen = isFrozen(f, run.clues, now);
  const answering = run.status === 'buzzed' && run.winner === c.id;
  const status =
    run.status === 'resolved'
      ? run.resolution?.type === 'correct' && run.resolution.contestantId === c.id
        ? '✓ Cracked it!'
        : ''
      : answering
        ? 'Answering…'
        : frozen
          ? ''
          : run.status === 'buzzed'
            ? 'Wait…'
            : run.awaitingReopen
              ? 'Waiting for host'
              : run.buzzerOpen
                ? 'Buzzer live'
                : '';
  return (
    <div style={{ position: 'relative' }} data-testid={`conn-plate-${c.name}`}>
      <ContestantSlab contestant={c} width={540} status={status || '\u00a0'} highlight={answering} dimmed={run.status === 'buzzed' && !answering} points={run.resolution?.type === 'correct' && run.resolution.contestantId === c.id ? run.resolution.points : undefined} />
      <IceLayer freeze={f} clues={run.clues} now={now} label={freezeLabel(f, run.clues, now)} sound overlay="veil" testId={`frost-${c.name}`} style={{ fontSize: 30 }} />
    </div>
  );
}

/** Red string from pin to pin — the evidence-board "it all connects" moment. */
function Strings({ colour, dashed, elapsed }: { colour: string; dashed: boolean; elapsed: number }) {
  const a = pin(0);
  const b = pin(1);
  const c = pin(2);
  const sag = (p: { x: number; y: number }, q: { x: number; y: number }) => `M ${p.x} ${p.y} Q ${(p.x + q.x) / 2} ${p.y + 90} ${q.x} ${q.y}`;
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, zIndex: 4, pointerEvents: 'none' }} aria-hidden data-testid="conn-strings">
      {[sag(a, b), sag(b, c), `M ${a.x} ${a.y} Q ${b.x} ${a.y + 230} ${c.x} ${c.y}`].map((d, i) => (
        <motion.path
          key={i}
          d={d}
          fill="none"
          stroke={colour}
          strokeWidth={9}
          strokeLinecap="round"
          strokeDasharray={dashed ? '18 16' : undefined}
          initial={{ pathLength: elapsed === Infinity ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45, delay: stepDelay(i * 0.25, elapsed) }}
        />
      ))}
    </svg>
  );
}

function ConnComplete({ g }: { g: ConnTvView }) {
  return (
    <div style={board} data-testid="game-complete">
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div className="serif" style={{ fontSize: 80 }}>Case closed:</div>
          <div className="display" style={{ fontSize: 200, color: EVIDENCE.mustard, textTransform: 'uppercase', lineHeight: 0.9, textShadow: inkOutline(6, EVIDENCE.ink, 12) }}>{g.gameTitle}</div>
          <div style={{ fontSize: 44, fontWeight: 700, marginTop: 20 }}>All {g.total} connections made (or not).</div>
        </div>
      </div>
    </div>
  );
}

/** Themed intro: evidence cards pinned to the board, joined by red string. */
export function ConnIntro({ number }: { number: string; title: string }) {
  return (
    <div style={board} data-testid="game-intro">
      <div style={{ position: 'absolute', left: LEFT, top: 120 }}>
        <div className="label" style={{ fontSize: 30, color: EVIDENCE.mustard }}>Game {String(number).padStart(2, '0')}</div>
        <motion.h1 data-testid="game-intro-title" initial={{ x: -120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring.soft} className="display" style={{ margin: '6px 0 0', fontSize: 210, lineHeight: 0.88, textTransform: 'uppercase', color: EVIDENCE.mustard, textShadow: inkOutline(6, EVIDENCE.ink, 14) }}>
          The <span className="serif" style={{ textTransform: 'none', color: EVIDENCE.cream, textShadow: 'none' }}>Connection</span>
        </motion.h1>
      </div>
      {['?', '?', '?'].map((q, i) => (
        <motion.div
          key={i}
          initial={{ y: -500, rotate: 0 }}
          animate={{ y: 0, rotate: TILT[i] * 3 }}
          transition={{ ...spring.soft, delay: 0.25 + i * 0.15 }}
          style={{ position: 'absolute', left: 980 + i * 290, top: 470 + (i % 2) * 70, width: 250, height: 190, background: EVIDENCE.cream, border: `6px solid ${EVIDENCE.ink}`, boxShadow: '10px 10px 0 #0d1524', display: 'grid', placeItems: 'center' }}
        >
          <span className="display" style={{ fontSize: 120, color: EVIDENCE.ink }}>{q}</span>
        </motion.div>
      ))}
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
        <motion.path d="M 1105 480 Q 1250 600 1395 550 Q 1540 500 1685 480" fill="none" stroke={EVIDENCE.string} strokeWidth={8} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 1, duration: 0.8 }} />
      </svg>
      <div style={{ position: 'absolute', left: LEFT, top: 560, width: 700, fontSize: 32, fontWeight: 650, lineHeight: 1.3 }}>
        Three clues, revealed one by one. Buzz the moment you see the link — the earlier you crack it, the more it's worth. Get it wrong and you're frozen out.
        <div style={{ marginTop: 18, border: `3px dashed ${EVIDENCE.cream}`, display: 'inline-block', padding: '8px 16px', fontSize: 24 }}>RULES / MINI-TRAILER PLACEHOLDER</div>
      </div>
    </div>
  );
}
