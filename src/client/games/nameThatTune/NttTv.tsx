import { AnimatePresence, motion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';
import type { NttTvView } from '../../../engine/games/nameThatTune/engine';
import { colourById } from '../../../shared/palette';
import type { ContestantPublic, TvView } from '../../../shared/types';
import { RulesScreen, useLoop } from '../../components/RulesScreen';
import { isRecent, spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { useEventCue } from '../../design/sequence';
import { MUSIC } from '../../design/themes';
import { isPlaying, useClipPlayback } from '../../media/clips';
import { useServerNow, type ShowClient } from '../../net/client';
import { Equaliser, INK, Vinyl } from '../music/Music';

/**
 * Game 06A TV: a cheeky British Saturday-night music show on cream paper.
 * Giant vinyl, flat equaliser, oversized points and a tier ladder. Never shows
 * the title, artist or features until the track is resolved (only the
 * host-revealed clue text appears before that).
 */
type Props = { view: TvView; client: ShowClient };

const stage: CSSProperties = { position: 'absolute', inset: 0, background: MUSIC.cream, color: INK, overflow: 'hidden' };
const LABELS = [MUSIC.pink, MUSIC.blue, MUSIC.yellow, MUSIC.mint, MUSIC.orange];
const pad = (n: number) => String(n).padStart(2, '0');

export const whoOf = (contestants: ContestantPublic[], pid: string | null | undefined) => {
  const c = contestants.find((x) => x.id === pid);
  const col = colourById(c?.colour);
  return { name: c?.name ?? '—', hex: col.hex, ink: col.ink };
};

export function MusicTitle({ a, b, size = 46, colour = INK }: { a: string; b: string; size?: number; colour?: string }) {
  return (
    <span className="display" style={{ fontSize: size, textTransform: 'uppercase', letterSpacing: '0.02em', color: colour }}>
      {a} <span className="serif" style={{ textTransform: 'none', color: MUSIC.pink }}>{b}</span>
    </span>
  );
}

function Header({ g, right }: { g: NttTvView; right?: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 44, display: 'flex', alignItems: 'center', zIndex: 5 }}>
      <MusicTitle a="Name That" b="Tune" />
      <div style={{ flex: 1 }} />
      {right ?? (
        <span className="display" data-testid="ntt-track-number" style={{ fontSize: 40, background: MUSIC.yellow, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '0 20px 4px' }}>
          Track {pad(g.index + 1)}<span style={{ opacity: 0.45 }}>/{g.total}</span>
        </span>
      )}
    </div>
  );
}

export function NttTv({ view, client }: Props) {
  const g = view.game as NttTvView;
  const now = useServerNow(client, 100);
  useClipPlayback(g?.playback, view.serverNow, () => Date.now() + client.snap.offset);
  useEventCue('sting', g?.buzz?.at, view.serverNow);
  useEventCue('nope', g?.lastWrong?.at, view.serverNow);
  useEventCue('reveal', g?.clue1At, view.serverNow);
  useEventCue('drumroll', g?.clue2At, view.serverNow);
  useEventCue(g?.result?.kind === 'won' ? 'tuneWin' : 'timeup', g?.result?.at, view.serverNow);
  if (!g) return null;
  if (g.complete) return <Recap g={g} contestants={view.contestants} />;
  if (g.result) return <Result g={g} contestants={view.contestants} serverNow={view.serverNow} />;
  const playing = isPlaying(g.playback, now);
  return (
    <div style={stage} data-testid="ntt-stage" data-playing={playing} data-points={g.points}>
      <Header g={g} />
      <TrackBoard g={g} playing={playing} now={now} />
      <AnimatePresence>{g.clue2At && isRecent(g.clue2At, now, 3200) && <ArtistTakeover key="a" text={g.clue2!} />}</AnimatePresence>
      {/* One-off overlays appear/disappear instantly (fading exits ghost over each other). */}
      {g.lastWrong && !g.buzz && isRecent(g.lastWrong.at, now, 1300) && <NotQuite key={g.lastWrong.seq} name={whoOf(view.contestants, g.lastWrong.pid).name} />}
      {g.buzz && <BuzzFlash key={g.buzz.seq} g={g} contestants={view.contestants} />}
    </div>
  );
}

// ---------------------------------------------------------------- the ready / playing board

function TrackBoard({ g, playing, now }: { g: NttTvView; playing: boolean; now: number }) {
  const label = LABELS[g.index % LABELS.length];
  const p = g.playback;
  const frac = p && playing ? Math.min(1, (now - p.at) / (p.seconds * 1000)) : 0;
  const tiers = [...g.durations].sort((a, b) => a - b);
  return (
    <>
      {/* Big vinyl with a sleeve behind it */}
      <div style={{ position: 'absolute', left: 90, top: 170, width: 760, height: 760 }}>
        <div style={{ position: 'absolute', left: 0, top: 30, width: 640, height: 640, background: label, border: `8px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, transform: 'rotate(-4deg)' }} />
        <motion.div animate={{ x: playing ? 150 : 110 }} transition={spring.soft} style={{ position: 'absolute', left: 0, top: 10 }}>
          <Vinyl size={680} label={MUSIC.cream} spinning={playing} />
        </motion.div>
        <div className="display" style={{ position: 'absolute', left: 40, top: 560, fontSize: 150, lineHeight: 0.8, color: MUSIC.cream, textShadow: inkOutline(6, INK, 12, 24) }}>{pad(g.index + 1)}</div>
      </div>

      {/* Right column: points + ladder */}
      <div style={{ position: 'absolute', left: 980, right: 100, top: 160 }}>
        <div className="label" style={{ fontSize: 28, color: INK }}>Name the song for</div>
        <motion.div key={g.points} initial={{ scale: 1.3, rotate: -6 }} animate={{ scale: 1, rotate: -2 }} transition={spring.pop} data-testid="ntt-points" style={{ display: 'inline-flex', alignItems: 'baseline', gap: 16, marginTop: 6, background: MUSIC.yellow, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '0 40px 10px' }}>
          <span className="display" style={{ fontSize: 230, lineHeight: 0.95 }}>{g.points}</span>
          <span className="display" style={{ fontSize: 70 }}>{g.points === 1 ? 'PT' : 'PTS'}</span>
        </motion.div>
        <div style={{ display: 'flex', gap: 14, marginTop: 44 }}>
          {tiers.map((d) => {
            const passed = g.maxRevealed > d || !!g.clue1At;
            const here = !g.clue1At && (g.maxRevealed === d || (g.maxRevealed === 0 && d === tiers[0]));
            return (
              <div key={d} data-testid={`ntt-tier-${d}`} data-state={here ? 'current' : passed ? 'passed' : 'ahead'} style={{ flex: 1, textAlign: 'center', border: `5px solid ${INK}`, background: here ? MUSIC.pink : passed ? '#e4dac4' : MUSIC.paper, color: here ? '#fff' : INK, opacity: passed ? 0.6 : 1, boxShadow: here ? `8px 8px 0 ${INK}` : 'none', padding: '6px 0 10px', position: 'relative' }}>
                <div className="display" style={{ fontSize: 40 }}>{d}s</div>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{g.tierPoints[String(d)]} pts</div>
                {passed && <div aria-hidden style={{ position: 'absolute', left: 8, right: 8, top: '50%', height: 6, background: INK, transform: 'rotate(-12deg)' }} />}
              </div>
            );
          })}
          <div data-testid="ntt-tier-clue" style={{ flex: 1, textAlign: 'center', border: `5px dashed ${INK}`, background: g.clue1At ? MUSIC.pink : 'transparent', color: g.clue1At ? '#fff' : INK, padding: '6px 0 10px' }}>
            <div className="display" style={{ fontSize: 40 }}>Clue</div>
            <div style={{ fontSize: 24, fontWeight: 800 }}>1 pt</div>
          </div>
        </div>
        <div style={{ marginTop: 40, height: 150, display: 'flex', alignItems: 'flex-end', gap: 30 }}>
          <Equaliser width={440} height={150} colours={[MUSIC.pink, MUSIC.blue, MUSIC.yellow, MUSIC.mint]} playing={playing} />
          <div>
            {playing && p ? (
              <>
                <div className="display" data-testid="ntt-playing" style={{ fontSize: 60, textTransform: 'uppercase', lineHeight: 1 }}>{p.full ? 'The full clip' : `${p.seconds}-second clip`}</div>
                <div style={{ width: 300, height: 22, border: `5px solid ${INK}`, marginTop: 10, background: MUSIC.paper }}>
                  <div style={{ width: `${frac * 100}%`, height: '100%', background: MUSIC.blue }} />
                </div>
              </>
            ) : g.buzzOpen ? (
              <motion.div data-testid="ntt-buzzers-open" animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 0.9, repeat: Infinity }} className="display" style={{ fontSize: 60, background: MUSIC.mint, border: `5px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '0 22px 6px', textTransform: 'uppercase' }}>
                Buzzers open!
              </motion.div>
            ) : (
              <div className="serif" style={{ fontSize: 50 }}>{g.maxRevealed ? 'Listen again…' : 'Ears ready…'}</div>
            )}
          </div>
        </div>
      </div>

      {/* Clues (host-revealed only) */}
      <div style={{ position: 'absolute', left: 980, right: 100, bottom: 50, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <AnimatePresence>
          {g.clue1 && (
            <motion.div key="c1" data-testid="ntt-clue1" initial={isRecent(g.clue1At, now, 3000) ? { x: 900, rotate: 8 } : false} animate={{ x: 0, rotate: -1 }} transition={spring.slam} style={{ background: MUSIC.paper, border: `6px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '12px 24px 16px', display: 'flex', gap: 18, alignItems: 'center' }}>
              <span className="display" style={{ background: MUSIC.blue, color: '#fff', border: `4px solid ${INK}`, padding: '0 12px 4px', fontSize: 34, flex: 'none', transform: 'rotate(-4deg)' }}>Clue 1</span>
              <span style={{ fontSize: 32, fontWeight: 750, lineHeight: 1.15 }}>{g.clue1}</span>
            </motion.div>
          )}
          {g.clue2 && (
            <motion.div key="c2" data-testid="ntt-clue2" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: 1 }} transition={{ ...spring.pop, delay: 0.2 }} style={{ background: MUSIC.pink, color: '#fff', border: `6px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '10px 24px 14px', display: 'flex', gap: 18, alignItems: 'center' }}>
              <span className="display" style={{ background: MUSIC.yellow, color: INK, border: `4px solid ${INK}`, padding: '0 12px 4px', fontSize: 34, flex: 'none' }}>Clue 2</span>
              <span className="display" style={{ fontSize: 50, textTransform: 'uppercase' }}>{g.clue2}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

function ArtistTakeover({ text }: { text: string }) {
  return (
    <motion.div data-testid="ntt-artist-revealed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }} style={{ ...stage, background: MUSIC.blue, zIndex: 20, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
      <div>
        <motion.div initial={{ scale: 3, rotate: -15 }} animate={{ scale: 1, rotate: -4 }} transition={spring.slam} className="display" style={{ fontSize: 210, lineHeight: 0.9, color: MUSIC.yellow, textShadow: inkOutline(8, INK, 16, 24), textTransform: 'uppercase' }}>
          Artist revealed!
        </motion.div>
        <motion.div initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.45 }} className="display" style={{ display: 'inline-block', marginTop: 50, background: MUSIC.cream, color: INK, border: `8px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '6px 50px 16px', fontSize: text.length > 30 ? 80 : 110, textTransform: 'uppercase' }}>
          {text}
        </motion.div>
      </div>
    </motion.div>
  );
}

function NotQuite({ name }: { name: string }) {
  return (
    <motion.div data-testid="ntt-not-quite" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ position: 'absolute', inset: 0, zIndex: 15, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
      <motion.div initial={{ scale: 2, rotate: 10 }} animate={{ scale: 1, rotate: [-6, 6, -4, 0] }} transition={{ duration: 0.5 }} className="display" style={{ background: MUSIC.paper, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '10px 50px 20px', fontSize: 120, textTransform: 'uppercase', color: '#e23b2e' }}>
        Not quite, {name}!
      </motion.div>
    </motion.div>
  );
}

function BuzzFlash({ g, contestants }: { g: NttTvView; contestants: ContestantPublic[] }) {
  const w = whoOf(contestants, g.buzz!.pid);
  return (
    <motion.div data-testid="ntt-buzz" initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(150% at 50% 50%)' }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }} style={{ ...stage, background: w.hex, color: w.ink, zIndex: 18 }}>
      <motion.div aria-hidden animate={{ rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', left: 960 - 900, top: 540 - 900, width: 1800, height: 1800, opacity: 0.15 }}>
        <Vinyl size={1800} label={w.hex} spinning={false} />
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center' }}>
        <motion.div initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={spring.slam} className="display" data-testid="ntt-buzz-name" style={{ fontSize: w.name.length > 10 ? 200 : 270, lineHeight: 0.9, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(9, INK, 18, 24) }}>
          {w.name}
        </motion.div>
        <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.25 }} className="display" style={{ display: 'inline-block', marginTop: 50, background: MUSIC.cream, color: INK, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '4px 40px 12px', fontSize: 80, textTransform: 'uppercase' }}>
          Name that tune! · <span data-testid="ntt-buzz-worth">{g.buzz!.points}</span> {g.buzz!.points === 1 ? 'pt' : 'pts'}
        </motion.div>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------- resolution

function Result({ g, contestants, serverNow }: { g: NttTvView; contestants: ContestantPublic[]; serverNow: number }) {
  const r = g.result!;
  const a = g.answer!;
  const fresh = isRecent(r.at, serverNow, 4000);
  const won = r.kind === 'won';
  const w = whoOf(contestants, r.pid);
  const tierOf = (pts: number) => Object.entries(g.tierPoints).find(([, v]) => v === pts)?.[0] ?? null;
  const rows: [string, number][] = won
    ? [
        [`Song (${tierOf(r.base) ? `${tierOf(r.base)}-second clip` : 'after a clue'})`, r.base],
        ...(r.artist ? ([[`Artist: ${a.mainArtist}`, 2]] as [string, number][]) : []),
        ...r.features.map((f) => [`Feature: ${f}`, 2] as [string, number]),
      ]
    : [];
  return (
    <div style={{ ...stage, background: won ? w.hex : MUSIC.cream, color: won ? w.ink : INK }} data-testid="ntt-result" data-kind={r.kind}>
      <Header g={g} />
      {won && (
        <motion.div aria-hidden animate={{ rotate: 360 }} transition={{ duration: 8, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', right: -260, top: 160, opacity: 0.9 }}>
          <Vinyl size={900} label={MUSIC.yellow} spinning={false} />
        </motion.div>
      )}
      <div style={{ position: 'absolute', left: 100, top: 150, width: 1150 }}>
        <motion.div initial={fresh ? { x: -400, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={spring.slam} className="display" style={{ fontSize: 120, lineHeight: 0.9, textTransform: 'uppercase', color: won ? '#fff' : INK, textShadow: won ? inkOutline(6, INK, 12, 24) : 'none' }}>
          {won ? w.name : 'Nobody got it!'}
        </motion.div>
        <motion.div initial={fresh ? { scale: 0.6, opacity: 0 } : false} animate={{ scale: 1, opacity: 1, rotate: -1.5 }} transition={{ ...spring.pop, delay: 0.25 }} style={{ marginTop: 30, background: MUSIC.cream, color: INK, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '16px 36px 24px', display: 'inline-block', maxWidth: 1150 }}>
          <div className="label" style={{ fontSize: 22 }}>It was</div>
          <div className="display" data-testid="ntt-answer-title" style={{ fontSize: a.title.length > 18 ? 80 : 110, lineHeight: 0.95, textTransform: 'uppercase' }}>{a.title}</div>
          <div className="serif" style={{ fontSize: 46, marginTop: 6 }}>{a.mainArtist}{a.features.length ? ` feat. ${a.features.join(', ')}` : ''}</div>
        </motion.div>
        {won && (
          <div style={{ marginTop: 34, display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="ntt-breakdown">
            {rows.map(([label, n], i) => (
              <motion.div key={label} initial={fresh ? { x: -200, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.6 + i * 0.25 }} style={{ display: 'flex', gap: 20, alignItems: 'center', fontSize: 36, fontWeight: 800 }}>
                <span className="display" style={{ background: MUSIC.yellow, color: INK, border: `4px solid ${INK}`, padding: '0 14px 4px', minWidth: 90, textAlign: 'center' }}>+{n}</span>
                <span>{label}</span>
              </motion.div>
            ))}
          </div>
        )}
      </div>
      {won && (
        <motion.div initial={fresh ? { scale: 0, rotate: -30 } : false} animate={{ scale: 1, rotate: -8 }} transition={{ ...spring.slam, delay: 0.4 }} style={{ position: 'absolute', right: 230, top: 430, width: 420, height: 420, borderRadius: '50%', background: MUSIC.yellow, color: INK, border: `10px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div>
            <div className="display" data-testid="ntt-total" style={{ fontSize: 220, lineHeight: 0.85 }}>+{r.total}</div>
            <div className="display" style={{ fontSize: 44 }}>POINTS</div>
          </div>
        </motion.div>
      )}
      {won && fresh && <Confetti />}
    </div>
  );
}

function Confetti() {
  return (
    <>
      {Array.from({ length: 50 }, (_, i) => (
        <motion.span
          key={i}
          aria-hidden
          initial={{ y: -80, x: (i * 131) % 1920, rotate: 0 }}
          animate={{ y: 1160, rotate: 600 }}
          transition={{ delay: 0.3 + (i % 10) * 0.07, duration: 2.2 + (i % 4) * 0.3, ease: 'linear' }}
          style={{ position: 'absolute', top: 0, left: 0, width: 24, height: 14, background: LABELS[i % LABELS.length], border: `3px solid ${INK}`, zIndex: 30 }}
        />
      ))}
    </>
  );
}

function Recap({ g, contestants }: { g: NttTvView; contestants: ContestantPublic[] }) {
  // Final pass: 23 songs fit as a compact three-column grid (the original two columns suit ten).
  const tight = g.recap.length > 12;
  return (
    <div style={stage} data-testid="ntt-recap">
      <Header g={g} right={<span />} />
      <div className="display" style={{ position: 'absolute', left: 100, top: 120, fontSize: 110, textTransform: 'uppercase', color: MUSIC.pink, textShadow: inkOutline(4, INK, 10, 16) }}>That’s a wrap!</div>
      <div style={{ position: 'absolute', left: tight ? 60 : 100, right: tight ? 60 : 100, top: tight ? 260 : 290, display: 'grid', gridTemplateColumns: tight ? '1fr 1fr 1fr' : '1fr 1fr', gap: tight ? '10px 22px' : '16px 40px' }}>
        {g.recap.map((e, i) => {
          const w = e.pid ? whoOf(contestants, e.pid) : null;
          return (
            <motion.div key={e.index} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: i * (tight ? 0.05 : 0.1) }} style={{ display: 'flex', alignItems: 'center', gap: tight ? 10 : 16, background: MUSIC.paper, border: `${tight ? 4 : 5}px solid ${INK}`, boxShadow: `${tight ? 5 : 8}px ${tight ? 5 : 8}px 0 ${INK}`, padding: tight ? '4px 10px' : '8px 18px', minWidth: 0 }}>
              <span className="display" style={{ fontSize: tight ? 30 : 44, width: tight ? 42 : 64, color: MUSIC.blue, flex: 'none' }}>{pad(e.index + 1)}</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: tight ? 19 : 26, fontWeight: 800, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: tight ? 'nowrap' : undefined }}>{e.title}{tight ? null : <br />}{tight ? <span style={{ display: 'block', fontWeight: 600, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.artist}</span> : <span style={{ fontWeight: 600, fontSize: 22 }}>{e.artist}</span>}</span>
              {w ? (
                <span className="display" style={{ background: w.hex, color: w.ink, border: `${tight ? 3 : 4}px solid ${INK}`, padding: tight ? '0 8px 2px' : '0 12px 4px', fontSize: tight ? 22 : 30, whiteSpace: 'nowrap', flex: 'none' }}>{w.name} +{e.total}</span>
              ) : (
                <span style={{ fontSize: tight ? 18 : 24, fontWeight: 700, flex: 'none' }}>unsolved</span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- native rules screen

function ClipExample() {
  const n = useLoop([0.5, 1, 2, 3, 5] as const, 1100);
  const pts = { 0.5: 15, 1: 10, 2: 7, 3: 5, 5: 2 }[n];
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26 }}>
      <Vinyl size={210} label={MUSIC.pink} spinning />
      <div>
        <motion.div key={n} initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={spring.pop} className="display" style={{ fontSize: 80, lineHeight: 0.9, color: INK }}>{n}s</motion.div>
        <div className="display" style={{ fontSize: 46, background: MUSIC.yellow, border: `4px solid ${INK}`, padding: '0 12px 4px', marginTop: 8 }}>{pts} pts</div>
      </div>
    </div>
  );
}

function BuzzExample() {
  const on = useLoop([false, true, true] as const, 900);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <motion.div animate={{ scale: on ? 0.9 : 1 }} style={{ width: 200, height: 200, borderRadius: '50%', background: on ? MUSIC.mint : MUSIC.pink, border: `8px solid ${INK}`, boxShadow: on ? `2px 2px 0 ${INK}` : `10px 10px 0 ${INK}`, display: 'grid', placeItems: 'center' }}>
        <span className="display" style={{ fontSize: 56, color: INK }}>{on ? 'SONG?' : 'BUZZ'}</span>
      </motion.div>
    </div>
  );
}

function BonusExample() {
  const k = useLoop([0, 1, 2, 3] as const, 900);
  const rows = ['Song ✓', '+2 artist', '+2 feature', 'clue? → 1 pt'];
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, padding: '0 50px' }}>
      {rows.map((r, i) => (
        <motion.div key={r} animate={{ opacity: i <= k ? 1 : 0.2, x: i <= k ? 0 : 20 }} className="display" style={{ fontSize: 42, background: i === 3 ? MUSIC.blue : MUSIC.paper, color: i === 3 ? '#fff' : INK, border: `4px solid ${INK}`, padding: '0 14px 4px' }}>
          {r}
        </motion.div>
      ))}
    </div>
  );
}

export function NttIntro({ number }: { number: string; title: string }) {
  return (
    <RulesScreen
      number={number}
      palette={{ bg: MUSIC.cream, text: INK, title: '#fff', accent: MUSIC.pink, panel: MUSIC.paper, panelText: INK, ink: INK }}
      backdrop={
        <motion.div aria-hidden animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', right: -160, top: -200, opacity: 0.12 }}>
          <Vinyl size={760} label={MUSIC.pink} spinning={false} />
        </motion.div>
      }
      title={<>Name That <span className="serif" style={{ textTransform: 'none', color: MUSIC.pink, textShadow: 'none' }}>Tune</span></>}
      tagline="23 tunes — 2026 bangers and throwbacks. How fast can you name them?"
      steps={[
        { heading: 'Listen', body: <>Hear ½, 1, 2, 3 or 5 seconds. <b>The earlier you name it, the more it’s worth</b>: 15, 10, 7, 5 or 2.</>, visual: <ClipExample /> },
        { heading: 'Buzz & name it', body: <>Buzz, then say the <b>song title</b>. Wrong? No penalty — buzz again.</>, visual: <BuzzExample /> },
        { heading: 'Bonus credits', body: <>Song first, then <b>+2 for the artist</b> and +2 per featured artist.</>, visual: <BonusExample /> },
      ]}
      footnote={
        <>
          <span className="display" style={{ fontSize: 40, background: MUSIC.blue, color: '#fff', border: `4px solid ${INK}`, padding: '0 14px 4px', textTransform: 'uppercase', flex: 'none' }}>Stuck?</span>
          <span>The host can reveal a clue, then the artist — but then the song is worth <b>1 point</b>.</span>
        </>
      }
    />
  );
}
