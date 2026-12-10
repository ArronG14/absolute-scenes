/**
 * Phase 3 — The Chaos Expansion on the TV (docs/14-phase-3.md):
 *   - TvWheel: the Wheel of Chaos scene (phones spin; results stay sealed);
 *   - Accusation: report → AWAITING THE HEADMASTER'S VERDICT → GUILTY /
 *     NOT GUILTY (Contempt of Quiz / Bounty Blunder / Bounty claimed);
 *   - BountyPoster + BountyTutorial (first bounty only, real amounts);
 *   - PowerTutorial (first discovery of each power; never says who got it);
 *   - PowerActivated (Partners, Silence, Above the Law trigger, Snitches, Framed);
 *   - ChaosBanners: the active bounty and timed powers, top-right, over play.
 * Same broadcast language as the rest of the show: cream/ink, hard shadows,
 * glossy objects, demo-style mock phones. Animation runs from mount (each
 * overlay is keyed by id), so reconnects show the settled state.
 */
import { motion } from 'motion/react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { POWERS, POWER_KINDS, WHEEL_POWERS, wheelSlices, type EffectView, type PowerKind } from '../../shared/chaos';
import type { TvView } from '../../shared/types';
import { playCue } from '../audio/showAudio';
import { Glossy3D } from '../components/Glossy3D';
import { Particles } from '../components/Particles';
import { Portrait } from '../components/Portrait';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { useServerNow, type ShowClient } from '../net/client';
import { Big, CREAM, GOLD, INK, MINT, NAVY, NamePlate, PURPLE, RED, Stamp, Stripes, Sunburst, YELLOW, full } from './kit';

/* eslint-disable @typescript-eslint/no-explicit-any */
type D = Record<string, any>;

/** Seconds since this component mounted (drives self-running demo beats). */
function useClock(step = 100) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const id = setInterval(() => setT((performance.now() - t0) / 1000), step);
    return () => clearInterval(id);
  }, [step]);
  return t;
}

const card: CSSProperties = { background: CREAM, color: INK, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, borderRadius: 24, padding: '28px 40px' };

function MockPhone({ children, colour = '#fff0ee', rotate = -4, style }: { children: ReactNode; colour?: string; rotate?: number; style?: CSSProperties }) {
  return (
    <motion.div initial={{ y: 120, opacity: 0, rotate: rotate - 6 }} animate={{ y: 0, opacity: 1, rotate }} transition={spring.pop} style={{ width: 300, height: 560, borderRadius: 46, background: INK, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${GOLD}`, padding: 18, position: 'relative', ...style }}>
      <div style={{ background: colour, borderRadius: 30, height: '100%', padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14, overflow: 'hidden' }}>{children}</div>
    </motion.div>
  );
}

const Tap = ({ delay = 0.5, x = 150, y = 330 }: { delay?: number; x?: number; y?: number }) => (
  <motion.div aria-hidden initial={{ x: x + 80, y: y + 120, opacity: 0 }} animate={{ x, y, opacity: [0, 1, 1, 0] }} transition={{ duration: 1.5, delay }} style={{ position: 'absolute', left: 0, top: 0, fontSize: 76, zIndex: 3 }}>
    👆
  </motion.div>
);

const PhoneButton = ({ children, bg = '#14214a', fg = GOLD, press = 1.1 }: { children: ReactNode; bg?: string; fg?: string; press?: number }) => (
  <motion.div animate={{ scale: [1, 1, 0.9, 1] }} transition={{ duration: 1.2, times: [0, 0.55, 0.7, 1], delay: press - 0.6 }} style={{ background: bg, color: fg, borderRadius: 16, padding: '16px 12px', textAlign: 'center', fontWeight: 900, fontSize: 24, lineHeight: 1.1, border: `3px solid ${INK}` }}>
    {children}
  </motion.div>
);

// ================================================================= the Wheel of Chaos (scene)

const POWER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
/** Segment colours by POWER_KINDS position (each power keeps its colour whatever the enabled pool). */
const SEG_COLOURS = ['#e8513a', '#2f4fd8', '#f5b700', '#36c28a', '#f78fb3', '#ff8a1f', '#7e2f7a'];

export function Wheel({ size, spinning, still = 0, duration = 1.6 }: { size: number; spinning: boolean; still?: number; duration?: number }) {
  const r = size / 2;
  // Slices in proportion to the real odds (WHEEL_ODDS): Executive Order's is the thin one.
  const slices = wheelSlices();
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <motion.svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden
        animate={spinning ? { rotate: 360 } : { rotate: still }}
        transition={spinning ? { duration: 2.4, repeat: Infinity, ease: 'linear' } : { duration, ease: [0.12, 0.62, 0.16, 1] }}
        style={{ filter: `drop-shadow(18px 22px 0 ${INK})` }}
      >
        <circle cx={r} cy={r} r={r - 4} fill={INK} />
        {slices.map(({ kind: k, start, size: frac }) => {
          const a0 = start * Math.PI * 2 - Math.PI / 2;
          const a1 = (start + frac) * Math.PI * 2 - Math.PI / 2;
          const R = r - 16;
          const path = `M ${r} ${r} L ${r + Math.cos(a0) * R} ${r + Math.sin(a0) * R} A ${R} ${R} 0 0 1 ${r + Math.cos(a1) * R} ${r + Math.sin(a1) * R} Z`;
          const am = (a0 + a1) / 2;
          // A thin (rare) slice carries a smaller emoji further out, where the slice is widest.
          const thin = frac < 0.1;
          const at = R * (thin ? 0.8 : 0.66);
          const fs = size * (thin ? 0.055 : 0.09);
          return (
            <g key={k}>
              <path d={path} fill={SEG_COLOURS[POWER_KINDS.indexOf(k)]} stroke={INK} strokeWidth={thin ? 4 : 6} />
              <text x={r + Math.cos(am) * at} y={r + Math.sin(am) * at + fs * 0.33} fontSize={fs} textAnchor="middle">{POWERS[k].emoji}</text>
            </g>
          );
        })}
      </motion.svg>
      {/* the hub stays upright while the wheel turns */}
      <svg aria-hidden width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: 'absolute', inset: 0 }}>
        <circle cx={r} cy={r} r={size * 0.13} fill={CREAM} stroke={INK} strokeWidth={8} />
        <text x={r} y={r + size * 0.035} fontSize={size * 0.1} textAnchor="middle" fontWeight={900} fill={INK}>?</text>
      </svg>
      {/* pointer */}
      <div aria-hidden style={{ position: 'absolute', left: r - 34, top: -26, width: 0, height: 0, borderLeft: '34px solid transparent', borderRight: '34px solid transparent', borderTop: `70px solid ${INK}` }} />
      <div aria-hidden style={{ position: 'absolute', left: r - 24, top: -18, width: 0, height: 0, borderLeft: '24px solid transparent', borderRight: '24px solid transparent', borderTop: `50px solid ${YELLOW}` }} />
    </div>
  );
}

/**
 * Director's Cut wheel scene. The TV wheel is a shared piece of theatre: it never lands on, lists or hints at
 * anyone's actual power. First wheel: an explainer (5 beats) → the enabled powers' demos (host-paced) → spins.
 * Later wheels open straight onto the spins. Statuses are public (Ready / Spinning / Sealed), prizes never.
 */
export function TvWheel({ view }: { view: TvView }) {
  const w = view.social.chaos?.wheel;
  const t = useClock(200);
  useEffect(() => {
    if (w && isRecent(w.at, view.serverNow, 3000)) playCue(w.stage === 'done' ? 'lockIn' : w.stage === 'spinning' ? 'drumrollShort' : 'gameTitle', { duck: true });
  }, [w?.stage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (w?.stage === 'spinning' && w.spun.length) playCue('wheelTick', { duck: true });
  }, [w?.spun.length]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return null;
  if (w.stage === 'demos') {
    const i = Math.min(WHEEL_POWERS.length - 1, w.demo ?? 0);
    return <PowerTutorial key={i} d={{ power: WHEEL_POWERS[i], index: i }} />;
  }
  const contestants = view.contestants;
  const beat = Math.min(4, Math.floor(t / 4.5));
  const now = Date.now();
  const intro = w.stage === 'intro';
  return (
    <div style={{ ...full, background: '#1b0f2e' }} data-testid="tv-wheel" data-stage={w.stage}>
      <Sunburst colour="rgba(247,205,104,0.09)" speed={w.stage === 'spinning' ? 12 : 50} />
      <Particles preset="gold" intensity={w.stage === 'done' ? 1 : 0.5} />
      <div style={{ position: 'absolute', left: 90, top: 70 }}>
        <motion.div initial={{ x: -400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring.soft} className="display" style={{ fontSize: 40, letterSpacing: '0.3em', color: GOLD }}>{intro ? 'HOW IT WORKS' : 'BEFORE THE ROUND…'}</motion.div>
        <Big size={150} colour={YELLOW} style={{ textAlign: 'left' }} testid="tv-wheel-title">The Wheel of Chaos</Big>
      </div>
      <div style={{ position: 'absolute', right: 140, top: 210 }}>
        {/* Neutral theatre: spins while phones spin, settles on a fixed decorative angle (never a result). */}
        <Wheel size={620} spinning={w.stage === 'spinning'} still={w.stage === 'done' ? 1440 + 77 : 0} />
      </div>
      <div style={{ position: 'absolute', left: 90, top: 360, width: 900 }}>
        {intro && (
          <motion.div key={beat} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.pop} style={{ ...card, transform: 'rotate(-1deg)' }} data-testid="tv-wheel-explainer" data-beat={beat}>
            {beat === 0 && <WheelBeat emoji="📱" title="A new power every round" text="Before every round, everyone spins the wheel on their own phone." />}
            {beat === 1 && <WheelBeat emoji="🤫" title="Totally private" text="Only you see what you won. Nobody knows what anyone else is holding." />}
            {beat === 2 && <WheelBeat emoji="🎁" title="Collect and save" text="Duplicates allowed. Unused powers carry on all night." />}
            {beat === 3 && <WheelBeat emoji="⚡" title="Each one works once" text="Every power has its own moment — use it when it hurts most." />}
            {beat === 4 && <WheelBeat emoji={`${WHEEL_POWERS.length}\uFE0F\u20E3`} title={`${POWER_WORDS[WHEEL_POWERS.length] ?? WHEEL_POWERS.length} powers`} text="Here they are…" />}
          </motion.div>
        )}
        {!intro && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
            {contestants.map((c, i) => {
              const at = w.spunAt?.[c.id];
              const spinning = !!at && now - at < 4500;
              const sealed = !!at && !spinning;
              const label = sealed || w.stage === 'done' ? '✉ SEALED' : spinning ? 'Spinning…' : 'Ready';
              return (
                <motion.div key={c.id} initial={{ x: -300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: i * 0.12 }} style={{ display: 'flex', alignItems: 'center', gap: 26 }} data-testid={`tv-wheel-seat-${c.id}`} data-spun={at ? 'yes' : 'no'} data-status={label}>
                  <Portrait src={c.portrait} name={c.name} colour={c.colour} size={130} />
                  <NamePlate name={c.name} colour={c.colour} size={64} delay={0} />
                  <motion.div key={label} initial={{ scale: 0, rotate: -30 }} animate={spinning ? { scale: 1, rotate: [-3, 3, -3] } : { scale: 1, rotate: sealed ? -6 : 0 }} transition={spinning ? { duration: 0.4, repeat: Infinity } : spring.pop} className="display" style={{ fontSize: 44, padding: '6px 22px 10px', border: `6px solid ${INK}`, background: sealed || w.stage === 'done' ? GOLD : spinning ? RED : CREAM, color: spinning ? '#fff' : INK, boxShadow: `8px 8px 0 ${INK}` }}>
                    {label}
                  </motion.div>
                </motion.div>
              );
            })}
            {w.stage === 'spinning' && <div className="serif" style={{ fontSize: 44, color: CREAM }}>Spin on your phone — keep your prize to yourself.</div>}
          </div>
        )}
      </div>
      {w.stage === 'done' && (
        <motion.div initial={{ scale: 3, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -4 }} transition={spring.slam} data-testid="tv-powers-sealed" style={{ position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center' }}>
          <span className="display" style={{ fontSize: 150, color: INK, background: GOLD, border: `10px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '0 50px 14px' }}>POWERS SEALED</span>
        </motion.div>
      )}
    </div>
  );
}

const WheelBeat = ({ emoji, title, text }: { emoji: string; title: string; text: string }) => (
  <div style={{ display: 'flex', gap: 30, alignItems: 'center' }}>
    <div style={{ fontSize: 120 }}>{emoji}</div>
    <div>
      <div className="display" style={{ fontSize: 70, lineHeight: 0.95, textTransform: 'uppercase' }}>{title}</div>
      <div className="serif" style={{ fontSize: 40, lineHeight: 1.2, marginTop: 10 }}>{text}</div>
    </div>
  </div>
);

// ================================================================= accusations and verdicts

export function Accusation({ d, settled = false }: { d: D; settled?: boolean }) {
  const v = d.verdict as 'guilty' | 'notGuilty' | null;
  const bounty = d.kind === 'bounty';
  useEffect(() => {
    if (v) {
      playCue('gavel', { duck: true });
      setTimeout(() => playCue(v === 'guilty' ? 'verdictStands' : 'sadTrombone'), 500);
    }
  }, [v]);
  const bg = v === 'guilty' ? RED : v === 'notGuilty' ? '#3a3f4a' : '#6e0f12';
  return (
    <div style={{ ...full, background: bg }} data-testid="ov-accusation" data-verdict={v ?? 'pending'}>
      {!v && <motion.div animate={{ opacity: [0, 0.3, 0] }} transition={{ duration: 1.1, repeat: Infinity }} style={{ ...full, background: 'radial-gradient(circle, #ff8a7a, transparent 70%)' }} />}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 70, borderBottom: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={bounty ? GOLD : YELLOW} b={INK} animate={!v} /></div>
      {!v && (
        <>
          <div style={{ position: 'absolute', left: 30, top: 90 }}><Glossy3D kind="siren" size={260} spin={0.5} /></div>
          <div style={{ position: 'absolute', right: 30, top: 90 }}><Glossy3D kind="siren" size={260} spin={-0.5} /></div>
        </>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 96 }}>
        <Big size={130} colour={bounty ? GOLD : '#fff'}>{bounty ? 'Bounty claim!' : 'Rule break reported!'}</Big>
      </div>
      {/* reporter → accused */}
      <div style={{ position: 'absolute', left: 120, right: 120, top: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 50 }}>
        <motion.div initial={{ x: -300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring.soft} style={{ textAlign: 'center' }}>
          <div className="label" style={{ fontSize: 26, color: CREAM, marginBottom: 8 }}>{d.channel === 'verbal' ? 'Caught by' : 'Reported by'}</div>
          <Portrait src={d.reporter.portrait} name={d.reporter.name} colour={d.reporter.colour} size={180} />
          <div style={{ marginTop: -10 }}><NamePlate name={d.reporter.name} colour={d.reporter.colour} size={46} delay={0.2} testid="ov-reporter" /></div>
        </motion.div>
        <motion.div animate={settled ? { x: 0 } : { x: [0, 18, 0] }} transition={settled ? { duration: 0.3 } : { duration: 0.8, repeat: Infinity }} className="display" style={{ fontSize: 120, color: CREAM }}>👉</motion.div>
        <motion.div initial={{ scale: 0, rotate: -10 }} animate={{ scale: 1, rotate: -3 }} transition={{ ...spring.pop, delay: 0.2 }} style={{ textAlign: 'center' }}>
          <Portrait src={d.accused.portrait} name={d.accused.name} colour={d.accused.colour} size={250} shape="mugshot" />
          <div style={{ marginTop: -12, position: 'relative' }}><NamePlate name={d.accused.name} colour={d.accused.colour} size={60} delay={0.3} testid="ov-accused" /></div>
        </motion.div>
        <motion.div initial={{ x: 300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.4 }} style={{ ...card, maxWidth: 560, transform: 'rotate(1.5deg)' }}>
          <div className="label" style={{ fontSize: 24, color: RED }}>Alleged offence</div>
          <div className="display" style={{ fontSize: d.ruleTitle.length > 20 ? 56 : 70, lineHeight: 0.95, textTransform: 'uppercase' }}>{d.ruleTitle}</div>
          {bounty && <div className="display" style={{ fontSize: 40, color: '#8a6212', marginTop: 10 }}>🎯 Bounty: {d.reward} pts</div>}
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 70, display: 'flex', justifyContent: 'center' }}>
        {!v ? (
          <motion.div animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 1.6, repeat: Infinity }} className="display" data-testid="ov-awaiting-verdict" style={{ fontSize: 84, color: YELLOW, textShadow: inkOutline(5, INK, 10, 16), textTransform: 'uppercase' }}>
            Awaiting the Host’s verdict
          </motion.div>
        ) : (
          <motion.div initial={{ scale: 3, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -4 }} transition={spring.slam} style={{ display: 'flex', alignItems: 'center', gap: 40 }} data-testid="ov-verdict">
            <div style={{ fontSize: 120 }}>🔨</div>
            <div className="display" style={{ fontSize: 120, lineHeight: 0.9, padding: '14px 40px 22px', border: `12px solid ${INK}`, background: v === 'guilty' ? YELLOW : CREAM, color: INK, boxShadow: `16px 16px 0 ${INK}`, textTransform: 'uppercase' }}>
              {v === 'guilty' ? 'Guilty!' : 'Not guilty!'}
            </div>
            <div className="display" style={{ fontSize: 60, lineHeight: 1.05, color: '#fff', textShadow: inkOutline(4, INK, 6, 12), maxWidth: 680 }}>
              {/* headline, then "amount → name" on its own line; a name never splits */}
              <div>{v === 'guilty' ? (bounty ? 'Bounty claimed!' : 'Certified Grass 🌱') : bounty ? 'Bounty Blunder' : 'Wasting police time!'}</div>
              <div style={{ whiteSpace: 'nowrap' }}>
                {d.practice ? 'Practice — nothing counts' : `${d.amount >= 0 ? `+${d.amount}` : `−${Math.abs(d.amount)}`} to ${d.reporter.name}`}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

// ================================================================= the Host's Bounty

export function BountyPoster({ d }: { d: D }) {
  return (
    <div style={{ ...full, background: '#6b4423' }} data-testid="ov-bounty">
      <div aria-hidden style={{ ...full, opacity: 0.25, backgroundImage: 'repeating-linear-gradient(90deg, rgba(0,0,0,0.3) 0 3px, transparent 3px 80px)' }} />
      <Particles preset="embers" intensity={0.6} />
      <motion.div initial={{ y: -900, rotate: -8 }} animate={{ y: 0, rotate: -2 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }} style={{ position: 'absolute', left: 960 - 430, top: 40, width: 860, height: 1000, background: '#f1dfb4', border: `10px solid ${INK}`, boxShadow: `24px 24px 0 ${INK}`, padding: '28px 40px', textAlign: 'center' }}>
        <div aria-hidden style={{ position: 'absolute', left: 405, top: -24, width: 46, height: 46, borderRadius: '50%', background: RED, border: `5px solid ${INK}` }} />
        <div style={{ fontFamily: 'Georgia, serif', fontWeight: 900, fontSize: 150, lineHeight: 1, color: '#3b2312', letterSpacing: '0.04em' }}>WANTED</div>
        <div style={{ fontFamily: 'Georgia, serif', fontSize: 40, color: '#3b2312', marginTop: -4 }}>by order of the Host</div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
          <div style={{ padding: 12, background: '#3b2312', border: `6px solid ${INK}` }}>
            <Portrait src={d.target.portrait} name={d.target.name} colour={d.target.colour} size={380} shape="square" border={6} shadow={false} style={{ filter: 'sepia(0.45) contrast(1.05)' }} />
          </div>
        </div>
        <div className="display" style={{ fontSize: 96, lineHeight: 1, textTransform: 'uppercase', color: '#3b2312', marginTop: 16 }} data-testid="ov-bounty-name">{d.target.name}</div>
        <div style={{ fontFamily: 'Georgia, serif', fontSize: 34, color: '#3b2312' }}>for crimes against the House Rules</div>
        <motion.div initial={{ scale: 2.4, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} transition={{ ...spring.slam, delay: 0.9 }} className="display" data-testid="ov-bounty-reward" style={{ display: 'inline-block', marginTop: 16, fontSize: 110, color: RED, border: `10px solid ${RED}`, padding: '0 30px 8px', background: 'rgba(241,223,180,0.9)' }}>
          REWARD {d.reward} PTS
        </motion.div>
      </motion.div>
    </div>
  );
}

/** First bounty of the night: how it works, with the real amounts. Plays its beats, then holds for the host. */
export function BountyTutorial({ d }: { d: D }) {
  const t = useClock();
  const beat = t < 4 ? 0 : t < 8.5 ? 1 : t < 13 ? 2 : 3;
  return (
    <div style={{ ...full, background: '#2a1708' }} data-testid="ov-bounty-tutorial" data-beat={beat}>
      <Particles preset="embers" intensity={0.4} />
      <div style={{ position: 'absolute', left: 80, top: 60 }}>
        <div className="display" style={{ fontSize: 34, letterSpacing: '0.3em', color: GOLD }}>HOW IT WORKS</div>
        <div className="display" style={{ fontSize: 96, color: '#f1dfb4', textTransform: 'uppercase', lineHeight: 0.95 }}>The Host’s Bounty</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 70 }}>
        {beat === 0 && (
          <motion.div key="b0" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.pop} style={{ ...card, maxWidth: 1250 }}>
            <WheelBeat emoji="🎯" title={`Catch ${d.target.name} breaking a rule`} text={`Spot ${d.target.name} breaking a House Rule — a bounty claim is worth more than a normal report.`} />
          </motion.div>
        )}
        {beat === 1 && (
          <>
            <MockPhone>
              <div className="display" style={{ fontSize: 28, textTransform: 'uppercase' }}>🎯 Claim bounty</div>
              <div style={{ fontWeight: 800, fontSize: 20 }}>{d.target.name} broke…</div>
              <PhoneButton bg={CREAM} fg={INK} press={1.2}>LEFT HAND ONLY</PhoneButton>
              <PhoneButton bg={RED} fg="#fff" press={2.2}>Send to the Host</PhoneButton>
              <Tap delay={0.9} />
            </MockPhone>
            <motion.div key="b1" initial={{ x: 200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring.soft} style={{ ...card, maxWidth: 760 }}>
              <div className="display" style={{ fontSize: 64, lineHeight: 1, textTransform: 'uppercase' }}>Tap 🎯 Claim on your phone</div>
              <div className="serif" style={{ fontSize: 38, marginTop: 12 }}>Pick the rule you saw them break. The TV sounds the alarm.</div>
            </motion.div>
          </>
        )}
        {beat === 2 && (
          <motion.div key="b2" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} style={{ ...card, display: 'flex', alignItems: 'center', gap: 40 }}>
            <div style={{ fontSize: 140 }}>🔨</div>
            <div className="display" style={{ fontSize: 76, lineHeight: 1, textTransform: 'uppercase' }}>
              The Host decides
              <div style={{ color: RED }}>Guilty or not guilty</div>
            </div>
          </motion.div>
        )}
        {beat === 3 && (
          <div style={{ display: 'flex', gap: 50 }} data-testid="ov-bounty-tutorial-stakes">
            <motion.div key="g" initial={{ y: 80, opacity: 0, rotate: -6 }} animate={{ y: 0, opacity: 1, rotate: -3 }} transition={spring.pop} style={{ ...card, background: '#d7f5e6', textAlign: 'center', width: 640 }}>
              <div className="display" style={{ fontSize: 58, textTransform: 'uppercase' }}>Guilty</div>
              <div className="display" style={{ fontSize: 140, color: '#0f7a4a', lineHeight: 1 }}>+{d.reward}</div>
              <div className="serif" style={{ fontSize: 34 }}>points to you — bounty gone</div>
            </motion.div>
            <motion.div key="n" initial={{ y: 80, opacity: 0, rotate: 6 }} animate={{ y: 0, opacity: 1, rotate: 3 }} transition={{ ...spring.pop, delay: 0.25 }} style={{ ...card, background: '#ffe1dc', textAlign: 'center', width: 640 }}>
              <div className="display" style={{ fontSize: 58, textTransform: 'uppercase' }}>Not guilty</div>
              <div className="display" style={{ fontSize: 140, color: RED, lineHeight: 1 }}>−{d.half}</div>
              <div className="serif" style={{ fontSize: 34 }}>Bounty Blunder — bounty stays</div>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}

// ================================================================= powers: first-use explanation and activation

const POWER_DEMO: Record<PowerKind, { beats: { title: string; text: string; phone?: ReactNode }[] }> = {
  immunity: { beats: [{ title: 'Caught? That’s a shot…', text: 'Caught breaking a House Rule = a forfeit.' }, { title: 'Tap 🛡 on your forfeit', text: 'Shot cancelled. The offence still counts.', phone: <PhoneButton>🛡 Use Diplomatic Immunity</PhoneButton> }, { title: 'One shield, one shot', text: 'They stack. Yours only. Gone at the end of the night.' }] },
  partners: { beats: [{ title: 'Pick a partner in crime', text: 'Chain a rival to YOU for 5 minutes of play.', phone: <PhoneButton bg="#6b2bb8" fg="#fff">⛓ Partner up with…</PhoneButton> }, { title: 'You get caught…', text: '…your partner takes the forfeit too. Their own slips never touch you.' }, { title: 'One way only', text: 'Only you get the offence. A purple banner shows who’s chained to whom.' }] },
  aboveLaw: { beats: [{ title: 'Secretly mark a rival', text: 'Nobody — not even them — knows.', phone: <PhoneButton bg="#b8860b" fg="#fff">⚖ Mark a rival</PhoneButton> }, { title: 'Their next rule break…', text: '…carries a DOUBLE forfeit.' }, { title: 'Then it’s revealed', text: 'Once only. You can’t stack two on the same person.' }] },
  snitches: { beats: [{ title: 'Somebody grassed you up…', text: 'Another contestant reported you — from their phone, or shouted out and credited by the Host.' }, { title: 'Snitches get stitches', text: 'Tap 🐀 on that forfeit: yours is cancelled — THEY do it, TWICE.', phone: <PhoneButton bg="#2f8a4e" fg="#fff">🐀 Snitches Get Stitches</PhoneButton> }, { title: 'The offence stays yours', text: 'They keep their reward. Not if the Host caught you himself; never for Headmaster detentions.' }] },
  executive: { beats: [{ title: 'Make the law', text: 'Write a new House Rule — no round win needed.', phone: <PhoneButton bg="#7a1f3d" fg="#fff">📜 Write a House Rule</PhoneButton> }, { title: 'The Host approves it', text: 'Same as a round winner’s rule.' }, { title: 'Slots full?', text: 'You choose which rule it replaces. The Headmaster Rule is untouchable.' }] },
  silence: { beats: [{ title: 'Silence a rival', text: 'Three minutes of play with no unnecessary talking.', phone: <PhoneButton bg="#1f4fd8" fg="#fff">🤫 Silence…</PhoneButton> }, { title: 'Talk = reportable', text: 'Answers, essential and safety talk are always fine.' }, { title: 'A blue banner counts down', text: 'Report them from your phone if they slip.' }] },
  framed: { beats: [{ title: 'Found guilty?', text: 'A rule break lands on you…' }, { title: 'I’ve been framed!', text: 'Tap 🖼 on your forfeit and pick who takes it.', phone: <PhoneButton bg="#c2410c" fg="#fff">🖼 I’ve Been Framed!</PhoneButton> }, { title: 'The offence stays yours', text: 'They take the forfeit, not the record.' }] },
};

/**
 * Director's Cut: the power demonstrations (every enabled power), shown once in the opening (before anyone spins), host-paced.
 * ~2.4 s per beat (≈7 s each), then it holds for the host's own explanation. Never tied to an acquisition.
 */
export function PowerTutorial({ d }: { d: D }) {
  const kind = d.power as PowerKind;
  const info = POWERS[kind];
  const demo = POWER_DEMO[kind];
  const t = useClock();
  const beat = Math.min(demo.beats.length - 1, Math.floor(t / 3));
  useEffect(() => {
    playCue(beat === 0 ? 'immunityUnlock' : 'whooshUp');
  }, [beat]);
  // The phone mock follows the latest explanation that has one (and stays up).
  const phoneBeat = [...demo.beats.slice(0, beat + 1)].reverse().find((x) => x.phone) ?? null;
  return (
    <div style={{ ...full, background: info.colour }} data-testid="ov-power-tutorial" data-power={kind} data-beat={beat}>
      <Sunburst colour="rgba(255,255,255,0.07)" speed={60} />
      <div aria-hidden style={{ ...full, background: 'radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.16), transparent 60%)' }} />
      <div style={{ position: 'absolute', left: 70, top: 60, display: 'flex', alignItems: 'center', gap: 30 }}>
        <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: -6 }} transition={spring.pop} style={{ width: 200, height: 200, borderRadius: 40, background: CREAM, border: `8px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, display: 'grid', placeItems: 'center', fontSize: 120 }}>
          {info.emoji}
        </motion.div>
        <div>
          <div className="display" style={{ fontSize: 34, letterSpacing: '0.3em', color: CREAM, opacity: 0.85 }}>{typeof d.index === 'number' ? `POWER ${(d.index as number) + 1} OF ${WHEEL_POWERS.length}` : 'THE POWERS'}</div>
          <div className="display" style={{ fontSize: 110, lineHeight: 0.9, color: '#fff', textShadow: inkOutline(6, INK, 12, 16), textTransform: 'uppercase' }} data-testid="ov-power-name">{info.name}</div>
          <div className="serif" style={{ fontSize: 36, color: CREAM, marginTop: 8 }}>{info.how}</div>
        </div>
      </div>
      {/* Producer, 9 Dec: each explanation stays on screen and the next one appears underneath. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 50 }}>
        {phoneBeat && (
          <MockPhone key={`p${demo.beats.indexOf(phoneBeat)}`}>
            <div className="display" style={{ fontSize: 26, textTransform: 'uppercase' }}>🎁 Your powers</div>
            {phoneBeat.phone}
            <Tap />
          </MockPhone>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: phoneBeat ? 1000 : 1400 }}>
          {demo.beats.slice(0, beat + 1).map((x, i) => (
            <motion.div key={i} initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.pop} style={{ ...card, padding: '18px 30px 22px' }}>
              <div className="display" style={{ fontSize: 54, lineHeight: 0.95, textTransform: 'uppercase' }}>{x.title}</div>
              <div className="serif" style={{ fontSize: 34, lineHeight: 1.2, marginTop: 8 }}>{x.text}</div>
            </motion.div>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 44, display: 'flex', justifyContent: 'center', gap: 16 }}>
        {demo.beats.map((_, i) => (
          <div key={i} style={{ width: 22, height: 22, borderRadius: '50%', background: i <= beat ? CREAM : 'rgba(255,255,255,0.3)', border: `4px solid ${INK}` }} />
        ))}
      </div>
    </div>
  );
}

const ACTIVATED: Record<string, { title: string; line: (d: D) => string; colour: string; emoji: string }> = {
  partners: { title: 'Partners in crime!', line: (d) => `${d.owner.name} has chained ${d.target.name} to them for 5 minutes. If ${d.owner.name} gets caught, ${d.target.name} takes the forfeit too.`, colour: '#6b2bb8', emoji: '⛓' },
  silence: { title: 'Silence, peasant!', line: (d) => `${d.target.name} has been silenced by ${d.owner.name}. Any unnecessary talking is reportable.`, colour: '#1f4fd8', emoji: '🤫' },
  aboveLaw: { title: 'Above the law!', line: (d) => `${d.owner.name} had ${d.target.name} marked all along. Double forfeit!`, colour: '#b8860b', emoji: '⚖' },
  snitches: { title: 'Snitches get stitches!', line: (d) => `${d.target.name} grassed up ${d.owner.name} — now ${d.target.name} does the forfeit, TWICE (×${d.units ?? 2}).`, colour: '#2f8a4e', emoji: '🐀' },
  framed: { title: 'I’ve been framed!', line: (d) => `${d.owner.name} passes the forfeit to ${d.target.name}. The offence stays put.`, colour: '#c2410c', emoji: '🖼' },
};

export function PowerActivated({ d }: { d: D }) {
  const a = ACTIVATED[d.power] ?? ACTIVATED.partners;
  if (d.power === 'snitches' && d.host) return <HostCaughtOut d={d} />;
  return (
    <div style={{ ...full, background: a.colour }} data-testid="ov-power-activated" data-power={d.power}>
      <Sunburst colour="rgba(255,255,255,0.09)" speed={30} />
      <Particles preset="confetti" intensity={0.8} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 110 }}>
        <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: -4 }} transition={spring.pop} style={{ fontSize: 150, textAlign: 'center' }}>{a.emoji}</motion.div>
        <Big size={150} colour="#fff">{a.title}</Big>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 50 }}>
        <Portrait src={d.owner.portrait} name={d.owner.name} colour={d.owner.colour} size={200} />
        <div className="display" style={{ fontSize: 110, color: CREAM }}>{d.power === 'partners' ? '⛓' : '→'}</div>
        <Portrait src={d.target.portrait} name={d.target.name} colour={d.target.colour} size={200} />
      </div>
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="serif" style={{ position: 'absolute', left: 160, right: 160, top: 820, textAlign: 'center', fontSize: 50, color: '#fff', textShadow: `3px 3px 0 ${INK}` }}>
        {a.line(d)}
      </motion.div>
    </div>
  );
}

/** Director's Cut: Snitches Get Stitches turned on the Host (who caught the offender himself) — a reversal. */
function HostCaughtOut({ d }: { d: D }) {
  return (
    <div style={{ ...full, background: '#2f8a4e' }} data-testid="ov-power-activated" data-power="snitches" data-host="yes">
      <Sunburst colour="rgba(255,255,255,0.1)" speed={18} />
      <Particles preset="confetti" intensity={1} />
      <motion.div initial={{ y: -200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.slam} style={{ position: 'absolute', left: 0, right: 0, top: 50 }}>
        <Big size={120} colour="#fff">🐀 Snitches get stitches</Big>
      </motion.div>
      <motion.div initial={{ scale: 2.6, opacity: 0, rotate: -10 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ ...spring.slam, delay: 0.6 }} style={{ position: 'absolute', left: 0, right: 0, top: 220, textAlign: 'center' }}>
        <span className="display" style={{ fontSize: 96, color: INK, background: YELLOW, border: `10px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '0 40px 10px' }}>THE HOST HAS BEEN CAUGHT OUT</span>
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 420, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 70 }}>
        <Portrait src={d.owner.portrait} name={d.owner.name} colour={d.owner.colour} size={180} />
        <motion.div initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1 }} className="display" style={{ fontSize: 120, color: CREAM }}>→</motion.div>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring.pop, delay: 1.1 }} style={{ textAlign: 'center' }}>
          <Portrait src={d.target.portrait} name={d.target.name} colour="ink" size={260} />
          <div className="display" data-testid="ov-host-name" style={{ fontSize: 90, color: '#fff', textShadow: inkOutline(5, INK, 10), textTransform: 'uppercase', marginTop: 10 }}>{d.target.name}</div>
        </motion.div>
      </div>
      <motion.div initial={{ scale: 3, opacity: 0, rotate: 8 }} animate={{ scale: 1, opacity: 1, rotate: 4 }} transition={{ ...spring.slam, delay: 1.8 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 60, textAlign: 'center' }}>
        <span className="display" style={{ fontSize: 130, color: '#fff', background: RED, border: `10px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '0 46px 12px' }}>DOUBLE FORFEIT</span>
      </motion.div>
    </div>
  );
}

/**
 * Host experience amendment (10 Dec): Buy Your Freedom is a major announcement — a gold "paid in full" takeover that
 * plays its entrance once and then holds, settled, until the Host clears the TV. Never a balance on screen.
 */
export function FreedomBought({ d }: { d: D }) {
  const units = Number(d.units ?? 1);
  return (
    <div style={{ ...full, background: '#e8b84a' }} data-testid="ov-freedom">
      <Sunburst colour="rgba(255,255,255,0.16)" speed={90} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 70 }}>
        <Big size={170} colour={CREAM}>Freedom bought!</Big>
      </div>
      <div style={{ position: 'absolute', left: 170, right: 170, top: 330, display: 'flex', alignItems: 'center', gap: 80 }}>
        <motion.div initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: -3 }} transition={{ ...spring.pop, delay: 0.2 }} style={{ textAlign: 'center' }}>
          <Portrait src={d.portrait} name={d.name} colour={d.colour} size={360} />
          <div style={{ marginTop: -16, position: 'relative' }}><NamePlate name={d.name} colour={d.colour} size={84} delay={0.35} /></div>
        </motion.div>
        {/* the receipt: what was paid and what it bought */}
        <motion.div initial={{ y: 260, opacity: 0, rotate: 6 }} animate={{ y: 0, opacity: 1, rotate: 1.5 }} transition={{ ...spring.soft, delay: 0.55 }} style={{ position: 'relative', flex: 1, background: '#fbfaf3', color: INK, border: `8px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '26px 40px 34px', fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}>
          <div style={{ fontSize: 28, letterSpacing: 6, textAlign: 'center' }}>★ RECEIPT ★</div>
          <div style={{ borderTop: `4px dashed ${INK}`, margin: '14px 0' }} />
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 3 }}>FORFEIT CLEARED</div>
          <div className="display" style={{ fontFamily: 'var(--font-display)', fontSize: String(d.ruleTitle ?? '').length > 22 ? 64 : 80, lineHeight: 0.95, textTransform: 'uppercase', marginTop: 6 }}>{d.ruleTitle || 'House Rule'}</div>
          {units > 1 && <div style={{ fontSize: 30, fontWeight: 800, marginTop: 8 }}>ALL {units} SHOTS</div>}
          <div style={{ borderTop: `4px dashed ${INK}`, margin: '16px 0 12px' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 30, fontWeight: 800 }}>
            <span>PAID</span>
            <span className="display" data-testid="ov-freedom-amount" style={{ fontFamily: 'var(--font-display)', fontSize: 110, lineHeight: 1, color: '#a01d14' }}>−{Math.abs(Number(d.amount))}</span>
          </div>
          <div style={{ fontSize: 22, opacity: 0.75, textAlign: 'right' }}>championship points · the offence stays on the record</div>
          <div style={{ position: 'absolute', right: -40, top: -60 }}>
            <Stamp size={130} colour="#a01d14" rotate={14} delay={1.1} testid="ov-freedom-paid">Paid</Stamp>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/** Director's Cut: small toasts (failed meeting, card penalty; a saved show's old freedom toast) at the top of the TV. */
export function FreedomToasts({ view }: { view: TvView }) {
  const toasts = (view.social?.toasts ?? []).filter((t) => Date.now() - t.at < 3200);
  const [, force] = useState(0);
  useEffect(() => {
    if (!toasts.length) return;
    playCue('chaching' as never, { duck: true });
    const id = setTimeout(() => force((n) => n + 1), 3300);
    return () => clearTimeout(id);
  }, [toasts.map((t) => t.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!toasts.length) return null;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 4, zIndex: 89, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, pointerEvents: 'none' }}>
      {toasts.map((t) => {
        const d = t.data as { name: string; colour: string; portrait: string | null; ruleTitle: string; amount: number };
        return (
          <motion.div key={t.id} initial={{ y: -120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.pop} data-testid="tv-freedom-toast" style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#e8b84a', color: INK, border: `3px solid ${INK}`, borderRadius: 12, boxShadow: `4px 4px 0 ${INK}`, padding: '2px 14px 2px 4px' }}>
            <Portrait src={d.portrait} name={d.name} colour={d.colour} size={34} border={3} shadow={false} />
            {t.kind === 'cardPenalty' ? (
              // The Host's Disciplinary Powers: what the offender chose (points and/or shots — never a balance).
              <>
                <span className="display" data-testid="tv-card-penalty-toast" style={{ fontSize: 24, textTransform: 'uppercase' }}>{(t.data as { card?: string }).card === 'red' ? '🟥' : '🟨'} {d.name} · {(t.data as { card?: string }).card === 'red' ? 'red' : 'yellow'} card</span>
                {d.amount !== 0 && <span className="display" style={{ fontSize: 24, color: '#a01d14' }}>{d.amount}</span>}
                {Number((t.data as { shots?: number }).shots) > 0 && <span className="display" style={{ fontSize: 24 }}>🥃×{(t.data as { shots?: number }).shots}</span>}
              </>
            ) : t.kind === 'meetingPenalty' ? (
              // Correction 02: a failed emergency meeting paid in secret points (name and −5 only — never a balance).
              <>
                <span className="display" data-testid="tv-meeting-penalty-toast" style={{ fontSize: 24, textTransform: 'uppercase' }}>🚨 {d.name} · failed emergency meeting</span>
                <span className="display" style={{ fontSize: 24, color: '#a01d14' }}>{d.amount}</span>
              </>
            ) : (
              <>
                <span className="display" style={{ fontSize: 24, textTransform: 'uppercase' }}>💸 {d.name} bought their freedom</span>
                <span className="display" style={{ fontSize: 24, color: '#a01d14' }}>{d.amount}</span>
                <span style={{ fontSize: 17, fontWeight: 800, opacity: 0.8 }}>· {d.ruleTitle}</span>
              </>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

// ================================================================= corner banners (over gameplay)

function Countdown({ e, client }: { e: EffectView; client: ShowClient }) {
  const now = useServerNow(client, 250);
  const left = e.endedAt ? 0 : Math.max(0, e.remainingMs - (e.runningSince ? now - e.runningSince : 0));
  const s = Math.ceil(left / 1000);
  return <span className="display" style={{ fontVariantNumeric: 'tabular-nums' }}>{e.endedAt ? 'OVER' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}{!e.endedAt && !e.runningSince ? ' ⏸' : ''}</span>;
}

/** Top-right stack: the active bounty and running timed powers. Small, unobtrusive, never over the centre of play. */
export function ChaosBanners({ view, client }: { view: TvView; client: ShowClient }) {
  const c = view.social?.chaos;
  if (!c) return null;
  const hide = ['lobby', 'trailer', 'contestantIntros', 'finale', 'credits', 'awards'].includes(view.phase);
  if (hide || (!c.bounty && !c.effects.length)) return null;
  return (
    <div style={{ position: 'absolute', right: 14, top: 12, zIndex: 88, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }} data-testid="tv-chaos-banners">
      {c.bounty && (
        <motion.div key={`b-${c.bounty.targetId}`} initial={{ x: 400 }} animate={{ x: 0 }} transition={spring.soft} data-testid="tv-bounty-banner" style={banner('#f1dfb4', INK)}>
          <Portrait src={c.bounty.portrait} name={c.bounty.name} colour={c.bounty.colour} size={36} border={3} shadow={false} />
          <span className="display" style={{ fontSize: 21 }}>🎯 WANTED: {c.bounty.name}</span>
          <span className="display" style={{ fontSize: 21, color: RED }}>{c.bounty.reward} PTS</span>
        </motion.div>
      )}
      {c.effects.map((e) => (
        <motion.div
          key={e.id}
          initial={{ x: 400 }}
          animate={e.endedAt ? { x: [0, -10, 500], opacity: [1, 1, 0] } : { x: 0 }}
          transition={e.endedAt ? { duration: 3.5, times: [0, 0.6, 1] } : spring.soft}
          data-testid={`tv-effect-${e.kind}`}
          style={banner(e.kind === 'partners' ? PURPLE : '#1f4fd8', '#fff')}
        >
          <span style={{ fontSize: 21 }}>{e.kind === 'partners' ? '⛓' : '🤫'}</span>
          {e.kind === 'partners' ? (
            // One way: the owner (left) → the partner who shares the owner's forfeits (right).
            <>
              <Portrait src={e.people[0].portrait} name={e.people[0].name} colour={e.people[0].colour} size={36} border={3} shadow={false} />
              <span className="display" style={{ fontSize: 20 }} data-testid="tv-partners-direction">{e.people[0].name.toUpperCase()} → {e.people[1]?.name.toUpperCase()}</span>
              <Portrait src={e.people[1]?.portrait} name={e.people[1]?.name ?? ''} colour={e.people[1]?.colour ?? 'ink'} size={36} border={3} shadow={false} />
            </>
          ) : (
            <>
              {e.people.map((p) => <Portrait key={p.id} src={p.portrait} name={p.name} colour={p.colour} size={36} border={3} shadow={false} />)}
              <span className="display" style={{ fontSize: 20 }}>SILENCED</span>
            </>
          )}
          <span style={{ fontSize: 21, minWidth: 58, textAlign: 'right' }}><Countdown e={e} client={client} /></span>
        </motion.div>
      ))}
    </div>
  );
}

const banner = (bg: string, fg: string): CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 8, background: bg, color: fg, border: `4px solid ${INK}`, borderRadius: 12, boxShadow: `5px 5px 0 ${INK}`, padding: '3px 12px 3px 5px' });

export { MINT, NAVY, Stamp, GOLD };
