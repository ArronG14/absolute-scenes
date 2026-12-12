/**
 * END OF GAMES (12 Dec): competitive play is over — the night isn't. A final
 * whistle, every game of the running order stamped FULL TIME in turn, the
 * scoreboard lights switched off (no standings, no winner), then the promise
 * of what's next. Holds until the Host begins the awards.
 */
import { motion } from 'motion/react';
import { brand } from '../../../config/brand';
import type { TvView } from '../../../shared/types';
import { Particles } from '../../components/Particles';
import { isRecent } from '../../design/motion';
import { useShowCue } from '../AudioDirector';
import { full } from '../kit';
import { Beam, GoldRoom, metalText } from './stage';

export function EndOfGames({ view }: { view: TvView }) {
  const at = view.production.phaseAt;
  const fresh = isRecent(at, view.serverNow, 8000);
  useShowCue('refWhistle', at, view.serverNow, 300);
  useShowCue('stadiumCheer', at, view.serverNow, 1400);
  useShowCue('slam', at, view.serverNow, 3600);
  const games = view.lineup.filter((g) => g.implemented && !g.disabled);
  const d = (s: number) => (fresh ? s : 0);
  const words = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const count = words[games.length] ?? String(games.length);
  return (
    <div style={full} data-testid="tv-transition-awards">
      <GoldRoom glow={0.16}>
        {[300, 960, 1620].map((x, i) => (
          <motion.div key={x} initial={fresh ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: d(4 + i * 0.25), duration: 1 }}>
            <Beam x={x} angle={(i - 1) * 10} opacity={0.45} />
          </motion.div>
        ))}
        {/* the running order, each game stamped as it "finishes" */}
        <div style={{ position: 'absolute', left: 110, right: 110, top: 70, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16 }}>
          {games.map((g, i) => (
            <motion.div key={g.id} initial={fresh ? { opacity: 0, y: -30 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(0.2 + i * 0.07) }} style={{ position: 'relative', padding: '10px 14px 12px', border: '3px solid rgba(247,205,104,0.45)', background: 'rgba(247,205,104,0.06)', height: 92, overflow: 'hidden' }}>
              <div className="display" style={{ fontSize: 26, color: 'rgba(247,205,104,0.85)' }}>{String(g.code).padStart(2, '0')}</div>
              <div className="display" style={{ fontSize: 24, color: '#f5ecd7', textTransform: 'uppercase', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.title}</div>
              <motion.div initial={fresh ? { scale: 2.6, opacity: 0, rotate: -24 } : false} animate={{ scale: 1, opacity: 1, rotate: -9 }} transition={{ type: 'spring', stiffness: 600, damping: 20, delay: d(1.1 + i * 0.16) }} className="display" style={{ position: 'absolute', right: 8, bottom: 6, fontSize: 24, color: '#1a1714', background: '#f7cd68', padding: '0 10px 3px', border: '3px solid #1a1714' }}>
                Full time
              </motion.div>
            </motion.div>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center' }}>
          <motion.div initial={fresh ? { scale: 3, opacity: 0, filter: 'blur(20px)' } : false} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 380, damping: 22, delay: d(3.4) }} className="display" data-testid="tv-end-of-games" style={{ ...metalText(200, 'gold', 0.55) }}>
            The games are over
          </motion.div>
          <motion.div initial={fresh ? { opacity: 0, y: 40 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(5.2), duration: 1 }} className="serif" style={{ fontSize: 64, color: '#f5ecd7', marginTop: 26 }}>
            {count} games. Every point counted.
          </motion.div>
          <motion.div initial={fresh ? { opacity: 0, letterSpacing: '0.9em' } : false} animate={{ opacity: 1, letterSpacing: '0.22em' }} transition={{ delay: d(6.6), duration: 1.6 }} className="display" style={{ ...metalText(84, 'gold', 0.35), marginTop: 34 }}>
            But the night is far from over
          </motion.div>
        </div>
        <motion.div initial={fresh ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: d(8.4), duration: 1.2 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 44, textAlign: 'center' }}>
          <span className="label" style={{ fontSize: 30, letterSpacing: '0.5em', color: 'rgba(247,205,104,0.9)', padding: '10px 30px', border: '2px solid rgba(247,205,104,0.6)' }}>Next · {brand.awardsName}</span>
        </motion.div>
        <Particles preset="gold" intensity={0.7} />
      </GoldRoom>
    </div>
  );
}
