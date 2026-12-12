import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { BbPick, BbTvView } from '../../../engine/games/blindBet/engine';
import { colourById } from '../../../shared/palette';
import type { ContestantPublic, TvView } from '../../../shared/types';
import { RulesScreen, useLoop } from '../../components/RulesScreen';
import { isRecent, spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { useCue } from '../../design/sequence';
import { play, type Cue } from '../../design/sound';
import { BET } from '../../design/themes';
import { useServerNow, type ShowClient } from '../../net/client';

/**
 * Game 08 TV: a high-stakes purple-and-gold British game show. Oversized
 * gold numbers, ink outlines, hard shadows and a flat sunburst. The TV never
 * shows who has locked a bid or what anyone bid below the top bid.
 */
type Props = { view: TvView; client: ShowClient };

const stage: CSSProperties = { position: 'absolute', inset: 0, background: BET.purple, color: BET.cream, overflow: 'hidden' };
const INK = BET.ink;

export type Who = { name: string; hex: string; ink: string };
export const whoOf = (contestants: ContestantPublic[], pid: string | null | undefined): Who => {
  const c = contestants.find((x) => x.id === pid);
  const col = colourById(c?.colour);
  return { name: c?.name ?? '—', hex: col.hex, ink: col.ink };
};
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** Flat game-show sunburst (alternating rays, no gradients). */
export function Sunburst({ spin = false, opacity = 1, colour = BET.purpleLight }: { spin?: boolean; opacity?: number; colour?: string }) {
  const rays = 24;
  return (
    <motion.svg
      width={3000}
      height={3000}
      viewBox="-1500 -1500 3000 3000"
      aria-hidden
      animate={spin ? { rotate: 360 } : { rotate: 0 }}
      transition={spin ? { duration: 90, repeat: Infinity, ease: 'linear' } : undefined}
      style={{ position: 'absolute', left: 960 - 1500, top: 600 - 1500, opacity, pointerEvents: 'none' }}
    >
      {Array.from({ length: rays }, (_, i) => {
        const a0 = (i / rays) * Math.PI * 2;
        const a1 = ((i + 0.5) / rays) * Math.PI * 2;
        return <polygon key={i} points={`0,0 ${Math.cos(a0) * 1600},${Math.sin(a0) * 1600} ${Math.cos(a1) * 1600},${Math.sin(a1) * 1600}`} fill={colour} />;
      })}
    </motion.svg>
  );
}

function Header({ g, right }: { g: BbTvView; right?: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 44, display: 'flex', alignItems: 'center', zIndex: 4 }}>
      <span className="display" style={{ fontSize: 46, color: BET.gold, textTransform: 'uppercase', letterSpacing: '0.03em', textShadow: inkOutline(2.5, INK, 5) }}>
        The Blind <span className="serif" style={{ textTransform: 'none', color: BET.cream }}>Bet</span>
      </span>
      <div style={{ flex: 1 }} />
      {right ?? (
        <span className="display" data-testid="bb-cat-number" style={{ fontSize: 40, background: BET.gold, color: INK, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '0 20px 4px' }}>
          Category {g.index + 1}<span style={{ opacity: 0.5 }}>/{g.total}</span>
        </span>
      )}
    </div>
  );
}

function CategoryCard({ text, size = 84, top = 150 }: { text: string; size?: number; top?: number }) {
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', zIndex: 3 }}>
      <div data-testid="bb-category" className="display" style={{ background: BET.cream, color: INK, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '10px 44px 18px', fontSize: text.length > 34 ? size * 0.78 : size, textTransform: 'uppercase', lineHeight: 0.95, transform: 'rotate(-1.2deg)', maxWidth: 1650, textAlign: 'center' }}>
        {text}
      </div>
    </div>
  );
}

function Stake({ n, win, size = 1 }: { n: number; win: boolean; size?: number }) {
  return (
    <div style={{ textAlign: 'center', background: win ? BET.win : BET.lose, color: '#fff', border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: `${6 * size}px ${30 * size}px ${12 * size}px`, minWidth: 260 * size }}>
      <div className="label" style={{ color: '#fff', fontSize: 22 * size }}>{win ? 'Nail it' : 'Miss it'}</div>
      <div className="display" style={{ fontSize: 110 * size, lineHeight: 0.95 }}>{signed(win ? n : -n)}</div>
    </div>
  );
}

const BigNumber = ({ n, size, colour = BET.gold }: { n: number | string; size: number; colour?: string }) => (
  <span className="display" style={{ fontSize: size, lineHeight: 0.82, color: colour, fontVariantNumeric: 'tabular-nums', textShadow: inkOutline(Math.max(4, size / 45), INK, size / 18, size >= 200 ? 24 : 8) }}>{n}</span>
);

/**
 * Plays a cue once for a timestamped event — including when the component
 * mounts for that event (useCue only fires on changes after mount) — but only
 * if the event is recent, so reconnects never replay it.
 */
function useEventCue(cue: Cue, at: number | null | undefined, serverNow: number, delayMs = 0) {
  const played = useRef<number | null>(null);
  useEffect(() => {
    if (!at || played.current === at || !isRecent(at, serverNow)) return;
    const t = setTimeout(() => {
      played.current = at;
      play(cue);
    }, delayMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
}

export function BbTv({ view, client }: Props) {
  const g = view.game as BbTvView;
  const now = useServerNow(client, 100);
  if (!g) return null;
  if (g.complete) return <Recap g={g} contestants={view.contestants} />;
  switch (g.phase) {
    case 'preview':
      return <Teaser g={g} />;
    case 'bidding':
      return <Bidding g={g} serverNow={view.serverNow} />;
    case 'challenge':
      // Producer, 12 Dec: Start → the clock at once; the calls stay sealed until the clock runs out (then they are
      // revealed here while the Host decides) — or, if the Host judges first, they appear on the result.
      if (g.challenge?.startedAt && g.predictions?.revealAt) return <PredictionReveal g={g} view={view} client={client} />;
      if (g.challenge?.startedAt && now >= g.challenge.startedAt) return <Challenge g={g} view={view} client={client} />;
      return <Reveal g={g} view={view} client={client} />;
    case 'suddenDeath':
      return <Reveal g={g} view={view} client={client} />;
    case 'result':
      return <Result g={g} view={view} />;
  }
}

// ---------------------------------------------------------------- category teaser

function Teaser({ g }: { g: BbTvView }) {
  return (
    <div style={stage} data-testid="bb-teaser">
      <Sunburst spin opacity={0.55} />
      <Header g={g} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 190, textAlign: 'center' }}>
        <div className="serif" style={{ fontSize: 80 }}>Category {g.index + 1} of {g.total}…</div>
        <motion.div
          initial={{ rotateY: 0, scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1, rotate: [-3, 3, -3] }}
          transition={{ scale: spring.pop, opacity: { duration: 0.3 }, rotate: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } }}
          className="display"
          style={{ margin: '50px auto 0', width: 980, height: 520, background: BET.gold, color: INK, border: `10px solid ${INK}`, boxShadow: `24px 24px 0 ${INK}`, display: 'grid', placeItems: 'center', fontSize: 420, lineHeight: 1 }}
        >
          ?
        </motion.div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- bidding

function Bidding({ g, serverNow }: { g: BbTvView; serverNow: number }) {
  const bid = g.bid ?? 1;
  const fresh = isRecent(g.bidAt, serverNow, 1500);
  // One short punch per +1 (only for live changes, never on reconnect). Never a cue for locks.
  useCue('bidPop', bid, bid > 1, serverNow, g.bidAt);
  useEventCue('reveal', g.revealedAt, serverNow);
  return (
    <div style={stage} data-testid="bb-bidding" data-bid={bid}>
      <Sunburst spin opacity={0.45} />
      <Header g={g} />
      <motion.div initial={isRecent(g.revealedAt, serverNow) ? { y: -300, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={spring.slam}>
        <CategoryCard text={g.category!.prompt} />
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 330, textAlign: 'center' }}>
        <div className="label" style={{ color: BET.gold, fontSize: 34 }}>Current bid</div>
        <motion.div
          key={bid}
          data-testid="bb-bid"
          initial={fresh ? { scale: 1.35, rotate: -4 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 14 }}
          style={{ display: 'inline-block', marginTop: 4 }}
        >
          <BigNumber n={bid} size={430} />
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 150, top: 560 }}><Stake n={bid} win /></div>
      <div style={{ position: 'absolute', right: 150, top: 560 }}><Stake n={bid} win={false} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center' }}>
        <span className="display" data-testid="bb-terms" style={{ fontSize: 54, background: BET.purpleDeep, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '6px 34px 12px' }}>
          {bid} {bid === 1 ? 'answer' : 'answers'} in <span style={{ color: BET.gold }}>{bid * g.secondsPerBid} seconds</span>
        </span>
        <div className="serif" style={{ fontSize: 40, marginTop: 26 }}>Lock in on your phone — in secret.</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- reveal → ready / sudden death

/** Reveal timeline (seconds after bidding closed). Reconnects skip ahead instead of replaying. */
const DRUM = 1.7;
const SETTLE = 4.2;

function Reveal({ g, view, client }: { g: BbTvView; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 100);
  const recent = isRecent(g.closedAt, view.serverNow, 8000);
  const t = recent && g.closedAt ? (now - g.closedAt) / 1000 : Infinity;
  useEventCue('drumroll', g.closedAt, view.serverNow);
  useEventCue('betFlash', g.closedAt, view.serverNow, DRUM * 1000);
  const tie = g.leaders.length > 1;
  const step = t < DRUM ? 'closed' : t < SETTLE ? 'flash' : 'settled';
  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === 'closed' && <Closed key="closed" g={g} />}
      {step === 'flash' && <Flash key="flash" g={g} contestants={view.contestants} />}
      {step === 'settled' && (tie ? <SuddenDeath key="sd" g={g} view={view} client={client} /> : <Ready key="ready" g={g} contestants={view.contestants} />)}
    </AnimatePresence>
  );
}

function Closed({ g }: { g: BbTvView }) {
  return (
    <motion.div style={stage} data-testid="bb-closed" exit={{ opacity: 0 }}>
      <Sunburst spin opacity={0.35} />
      <Header g={g} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center' }}>
        <motion.div initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.slam} className="display" style={{ fontSize: 200, textTransform: 'uppercase', color: BET.gold, textShadow: inkOutline(6, INK, 14) }}>
          Bids are in
        </motion.div>
        <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.6, repeat: Infinity }} className="serif" style={{ fontSize: 64, marginTop: 20 }}>
          And the highest bid is…
        </motion.div>
      </div>
    </motion.div>
  );
}

function Flash({ g, contestants }: { g: BbTvView; contestants: ContestantPublic[] }) {
  const leaders = g.leaders.map((id) => whoOf(contestants, id));
  const tie = leaders.length > 1;
  const solo = leaders[0];
  return (
    <motion.div style={{ ...stage, background: tie ? BET.lose : solo.hex, color: tie ? '#fff' : solo.ink }} data-testid="bb-flash" exit={{ opacity: 0, transition: { duration: 0.25 } }}>
      <motion.div aria-hidden initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.5 }} style={{ position: 'absolute', inset: 0, background: '#fff', zIndex: 5 }} />
      <Sunburst spin opacity={0.18} colour="#000" />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center' }}>
        {tie ? (
          <>
            <motion.div initial={{ scale: 3, rotate: -12 }} animate={{ scale: 1, rotate: -3 }} transition={spring.slam} className="display" style={{ fontSize: 260, lineHeight: 0.9, color: BET.gold, textShadow: inkOutline(8, INK, 16) }}>
              IT’S A TIE!
            </motion.div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 30, marginTop: 40 }}>
              {leaders.map((w, i) => (
                <motion.span key={w.name} initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.3 + i * 0.15 }} className="display" style={{ background: w.hex, color: w.ink, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '6px 34px 14px', fontSize: 100, textTransform: 'uppercase' }}>
                  {w.name}
                </motion.span>
              ))}
            </div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="display" style={{ fontSize: 90, marginTop: 50, textTransform: 'uppercase' }}>
              {leaders.length === 2 ? 'Both' : 'All three'} bid <span style={{ color: BET.gold }}>{g.topBid}</span> · Sudden death!
            </motion.div>
          </>
        ) : (
          <>
            <motion.div initial={{ scale: 2.6, opacity: 0, letterSpacing: '0.3em' }} animate={{ scale: 1, opacity: 1, letterSpacing: '0em' }} transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }} className="display" data-testid="bb-flash-name" style={{ fontSize: 280, lineHeight: 0.88, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(9, INK, 18) }}>
              {solo.name}
            </motion.div>
            <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: -4 }} transition={{ ...spring.slam, delay: 0.45 }} style={{ display: 'inline-flex', alignItems: 'center', gap: 30, marginTop: 40, background: BET.purple, border: `9px solid ${INK}`, boxShadow: `20px 20px 0 ${INK}`, padding: '0 50px 20px' }}>
              <span className="display" style={{ fontSize: 120, color: BET.cream, textTransform: 'uppercase' }}>bids</span>
              <BigNumber n={g.topBid!} size={330} />
            </motion.div>
          </>
        )}
      </div>
    </motion.div>
  );
}

function Ready({ g, contestants }: { g: BbTvView; contestants: ContestantPublic[] }) {
  const ch = g.challenge!;
  const w = whoOf(contestants, ch.pid);
  return (
    <motion.div style={stage} data-testid="bb-ready" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <Sunburst opacity={0.35} />
      <Header g={g} />
      <ChallengeTop g={g} w={w} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 470, textAlign: 'center' }}>
        <BigNumber n={ch.seconds} size={330} colour={BET.cream} />
        <div className="display" style={{ fontSize: 60, color: BET.gold, textTransform: 'uppercase', marginTop: 6 }}>seconds on the clock</div>
      </div>
      <div style={{ position: 'absolute', left: 150, top: 520 }}><Stake n={ch.target * g.stakes.multiplier} win /></div>
      <div style={{ position: 'absolute', right: 150, top: 520 }}><Stake n={ch.target * g.stakes.multiplier} win={false} /></div>
      {g.predictions ? (
        <div data-testid="bb-pred-status" style={{ position: 'absolute', left: 0, right: 0, bottom: 44, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30 }}>
          <span className="serif" style={{ fontSize: 46 }}>Back your boy… or calling bullshit?</span>
          {g.predictions.predictors.map((pid) => {
            const p = whoOf(contestants, pid);
            const locked = g.predictions!.locked[pid];
            return (
              <motion.span key={pid} data-testid={`bb-pred-status-${p.name}`} data-locked={locked} animate={{ scale: locked ? 1 : [1, 1.04, 1] }} transition={locked ? spring.pop : { duration: 1.4, repeat: Infinity }} className="display" style={{ background: p.hex, color: p.ink, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '0 18px 6px', fontSize: 44, textTransform: 'uppercase', opacity: locked ? 1 : 0.7 }}>
                {p.name} {locked ? '🔒' : '…'}
              </motion.span>
            );
          })}
        </div>
      ) : (
        <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.6, repeat: Infinity }} className="serif" style={{ position: 'absolute', left: 0, right: 0, bottom: 64, textAlign: 'center', fontSize: 52 }}>
          The clock starts on the host’s word…
        </motion.div>
      )}
    </motion.div>
  );
}

function ChallengeTop({ g, w }: { g: BbTvView; w: Who }) {
  const ch = g.challenge!;
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 140, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
      <span className="display" data-testid="bb-challenger" style={{ background: w.hex, color: w.ink, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '0 36px 10px', fontSize: 110, textTransform: 'uppercase', lineHeight: 1.05 }}>
        {w.name}
      </span>
      <span className="display" data-testid="bb-challenge-text" style={{ fontSize: ch.text.length > 40 ? 64 : 80, textTransform: 'uppercase', textAlign: 'center', lineHeight: 0.95, color: BET.cream, textShadow: inkOutline(3, INK, 8) }}>
        {ch.text}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- predictions (final amendment §6)

export const PICK_TV: Record<BbPick, { title: string; emoji: string; bg: string; fg: string }> = {
  back: { title: 'Back Your Boy', emoji: '🤝', bg: BET.win, fg: '#fff' },
  bs: { title: 'Calling Bullshit', emoji: '🚩', bg: BET.lose, fg: '#fff' },
};

/**
 * Start → this plays BEFORE the clock (startedAt is after it): the bidder finds out, one card at a time, whether
 * the other two believe in them. Pure function of the reveal timestamp, so a reconnect joins it mid-way.
 */
function PredictionReveal({ g, view, client }: { g: BbTvView; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 100);
  const P = g.predictions!;
  const ch = g.challenge!;
  const at = P.revealAt!;
  const t = (now - at) / 1000;
  // Time's up: the two cards flip over ~5 s, then the verdict line waits for the Host's call.
  const total = 5;
  const w = whoOf(view.contestants, ch.pid);
  const picks = P.picks ?? {};
  // Paced to the reveal's length (7 s live): card 1 at 20 %, card 2 at 45 %, the verdict at 70 %.
  const flipAt = (i: number) => total * (0.2 + i * 0.25);
  const verdictAt = total * 0.7;
  const all = P.predictors.map((p) => picks[p]);
  const verdict = all.every((x) => x === 'back') ? 'They believe in you!' : all.every((x) => x === 'bs') ? 'Nobody believes in you!' : all.some((x) => x === null) ? 'The verdict is in…' : 'A split decision!';
  useEventCue('drumroll', at, view.serverNow);
  useEventCue('betFlash', at, view.serverNow, flipAt(0) * 1000);
  useEventCue('betFlash', P.predictors.length > 1 ? at + 1 : null, view.serverNow, flipAt(1) * 1000);
  return (
    <div style={stage} data-testid="bb-pred-reveal">
      <Sunburst spin opacity={0.35} />
      <Header g={g} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 140, textAlign: 'center' }}>
        <span className="display" style={{ background: w.hex, color: w.ink, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '0 34px 10px', fontSize: 90, textTransform: 'uppercase' }}>{w.name}</span>
        <div className="serif" style={{ fontSize: 60, marginTop: 34 }}>Do they believe you can {ch.text.replace(/^Name/, 'name')}?</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 400, display: 'flex', justifyContent: 'center', gap: 70 }}>
        {P.predictors.map((pid, i) => {
          const p = whoOf(view.contestants, pid);
          const pick = picks[pid];
          const shown = t >= flipAt(i);
          const look = pick ? PICK_TV[pick] : null;
          return (
            <div key={pid} style={{ width: 620, height: 470, perspective: 1600 }} data-testid={`bb-pred-card-${p.name}`} data-pick={shown ? (pick ?? 'none') : ''}>
              <motion.div initial={false} animate={{ rotateY: shown ? 180 : 0 }} transition={{ duration: 0.6, ease: [0.3, 1.4, 0.5, 1] }} style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d' }}>
                {/* Back: the predictor, sealed. */}
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', background: BET.purpleDeep, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
                  <span className="display" style={{ fontSize: 80, textTransform: 'uppercase', color: p.hex, textShadow: inkOutline(3, INK, 6) }}>{p.name}</span>
                  <span className="display" style={{ fontSize: 150, color: BET.gold }}>?</span>
                </div>
                {/* Front: the call. */}
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: look?.bg ?? BET.purple, color: look?.fg ?? BET.cream, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, textAlign: 'center' }}>
                  <span className="display" style={{ fontSize: 56, textTransform: 'uppercase', background: p.hex, color: p.ink, border: `5px solid ${INK}`, padding: '0 18px 6px' }}>{p.name}</span>
                  <span style={{ fontSize: 110, lineHeight: 1 }}>{look?.emoji ?? '🤐'}</span>
                  <span className="display" style={{ fontSize: 76, lineHeight: 0.95, textTransform: 'uppercase', textShadow: inkOutline(3, INK, 6) }}>{look?.title ?? 'No call'}</span>
                  {pick && (
                    <span style={{ fontSize: 30, fontWeight: 800 }}>
                      {w.name} succeeds {signed(pick === 'back' ? g.stakes.backPass : g.stakes.bsPass)} · fails {signed(pick === 'back' ? g.stakes.backFail : g.stakes.bsFail)}
                    </span>
                  )}
                </div>
              </motion.div>
            </div>
          );
        })}
      </div>
      <AnimatePresence>
        {t >= verdictAt && (
          <motion.div key="verdict" initial={{ scale: 2.4, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={spring.slam} className="display" data-testid="bb-pred-verdict" style={{ position: 'absolute', left: 0, right: 0, bottom: 60, textAlign: 'center', fontSize: 90, textTransform: 'uppercase', color: BET.gold, textShadow: inkOutline(5, INK, 10) }}>
            {verdict} <span style={{ fontSize: 50, color: BET.cream }}>Time’s up — over to the Host…</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------- the challenge clock

function useClockCues(left: number, startedAt: number | null, serverNow: number, totalMs: number) {
  const secs = Math.ceil(left / 1000);
  const last = useRef(secs);
  useEffect(() => {
    if (secs !== last.current && isRecent(startedAt, serverNow, totalMs + 5000)) {
      if (secs <= 10 && secs > 0) play('tick');
      if (secs === 0 && last.current > 0) play('horn');
    }
    last.current = secs;
  }, [secs, startedAt, serverNow, totalMs]);
}

function Challenge({ g, view, client }: { g: BbTvView; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 100);
  const ch = g.challenge!;
  const w = whoOf(view.contestants, ch.pid);
  const left = Math.max(0, (ch.deadline ?? now) - now);
  const expired = left <= 0;
  const urgent = !expired && left <= 10_000;
  const frac = Math.min(1, left / (ch.seconds * 1000));
  useClockCues(left, ch.startedAt, view.serverNow, ch.seconds * 1000);
  return (
    <div style={stage} data-testid="bb-challenge" data-expired={expired}>
      <Sunburst opacity={0.3} />
      <motion.div
        aria-hidden
        animate={urgent ? { opacity: [0, 0.9, 0] } : { opacity: expired ? 1 : 0 }}
        transition={urgent ? { duration: 1, repeat: Infinity } : { duration: 0.2 }}
        style={{ position: 'absolute', inset: 0, border: `20px solid ${BET.lose}`, pointerEvents: 'none', zIndex: 5 }}
      />
      <Header g={g} />
      <ChallengeTop g={g} w={w} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 430, textAlign: 'center' }}>
        <motion.div data-testid="bb-clock" data-ms={left} animate={urgent ? { scale: [1, 1.05, 1] } : { scale: 1 }} transition={urgent ? { duration: 1, repeat: Infinity } : undefined} style={{ display: 'inline-block' }}>
          <BigNumber n={Math.ceil(left / 1000)} size={380} colour={expired || urgent ? BET.lose : BET.gold} />
        </motion.div>
        <div style={{ margin: '24px auto 0', width: 1100, height: 34, border: `6px solid ${INK}`, background: BET.purpleDeep, boxShadow: `8px 8px 0 ${INK}` }}>
          <div style={{ width: `${frac * 100}%`, height: '100%', background: urgent || expired ? BET.lose : w.hex, transition: 'width 120ms linear' }} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 120, top: 520 }}><Stake n={ch.target * g.stakes.multiplier} win size={0.85} /></div>
      <div style={{ position: 'absolute', right: 120, top: 520 }}><Stake n={ch.target * g.stakes.multiplier} win={false} size={0.85} /></div>
      <AnimatePresence>
        {expired && (
          <motion.div
            data-testid="bb-awaiting"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            exit={{ opacity: 0 }}
            transition={spring.slam}
            className="display"
            style={{ position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', background: BET.lose, color: '#fff', borderTop: `7px solid ${INK}`, borderBottom: `7px solid ${INK}`, fontSize: 70, padding: '4px 0 12px', textTransform: 'uppercase', zIndex: 6 }}
          >
            Time! Awaiting the host’s verdict
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------- sudden death

function SuddenDeath({ g, view, client }: { g: BbTvView; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 100);
  const sd = g.sd!;
  const left = sd.deadline ? Math.max(0, sd.deadline - now) : g.suddenDeathSeconds * 1000;
  const running = sd.deadline !== null;
  const expired = running && left <= 0;
  useClockCues(left, sd.turnStartedAt, view.serverNow, g.suddenDeathSeconds * 1000);
  const lastKind = sd.last?.kind;
  useCue(lastKind === 'eliminated' ? 'eliminate' : 'specCorrect', sd.last?.seq, !!sd.last, view.serverNow, sd.last?.at);
  const cards = sd.order;
  const width = cards.length === 3 ? 500 : 640;
  const nextUp = whoOf(view.contestants, sd.current ?? sd.alive[0]);
  return (
    <motion.div style={stage} data-testid="bb-sd" data-running={running} data-expired={expired} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <Sunburst opacity={0.3} colour={BET.purpleDeep} />
      <Header g={g} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 130, textAlign: 'center' }}>
        <span className="display" style={{ fontSize: 120, color: '#fff', background: BET.lose, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '0 40px 10px', textTransform: 'uppercase', display: 'inline-block', transform: 'rotate(-1.5deg)' }}>
          Sudden death
        </span>
        <div className="display" style={{ fontSize: 58, marginTop: 22, textTransform: 'uppercase', textShadow: inkOutline(3, INK, 6) }}>
          {g.category!.prompt} <span style={{ color: BET.gold }}>· {g.suddenDeathSeconds}s an answer</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 80, right: 80, top: 430, display: 'flex', justifyContent: 'center', gap: 50 }}>
        {cards.map((pid) => {
          const w = whoOf(view.contestants, pid);
          const out = !sd.alive.includes(pid);
          const active = running && sd.current === pid;
          const justValid = sd.last?.kind === 'valid' && sd.last.pid === pid && isRecent(sd.last.at, now, 900);
          return (
            <motion.div
              key={pid}
              data-testid={`bb-sd-card-${w.name}`}
              data-state={out ? 'out' : active ? 'active' : 'alive'}
              animate={{ y: active ? -30 : 0, scale: active ? 1.06 : out ? 0.94 : 1 }}
              transition={spring.soft}
              style={{ position: 'relative', width, height: 400, background: out ? BET.purpleDeep : w.hex, color: out ? BET.cream : w.ink, border: `8px solid ${active ? BET.gold : INK}`, boxShadow: `16px 16px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}
            >
              <span className="display" style={{ fontSize: w.name.length > 10 ? 78 : 104, textTransform: 'uppercase', lineHeight: 0.95, textAlign: 'center', padding: '0 20px', opacity: out ? 0.45 : 1, textDecoration: out ? 'line-through' : 'none', textDecorationThickness: 8 }}>{w.name}</span>
              {active && (
                <span data-testid="bb-sd-clock" data-ms={left} className="display" style={{ fontSize: 170, lineHeight: 0.85, color: expired || left <= 2000 ? BET.lose : BET.gold, textShadow: inkOutline(5, INK, 8) }}>
                  {Math.ceil(left / 1000)}
                </span>
              )}
              {!active && !out && <span className="label" style={{ color: 'inherit', fontSize: 24 }}>Still standing</span>}
              <AnimatePresence>
                {justValid && (
                  <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="display" style={{ position: 'absolute', top: -40, right: -30, width: 110, height: 110, borderRadius: '50%', background: BET.win, color: '#fff', border: `6px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: 70 }}>
                    ✓
                  </motion.span>
                )}
              </AnimatePresence>
              {out && (
                <motion.span
                  data-testid={`bb-sd-out-${w.name}`}
                  initial={isRecent(sd.eliminated.find((e) => e.pid === pid)?.at, view.serverNow) ? { scale: 3, rotate: -30, opacity: 0 } : false}
                  animate={{ scale: 1, rotate: -12, opacity: 1 }}
                  transition={spring.slam}
                  className="display"
                  style={{ display: 'inline-block', marginTop: 10, fontSize: 80, color: '#fff', background: BET.lose, border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '0 26px 8px', textTransform: 'uppercase' }}
                >
                  Out {signed(-sd.bid * g.stakes.multiplier)}
                </motion.span>
              )}
            </motion.div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 56, textAlign: 'center' }}>
        {expired ? (
          <span className="display" data-testid="bb-sd-awaiting" style={{ fontSize: 64, background: BET.lose, color: '#fff', border: `6px solid ${INK}`, padding: '2px 30px 10px', textTransform: 'uppercase' }}>Time! Host to judge</span>
        ) : running ? (
          <span className="display" style={{ fontSize: 54 }}>Last one standing wins <span style={{ color: BET.gold }}>{signed(sd.bid * g.stakes.multiplier)}</span> · each knocked out <span style={{ color: '#ff8b80' }}>{signed(-sd.bid * g.stakes.multiplier)}</span></span>
        ) : (
          <span className="display" data-testid="bb-sd-next" style={{ fontSize: 60 }}>
            {sd.started ? 'Next up' : 'First up'}: <span style={{ color: BET.gold }}>{nextUp.name}</span>
          </span>
        )}
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------- result

function Result({ g, view }: { g: BbTvView; view: TvView }) {
  const r = g.result!;
  const fresh = isRecent(r.at, view.serverNow, 4000);
  useEventCue(r.kind === 'fail' ? 'betLose' : 'betWin', r.at, view.serverNow);
  if (r.kind === 'suddenDeath') return <SdResult g={g} view={view} fresh={fresh} />;
  const pass = r.kind === 'pass';
  const d = r.deltas[0];
  const w = whoOf(view.contestants, d.pid);
  const preds = r.predictions ?? [];
  return (
    <div style={{ ...stage, background: pass ? BET.win : BET.lose }} data-testid="bb-result" data-kind={r.kind}>
      <Sunburst spin={pass} opacity={0.18} colour="#000" />
      <Header g={g} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center' }}>
        <motion.div initial={fresh ? { scale: 3, rotate: -14, opacity: 0 } : false} animate={{ scale: 1, rotate: -4, opacity: 1 }} transition={spring.slam} className="display" data-testid="bb-verdict" style={{ fontSize: 250, lineHeight: 0.9, color: '#fff', textShadow: inkOutline(8, INK, 16), textTransform: 'uppercase' }}>
          {pass ? 'Nailed it!' : 'Bust!'}
        </motion.div>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 50, marginTop: 60 }}>
          <span className="display" style={{ background: w.hex, color: w.ink, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '0 36px 10px', fontSize: 110, textTransform: 'uppercase' }}>{w.name}</span>
          <motion.span initial={fresh ? { scale: 0, y: 80 } : false} animate={{ scale: 1, y: 0 }} transition={{ ...spring.pop, delay: 0.5 }} data-testid="bb-delta" style={{ display: 'inline-block' }}>
            <BigNumber n={signed(d.points)} size={300} colour={pass ? BET.gold : '#fff'} />
          </motion.span>
        </div>
        <motion.div initial={fresh ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="serif" style={{ fontSize: 48, marginTop: 40, color: '#fff' }}>
          {g.challenge!.text} — {pass ? `done${r.afterExpiry ? '' : ` with ${Math.ceil((r.remainingMs ?? 0) / 1000)}s to spare`}` : 'not this time'}.{preds.length ? '' : ' Everyone else scores zero.'}
        </motion.div>
        {preds.length > 0 && (
          // Final amendment §6.5: every contestant's adjustment — the two predictions settle on the bidder's fate.
          <div style={{ display: 'flex', justifyContent: 'center', gap: 40, marginTop: 34 }}>
            {preds.map((x, i) => {
              const p = whoOf(view.contestants, x.pid);
              const right = x.points > 0;
              return (
                <motion.div key={x.pid} data-testid={`bb-pred-result-${p.name}`} data-points={x.points} initial={fresh ? { y: 120, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 1.5 + i * 0.35 }} style={{ display: 'flex', alignItems: 'center', gap: 18, background: BET.purple, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '8px 24px 12px' }}>
                  <span className="display" style={{ fontSize: 48, textTransform: 'uppercase', color: p.hex, textShadow: inkOutline(2.5, INK, 4) }}>{p.name}</span>
                  <span className="display" style={{ fontSize: 30, textTransform: 'uppercase', color: BET.cream }}>{x.pick ? `${PICK_TV[x.pick].emoji} ${PICK_TV[x.pick].title}` : 'No call'}</span>
                  <BigNumber n={signed(x.points)} size={90} colour={right ? BET.gold : x.points < 0 ? '#ff8b80' : BET.cream} />
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function SdResult({ g, view, fresh }: { g: BbTvView; view: TvView; fresh: boolean }) {
  const r = g.result!;
  const w = whoOf(view.contestants, r.winner);
  return (
    <div style={stage} data-testid="bb-result" data-kind="suddenDeath">
      <Sunburst spin opacity={0.5} />
      <Header g={g} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center' }}>
        <div className="display" style={{ fontSize: 70, textTransform: 'uppercase', color: BET.gold, textShadow: inkOutline(3, INK, 6) }}>Last one standing</div>
        <motion.div initial={fresh ? { scale: 2.5, opacity: 0 } : false} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={spring.slam} className="display" data-testid="bb-sd-winner" style={{ display: 'inline-block', marginTop: 14, fontSize: w.name.length > 10 ? 150 : 200, lineHeight: 1, textTransform: 'uppercase', background: w.hex, color: w.ink, border: `9px solid ${INK}`, boxShadow: `20px 20px 0 ${INK}`, padding: '0 50px 16px' }}>
          {w.name}
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 600, display: 'flex', justifyContent: 'center', gap: 40 }}>
        {r.deltas.map((d, i) => {
          const p = whoOf(view.contestants, d.pid);
          return (
            <motion.div key={d.pid} data-testid={`bb-delta-${p.name}`} initial={fresh ? { y: 140, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.6 + i * 0.25 }} style={{ background: BET.purple, color: BET.cream, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '10px 40px 20px', textAlign: 'center', minWidth: 380 }}>
              <div className="display" style={{ fontSize: 64, textTransform: 'uppercase', color: p.hex, textShadow: inkOutline(2.5, INK, 4) }}>{p.name}</div>
              <BigNumber n={signed(d.points)} size={170} colour={d.points > 0 ? BET.gold : '#ff8b80'} />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- end of game recap

function Recap({ g, contestants }: { g: BbTvView; contestants: ContestantPublic[] }) {
  useEffect(() => play('fanfare'), []);
  return (
    <div style={stage} data-testid="bb-recap">
      <Sunburst spin opacity={0.3} />
      <Header g={g} right={<span />} />
      <div className="display" style={{ position: 'absolute', left: 100, top: 120, fontSize: 96, textTransform: 'uppercase', color: BET.gold, textShadow: inkOutline(4, INK, 10) }}>All bets are off</div>
      <div style={{ position: 'absolute', left: 100, right: 100, top: 270, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px 40px' }}>
        {g.recap.map((e, i) => (
          <motion.div key={e.index} initial={{ x: i % 2 ? 200 : -200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: i * 0.12 }} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 18px', background: BET.purpleDeep, border: `5px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '8px 20px' }}>
            <span className="display" style={{ width: 54, fontSize: 48, color: BET.gold }}>{e.index + 1}</span>
            <span style={{ flex: '1 1 300px', fontSize: 28, fontWeight: 750, lineHeight: 1.1 }}>{e.title}</span>
            <span style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginLeft: 'auto' }}>
              {e.deltas.map((d) => {
                const p = whoOf(contestants, d.pid);
                return (
                  <span key={d.pid} className="display" style={{ background: p.hex, color: p.ink, border: `4px solid ${INK}`, padding: '0 12px 4px', fontSize: 30, whiteSpace: 'nowrap' }}>
                    {p.name} {signed(d.points)}
                  </span>
                );
              })}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- native rules screen

const RULES_PALETTE = { bg: BET.purple, text: BET.cream, accent: BET.gold, panel: BET.cream, panelText: INK, ink: INK };

function PhoneExample() {
  const frame = useLoop([1, 2, 3, 4, 5, 'lock', 'lock'] as const, 850);
  const locked = frame === 'lock';
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <div style={{ width: 200, height: 290, background: '#7e2f7a', border: `7px solid ${INK}`, borderRadius: 30, boxShadow: `10px 10px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: '#fff' }}>
        <span className="label" style={{ color: '#fff', fontSize: 15 }}>{locked ? 'Locked in' : 'Current bid'}</span>
        <motion.span key={String(frame)} initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 14 }} className="display" style={{ fontSize: 110, lineHeight: 0.85, color: BET.gold, textShadow: inkOutline(3, INK, 5) }}>
          {locked ? '🔒' : frame}
        </motion.span>
        <span className="display" style={{ fontSize: 26, background: locked ? BET.purpleDeep : BET.gold, color: locked ? BET.cream : INK, border: `4px solid ${INK}`, padding: '2px 14px 5px' }}>{locked ? 'At 4' : 'Lock in'}</span>
      </div>
      <motion.span animate={{ y: [0, -10, 0] }} transition={{ duration: 0.85, repeat: Infinity }} className="display" style={{ position: 'absolute', right: 40, top: 40, fontSize: 64, color: BET.gold, textShadow: inkOutline(3, INK, 5) }}>+1</motion.span>
    </div>
  );
}

function ClockExample() {
  const n = useLoop([24, 21, 18, 15, 12, 9, 6, 3, 0] as const, 600);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <span className="display" style={{ fontSize: 46, color: BET.cream, textTransform: 'uppercase' }}>Bid 8 = 8 answers</span>
      <span className="display" style={{ fontSize: 150, lineHeight: 0.85, color: n <= 9 ? BET.lose : BET.gold, textShadow: inkOutline(4, INK, 8), fontVariantNumeric: 'tabular-nums' }}>{n}</span>
      <div style={{ width: 380, height: 26, border: `5px solid ${INK}`, background: BET.purpleDeep }}>
        <div style={{ width: `${(n / 24) * 100}%`, height: '100%', background: n <= 9 ? BET.lose : BET.gold, transition: 'width 500ms linear' }} />
      </div>
      <span style={{ fontSize: 24, fontWeight: 700, color: BET.cream }}>in 24 seconds</span>
    </div>
  );
}

function StakesExample() {
  const win = useLoop([true, false] as const, 1500);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <motion.div key={String(win)} initial={{ scale: 2, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: -5, opacity: 1 }} transition={spring.slam}>
        <Stake n={16} win={win} />
      </motion.div>
    </div>
  );
}

/** Rules visual: the two calls, flipping between them, with their ±5. */
function PredictExample() {
  const back = useLoop([true, false] as const, 1500);
  const look = PICK_TV[back ? 'back' : 'bs'];
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <motion.div key={String(back)} initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.45 }} className="display" style={{ background: look.bg, color: look.fg, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '10px 26px 14px', textAlign: 'center', textTransform: 'uppercase', lineHeight: 0.95 }}>
        <div style={{ fontSize: 70 }}>{look.emoji}</div>
        <div style={{ fontSize: 46, textShadow: inkOutline(2.5, INK, 5) }}>{look.title}</div>
        <div style={{ fontSize: 30, marginTop: 6 }}>Right +5 · Wrong −5</div>
      </motion.div>
    </div>
  );
}

export function BbIntro({ number }: { number: string; title: string }) {
  return (
    <RulesScreen
      number={number}
      palette={RULES_PALETTE}
      backdrop={<Sunburst spin opacity={0.35} />}
      title={<>The Blind <span className="serif" style={{ textTransform: 'none', color: BET.gold, textShadow: 'none' }}>Bet</span></>}
      tagline="Double stakes. How many can you really name?"
      steps={[
        { heading: 'Bid in secret', body: <>The bid climbs one at a time. Lock in the number you dare on your phone — nobody sees when you lock.</>, visual: <PhoneExample /> },
        { heading: 'Double or nothing', body: <>Top bidder names that many, aloud, <b>3 seconds an answer</b>. Make it: <b>win twice your bid</b>. Miss: <b>lose twice</b>. Tied? Sudden death.</>, visual: <StakesExample /> },
        { heading: 'Not bidding? Predict!', body: <><b>🤝 Back Your Boy</b> — they’ll make it. <b>🚩 Calling Bullshit</b> — they won’t. Right call <b>+5</b> · wrong call <b>−5</b>.</>, visual: <PredictExample /> },
      ]}
      footnote={
        // Kept clear of the corner sticker (left) and the READY? stamp (right) that sit over the footnote.
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '0 330px 0 110px' }}>
          <span className="display" data-testid="bb-rules-think-fast" style={{ fontSize: 44, background: BET.lose, color: '#fff', border: `4px solid ${INK}`, padding: '0 14px 4px', textTransform: 'uppercase', flex: 'none' }}>⚡ Think fast!</span>
          <span>The longer you take to make your prediction, <b>the more thinking time you give your opponent.</b></span>
        </div>
      }
    />
  );
}
