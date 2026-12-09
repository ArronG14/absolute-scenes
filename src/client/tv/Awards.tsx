/**
 * The awards ceremony (Phase 2 §7): elegant black-and-gold Oscars staging,
 * spotlights, golden particles, an individual glossy 3D trophy per award,
 * orchestral bed, drumroll and applause — and deliberately insulting
 * citations. The host introduces each award, then presses Reveal: winner(s)
 * with portrait and the real supporting statistic. Never the standings.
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
import { CREAM, GOLD, INK, NamePlate, Spotlights, full } from './kit';

const TROPHY: Record<string, GlossyKind> = { wanted: 'wanted', handcuffs: 'handcuffs', gavel: 'gavel', siren: 'siren', bell: 'bell', shield: 'shield', target: 'target', brain: 'brain', dice: 'dice', piggy: 'piggy', spoon: 'spoon' };
const BUILD_MS = 2600;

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
  const now = useServerNow(client, 200);
  useShowCue('trophyReveal', a?.at, view.serverNow, 200);
  useShowCue('drumRoll', a?.revealAt, view.serverNow);
  useShowCue('applause', a?.revealAt, view.serverNow, BUILD_MS);
  if (!a)
    return (
      <div style={{ ...full, background: '#000' }} data-testid="tv-awards">
        <Spotlights count={4} colour="rgba(247,205,104,0.14)" />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 420, textAlign: 'center' }}>
          <div className="display" style={goldText(150)}>The Awards</div>
        </div>
      </div>
    );
  const sinceReveal = a.revealAt ? now - a.revealAt : -1;
  const building = a.revealed && isRecent(a.revealAt, view.serverNow, BUILD_MS + 500) && sinceReveal < BUILD_MS;
  const showWinners = a.revealed && !building && a.winners;
  const fresh = isRecent(a.at, view.serverNow, 6000);
  return (
    <div key={a.index} style={{ ...full, background: 'radial-gradient(ellipse at 50% 20%, #2a2010 0%, #050403 60%)' }} data-testid="tv-awards" data-award={a.title} data-revealed={!!showWinners}>
      <Spotlights count={5} colour="rgba(247,205,104,0.16)" sweep={10} />
      <Particles preset="gold" intensity={showWinners ? 1.6 : 0.7} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 30, textAlign: 'center' }}>
        <div className="display" style={{ fontSize: 34, color: GOLD, letterSpacing: '0.4em', textTransform: 'uppercase' }}>{brand.awardsName} · {a.index + 1} of {a.total}</div>
      </div>
      <motion.div initial={fresh ? { y: -40, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 100, textAlign: 'center' }}>
        <div className="display" data-testid="tv-award-title" style={{ ...goldText(a.title.length > 18 ? 130 : 160), textTransform: 'uppercase' }}>{a.title}</div>
        <div className="serif" style={{ fontSize: 50, color: CREAM, marginTop: 14 }}>“{a.citation}”</div>
      </motion.div>
      {!showWinners && (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 360, display: 'flex', justifyContent: 'center' }}>
            <motion.div animate={building ? { scale: [1, 1.08, 1] } : undefined} transition={{ duration: 0.3, repeat: Infinity }}>
              <Glossy3D kind={TROPHY[a.trophy] ?? 'trophy'} size={520} spin={building ? 3 : 0.7} />
            </motion.div>
          </div>
          <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: building ? 0.4 : 1.6, repeat: Infinity }} className="serif" style={{ position: 'absolute', left: 0, right: 0, bottom: 60, textAlign: 'center', fontSize: 70, color: GOLD }}>
            And the award goes to…
          </motion.div>
        </>
      )}
      {showWinners && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 330, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 70 }} data-testid="tv-award-winners">
          <Glossy3D kind={TROPHY[a.trophy] ?? 'trophy'} size={a.winners!.length > 1 ? 320 : 440} spin={0.9} />
          {a.winners!.map((w, i) => (
            <motion.div key={w.id} initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: i % 2 ? 2 : -2 }} transition={{ ...spring.slam, delay: i * 0.2 }} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
              <div style={{ padding: 14, borderRadius: '50%', background: 'linear-gradient(135deg, #fff1b8, #c99a2e)', border: `7px solid ${INK}` }}>
                <Portrait src={w.portrait} name={w.name} colour={w.colour} size={a.winners!.length > 1 ? 280 : 380} border={7} shadow={false} />
              </div>
              <NamePlate name={w.name} colour={w.colour} size={a.winners!.length > 1 ? 70 : 96} delay={0.3} testid="tv-award-winner" />
            </motion.div>
          ))}
        </div>
      )}
      {showWinners && a.stat && (
        <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.7 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 50, textAlign: 'center' }}>
          <span className="display" data-testid="tv-award-stat" style={{ fontSize: 58, color: INK, background: GOLD, border: `6px solid ${INK}`, padding: '6px 34px 12px', textTransform: 'uppercase' }}>{a.stat}</span>
        </motion.div>
      )}
    </div>
  );
}
