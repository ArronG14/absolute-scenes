import { AnimatePresence, motion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';
import { brand } from '../../../config/brand';
import type { BobTvView } from '../../../engine/games/bullshitOrBritain/engine';
import { colourById } from '../../../shared/palette';
import type { TvView } from '../../../shared/types';
import { ContestantSlab } from '../../components/ContestantSlab';
import { BigCountdown } from '../../components/Countdown';
import { Starburst } from '../../components/Shapes';
import { WordReveal } from '../../components/WordReveal';
import { spring } from '../../design/motion';
import { sequenceElapsed, stepDelay, useCue } from '../../design/sequence';
import { TABLOID } from '../../design/themes';
import { useServerNow, type ShowClient } from '../../net/client';

/**
 * Game 02 TV: a red-top tabloid front page come to life. The whole 16:9
 * composition is the newspaper: masthead, dateline, splash headline, and the
 * two verdict boxes, with a rubber-stamp verdict slammed on at the reveal.
 */
type Props = { view: TvView; client: ShowClient };

const paper: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background: TABLOID.paper,
  color: TABLOID.ink,
  backgroundImage: 'radial-gradient(rgba(33,28,24,0.10) 1px, transparent 1.3px), linear-gradient(90deg, transparent 49.85%, rgba(33,28,24,0.06) 50%, transparent 50.15%)',
  backgroundSize: '9px 9px, 100% 100%',
};

export function headlineSize(text: string) {
  const n = text.length;
  return n <= 60 ? 120 : n <= 90 ? 104 : n <= 115 ? 92 : n <= 140 ? 82 : 72;
}

export function Masthead({ ear, small = false }: { ear: ReactNode; small?: boolean }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: small ? 140 : 168, background: TABLOID.red, borderBottom: `6px solid ${TABLOID.ink}` }}>
        <div style={{ position: 'absolute', left: 40, top: 22, width: 250, height: small ? 96 : 120, background: TABLOID.paper, border: `4px solid ${TABLOID.ink}`, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          {ear}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: small ? 8 : 10, textAlign: 'center', fontFamily: 'var(--font-serif)', fontSize: small ? 108 : 128, color: TABLOID.white, letterSpacing: '-0.01em', lineHeight: 1.05, textShadow: `5px 5px 0 ${TABLOID.ink}` }}>
          Bullshit <span style={{ fontStyle: 'italic', fontSize: '0.7em' }}>or</span> Britain
        </div>
        <div style={{ position: 'absolute', right: 40, top: 22, width: 250, height: small ? 96 : 120, background: TABLOID.white, border: `4px solid ${TABLOID.ink}`, transform: 'rotate(3deg)', display: 'grid', placeItems: 'center', textAlign: 'center', fontWeight: 800, fontSize: 22, lineHeight: 1.1, padding: 10 }}>
          PRICE:
          <span className="display" style={{ fontSize: 34 }}>YOUR DIGNITY</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: small ? 140 : 168, height: 44, background: TABLOID.ink, color: TABLOID.paper, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 44px', fontWeight: 800, fontSize: 20, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
        <span>{brand.showDate}</span>
        <span>★ {brand.shortName} ★</span>
        <span>Late edition</span>
      </div>
    </>
  );
}

function VerdictBox({
  verdict,
  state,
  delay,
  children,
}: {
  verdict: 'bullshit' | 'britain';
  state: 'waiting' | 'open' | 'correct' | 'wrong';
  delay: number;
  children?: ReactNode;
}) {
  const isBull = verdict === 'bullshit';
  const base: CSSProperties = {
    position: 'absolute',
    top: 650,
    width: 800,
    height: 180,
    left: isBull ? 90 : 1030,
    background: isBull ? TABLOID.ink : TABLOID.red,
    color: isBull ? TABLOID.paper : TABLOID.white,
    border: `6px solid ${TABLOID.ink}`,
    boxShadow: `12px 12px 0 ${TABLOID.ink}`,
    display: 'grid',
    placeItems: 'center',
  };
  return (
    <motion.div
      data-testid={`verdict-${verdict}`}
      data-state={state}
      style={base}
      initial={false}
      animate={{
        opacity: state === 'waiting' ? 0.35 : state === 'wrong' ? 0.18 : 1,
        scale: state === 'correct' ? 1.05 : 1,
        rotate: state === 'correct' ? (isBull ? -1.5 : 1.5) : 0,
      }}
      transition={{ ...spring.pop, delay }}
    >
      <span className="display" style={{ fontSize: 150, letterSpacing: '0.01em', textTransform: 'uppercase' }}>
        {verdict}
      </span>
      {children}
    </motion.div>
  );
}

export function BobTv({ view, client }: Props) {
  const g = view.game as BobTvView;
  if (!g) return null;
  if (g.complete || !g.run) return <BobComplete g={g} />;
  return <BobFrontPage view={view} client={client} g={g} />;
}

function BobFrontPage({ view, client, g }: Props & { g: BobTvView }) {
  const now = useServerNow(client, 250);
  const run = g.run!;
  const revealed = run.status === 'revealed' && g.result;
  const votingOpen = run.status === 'open' && run.opensAt !== null && now >= run.opensAt;
  const elapsed = revealed ? sequenceElapsed(run.revealedAt, view.serverNow) : 0;
  const answer = g.result?.answer;

  useCue('newsflash', run.status === 'open' ? run.reveal.startedAt : null, run.status === 'open', view.serverNow, run.reveal.startedAt);
  useCue('stamp', run.revealedAt, !!revealed, view.serverNow, run.revealedAt);
  useCue('chaching', run.revealedAt, !!revealed && !!g.result?.winners.length, view.serverNow, run.revealedAt, 1200);
  useCue('lock', Object.values(run.locked).filter(Boolean).length, run.status === 'open', view.serverNow, view.serverNow);

  const boxState = (v: 'bullshit' | 'britain') => (revealed ? (answer === v ? 'correct' : 'wrong') : votingOpen ? 'open' : 'waiting');

  return (
    <div style={paper} data-testid="bob-front-page">
      <Masthead
        ear={
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: '0.14em' }}>HEADLINE</div>
            <div className="display" style={{ fontSize: 64 }} data-testid="bob-number">
              {g.number}
              <span style={{ fontSize: 34, opacity: 0.5 }}>/{g.total}</span>
            </div>
          </div>
        }
      />
      <div style={{ position: 'absolute', left: 52, top: 226, transform: 'rotate(-12deg)', zIndex: 2 }}>
        <Starburst size={180} fill={TABLOID.red} points={16} />
        <span className="display" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: TABLOID.white, fontSize: 32 }}>
          EXCLUSIVE
        </span>
      </div>

      <div style={{ position: 'absolute', left: 250, right: 90, top: 250, height: 360, display: 'flex', alignItems: 'center' }}>
        {run.status === 'ready' ? (
          <div data-testid="bob-ready" className="serif" style={{ fontSize: 110, lineHeight: 1 }}>Hold the front page…</div>
        ) : (
          <div style={{ textTransform: 'uppercase', width: '100%' }}>
            <WordReveal client={client} text={g.headline!} reveal={run.reveal} fontSize={headlineSize(g.headline!)} color={TABLOID.ink} />
          </div>
        )}
      </div>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 618, borderTop: `5px solid ${TABLOID.ink}`, borderBottom: `2px solid ${TABLOID.ink}`, height: 9 }} />

      {(['bullshit', 'britain'] as const).map((v) => (
        <VerdictBox key={v} verdict={v} state={boxState(v)} delay={revealed ? stepDelay(0.35, elapsed) : 0}>
          {revealed && answer === v && (
            <div style={{ position: 'absolute', bottom: 'calc(100% - 30px)', left: -10, right: -10, display: 'flex', flexWrap: 'wrap-reverse', justifyContent: 'center', gap: 10 }}>
              {g.result!.winners.map((w, i) => {
                const c = view.contestants.find((x) => x.id === w.contestantId);
                if (!c) return null;
                const col = colourById(c.colour);
                return (
                  <motion.span
                    key={w.contestantId}
                    data-testid={`bob-winner-${c.name}`}
                    initial={{ scale: 0, y: 40, rotate: -20 }}
                    animate={{ scale: 1, y: 0, rotate: i % 2 ? 4 : -4 }}
                    transition={{ ...spring.pop, delay: stepDelay(1.2 + i * 0.25, elapsed) }}
                    className="display"
                    style={{ background: col.hex, color: col.ink, border: `5px solid ${TABLOID.ink}`, boxShadow: `6px 6px 0 ${TABLOID.ink}`, padding: '6px 16px 10px', fontSize: g.result!.winners.length >= 3 ? 34 : 44, textTransform: 'uppercase', whiteSpace: 'nowrap' }}
                  >
                    {c.name} +{w.points}
                  </motion.span>
                );
              })}
            </div>
          )}
        </VerdictBox>
      ))}

      <div style={{ position: 'absolute', left: 865, top: 645, zIndex: 3 }}>
        {run.status === 'open' && <BigCountdown client={client} deadline={run.deadline} startsAt={run.opensAt} total={g.votingSeconds} size={190} sound={votingOpen} />}
      </div>

      <AnimatePresence mode="wait">
        {revealed ? (
          <motion.div
            key="explain"
            data-testid="bob-explanation"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ ...spring.soft, delay: stepDelay(2.4, elapsed) }}
            style={{ position: 'absolute', left: 90, right: 90, top: 868, minHeight: 170, background: TABLOID.white, border: `5px solid ${TABLOID.ink}`, boxShadow: `10px 10px 0 ${TABLOID.ink}`, padding: '18px 28px', display: 'flex', gap: 26, alignItems: 'flex-start' }}
          >
            <span className="display" style={{ fontSize: 120, lineHeight: 0.8, color: TABLOID.red, flex: 'none' }}>
              {answer === 'britain' ? 'T' : 'F'}
            </span>
            <div>
              <p style={{ margin: 0, fontSize: g.result!.explanation.length > 190 ? 29 : 33, fontWeight: 600, lineHeight: 1.22 }}>{g.result!.explanation}</p>
              {g.result!.attribution && (
                <p data-testid="bob-attribution" className="serif" style={{ margin: '8px 0 0', fontSize: 30 }}>
                  As reported by {g.result!.attribution.publication} · {g.result!.attribution.month}
                </p>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div key="bylines" exit={{ opacity: 0, transition: { duration: 0.2 } }} style={{ position: 'absolute', left: 90, right: 90, bottom: 40, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            {view.contestants.map((c) => (
              <ContestantSlab
                key={c.id}
                contestant={c}
                width={540}
                status={run.status === 'ready' ? 'Reading the papers…' : run.locked[c.id] ? '🔒 Locked in' : votingOpen ? 'Deciding…' : 'Reading…'}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {revealed && <VerdictStamp verdict={answer!} delay={stepDelay(0, elapsed)} settled={elapsed > 2.4} />}
    </div>
  );
}

function VerdictStamp({ verdict, delay, settled }: { verdict: 'bullshit' | 'britain'; delay: number; settled: boolean }) {
  const ink = verdict === 'britain' ? TABLOID.red : TABLOID.ink;
  // Slams down big over the page, holds for a beat, then settles onto the masthead's
  // price ear so the headline stays readable while the host reads the explanation.
  const final = { x: 735, y: -372, scale: 0.36, rotate: 8, opacity: 1 };
  return (
    <motion.div
      data-testid="bob-stamp"
      data-verdict={verdict}
      initial={settled ? final : { scale: 3.4, opacity: 0, rotate: -4, x: 0, y: 0 }}
      animate={{
        x: [0, 0, 0, final.x],
        y: [0, 0, 0, final.y],
        scale: [3.4, 1, 1, final.scale],
        rotate: [-4, -10, -10, final.rotate],
        opacity: [0, 1, 1, 1],
      }}
      transition={settled ? { duration: 0 } : { delay, duration: 2.3, times: [0, 0.12, 0.72, 1], ease: ['easeIn', 'linear', [0.6, 0, 0.3, 1]] }}
      className="display"
      style={{
        position: 'absolute',
        left: '50%',
        top: 430,
        marginLeft: -390,
        width: 780,
        textAlign: 'center',
        zIndex: 20,
        color: ink,
        border: `14px double ${ink}`,
        padding: '4px 20px 18px',
        fontSize: 170,
        textTransform: 'uppercase',
        background: TABLOID.paper,
        letterSpacing: '0.02em',
        pointerEvents: 'none',
        boxShadow: `0 0 0 6px ${TABLOID.paper}`,
      }}
    >
      {verdict}!
    </motion.div>
  );
}

function BobComplete({ g }: { g: BobTvView }) {
  return (
    <div style={paper} data-testid="game-complete">
      <Masthead ear={<div className="display" style={{ fontSize: 40 }}>FINAL</div>} />
      <div style={{ position: 'absolute', left: 120, right: 120, top: 330, textTransform: 'uppercase' }}>
        <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.soft} className="display" style={{ fontSize: 190, lineHeight: 0.9 }}>
          Stop the presses!
        </motion.div>
        <div className="serif" style={{ fontSize: 64, textTransform: 'none', marginTop: 30 }}>
          That’s all {g.total} headlines. {g.gameTitle} is put to bed.
        </div>
      </div>
    </div>
  );
}

/** Themed game introduction: a front page announcing the game. */
export function BobIntro({ number }: { number: string; title: string }) {
  return (
    <div style={paper} data-testid="game-intro">
      <Masthead ear={<div><div style={{ fontWeight: 800, fontSize: 18, letterSpacing: '0.14em' }}>GAME</div><div className="display" style={{ fontSize: 64 }}>{String(number).padStart(2, '0')}</div></div>} />
      <motion.h1
        data-testid="game-intro-title"
        initial={{ scale: 1.4, opacity: 0, rotate: -3 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={spring.slam}
        className="display"
        style={{ position: 'absolute', left: 120, right: 120, top: 280, margin: 0, fontSize: 168, lineHeight: 0.92, textTransform: 'uppercase' }}
      >
        Is it news… or is it nonsense?
      </motion.h1>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 720, borderTop: `5px solid ${TABLOID.ink}`, paddingTop: 22, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 40, fontSize: 30, fontWeight: 600, lineHeight: 1.25 }}>
        <p style={{ margin: 0 }}>Ten outrageous British headlines. Some genuinely happened.</p>
        <p style={{ margin: 0 }}>Some are complete bullshit. Vote on your phone and lock it in.</p>
        <p style={{ margin: 0, border: `3px dashed ${TABLOID.ink}`, padding: '8px 14px' }}>RULES / MINI-TRAILER PLACEHOLDER</p>
      </div>
    </div>
  );
}
