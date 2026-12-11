/**
 * Round end (Phase 2 §4.8): ROUND COMPLETE / THE RESULTS ARE IN hold with a
 * suspense loop → (host: Reveal Round Winner) → automatic build-up, portrait,
 * name, colour and ROUND points only, confetti and victory music → tie raffle
 * → House Rule privilege. Never the overall standings. Replays re-run the
 * visual only (keyed by the replay timestamp).
 */
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { RoundResult } from '../../shared/social';
import type { TvView } from '../../shared/types';
import { playCue } from '../audio/showAudio';
import { Particles } from '../components/Particles';
import { Portrait, colourOfId } from '../components/Portrait';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { useEventCue } from '../design/sequence';
import { play } from '../design/sound';
import { useServerNow, type ShowClient } from '../net/client';
import { useShowCue } from './AudioDirector';
import { Big, CREAM, GOLD, INK, NamePlate, PINK, Spotlights, Stamp, Sunburst, YELLOW, full } from './kit';

export function TvRoundEnd({ view, client }: { view: TvView; client: ShowClient }) {
  const r = view.social.round;
  if (!r) return null;
  if (r.stage === 'holding') return <Holding r={r} view={view} />;
  if (r.stage === 'draw') return <Wheel r={r} view={view} client={client} />;
  return <Celebrate r={r} view={view} client={client} />;
}

function Holding({ r, view }: { r: RoundResult; view: TvView }) {
  useShowCue('slam', r.at, view.serverNow);
  return (
    <div style={{ ...full, background: '#120d1c' }} data-testid="tv-round-end" data-stage="holding">
      <Spotlights count={4} />
      <motion.div animate={{ opacity: [0.25, 0.5, 0.25] }} transition={{ duration: 2, repeat: Infinity }} style={{ ...full, background: 'radial-gradient(circle at 50% 55%, rgba(247,205,104,0.35), transparent 55%)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 90, textAlign: 'center' }}>
        <div className="display" style={{ fontSize: 56, color: CREAM, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{r.title}</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 230, display: 'flex', justifyContent: 'center' }}>
        <Stamp size={210} colour={YELLOW} rotate={-6} testid="tv-round-complete">Round complete</Stamp>
      </div>
      <motion.div initial={{ y: 300, rotate: 8 }} animate={{ y: [0, -14, 0], rotate: -3 }} transition={{ y: { duration: 2, repeat: Infinity }, rotate: spring.soft }} style={{ position: 'absolute', left: 760, top: 560, width: 400, height: 250, background: '#f7cd68', border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 0, borderLeft: '196px solid transparent', borderRight: '196px solid transparent', borderTop: `130px solid #e3b54c` }} />
        <div style={{ position: 'absolute', left: 170, top: 100, width: 60, height: 60, borderRadius: '50%', background: '#b3172b', border: `5px solid ${INK}` }} />
      </motion.div>
      <motion.div animate={{ opacity: [0.6, 1, 0.6] }} transition={{ duration: 1, repeat: Infinity }} className="serif" style={{ position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', fontSize: 70, color: CREAM }}>
        The results are in…
      </motion.div>
    </div>
  );
}

function Celebrate({ r, view, client }: { r: RoundResult; view: TvView; client: ShowClient }) {
  const at = Math.max(r.revealAt ?? r.at, view.production.roundReplayAt ?? 0);
  const fresh = isRecent(at, view.serverNow, 9000);
  const now = useServerNow(client, 200);
  const t = (now - at) / 1000;
  const build = fresh && t < 2.2;
  useShowCue('drumrollShort', at, view.serverNow);
  useShowCue(r.allZero ? 'sadTrombone' : 'applauseHuge', at, view.serverNow, 2200);
  useShowCue(r.allZero ? null : 'confettiPop', at, view.serverNow, 2200);
  const winners = r.winners.map((id) => r.scores.find((x) => x.id === id)!).filter(Boolean);
  const portraitOf = (id: string) => view.contestants.find((c) => c.id === id)?.portrait ?? null;
  const first = winners[0] ? colourOfId(winners[0].colour) : { hex: '#2f4fd8', ink: '#fff' };
  if (build)
    return (
      <div key={`b-${at}`} style={{ ...full, background: '#07081a' }} data-testid="tv-round-end" data-stage="build">
        <Spotlights count={6} colour="rgba(255,240,200,0.25)" sweep={30} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 380 }}>
          <Big size={90} colour={CREAM} from="rise">The winner of {r.title}…</Big>
        </div>
      </div>
    );
  return (
    <div key={`c-${at}`} style={{ ...full, background: r.allZero ? '#5b6170' : winners.length === 1 ? first.hex : '#2f4fd8' }} data-testid="tv-round-end" data-stage={r.stage} data-winners={winners.map((w) => w.name).join(',')}>
      <Sunburst colour="rgba(255,255,255,0.16)" speed={25} />
      {!r.allZero && <Particles preset="cannons" />}
      {!r.allZero && <Particles preset="confetti" intensity={0.6} />}
      <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 50, textAlign: 'center', fontSize: 50, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(3, INK, 6) }}>
        {r.title} · round winner{winners.length > 1 ? 's' : ''}
      </div>
      {r.allZero ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center' }} data-testid="tv-round-zero">
          <Big size={200}>Nobody scored!</Big>
          <div className="serif" style={{ fontSize: 60, marginTop: 40, color: '#fff' }}>A round so tight, nobody got anything. No new House Rule.</div>
          <motion.div animate={{ rotate: [-10, 10, -10] }} transition={{ duration: 1.2, repeat: Infinity }} style={{ fontSize: 160, marginTop: 20 }}>🦗</motion.div>
        </div>
      ) : (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 170, display: 'flex', justifyContent: 'center', gap: 80 }}>
          {winners.map((w, i) => {
            const size = winners.length > 1 ? 360 : 470;
            return (
              <motion.div key={w.id} data-testid={`tv-round-winner-${w.name}`} initial={fresh ? { scale: 0, rotate: -25 } : false} animate={{ scale: 1, rotate: i % 2 ? 2 : -2 }} transition={{ ...spring.slam, delay: 0.1 + i * 0.2 }} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
                <div style={{ position: 'relative', padding: 16, borderRadius: '50%', background: GOLD, border: `9px solid ${INK}`, boxShadow: `20px 20px 0 ${INK}` }}>
                  <Portrait src={w.guest ? null : portraitOf(w.id)} name={w.name} colour={w.colour} size={size} border={8} shadow={false} />
                  <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: -18 }} transition={{ ...spring.pop, delay: 0.8 }} style={{ position: 'absolute', left: -50, top: -30, fontSize: size * 0.3 }}>👑</motion.div>
                </div>
                <NamePlate name={w.name} colour={w.colour} size={winners.length > 1 ? 80 : 120} delay={0.4} />
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring.pop, delay: 0.7 }} className="display" style={{ fontSize: winners.length > 1 ? 80 : 110, color: YELLOW, textShadow: inkOutline(5, INK, 10, 24) }}>
                  {w.score} {Math.abs(w.score) === 1 ? 'pt' : 'pts'} <span style={{ fontSize: '0.45em', color: '#fff' }}>this round</span>
                </motion.div>
                {w.guest && <div style={{ fontSize: 30, fontWeight: 800, color: '#fff', textShadow: inkOutline(1.5, INK) }}>guest · bragging rights only</div>}
              </motion.div>
            );
          })}
        </div>
      )}
      {winners.length > 1 && r.stage === 'celebrate' && r.ruleMaker && (
        <div className="display" style={{ position: 'absolute', left: 0, right: 0, bottom: 40, textAlign: 'center', fontSize: 60, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(3, INK, 6) }}>Joint winners! Who makes the law…?</div>
      )}
      {r.stage === 'rule' && r.ruleMaker && <RuleMakerBanner r={r} />}
    </div>
  );
}

function RuleMakerBanner({ r }: { r: RoundResult }) {
  const maker = r.scores.find((x) => x.id === r.ruleMaker);
  if (!maker) return null;
  return (
    <motion.div data-testid="tv-round-rule-maker" initial={{ y: 220 }} animate={{ y: 0 }} transition={spring.pop} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: '#4b1d7a', borderTop: `9px solid ${INK}`, padding: '18px 0 26px', textAlign: 'center', zIndex: 20 }}>
      <span className="display" style={{ fontSize: 66, textTransform: 'uppercase', color: GOLD, textShadow: inkOutline(3, INK, 6) }}>
        <motion.span animate={{ rotate: [-12, 12, -12] }} transition={{ duration: 0.8, repeat: Infinity }} style={{ display: 'inline-block' }}>🪶</motion.span> {maker.name} is writing a new House Rule…
      </span>
    </motion.div>
  );
}

const WHEEL_SPIN_MS = 4200;

function Wheel({ r, view, client }: { r: RoundResult; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 50);
  const tied = r.winners.map((id) => r.scores.find((x) => x.id === id)!);
  const n = tied.length;
  const idx = Math.max(0, tied.findIndex((x) => x.id === r.ruleMaker));
  const seg = 360 / n;
  // Lands with the drawn winner (saved on the server) under the pointer at the top.
  const target = 360 * 6 + (360 - (idx * seg + seg / 2));
  const fresh = isRecent(r.drawAt, view.serverNow, WHEEL_SPIN_MS + 1500);
  const elapsed = r.drawAt ? now - r.drawAt : Infinity;
  const done = !fresh || elapsed >= WHEEL_SPIN_MS;
  const ticks = useRef(0);
  useEffect(() => {
    if (!fresh || done) return;
    const k = Math.floor(elapsed / 180);
    if (k !== ticks.current) {
      ticks.current = k;
      play('wheelTick');
    }
  }, [elapsed, fresh, done]);
  useEventCue('wheelStop', r.drawAt, view.serverNow, WHEEL_SPIN_MS);
  useEffect(() => {
    if (done && fresh) playCue('applause');
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const winner = tied[idx];
  return (
    <div style={{ ...full, background: '#1d2340' }} data-testid="tv-round-wheel" data-done={done}>
      <Sunburst colour="rgba(247,205,104,0.08)" speed={20} />
      <div className="display" style={{ position: 'absolute', left: 100, top: 60, fontSize: 96, textTransform: 'uppercase', color: YELLOW, textShadow: inkOutline(4, INK, 8) }}>Who makes the law?</div>
      <div style={{ position: 'absolute', left: 300, top: 190, width: 780, height: 780 }}>
        <motion.svg width={780} height={780} viewBox="-100 -100 200 200" initial={{ rotate: fresh ? 0 : target }} animate={{ rotate: target }} transition={{ duration: fresh ? WHEEL_SPIN_MS / 1000 : 0, ease: [0.15, 0.6, 0.15, 1] }}>
          <circle r="98" fill={INK} />
          {tied.map((w, i) => {
            const a0 = ((i * seg - 90) * Math.PI) / 180;
            const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
            const mid = (((i + 0.5) * seg - 90) * Math.PI) / 180;
            const c = colourOfId(w.colour);
            return (
              <g key={w.id}>
                <path d={`M0 0 L${Math.cos(a0) * 93} ${Math.sin(a0) * 93} A93 93 0 ${seg > 180 ? 1 : 0} 1 ${Math.cos(a1) * 93} ${Math.sin(a1) * 93} Z`} fill={c.hex} stroke={INK} strokeWidth="3" />
                <text x={Math.cos(mid) * 55} y={Math.sin(mid) * 55} textAnchor="middle" dominantBaseline="middle" fontSize={n > 2 ? 11 : 14} fontWeight="900" fill={c.ink} transform={`rotate(${(i + 0.5) * seg} ${Math.cos(mid) * 55} ${Math.sin(mid) * 55})`}>
                  {w.name.toUpperCase()}
                </text>
              </g>
            );
          })}
          {Array.from({ length: 24 }, (_, i) => (
            <circle key={i} cx={Math.cos((i / 24) * Math.PI * 2) * 96} cy={Math.sin((i / 24) * Math.PI * 2) * 96} r="2.2" fill={GOLD} />
          ))}
          <circle r="13" fill={GOLD} stroke={INK} strokeWidth="3" />
        </motion.svg>
        <svg width={90} height={100} viewBox="0 0 80 90" style={{ position: 'absolute', left: 345, top: -45 }} aria-hidden>
          <path d="M40 88 L8 8 L72 8 Z" fill={PINK} stroke={INK} strokeWidth="6" />
        </svg>
      </div>
      {done && winner && (
        <motion.div data-testid="tv-wheel-winner" initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.slam} style={{ position: 'absolute', right: 90, top: 300, width: 640, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
          <Portrait src={view.contestants.find((c) => c.id === winner.id)?.portrait ?? null} name={winner.name} colour={winner.colour} size={260} />
          <div className="display" style={{ fontSize: 96, lineHeight: 0.95, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(5, INK, 10, 24), textAlign: 'center' }}>
            {winner.name}
            <div style={{ fontSize: 56, color: YELLOW }}>makes the law!</div>
          </div>
        </motion.div>
      )}
      {done && fresh && <Particles preset="cannons" />}
    </div>
  );
}
