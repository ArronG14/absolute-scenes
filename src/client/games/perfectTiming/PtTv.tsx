import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import type { PtPublicAttempt, PtPublicChallenge, PtTvView } from '../../../engine/games/perfectTiming/engine';
import { HOST_COLOUR, colourById } from '../../../shared/palette';
import { REACT_REVEAL, SW_REVEAL, decimalsFor, formatTarget, reactRevealMs, revealWarp, secs, swRevealMs } from '../../../shared/perfectTiming';
import type { TvView } from '../../../shared/types';
import { Portrait } from '../../components/Portrait';
import { RulesScreen, useLoop } from '../../components/RulesScreen';
import { spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { play, type Cue } from '../../design/sound';
import { useServerNow, type ShowClient } from '../../net/client';

/**
 * Perfect Timing TV: a retro sporting timekeeper. Matte charcoal timing board,
 * cream stopwatch faces with contestant-coloured cases, signal orange and a
 * yellow LCD; Act II turns the board oxblood and gold. Flat, outlined, hard
 * shadows — no glow, no gradients.
 *
 * Fairness on the TV: during a reaction test it never shows GO, who has
 * tapped or who false-started; during a stopwatch attempt it shows the target
 * and who has LOCKED IN, nothing else, and nothing moves in a rhythm. Times
 * appear only in the host-triggered reveals (timestamp-driven, so a reconnect
 * joins mid-reveal or shows the final state silently).
 */
export const PT = {
  board: '#15171c',
  boardHi: '#20242c',
  face: '#f5ecd7',
  orange: '#ff5a1f',
  yellow: '#ffd23f',
  green: '#2fd27a',
  red: '#e8352c',
  ink: '#0b0c0f',
  steel: '#9aa3b2',
  ox: '#2b0a12',
  oxHi: '#40121d',
  gold: '#f7cd68',
} as const;
const INK = PT.ink;

type G = PtTvView;
export type Who = { id: string; name: string; hex: string; ink: string; portrait: string | null; colour: string };

export function usePeople(view: TvView) {
  return (id: string | null | undefined): Who => {
    if (id === 'host') return { id: 'host', name: view.social.hostName, hex: HOST_COLOUR.hex, ink: HOST_COLOUR.ink, portrait: view.production?.media?.hostPortrait ?? null, colour: HOST_COLOUR.id };
    const c = view.contestants.find((x) => x.id === id);
    const col = colourById(c?.colour);
    return { id: id ?? '', name: c?.name ?? '—', hex: col.hex, ink: col.ink, portrait: c?.portrait ?? null, colour: c?.colour ?? '' };
  };
}

const WORDS = ['ZERO', 'ONE', 'TWO', 'THREE'];
export const targetWords = (hundredths: number) => (hundredths % 100 === 0 && hundredths / 100 <= 3 ? WORDS[hundredths / 100] : formatTarget(hundredths));
export const secondsWord = (hundredths: number) => (hundredths === 100 ? 'SECOND' : 'SECONDS');
const actTwo = (g: G) => g.stage === 'oddsIntro' || g.stage === 'choosing' || (g.stage === 'sw' && (g.challenge?.n ?? 0) >= 4);

/** Fires each cue once, when the timeline passes it — only while the reveal is live (never on a reconnect after it). */
function useTimeline(key: string | number | null, elapsed: number, events: { at: number; cue: Cue; id: string }[]) {
  const fired = useRef<{ key: unknown; ids: Set<string> }>({ key: null, ids: new Set() });
  useEffect(() => {
    if (fired.current.key !== key) fired.current = { key, ids: new Set() };
    if (!Number.isFinite(elapsed)) return;
    for (const e of events) {
      if (fired.current.ids.has(e.id)) continue;
      if (elapsed >= e.at) {
        fired.current.ids.add(e.id);
        if (elapsed - e.at < 1200) play(e.cue);
      }
    }
  });
}

/** Elapsed ms into a reveal, or Infinity when it finished long ago (a reconnect shows the final state). */
const revealElapsed = (at: number | null, now: number, total: number) => (at === null ? -1 : now - at > total + 4000 ? Infinity : Math.max(0, now - at));

// ---------------------------------------------------------------- building blocks

function Board({ g, children }: { g: G; children: ReactNode }) {
  const two = actTwo(g);
  return (
    <div data-testid="pt-tv" data-stage={g.stage} style={{ position: 'absolute', inset: 0, background: two ? PT.ox : PT.board, color: PT.face, overflow: 'hidden' }}>
      {/* A faint timing-board grid: static, never rhythmic. */}
      <svg width={1920} height={1080} aria-hidden style={{ position: 'absolute', inset: 0, opacity: 0.35 }}>
        {Array.from({ length: 25 }, (_, i) => <line key={`v${i}`} x1={i * 80} y1={0} x2={i * 80} y2={1080} stroke={two ? PT.oxHi : PT.boardHi} strokeWidth={2} />)}
        {Array.from({ length: 14 }, (_, i) => <line key={`h${i}`} x1={0} y1={i * 80} x2={1920} y2={i * 80} stroke={two ? PT.oxHi : PT.boardHi} strokeWidth={2} />)}
      </svg>
      <Header g={g} />
      {children}
    </div>
  );
}

export function Logo({ size = 46, colour = PT.face }: { size?: number; colour?: string }) {
  return (
    <span className="display" style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3, fontSize: size, textTransform: 'uppercase', letterSpacing: '0.02em', color: colour, textShadow: inkOutline(size / 18, INK, size / 9) }}>
      <MiniWatch size={size * 1.05} />
      Perfect <span className="serif" style={{ textTransform: 'none', color: PT.yellow }}>Timing</span>
    </span>
  );
}

function MiniWatch({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 44" aria-hidden style={{ flex: 'none' }}>
      <rect x={16} y={0} width={8} height={6} rx={1.5} fill={PT.orange} stroke={INK} strokeWidth={2} />
      <circle cx={20} cy={25} r={17} fill={PT.face} stroke={INK} strokeWidth={3} />
      <line x1={20} y1={25} x2={28} y2={15} stroke={PT.red} strokeWidth={3} strokeLinecap="round" />
      <circle cx={20} cy={25} r={2.5} fill={INK} />
    </svg>
  );
}

function Header({ g }: { g: G }) {
  const c = g.challenge;
  let right: ReactNode = null;
  if (g.stage === 'sw' && c) right = c.kind === 'intro' ? `Challenge ${c.n} · ${c.points} pts` : c.kind === 'host' ? `The Host’s Special · ${c.points} pts` : `Challenge ${c.n} · ${c.points} pts`;
  else if (g.stage === 'ff' || g.stage === 'ffIntro' || g.stage === 'ffRule') right = `Fastest Finger · ${g.ff.points} pts`;
  else if (g.stage === 'oddsIntro' || g.stage === 'choosing') right = 'Act II';
  const done = g.history.length + (g.ff.awarded || g.ff.skipped || g.stage !== 'ffIntro' && g.stage !== 'ff' ? 1 : 0);
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, top: 40, display: 'flex', alignItems: 'center', gap: 24, zIndex: 5 }}>
      <Logo />
      <div style={{ flex: 1 }} />
      {right && <span className="display" data-testid="pt-tv-chip" style={{ fontSize: 34, textTransform: 'uppercase', background: actTwo(g) ? PT.gold : PT.yellow, color: INK, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '2px 18px 6px' }}>{right}</span>}
      <div aria-label={`${done} of 8`} style={{ display: 'flex', gap: 8 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} style={{ width: 18, height: 18, borderRadius: '50%', border: `3px solid ${INK}`, background: i < done ? (actTwo(g) ? PT.gold : PT.orange) : PT.boardHi }} />
        ))}
      </div>
    </div>
  );
}

const Big = ({ children, size = 150, colour = PT.face, style }: { children: ReactNode; size?: number; colour?: string; style?: CSSProperties }) => (
  <div className="display" style={{ fontSize: size, lineHeight: 0.9, textTransform: 'uppercase', color: colour, textShadow: inkOutline(size / 28, INK, size / 14), textAlign: 'center', ...style }}>{children}</div>
);

const Slam = ({ delay = 0, children, style }: { delay?: number; children: ReactNode; style?: CSSProperties }) => (
  <motion.div initial={{ scale: 1.8, opacity: 0, rotate: -4 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ ...spring.slam, delay }} style={style}>
    {children}
  </motion.div>
);

const Fade = ({ delay = 0, children, style }: { delay?: number; children: ReactNode; style?: CSSProperties }) => (
  <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.soft, delay }} style={style}>
    {children}
  </motion.div>
);

// Quarter marks always land on round numbers (0.5, 1, 1.5 … 10, 15, 30).
const SPANS = [2000, 4000, 6000, 8000, 10000, 12000, 16000, 20000, 24000, 32000, 40000, 48000, 60000, 80000, 120000];
const label = (ms: number) => String(Number((ms / 1000).toFixed(2)));
/** One full turn of the dial: the next round number comfortably above everything shown. */
export const dialSpan = (maxMs: number) => SPANS.find((s) => s >= maxMs * 1.1) ?? Math.ceil((maxMs * 1.1) / 60000) * 60000;

/** An oversized mechanical stopwatch: contestant-coloured case, cream face, sweep hand, target wedge, LCD. */
export function Stopwatch({ hex, ms, span, target, readout, size = 400, highlight, dim, stamp, testid }: { hex: string; ms: number; span: number; target: number | null; readout: string; size?: number; highlight?: boolean; dim?: boolean; stamp?: ReactNode; testid?: string }) {
  const ang = (v: number) => (Math.min(v, span) / span) * 360;
  const pt = (deg: number, r: number) => [100 + Math.sin((deg * Math.PI) / 180) * r, 125 - Math.cos((deg * Math.PI) / 180) * r];
  const [hx, hy] = pt(ang(ms), 72);
  const labels = [0, 0.25, 0.5, 0.75].map((f) => ({ f, text: label(span * f) }));
  return (
    <motion.div data-testid={testid} animate={{ scale: highlight ? 1.07 : 1, opacity: dim ? 0.45 : 1 }} transition={spring.soft} style={{ position: 'relative', width: size, height: size * 1.15 }}>
      <svg width={size} height={size * 1.15} viewBox="0 0 200 230" aria-hidden>
        <rect x={86} y={2} width={28} height={14} rx={4} fill={PT.orange} stroke={INK} strokeWidth={4} />
        <rect x={93} y={14} width={14} height={16} fill={PT.steel} stroke={INK} strokeWidth={4} />
        <g transform="rotate(-42 100 125)"><rect x={93} y={22} width={14} height={14} rx={3} fill={PT.steel} stroke={INK} strokeWidth={4} /></g>
        <g transform="rotate(42 100 125)"><rect x={93} y={22} width={14} height={14} rx={3} fill={PT.steel} stroke={INK} strokeWidth={4} /></g>
        <circle cx={104} cy={129} r={97} fill={INK} />
        <circle cx={100} cy={125} r={97} fill={highlight ? PT.gold : hex} stroke={INK} strokeWidth={5} />
        <circle cx={100} cy={125} r={82} fill={PT.face} stroke={INK} strokeWidth={4} />
        {target !== null && (() => {
          const a = ang(target);
          const [x1, y1] = pt(a, 82);
          const [x2, y2] = pt(a - 5, 94);
          const [x3, y3] = pt(a + 5, 94);
          const [lx, ly] = pt(a, 30);
          return (
            <g>
              <line x1={lx} y1={ly} x2={x1} y2={y1} stroke={PT.red} strokeWidth={2.5} strokeDasharray="5 4" />
              <polygon points={`${x1},${y1} ${x2},${y2} ${x3},${y3}`} fill={PT.red} stroke={INK} strokeWidth={2.5} />
            </g>
          );
        })()}
        {Array.from({ length: 60 }, (_, i) => {
          const long = i % 5 === 0;
          const [x1, y1] = pt(i * 6, 80);
          const [x2, y2] = pt(i * 6, long ? 70 : 75);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={long ? 3 : 1.4} />;
        })}
        <line x1={100} y1={125} x2={hx} y2={hy} stroke={INK} strokeWidth={5} strokeLinecap="round" />
        <line x1={100} y1={125} x2={100 + (hx - 100) * 0.35} y2={125 + (hy - 125) * 0.35} stroke={INK} strokeWidth={7} strokeLinecap="round" />
        <circle cx={hx} cy={hy} r={4} fill={PT.red} stroke={INK} strokeWidth={2} />
        <circle cx={100} cy={125} r={8} fill={PT.orange} stroke={INK} strokeWidth={3.5} />
        {labels.map((l) => {
          const [x, y] = pt(l.f * 360, 56);
          return <text key={l.f} x={x} y={y + 6} textAnchor="middle" fontSize={16} fontWeight={800} fill={INK} stroke={PT.face} strokeWidth={4} paintOrder="stroke" style={{ fontFamily: 'var(--font-display)' }}>{l.text}</text>;
        })}
      </svg>
      <div className="display" data-testid={testid ? `${testid}-readout` : undefined} style={{ position: 'absolute', left: '18%', right: '18%', bottom: -size * 0.05, background: INK, color: PT.yellow, border: `5px solid ${INK}`, outline: `4px solid ${PT.steel}`, textAlign: 'center', fontSize: size * 0.14, padding: '2px 0 6px', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.04em' }}>
        {readout}
      </div>
      {stamp}
    </motion.div>
  );
}

function NamePlate({ who, size = 34 }: { who: Who; size?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
      <Portrait src={who.portrait} name={who.name} colour={who.colour} size={size * 2} border={4} shadow={false} />
      <span className="display" style={{ fontSize: size * 1.4, textTransform: 'uppercase', color: PT.face, textShadow: inkOutline(2.5, INK, 5) }}>{who.name}</span>
    </div>
  );
}

const Stamp = ({ text, colour = PT.red, rotate = -12, size = 64, delay = 0 }: { text: string; colour?: string; rotate?: number; size?: number; delay?: number }) => (
  <motion.div initial={{ scale: 2.2, opacity: 0, rotate: rotate - 10 }} animate={{ scale: 1, opacity: 1, rotate }} transition={{ ...spring.slam, delay }} className="display" style={{ position: 'absolute', left: '50%', top: '40%', translate: '-50% -50%', fontSize: size, color: colour, border: `7px solid ${colour}`, background: 'rgba(245,236,215,0.92)', padding: '0 18px 6px', textTransform: 'uppercase', whiteSpace: 'nowrap', zIndex: 4 }}>
    {text}
  </motion.div>
);

// ---------------------------------------------------------------- root

export function PtTv({ view, client }: { view: TvView; client: ShowClient }) {
  const g = view.game as G | null;
  // 10 fps is plenty for scene changes; only the stopwatch reveal re-renders every frame (SwReveal).
  const now = useServerNow(client, 100);
  const person = usePeople(view);
  if (!g) return <div style={{ position: 'absolute', inset: 0, background: PT.board }} />;
  const a = g.ff.attempt;
  let scene: ReactNode;
  let key: string;
  switch (g.stage) {
    case 'ffIntro':
      key = 'ffIntro';
      scene = <ReactionIntro g={g} person={person} />;
      break;
    case 'ff':
      key = `ff-${a?.n}-${a?.revealedAt ? 'r' : a?.allIn ? 'in' : 'armed'}`;
      scene = a ? <ReactionScene g={g} a={a} person={person} now={now} /> : null;
      break;
    case 'ffRule':
      key = 'ffRule';
      scene = <RuleScene who={person(g.ff.ruleHolder)} />;
      break;
    case 'oddsIntro':
      key = 'odds';
      scene = <OddsIntro />;
      break;
    case 'choosing':
      key = `choosing-${g.odds.allLocked}`;
      scene = <Choosing g={g} person={person} />;
      break;
    default: {
      const c = g.challenge!;
      const announcing = now < c.openAt;
      key = `sw-${c.n}-${announcing ? 'a' : c.revealedAt ? 'r' : 'open'}`;
      scene = announcing ? <Announce c={c} person={person} /> : c.revealedAt ? <SwReveal g={g} c={c} person={person} client={client} /> : <SwOpen g={g} c={c} person={person} />;
    }
  }
  return (
    <Board g={g}>
      <AnimatePresence mode="wait">
        <motion.div key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} style={{ position: 'absolute', inset: 0 }}>
          {scene}
        </motion.div>
      </AnimatePresence>
    </Board>
  );
}

// ---------------------------------------------------------------- Fastest Finger

function PhoneGlyph({ colour, label, x, y, delay = 0, rotate = 0 }: { colour: string; label: string; x: number; y: number; delay?: number; rotate?: number }) {
  return (
    <motion.div initial={{ y: 60, opacity: 0, rotate }} animate={{ y: 0, opacity: 1, rotate }} transition={{ ...spring.soft, delay }} style={{ position: 'absolute', left: x, top: y, width: 220, height: 380, background: INK, borderRadius: 34, boxShadow: `12px 12px 0 rgba(0,0,0,0.45)` }}>
      <div className="display" style={{ position: 'absolute', inset: 12, borderRadius: 24, background: colour, display: 'grid', placeItems: 'center', fontSize: 58, color: colour === PT.green ? INK : '#fff', textShadow: colour === PT.green ? 'none' : inkOutline(2.5, INK, 5) }}>{label}</div>
    </motion.div>
  );
}

function ReactionIntro({ g, person }: { g: G; person: (id: string | null | undefined) => Who }) {
  void person;
  return (
    <>
      <Fade delay={0.1} style={{ position: 'absolute', left: 0, right: 0, top: 150 }}>
        <div className="serif" style={{ textAlign: 'center', fontSize: 64, color: PT.yellow }}>Before we begin…</div>
      </Fade>
      <Slam delay={0.9} style={{ position: 'absolute', left: 0, right: 0, top: 240 }}>
        <Big size={120}>Let’s test your<br />reaction time</Big>
      </Slam>
      <PhoneGlyph colour={PT.red} label="WAIT" x={360} y={520} delay={2} rotate={-5} />
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }} className="display" style={{ position: 'absolute', left: 620, top: 660, fontSize: 90, color: PT.face }}>→</motion.div>
      <PhoneGlyph colour={PT.green} label="TAP!" x={760} y={520} delay={2.6} rotate={4} />
      <Fade delay={3.2} style={{ position: 'absolute', left: 1080, top: 540, width: 720 }}>
        <div style={{ fontSize: 40, fontWeight: 750, lineHeight: 1.25 }}>
          Your phone turns <b style={{ color: PT.red }}>RED</b>. When it turns <b style={{ color: PT.green }}>GREEN</b> — tap it. Fast.
          <div style={{ marginTop: 18 }}>Tap early? <b style={{ color: PT.red }}>False start.</b> You’re out.</div>
        </div>
        <div className="display" style={{ marginTop: 26, display: 'inline-block', fontSize: 44, background: PT.yellow, color: INK, border: `5px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '4px 20px 10px', textTransform: 'uppercase' }}>
          Fastest: +{g.ff.points} & a House Rule
        </div>
      </Fade>
    </>
  );
}

function ReactionScene({ g, a, person, now }: { g: G; a: PtPublicAttempt; person: (id: string | null | undefined) => Who; now: number }) {
  const tie = a.kind === 'tiebreak';
  if (a.revealedAt !== null) return <ReactionReveal g={g} a={a} person={person} now={now} />;
  if (a.allFalse)
    return (
      <>
        <Slam style={{ position: 'absolute', left: 0, right: 0, top: 200 }}><Big size={170} colour={PT.red}>False start!</Big></Slam>
        <Fade delay={0.6} style={{ position: 'absolute', left: 0, right: 0, top: 400 }}><div className="serif" style={{ textAlign: 'center', fontSize: 60, color: PT.yellow }}>{a.players.length === 2 ? 'Both of you' : 'All of you'} jumped the gun. Again!</div></Fade>
        <Lineup ids={a.players} person={person} top={560} stamp={(i) => <Stamp text="Too eager" delay={1 + i * 0.25} size={46} />} />
      </>
    );
  if (a.allIn)
    return (
      <>
        <Slam style={{ position: 'absolute', left: 0, right: 0, top: 230 }}><Big size={150}>The results are in</Big></Slam>
        <Lineup ids={a.players} person={person} top={520} />
      </>
    );
  // Armed: identical for everyone, all the way through. The TV never shows GO or who has tapped.
  return (
    <>
      {tie && <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center', fontSize: 50, color: PT.yellow, textTransform: 'uppercase' }}>Tie-breaker · for the House Rule</div>}
      <Big size={150} style={{ position: 'absolute', left: 0, right: 0, top: 230 }}>Eyes on your phones</Big>
      <div className="serif" style={{ position: 'absolute', left: 0, right: 0, top: 410, textAlign: 'center', fontSize: 54, color: PT.steel }}>Tap the moment it turns green. Not before.</div>
      <Lineup ids={a.players} person={person} top={560} />
    </>
  );
}

function Lineup({ ids, person, top, stamp }: { ids: string[]; person: (id: string | null | undefined) => Who; top: number; stamp?: (i: number) => ReactNode }) {
  const w = 1920 / (ids.length + 1);
  return (
    <>
      {ids.map((id, i) => {
        const p = person(id);
        return (
          <div key={id} style={{ position: 'absolute', left: w * (i + 1) - 160, top, width: 320, textAlign: 'center' }}>
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <Portrait src={p.portrait} name={p.name} colour={p.colour} size={220} border={8} />
              {stamp?.(i)}
            </div>
            <div className="display" style={{ fontSize: 54, textTransform: 'uppercase', marginTop: 12, textShadow: inkOutline(2.5, INK, 5) }}>{p.name}</div>
          </div>
        );
      })}
    </>
  );
}

function ReactionReveal({ g, a, person, now }: { g: G; a: PtPublicAttempt; person: (id: string | null | undefined) => Who; now: number }) {
  const results = a.results!;
  const total = reactRevealMs(a.players.length);
  const t = revealElapsed(a.revealedAt, now, total);
  // Slowest (and invalid) first, the fastest last.
  const order = [...a.players].sort((x, y) => (results[y].ms ?? Infinity) - (results[x].ms ?? Infinity));
  const hostR = a.hostPlays ? (results.host ?? null) : null;
  const valid = [...a.players.map((p) => results[p].ms), hostR?.ms ?? null].filter((m): m is number => m !== null);
  const scale = Math.max(450, ...valid) * 1.15;
  const hostWho = person('host');
  const laneAt = (i: number) => REACT_REVEAL.preMs + i * REACT_REVEAL.perLaneMs;
  const winAt = laneAt(order.length);
  const showWin = t >= winAt;
  const tieMain = a.kind === 'main' && a.winners.length > 1;
  const holder = g.ff.ruleHolder;
  useTimeline(a.revealedAt, t, [
    { at: 0, cue: 'drumroll', id: 'roll' },
    ...order.map((p, i) => ({ at: laneAt(i) + 500, cue: (results[p].ms === null ? 'nope' : 'lock') as Cue, id: `lane-${p}` })),
    { at: winAt, cue: 'fanfare', id: 'win' },
    ...(a.beatHost.length ? [{ at: winAt + BTH_DELAY, cue: 'stamp' as Cue, id: 'bth' }] : []),
  ]);
  const bthShown = t >= winAt + BTH_DELAY;
  return (
    <>
      {hostR && (
        // Beat the Host: his time is the benchmark — a dashed orange line through every lane, and his own lane below.
        <motion.div data-testid="pt-react-host" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.soft, delay: Number.isFinite(t) ? Math.max(0, (REACT_REVEAL.preMs - 700 - t) / 1000) : 0 }} style={{ position: 'absolute', left: 240, right: 240, top: 250 + a.players.length * 190, height: 96, background: INK, border: `5px dashed ${HOST_COLOUR.hex}`, display: 'flex', alignItems: 'center', gap: 18, padding: '0 22px' }}>
          <Portrait src={hostWho.portrait} name={hostWho.name} colour={HOST_COLOUR.id} size={70} border={4} shadow={false} />
          <span className="display" style={{ fontSize: 40, textTransform: 'uppercase', color: HOST_COLOUR.hex }}>The Host · benchmark</span>
          <span style={{ flex: 1 }} />
          <span className="display" data-testid="pt-react-ms-host" style={{ fontSize: 52, color: HOST_COLOUR.hex, fontVariantNumeric: 'tabular-nums' }}>{hostR.ms !== null ? `${hostR.ms} ms` : hostR.falseStart ? 'FALSE START · no bonus' : 'NO TAP · no bonus'}</span>
        </motion.div>
      )}
      <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 130, textAlign: 'center', fontSize: 76, textTransform: 'uppercase', color: PT.yellow, textShadow: inkOutline(3, INK, 6) }}>
        {a.kind === 'tiebreak' ? 'Tie-breaker · reaction times' : 'Reaction times'}
      </div>
      {order.map((p, i) => {
        const who = person(p);
        const r = results[p];
        const shown = t >= laneAt(i);
        const won = showWin && a.winners.includes(p);
        const y = 250 + i * (a.players.length === 2 ? 230 : 190);
        return (
          <motion.div key={p} data-testid={`pt-react-lane-${who.name}`} initial={{ x: -1900 }} animate={{ x: 0 }} transition={{ ...spring.soft, delay: Number.isFinite(t) ? Math.max(0, (laneAt(i) - 900 - t) / 1000) : 0 }} style={{ position: 'absolute', left: 90, right: 90, top: y, height: 160, background: won ? PT.yellow : PT.boardHi, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, display: 'flex', alignItems: 'center', gap: 24, padding: '0 28px' }}>
            <Portrait src={who.portrait} name={who.name} colour={who.colour} size={110} border={5} shadow={false} />
            <span className="display" style={{ width: 300, fontSize: 56, textTransform: 'uppercase', color: won ? INK : PT.face }}>{who.name}</span>
            <div style={{ flex: 1, height: 70, position: 'relative', background: INK, border: `4px solid ${INK}` }}>
              {shown && r.ms !== null && (
                <motion.div initial={{ width: 0 }} animate={{ width: `${(r.ms / scale) * 100}%` }} transition={{ duration: Number.isFinite(t) && t - laneAt(i) < 400 ? 0.5 : 0, ease: 'easeOut' }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, background: won ? PT.green : who.hex }} />
              )}
              {shown && r.ms === null && <div className="display" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 48, color: PT.red, letterSpacing: '0.08em' }}>{r.falseStart ? 'FALSE START' : 'NO TAP'}</div>}
              {hostR?.ms != null && <div aria-hidden style={{ position: 'absolute', top: -8, bottom: -8, left: `${(hostR.ms / scale) * 100}%`, borderLeft: `5px dashed ${HOST_COLOUR.hex}`, zIndex: 2 }} />}
            </div>
            <span className="display" data-testid={`pt-react-ms-${who.name}`} style={{ width: 260, textAlign: 'right', fontSize: 64, color: won ? INK : PT.yellow, fontVariantNumeric: 'tabular-nums' }}>
              {shown ? (r.ms !== null ? `${r.ms} ms` : '—') : '···'}
            </span>
            {won && (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring.pop} className="display" style={{ position: 'absolute', right: -30, top: -40, fontSize: 46, background: a.kind === 'main' ? PT.green : PT.gold, color: INK, border: `5px solid ${INK}`, padding: '0 16px 6px', textTransform: 'uppercase', rotate: '4deg' }}>
                {a.kind === 'main' ? `+${g.ff.points}` : 'Wins the tie-breaker'}
                {holder === p && ' · 🏛 House Rule'}
              </motion.div>
            )}
            {bthShown && a.beatHost.includes(p) && <BeatHostStamp points={g.settings.beatHostPoints} style={{ position: 'absolute', left: 150, top: -34 }} testid={`pt-bth-${who.name}`} />}
          </motion.div>
        );
      })}
      {showWin && (
        <Fade style={{ position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center' }}>
          {a.winners.length === 0 ? (
            <Big size={80} colour={PT.red}>No valid reactions</Big>
          ) : tieMain ? (
            <div>
              <Big size={96} colour={PT.yellow}>Dead heat!</Big>
              <div style={{ fontSize: 38, fontWeight: 750, marginTop: 10 }}>All tied winners score {g.ff.points}. A tie-breaker decides the House Rule.</div>
            </div>
          ) : (
            <Big size={96} colour={PT.yellow}>{person(a.winners[0]).name}: fastest finger!</Big>
          )}
        </Fade>
      )}
    </>
  );
}

function RuleScene({ who }: { who: Who }) {
  return (
    <>
      <Fade style={{ position: 'absolute', left: 0, right: 0, top: 170 }}><div className="serif" style={{ textAlign: 'center', fontSize: 64, color: PT.yellow }}>The fastest finger in the house earns…</div></Fade>
      <Slam delay={0.6} style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center' }}>
        <Portrait src={who.portrait} name={who.name} colour={who.colour} size={300} border={10} />
      </Slam>
      <Slam delay={1.2} style={{ position: 'absolute', left: 0, right: 0, top: 660 }}>
        <Big size={130}>{who.name} writes</Big>
        <Big size={130} colour={PT.yellow}>a House Rule</Big>
      </Slam>
    </>
  );
}

// ---------------------------------------------------------------- stopwatch challenges

function Announce({ c, person }: { c: PtPublicChallenge; person: (id: string | null | undefined) => Who }) {
  const words = targetWords(c.hundredths);
  if (c.kind === 'intro')
    return (
      <>
        <Fade style={{ position: 'absolute', left: 0, right: 0, top: 150 }}><div className="display" style={{ textAlign: 'center', fontSize: 60, color: PT.yellow, textTransform: 'uppercase' }}>Challenge {c.n} · {c.points} points</div></Fade>
        <Fade delay={0.4} style={{ position: 'absolute', left: 0, right: 0, top: 240 }}><div className="serif" style={{ textAlign: 'center', fontSize: 64 }}>Your {c.n === 1 ? 'first ' : ''}target is…</div></Fade>
        <Slam delay={c.n === 1 ? 1.2 : 0.8} style={{ position: 'absolute', left: 0, right: 0, top: 350 }}>
          <Big size={300} colour={PT.yellow} style={{ letterSpacing: '-0.01em' }}>{words}</Big>
          <Big size={150}>{secondsWord(c.hundredths)}</Big>
        </Slam>
        {c.n === 1 ? (
          <Fade delay={2.6} style={{ position: 'absolute', left: 240, right: 240, top: 790, textAlign: 'center', fontSize: 42, fontWeight: 750, lineHeight: 1.3 }}>
            Start your stopwatch whenever you’re ready and stop it when you believe one second has passed. Once you’re happy, <b style={{ color: PT.yellow }}>lock it in</b>.
          </Fade>
        ) : (
          <Fade delay={1.8} style={{ position: 'absolute', left: 0, right: 0, top: 820, textAlign: 'center', fontSize: 44, fontWeight: 750 }}>Same rules. Closest wins {c.points}.</Fade>
        )}
      </>
    );
  const who = person(c.chooser);
  const host = c.kind === 'host';
  return (
    <>
      <Slam style={{ position: 'absolute', left: 0, right: 0, top: 140 }}>
        <Big size={120} colour={PT.gold}>{host ? 'The Host’s Special' : `${who.name}’s choice`}</Big>
      </Slam>
      <Fade delay={0.7} style={{ position: 'absolute', left: 140, top: 330 }}>
        <Portrait src={who.portrait} name={who.name} colour={who.colour} size={340} border={10} />
      </Fade>
      <Fade delay={1.3} style={{ position: 'absolute', left: 600, right: 120, top: 330 }}>
        <div className="serif" style={{ fontSize: 56 }}>{host ? 'The final chance to score. The Host has you playing for…' : `${who.name} has decided you’re playing for…`}</div>
      </Fade>
      <Slam delay={2.5} style={{ position: 'absolute', left: 600, top: 440 }}>
        <div className="display" style={{ fontSize: 170, color: PT.gold, textShadow: inkOutline(6, INK, 12), textTransform: 'uppercase' }}>{c.points} points</div>
      </Slam>
      <Fade delay={4} style={{ position: 'absolute', left: 600, top: 680 }}>
        <div className="display" style={{ fontSize: 46, textTransform: 'uppercase', color: PT.face }}>Your target</div>
        <div className="display" style={{ fontSize: 150, lineHeight: 0.95, color: PT.face, textShadow: inkOutline(5, INK, 10), fontVariantNumeric: 'tabular-nums' }}>{formatTarget(c.hundredths)} {secondsWord(c.hundredths)}</div>
      </Fade>
      <Fade delay={5.6} style={{ position: 'absolute', left: 0, right: 0, bottom: 60, textAlign: 'center' }}>
        <div className="serif" style={{ fontSize: 54, color: PT.gold }}>Ready when you are.</div>
      </Fade>
    </>
  );
}

function TargetStrip({ c, person }: { c: PtPublicChallenge; person: (id: string | null | undefined) => Who }) {
  const gold = c.kind !== 'intro';
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 130, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30 }}>
      {c.kind !== 'intro' && <span className="display" style={{ fontSize: 46, textTransform: 'uppercase', color: PT.gold }}>{c.kind === 'host' ? 'Host’s Special' : `${person(c.chooser).name}’s choice`} ·</span>}
      <span className="display" style={{ fontSize: 46, textTransform: 'uppercase' }}>Target</span>
      <span className="display" data-testid="pt-tv-target" style={{ fontSize: 96, background: gold ? PT.gold : PT.yellow, color: INK, border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '0 24px 8px', fontVariantNumeric: 'tabular-nums' }}>{formatTarget(c.hundredths)} s</span>
      <span className="display" style={{ fontSize: 46, textTransform: 'uppercase' }}>for {c.points} pts</span>
    </div>
  );
}

function SwOpen({ g, c, person }: { g: G; c: PtPublicChallenge; person: (id: string | null | undefined) => Who }) {
  const span = dialSpan(c.targetMs);
  const hostPlays = c.hostLocked !== null;
  return (
    <>
      <TargetStrip c={c} person={person} />
      {hostPlays && (
        <HostClock
          who={person('host')}
          ms={0}
          span={span}
          target={c.targetMs}
          readout="?.??"
          below={c.hostLocked ? <motion.div data-testid="pt-host-locked" initial={{ scale: 2, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -5 }} transition={spring.slam} className="display" style={{ display: 'inline-block', fontSize: 38, textTransform: 'uppercase', background: HOST_COLOUR.hex, color: HOST_COLOUR.ink, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '2px 16px 6px' }}>🔒 Locked</motion.div> : null}
        />
      )}
      <Clocks ids={g.players} compact={hostPlays} render={(id) => {
        const who = person(id);
        return (
          <>
            <Stopwatch hex={who.hex} ms={0} span={span} target={c.targetMs} readout="?.??" stamp={c.locked[id] ? <Stamp text="🔒 Locked" colour={PT.ink} size={52} /> : null} testid={`pt-clock-${who.name}`} />
            <NamePlate who={who} />
          </>
        );
      }} />
      <div className="display" style={{ position: 'absolute', left: 0, right: 0, bottom: 50, textAlign: 'center', fontSize: 46, textTransform: 'uppercase', color: c.allLocked ? PT.yellow : PT.steel }} data-testid="pt-tv-status">
        {c.allLocked && c.hostLocked !== false ? 'All locked in · the results are ready' : 'Start whenever you’re ready · lock it in when you’re happy'}
      </div>
    </>
  );
}

function Clocks({ ids, render, compact }: { ids: string[]; render: (id: string, i: number) => ReactNode; compact?: boolean }) {
  const w = 1920 / ids.length;
  const row = (
    <>
      {ids.map((id, i) => (
        <div key={id} style={{ position: 'absolute', left: w * i + w / 2 - 230, top: 270, width: 460, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }}>
          {render(id, i)}
        </div>
      ))}
    </>
  );
  // Beat the Host: the same row of three, a touch smaller and lower, so the Host's benchmark clock fits above it.
  return compact ? <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: 'translateY(178px) scale(0.75)', transformOrigin: '960px 270px' }}>{row}</div> : row;
}

/**
 * Beat the Host: the Host's own timer is a DIGITAL chronometer (never a fourth
 * analogue stopwatch) so he reads as the benchmark, not a contestant — a
 * turquoise case, an ink LCD with turquoise segment digits over ghost "8"s, and
 * a progress rail with the target marked. Centred above the row of three.
 */
function HostClock({ who, ms, span, target, readout, stamp, below, highlight, dim }: { who: Who; ms: number; span: number; target: number; readout: string; stamp?: ReactNode; below?: ReactNode; highlight?: boolean; dim?: boolean }) {
  const W = 400;
  return (
    <div data-testid="pt-host-clock" style={{ position: 'absolute', left: 960 - W / 2, top: 236, width: W }}>
      <Chronometer ms={ms} span={span} target={target} readout={readout} width={W} stamp={stamp} highlight={highlight} dim={dim} testid="pt-clock-host" />
      <div style={{ position: 'absolute', right: W + 26, top: 34, display: 'flex', alignItems: 'center', gap: 14, whiteSpace: 'nowrap' }}>
        <div style={{ textAlign: 'right' }}>
          <div className="display" style={{ fontSize: 46, textTransform: 'uppercase', color: HOST_COLOUR.hex, textShadow: inkOutline(2.5, INK, 5), lineHeight: 1 }}>The Host</div>
          <div className="display" style={{ fontSize: 24, textTransform: 'uppercase', color: PT.face, background: INK, padding: '2px 10px 4px', marginTop: 6, display: 'inline-block' }}>The benchmark · beat him for +5</div>
        </div>
        <Portrait src={who.portrait} name={who.name} colour={HOST_COLOUR.id} size={96} border={5} shadow={false} />
      </div>
      {below && <div style={{ position: 'absolute', left: W + 26, top: 44, whiteSpace: 'nowrap' }}>{below}</div>}
    </div>
  );
}

/** The ghost segments behind an LCD readout: every digit (or "?") becomes an unlit 8. */
const ghostOf = (text: string) => (text === '—' ? '8.88' : text.replace(/[0-9?]/g, '8'));

/** LCD text in fixed-width cells, so the lit digits sit exactly over their ghost 8s. */
function LcdCells({ text }: { text: string }) {
  return (
    <>
      {[...text].map((ch, i) => (
        <span key={i} style={{ display: 'inline-block', width: ch === '.' || ch === ',' ? '0.28em' : ch === '—' ? '1.6em' : '0.58em', textAlign: 'center' }}>{ch}</span>
      ))}
    </>
  );
}

/** The Host's digital chronometer: turquoise case, pushers, ink LCD, target rail. */
function Chronometer({ ms, span, target, readout, width, stamp, highlight, dim, testid }: { ms: number; span: number; target: number; readout: string; width: number; stamp?: ReactNode; highlight?: boolean; dim?: boolean; testid?: string }) {
  const T = HOST_COLOUR.hex;
  const frac = (v: number) => `${(Math.min(v, span) / span) * 100}%`;
  const blank = readout === '—';
  return (
    <motion.div data-testid={testid} animate={{ scale: highlight ? 1.06 : 1, opacity: dim ? 0.5 : 1 }} transition={spring.soft} style={{ position: 'relative', width, paddingTop: 16 }}>
      {/* pushers */}
      <div style={{ position: 'absolute', left: 54, top: 0, width: 58, height: 22, background: PT.steel, border: `4px solid ${INK}`, borderBottom: 'none', borderRadius: '6px 6px 0 0' }} />
      <div style={{ position: 'absolute', right: 54, top: 0, width: 58, height: 22, background: PT.orange, border: `4px solid ${INK}`, borderBottom: 'none', borderRadius: '6px 6px 0 0' }} />
      <div style={{ position: 'relative', background: T, border: `6px solid ${INK}`, borderRadius: 26, boxShadow: `10px 10px 0 ${INK}`, padding: '12px 16px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0 6px 6px' }}>
          <span className="display" style={{ fontSize: 20, letterSpacing: '0.18em', color: HOST_COLOUR.ink, textTransform: 'uppercase' }}>Benchmark</span>
          <span className="display" style={{ fontSize: 20, letterSpacing: '0.12em', color: HOST_COLOUR.ink, textTransform: 'uppercase' }}>Not scored</span>
        </div>
        <div style={{ position: 'relative', background: INK, border: `4px solid ${INK}`, outline: `3px solid ${PT.steel}`, borderRadius: 10, height: 104, overflow: 'hidden' }}>
          <div className="display" aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 92, lineHeight: 1, color: T, opacity: 0.09, fontVariantNumeric: 'tabular-nums', letterSpacing: '0.06em', fontStyle: 'italic' }}>
            <LcdCells text={ghostOf(readout)} />
          </div>
          <div className="display" data-testid={testid ? `${testid}-readout` : undefined} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 92, lineHeight: 1, color: blank ? PT.steel : T, fontVariantNumeric: 'tabular-nums', letterSpacing: '0.06em', fontStyle: 'italic' }}>
            {blank ? <LcdCells text="—" /> : <LcdCells text={readout} />}
          </div>
          <span className="display" style={{ position: 'absolute', right: 10, bottom: 6, fontSize: 20, color: T, opacity: 0.8 }}>S</span>
        </div>
        {/* target rail: elapsed fill, red target notch */}
        <div style={{ position: 'relative', height: 16, marginTop: 12, background: INK, border: `3px solid ${INK}`, borderRadius: 8 }}>
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: frac(ms), background: PT.face, borderRadius: 5 }} />
          <div style={{ position: 'absolute', left: frac(target), top: -8, bottom: -8, width: 6, translate: '-50% 0', background: PT.red, border: `2px solid ${INK}` }} />
        </div>
      </div>
      {stamp}
    </motion.div>
  );
}

const BTH_DELAY = 900;

/** The BEAT THE HOST bonus stamp: the Host's turquoise, his "+5", slammed on. */
function BeatHostStamp({ points, style, testid, delay = 0 }: { points: number; style?: CSSProperties; testid?: string; delay?: number }) {
  return (
    <motion.div data-testid={testid} initial={{ scale: 2.6, opacity: 0, rotate: -18 }} animate={{ scale: 1, opacity: 1, rotate: -7 }} transition={{ ...spring.slam, delay }} className="display" style={{ zIndex: 7, fontSize: 40, lineHeight: 1, textTransform: 'uppercase', background: HOST_COLOUR.hex, color: HOST_COLOUR.ink, border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '6px 16px 10px', whiteSpace: 'nowrap', ...style }}>
      🎯 Beat the Host <span style={{ fontSize: 52 }}>+{points}</span>
    </motion.div>
  );
}

/** The signature moment: every clock counts up together, stopping at each locked time; the target is the finish line. */
function SwReveal({ g, c, person, client }: { g: G; c: PtPublicChallenge; person: (id: string | null | undefined) => Who; client: ShowClient }) {
  const now = useServerNow(client);
  const results = c.results ?? [];
  const hostR = c.host;
  const stops = [...results, ...(hostR ? [hostR] : [])].filter((r) => r.ms !== null).map((r) => r.ms!);
  const warp = useMemo(() => revealWarp(c.targetMs, stops), [c.targetMs, stops.join(',')]);
  const total = swRevealMs(c.targetMs, stops);
  const t = revealElapsed(c.revealedAt, now, total);
  const countT = t - SW_REVEAL.preMs;
  const master = !Number.isFinite(t) ? warp.end : countT <= 0 ? 0 : warp.at(countT);
  const countEnd = SW_REVEAL.preMs + warp.duration;
  const diffsAt = countEnd + SW_REVEAL.afterMs;
  const winAt = diffsAt + SW_REVEAL.diffsMs;
  const showDiffs = t >= diffsAt;
  const showWin = t >= winAt;
  const crossed = master >= c.targetMs;
  const dp = decimalsFor([...stops, ...[...results, ...(hostR ? [hostR] : [])].filter((r) => r.diff !== null).map((r) => r.diff!)]);
  const bthShown = t >= winAt + BTH_DELAY;
  const span = dialSpan(warp.end);
  useTimeline(c.revealedAt, t, [
    { at: 0, cue: 'drumroll', id: 'roll' },
    { at: SW_REVEAL.preMs + warp.when(c.targetMs), cue: 'bullseye', id: 'target' },
    ...results.filter((r) => r.ms !== null && Math.abs(r.ms - c.targetMs) > 60).map((r) => ({ at: SW_REVEAL.preMs + warp.when(r.ms!), cue: 'lock' as Cue, id: `stop-${r.pid}` })),
    { at: winAt, cue: (c.winners.length ? 'fanfare' : 'nope') as Cue, id: 'win' },
    ...(c.beatHost.length ? [{ at: winAt + BTH_DELAY, cue: 'stamp' as Cue, id: 'bth' }] : []),
  ]);
  // The Host is the benchmark, not a contestant: once the Host triggers the reveal his chronometer shows
  // his final time and accuracy at once and never joins the count-up (his stop still paces the reveal,
  // matching the server's reveal length). Before the reveal it stays "?.??" (SwOpen).
  const hostMs = hostR?.ms ?? null;
  return (
    <>
      <TargetStrip c={c} person={person} />
      {hostR && (
        <HostClock
          who={person('host')}
          ms={hostMs ?? 0}
          span={span}
          target={c.targetMs}
          readout={hostMs === null ? '—' : secs(hostMs, dp)}
          dim={bthShown && c.beatHost.length > 0}
          below={
            (
              <motion.div data-testid="pt-diff-host" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} className="display" style={{ fontSize: 40, textTransform: 'uppercase', color: HOST_COLOUR.hex, textShadow: inkOutline(2.5, INK, 5), fontVariantNumeric: 'tabular-nums', lineHeight: 1.05 }}>
                {hostR.diff === null ? 'No benchmark · no bonus' : hostR.diff === 0 ? 'Spot on!' : `${secs(hostR.diff, dp)} s ${hostMs! < c.targetMs ? 'early' : 'late'}`}
                {bthShown && hostR.diff !== null && <div style={{ fontSize: 30, color: PT.face }}>{c.beatHost.length ? `Beaten by ${c.beatHost.length}` : 'Unbeaten!'}</div>}
              </motion.div>
            )
          }
        />
      )}
      {t < SW_REVEAL.preMs && (
        <Fade style={{ position: 'absolute', left: 0, right: 0, bottom: 50, textAlign: 'center' }}><div className="display" style={{ fontSize: 56, textTransform: 'uppercase', color: PT.yellow }}>All locked in. Let’s see…</div></Fade>
      )}
      {t >= SW_REVEAL.preMs && !showDiffs && (
        <div className="display" data-testid="pt-tv-master" style={{ position: 'absolute', left: 0, right: 0, bottom: 40, textAlign: 'center', fontSize: 72, fontVariantNumeric: 'tabular-nums', color: crossed ? PT.yellow : PT.steel }}>
          {crossed ? `TARGET ${formatTarget(c.hundredths)} ✓` : secs(master, 2)}
        </div>
      )}
      <Clocks ids={g.players} compact={!!hostR} render={(id) => {
        const who = person(id);
        const r = results.find((x) => x.pid === id)!;
        const shownMs = r.ms === null ? 0 : Math.min(master, r.ms);
        const stopped = r.ms !== null && master >= r.ms;
        const won = showWin && c.winners.includes(id);
        const lost = showWin && !c.winners.includes(id);
        return (
          <>
            <Stopwatch hex={who.hex} ms={shownMs} span={span} target={c.targetMs} readout={r.ms === null ? '—' : secs(shownMs, stopped && showDiffs ? dp : 2)} highlight={won} dim={lost} testid={`pt-clock-${who.name}`} stamp={r.ms === null ? <Stamp text="No attempt" size={46} /> : null} />
            <NamePlate who={who} />
            <div style={{ height: 80, display: 'grid', placeItems: 'center' }}>
              {showDiffs && r.diff !== null && (
                <motion.div data-testid={`pt-diff-${who.name}`} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} className="display" style={{ fontSize: 50, textTransform: 'uppercase', color: r.diff === 0 ? PT.green : PT.face, textShadow: inkOutline(2.5, INK, 5), fontVariantNumeric: 'tabular-nums' }}>
                  {r.diff === 0 ? 'Spot on!' : `${secs(r.diff, dp)} s ${r.ms! < c.targetMs ? 'early' : 'late'}`}
                </motion.div>
              )}
            </div>
            {won && (
              <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: -6 }} transition={spring.slam} className="display" data-testid={`pt-points-${who.name}`} style={{ position: 'absolute', top: -60, right: -10, fontSize: 90, background: PT.green, color: INK, border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '0 22px 8px', zIndex: 6 }}>
                +{c.points}
              </motion.div>
            )}
            {bthShown && c.beatHost.includes(id) && <BeatHostStamp points={g.settings.beatHostPoints} style={{ position: 'absolute', top: 250, left: '50%', translate: '-50% 0', fontSize: 46 }} testid={`pt-bth-${who.name}`} />}
          </>
        );
      }} />
      {showWin && (
        <Fade style={{ position: 'absolute', left: 0, right: 0, bottom: 30, textAlign: 'center' }}>
          <Big size={84} colour={c.kind === 'intro' ? PT.yellow : PT.gold}>
            {c.winners.length === 0 ? 'Nobody scores' : c.winners.length > 1 ? `Dead heat! ${c.winners.map((w) => person(w).name).join(' & ')} +${c.points} each` : `${person(c.winners[0]).name} wins ${c.points}`}
          </Big>
        </Fade>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Act II

function OddsIntro() {
  return (
    <>
      <Slam delay={0.2} style={{ position: 'absolute', left: 0, right: 0, top: 150 }}>
        <Big size={190} colour={PT.gold}>Let’s up</Big>
        <Big size={190} colour={PT.gold}>the odds.</Big>
      </Slam>
      <Fade delay={1.6} style={{ position: 'absolute', left: 200, right: 200, top: 560, textAlign: 'center', fontSize: 44, fontWeight: 750, lineHeight: 1.3 }}>
        Each of you now chooses a target between <b style={{ color: PT.gold }}>1 and 30 seconds</b>. Choose carefully — the time you pick is also the <b style={{ color: PT.gold }}>points on offer</b>.
      </Fade>
      <Fade delay={3.2} style={{ position: 'absolute', left: 0, right: 0, top: 760, display: 'flex', justifyContent: 'center', gap: 40, alignItems: 'center' }}>
        <span className="display" style={{ fontSize: 80, background: PT.face, color: INK, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '0 26px 10px' }}>12.25 s</span>
        <span className="display" style={{ fontSize: 80, color: PT.face }}>=</span>
        <span className="display" style={{ fontSize: 80, background: PT.gold, color: INK, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '0 26px 10px' }}>13 points</span>
      </Fade>
      <Fade delay={4.6} style={{ position: 'absolute', left: 0, right: 0, bottom: 50, textAlign: 'center' }}>
        <div className="serif" style={{ fontSize: 54, color: PT.gold }}>And your opponents could be the ones who win them.</div>
      </Fade>
    </>
  );
}

function Choosing({ g, person }: { g: G; person: (id: string | null | undefined) => Who }) {
  const cards = [...g.players.map((id) => ({ id, locked: g.odds.locked[id] })), { id: 'host', locked: g.odds.hostLocked }];
  return (
    <>
      <Slam style={{ position: 'absolute', left: 0, right: 0, top: 140 }}>
        <Big size={120} colour={PT.gold}>{g.odds.allLocked ? 'The stakes are set' : 'Choose your target'}</Big>
      </Slam>
      <div className="serif" style={{ position: 'absolute', left: 0, right: 0, top: 290, textAlign: 'center', fontSize: 50 }}>
        {g.odds.allLocked ? 'Whose number comes first? Not even the Host knows.' : 'Any time from 1 to 30 seconds. Keep it to yourself.'}
      </div>
      {cards.map((c, i) => {
        const who = person(c.id);
        return (
          <motion.div key={c.id} data-testid={`pt-choice-${c.id === 'host' ? 'host' : who.name}`} data-locked={c.locked} initial={{ y: 200, opacity: 0, rotate: 0 }} animate={{ y: 0, opacity: 1, rotate: (i - 1.5) * 2 }} transition={{ ...spring.soft, delay: 0.3 + i * 0.15 }} style={{ position: 'absolute', left: 130 + i * 430, top: 420, width: 370, height: 500, background: c.locked ? PT.gold : PT.oxHi, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, color: c.locked ? INK : PT.face }}>
            <Portrait src={who.portrait} name={who.name} colour={who.colour} size={170} border={6} shadow={false} />
            <div className="display" style={{ fontSize: 54, textTransform: 'uppercase' }}>{c.id === 'host' ? 'The Host' : who.name}</div>
            <div className="display" style={{ fontSize: 120, lineHeight: 1 }}>{c.locked ? '🔒' : '?'}</div>
            <div className="display" style={{ fontSize: 36, textTransform: 'uppercase' }}>{c.locked ? 'Locked' : 'Thinking…'}</div>
          </motion.div>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------- rules screen (the ready card)

const RULES_PALETTE = { bg: PT.board, text: PT.face, title: PT.face, accent: PT.yellow, panel: PT.face, panelText: INK, ink: INK };

function HiddenExample() {
  const f = useLoop(['START', 'RUNNING', 'STOP'] as const, 1300);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <div className="display" style={{ width: 210, height: 210, borderRadius: '50%', border: `7px solid ${INK}`, background: f === 'START' ? PT.green : f === 'RUNNING' ? PT.face : PT.red, color: INK, display: 'grid', placeItems: 'center', fontSize: f === 'RUNNING' ? 30 : 52, boxShadow: `0 10px 0 ${INK}` }}>
        {f === 'RUNNING' ? '🙈 ?.??' : f}
      </div>
    </div>
  );
}

function AddExample() {
  const f = useLoop([0, 1, 2] as const, 1400);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 30px', gap: 14 }}>
      <div style={{ display: 'flex', height: 64, border: `5px solid ${INK}`, background: PT.face }}>
        <div style={{ width: '58%', background: PT.orange, borderRight: `5px solid ${INK}` }} />
        {f >= 1 && <motion.div initial={{ width: 0 }} animate={{ width: '30%' }} style={{ background: PT.yellow, borderRight: `5px solid ${INK}` }} />}
      </div>
      <div className="display" style={{ fontSize: 40, color: PT.face, textAlign: 'center' }}>{f === 0 ? 'STOP…' : f === 1 ? '+ RESUME' : 'NO RESET'}</div>
    </div>
  );
}

function ClosestExample() {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16 }}>
      {[{ t: '2.87', d: '−0.13', win: true }, { t: '3.42', d: '+0.42', win: false }].map((x) => (
        <div key={x.t} style={{ textAlign: 'center' }}>
          <div className="display" style={{ fontSize: 54, background: INK, color: PT.yellow, border: `5px solid ${x.win ? PT.green : INK}`, padding: '0 14px 4px' }}>{x.t}</div>
          <div className="display" style={{ fontSize: 34, color: x.win ? PT.green : PT.face }}>{x.d}{x.win ? ' ✓' : ''}</div>
        </div>
      ))}
    </div>
  );
}

export function PtIntro({ number }: { number: string; title: string }) {
  return (
    <RulesScreen
      number={number}
      palette={RULES_PALETTE}
      title={<>Perfect <span className="serif" style={{ textTransform: 'none', color: PT.yellow, textShadow: 'none' }}>Timing</span></>}
      tagline="No questions. Just you, and your sense of time."
      steps={[
        { heading: 'A hidden stopwatch', body: <>Start and stop it on your phone whenever you like. <b>You never see the time.</b> It runs until <b>you</b> stop it.</>, visual: <HiddenExample /> },
        { heading: 'Add, never subtract', body: <>Stopped too early? <b>Resume</b> — it adds to your time. No reset, no going back. Happy? <b>Lock it in.</b></>, visual: <AddExample /> },
        { heading: 'Closest wins', body: <>Nearest the target takes the points. Early or late counts the same. Tied? <b>Everyone tied scores in full.</b></>, visual: <ClosestExample /> },
      ]}
      footnote={
        // Kept clear of the corner stickers (left) and the READY? stamp (right) that sit over the footnote.
        <div data-testid="pt-rules-beat-host" style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '0 330px 0 110px' }}>
          <span className="display" style={{ fontSize: 44, background: HOST_COLOUR.hex, color: HOST_COLOUR.ink, border: `4px solid ${INK}`, padding: '0 14px 4px', textTransform: 'uppercase', flex: 'none' }}>🎯 Beat the Host</span>
          <span>The Host plays too, but his score doesn’t count. Beat his time and you get <b>+5</b>.</span>
        </div>
      }
    />
  );
}
