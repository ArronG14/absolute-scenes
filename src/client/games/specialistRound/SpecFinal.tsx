/**
 * Specialist Subjects — final gameplay (12 Dec): the contestant-selection
 * wheel, the Back Your Boy / Calling Bullshit predictions, the apparent
 * conclusion, the SURPRISE Host Challenge and its results, and the final
 * results. Every animation is a pure function of server timestamps, so a
 * reconnect joins mid-spin / mid-reveal or shows the settled frame silently.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { SpecPick, SpecTvView } from '../../../engine/games/specialistRound/engine';
import { HOST_COLOUR, colourById } from '../../../shared/palette';
import type { TvView } from '../../../shared/types';
import { Particles } from '../../components/Particles';
import { Portrait } from '../../components/Portrait';
import { isRecent, spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { useEventCue } from '../../design/sequence';
import { play } from '../../design/sound';
import { SPOT } from '../../design/themes';
import { useServerNow, type ShowClient } from '../../net/client';

const INK = '#000';
const T = HOST_COLOUR.hex;
const stage: CSSProperties = { position: 'absolute', inset: 0, background: SPOT.bg, color: SPOT.cream, overflow: 'hidden' };
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

export type SWho = { id: string; name: string; hex: string; ink: string; portrait: string | null; colour: string };
export function usePeopleSpec(view: TvView) {
  return (id: string | null | undefined): SWho => {
    if (id === 'guest' || id === 'host') return { id: 'guest', name: view.social.hostName, hex: T, ink: HOST_COLOUR.ink, portrait: view.production?.media?.hostPortrait ?? null, colour: HOST_COLOUR.id };
    const c = view.contestants.find((x) => x.id === id);
    const col = colourById(c?.colour);
    return { id: id ?? '', name: c?.name ?? '—', hex: col.hex, ink: col.ink, portrait: c?.portrait ?? null, colour: c?.colour ?? '' };
  };
}

function Header({ right, title = 'Specialist Subjects' }: { right?: ReactNode; title?: string }) {
  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 46, display: 'flex', alignItems: 'center', zIndex: 3 }}>
      <span className="display" style={{ fontSize: 44, color: SPOT.gold, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{title}</span>
      <div style={{ flex: 1 }} />
      {right}
    </div>
  );
}

// ---------------------------------------------------------------- the wheel

/** Wind-up then a long, decelerating coast (continuous velocity): 0 → 1. */
function spinEase(x: number) {
  const a = 0.12;
  const k = 1 / (a * a + (2 * a * (1 - a)) / 3);
  const m = (2 * k * a) / (3 * (1 - a) * (1 - a));
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x < a ? k * x * x : 1 - m * Math.pow(1 - x, 3);
}

const CELEBRATE_MS = 2800;
/** True while the TV should still be on the wheel for the latest spin (spinning, or celebrating the landing). */
export const onWheel = (g: SpecTvView, now: number) => !!g.spin && g.spin.pick === g.current && g.turn?.status === 'preview' && g.predictions?.revealAt == null && now < g.spin.landAt + CELEBRATE_MS;

export function SpecWheel({ g, view, client }: { g: SpecTvView; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 30);
  const person = usePeopleSpec(view);
  const sp = g.spin && g.spin.pick === g.current ? g.spin : null;
  const pool = sp ? sp.pool : g.remaining;
  const n = Math.max(1, pool.length);
  const seg = 360 / n;
  const idx = sp ? Math.max(0, pool.indexOf(sp.pick)) : 0;
  const jitter = sp ? ((((sp.seq * 37) % 60) - 30) / 100) * seg * 0.6 : 0;
  const target = sp ? 360 * 7 + (360 - (idx * seg + seg / 2 + jitter)) : 0;
  const dur = sp ? sp.landAt - sp.at : 1;
  const elapsed = sp ? now - sp.at : 0;
  const x = sp ? Math.min(1, Math.max(0, elapsed / dur)) : 0;
  const rot = sp && !sp.auto ? target * spinEase(x) : sp?.auto ? 0 : 0;
  const landed = !!sp && elapsed >= dur;
  const fresh = !!sp && isRecent(sp.at, view.serverNow, dur + CELEBRATE_MS + 1500);
  // A tick each time a slice boundary passes the pointer (throttled), the stop and the fanfare.
  const lastSlice = useRef<number | null>(null);
  const lastTick = useRef(0);
  useEffect(() => {
    if (!sp || sp.auto || !fresh || landed) return;
    const slice = Math.floor(rot / seg);
    if (lastSlice.current !== null && slice !== lastSlice.current && performance.now() - lastTick.current > 55) {
      play('wheelTick');
      lastTick.current = performance.now();
    }
    lastSlice.current = slice;
  }, [rot, seg, sp, fresh, landed]);
  useEventCue('drumroll', sp?.auto ? sp.at : null, view.serverNow);
  useEventCue('wheelStop', sp && !sp.auto ? sp.at : null, view.serverNow, dur);
  useEventCue('fanfare', sp?.at, view.serverNow, dur + 150);
  const winner = sp ? person(sp.pick) : null;
  const R = 400;
  return (
    <div style={stage} data-testid="spec-wheel" data-landed={landed} data-pick={landed && winner ? winner.name : ''}>
      <WheelBackdrop spinning={!!sp && !landed} />
      <Header right={<span className="label" style={{ color: SPOT.cream, fontSize: 22 }}>{g.participants.filter((p) => p.done).length} of {g.participants.length} played</span>} />
      <motion.div className="serif" initial={{ opacity: 0, y: 30 }} animate={{ opacity: landed ? 0 : 1, y: 0 }} style={{ position: 'absolute', left: 110, top: 130, width: 520, fontSize: 80, lineHeight: 1 }}>
        {sp?.auto ? 'And finally…' : 'Who’s next in the chair?'}
      </motion.div>
      {!sp?.auto && (
        <div style={{ position: 'absolute', left: 960 - R, top: 230, width: R * 2, height: R * 2 }}>
          {/* hard shadow */}
          <div style={{ position: 'absolute', left: 18, top: 18, width: R * 2, height: R * 2, borderRadius: '50%', background: INK }} />
          <div style={{ position: 'absolute', inset: 0, transform: `rotate(${rot}deg)` }}>
            <svg width={R * 2} height={R * 2} viewBox="-100 -100 200 200" style={{ position: 'absolute', inset: 0 }} aria-hidden>
              <circle r="99" fill={SPOT.gold} stroke={INK} strokeWidth="2.5" />
              {pool.map((pid, i) => {
                const c = person(pid);
                if (n === 1) return <circle key={pid} r="91" fill={c.hex} stroke={INK} strokeWidth="2.5" />;
                const a0 = ((i * seg - 90) * Math.PI) / 180;
                const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
                return <path key={pid} d={`M0 0 L${Math.cos(a0) * 91} ${Math.sin(a0) * 91} A91 91 0 ${seg > 180 ? 1 : 0} 1 ${Math.cos(a1) * 91} ${Math.sin(a1) * 91} Z`} fill={c.hex} stroke={INK} strokeWidth="2.5" />;
              })}
              {Array.from({ length: 30 }, (_, i) => (
                <circle key={i} cx={Math.cos((i / 30) * Math.PI * 2) * 95.5} cy={Math.sin((i / 30) * Math.PI * 2) * 95.5} r="1.8" fill={i % 2 ? SPOT.cream : INK} />
              ))}
            </svg>
            {pool.map((pid, i) => {
              const c = person(pid);
              const mid = n === 1 ? 0 : i * seg + seg / 2;
              const rad = ((mid - 90) * Math.PI) / 180;
              const r = n === 1 ? 0 : R * 0.56;
              return (
                <div key={pid} data-testid={`spec-wheel-slice-${c.name}`} style={{ position: 'absolute', left: R + Math.cos(rad) * r, top: R + Math.sin(rad) * r, transform: `translate(-50%, -50%) rotate(${mid}deg)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  <Portrait src={c.portrait} name={c.name} colour={c.colour} size={n === 3 ? 150 : 170} border={6} shadow={false} />
                  <span className="display" style={{ fontSize: n === 3 ? 44 : 54, textTransform: 'uppercase', color: c.ink, background: c.hex, padding: '0 12px 4px', border: `4px solid ${INK}`, whiteSpace: 'nowrap' }}>{c.name}</span>
                </div>
              );
            })}
          </div>
          {/* hub */}
          <div style={{ position: 'absolute', left: R - 56, top: R - 56, width: 112, height: 112, borderRadius: '50%', background: SPOT.bgDeep, border: `7px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: 52 }}>🪑</div>
          {/* pointer */}
          <svg width={110} height={120} viewBox="0 0 80 90" style={{ position: 'absolute', left: R - 55, top: -70, filter: 'none' }} aria-hidden>
            <path d="M40 88 L6 8 L74 8 Z" fill={SPOT.incorrect} stroke={INK} strokeWidth="7" strokeLinejoin="round" />
          </svg>
        </div>
      )}
      {sp?.auto && winner && !landed && (
        <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.soft} style={{ position: 'absolute', left: 0, right: 0, top: 330, display: 'grid', placeItems: 'center' }}>
          <motion.div animate={{ rotate: [-3, 3, -3] }} transition={{ duration: 0.5, repeat: Infinity }}>
            <Portrait src={winner.portrait} name={winner.name} colour={winner.colour} size={340} border={10} />
          </motion.div>
          <div className="display" style={{ marginTop: 30, fontSize: 90, textTransform: 'uppercase', color: SPOT.gold, textShadow: inkOutline(4, INK, 10) }}>Last but not least</div>
        </motion.div>
      )}
      <AnimatePresence>
        {landed && winner && (
          <motion.div key="land" data-testid="spec-wheel-winner" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ position: 'absolute', inset: 0, zIndex: 8 }}>
            <motion.div initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(75% at 50% 50%)' }} transition={{ duration: 0.5 }} style={{ position: 'absolute', inset: 0, background: winner.hex }} />
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26 }}>
              <motion.div initial={{ scale: 2.2, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: -3, opacity: 1 }} transition={{ ...spring.slam, delay: 0.25 }}>
                <Portrait src={winner.portrait} name={winner.name} colour={winner.colour} size={380} border={12} />
              </motion.div>
              <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.5 }} className="display" style={{ fontSize: 190, lineHeight: 0.9, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(7, INK, 16, 24) }}>
                {winner.name}
              </motion.div>
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: -2 }} transition={{ ...spring.pop, delay: 0.8 }} className="display" style={{ fontSize: 64, textTransform: 'uppercase', background: SPOT.bgDeep, color: SPOT.gold, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '4px 28px 10px' }}>
                You’re in the chair!
              </motion.div>
            </div>
            {fresh && <Particles preset="cannons" />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WheelBackdrop({ spinning }: { spinning: boolean }) {
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }} aria-hidden>
      {Array.from({ length: 24 }, (_, i) => {
        const a0 = (i / 24) * Math.PI * 2;
        const a1 = ((i + 0.5) / 24) * Math.PI * 2;
        return <polygon key={i} points={`960,630 ${960 + Math.cos(a0) * 2000},${630 + Math.sin(a0) * 2000} ${960 + Math.cos(a1) * 2000},${630 + Math.sin(a1) * 2000}`} fill={SPOT.gold} opacity={spinning ? 0.07 : 0.045} />;
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- predictions

export const PICK_TV: Record<SpecPick, { title: string; emoji: string; bg: string; fg: string }> = {
  back: { title: 'Back Your Boy', emoji: '🤝', bg: SPOT.correct, fg: '#fff' },
  bs: { title: 'Calling Bullshit', emoji: '🚩', bg: SPOT.incorrect, fg: '#fff' },
};

/** Under the subject reveal: who still has to call it (never what they called). */
export function PredictionStatus({ g, view }: { g: SpecTvView; view: TvView }) {
  const P = g.predictions;
  const person = usePeopleSpec(view);
  if (!P) return null;
  const target = person(P.target);
  return (
    <motion.div initial={{ y: 200 }} animate={{ y: 0 }} transition={{ ...spring.soft, delay: 1.6 }} data-testid="spec-pred-status" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, color: SPOT.cream, background: SPOT.bgDeep, borderTop: `7px solid ${INK}`, padding: '18px 110px 24px', display: 'flex', alignItems: 'center', gap: 34, zIndex: 4 }}>
      <div style={{ flex: 1 }}>
        <div className="display" style={{ fontSize: 46, textTransform: 'uppercase', color: SPOT.gold, lineHeight: 1 }}>Can {target.name} get {g.stakes.threshold}+ right?</div>
        <div style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>🤝 Back Your Boy or 🚩 Calling Bullshit — right call <b>{signed(g.stakes.correct)}</b>, wrong call <b>{signed(g.stakes.wrong)}</b></div>
      </div>
      {P.predictors.map((pid) => {
        const p = person(pid);
        const locked = P.locked[pid];
        return (
          <div key={pid} data-testid={`spec-pred-lock-${p.name}`} data-locked={locked} style={{ display: 'flex', alignItems: 'center', gap: 12, background: locked ? p.hex : 'transparent', color: locked ? p.ink : SPOT.cream, border: `5px solid ${p.hex}`, padding: '6px 16px' }}>
            <Portrait src={p.portrait} name={p.name} colour={p.colour} size={56} border={3} shadow={false} />
            <span className="display" style={{ fontSize: 34, textTransform: 'uppercase' }}>{p.name} {locked ? '🔒' : '…'}</span>
          </div>
        );
      })}
    </motion.div>
  );
}

export function PredictionReveal({ g, view, client }: { g: SpecTvView; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 100);
  const person = usePeopleSpec(view);
  const P = g.predictions!;
  const at = P.revealAt!;
  const total = (P.revealEndsAt! - at) / 1000;
  const t = (now - at) / 1000;
  const target = person(P.target);
  const picks = P.picks ?? {};
  const flipAt = (i: number) => total * (0.2 + i * 0.25);
  const verdictAt = total * 0.7;
  const all = P.predictors.map((p) => picks[p]);
  const verdict = all.every((x) => x === 'back') ? 'They believe in you!' : all.every((x) => x === 'bs') ? 'Nobody believes in you!' : all.some((x) => x === null) ? 'The calls are in…' : 'A split decision!';
  useEventCue('drumroll', at, view.serverNow);
  useEventCue('betFlash', at, view.serverNow, flipAt(0) * 1000);
  useEventCue('betFlash', P.predictors.length > 1 ? at + 1 : null, view.serverNow, flipAt(1) * 1000);
  useEventCue('stamp', at + 2, view.serverNow, verdictAt * 1000);
  return (
    <div style={stage} data-testid="spec-pred-reveal">
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <polygon points={`870,0 1050,0 1500,1080 420,1080`} fill={target.hex} opacity={0.14} />
      </svg>
      <Header />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 120, textAlign: 'center' }}>
        <span className="display" style={{ background: target.hex, color: target.ink, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '0 34px 10px', fontSize: 90, textTransform: 'uppercase' }}>{target.name}</span>
        <div className="serif" style={{ fontSize: 58, marginTop: 30 }}>Will they get <b style={{ color: SPOT.gold }}>{g.stakes.threshold} or more</b> right?</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 380, display: 'flex', justifyContent: 'center', gap: 70 }}>
        {P.predictors.map((pid, i) => {
          const p = person(pid);
          const pick = picks[pid];
          const shown = t >= flipAt(i);
          const look = pick ? PICK_TV[pick] : null;
          return (
            <div key={pid} style={{ width: 620, height: 480, perspective: 1600 }} data-testid={`spec-pred-card-${p.name}`} data-pick={shown ? (pick ?? 'none') : ''}>
              <motion.div initial={false} animate={{ rotateY: shown ? 180 : 0 }} transition={{ duration: 0.6, ease: [0.3, 1.4, 0.5, 1] }} style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d' }}>
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', background: SPOT.bgDeep, border: `8px solid ${INK}`, outline: `6px solid ${p.hex}`, boxShadow: `16px 16px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
                  <Portrait src={p.portrait} name={p.name} colour={p.colour} size={160} border={6} shadow={false} />
                  <span className="display" style={{ fontSize: 76, textTransform: 'uppercase', color: p.hex, textShadow: inkOutline(3, INK, 6) }}>{p.name}</span>
                  <span className="display" style={{ fontSize: 90, color: SPOT.gold, lineHeight: 0.8 }}>?</span>
                </div>
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: look?.bg ?? SPOT.bgDeep, color: look?.fg ?? SPOT.cream, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, textAlign: 'center' }}>
                  <span className="display" style={{ fontSize: 56, textTransform: 'uppercase', background: p.hex, color: p.ink, border: `5px solid ${INK}`, padding: '0 18px 6px' }}>{p.name}</span>
                  <span style={{ fontSize: 110, lineHeight: 1 }}>{look?.emoji ?? '🤐'}</span>
                  <span className="display" style={{ fontSize: 76, lineHeight: 0.95, textTransform: 'uppercase', textShadow: inkOutline(3, INK, 6) }}>{look?.title ?? 'No call'}</span>
                  {pick && <span style={{ fontSize: 30, fontWeight: 800 }}>{pick === 'back' ? `${g.stakes.threshold}+ right` : `Under ${g.stakes.threshold}`} · right {signed(g.stakes.correct)} · wrong {signed(g.stakes.wrong)}</span>}
                </div>
              </motion.div>
            </div>
          );
        })}
      </div>
      <AnimatePresence>
        {t >= verdictAt && (
          <motion.div key="verdict" initial={{ scale: 2.4, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={spring.slam} className="display" data-testid="spec-pred-verdict" style={{ position: 'absolute', left: 0, right: 0, bottom: 60, textAlign: 'center', fontSize: 96, textTransform: 'uppercase', color: SPOT.gold, textShadow: inkOutline(5, INK, 10) }}>
            {verdict}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** On a contestant's results: how each call fared, ±20, slammed in after the score. */
export function PredictionSettle({ g, view, fresh }: { g: SpecTvView; view: TvView; fresh: boolean }) {
  const person = usePeopleSpec(view);
  const rows = g.turn?.predictionResults;
  if (!rows?.length) return null;
  return (
    <div data-testid="spec-pred-settle" style={{ position: 'absolute', left: 110, right: 110, top: 700, display: 'flex', alignItems: 'center', gap: 28, zIndex: 3 }}>
      <motion.span initial={fresh ? { opacity: 0, x: -40 } : false} animate={{ opacity: 1, x: 0 }} transition={{ delay: fresh ? 2.2 : 0 }} className="display" style={{ fontSize: 40, textTransform: 'uppercase', color: SPOT.gold, flex: 'none' }}>The calls</motion.span>
      {rows.map((r, i) => {
        const p = person(r.pid);
        const good = r.points > 0;
        const look = r.pick ? PICK_TV[r.pick] : null;
        return (
          <motion.div key={r.pid} data-testid={`spec-pred-result-${p.name}`} data-points={r.points} initial={fresh ? { scale: 0, rotate: -12 } : false} animate={{ scale: 1, rotate: i % 2 ? 1.5 : -1.5 }} transition={{ ...spring.slam, delay: fresh ? 2.6 + i * 0.6 : 0 }} style={{ display: 'flex', alignItems: 'center', gap: 14, background: SPOT.bgDeep, border: `6px solid ${good ? SPOT.correct : r.points < 0 ? SPOT.incorrect : SPOT.cream}`, boxShadow: `8px 8px 0 ${INK}`, padding: '8px 18px' }}>
            <Portrait src={p.portrait} name={p.name} colour={p.colour} size={64} border={3} shadow={false} />
            <span className="display" style={{ fontSize: 34, textTransform: 'uppercase' }}>{p.name}</span>
            <span style={{ fontSize: 26, fontWeight: 800 }}>{look ? `${look.emoji} ${look.title}` : 'No call'}</span>
            <span className="display" style={{ fontSize: 50, color: good ? SPOT.correct : r.points < 0 ? SPOT.incorrect : SPOT.cream, textShadow: inkOutline(2.5, INK, 5) }}>{good ? '✓' : r.points < 0 ? '✗' : ''} {signed(r.points)}</span>
          </motion.div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- the apparent conclusion

export function Standings({ g, view }: { g: SpecTvView; view: TvView }) {
  const person = usePeopleSpec(view);
  const rows = [...g.standings].sort((a, b) => b.total - a.total);
  useEffect(() => play('reveal'), []);
  return (
    <div style={stage} data-testid="spec-standings">
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <polygon points="860,0 1060,0 1700,1080 220,1080" fill={SPOT.gold} opacity={0.08} />
      </svg>
      <Header right={<span className="label" style={{ color: SPOT.cream, fontSize: 22 }}>All three have played</span>} />
      <div className="display" style={{ position: 'absolute', left: 110, top: 120, fontSize: 120, textTransform: 'uppercase', color: SPOT.gold, textShadow: inkOutline(5, INK, 12), lineHeight: 0.9 }}>That’s a wrap…</div>
      <div className="serif" style={{ position: 'absolute', left: 115, top: 240, fontSize: 52 }}>Specialist Subjects, so far.</div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 350, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {rows.map((r, k) => {
          const p = person(r.pid);
          return (
            <motion.div key={r.pid} data-testid={`spec-standing-${p.name}`} initial={{ x: -260, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.3 + k * 0.35 }} style={{ display: 'flex', alignItems: 'center', gap: 30, background: SPOT.bgDeep, border: `6px solid ${p.hex}`, boxShadow: `10px 10px 0 ${INK}`, padding: '14px 30px' }}>
              <Portrait src={p.portrait} name={p.name} colour={p.colour} size={110} border={5} shadow={false} />
              <span style={{ flex: 1 }}><span className="display" style={{ display: 'block', fontSize: 70, textTransform: 'uppercase', lineHeight: 0.95 }}>{p.name}</span><span className="display" style={{ display: 'block', fontSize: 30, color: SPOT.gold, textTransform: 'uppercase' }}>{r.subject}</span></span>
              <span style={{ fontSize: 30, fontWeight: 750, textAlign: 'right' }}>{r.performance} answers & bonuses<br />{signed(r.predictions)} predictions</span>
              <span className="display" style={{ fontSize: 100, width: 190, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.total}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the surprise

/** Surprise timeline (seconds from the Host's trigger). */
const SUR = { cut: 0, thought: 0.7, final: 3.4, host: 6, subject: 8.6, rules: 11.4 } as const;

export function Surprise({ g, view, client }: { g: SpecTvView; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 60);
  const hc = g.hostChallenge!;
  const at = hc.revealedAt;
  const fresh = isRecent(at, view.serverNow, SUR.rules * 1000 + 2000);
  const t = fresh ? (now - at) / 1000 : 999;
  const host = usePeopleSpec(view)('guest');
  useEventCue('cut', at, view.serverNow, SUR.cut * 1000);
  useEventCue('gasp', at, view.serverNow, SUR.thought * 1000 + 100);
  useEventCue('drumroll', at, view.serverNow, SUR.final * 1000);
  useEventCue('airHorn', at, view.serverNow, SUR.host * 1000);
  useEventCue('stamp', at, view.serverNow, SUR.subject * 1000 + 500);
  useEventCue('fanfare', at, view.serverNow, SUR.subject * 1000 + 900);
  if (t >= SUR.rules) return <HostChallengeRules g={g} view={view} fresh={fresh} />;
  return (
    <div style={{ ...stage, background: '#000' }} data-testid="spec-surprise">
      {t >= SUR.thought && t < SUR.final && (
        <motion.div key="thought" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <motion.div initial={{ scale: 1.8, opacity: 0, filter: 'blur(12px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} className="display" style={{ fontSize: 150, lineHeight: 0.95, textTransform: 'uppercase', textAlign: 'center', color: SPOT.cream }}>
            You thought<br />we were <span style={{ color: T }}>finished?</span>
          </motion.div>
        </motion.div>
      )}
      {t >= SUR.final && t < SUR.host && (
        <motion.div key="final" style={{ position: 'absolute', inset: 0, background: SPOT.bg }}>
          {Array.from({ length: 6 }, (_, i) => (
            <motion.div key={i} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.35, delay: i * 0.06, ease: 'easeOut' }} style={{ position: 'absolute', left: 0, right: 0, top: i * 180, height: 180, background: i % 2 ? SPOT.bgDeep : SPOT.bg, transformOrigin: i % 2 ? 'right' : 'left' }} />
          ))}
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
            <motion.div initial={{ scale: 3, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ ...spring.slam, delay: 0.4 }} className="display" style={{ fontSize: 200, lineHeight: 0.9, textTransform: 'uppercase', textAlign: 'center', color: SPOT.gold, textShadow: inkOutline(7, INK, 18) }}>
              One final<br />challenge
            </motion.div>
          </div>
        </motion.div>
      )}
      {t >= SUR.host && (
        <motion.div key="host" style={{ position: 'absolute', inset: 0 }}>
          <motion.div initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(80% at 50% 50%)' }} transition={{ duration: 0.55, ease: [0.3, 0.9, 0.3, 1] }} style={{ position: 'absolute', inset: 0, background: T }} />
          {/* turquoise light bars sweeping */}
          {Array.from({ length: 9 }, (_, i) => (
            <motion.div key={i} initial={{ x: -400 }} animate={{ x: 2400 }} transition={{ duration: 1.6, delay: 0.3 + i * 0.12, ease: 'easeInOut' }} style={{ position: 'absolute', top: 0, bottom: 0, width: 60, background: 'rgba(255,255,255,0.22)', transform: 'skewX(-18deg)' }} />
          ))}
          <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }} aria-hidden>
            {Array.from({ length: 28 }, (_, i) => {
              const a0 = (i / 28) * Math.PI * 2;
              const a1 = ((i + 0.5) / 28) * Math.PI * 2;
              return <polygon key={i} points={`960,520 ${960 + Math.cos(a0) * 2000},${520 + Math.sin(a0) * 2000} ${960 + Math.cos(a1) * 2000},${520 + Math.sin(a1) * 2000}`} fill="#0b0c0f" opacity={0.07} />;
            })}
          </svg>
          <motion.div initial={{ y: t < SUR.subject ? 0 : -150, scale: t < SUR.subject ? 1 : 0.72 }} animate={{ y: t < SUR.subject ? 0 : -150, scale: t < SUR.subject ? 1 : 0.72 }} transition={spring.soft} style={{ position: 'absolute', left: 0, right: 0, top: 120, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
            <motion.div initial={{ scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: -3 }} transition={{ ...spring.slam, delay: 0.5 }}>
              <Portrait src={host.portrait} name={host.name} colour={host.colour} size={430} border={14} />
            </motion.div>
            <motion.div initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.9 }} className="display" data-testid="spec-surprise-host" style={{ fontSize: 210, lineHeight: 0.85, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(8, INK, 20, 26) }}>
              The Host
            </motion.div>
          </motion.div>
          {t >= SUR.subject && (
            <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center' }}>
              <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="serif" style={{ fontSize: 60, color: '#0b0c0f' }}>Specialist subject:</motion.div>
              <motion.div data-testid="spec-surprise-subject" initial={{ scale: 0.3, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={{ ...spring.slam, delay: 0.5 }} className="display" style={{ display: 'inline-block', marginTop: 14, background: '#0b0c0f', color: T, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${SPOT.gold}`, padding: '6px 50px 16px', fontSize: 150, textTransform: 'uppercase', lineHeight: 0.95 }}>
                {hc.subject}
              </motion.div>
            </div>
          )}
          {t >= SUR.subject + 0.8 && <Particles preset="cannons" colors={[T, '#fff', SPOT.gold, '#0b0c0f']} />}
        </motion.div>
      )}
    </div>
  );
}

/** The Host Challenge rules, held until the Host starts his round. */
export function HostChallengeRules({ g, view, fresh }: { g: SpecTvView; view: TvView; fresh: boolean }) {
  const hc = g.hostChallenge!;
  const host = usePeopleSpec(view)('guest');
  const lines: [string, ReactNode][] = [
    ['⏱', <>The Host takes the chair: <b>120 seconds on {hc.subject}</b>. Same rules, same scoring, same bonuses.</>],
    ['🎯', <>Beat his score and you win <b style={{ color: T }}>+{hc.beatHostPoints} championship points</b>. Every one of you can.</>],
    ['🤝', <>Tie or fall short: <b>nothing lost</b>. No predictions this time.</>],
    ['🎤', <>{hc.questionmaster ? <><b>{hc.questionmaster.name}</b> reads his questions</> : 'A contestant reads his questions'} — he’s never seen them.</>],
  ];
  return (
    <div style={stage} data-testid="spec-host-rules">
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <polygon points="1290,0 1470,0 1900,1080 860,1080" fill={T} opacity={0.16} />
      </svg>
      <Header title="The Host Challenge" right={<span className="display" style={{ fontSize: 36, background: T, color: HOST_COLOUR.ink, border: `4px solid ${INK}`, padding: '0 16px 4px', textTransform: 'uppercase' }}>{hc.subject}</span>} />
      <div style={{ position: 'absolute', right: 150, top: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <Portrait src={host.portrait} name={host.name} colour={host.colour} size={330} border={12} />
        <span className="display" style={{ fontSize: 90, textTransform: 'uppercase', color: T, textShadow: inkOutline(4, INK, 10) }}>The Host</span>
        <span className="display" style={{ fontSize: 30, textTransform: 'uppercase', background: INK, color: SPOT.cream, padding: '2px 14px 6px' }}>The benchmark · not scored</span>
      </div>
      <div className="display" style={{ position: 'absolute', left: 110, top: 130, fontSize: 130, lineHeight: 0.9, textTransform: 'uppercase', color: SPOT.cream, textShadow: inkOutline(5, INK, 12) }}>Beat <span style={{ color: T }}>the Host</span></div>
      <div style={{ position: 'absolute', left: 110, top: 330, width: 1100, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {lines.map(([icon, text], i) => (
          <motion.div key={i} initial={fresh ? { x: -200, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: fresh ? 0.3 + i * 0.3 : 0 }} style={{ display: 'flex', alignItems: 'center', gap: 22, background: SPOT.cream, color: '#0b0c0f', border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${i === 1 ? T : INK}`, padding: '14px 24px', fontSize: 34, fontWeight: 700, lineHeight: 1.2 }}>
            <span style={{ fontSize: 50, flex: 'none' }}>{icon}</span>
            <span>{text}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Host Challenge results

const BTH_STEP = 1.7;

export function HostResults({ g, view, client }: { g: SpecTvView; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 100);
  const person = usePeopleSpec(view);
  const hc = g.hostChallenge!;
  const host = person('guest');
  const res = hc.results;
  const fresh = !!res && isRecent(res.at, view.serverNow, (g.participants.length + 2) * BTH_STEP * 1000 + 2000);
  const t = res ? (fresh ? (now - res.at) / 1000 : 999) : -1;
  const order = res ? [...res.rows].sort((a, b) => a.performance - b.performance) : g.standings.map((s) => ({ pid: s.pid, performance: s.performance, beat: false, points: 0 }));
  useEventCue('drumroll', res?.at, view.serverNow);
  order.forEach((r, i) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useEventCue(r.beat ? 'stamp' : 'nope', res ? res.at + i + 1 : null, view.serverNow, (1 + i) * BTH_STEP * 1000);
  });
  const beaten = res ? res.rows.filter((r) => r.beat).length : 0;
  const allShown = t >= (order.length + 1) * BTH_STEP;
  useEventCue(beaten ? 'fanfare' : 'sadTrombone', res ? res.at + 9 : null, view.serverNow, (order.length + 1) * BTH_STEP * 1000);
  return (
    <div style={stage} data-testid="spec-host-results">
      <Header title="The Host Challenge" />
      {/* the benchmark, in turquoise, above everyone */}
      <div data-testid="spec-host-benchmark" style={{ position: 'absolute', left: 360, right: 360, top: 120, height: 250, background: '#0b0c0f', border: `8px solid ${T}`, boxShadow: `14px 14px 0 ${INK}`, display: 'flex', alignItems: 'center', gap: 30, padding: '0 40px' }}>
        <Portrait src={host.portrait} name={host.name} colour={host.colour} size={180} border={8} shadow={false} />
        <div style={{ flex: 1 }}>
          <div className="display" style={{ fontSize: 80, textTransform: 'uppercase', color: T, lineHeight: 0.95 }}>The Host</div>
          <div className="display" style={{ fontSize: 30, textTransform: 'uppercase', color: SPOT.cream }}>{hc.subject} · the benchmark{hc.summary ? ` · ${hc.summary.correct} correct` : ''}</div>
        </div>
        <div className="display" data-testid="spec-host-score" style={{ fontSize: 170, color: T, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{hc.summary?.points ?? 0}</div>
      </div>
      <div style={{ position: 'absolute', left: 200, right: 480, top: 430, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {order.map((r, i) => {
          const p = person(r.pid);
          const shown = !!res && t >= (1 + i) * BTH_STEP;
          return (
            <div key={r.pid} data-testid={`spec-bth-row-${p.name}`} data-beat={shown ? String(r.beat) : ''} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 26, background: SPOT.bgDeep, border: `6px solid ${p.hex}`, boxShadow: `10px 10px 0 ${INK}`, padding: '10px 30px', opacity: res && !shown ? 0.55 : 1 }}>
              <Portrait src={p.portrait} name={p.name} colour={p.colour} size={96} border={4} shadow={false} />
              <span className="display" style={{ flex: 1, fontSize: 64, textTransform: 'uppercase' }}>{p.name}</span>
              <span className="display" style={{ fontSize: 100, fontVariantNumeric: 'tabular-nums', width: 200, textAlign: 'right' }}>{shown || !res ? r.performance : '?'}</span>
              <AnimatePresence>
                {shown && (
                  <motion.div key="stamp" data-testid={`spec-bth-${p.name}`} initial={fresh ? { scale: 2.6, opacity: 0, rotate: -18 } : false} animate={{ scale: 1, opacity: 1, rotate: -5 }} transition={spring.slam} className="display" style={{ position: 'absolute', left: '100%', marginLeft: 26, top: 8, fontSize: 40, lineHeight: 1, textTransform: 'uppercase', background: r.beat ? T : SPOT.cream, color: r.beat ? HOST_COLOUR.ink : '#0b0c0f', border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '8px 16px 10px', whiteSpace: 'nowrap' }}>
                    {r.beat ? <>🎯 Beat him! <span style={{ fontSize: 54 }}>+{r.points}</span></> : 'Didn’t beat him'}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
      <AnimatePresence>
        {(!res || allShown) && (
          <motion.div key={res ? 'verdict' : 'wait'} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.pop} className="display" data-testid="spec-bth-verdict" style={{ position: 'absolute', left: 0, right: 0, bottom: 44, textAlign: 'center', fontSize: 76, textTransform: 'uppercase', color: res ? (beaten ? T : SPOT.gold) : SPOT.cream, textShadow: inkOutline(4, INK, 10) }}>
            {!res ? 'Did anyone beat the Host?' : beaten === 0 ? 'The Host remains unbeaten!' : beaten === order.length ? 'Everyone beat the Host!' : `The Host is beaten by ${beaten}!`}
          </motion.div>
        )}
      </AnimatePresence>
      {fresh && allShown && beaten > 0 && <Particles preset="confetti" colors={[T, '#fff', SPOT.gold]} />}
    </div>
  );
}

// ---------------------------------------------------------------- final results

export function FinalResults({ g, view }: { g: SpecTvView; view: TvView }) {
  const person = usePeopleSpec(view);
  const rows = g.leaderboard!;
  const top = rows.filter((r) => r.rank === 1 && r.score > 0);
  useEffect(() => play('fanfare'), []);
  const n = rows.length;
  return (
    <div style={stage} data-testid="spec-leaderboard">
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <polygon points="860,0 1060,0 1750,1080 170,1080" fill={SPOT.gold} opacity={0.1} />
      </svg>
      <Header />
      <div className="display" style={{ position: 'absolute', left: 110, top: 110, fontSize: 110, textTransform: 'uppercase', color: SPOT.gold, textShadow: inkOutline(5, INK, 12) }}>Final results</div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 270, display: 'grid', gridTemplateColumns: '1fr 190px 190px 190px 200px', columnGap: 20, fontSize: 24, fontWeight: 800, textTransform: 'uppercase', color: SPOT.cream, opacity: 0.8 }}>
        <span />
        <span style={{ textAlign: 'right' }}>Answers</span>
        <span style={{ textAlign: 'right' }}>Predictions</span>
        <span style={{ textAlign: 'right' }}>Beat the Host</span>
        <span style={{ textAlign: 'right' }}>Total</span>
      </div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 310, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {[...rows].reverse().map((r, k) => {
          const p = person(r.pid);
          const win = r.rank === 1 && r.score > 0;
          return (
            <motion.div key={r.pid} data-testid={`spec-row-${p.name}`} data-rank={r.rank} initial={{ x: -300, opacity: 0 }} animate={{ x: 0, opacity: 1, scale: win ? 1.03 : 1 }} transition={{ ...spring.soft, delay: 0.4 + k * 0.6 }} style={{ order: rows.indexOf(r), display: 'grid', gridTemplateColumns: '1fr 190px 190px 190px 200px', columnGap: 20, alignItems: 'center', background: win ? SPOT.gold : SPOT.bgDeep, color: win ? '#0b0c0f' : SPOT.cream, border: `6px solid ${p.hex}`, boxShadow: `10px 10px 0 ${INK}`, padding: '10px 30px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                <span className="display" style={{ width: 70, fontSize: 80 }}>{r.rank}</span>
                <Portrait src={p.portrait} name={p.name} colour={p.colour} size={92} border={4} shadow={false} />
                <span className="display" style={{ fontSize: 64, textTransform: 'uppercase' }}>{p.name}</span>
              </span>
              <span className="display" style={{ fontSize: 54, textAlign: 'right' }}>{r.performance}</span>
              <span className="display" style={{ fontSize: 54, textAlign: 'right' }}>{signed(r.predictions)}</span>
              <span className="display" style={{ fontSize: 54, textAlign: 'right' }}>{r.hostBonus ? `+${r.hostBonus}` : '—'}</span>
              <span className="display" style={{ fontSize: 90, textAlign: 'right' }}>{r.score}</span>
            </motion.div>
          );
        })}
      </div>
      {top.length > 0 && (
        <motion.div initial={{ scale: 2.2, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={{ ...spring.slam, delay: 0.6 + n * 0.6 }} className="display" data-testid="spec-winner" style={{ position: 'absolute', left: 0, right: 0, bottom: 50, textAlign: 'center', fontSize: 90, textTransform: 'uppercase', color: SPOT.gold, textShadow: inkOutline(5, INK, 12) }}>
          👑 {top.map((r) => person(r.pid).name).join(' & ')} {top.length > 1 ? 'win' : 'wins'} Specialist Subjects!
        </motion.div>
      )}
      {top.length > 0 && <Particles preset="gold" burstAt={(0.6 + n * 0.6) * 1000} />}
    </div>
  );
}
