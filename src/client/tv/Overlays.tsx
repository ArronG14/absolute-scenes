import { motion } from 'motion/react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Overlay } from '../../shared/social';
import { colourById } from '../../shared/palette';
import type { HouseRule, TvView } from '../../shared/types';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { play, setSfxVolume, type Cue } from '../design/sound';
import { mediaUrl, setMusicVolume } from '../media/clips';

/**
 * Whole-show TV layer (docs/10-whole-show.md §8): one global overlay at a time
 * on top of whatever scene is running. The server only puts an overlay on
 * screen at a safe moment and removes it afterwards, so the scene underneath
 * (never unmounted) is exactly as it was. Also plays soundboard cues, applies
 * the host's music/SFX volumes and loops the intermission music.
 */
const INK = '#1a1714';
const CREAM = '#f5ecd7';
const RED = '#e23b2e';
const YELLOW = '#f5b700';
const full: CSSProperties = { position: 'absolute', inset: 0, overflow: 'hidden', zIndex: 90 };

export const colourOf = (id: unknown) => (id === 'ink' ? { hex: INK, ink: CREAM } : colourById(String(id)));

const CUES: Partial<Record<Overlay['kind'], Cue>> = {
  ruleBreak: 'siren',
  headmaster: 'headmaster',
  ruleAnnounce: 'gavel',
  ruleRepealed: 'repeal',
  immunityUnlocked: 'powerUp',
  immunityWaived: 'waived',
  shotTime: 'shotTime',
  var: 'varCheck',
  breakingNews: 'news',
  tvMessage: 'message',
  houseRules: 'gavel',
  leaderboard: 'drumRoll',
};

export function TvSocialLayer({ view }: { view: TvView }) {
  const s = view.social;
  const o = s?.overlay ?? null;
  useOverlayCue(o, view.serverNow);
  useSoundboard(s?.sfx ?? null, view.serverNow);
  useEffect(() => {
    if (!s) return;
    setSfxVolume(s.audio.sfx);
    setMusicVolume(s.audio.music);
  }, [s?.audio.sfx, s?.audio.music]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return null;
  return (
    <>
      {/* No exit fade: a finished takeover vanishes at once (fading exits ghost over the next screen). */}
      {o && <OverlayScreen key={o.id} o={o} view={view} />}
      {o?.kind === 'intermission' && s.intermissionMusic && <LoopMusic src={s.intermissionMusic} volume={s.audio.music} />}
    </>
  );
}

function useOverlayCue(o: Overlay | null, serverNow: number) {
  const played = useRef<string | null>(null);
  const key = o ? `${o.id}:${o.shownAt}:${String(o.data.decision ?? '')}` : null;
  useEffect(() => {
    if (!o || !key || played.current === key) return;
    played.current = key;
    const at = (o.data.decidedAt as number | null) ?? o.shownAt;
    if (!isRecent(at, serverNow, 3000)) return;
    const cue = o.kind === 'var' && o.data.decision ? 'decision' : CUES[o.kind];
    if (cue) play(cue);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

function useSoundboard(sfx: { seq: number; cue: string; at: number } | null, serverNow: number) {
  const last = useRef(sfx?.seq ?? null);
  useEffect(() => {
    if (!sfx || sfx.seq === last.current) return;
    last.current = sfx.seq;
    if (isRecent(sfx.at, serverNow, 3000)) play(sfx.cue as Cue);
  }, [sfx?.seq]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Intermission music: a simple looping element (separate from game clips), at the music volume. */
function LoopMusic({ src, volume }: { src: string; volume: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.volume = volume * 0.6;
  }, [volume]);
  useEffect(() => {
    void ref.current?.play().catch(() => undefined);
  }, []);
  return <audio ref={ref} src={mediaUrl(src)} loop data-testid="intermission-music" />;
}

function OverlayScreen({ o, view }: { o: Overlay; view: TvView }) {
  const d = o.data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  let body: ReactNode = null;
  switch (o.kind) {
    case 'ruleBreak':
      body = <RuleBreak name={d.name} colour={d.colour} title={d.ruleTitle} text={d.ruleText} />;
      break;
    case 'headmaster':
      body = <Headmaster name={d.name} colour={d.colour} count={d.count} />;
      break;
    case 'ruleAnnounce':
      body = <RuleAnnounce d={d} shownAt={o.shownAt} serverNow={view.serverNow} />;
      break;
    case 'ruleRepealed':
      body = <Repealed title={d.title} text={d.text} />;
      break;
    case 'immunityUnlocked':
      body = <Immunity heading="Power unlocked!" sub="Diplomatic Immunity" name={d.name} colour={d.colour} />;
      break;
    case 'immunityWaived':
      body = <Immunity heading="Diplomatic Immunity" sub="Forfeit waived" name={d.name} colour={d.colour} note={`The offence (${d.ruleTitle}) stays on the record.`} />;
      break;
    case 'shotTime':
      body = <ShotTime />;
      break;
    case 'var':
      body = <Var decision={d.decision} />;
      break;
    case 'breakingNews':
      body = <News text={d.text} />;
      break;
    case 'tvMessage':
      body = <Message text={d.text} />;
      break;
    case 'houseRules':
      body = <RulesBoard rules={view.social.rules} max={view.social.maxRules} />;
      break;
    case 'leaderboard':
      body = <Leaderboard rows={d.rows} reveal={d.reveal} shownAt={o.shownAt} serverNow={view.serverNow} />;
      break;
    case 'intermission':
      body = <Intermission />;
      break;
    case 'pause':
      body = <Paused />;
      break;
    case 'technical':
      body = <Technical />;
      break;
  }
  return (
    <motion.div data-testid="tv-overlay" data-kind={o.kind} style={full} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }}>
      {body}
    </motion.div>
  );
}

// ---------------------------------------------------------------- pieces

const Big = ({ children, size = 200, colour = '#fff', rotate = -3, testid }: { children: ReactNode; size?: number; colour?: string; rotate?: number; testid?: string }) => (
  <motion.div data-testid={testid} initial={{ scale: 3, rotate: rotate * 4, opacity: 0 }} animate={{ scale: 1, rotate, opacity: 1 }} transition={spring.slam} className="display" style={{ fontSize: size, lineHeight: 0.88, textTransform: 'uppercase', color: colour, textShadow: inkOutline(Math.max(4, size / 26), INK, size / 13, 24), textAlign: 'center' }}>
    {children}
  </motion.div>
);

function NameSlab({ name, colour, size = 120, testid }: { name: string; colour: string; size?: number; testid?: string }) {
  const c = colourOf(colour);
  return (
    <motion.span data-testid={testid} initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1, rotate: 2 }} transition={{ ...spring.pop, delay: 0.25 }} className="display" style={{ display: 'inline-block', background: c.hex, color: c.ink, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '4px 44px 14px', fontSize: size, textTransform: 'uppercase', lineHeight: 1 }}>
      {name}
    </motion.span>
  );
}

function RuleCard({ title, text, children, tilt = -1.5 }: { title: string; text: string; children?: ReactNode; tilt?: number }) {
  return (
    <div style={{ position: 'relative', background: CREAM, color: INK, border: `8px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '22px 44px 30px', maxWidth: 1500, transform: `rotate(${tilt}deg)`, textAlign: 'center' }}>
      <div className="display" style={{ fontSize: title.length > 22 ? 84 : 110, lineHeight: 0.95, textTransform: 'uppercase' }}>{title}</div>
      <div className="serif" style={{ fontSize: 46, lineHeight: 1.2, marginTop: 14 }}>{text}</div>
      {children}
    </div>
  );
}

const Stripes = ({ a, b, opacity = 1 }: { a: string; b: string; opacity?: number }) => (
  <div aria-hidden style={{ position: 'absolute', inset: 0, opacity, background: `repeating-linear-gradient(-45deg, ${a} 0 70px, ${b} 70px 140px)` }} />
);

function RuleBreak({ name, colour, title, text }: { name: string; colour: string; title: string; text: string }) {
  return (
    <div style={{ ...full, background: RED }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 90, borderBottom: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={YELLOW} b={INK} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 90, borderTop: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={YELLOW} b={INK} /></div>
      {[260, 1660].map((x, i) => (
        <motion.div key={x} aria-hidden animate={{ scale: [1, 1.12, 1], opacity: [1, 0.75, 1] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.5 }} style={{ position: 'absolute', left: x - 110, top: 170, width: 220, height: 220, borderRadius: '50%', background: i ? '#2f4fd8' : YELLOW, border: `10px solid ${INK}` }} />
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }}>
        <Big size={230} testid="ov-rule-break">Rule break!</Big>
        <NameSlab name={name} colour={colour} testid="ov-offender" />
        <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.5 }}>
          <RuleCard title={title} text={text} />
        </motion.div>
      </div>
    </div>
  );
}

function Headmaster({ name, colour, count }: { name: string; colour: string; count: number }) {
  return (
    <div style={{ ...full, background: '#2f4fd8' }}>
      <motion.div aria-hidden initial={{ y: -300 }} animate={{ y: 0 }} transition={spring.slam} style={{ position: 'absolute', right: 160, top: 120, fontSize: 260 }}>🫳</motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 290, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 50 }}>
        <Big size={220} colour={YELLOW} testid="ov-headmaster">Headmaster!</Big>
        <NameSlab name={name} colour={colour} />
        <div className="display" style={{ fontSize: 80, color: '#fff', textShadow: inkOutline(4, INK, 8), textTransform: 'uppercase' }}>was last to notice · {count === 1 ? 'first offence' : `${count} times now`}</div>
      </div>
    </div>
  );
}

function RuleAnnounce({ d, shownAt, serverNow }: { d: Record<string, any>; shownAt: number | null; serverNow: number }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const repealed = d.repealed as { title: string; text: string } | null;
  // With a replacement: the old rule gets REPEALED first, then the new law slams in.
  const stamp = repealed && isRecent(shownAt, serverNow, 2400);
  if (stamp) return <Repealed title={repealed.title} text={repealed.text} />;
  const author = colourOf(d.authorColour);
  return (
    <div style={{ ...full, background: YELLOW }}>
      <Stripes a="transparent" b="rgba(26,23,20,0.06)" />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 90, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }}>
        <Big size={150} colour="#fff" testid="ov-new-rule">New House Rule!</Big>
        <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring.pop, delay: 0.35 }}>
          <RuleCard title={d.title} text={d.text} />
        </motion.div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="display" style={{ fontSize: 56, textTransform: 'uppercase', color: INK }}>
          By order of <span style={{ background: author.hex, color: author.ink, border: `5px solid ${INK}`, padding: '0 16px 4px' }}>{d.authorName}</span>
          <span className="serif" style={{ textTransform: 'none' }}> · {d.originTitle === 'The host' ? 'the host' : `winner of ${d.originTitle}`}</span>
        </motion.div>
      </div>
    </div>
  );
}

function Repealed({ title, text }: { title: string; text: string }) {
  return (
    <div style={{ ...full, background: INK }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 230, display: 'flex', justifyContent: 'center' }}>
        <div style={{ opacity: 0.85 }}>
          <RuleCard title={title} text={text} tilt={2} />
        </div>
      </div>
      <motion.div data-testid="ov-repealed" initial={{ scale: 4, rotate: -40, opacity: 0 }} animate={{ scale: 1, rotate: -14, opacity: 1 }} transition={{ ...spring.slam, delay: 0.3 }} className="display" style={{ position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', fontSize: 260, color: RED, textShadow: inkOutline(8, INK, 0, 24), textTransform: 'uppercase' }}>
        Repealed!
      </motion.div>
    </div>
  );
}

function Shield({ size = 300 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 100 115" aria-hidden>
      <path d="M50 4 L92 18 L88 62 Q80 96 50 111 Q20 96 12 62 L8 18 Z" fill={YELLOW} stroke={INK} strokeWidth="6" />
      <path d="M50 22 L74 30 L71 60 Q66 82 50 92 Q34 82 29 60 L26 30 Z" fill="#2f4fd8" stroke={INK} strokeWidth="4" />
      <text x="50" y="68" textAnchor="middle" fontSize="30" fontWeight="900" fill="#fff">DI</text>
    </svg>
  );
}

function Immunity({ heading, sub, name, colour, note }: { heading: string; sub: string; name: string; colour: string; note?: string }) {
  return (
    <div style={{ ...full, background: '#36c28a' }}>
      <motion.div aria-hidden initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={spring.slam} style={{ position: 'absolute', left: 140, top: 250 }}>
        <Shield size={360} />
      </motion.div>
      <div style={{ position: 'absolute', left: 600, right: 100, top: 200, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 30 }}>
        <Big size={150} testid="ov-immunity">{heading}</Big>
        <div className="display" style={{ fontSize: 90, textTransform: 'uppercase', color: INK }}>{sub}</div>
        <NameSlab name={name} colour={colour} size={100} />
        {note && <div className="serif" style={{ fontSize: 44, color: INK }}>{note}</div>}
      </div>
    </div>
  );
}

function ShotTime() {
  return (
    <div style={{ ...full, background: '#ff4f8b' }}>
      <Stripes a="transparent" b="rgba(255,255,255,0.12)" />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 230, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40 }}>
        <motion.div aria-hidden animate={{ rotate: [-10, 10, -10] }} transition={{ duration: 1.2, repeat: Infinity }} style={{ fontSize: 200 }}>🥂</motion.div>
        <Big size={240} colour={YELLOW} testid="ov-shot-time">Shot time!</Big>
        <div className="serif" style={{ fontSize: 56, color: '#fff' }}>Cheers! Totally optional — water and soft drinks count.</div>
      </div>
    </div>
  );
}

function Var({ decision }: { decision: 'stands' | 'overturned' | null }) {
  return (
    <div style={{ ...full, background: '#121630', color: CREAM }}>
      <div aria-hidden style={{ position: 'absolute', inset: 60, border: `6px solid ${CREAM}`, opacity: 0.4 }} />
      {!decision && (
        <motion.div aria-hidden animate={{ y: [0, 900, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', left: 60, right: 60, top: 60, height: 10, background: '#36c28a', opacity: 0.8 }} />
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 220, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 50 }}>
        <div className="display" style={{ fontSize: 120, letterSpacing: '0.08em', color: '#36c28a' }}>VAR CHECK</div>
        {decision ? (
          <Big size={200} colour={decision === 'stands' ? '#36c28a' : RED} testid="ov-var-decision">{decision === 'stands' ? 'Decision stands' : 'Overturned!'}</Big>
        ) : (
          <motion.div data-testid="ov-var-reviewing" animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }} className="display" style={{ fontSize: 110, textTransform: 'uppercase' }}>
            Reviewing…
          </motion.div>
        )}
      </div>
    </div>
  );
}

function News({ text }: { text: string }) {
  return (
    <div style={{ ...full, background: '#1d2340' }}>
      <motion.div initial={{ x: -1920 }} animate={{ x: 0 }} transition={spring.slam} style={{ position: 'absolute', left: 0, right: 0, top: 260, background: RED, borderTop: `8px solid ${INK}`, borderBottom: `8px solid ${INK}`, padding: '10px 100px 18px' }}>
        <span className="display" style={{ fontSize: 120, color: '#fff', textTransform: 'uppercase' }}>Breaking news</span>
      </motion.div>
      <motion.div data-testid="ov-news-text" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="display" style={{ position: 'absolute', left: 100, right: 100, top: 470, fontSize: text.length > 80 ? 70 : 96, lineHeight: 1.05, color: '#fff', textTransform: 'uppercase' }}>
        {text}
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 90, background: YELLOW, borderTop: `8px solid ${INK}`, overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
        <motion.div animate={{ x: ['0%', '-50%'] }} transition={{ duration: 18, repeat: Infinity, ease: 'linear' }} className="display" style={{ whiteSpace: 'nowrap', fontSize: 50, color: INK }}>
          {Array.from({ length: 6 }, () => `${text}  ✦  `).join('')}
        </motion.div>
      </div>
    </div>
  );
}

function Message({ text }: { text: string }) {
  return (
    <div style={{ ...full, background: 'rgba(26,23,20,0.55)', display: 'grid', placeItems: 'center' }}>
      <motion.div data-testid="ov-message" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: -1 }} transition={spring.pop} className="display" style={{ background: CREAM, color: INK, border: `8px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '30px 60px 40px', fontSize: text.length > 60 ? 80 : 110, lineHeight: 1, maxWidth: 1500, textAlign: 'center', textTransform: 'uppercase' }}>
        {text}
      </motion.div>
    </div>
  );
}

export function RulesBoard({ rules, max }: { rules: HouseRule[]; max: number }) {
  return (
    <div style={{ ...full, background: YELLOW }} data-testid="ov-house-rules">
      <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 60, textAlign: 'center', fontSize: 130, color: '#fff', textShadow: inkOutline(6, INK, 12, 24), textTransform: 'uppercase' }}>The House Rules</div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 250, display: 'flex', flexDirection: 'column', gap: 26 }}>
        {rules.length === 0 && <div className="display" style={{ fontSize: 80, textAlign: 'center', color: INK }}>No House Rules in force (yet…)</div>}
        {rules.map((r, i) => (
          <motion.div key={r.id} initial={{ x: -300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: i * 0.2 }} style={{ background: CREAM, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '14px 30px 18px', display: 'flex', gap: 26, alignItems: 'center' }}>
            <span className="display" style={{ fontSize: 90, width: 70, color: '#2f4fd8' }}>{i + 1}</span>
            <div style={{ flex: 1 }}>
              <div className="display" style={{ fontSize: 60, textTransform: 'uppercase', lineHeight: 1 }}>{r.title}</div>
              <div style={{ fontSize: 32, fontWeight: 650, marginTop: 6 }}>{r.text}</div>
            </div>
            <span style={{ fontSize: 26, fontWeight: 800, width: 260, textAlign: 'right' }}>by {r.authorName}</span>
          </motion.div>
        ))}
        <div style={{ fontSize: 28, fontWeight: 700, textAlign: 'center', color: INK }}>{rules.length} of {max} slots · they apply to everyone, the host included</div>
      </div>
    </div>
  );
}

function Leaderboard({ rows, reveal, shownAt, serverNow }: { rows: { id: string; name: string; colour: string; score: number; rank: number }[]; reveal: number; shownAt: number | null; serverNow: number }) {
  const fresh = isRecent(shownAt, serverNow, 6000);
  const order = [...rows].reverse(); // third → second → first
  return (
    <div style={{ ...full, background: '#1d2340' }} data-testid="ov-leaderboard">
      <div className="display" style={{ position: 'absolute', left: 100, top: 70, fontSize: 120, color: YELLOW, textShadow: inkOutline(5, INK, 10, 24), textTransform: 'uppercase' }}>The standings</div>
      <div style={{ position: 'absolute', right: 100, top: 100, fontSize: 36, fontWeight: 800, color: CREAM }}>Reveal #{reveal}</div>
      <div style={{ position: 'absolute', left: 100, right: 100, top: 300, display: 'flex', flexDirection: 'column', gap: 30 }}>
        {order.map((r, k) => {
          const c = colourOf(r.colour);
          return (
            <motion.div key={r.id} data-testid={`ov-standing-${r.name}`} data-rank={r.rank} initial={fresh ? { x: -1500 } : false} animate={{ x: 0 }} transition={{ ...spring.soft, delay: fresh ? 0.6 + k * 1.3 : 0 }} style={{ order: rows.indexOf(r), display: 'flex', alignItems: 'center', gap: 34, background: c.hex, color: c.ink, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '10px 40px' }}>
              <span className="display" style={{ fontSize: 110, width: 120 }}>{r.rank}</span>
              <span className="display" style={{ flex: 1, fontSize: 100, textTransform: 'uppercase' }}>{r.name}</span>
              <span className="display" style={{ fontSize: 110 }}>{r.score}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function Intermission() {
  return (
    <div style={{ ...full, background: '#2f4fd8' }} data-testid="ov-intermission">
      {[...Array(8)].map((_, i) => (
        <motion.div key={i} aria-hidden animate={{ y: [0, -30, 0], rotate: [0, 10, 0] }} transition={{ duration: 2 + i * 0.3, repeat: Infinity }} style={{ position: 'absolute', left: 100 + i * 230, top: i % 2 ? 760 : 120, width: 120, height: 120, borderRadius: i % 3 ? '50%' : 0, background: [YELLOW, '#ff4f8b', '#36c28a', CREAM][i % 4], border: `7px solid ${INK}` }} />
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 360, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30 }}>
        <Big size={220} colour={YELLOW}>Intermission</Big>
        <div className="serif" style={{ fontSize: 60, color: '#fff' }}>Top up, stretch, back in a moment…</div>
      </div>
    </div>
  );
}

function Paused() {
  return (
    <div style={{ ...full, background: 'rgba(26,23,20,0.7)', display: 'grid', placeItems: 'center' }} data-testid="ov-paused">
      <div className="display" style={{ background: CREAM, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '10px 70px 20px', fontSize: 170, color: INK }}>⏸ Paused</div>
    </div>
  );
}

function Technical() {
  const bars = ['#f5ecd7', YELLOW, '#36c28a', '#2f4fd8', '#ff4f8b', RED, '#7e2f7a'];
  return (
    <div style={{ ...full, background: INK }} data-testid="ov-technical">
      <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
        {bars.map((b) => (
          <div key={b} style={{ flex: 1, background: b, borderRight: `6px solid ${INK}` }} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: 160, right: 160, top: 330, background: CREAM, border: `10px solid ${INK}`, boxShadow: `20px 20px 0 ${INK}`, padding: '30px 50px 40px', textAlign: 'center' }}>
        <div className="display" style={{ fontSize: 130, lineHeight: 0.95, textTransform: 'uppercase' }}>Technical difficulties</div>
        <div className="serif" style={{ fontSize: 56, marginTop: 14 }}>Please stand by. Someone has probably sat on a cable.</div>
      </div>
    </div>
  );
}
