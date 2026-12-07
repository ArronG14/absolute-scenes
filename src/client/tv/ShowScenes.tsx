import { motion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { brand } from '../../config/brand';
import type { RoundResult } from '../../shared/social';
import type { TvView } from '../../shared/types';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { useEventCue } from '../design/sequence';
import { play } from '../design/sound';
import { mediaUrl } from '../media/clips';
import { useServerNow, type ShowClient } from '../net/client';
import { colourOf } from './Overlays';

/** Whole-show TV scenes: welcome + Headmaster, House Rules explainer, round winners, trailer. Native, host-paced. */
const INK = '#1a1714';
const CREAM = '#f5ecd7';
const YELLOW = '#f5b700';
const stage: CSSProperties = { position: 'absolute', inset: 0, overflow: 'hidden' };

const Title = ({ children, size = 170, colour = '#fff' }: { children: React.ReactNode; size?: number; colour?: string }) => (
  <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.soft} className="display" style={{ fontSize: size, lineHeight: 0.88, textTransform: 'uppercase', color: colour, textShadow: inkOutline(Math.max(4, size / 28), INK, size / 14, 24) }}>
    {children}
  </motion.div>
);

const Card = ({ n, heading, body, delay }: { n: number; heading: string; body: string; delay: number }) => (
  <motion.div initial={{ y: 80, opacity: 0, rotate: n % 2 ? 2 : -2 }} animate={{ y: 0, opacity: 1, rotate: n % 2 ? 0.8 : -0.8 }} transition={{ ...spring.soft, delay }} style={{ flex: 1, background: CREAM, color: INK, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '20px 26px 26px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <span className="display" style={{ width: 60, height: 60, borderRadius: '50%', background: YELLOW, border: `5px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: 36, flex: 'none' }}>{n}</span>
      <span className="display" style={{ fontSize: 48, textTransform: 'uppercase', lineHeight: 0.95 }}>{heading}</span>
    </div>
    <div style={{ fontSize: 31, fontWeight: 650, lineHeight: 1.25, marginTop: 12 }}>{body}</div>
  </motion.div>
);

/** The opening trailer: the host's video when configured (from /media), otherwise a labelled placeholder. */
export function TvTrailerScene({ view, placeholder }: { view: TvView; placeholder: React.ReactNode }) {
  const { src, at } = view.social.trailer;
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (src && at && isRecent(at, view.serverNow, 5000) && ref.current) {
      ref.current.currentTime = 0;
      void ref.current.play().catch(() => undefined);
    }
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!src || failed) return <>{placeholder}</>;
  return (
    <div style={{ ...stage, background: '#000' }} data-testid="trailer-video">
      <video ref={ref} src={mediaUrl(src)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} playsInline onError={() => setFailed(true)} />
    </div>
  );
}

/** Host welcome + the permanent Headmaster tradition. */
export function TvWelcome({ view }: { view: TvView }) {
  const host = view.social.hostName;
  return (
    <div style={{ ...stage, background: '#2f4fd8', color: '#fff' }} data-testid="tv-welcome">
      <div style={{ position: 'absolute', left: 110, top: 70 }}>
        <div className="label" style={{ fontSize: 28, color: YELLOW }}>{brand.showName}</div>
        <Title size={150}>Welcome to the show!</Title>
      </div>
      <motion.div aria-hidden initial={{ y: -400, rotate: -20 }} animate={{ y: 0, rotate: 8 }} transition={{ ...spring.slam, delay: 0.6 }} style={{ position: 'absolute', right: 150, top: 60, fontSize: 230 }}>🫳</motion.div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 340 }}>
        <Title size={110} colour={YELLOW}>The Headmaster</Title>
        <div style={{ display: 'flex', gap: 40, marginTop: 40 }}>
          <Card n={1} heading="Watch the host" body={`At any moment, ${host} will silently put a hand on his head.`} delay={0.8} />
          <Card n={2} heading="Copy him" body="The moment you notice, put your hand on your head too — quietly." delay={1.1} />
          <Card n={3} heading="Last one loses" body="The last to notice gets called out on the telly (and an optional forfeit)." delay={1.4} />
        </div>
        <div className="serif" style={{ fontSize: 44, marginTop: 40 }}>It runs all night. It never uses a House Rule slot.</div>
      </div>
    </div>
  );
}

/** Game 1 only: the House Rules explainer, then the host's first rule (shown when announced). */
export function TvHouseRulesIntro({ view }: { view: TvView }) {
  const rules = view.social.rules;
  return (
    <div style={{ ...stage, background: YELLOW, color: INK }} data-testid="tv-house-rules-intro">
      <div style={{ position: 'absolute', left: 110, top: 70 }}>
        <Title size={170}>House Rules</Title>
        <div className="serif" style={{ fontSize: 50, marginTop: 10 }}>Win a round, make the law.</div>
      </div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 360, display: 'flex', gap: 40 }}>
        <Card n={1} heading="Win a round" body="Top scorer in a game proposes one House Rule. The host approves it." delay={0.4} />
        <Card n={2} heading="Three at a time" body={`Up to ${view.social.maxRules} rules are in force. When full, the winner chooses one to repeal.`} delay={0.7} />
        <Card n={3} heading="Break one?" body="RULE BREAK! You're called out on the telly. Forfeits are optional — no points change, ever." delay={1} />
      </div>
      <div style={{ position: 'absolute', left: 110, right: 110, bottom: 70 }}>
        {rules[0] ? (
          <motion.div data-testid="tv-first-rule" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: -1 }} transition={spring.pop} style={{ background: CREAM, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '14px 34px 20px' }}>
            <span className="label" style={{ fontSize: 24, color: INK }}>Rule 1 · by {rules[0].authorName}</span>
            <div className="display" style={{ fontSize: 80, textTransform: 'uppercase', lineHeight: 1 }}>{rules[0].title}</div>
            <div style={{ fontSize: 34, fontWeight: 650 }}>{rules[0].text}</div>
          </motion.div>
        ) : (
          <div className="display" style={{ fontSize: 60, textTransform: 'uppercase' }}>Nobody’s won yet — so {view.social.hostName} sets the first rule…</div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- round winners

/** The round's winner(s), by points earned in that game only. Ties spin a wheel for the House Rule. */
export function TvRoundEnd({ view, client }: { view: TvView; client: ShowClient }) {
  const r = view.social.round;
  useEventCue('roundWin', r?.at, view.serverNow, 300);
  if (!r) return null;
  if (r.stage === 'draw') return <Wheel r={r} view={view} client={client} />;
  const winners = r.winners.map((id) => r.scores.find((x) => x.id === id)!);
  const maker = r.scores.find((x) => x.id === r.ruleMaker);
  const fresh = isRecent(r.at, view.serverNow, 5000);
  const first = winners[0] ? colourOf(winners[0].colour) : { hex: '#2f4fd8', ink: '#fff' };
  return (
    <div style={{ ...stage, background: winners.length === 1 ? first.hex : '#2f4fd8', color: '#fff' }} data-testid="tv-round-end" data-stage={r.stage} data-winners={winners.map((w) => w.name).join(',')}>
      <div className="display" style={{ position: 'absolute', left: 100, top: 60, fontSize: 44, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(2.5, INK, 5) }}>{r.title} · round winner{winners.length > 1 ? 's' : ''}</div>
      {r.allZero ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300, textAlign: 'center' }} data-testid="tv-round-zero">
          <Title size={190}>Nobody scored!</Title>
          <div className="serif" style={{ fontSize: 60, marginTop: 30 }}>A round so tight, nobody got anything. No new House Rule.</div>
        </div>
      ) : (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 220, display: 'flex', justifyContent: 'center', gap: 60 }}>
          {winners.map((w, i) => {
            const c = colourOf(w.colour);
            return (
              <motion.div key={w.id} data-testid={`tv-round-winner-${w.name}`} initial={fresh ? { scale: 0, rotate: -20 } : false} animate={{ scale: 1, rotate: i % 2 ? 3 : -3 }} transition={{ ...spring.slam, delay: 0.3 + i * 0.2 }} style={{ textAlign: 'center' }}>
                <div className="display" style={{ background: c.hex, color: c.ink, border: `9px solid ${INK}`, boxShadow: `20px 20px 0 ${INK}`, padding: '6px 50px 18px', fontSize: winners.length > 1 ? 110 : 190, lineHeight: 1, textTransform: 'uppercase' }}>
                  {w.name}
                  {w.guest && <div style={{ fontSize: 34 }}>guest · bragging rights only</div>}
                </div>
                <div className="display" style={{ marginTop: 40, fontSize: 110, color: YELLOW, textShadow: inkOutline(5, INK, 10, 24) }}>{w.score} {Math.abs(w.score) === 1 ? 'pt' : 'pts'}</div>
                <div style={{ fontSize: 30, fontWeight: 800, textShadow: inkOutline(1.5, INK) }}>this round</div>
              </motion.div>
            );
          })}
        </div>
      )}
      {winners.length > 1 && r.stage === 'celebrate' && (
        <div className="display" style={{ position: 'absolute', left: 0, right: 0, bottom: 80, textAlign: 'center', fontSize: 64, textTransform: 'uppercase', textShadow: inkOutline(3, INK, 6) }}>Joint winners! Spin to see who makes the law…</div>
      )}
      {r.stage === 'rule' && maker && (
        <motion.div data-testid="tv-round-rule-maker" initial={{ y: 200 }} animate={{ y: 0 }} transition={spring.pop} className="display" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: YELLOW, color: INK, borderTop: `9px solid ${INK}`, padding: '18px 0 28px', textAlign: 'center', fontSize: 70, textTransform: 'uppercase' }}>
          ✍️ {maker.name} is writing a new House Rule…
        </motion.div>
      )}
    </div>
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
  const winner = tied[idx];
  return (
    <div style={{ ...stage, background: '#1d2340', color: '#fff' }} data-testid="tv-round-wheel" data-done={done}>
      <div className="display" style={{ position: 'absolute', left: 100, top: 60, fontSize: 90, textTransform: 'uppercase', color: YELLOW, textShadow: inkOutline(4, INK, 8) }}>Who makes the law?</div>
      <div style={{ position: 'absolute', left: 460, top: 180, width: 760, height: 760 }}>
        <motion.svg width={760} height={760} viewBox="-100 -100 200 200" initial={{ rotate: fresh ? 0 : target }} animate={{ rotate: target }} transition={{ duration: fresh ? WHEEL_SPIN_MS / 1000 : 0, ease: [0.15, 0.6, 0.15, 1] }}>
          {tied.map((w, i) => {
            const a0 = ((i * seg - 90) * Math.PI) / 180;
            const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
            const mid = (((i + 0.5) * seg - 90) * Math.PI) / 180;
            const c = colourOf(w.colour);
            return (
              <g key={w.id}>
                <path d={`M0 0 L${Math.cos(a0) * 95} ${Math.sin(a0) * 95} A95 95 0 ${seg > 180 ? 1 : 0} 1 ${Math.cos(a1) * 95} ${Math.sin(a1) * 95} Z`} fill={c.hex} stroke={INK} strokeWidth="3" />
                <text x={Math.cos(mid) * 55} y={Math.sin(mid) * 55} textAnchor="middle" dominantBaseline="middle" fontSize={n > 2 ? 11 : 14} fontWeight="900" fill={c.ink} transform={`rotate(${(i + 0.5) * seg} ${Math.cos(mid) * 55} ${Math.sin(mid) * 55})`}>
                  {w.name.toUpperCase()}
                </text>
              </g>
            );
          })}
          <circle r="12" fill={CREAM} stroke={INK} strokeWidth="3" />
        </motion.svg>
        <svg width={80} height={90} viewBox="0 0 80 90" style={{ position: 'absolute', left: 340, top: -40 }} aria-hidden>
          <path d="M40 88 L8 8 L72 8 Z" fill={YELLOW} stroke={INK} strokeWidth="6" />
        </svg>
      </div>
      {done && winner && (
        <motion.div data-testid="tv-wheel-winner" initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.slam} className="display" style={{ position: 'absolute', right: 80, top: 420, width: 520, textAlign: 'center', fontSize: 90, lineHeight: 0.95, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(5, INK, 10, 24) }}>
          {winner.name}
          <div style={{ fontSize: 50, color: YELLOW }}>makes the law!</div>
        </motion.div>
      )}
    </div>
  );
}
