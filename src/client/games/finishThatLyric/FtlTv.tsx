import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { FtlTvView } from '../../../engine/games/finishThatLyric/engine';
import type { ContestantPublic, TvView } from '../../../shared/types';
import { RulesScreen, useLoop } from '../../components/RulesScreen';
import { isRecent, spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { useEventCue } from '../../design/sequence';
import { play } from '../../design/sound';
import { MUSIC } from '../../design/themes';
import { isPlaying, useClipPlayback } from '../../media/clips';
import { useServerNow, type ShowClient } from '../../net/client';
import { Equaliser, INK, Vinyl } from '../music/Music';
import { MusicTitle, whoOf } from '../nameThatTune/NttTv';

/**
 * Game 06B TV: a theatrical Saturday-night lyric stage — ink-blue stage,
 * cream floorboards, a contestant-coloured spotlight and a microphone. No
 * lyrics while the music plays; at the cut, the last line heard + blank slots.
 * Signature moment: THE FLOOR IS OPEN — the failed contestant's nameplate
 * drops through a trapdoor, then the two stealers sweep in.
 */
type Props = { view: TvView; client: ShowClient };
type Who = ReturnType<typeof whoOf>;

const stage: CSSProperties = { position: 'absolute', inset: 0, background: MUSIC.stage, color: MUSIC.cream, overflow: 'hidden' };
const FLOOR_Y = 800;

/** Trapdoor timeline, seconds after the host marks the original wrong. */
export const TRAP = { wobble: 0.7, open: 1.1, fall: 1.9, takeoverEnd: 4.2 } as const;

function Header({ g, right }: { g: FtlTvView; right?: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 44, display: 'flex', alignItems: 'center', zIndex: 6 }}>
      <MusicTitle a="Finish That" b="Lyric" colour={MUSIC.cream} />
      <div style={{ flex: 1 }} />
      {right ?? (
        <span className="display" data-testid="ftl-number" style={{ fontSize: 38, background: MUSIC.yellow, color: INK, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '0 20px 4px' }}>
          Song {g.index + 1}<span style={{ opacity: 0.45 }}>/{g.total}</span> · Round {g.cycle}
        </span>
      )}
    </div>
  );
}

/** Flat stage: floorboards + optional open trapdoor hole in the middle. */
function Floor({ hole = false, small = false }: { hole?: boolean; small?: boolean }) {
  return (
    <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: FLOOR_Y, bottom: 0, background: '#e7d6b2', borderTop: `10px solid ${INK}` }}>
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: i * 240 + 60, width: 6, background: 'rgba(26,23,20,0.25)' }} />
      ))}
      {hole && <div style={{ position: 'absolute', left: small ? 960 - 200 : 960 - 330, width: small ? 400 : 660, top: 0, height: small ? 120 : 280, background: INK }} />}
    </div>
  );
}

function Spotlight({ colour, x = 960, width = 900, opacity = 0.22 }: { colour: string; x?: number; width?: number; opacity?: number }) {
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
      <polygon points={`${x - 70},0 ${x + 70},0 ${x + width / 2},${FLOOR_Y + 40} ${x - width / 2},${FLOOR_Y + 40}`} fill={colour} opacity={opacity} />
      <ellipse cx={x} cy={FLOOR_Y + 40} rx={width / 2 + 10} ry={50} fill={colour} opacity={opacity + 0.2} />
    </svg>
  );
}

function Mic({ x, scale = 1 }: { x: number; scale?: number }) {
  return (
    <svg width={120 * scale} height={340 * scale} viewBox="0 0 120 340" aria-hidden style={{ position: 'absolute', left: x - 60 * scale, top: FLOOR_Y - 330 * scale }}>
      <rect x="54" y="120" width="12" height="200" fill={INK} />
      <ellipse cx="60" cy="325" rx="52" ry="12" fill={INK} />
      <rect x="28" y="10" width="64" height="120" rx="32" fill="#cfcfcf" stroke={INK} strokeWidth="8" />
      {[40, 60, 80].map((y) => (
        <line key={y} x1="34" x2="86" y1={y} y2={y} stroke={INK} strokeWidth="5" />
      ))}
    </svg>
  );
}

/** The contestant's chunky nameplate (a sign, not a person). */
export function Nameplate({ w, size = 1, dim = false, testid }: { w: Who; size?: number; dim?: boolean; testid?: string }) {
  return (
    <div data-testid={testid} className="display" style={{ background: dim ? '#565b72' : w.hex, color: dim ? '#c9c9d6' : w.ink, border: `${8 * size}px solid ${INK}`, boxShadow: `${14 * size}px ${14 * size}px 0 ${INK}`, padding: `${6 * size}px ${38 * size}px ${14 * size}px`, fontSize: (w.name.length > 10 ? 84 : 110) * size, textTransform: 'uppercase', lineHeight: 1, whiteSpace: 'nowrap' }}>
      {w.name}
    </div>
  );
}

export function FtlTv({ view, client }: Props) {
  const g = view.game as FtlTvView;
  const now = useServerNow(client, 100);
  useClipPlayback(g?.playback, view.serverNow, () => Date.now() + client.snap.offset);
  useCutCue(g, now);
  useEventCue('trapdoor', g?.floorAt, view.serverNow, TRAP.wobble * 1000 - 100);
  useEventCue('boing', g?.floorAt, view.serverNow, TRAP.open * 1000);
  useEventCue('floorOpen', g?.floorAt, view.serverNow, TRAP.fall * 1000);
  useEventCue('sting', g?.stealBuzz?.at, view.serverNow);
  useEventCue('nope', g?.finalAt, view.serverNow);
  useEventCue(!g?.result?.winner ? 'betLose' : g.result.how === 'original' ? 'tuneWin' : 'stealWin', g?.result?.at, view.serverNow);
  if (!g) return null;
  if (g.complete) return <Recap g={g} contestants={view.contestants} />;
  const orig = whoOf(view.contestants, g.pid);
  const playing = isPlaying(g.playback, now);
  if (g.stage === 'resolved') return <Resolved g={g} view={view} now={now} playing={playing} />;
  if (g.stage === 'turn') {
    const cut = !!g.cueAt && !playing;
    return cut ? <Cut g={g} w={orig} now={now} /> : <Spot g={g} w={orig} playing={playing} />;
  }
  return <FloorOpen g={g} view={view} now={now} />;
}

/** One 'cut' thump exactly when the cue stops (scheduled from server time; never on reconnect). */
function useCutCue(g: FtlTvView | undefined, now: number) {
  const p = g?.playback;
  const cutAt = p?.kind === 'play' && p.part === 'cue' ? p.at + (p.to - p.from) * 1000 : null;
  const nowRef = useRef(now);
  nowRef.current = now;
  useEffect(() => {
    if (!cutAt) return;
    const wait = cutAt - nowRef.current;
    if (wait < -500 || wait > 60_000) return;
    const t = setTimeout(() => play('cut'), Math.max(0, wait));
    return () => clearTimeout(t);
  }, [cutAt]);
}

// ---------------------------------------------------------------- turn: spotlight + music

function Spot({ g, w, playing }: { g: FtlTvView; w: Who; playing: boolean }) {
  return (
    <div style={stage} data-testid="ftl-spotlight" data-playing={playing}>
      <Spotlight colour={w.hex} />
      <Floor />
      <Header g={g} />
      <Mic x={1430} />
      <motion.div initial={{ y: -500 }} animate={{ y: 0 }} transition={spring.slam} style={{ position: 'absolute', left: 0, right: 0, top: FLOOR_Y - 190, display: 'flex', justifyContent: 'center' }}>
        <Nameplate w={w} testid="ftl-plate-original" />
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center' }}>
        {playing ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 40 }}>
            <Vinyl size={300} label={w.hex} spinning />
            <Equaliser width={760} height={300} bars={18} colours={[MUSIC.pink, MUSIC.yellow, MUSIC.mint, w.hex]} playing />
          </div>
        ) : (
          <>
            <div className="serif" style={{ fontSize: 76 }}>From {w.name}’s own Wrapped…</div>
            <div className="display" style={{ fontSize: 130, lineHeight: 0.95, textTransform: 'uppercase', color: MUSIC.yellow, textShadow: inkOutline(5, INK, 12, 24), marginTop: 20 }}>Finish that lyric!</div>
            <div style={{ fontSize: 40, fontWeight: 700, marginTop: 24 }}>Listen, then sing or say the very next line.</div>
          </>
        )}
      </div>
    </div>
  );
}

function Blanks({ count, words, at, size = 70 }: { count: number; words: string[] | null; at?: number | null; size?: number }) {
  return (
    <div data-testid="ftl-blanks" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '18px 22px', maxWidth: 1600 }}>
      {Array.from({ length: words ? words.length : count }, (_, i) => (
        <div key={i} style={{ minWidth: size * 2, height: size * 1.25, borderBottom: `${size / 8}px solid ${MUSIC.cream}`, display: 'grid', placeItems: 'end center', position: 'relative' }}>
          {words && (
            <motion.span initial={at ? { y: -60, opacity: 0, scale: 1.4 } : false} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ ...spring.pop, delay: 0.3 + i * 0.18 }} className="display" style={{ fontSize: size, lineHeight: 1.05, color: MUSIC.yellow, textShadow: inkOutline(3, INK, 6), padding: '0 6px' }}>
              {words[i]}
            </motion.span>
          )}
        </div>
      ))}
    </div>
  );
}

function LyricPrompt({ g, compact = false }: { g: FtlTvView; compact?: boolean }) {
  return (
    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: compact ? 16 : 30 }}>
      <div data-testid="ftl-reminder" className="serif" style={{ fontSize: compact ? 44 : 62, lineHeight: 1.15, maxWidth: 1550 }}>“{g.precedingLine}”</div>
      <Blanks count={g.blankWords} words={g.nextLine ? g.nextLine.split(/\s+/) : null} at={g.revealAt} size={compact ? 46 : 66} />
    </div>
  );
}

function Cut({ g, w, now }: { g: FtlTvView; w: Who; now: number }) {
  const p = g.playback;
  const cutAt = p ? p.at + (p.to - p.from) * 1000 : 0;
  const fresh = isRecent(cutAt, now, 2500);
  return (
    <div style={stage} data-testid="ftl-cut">
      <Spotlight colour={w.hex} opacity={0.16} />
      <Floor />
      <Header g={g} />
      <motion.div initial={fresh ? { scale: 2.6, rotate: -10, opacity: 0 } : false} animate={{ scale: 1, rotate: -2.5, opacity: 1 }} transition={spring.slam} className="display" style={{ position: 'absolute', left: 0, right: 0, top: 120, textAlign: 'center', fontSize: 170, lineHeight: 0.9, textTransform: 'uppercase', color: MUSIC.pink, textShadow: inkOutline(7, INK, 16, 24) }}>
        Finish that lyric!
      </motion.div>
      <motion.div initial={fresh ? { opacity: 0, y: 40 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} style={{ position: 'absolute', left: 120, right: 120, top: 340 }}>
        <LyricPrompt g={g} />
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: FLOOR_Y - 150, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 30 }}>
        <Nameplate w={w} size={0.8} testid="ftl-plate-original" />
        <motion.span animate={{ rotate: [-8, 8, -8] }} transition={{ duration: 1.2, repeat: Infinity }} style={{ fontSize: 90 }} aria-hidden>🎤</motion.span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- THE FLOOR IS OPEN

function FloorOpen({ g, view, now }: { g: FtlTvView; view: TvView; now: number }) {
  const reduce = useReducedMotion();
  const orig = whoOf(view.contestants, g.pid);
  const recent = isRecent(g.floorAt, view.serverNow, 10_000) && !reduce;
  const t = recent && g.floorAt ? (now - g.floorAt) / 1000 : Infinity;
  const takeover = t >= TRAP.fall && t < TRAP.takeoverEnd;
  const settled = t >= TRAP.takeoverEnd;
  return (
    <div style={stage} data-testid="ftl-floor" data-step={settled ? 'settled' : takeover ? 'takeover' : 'trapdoor'} data-stage={g.stage}>
      <Header g={g} />
      {!settled && !takeover && <Trapdoor w={orig} t={t} />}
      <AnimatePresence>{takeover && <Takeover key="t" />}</AnimatePresence>
      {settled && <Steal g={g} view={view} now={now} />}
    </div>
  );
}

function Trapdoor({ w, t }: { w: Who; t: number }) {
  const open = t >= TRAP.wobble;
  const falling = t >= TRAP.open;
  return (
    <>
      <Spotlight colour={w.hex} opacity={0.18} />
      <Floor hole={open} />
      {/* The two trapdoor flaps, hinged at the outer edges, swing down. */}
      {[-1, 1].map((side) => (
        <motion.div
          key={side}
          aria-hidden
          initial={false}
          animate={{ rotate: open ? side * -82 : 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 14 }}
          style={{ position: 'absolute', top: FLOOR_Y, left: side < 0 ? 960 - 330 : 960, width: 330, height: 46, background: '#d4bf93', border: `8px solid ${INK}`, transformOrigin: side < 0 ? '0% 50%' : '100% 50%', zIndex: 3 }}
        />
      ))}
      <motion.div
        initial={false}
        animate={falling ? { y: 900, rotate: 18 } : t >= 0 ? { rotate: [0, -5, 5, -4, 3, 0] } : {}}
        transition={falling ? { duration: 0.55, ease: [0.5, 0, 0.9, 0.6] } : { duration: TRAP.wobble, ease: 'easeInOut' }}
        style={{ position: 'absolute', left: 0, right: 0, top: FLOOR_Y - 190, display: 'flex', justifyContent: 'center', zIndex: 2 }}
      >
        <Nameplate w={w} testid="ftl-plate-falling" />
      </motion.div>
      {falling && (
        <motion.div initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={spring.pop} className="display" style={{ position: 'absolute', left: 1220, top: FLOOR_Y - 260, fontSize: 90, color: MUSIC.yellow, textShadow: inkOutline(4, INK, 8), transform: 'rotate(10deg)', zIndex: 4 }}>
          BOING!
        </motion.div>
      )}
    </>
  );
}

function Takeover() {
  return (
    <motion.div data-testid="ftl-takeover" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }} style={{ ...stage, background: MUSIC.pink, zIndex: 20, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
      <motion.svg aria-hidden width={3000} height={3000} viewBox="-1500 -1500 3000 3000" animate={{ rotate: 40 }} transition={{ duration: 2.5, ease: 'linear' }} style={{ position: 'absolute', left: 960 - 1500, top: 540 - 1500, opacity: 0.25 }}>
        {Array.from({ length: 20 }, (_, i) => {
          const a0 = (i / 20) * Math.PI * 2;
          const a1 = ((i + 0.5) / 20) * Math.PI * 2;
          return <polygon key={i} points={`0,0 ${Math.cos(a0) * 1600},${Math.sin(a0) * 1600} ${Math.cos(a1) * 1600},${Math.sin(a1) * 1600}`} fill={MUSIC.yellow} />;
        })}
      </motion.svg>
      <div>
        {['The floor', 'is open!'].map((line, i) => (
          <motion.div key={line} initial={{ scale: 3.2, rotate: i ? 12 : -12, opacity: 0 }} animate={{ scale: 1, rotate: i ? 2 : -3, opacity: 1 }} transition={{ ...spring.slam, delay: i * 0.22 }} className="display" style={{ fontSize: 270, lineHeight: 0.86, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(10, INK, 22, 24) }}>
            {line}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

function Steal({ g, view, now }: { g: FtlTvView; view: TvView; now: number }) {
  const orig = whoOf(view.contestants, g.pid);
  const stealers = g.stealers.map((pid) => ({ pid, w: whoOf(view.contestants, pid) }));
  const status =
    g.stage === 'floor' ? 'Steal buzzers opening…' : g.stage === 'steal' ? (g.stealBuzz ? `${whoOf(view.contestants, g.stealBuzz.pid).name} — finish it!` : 'Buzz to steal!') : g.stage === 'final' ? `Final chance: ${whoOf(view.contestants, g.finalPid).name}` : '';
  return (
    <>
      <Floor hole small />
      <div className="display" data-testid="ftl-floor-headline" style={{ position: 'absolute', left: 0, right: 0, top: 120, textAlign: 'center', fontSize: 110, lineHeight: 0.9, textTransform: 'uppercase', color: MUSIC.pink, textShadow: inkOutline(5, INK, 12, 24) }}>
        The floor is open!
      </div>
      <div style={{ position: 'absolute', left: 140, right: 140, top: 270 }}>
        <LyricPrompt g={g} compact />
      </div>
      <div className="serif" style={{ position: 'absolute', left: 0, right: 0, top: FLOOR_Y + 150, textAlign: 'center', fontSize: 40, color: INK }}>
        {orig.name} fell through the floor · 🎤 {g.points} points to steal
      </div>
      {stealers.map(({ pid, w }, i) => {
        const failed = g.failedStealer === pid;
        const active = !failed && (g.stealBuzz?.pid === pid || g.finalPid === pid);
        const x = i === 0 ? 330 : 1590;
        return (
          <motion.div
            key={pid}
            data-testid={`ftl-stealer-${w.name}`}
            data-state={failed ? 'out' : active ? 'active' : 'eligible'}
            initial={isRecent((g.floorAt ?? 0) + TRAP.takeoverEnd * 1000, now, 2000) ? { x: i === 0 ? -900 : 900 } : false}
            animate={{ x: 0, y: active ? -40 : 0, scale: active ? 1.1 : failed ? 0.85 : 1, opacity: failed ? 0.6 : 1 }}
            transition={spring.soft}
            style={{ position: 'absolute', left: x - 400, width: 800, top: FLOOR_Y - 165, display: 'flex', justifyContent: 'center' }}
          >
            <div style={{ outline: active ? `10px solid ${MUSIC.yellow}` : 'none', outlineOffset: 10 }}>
              <Nameplate w={w} size={0.85} dim={failed} />
            </div>
          </motion.div>
        );
      })}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 500, textAlign: 'center' }}>
        <motion.span key={status} data-testid="ftl-steal-status" initial={{ scale: 1.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} className="display" style={{ display: 'inline-block', fontSize: 64, background: g.stage === 'final' ? MUSIC.yellow : g.stage === 'steal' && !g.stealBuzz ? MUSIC.mint : MUSIC.cream, color: INK, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '0 30px 8px', textTransform: 'uppercase' }}>
          {status}
        </motion.span>
      </div>
      {g.stage === 'steal' && g.stealBuzz && isRecent(g.stealBuzz.at, now, 1600) && <StealFlash key={g.stealBuzz.at} w={whoOf(view.contestants, g.stealBuzz.pid)} />}
    </>
  );
}

function StealFlash({ w }: { w: Who }) {
  return (
    <motion.div data-testid="ftl-steal-flash" initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(150% at 50% 50%)' }} transition={{ duration: 0.3 }} style={{ ...stage, background: w.hex, zIndex: 20, display: 'grid', placeItems: 'center' }}>
      <motion.div initial={{ scale: 3 }} animate={{ scale: 1, rotate: -3 }} transition={spring.slam} className="display" style={{ fontSize: 250, color: '#fff', textShadow: inkOutline(9, INK, 18, 24), textTransform: 'uppercase', textAlign: 'center', lineHeight: 0.9 }}>
        {w.name}
        <div style={{ fontSize: 100 }}>steals!</div>
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------- resolution + reveal

function Resolved({ g, view, now, playing }: { g: FtlTvView; view: TvView; now: number; playing: boolean }) {
  const r = g.result!;
  const w = r.winner ? whoOf(view.contestants, r.winner) : null;
  const fresh = isRecent(r.at, view.serverNow, 4000);
  const revealed = !!g.revealAt;
  return (
    <div style={{ ...stage, background: w && !revealed ? w.hex : MUSIC.stage, color: w && !revealed ? w.ink : MUSIC.cream }} data-testid="ftl-resolved" data-revealed={revealed} data-winner={w?.name ?? ''}>
      <Header g={g} />
      {revealed ? (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 40 }}>
            <Vinyl size={170} label={w?.hex ?? MUSIC.pink} spinning={playing} />
            <div>
              <div className="label" style={{ color: MUSIC.yellow, fontSize: 24 }}>The song</div>
              <div className="display" data-testid="ftl-song" style={{ fontSize: 70, textTransform: 'uppercase', lineHeight: 1 }}>{g.song?.title}</div>
              <div className="serif" style={{ fontSize: 40 }}>{g.song?.artist}</div>
            </div>
          </div>
          <div style={{ position: 'absolute', left: 120, right: 120, top: 390 }}>
            <LyricPrompt g={g} />
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 60, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 40 }}>
            <Equaliser width={520} height={110} colours={[MUSIC.pink, MUSIC.yellow, MUSIC.mint]} playing={playing} />
            <span className="display" style={{ fontSize: 52, textTransform: 'uppercase' }}>{w ? `${w.name} +${g.points}` : 'No points this time'}</span>
          </div>
        </>
      ) : w ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 200, textAlign: 'center' }}>
          <motion.div initial={fresh ? { scale: 0.3, rotate: -20 } : false} animate={{ scale: 1, rotate: -3 }} transition={spring.slam} className="display" data-testid="ftl-winner" style={{ fontSize: 230, lineHeight: 0.9, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(9, INK, 18, 24) }}>
            {w.name}
          </motion.div>
          <div className="display" style={{ fontSize: 90, textTransform: 'uppercase', marginTop: 20 }}>{r.how === 'original' ? 'Nailed it!' : r.how === 'steal' ? 'Stolen!' : 'Last-chance steal!'}</div>
          <motion.div initial={fresh ? { scale: 0 } : false} animate={{ scale: 1, rotate: 4 }} transition={{ ...spring.pop, delay: 0.4 }} className="display" style={{ display: 'inline-block', marginTop: 30, background: MUSIC.yellow, color: INK, border: `9px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '0 50px 14px', fontSize: 200 }}>
            +{g.points}
          </motion.div>
        </div>
      ) : (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center' }} data-testid="ftl-nobody">
          <motion.div initial={fresh ? { y: -300 } : false} animate={{ y: 0, rotate: [0, -3, 3, 0] }} transition={{ duration: 0.8 }} className="display" style={{ fontSize: 180, lineHeight: 0.9, textTransform: 'uppercase', color: MUSIC.cream, textShadow: inkOutline(6, INK, 14, 24) }}>
            Nobody finished it!
          </motion.div>
          <div className="serif" style={{ fontSize: 64, marginTop: 30 }}>Zero points. The song wins this one.</div>
        </div>
      )}
    </div>
  );
}

function Recap({ g, contestants }: { g: FtlTvView; contestants: ContestantPublic[] }) {
  return (
    <div style={stage} data-testid="ftl-recap">
      <Header g={g} right={<span />} />
      <div className="display" style={{ position: 'absolute', left: 100, top: 120, fontSize: 110, textTransform: 'uppercase', color: MUSIC.pink, textShadow: inkOutline(4, INK, 10, 16) }}>That’s the last line!</div>
      <div style={{ position: 'absolute', left: 100, right: 100, top: 300, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
        {g.recap.map((e, i) => {
          const o = whoOf(contestants, e.pid);
          const w = e.winner ? whoOf(contestants, e.winner) : null;
          return (
            <motion.div key={e.index} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: i * 0.1 }} style={{ background: MUSIC.cream, color: INK, border: `5px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
              <span className="display" style={{ fontSize: 44, width: 40 }}>{e.index + 1}</span>
              <span style={{ flex: 1, fontSize: 24, fontWeight: 750 }}>{o.name}’s song</span>
              {w ? (
                <span className="display" style={{ background: w.hex, color: w.ink, border: `4px solid ${INK}`, padding: '0 10px 4px', fontSize: 28 }}>{e.how === 'original' ? '✓' : '⤵'} {w.name} +5</span>
              ) : (
                <span style={{ fontWeight: 800 }}>nobody</span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- native rules screen

function MicExample() {
  const step = useLoop([0, 1, 2] as const, 1100);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
      <span style={{ fontSize: 120 }}>🎤</span>
      <div className="display" style={{ fontSize: 40, color: MUSIC.cream, lineHeight: 1.1 }}>
        {step === 0 ? '♪ ♫ ♪ ♫' : step === 1 ? '“…last line”' : '_____ ___ ____'}
      </div>
    </div>
  );
}

function TrapdoorExample() {
  const open = useLoop([false, true, true] as const, 900);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 200, bottom: 0, background: '#e7d6b2', borderTop: `6px solid ${INK}` }} />
      {open && <div style={{ position: 'absolute', left: 160, width: 220, top: 200, height: 120, background: INK }} />}
      <motion.div animate={open ? { y: 200, rotate: 20, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }} transition={{ duration: open ? 0.6 : 0 }} className="display" style={{ position: 'absolute', left: 175, top: 120, width: 190, textAlign: 'center', background: MUSIC.pink, border: `5px solid ${INK}`, fontSize: 44, color: '#fff' }}>
        YOU
      </motion.div>
      {open && <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', fontSize: 44, color: MUSIC.yellow }}>THE FLOOR IS OPEN!</div>}
    </div>
  );
}

function StealExample() {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <div className="display" style={{ fontSize: 120, background: MUSIC.yellow, color: INK, border: `7px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '0 34px 10px', transform: 'rotate(-4deg)' }}>+5</div>
    </div>
  );
}

export function FtlIntro({ number }: { number: string; title: string }) {
  return (
    <RulesScreen
      number={number}
      palette={{ bg: MUSIC.stage, text: MUSIC.cream, accent: MUSIC.pink, panel: MUSIC.cream, panelText: INK, ink: INK }}
      backdrop={<Spotlight colour={MUSIC.pink} x={1650} width={700} opacity={0.12} />}
      title={<>Finish That <span className="serif" style={{ textTransform: 'none', color: MUSIC.pink, textShadow: 'none' }}>Lyric</span></>}
      tagline="Your own Wrapped. Three songs each. No excuses."
      steps={[
        { heading: 'Your song', body: <>Hear a bit of one of <b>your own</b> favourite songs. The music stops…</>, visual: <MicExample /> },
        { heading: 'Next line', body: <>Sing it or say it: <b>the very next line</b>. Get it right for <b>+5</b>.</>, visual: <StealExample /> },
        { heading: 'Get it wrong?', body: <><b>The floor is open!</b> The other two can buzz in and steal the 5 points.</>, visual: <TrapdoorExample /> },
      ]}
      footnote={
        <>
          <span className="display" style={{ fontSize: 40, background: MUSIC.pink, color: '#fff', border: `4px solid ${INK}`, padding: '0 14px 4px', textTransform: 'uppercase', flex: 'none' }}>Steal fails?</span>
          <span>The last player gets one final chance — no buzzer. No points are ever taken away.</span>
        </>
      }
    />
  );
}
