/**
 * NIGHT IN NUMBERS (12 Dec): the statistical retrospective, told like an
 * end-of-season sports package. A slot-machine opener, then one chapter per
 * genuine statistic — each with its own visual idea (the running order ticking
 * off, odometers, icon fields, head-to-head bars, a sweeping clock, the cards)
 * — then a held "that was the night" wall of every number until the Host
 * begins the Grand Finale. Values come only from computeRetro (never invented,
 * never points or standings). Timeline from the server's startedAt, so a
 * reconnecting TV lands in the right chapter.
 */
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { brand } from '../../../config/brand';
import { NIN } from '../../../shared/finale';
import { colourById } from '../../../shared/palette';
import type { RetroStat } from '../../../shared/production';
import type { TvView } from '../../../shared/types';
import { playCue } from '../../audio/showAudio';
import { Particles } from '../../components/Particles';
import { Portrait } from '../../components/Portrait';
import { useServerNow, type ShowClient } from '../../net/client';
import { full } from '../kit';
import { Odometer, metalText } from './stage';

const LOOKS = [
  { bg: '#07060a', accent: '#f7cd68', ink: '#fff6d0' },
  { bg: '#0b1230', accent: '#7fd1ff', ink: '#eaf6ff' },
  { bg: '#24060f', accent: '#ff7a92', ink: '#ffe8ee' },
  { bg: '#04201a', accent: '#5ff0b3', ink: '#e6fff5' },
  { bg: '#170a2b', accent: '#c9a4ff', ink: '#f3ebff' },
  { bg: '#231303', accent: '#ffb347', ink: '#fff2e0' },
];

const ICON: Record<string, string> = { rounds: '🏁', challenges: '❓', correct: '✅', buzzes: '🔴', offences: '🚨', detentions: '🔔', accusations: '👉', bounties: '🎯', powers: '⚡', thinIce: '🟨', earlyBath: '🟥', duration: '⏱' };
const KICKER: Record<string, string> = {
  rounds: 'The running order',
  challenges: 'The workload',
  correct: 'Brains',
  buzzes: 'Itchy trigger fingers',
  offences: 'The crime figures',
  detentions: 'The Headmaster’s register',
  accusations: 'Grassing, officially',
  bounties: 'Wanted: dead or alive',
  powers: 'Chaos unleashed',
  thinIce: 'Disciplinary record',
  earlyBath: 'Disciplinary record',
  duration: 'Time well spent',
};

export function NightInNumbers({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale!;
  const now = useServerNow(client, 200);
  const t = now - f.startedAt;
  const n = f.retro.length;
  const k = t < NIN.opener ? -1 : Math.floor((t - NIN.opener) / NIN.perStat);
  // A sting on each new chapter — only while watching live (never on a reconnect).
  const last = useRef<number | null>(null);
  useEffect(() => {
    const prev = last.current;
    last.current = k;
    if (prev === null || prev === k) return;
    if (k >= n) playCue('bassImpact', { gain: 0.8 });
    else if (k >= 0) {
      playCue('whooshUp', { gain: 0.7 });
      playCue('tick');
    }
  }, [k, n]);
  if (k < 0) return <Opener fresh={t < 1500} />;
  if (k < n) return <Chapter key={k} stat={f.retro[k]} index={k} total={n} view={view} />;
  return <Wall stats={f.retro} fresh={t - NIN.total(n) < 3000} />;
}

function Opener({ fresh }: { fresh: boolean }) {
  // A wall of spinning digits, then the title lands through it.
  const cols = Array.from({ length: 16 }, (_, i) => i);
  return (
    <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage="retro-intro">
      <div aria-hidden style={{ ...full, display: 'flex', justifyContent: 'space-around', opacity: 0.22 }}>
        {cols.map((i) => (
          <motion.div key={i} initial={{ y: fresh ? -2000 - i * 90 : 0 }} animate={{ y: [null, 0, 40] }} transition={{ duration: 3.4, ease: [0.2, 0.8, 0.2, 1] }} className="display" style={{ fontSize: 90, lineHeight: 1, color: '#f7cd68', display: 'flex', flexDirection: 'column' }}>
            {Array.from({ length: 30 }, (_, r) => <span key={r}>{(i * 7 + r * 3) % 10}</span>)}
          </motion.div>
        ))}
      </div>
      <div aria-hidden style={{ ...full, background: 'radial-gradient(ellipse 60% 40% at 50% 50%, rgba(0,0,0,0.85), transparent 80%)' }} />
      <motion.div initial={fresh ? { scale: 2.6, opacity: 0, filter: 'blur(24px)' } : false} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 260, damping: 22, delay: fresh ? 1.6 : 0 }} style={{ position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center' }}>
        <div className="label" style={{ fontSize: 34, letterSpacing: '0.6em', color: 'rgba(247,205,104,0.8)' }}>{brand.abbreviation}</div>
        <div className="display" style={{ ...metalText(190, 'gold', 0.5), marginTop: 16 }}>The night in numbers</div>
        <div className="serif" style={{ fontSize: 44, color: '#f5ecd7', marginTop: 24, opacity: 0.85 }}>Everything that happened. Counted. Unfortunately.</div>
      </motion.div>
    </div>
  );
}

function Chapter({ stat, index, total, view }: { stat: RetroStat; index: number; total: number; view: TvView }) {
  const look = LOOKS[index % LOOKS.length];
  const flip = index % 2 === 1;
  const num = Number(stat.value);
  const zero = stat.value === '0';
  return (
    <div style={{ ...full, background: `radial-gradient(ellipse 80% 70% at ${flip ? 70 : 30}% 50%, ${look.accent}26, ${look.bg} 70%)` }} data-testid="tv-finale" data-stage="retro" data-stat={stat.id}>
      {/* the chapter number, enormous and faint */}
      <motion.div aria-hidden initial={{ x: flip ? 300 : -300, opacity: 0 }} animate={{ x: 0, opacity: 0.07 }} transition={{ duration: 4 }} className="display" style={{ position: 'absolute', [flip ? 'right' : 'left']: -40, top: -160, fontSize: 900, lineHeight: 1, color: look.accent }}>
        {String(index + 1).padStart(2, '0')}
      </motion.div>
      <div className="label" style={{ position: 'absolute', left: 70, top: 46, fontSize: 26, letterSpacing: '0.45em', color: look.accent, opacity: 0.85 }}>
        The night in numbers · {String(index + 1).padStart(2, '0')}/{String(total).padStart(2, '0')}
      </div>
      {/* left (or right): the number */}
      <div style={{ position: 'absolute', [flip ? 'right' : 'left']: 90, top: 150, width: 860, textAlign: flip ? 'right' : 'left' }}>
        <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="label" style={{ fontSize: 34, letterSpacing: '0.3em', color: look.accent, textTransform: 'uppercase' }}>
          {ICON[stat.id] ?? '★'} {KICKER[stat.id] ?? 'Tonight'}
        </motion.div>
        <div style={{ marginTop: 10, display: 'flex', justifyContent: flip ? 'flex-end' : 'flex-start' }}>
          <Odometer value={stat.value} size={stat.value.length > 5 ? 230 : 330} colour={look.ink} delay={0.35} duration={1.9} testid="tv-retro-value" />
        </div>
        <motion.div initial={{ x: flip ? 60 : -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1.6, duration: 0.7 }} className="display" style={{ fontSize: 76, lineHeight: 1, color: look.ink, textTransform: 'uppercase', marginTop: 14 }}>
          {stat.label}
        </motion.div>
        {zero && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} transition={{ delay: 2.4 }} className="serif" style={{ fontSize: 40, color: look.ink, marginTop: 18 }}>
            Not one. Remarkable.
          </motion.div>
        )}
      </div>
      {/* the other side: the visual */}
      <div style={{ position: 'absolute', [flip ? 'left' : 'right']: 80, top: 170, width: 860, height: 760 }}>
        {stat.id === 'rounds' ? (
          <RunningOrder view={view} played={num} accent={look.accent} />
        ) : stat.id === 'duration' ? (
          <Clock accent={look.accent} />
        ) : stat.people?.length ? (
          <Cards stat={stat} />
        ) : stat.split?.length ? (
          <HeadToHead rows={stat.split} accent={look.accent} ink={look.ink} />
        ) : (
          <IconField icon={ICON[stat.id] ?? '★'} count={Number.isFinite(num) ? num : 0} />
        )}
      </div>
      <ChapterDots index={index} total={total} accent={look.accent} />
    </div>
  );
}

function ChapterDots({ index, total, accent }: { index: number; total: number; accent: string }) {
  return (
    <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 40, display: 'flex', justifyContent: 'center', gap: 14 }}>
      {Array.from({ length: total }, (_, i) => (
        <div key={i} style={{ width: i === index ? 60 : 16, height: 16, borderRadius: 8, background: i <= index ? accent : 'rgba(255,255,255,0.15)', transition: 'width 0.4s' }} />
      ))}
    </div>
  );
}

/** The running order: every game tile flips to PLAYED, one after another. */
function RunningOrder({ view, played, accent }: { view: TvView; played: number; accent: string }) {
  const games = view.lineup.filter((g) => g.implemented && !g.disabled);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, paddingTop: 20 }}>
      {games.map((g, i) => (
        <motion.div key={g.id} initial={{ rotateX: -90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ delay: 0.3 + i * 0.22, duration: 0.45 }} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 18px', background: i < played ? `${accent}22` : 'rgba(255,255,255,0.05)', border: `3px solid ${i < played ? accent : 'rgba(255,255,255,0.2)'}` }}>
          <span className="display" style={{ fontSize: 40, color: accent, width: 70 }}>{String(g.code).padStart(2, '0')}</span>
          <span className="display" style={{ fontSize: 34, color: '#fff', textTransform: 'uppercase', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.title}</span>
          {i < played && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 16, delay: 0.6 + i * 0.22 }} style={{ fontSize: 34 }}>✓</motion.span>}
        </motion.div>
      ))}
    </div>
  );
}

/** Icons raining into a grid — one per event, up to 80 (then a ×N badge). */
function IconField({ icon, count }: { icon: string; count: number }) {
  if (count <= 0)
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', display: 'grid', placeItems: 'center' }} aria-hidden>
        <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 0.35 }} transition={{ type: 'spring', stiffness: 200, damping: 16, delay: 0.6 }} style={{ fontSize: 380, filter: 'grayscale(1)' }}>
          {icon}
        </motion.div>
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1.6, duration: 0.4 }} style={{ position: 'absolute', width: 520, height: 26, background: '#e23b2e', border: '5px solid #1a1714', rotate: '-35deg' }} />
      </div>
    );
  const shown = Math.min(count, 80);
  const per = shown > 40 ? 10 : 8;
  const size = shown > 40 ? 62 : 80;
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${per}, ${size + 14}px)`, gap: 6, justifyContent: 'center', paddingTop: 30 }}>
        {Array.from({ length: shown }, (_, i) => (
          <motion.span key={i} initial={{ y: -900, rotate: (i % 5) * 20 - 40, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.4 + Math.min(2.6, i * (2.4 / Math.max(1, shown))) }} style={{ fontSize: size, lineHeight: 1, textAlign: 'center' }}>
            {icon}
          </motion.span>
        ))}
      </div>
      {count > shown && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 3.2 }} className="display" style={{ position: 'absolute', right: 20, bottom: 20, fontSize: 70, color: '#1a1714', background: '#f7cd68', padding: '4px 26px 10px', border: '6px solid #1a1714' }}>
          ×{count}
        </motion.div>
      )}
    </div>
  );
}

/** Head-to-head: each person's share, racing out together. */
function HeadToHead({ rows, accent, ink }: { rows: NonNullable<RetroStat['split']>; accent: string; ink: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const sorted = [...rows];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26, paddingTop: 60 }} data-testid="tv-retro-split">
      {sorted.map((r, i) => {
        const hex = colourById(r.colour).hex;
        return (
          <motion.div key={r.id} initial={{ x: 200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.5 + i * 0.18, type: 'spring', stiffness: 200, damping: 22 }} style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            <Portrait src={r.portrait} name={r.name} colour={r.colour} size={112} border={5} />
            <div style={{ flex: 1 }}>
              <div className="display" style={{ fontSize: 40, color: ink, textTransform: 'uppercase', lineHeight: 1 }}>{r.name}</div>
              <div style={{ marginTop: 10, height: 46, background: 'rgba(255,255,255,0.07)', border: `3px solid ${accent}55`, position: 'relative' }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${(r.value / max) * 100}%` }} transition={{ delay: 1.2 + i * 0.15, duration: 1.6, ease: [0.2, 0.8, 0.2, 1] }} style={{ height: '100%', background: `linear-gradient(90deg, ${hex}, ${hex}cc)`, boxShadow: `0 0 24px ${hex}88` }} />
              </div>
            </div>
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 16, delay: 2.6 + i * 0.15 }} className="display" style={{ fontSize: 76, color: accent, width: 110, textAlign: 'right' }}>
              {r.value}
            </motion.div>
          </motion.div>
        );
      })}
    </div>
  );
}

/** A clock whose hands race then settle (the length of the show). */
function Clock({ accent }: { accent: string }) {
  return (
    <div style={{ position: 'absolute', left: 130, top: 20, width: 600, height: 600, borderRadius: '50%', border: `14px solid ${accent}`, boxShadow: `0 0 80px ${accent}55, inset 0 0 60px ${accent}22` }}>
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} style={{ position: 'absolute', left: 293, top: 14, width: 14, height: 44, background: accent, transformOrigin: '7px 272px', transform: `rotate(${i * 30}deg)` }} />
      ))}
      <motion.div initial={{ rotate: 0 }} animate={{ rotate: 360 * 9 + 120 }} transition={{ duration: 3.4, ease: [0.1, 0.7, 0.2, 1] }} style={{ position: 'absolute', left: 291, top: 70, width: 18, height: 230, background: '#fff', transformOrigin: '9px 230px', borderRadius: 9 }} />
      <motion.div initial={{ rotate: 0 }} animate={{ rotate: 360 * 2 + 250 }} transition={{ duration: 3.4, ease: [0.1, 0.7, 0.2, 1] }} style={{ position: 'absolute', left: 289, top: 140, width: 22, height: 160, background: accent, transformOrigin: '11px 160px', borderRadius: 11 }} />
      <div style={{ position: 'absolute', left: 270, top: 270, width: 60, height: 60, borderRadius: '50%', background: accent }} />
    </div>
  );
}

/** The disciplinary cards: the card itself, then the guilty. */
function Cards({ stat }: { stat: RetroStat }) {
  const red = stat.id === 'earlyBath';
  return (
    <div style={{ position: 'relative', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 40 }} data-testid="tv-retro-people">
      <motion.div initial={{ y: -900, rotate: -40 }} animate={{ y: 0, rotate: -10 }} transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.3 }} style={{ width: 230, height: 320, background: red ? '#e23b2e' : '#f5d000', border: '8px solid #1a1714', borderRadius: 18, boxShadow: '18px 18px 0 #1a1714' }} />
      <div style={{ display: 'flex', gap: 30 }}>
        {stat.people!.map((p, i) => (
          <motion.div key={p.id} initial={{ y: 80, opacity: 0, rotate: -8 }} animate={{ y: 0, opacity: 1, rotate: i % 2 ? 3 : -3 }} transition={{ type: 'spring', stiffness: 240, damping: 16, delay: 1.2 + i * 0.2 }} style={{ textAlign: 'center' }}>
            <Portrait src={p.portrait} name={p.name} colour={p.colour} size={stat.people!.length > 2 ? 150 : 200} />
            <div className="display" style={{ fontSize: 46, color: '#fff', textTransform: 'uppercase', marginTop: 10 }}>{p.name}</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/** The held wall: every number at once, then the line that hands over to the Grand Finale. */
function Wall({ stats, fresh }: { stats: RetroStat[]; fresh: boolean }) {
  const cols = stats.length > 9 ? 4 : 3;
  return (
    <div style={{ ...full, background: 'radial-gradient(ellipse 70% 60% at 50% 40%, #1d1608, #030201 75%)' }} data-testid="tv-finale" data-stage="retro-hold">
      <motion.div initial={fresh ? { opacity: 0, y: -30 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 34, textAlign: 'center' }}>
        <div className="display" style={{ ...metalText(96, 'gold', 0.4) }}>That was the night</div>
      </motion.div>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 170, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 18 }}>
        {stats.map((s, i) => {
          const look = LOOKS[i % LOOKS.length];
          return (
            <motion.div key={s.id} initial={fresh ? { scale: 0.6, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 20, delay: fresh ? 0.3 + i * 0.09 : 0 }} style={{ padding: '14px 20px 16px', background: `${look.accent}14`, border: `3px solid ${look.accent}88`, display: 'flex', alignItems: 'center', gap: 16 }} data-testid={`tv-retro-tile-${s.id}`}>
              <span style={{ fontSize: 44 }}>{ICON[s.id] ?? '★'}</span>
              <div style={{ minWidth: 0 }}>
                <div className="display" style={{ fontSize: s.value.length > 5 ? 52 : 66, lineHeight: 1, color: look.accent }}>{s.value}</div>
                <div className="display" style={{ fontSize: 24, lineHeight: 1.05, color: look.ink, textTransform: 'uppercase', opacity: 0.9 }}>{s.label}</div>
              </div>
            </motion.div>
          );
        })}
      </div>
      <motion.div initial={fresh ? { opacity: 0 } : false} animate={{ opacity: [0.55, 1, 0.55] }} transition={{ delay: fresh ? 1.8 : 0, duration: 3, repeat: Infinity }} className="serif" style={{ position: 'absolute', left: 0, right: 0, bottom: 40, textAlign: 'center', fontSize: 50, color: '#f7cd68' }}>
        …and it all comes down to this.
      </motion.div>
      <Particles preset="gold" intensity={0.6} />
    </div>
  );
}
