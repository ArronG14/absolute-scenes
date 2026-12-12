/**
 * THE AWARDS (Phase 2 §7, re-staged 12 Dec): a televised awards ceremony.
 * Opening titles (curtains of light, the ceremony's name forged in gold), then
 * each award with its own colour identity: the category, the insulting
 * citation typed out, the glossy 3D trophy on a lit pedestal and THE NOMINEES
 * (everyone eligible, equal). On Reveal: the envelope tears open while a
 * spotlight roams the nominees over the drumroll — then a flash, a shockwave,
 * the winner(s) haloed in the award's colour, the real supporting statistic.
 * Definitions, eligibility and winners are unchanged (computeAwards); the TV
 * only ever gets the winners after Reveal. Never the standings.
 */
import { motion } from 'motion/react';
import { brand } from '../../config/brand';
import type { TvView } from '../../shared/types';
import { Glossy3D, type GlossyKind } from '../components/Glossy3D';
import { Particles } from '../components/Particles';
import { Portrait } from '../components/Portrait';
import { isRecent, spring } from '../design/motion';
import { useServerNow, type ShowClient } from '../net/client';
import { useShowCue } from './AudioDirector';
import { INK, NamePlate, Sunburst, full } from './kit';
import { Beam, Flash, GoldRoom, Pool, Shockwave, metalText } from './finale/stage';

const TROPHY: Record<string, GlossyKind> = { wanted: 'wanted', handcuffs: 'handcuffs', gavel: 'gavel', siren: 'siren', bell: 'bell', shield: 'shield', target: 'target', brain: 'brain', dice: 'dice', piggy: 'piggy', spoon: 'spoon' };
/** Each award's identity: accent colour + a category kicker. */
const LOOK: Record<string, { accent: string; kicker: string }> = {
  wanted: { accent: '#ff4a3d', kicker: 'Criminal record' },
  bell: { accent: '#ffc93c', kicker: 'Academic achievement' },
  handcuffs: { accent: '#8fb4ff', kicker: 'Partnership' },
  shield: { accent: '#c49bff', kicker: 'Diplomacy' },
  target: { accent: '#4ee6a0', kicker: 'Precision' },
  brain: { accent: '#ff8ac2', kicker: 'Specialist knowledge' },
  siren: { accent: '#5aa0ff', kicker: 'Public service' },
  gavel: { accent: '#e0a868', kicker: 'Justice' },
};
const BUILD_MS = 2600;
const TITLES_MS = 4600;

export const goldText = (size: number) => ({
  fontSize: size,
  lineHeight: 0.9,
  background: 'linear-gradient(180deg, #fff6d0 0%, #f7cd68 38%, #b8860b 52%, #ffe9a3 70%, #c99a2e 100%)',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  filter: 'drop-shadow(0 4px 0 #3a2a05) drop-shadow(0 0 24px rgba(247,205,104,0.35))',
});

export function TvAwards({ view, client }: { view: TvView; client: ShowClient }) {
  const a = view.production.awards;
  const now = useServerNow(client, 150);
  const titles = !!a && a.index === 0 && !a.revealed && now - a.at < TITLES_MS && isRecent(a.at, view.serverNow, TITLES_MS + 1000);
  useShowCue(a?.index === 0 ? 'royalFanfare' : null, a?.at, view.serverNow, 200);
  useShowCue('trophyReveal', a?.at, view.serverNow, a?.index === 0 ? TITLES_MS : 200, TITLES_MS + 4000);
  useShowCue('drumRoll', a?.revealAt, view.serverNow);
  useShowCue('bassImpact', a?.revealAt, view.serverNow, BUILD_MS);
  useShowCue('applause', a?.revealAt, view.serverNow, BUILD_MS + 150);
  if (!a)
    return (
      <div style={full} data-testid="tv-awards">
        <GoldRoom glow={0.2}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 420, textAlign: 'center' }}>
            <div className="display" style={metalText(150)}>The Awards</div>
          </div>
        </GoldRoom>
      </div>
    );
  if (titles) return <OpeningTitles sinceMs={now - a.at} />;
  const look = LOOK[a.trophy] ?? { accent: '#f7cd68', kicker: 'Distinction' };
  const sinceReveal = a.revealAt ? now - a.revealAt : -1;
  const building = a.revealed && isRecent(a.revealAt, view.serverNow, BUILD_MS + 500) && sinceReveal < BUILD_MS;
  const showWinners = !!(a.revealed && !building && a.winners);
  const startAt = a.index === 0 ? a.at + TITLES_MS : a.at;
  const fresh = isRecent(startAt, view.serverNow, 6000) && now - startAt < 6000;
  const sinceStart = Math.max(0, (now - startAt) / 1000);
  const typed = fresh ? Math.floor(sinceStart * 38) : a.citation.length;
  const nominees = a.nominees ?? [];
  const roam = building ? Math.floor(sinceReveal / 190) % Math.max(1, nominees.length) : -1;
  const kind = TROPHY[a.trophy] ?? 'trophy';
  return (
    <div key={a.index} style={full} data-testid="tv-awards" data-award={a.title} data-revealed={showWinners}>
      <GoldRoom glow={showWinners ? 0.32 : 0.16}>
        <div aria-hidden style={{ ...full, background: `radial-gradient(ellipse 55% 50% at 50% ${showWinners ? 55 : 48}%, ${look.accent}${showWinners ? '40' : '22'}, transparent 70%)` }} />
        {showWinners && <Sunburst colour={`${look.accent}18`} speed={16} size={3600} style={{ top: -1150 }} />}
        {[420, 960, 1500].map((x, i) => (
          <Beam key={x} x={x} angle={(i - 1) * 12} opacity={showWinners ? 0.55 : 0.28} colour={`${look.accent}88`} />
        ))}
        {/* header: which award, of how many, and its category */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 24, display: 'flex', justifyContent: 'center', gap: 22, alignItems: 'center' }}>
          <span className="label" style={{ fontSize: 26, letterSpacing: '0.4em', color: '#f7cd68' }}>{brand.awardsName}</span>
          <span style={{ width: 10, height: 10, borderRadius: 5, background: look.accent }} />
          <span className="label" style={{ fontSize: 26, letterSpacing: '0.4em', color: look.accent }}>{look.kicker} · {a.index + 1} of {a.total}</span>
        </div>
        <motion.div initial={fresh ? { y: -40, opacity: 0, letterSpacing: '0.5em' } : false} animate={{ y: 0, opacity: 1, letterSpacing: '0.03em' }} transition={{ duration: 1.1 }} style={{ position: 'absolute', left: 0, right: 0, top: 80, textAlign: 'center' }}>
          <div className="display" data-testid="tv-award-title" style={{ ...metalText(a.title.length > 18 ? 120 : 150, 'gold', 0.4) }}>{a.title}</div>
          <div className="serif" style={{ fontSize: 46, color: '#f5ecd7', marginTop: 16, minHeight: 56 }}>
            “{a.citation.slice(0, typed)}
            {typed < a.citation.length ? <span style={{ opacity: 0.6 }}>▍</span> : '”'}
          </div>
        </motion.div>
        {!showWinners && (
          <>
            {/* the trophy on its pedestal — or, during the drumroll, the envelope */}
            <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center' }}>
              {building ? (
                <Envelope accent={look.accent} t={sinceReveal / BUILD_MS} />
              ) : (
                <motion.div initial={fresh ? { y: 300, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.2, delay: 0.5, ease: [0.2, 0.8, 0.2, 1] }}>
                  <Glossy3D kind={kind} size={400} spin={0.7} />
                </motion.div>
              )}
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center' }}>
              <motion.div animate={{ opacity: building ? [0.6, 1, 0.6] : 1 }} transition={{ duration: 0.4, repeat: building ? Infinity : 0 }} className="label" style={{ fontSize: 30, letterSpacing: '0.55em', color: look.accent }}>
                {building ? 'And the award goes to…' : 'The nominees'}
              </motion.div>
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 760, display: 'flex', justifyContent: 'center', gap: 70 }} data-testid="tv-award-nominees">
              {nominees.map((n, i) => (
                <motion.div key={n.id} initial={fresh ? { y: 120, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 1.2 + i * 0.15 }} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', filter: building ? `brightness(${i === roam ? 1.25 : 0.45})` : undefined }}>
                  {i === roam && <Pool x={85} y={190} w={260} opacity={1} colour={`${look.accent}cc`} />}
                  <div style={{ padding: 6, background: i === roam ? look.accent : 'rgba(247,205,104,0.5)', borderRadius: '50%' }}>
                    <Portrait src={n.portrait} name={n.name} colour={n.colour} size={160} border={4} shadow={false} />
                  </div>
                  <div className="display" style={{ fontSize: 36, color: '#f5ecd7', textTransform: 'uppercase', marginTop: 8 }}>{n.name}</div>
                </motion.div>
              ))}
            </div>
          </>
        )}
        {showWinners && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 60 }} data-testid="tv-award-winners">
            <motion.div initial={{ x: -200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.2 }}>
              <Glossy3D kind={kind} size={a.winners!.length > 1 ? 300 : 400} spin={1.1} />
            </motion.div>
            {a.winners!.map((w, i) => {
              const sz = a.winners!.length > 1 ? 280 : 360;
              return (
                <motion.div key={w.id} initial={{ scale: 0, rotate: -14 }} animate={{ scale: 1, rotate: i % 2 ? 2 : -2 }} transition={{ ...spring.slam, delay: i * 0.2 }} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, position: 'relative' }}>
                  <motion.div aria-hidden animate={{ rotate: 360 }} transition={{ duration: 18, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', left: -30, top: -30, width: sz + 76, height: sz + 76, borderRadius: '50%', border: `6px dashed ${look.accent}`, opacity: 0.8 }} />
                  <div style={{ padding: 14, borderRadius: '50%', background: `linear-gradient(135deg, #fff1b8, ${look.accent}, #c99a2e)`, border: `7px solid ${INK}`, boxShadow: `0 0 90px ${look.accent}aa` }}>
                    <Portrait src={w.portrait} name={w.name} colour={w.colour} size={sz} border={7} shadow={false} />
                  </div>
                  <NamePlate name={w.name} colour={w.colour} size={a.winners!.length > 1 ? 70 : 92} delay={0.35} testid="tv-award-winner" />
                </motion.div>
              );
            })}
          </div>
        )}
        {showWinners && a.stat && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.8 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 44, textAlign: 'center' }}>
            <span className="display" data-testid="tv-award-stat" style={{ fontSize: 56, color: INK, background: look.accent, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '6px 34px 12px', textTransform: 'uppercase' }}>{a.stat}</span>
          </motion.div>
        )}
        <Particles preset="gold" intensity={showWinners ? 1.5 : 0.6} />
        {showWinners && isRecent(a.revealAt, view.serverNow, BUILD_MS + 6000) && (
          <>
            <Particles preset="cannons" burstAt={50} colors={[look.accent, '#f7cd68', '#fff1b8', '#ffffff']} />
            <Particles preset="confetti" intensity={0.9} colors={[look.accent, '#f7cd68', '#ffffff']} />
          </>
        )}
      </GoldRoom>
      {showWinners && sinceReveal < BUILD_MS + 1200 && (
        <>
          <Flash id={`aw-${a.index}`} />
          <Shockwave id={`aws-${a.index}`} x={960} y={520} colour={`${look.accent}`} />
        </>
      )}
    </div>
  );
}

/** "The Big Fam Quiz Awards" opening titles: light curtains part, the name forges, a laurel of beams. */
function OpeningTitles({ sinceMs }: { sinceMs: number }) {
  const t = sinceMs / 1000;
  const part = Math.min(1, t / 1.4);
  return (
    <div style={full} data-testid="tv-awards" data-stage="titles">
      <GoldRoom glow={0.3}>
        <Sunburst colour="rgba(247,205,104,0.07)" speed={20} size={3600} style={{ top: -1300 }} />
        {Array.from({ length: 9 }, (_, i) => (
          <Beam key={i} x={160 + i * 200} angle={(i - 4) * 7} opacity={0.4} />
        ))}
        <motion.div initial={{ scale: 1.8, opacity: 0, letterSpacing: '0.7em', filter: 'blur(18px)' }} animate={{ scale: 1, opacity: 1, letterSpacing: '0.06em', filter: 'blur(0px)' }} transition={{ duration: 1.6, delay: 0.7, ease: [0.2, 0.8, 0.2, 1] }} style={{ position: 'absolute', left: 0, right: 0, top: 330, textAlign: 'center' }}>
          <div className="label" style={{ fontSize: 34, letterSpacing: '0.6em', color: 'rgba(247,205,104,0.85)' }}>Live · {brand.showDate}</div>
          <div className="display" style={{ ...metalText(170, 'gold', 0.6), marginTop: 20 }}>{brand.awardsName}</div>
          <div className="serif" style={{ fontSize: 50, color: '#f5ecd7', marginTop: 26 }}>Honouring excellence. Mostly the opposite.</div>
        </motion.div>
        <Particles preset="gold" intensity={1.3} />
      </GoldRoom>
      {/* the curtains of light parting */}
      <div aria-hidden style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 960 * (1 - part), background: 'linear-gradient(90deg, #000 60%, #3a2a05)', borderRight: '4px solid #f7cd68' }} />
      <div aria-hidden style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 960 * (1 - part), background: 'linear-gradient(270deg, #000 60%, #3a2a05)', borderLeft: '4px solid #f7cd68' }} />
    </div>
  );
}

/** The envelope: slides up, the flap opens, the card rises (over the drumroll). `t` = 0..1. */
function Envelope({ accent, t }: { accent: string; t: number }) {
  const flap = Math.min(1, Math.max(0, (t - 0.25) / 0.3));
  const card = Math.min(1, Math.max(0, (t - 0.5) / 0.45));
  const shake = Math.sin(t * 120) * 4 * (1 - card);
  return (
    <div style={{ position: 'relative', width: 520, height: 360, marginTop: 40, transform: `translateX(${shake}px)` }} aria-hidden>
      <div style={{ position: 'absolute', left: 40, right: 40, top: 40 - 200 * card, height: 240, background: '#fffaf0', border: `5px solid ${INK}`, display: 'grid', placeItems: 'center' }}>
        <span className="display" style={{ fontSize: 46, color: INK, letterSpacing: '0.2em' }}>★ ★ ★</span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, background: 'linear-gradient(160deg, #fff1b8, #f7cd68 40%, #b8860b)', border: `6px solid ${INK}`, boxShadow: `0 0 80px ${accent}88` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 60, height: 170, transformOrigin: '50% 0%', transform: `perspective(800px) rotateX(${180 * flap}deg)`, background: 'linear-gradient(180deg, #e9b94a, #c99a2e)', clipPath: 'polygon(0 0, 100% 0, 50% 100%)', border: `6px solid ${INK}` }} />
      <div style={{ position: 'absolute', left: 230, top: 170, width: 60, height: 60, borderRadius: '50%', background: '#a3001b', border: `4px solid ${INK}`, opacity: 1 - flap }} />
    </div>
  );
}
