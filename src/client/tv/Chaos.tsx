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
import { POWERS, POWER_KINDS, type EffectView, type PowerKind } from '../../shared/chaos';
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

const SEG_COLOURS = ['#e8513a', '#2f4fd8', '#f5b700', '#36c28a', '#f78fb3', '#ff8a1f', '#7e2f7a'];

export function Wheel({ size, spinning, still = 0 }: { size: number; spinning: boolean; still?: number }) {
  const r = size / 2;
  const n = POWER_KINDS.length;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <motion.svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden
        animate={spinning ? { rotate: 360 } : { rotate: still }}
        transition={spinning ? { duration: 2.4, repeat: Infinity, ease: 'linear' } : { duration: 1.6, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ filter: `drop-shadow(18px 22px 0 ${INK})` }}
      >
        <circle cx={r} cy={r} r={r - 4} fill={INK} />
        {POWER_KINDS.map((k, i) => {
          const a0 = (i / n) * Math.PI * 2 - Math.PI / 2;
          const a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
          const R = r - 16;
          const path = `M ${r} ${r} L ${r + Math.cos(a0) * R} ${r + Math.sin(a0) * R} A ${R} ${R} 0 0 1 ${r + Math.cos(a1) * R} ${r + Math.sin(a1) * R} Z`;
          const am = (a0 + a1) / 2;
          return (
            <g key={k}>
              <path d={path} fill={SEG_COLOURS[i]} stroke={INK} strokeWidth={6} />
              <text x={r + Math.cos(am) * R * 0.66} y={r + Math.sin(am) * R * 0.66 + size * 0.03} fontSize={size * 0.09} textAnchor="middle">{POWERS[k].emoji}</text>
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

export function TvWheel({ view }: { view: TvView }) {
  const w = view.social.chaos?.wheel;
  const t = useClock(200);
  useEffect(() => {
    if (w && isRecent(w.at, view.serverNow, 3000)) playCue(w.stage === 'done' ? 'lockIn' : w.stage === 'spinning' ? 'drumrollShort' : 'gameTitle', { duck: true });
  }, [w?.stage]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return null;
  const contestants = view.contestants;
  const beat = w.first && w.stage === 'intro' ? Math.min(3, Math.floor(t / 4.5)) : 3;
  return (
    <div style={{ ...full, background: '#1b0f2e' }} data-testid="tv-wheel" data-stage={w.stage}>
      <Sunburst colour="rgba(247,205,104,0.09)" speed={w.stage === 'spinning' ? 12 : 50} />
      <Particles preset="gold" intensity={0.5} />
      <div style={{ position: 'absolute', left: 90, top: 70 }}>
        <motion.div initial={{ x: -400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring.soft} className="display" style={{ fontSize: 40, letterSpacing: '0.3em', color: GOLD }}>BEFORE THE ROUND…</motion.div>
        <Big size={150} colour={YELLOW} style={{ textAlign: 'left' }} testid="tv-wheel-title">The Wheel of Chaos</Big>
      </div>
      <div style={{ position: 'absolute', right: 140, top: 210 }}>
        <Wheel size={620} spinning={w.stage === 'spinning'} still={w.stage === 'done' ? 1440 + 77 : 0} />
      </div>
      {/* Left column: explanation (first wheel) or status */}
      <div style={{ position: 'absolute', left: 90, top: 360, width: 900 }}>
        {w.stage === 'intro' && w.first && (
          <motion.div key={beat} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.pop} style={{ ...card, transform: 'rotate(-1deg)' }} data-testid="tv-wheel-explainer" data-beat={beat}>
            {beat === 0 && <WheelBeat emoji="📱" title="One free spin each" text="Before every round, spin the wheel on your phone." />}
            {beat === 1 && <WheelBeat emoji="🤫" title="Your prize is secret" text="Seven powers. Only you see what you won — keep a straight face." />}
            {beat === 2 && <WheelBeat emoji="🎁" title="Use it when it hurts most" text="Tap 🎁 POWERS on your phone. Each power works once. Collect as many as you like." />}
            {beat === 3 && <WheelBeat emoji="⏳" title="Gone at the end of the night" text="Unused powers vanish when the championship ends. Spin!" />}
          </motion.div>
        )}
        {(w.stage !== 'intro' || !w.first) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
            {contestants.map((c, i) => {
              const done = w.spun.includes(c.id);
              return (
                <motion.div key={c.id} initial={{ x: -300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: i * 0.12 }} style={{ display: 'flex', alignItems: 'center', gap: 26 }} data-testid={`tv-wheel-seat-${c.id}`} data-spun={done ? 'yes' : 'no'}>
                  <Portrait src={c.portrait} name={c.name} colour={c.colour} size={130} />
                  <NamePlate name={c.name} colour={c.colour} size={64} delay={0} />
                  <motion.div key={String(done)} initial={done ? { scale: 0, rotate: -30 } : false} animate={{ scale: 1, rotate: done ? -6 : 0 }} transition={spring.pop} className="display" style={{ fontSize: 44, padding: '6px 22px 10px', border: `6px solid ${INK}`, background: done ? GOLD : CREAM, color: INK, boxShadow: `8px 8px 0 ${INK}` }}>
                    {done ? '✉ SEALED' : w.stage === 'spinning' ? 'Spinning…' : 'Waiting'}
                  </motion.div>
                </motion.div>
              );
            })}
            {w.stage === 'done' && (
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} className="serif" style={{ fontSize: 46, color: CREAM, marginTop: 14 }}>
                Powers sealed. Nobody knows who holds what…
              </motion.div>
            )}
            {w.stage === 'intro' && <div className="serif" style={{ fontSize: 46, color: CREAM }}>One free spin each. Phones at the ready…</div>}
          </div>
        )}
      </div>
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

export function Accusation({ d }: { d: D }) {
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
          <div className="label" style={{ fontSize: 26, color: CREAM, marginBottom: 8 }}>Reported by</div>
          <Portrait src={d.reporter.portrait} name={d.reporter.name} colour={d.reporter.colour} size={180} />
          <div style={{ marginTop: -10 }}><NamePlate name={d.reporter.name} colour={d.reporter.colour} size={46} delay={0.2} testid="ov-reporter" /></div>
        </motion.div>
        <motion.div animate={{ x: [0, 18, 0] }} transition={{ duration: 0.8, repeat: Infinity }} className="display" style={{ fontSize: 120, color: CREAM }}>👉</motion.div>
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
            Awaiting the Headmaster’s verdict
          </motion.div>
        ) : (
          <motion.div initial={{ scale: 3, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -4 }} transition={spring.slam} style={{ display: 'flex', alignItems: 'center', gap: 40 }} data-testid="ov-verdict">
            <div style={{ fontSize: 120 }}>🔨</div>
            <div className="display" style={{ fontSize: 120, lineHeight: 0.9, padding: '14px 40px 22px', border: `12px solid ${INK}`, background: v === 'guilty' ? YELLOW : CREAM, color: INK, boxShadow: `16px 16px 0 ${INK}`, textTransform: 'uppercase' }}>
              {v === 'guilty' ? 'Guilty!' : 'Not guilty!'}
            </div>
            <div className="display" style={{ fontSize: 60, lineHeight: 1.05, color: '#fff', textShadow: inkOutline(4, INK, 6, 12), maxWidth: 680 }}>
              {/* headline, then "amount → name" on its own line; a name never splits */}
              <div>{v === 'guilty' ? (bounty ? 'Bounty claimed!' : 'Certified Grass 🌱') : bounty ? 'Bounty Blunder' : 'Contempt of Quiz'}</div>
              <div style={{ whiteSpace: 'nowrap' }}>
                {v === 'guilty' && !bounty ? d.reporter.name : `${d.amount >= 0 ? `+${d.amount}` : `−${Math.abs(d.amount)}`} to ${d.reporter.name}`}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

// ================================================================= the Headmaster's Bounty

export function BountyPoster({ d }: { d: D }) {
  return (
    <div style={{ ...full, background: '#6b4423' }} data-testid="ov-bounty">
      <div aria-hidden style={{ ...full, opacity: 0.25, backgroundImage: 'repeating-linear-gradient(90deg, rgba(0,0,0,0.3) 0 3px, transparent 3px 80px)' }} />
      <Particles preset="embers" intensity={0.6} />
      <motion.div initial={{ y: -900, rotate: -8 }} animate={{ y: 0, rotate: -2 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }} style={{ position: 'absolute', left: 960 - 430, top: 40, width: 860, height: 1000, background: '#f1dfb4', border: `10px solid ${INK}`, boxShadow: `24px 24px 0 ${INK}`, padding: '28px 40px', textAlign: 'center' }}>
        <div aria-hidden style={{ position: 'absolute', left: 405, top: -24, width: 46, height: 46, borderRadius: '50%', background: RED, border: `5px solid ${INK}` }} />
        <div style={{ fontFamily: 'Georgia, serif', fontWeight: 900, fontSize: 150, lineHeight: 1, color: '#3b2312', letterSpacing: '0.04em' }}>WANTED</div>
        <div style={{ fontFamily: 'Georgia, serif', fontSize: 40, color: '#3b2312', marginTop: -4 }}>by order of the Headmaster</div>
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
        <div className="display" style={{ fontSize: 96, color: '#f1dfb4', textTransform: 'uppercase', lineHeight: 0.95 }}>The Headmaster’s Bounty</div>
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
              <PhoneButton bg={RED} fg="#fff" press={2.2}>Send to the Headmaster</PhoneButton>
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
              The Headmaster decides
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
  immunity: { beats: [{ title: 'Caught? That’s a shot…', text: 'Rule break or last at the Headmaster = a forfeit.' }, { title: 'Tap 🛡 on your forfeit', text: 'Shot cancelled. The offence still counts.', phone: <PhoneButton>🛡 Use Diplomatic Immunity</PhoneButton> }, { title: 'One shield, one shot', text: 'They stack. Yours only. Gone at the end of the night.' }] },
  partners: { beats: [{ title: 'Pick a partner in crime', text: 'Chain yourself to a rival for 3 minutes of play.', phone: <PhoneButton bg="#6b2bb8" fg="#fff">⛓ Partner up with…</PhoneButton> }, { title: 'One of you gets caught…', text: 'BOTH of you take the forfeit.' }, { title: 'Only the real offender’s record suffers', text: 'A purple banner shows the countdown on the telly.' }] },
  aboveLaw: { beats: [{ title: 'Secretly mark a rival', text: 'Nobody — not even them — knows.', phone: <PhoneButton bg="#b8860b" fg="#fff">⚖ Mark a rival</PhoneButton> }, { title: 'Their next rule break…', text: '…carries a DOUBLE forfeit.' }, { title: 'Then it’s revealed', text: 'Once only. You can’t stack two on the same person.' }] },
  snitches: { beats: [{ title: 'Someone reports you…', text: '…and the Headmaster finds you guilty.' }, { title: 'Snitches get stitches', text: 'Tap 🐀 on your forfeit: the snitch takes it instead.', phone: <PhoneButton bg="#2f8a4e" fg="#fff">🐀 Snitches Get Stitches</PhoneButton> }, { title: 'The offence stays yours', text: 'They keep their commendation. You keep your dignity.' }] },
  executive: { beats: [{ title: 'Make the law', text: 'Write a new House Rule — no round win needed.', phone: <PhoneButton bg="#7a1f3d" fg="#fff">📜 Write a House Rule</PhoneButton> }, { title: 'The Headmaster approves it', text: 'Same as a round winner’s rule.' }, { title: 'Slots full?', text: 'You choose which rule it replaces. The Headmaster’s rule is untouchable.' }] },
  silence: { beats: [{ title: 'Silence a rival', text: 'Three minutes of play with no unnecessary talking.', phone: <PhoneButton bg="#1f4fd8" fg="#fff">🤫 Silence…</PhoneButton> }, { title: 'Talk = reportable', text: 'Answers, essential and safety talk are always fine.' }, { title: 'A blue banner counts down', text: 'Report them from your phone if they slip.' }] },
  framed: { beats: [{ title: 'Found guilty?', text: 'A rule break lands on you…' }, { title: 'I’ve been framed!', text: 'Tap 🖼 on your forfeit and pick who takes it.', phone: <PhoneButton bg="#c2410c" fg="#fff">🖼 I’ve Been Framed!</PhoneButton> }, { title: 'The offence stays yours', text: 'They take the forfeit, not the record.' }] },
};

/** First time a power is won anywhere: explain it to the room (never who has it). Plays its beats, then holds. */
export function PowerTutorial({ d }: { d: D }) {
  const kind = d.power as PowerKind;
  const info = POWERS[kind];
  const demo = POWER_DEMO[kind];
  const t = useClock();
  const beat = Math.min(demo.beats.length - 1, Math.floor(t / 4.2));
  useEffect(() => {
    playCue(beat === 0 ? 'immunityUnlock' : 'whooshUp');
  }, [beat]);
  const b = demo.beats[beat];
  return (
    <div style={{ ...full, background: info.colour }} data-testid="ov-power-tutorial" data-power={kind} data-beat={beat}>
      <Sunburst colour="rgba(255,255,255,0.07)" speed={60} />
      <div aria-hidden style={{ ...full, background: 'radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.16), transparent 60%)' }} />
      <div style={{ position: 'absolute', left: 70, top: 60, display: 'flex', alignItems: 'center', gap: 30 }}>
        <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: -6 }} transition={spring.pop} style={{ width: 200, height: 200, borderRadius: 40, background: CREAM, border: `8px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, display: 'grid', placeItems: 'center', fontSize: 120 }}>
          {info.emoji}
        </motion.div>
        <div>
          <div className="display" style={{ fontSize: 34, letterSpacing: '0.3em', color: CREAM, opacity: 0.85 }}>NEW POWER DISCOVERED</div>
          <div className="display" style={{ fontSize: 110, lineHeight: 0.9, color: '#fff', textShadow: inkOutline(6, INK, 12, 16), textTransform: 'uppercase' }} data-testid="ov-power-name">{info.name}</div>
          <div className="serif" style={{ fontSize: 36, color: CREAM, marginTop: 8 }}>Someone has it. Nobody’s saying who.</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 380, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 60 }}>
        {b.phone && (
          <MockPhone key={`p${beat}`}>
            <div className="display" style={{ fontSize: 26, textTransform: 'uppercase' }}>🎁 Your powers</div>
            {b.phone}
            <Tap />
          </MockPhone>
        )}
        <motion.div key={beat} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.pop} style={{ ...card, maxWidth: b.phone ? 880 : 1300 }}>
          <div className="display" style={{ fontSize: 80, lineHeight: 0.95, textTransform: 'uppercase' }}>{b.title}</div>
          <div className="serif" style={{ fontSize: 44, lineHeight: 1.2, marginTop: 12 }}>{b.text}</div>
        </motion.div>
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
  partners: { title: 'Partners in crime!', line: (d) => `${d.owner.name} and ${d.target.name} are chained together. One gets caught — both drink.`, colour: '#6b2bb8', emoji: '⛓' },
  silence: { title: 'Silence, peasant!', line: (d) => `${d.target.name} has been silenced by ${d.owner.name}. Any unnecessary talking is reportable.`, colour: '#1f4fd8', emoji: '🤫' },
  aboveLaw: { title: 'Above the law!', line: (d) => `${d.owner.name} had ${d.target.name} marked all along. Double forfeit!`, colour: '#b8860b', emoji: '⚖' },
  snitches: { title: 'Snitches get stitches!', line: (d) => `${d.owner.name} sends the forfeit straight back to ${d.target.name}.`, colour: '#2f8a4e', emoji: '🐀' },
  framed: { title: 'I’ve been framed!', line: (d) => `${d.owner.name} passes the forfeit to ${d.target.name}. The offence stays put.`, colour: '#c2410c', emoji: '🖼' },
};

export function PowerActivated({ d }: { d: D }) {
  const a = ACTIVATED[d.power] ?? ACTIVATED.partners;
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
          {e.people.map((p) => <Portrait key={p.id} src={p.portrait} name={p.name} colour={p.colour} size={36} border={3} shadow={false} />)}
          <span className="display" style={{ fontSize: 20 }}>{e.kind === 'partners' ? 'PARTNERS' : 'SILENCED'}</span>
          <span style={{ fontSize: 21, minWidth: 58, textAlign: 'right' }}><Countdown e={e} client={client} /></span>
        </motion.div>
      ))}
    </div>
  );
}

const banner = (bg: string, fg: string): CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 8, background: bg, color: fg, border: `4px solid ${INK}`, borderRadius: 12, boxShadow: `5px 5px 0 ${INK}`, padding: '3px 12px 3px 5px' });

export { MINT, NAVY, Stamp, GOLD };
