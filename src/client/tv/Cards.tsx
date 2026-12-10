/**
 * The Host's Disciplinary Powers on the TV: the opening explainer (after the House Rules) and the card takeover.
 * Football disciplinary meets the show's flat, outlined, retro-editorial look. Timing derives from the overlay's
 * server timestamp (recent-only sounds; a reconnecting TV shows the settled composition).
 */
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { CARD_OPTIONS, type CardColour } from '../../shared/cards';
import { playCue } from '../audio/showAudio';
import { Portrait } from '../components/Portrait';
import { isRecent, spring } from '../design/motion';
import { useServerNow, type ShowClient } from '../net/client';
import { Big, CREAM, INK, NamePlate, RED, Stripes, full, useSettled } from './kit';

const CARD_YELLOW = '#ffd23f';
const CARD_RED = '#e0241b';
const PITCH = '#1f6b3a';
const PITCH_2 = '#22783f';

/** A referee's card, held up: flat, outlined, a little worn. */
function RefCard({ colour, w = 300, tilt = -8, slam = true, delay = 0, testid }: { colour: CardColour; w?: number; tilt?: number; slam?: boolean; delay?: number; testid?: string }) {
  const bg = colour === 'red' ? CARD_RED : CARD_YELLOW;
  return (
    <motion.div
      data-testid={testid}
      initial={slam ? { y: 500, rotate: tilt * 3, rotateY: 80, scale: 0.6 } : false}
      animate={{ y: 0, rotate: tilt, rotateY: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: colour === 'red' ? 420 : 300, damping: colour === 'red' ? 13 : 16, delay }}
      style={{ width: w, height: w * 1.38, background: bg, border: `${Math.round(w / 34)}px solid ${INK}`, borderRadius: w / 18, boxShadow: `${w / 14}px ${w / 14}px 0 ${INK}`, position: 'relative', transformPerspective: 900 }}
    >
      <div style={{ position: 'absolute', left: '12%', top: '8%', width: '30%', height: '6%', background: 'rgba(255,255,255,0.45)', borderRadius: 6, transform: 'rotate(-8deg)' }} />
    </motion.div>
  );
}

/** The penalty menu as chips. */
function Options({ colour, size = 40, delay = 0 }: { colour: CardColour; size?: number; delay?: number }) {
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      {CARD_OPTIONS[colour].map((o, i) => (
        <motion.span key={o.id} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: delay + i * 0.12 }} className="display" data-testid={`ov-card-option-${o.id}`} style={{ background: CREAM, color: INK, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '6px 18px 4px', fontSize: size, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
          {o.shots ? '🥃 ' : ''}{o.label}
        </motion.span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the card takeover

export function CardTakeover({ d, shownAt, serverNow }: { d: Record<string, any>; shownAt: number | null; serverNow: number }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const red = d.card === 'red';
  const fresh = isRecent(shownAt, serverNow, 4000);
  const settled = useSettled(shownAt, serverNow, red ? 9500 : 7000); // the card's entrance, then still
  const played = useRef(false);
  useEffect(() => {
    if (played.current || !fresh) return;
    played.current = true;
    playCue(red ? 'refWhistleRed' : 'refWhistle', { duck: true });
    if (red) {
      const t = setTimeout(() => playCue('gasp', { gain: 0.8 }), 900);
      return () => clearTimeout(t);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const bg = red ? '#5c0c08' : INK;
  const accent = red ? CARD_RED : CARD_YELLOW;
  return (
    <motion.div data-testid="ov-card" data-card={d.card} style={{ ...full, background: bg }} animate={red && fresh ? { x: [0, -26, 22, -14, 10, 0] } : undefined} transition={{ duration: 0.5, delay: 0.55 }}>
      {/* Stripes top and bottom; red strobes. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 64, borderBottom: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={accent} b={INK} animate={!settled} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 64, borderTop: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={accent} b={INK} animate={!settled} /></div>
      {red && !settled && <motion.div animate={{ opacity: [0, 0.5, 0, 0.35, 0] }} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 0.6 }} style={{ ...full, background: CARD_RED }} />}
      {/* The card itself, held up high on the left (it waves for the entrance, then holds still). */}
      <div style={{ position: 'absolute', left: 120, top: 150 }}>
        <motion.div animate={settled ? { rotate: 0 } : { rotate: [0, red ? 2.5 : 1.5, 0] }} transition={settled ? { duration: 0.4 } : { duration: red ? 0.5 : 1.2, repeat: Infinity }}>
          <RefCard colour={d.card} w={red ? 400 : 340} tilt={red ? -10 : -7} slam={fresh} testid="ov-card-card" />
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 640, right: 90, top: 110 }}>
        <Big size={red ? 230 : 190} colour={accent} from={fresh ? 'slam' : 'none'} testid="ov-card-title" style={{ textAlign: 'left' }}>
          {red ? 'Red card' : 'Yellow card'}
        </Big>
        <motion.div initial={fresh ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="display" style={{ fontSize: 40, color: CREAM, letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: 4 }}>
          {red ? 'Gross misconduct' : 'Minor misconduct'}
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 640, right: 90, top: 420, display: 'flex', alignItems: 'center', gap: 44 }}>
        <motion.div initial={fresh ? { scale: 0, rotate: -12 } : false} animate={{ scale: 1, rotate: -3 }} transition={{ ...spring.pop, delay: 0.7 }} style={{ textAlign: 'center', flex: 'none' }}>
          <Portrait src={d.portrait} name={d.name} colour={d.colour} size={250} shape="mugshot" />
          <div style={{ marginTop: -12, position: 'relative' }}>
            <NamePlate name={d.name} colour={d.colour} size={60} delay={0.9} testid="ov-card-name" />
          </div>
        </motion.div>
        <motion.div initial={fresh ? { x: 260, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 1.0 }} style={{ flex: 1, background: CREAM, color: INK, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${accent}`, padding: '18px 30px 24px', transform: 'rotate(1.2deg)' }}>
          <div className="label" style={{ fontSize: 26, color: red ? RED : '#8a6500' }}>Offence</div>
          <div className="serif" data-testid="ov-card-reason" style={{ fontSize: String(d.reason ?? '').length > 40 ? 50 : 62, lineHeight: 1.1, fontStyle: 'italic' }}>{d.reason}</div>
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 640, right: 90, top: 840 }}>
        <motion.div initial={fresh ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} className="display" style={{ fontSize: 34, color: CREAM, textTransform: 'uppercase', marginBottom: 12 }}>
          Choose your punishment
        </motion.div>
        <Options colour={d.card} size={red ? 44 : 40} delay={fresh ? 1.6 : 0} />
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------- the opening explainer

/** Beat times (s) for the explainer — host-paced overall (it holds on the last frame until Continue). */
const BEATS = { notShield: 0, dickhead: 2.4, introducing: 6, yellow: 8.6, red: 12, final: 15.8 };

export function CardsIntro({ shownAt, client }: { shownAt: number | null; client: ShowClient }) {
  const now = useServerNow(client, 200);
  const t = shownAt ? (now - shownAt) / 1000 : 99;
  const fresh = shownAt !== null && now - shownAt < 4000;
  const after = (b: number) => t >= b;
  const cued = useRef(new Set<string>());
  useEffect(() => {
    if (shownAt === null || now - shownAt > 25_000) return;
    const cue = (key: string, b: number, name: string, opts: { gain?: number } = {}) => {
      if (t >= b && t < b + 2 && !cued.current.has(key)) {
        cued.current.add(key);
        playCue(name, { duck: true, ...opts });
      }
    };
    cue('shield', BEATS.notShield + 0.1, 'bassImpact');
    cue('dick', BEATS.dickhead + 0.1, 'gasp', { gain: 0.7 });
    cue('intro', BEATS.introducing + 0.1, 'drumrollShort');
    cue('yellow', BEATS.yellow + 0.1, 'refWhistle');
    cue('red', BEATS.red + 0.1, 'refWhistleRed');
    cue('final', BEATS.final + 0.1, 'gavel');
  });
  const opening = !after(BEATS.yellow);
  return (
    <div data-testid="ov-cards-intro" data-beat={after(BEATS.final) ? 'final' : after(BEATS.red) ? 'red' : after(BEATS.yellow) ? 'yellow' : after(BEATS.introducing) ? 'introducing' : 'opening'} style={{ ...full, background: PITCH }}>
      {/* A mown pitch: flat stripes and the halfway line. */}
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: i * 160, width: 160, background: i % 2 ? PITCH_2 : PITCH }} />
      ))}
      <div style={{ position: 'absolute', left: 956, top: 0, bottom: 0, width: 8, background: 'rgba(255,255,255,0.35)' }} />
      <div style={{ position: 'absolute', left: 760, top: 340, width: 400, height: 400, borderRadius: '50%', border: '8px solid rgba(255,255,255,0.35)' }} />
      {opening ? (
        <div style={{ position: 'absolute', left: 120, right: 120, top: 150, display: 'flex', flexDirection: 'column', gap: 50, alignItems: 'center', textAlign: 'center' }}>
          {after(BEATS.notShield) && (
            <Big size={128} colour={CREAM} from={fresh ? 'slam' : 'none'} testid="ov-cards-not-shield">The House Rules are not a shield.</Big>
          )}
          {after(BEATS.dickhead) && (
            <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.soft} className="serif" style={{ fontSize: 64, lineHeight: 1.15, fontStyle: 'italic', color: CREAM, maxWidth: 1400, background: INK, padding: '14px 34px 18px', border: `6px solid ${CREAM}` }}>
              Just because you haven’t broken a rule doesn’t mean you’re not being a dickhead.
            </motion.div>
          )}
          {after(BEATS.introducing) && (
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} style={{ background: CARD_YELLOW, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '12px 40px 6px', transform: 'rotate(-1.5deg)' }}>
              <div className="display" style={{ fontSize: 34, letterSpacing: '0.3em', color: INK }}>INTRODUCING</div>
              <div className="display" style={{ fontSize: 92, lineHeight: 0.95, color: INK, textTransform: 'uppercase' }}>The Host’s Disciplinary Powers</div>
            </motion.div>
          )}
        </div>
      ) : (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 46, textAlign: 'center' }}>
            <div className="display" style={{ fontSize: 66, color: CREAM, textTransform: 'uppercase', textShadow: `5px 5px 0 ${INK}` }}>The Host’s Disciplinary Powers</div>
          </div>
          {[
            { c: 'yellow' as const, at: BEATS.yellow, x: 110, title: 'Yellow card', sub: 'Minor misconduct' },
            { c: 'red' as const, at: BEATS.red, x: 990, title: 'Red card', sub: 'Gross misconduct' },
          ].map((p) =>
            after(p.at) ? (
              <div key={p.c} data-testid={`ov-cards-intro-${p.c}`} style={{ position: 'absolute', left: p.x, top: 170, width: 820, display: 'flex', gap: 34 }}>
                <RefCard colour={p.c} w={p.c === 'red' ? 250 : 230} tilt={p.c === 'red' ? 8 : -8} slam={t - p.at < 3} />
                <motion.div initial={t - p.at < 3 ? { x: 120, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.3 }} style={{ flex: 1, paddingTop: 10 }}>
                  <div className="display" style={{ fontSize: p.c === 'red' ? 100 : 88, lineHeight: 0.92, color: p.c === 'red' ? CARD_RED : CARD_YELLOW, textTransform: 'uppercase', textShadow: `6px 6px 0 ${INK}` }}>{p.title}</div>
                  <div className="display" style={{ fontSize: 38, color: CREAM, textTransform: 'uppercase', margin: '8px 0 20px' }}>{p.sub}</div>
                  <div className="display" style={{ fontSize: 28, color: CREAM, opacity: 0.85, textTransform: 'uppercase', marginBottom: 10 }}>Choose your punishment</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
                    <Options colour={p.c} size={36} delay={t - p.at < 3 ? 0.6 : 0} />
                  </div>
                </motion.div>
              </div>
            ) : null,
          )}
          {after(BEATS.final) && (
            <motion.div initial={t - BEATS.final < 3 ? { scale: 2.4, rotate: -14, opacity: 0 } : false} animate={{ scale: 1, rotate: -4, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }} data-testid="ov-cards-final" style={{ position: 'absolute', left: 260, right: 260, top: 830, textAlign: 'center', background: CARD_RED, color: CREAM, border: `10px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '14px 20px 6px' }}>
              <div className="display" style={{ fontSize: 104, lineHeight: 1, textTransform: 'uppercase' }}>The Host’s decision is final.</div>
            </motion.div>
          )}
        </>
      )}
    </div>
  );
}
