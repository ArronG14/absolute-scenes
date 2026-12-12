/**
 * THE GRAND FINALE (12 Dec, docs/30-grand-finale.md) — black and metallic gold.
 *
 *   intro     the announcer opens the finale: a hairline of gold, light shafts
 *             igniting on each phrase, the title forging letter by letter, the
 *             three contestants rising on IDENTICAL plinths; it holds.
 *   third     a spotlight roulette hops between all three on the narration's
 *             phrases (independent of the result), the lights die on the word
 *             before the pause, then — on the ONSET of the spoken name — a
 *             bronze detonation. Third place is celebrated, then the two
 *             contenders face each other across a gold seam; it holds.
 *   champion  the two contenders, lit alternately phrase by phrase, the trophy
 *             between them, the delivery escalating; on the hush everything
 *             drops to black and silence; on the ONSET of the name: white flash,
 *             shockwave, the champion takes the centre of the universe (crown,
 *             trophy, fireworks, cannons), the runner-up is revealed alongside.
 *   standings the definitive podium, scores rolling in.
 *
 * Every frame is a pure function of the narration's playback position (the Web
 * Audio clock of the actual file), so the visual reveal lands on the name; the
 * TV view never contains a place before its reveal step.
 */
import { motion } from 'motion/react';
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { brand } from '../../../config/brand';
import { AFTER_NAME, FALLBACK_CUES, type FinaleCue } from '../../../shared/finale';
import { colourById } from '../../../shared/palette';
import type { PodiumEntry } from '../../../shared/production';
import type { ContestantPublic, TvView } from '../../../shared/types';
import { playCue } from '../../audio/showAudio';
import { Glossy3D } from '../../components/Glossy3D';
import { Particles } from '../../components/Particles';
import type { ShowClient } from '../../net/client';
import { Sunburst, full } from '../kit';
import { musicStage, preloadNarrations, setFinaleStage, useCrossing, useFinaleNarration } from './narration';
import { Beam, FramedPortrait, Flash, GoldRoom, METAL_GLOW, Medal, Odometer, Plinth, Pool, Shockwave, beatPulse, easeInOut, easeOut, metalText, prog, type Metal } from './stage';

type Person = { id: string; name: string; colour: string; portrait: string | null };

const SLOTS3 = [480, 960, 1440];
const letterGold: CSSProperties = { background: 'linear-gradient(180deg, #fff6d0 0%, #f7cd68 38%, #b8860b 52%, #ffe9a3 70%, #c99a2e 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' };
const SLOTS2 = [520, 1400];

const BRONZE_CONFETTI = ['#e8a874', '#b87035', '#ffe0c2', '#94511f', '#ffffff'];
const GOLD_CONFETTI = ['#f7cd68', '#fff1b8', '#ffffff', '#e9a400', '#c99a2e'];

export function GrandFinaleScene({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale!;
  // Preload every narration once (all of them — loading only one would hint at the result).
  useEffect(() => preloadNarrations(f.voice.preload), [f.voice.preload.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setFinaleStage(null), []);
  if (f.step === 'intro' || f.step === 'podium') return <FinaleIntro key={`intro-${f.at}`} view={view} client={client} />;
  if (f.step === 'third') return <ThirdPlace key={`third-${f.at}`} view={view} client={client} />;
  if (f.step === 'champion') return <Champion key={`champ-${f.at}`} view={view} client={client} />;
  return <FinalStandings view={view} />;
}

/** Diagnostics on the scene root (tests + the operator's devtools): which recording, real audio or fallback, position. */
const debug = (narr: { src: string | null } | null, audio: boolean, t: number): Record<string, string> => ({ 'data-narration': narr?.src?.split('/').pop() ?? 'none', 'data-audio': audio ? 'file' : 'fallback', 'data-pos': t.toFixed(2) });

/** Records the narration position of the FIRST revealed frame (tests / devtools): <html data-finale-reveal="third:38.71">. */
function markReveal(which: string, at: number, t: number) {
  const key = `${which}@${at}`;
  if (document.documentElement.dataset.finaleRevealKey === key) return;
  document.documentElement.dataset.finaleRevealKey = key;
  document.documentElement.dataset.finaleReveal = `${which}:${t.toFixed(3)}`;
}

const cast = (view: TvView): Person[] => view.contestants.map((c: ContestantPublic) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait }));

// ---------------------------------------------------------------- the introduction

function FinaleIntro({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale!;
  const { pos: t, cue, audio } = useFinaleNarration(f.voice.intro, FALLBACK_CUES.intro, f.at, f.voice.leadMs, client);
  const people = cast(view);
  const tri = cue.triptych ?? cue.duration * 0.4;
  const esc = cue.escalate ?? cue.duration * 0.8;
  const stage = musicStage(t, cue);
  useEffect(() => setFinaleStage({ key: `intro-${f.at}`, stage }), [stage, f.at]);
  useCrossing(t, { tri, esc, end: cue.duration }, (m) => {
    if (m === 'tri') playCue('whooshUp');
    if (m === 'esc') playCue('spotlightOn');
    if (m === 'end') playCue('bassImpact');
  });
  const held = t >= cue.duration;
  const { k: hit, index: bi } = beatPulse(t, cue.beats, 0.8);
  // Camera: a slow push through the opening, a breath through the triptych, a pull back as it escalates.
  const cam = t < tri ? 1.16 - 0.16 * easeInOut(prog(t, 0, tri)) : t < esc ? 1 + 0.03 * Math.sin((t - tri) * 0.5) : 1.03 - 0.05 * easeOut(prog(t, esc, esc + 4));
  const lit = Math.min(6, bi + 1);
  const title = 'THE GRAND FINALE';
  const forged = held ? 1 : prog(t, 0.2, tri * 0.85);
  const top = prog(t, tri - 0.4, tri + 1.4);
  const rise = (i: number) => (held ? 1 : easeOut(prog(t, tri + i * 0.35, tri + i * 0.35 + 1.8)));
  const surge = held ? 1 : prog(t, esc, esc + 2.5);
  return (
    <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage={held ? 'intro-hold' : t < 0 ? 'intro-lead' : 'intro'} {...debug(f.voice.intro, audio, t)}>
      {t >= -0.3 && (
        <motion.div initial={{ opacity: held ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }} style={full}>
          <GoldRoom glow={0.08 + 0.14 * surge + 0.08 * hit}>
            <div style={{ ...full, transform: `scale(${cam})`, transformOrigin: '50% 45%' }}>
              {surge > 0 && <Sunburst colour={`rgba(247,205,104,${0.05 * surge})`} speed={14} size={3600} style={{ top: -1300 }} />}
              {[160, 480, 800, 1120, 1440, 1760].map((x, i) => (
                <Beam key={x} x={x} angle={(i - 2.5) * 4 + Math.sin(t * 0.6 + i) * (4 + 10 * surge)} opacity={i < lit || held ? 0.18 + 0.3 * (i === bi % 6 ? hit : 0) + 0.25 * surge : 0} />
              ))}
              {/* the hairline that opens the finale */}
              <div aria-hidden style={{ position: 'absolute', left: 960 - 900 * easeOut(prog(t, 0, 2.5)), width: 1800 * easeOut(prog(t, 0, 2.5)), top: 540 - 160 * top, height: 3, background: 'linear-gradient(90deg, transparent, #f7cd68, #fff6d0, #f7cd68, transparent)', boxShadow: '0 0 24px rgba(247,205,104,0.8)', opacity: 1 - 0.5 * top }} />
              {/* the title, forged letter by letter, then raised to the top */}
              <div style={{ position: 'absolute', left: 0, right: 0, top: 330 - 280 * top, textAlign: 'center', transform: `scale(${1.6 - 0.6 * top})`, transformOrigin: '50% 0' }}>
                <div className="display" data-testid="tv-finale-title" style={{ fontSize: 110, lineHeight: 0.9, letterSpacing: `${0.6 - 0.45 * forged}em`, whiteSpace: 'nowrap', filter: `drop-shadow(0 3px 0 rgba(30,20,4,0.9)) drop-shadow(0 0 ${22 + 30 * hit}px rgba(247,205,104,0.45))` }}>
                  {title.split('').map((ch, i) => {
                    const k = Math.max(0, Math.min(1, forged * title.length * 1.2 - i));
                    // Gold per letter: background-clip text doesn't reach transformed children.
                    return <span key={i} style={{ ...letterGold, opacity: k, display: 'inline-block', transform: `translateY(${(1 - k) * -30}px)` }}>{ch === ' ' ? '\u00a0' : ch}</span>;
                  })}
                </div>
                <div className="label" style={{ marginTop: 26, fontSize: 30, letterSpacing: '0.55em', color: 'rgba(247,205,104,0.75)', opacity: prog(t, 2, 5) }}>{brand.shortName} · {brand.showDate}</div>
              </div>
              {/* one long halo behind all three — equal, never over any one person */}
              <div aria-hidden style={{ position: 'absolute', left: 140, right: 140, top: 430, height: 420, borderRadius: '50%', opacity: 0.35 * rise(2) + 0.25 * surge, background: 'radial-gradient(ellipse, rgba(247,205,104,0.35), transparent 70%)', filter: 'blur(10px)' }} />
              {people.map((p, i) => (
                <div key={p.id} style={{ position: 'absolute', left: SLOTS3[i] - 190, width: 380, top: 330 + 760 * (1 - rise(i)), display: 'flex', flexDirection: 'column', alignItems: 'center' }} data-testid={`tv-finale-cast-${p.name}`}>
                  <Pool x={190} y={-10} w={460} opacity={0.4 * rise(i) + 0.4 * (t >= tri ? hit : 0)} />
                  <div style={{ filter: `brightness(${0.85 + 0.35 * (t >= tri ? hit : 0) + 0.15 * surge})` }}>
                    <FramedPortrait person={p} size={250} nameSize={46} />
                  </div>
                  <Plinth width={330} height={260} style={{ marginTop: 22 }} />
                </div>
              ))}
              {(t >= esc || held) && (
                <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2 }} className="display" style={{ position: 'absolute', left: 0, right: 0, top: 248, textAlign: 'center', ...metalText(58, 'gold', 0.2), letterSpacing: '0.3em' }}>
                  Three contestants · One champion
                </motion.div>
              )}
            </div>
            <Particles preset="gold" intensity={held || t >= esc ? 0.9 : 0.4} />
            {t >= esc && <Particles preset="embers" intensity={0.6} />}
          </GoldRoom>
        </motion.div>
      )}
      {held && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.5, delay: 0.4 }} className="serif" data-testid="tv-finale-intro-hold" style={{ position: 'absolute', left: 0, right: 0, bottom: 26, textAlign: 'center', fontSize: 40, color: 'rgba(245,236,215,0.8)', letterSpacing: '0.12em' }}>
          One of them will be crowned tonight.
        </motion.div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- third place

function ThirdPlace({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale!;
  const third = (f.podium[f.podium.length - 1] ?? null) as PodiumEntry | null;
  const { pos: t, cue, audio } = useFinaleNarration(f.voice.third, FALLBACK_CUES.third, f.at, f.voice.leadMs, client);
  const people = cast(view);
  const hush = cue.hush ?? cue.duration - 3;
  const name = cue.name ?? cue.duration - 1.5;
  const nameEnd = cue.nameEnd ?? name + 1;
  const esc = cue.escalate ?? hush * 0.6;
  const settle = nameEnd + AFTER_NAME.third;
  const stage = musicStage(t, cue);
  useEffect(() => setFinaleStage({ key: `third-${f.at}`, stage }), [stage, f.at]);
  useCrossing(t, { hush, name, settle: settle - 1.2 }, (m) => {
    if (m === 'hush') playCue('clack');
    if (m === 'name') {
      playCue('thirdReveal');
      playCue('confettiPop');
      playCue('applause', { gain: 0.9 });
    }
    if (m === 'settle') playCue('whooshUp');
  });
  if (!third) return null;
  const revealed = t >= name;
  if (revealed && t - name < 2) markReveal('third', f.at, t);
  const contenders = t >= settle - 1.2;
  if (contenders) return <Contenders view={view} third={third} fresh={t < settle + 2} dbg={debug(f.voice.third, audio, t)} />;
  const i3 = Math.max(0, people.findIndex((p) => p.id === third.id));
  const dark = t >= hush && !revealed;
  // The roulette: phrase by phrase during the build, then a hop every 0.42 s once it escalates. Pure function of
  // the narration position and the beat count — it never knows (or hints at) who finished third.
  const { k: hit, index: bi } = beatPulse(t, cue.beats.filter((b) => b < hush), 0.9);
  const spot = t < 0 ? -1 : t < esc ? Math.max(0, bi) % 3 : (Math.max(0, bi) + Math.floor((t - esc) / 0.42)) % 3;
  const shake = !revealed && t >= esc && !dark ? Math.sin(t * 60) * 2 * hit : 0;
  const rt = t - name; // seconds since the name
  const centre = revealed ? easeInOut(prog(rt, 2.6, 4.2)) : 0;
  return (
    <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage={revealed ? 'third-reveal' : dark ? 'third-hush' : t < 0 ? 'third-lead' : 'third-build'} {...debug(f.voice.third, audio, t)}>
      <GoldRoom tint="bronze" glow={dark ? 0.02 : revealed ? 0.3 : 0.12 + 0.08 * hit}>
        <div style={{ ...full, transform: `translateX(${shake}px)` }}>
          {revealed && <Sunburst colour="rgba(232,150,90,0.08)" speed={10} size={3600} style={{ top: -1200 }} />}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', opacity: dark ? 0.15 : 1, transition: 'opacity 0.4s' }}>
            <div className="display" style={{ ...metalText(revealed ? 150 : 120, 'bronze', 0.4), letterSpacing: '0.1em', transition: 'font-size 0.3s' }}>Third place</div>
            {!revealed && <div className="label" style={{ fontSize: 28, letterSpacing: '0.5em', color: 'rgba(232,168,116,0.8)', marginTop: 14 }}>The bronze medal goes to…</div>}
          </div>
          {[300, 1620].map((x) => (
            <div key={x} style={{ position: 'absolute', left: x - 80, top: 20, opacity: dark ? 0.1 : 0.9 }}>
              <Medal metal="bronze" size={140} />
            </div>
          ))}
          {people.map((p, i) => {
            const isThird = revealed && i === i3;
            const lit = !dark && !revealed && i === spot;
            const x = isThird ? SLOTS3[i] + (960 - SLOTS3[i]) * centre : SLOTS3[i];
            const away = revealed && !isThird ? easeInOut(prog(rt, 2.6, 4)) : 0;
            const dimmed = dark ? 0.86 : revealed ? (isThird ? 0 : 0.7) : lit ? 0 : 0.45;
            return (
              <div key={p.id} style={{ position: 'absolute', left: x - 190, width: 380, top: 340 + (isThird ? -60 * centre : 0) + away * 700, opacity: 1 - away, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${isThird ? 1 + 0.45 * centre : 1})`, transformOrigin: '50% 30%', zIndex: isThird ? 5 : 1 }} data-testid={isThird ? 'tv-third-person' : undefined} data-name={isThird ? p.name : undefined}>
                {(lit || isThird) && <Beam x={190} top={-520} height={1400} width={520} opacity={isThird ? 0.9 : 0.75} colour={isThird ? 'rgba(255,200,150,0.75)' : 'rgba(255,236,190,0.6)'} />}
                <Pool x={190} y={-10} w={460} opacity={lit || isThird ? 0.9 : 0.15} colour="rgba(255,210,160,0.6)" />
                {dark && <HeartRing size={330} colour="rgba(232,150,90,0.55)" />}
                <FramedPortrait person={p} size={250} nameSize={46} metal={isThird ? 'bronze' : 'gold'} dim={dimmed} />
                <Plinth width={330} height={260} style={{ marginTop: 22, opacity: isThird ? 1 - centre : 1 }} />
              </div>
            );
          })}
          {revealed && (
            <>
              <Flash id={`third-${f.at}`} metal="bronze" />
              <Shockwave id={`tw-${f.at}`} x={SLOTS3[i3]} y={470} colour="rgba(240,170,110,0.9)" />
              <motion.div initial={{ y: -700, rotate: -30 }} animate={{ y: 0, rotate: -8 }} transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.25 }} style={{ position: 'absolute', left: SLOTS3[i3] + (960 - SLOTS3[i3]) * centre + 120, top: 250, zIndex: 9 }}>
                <Medal metal="bronze" size={190} />
              </motion.div>
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: 34, textAlign: 'center', zIndex: 8 }}>
                <motion.div initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 22, delay: 0.15 }} className="display" data-testid="tv-third-name" style={{ ...metalText(150, 'bronze', 0.5) }}>
                  {third.name}
                </motion.div>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 }} className="display" style={{ fontSize: 46, color: '#f5c296', letterSpacing: '0.2em', marginTop: 8 }}>
                  {third.score} points · bronze medallist
                </motion.div>
              </div>
              <Particles preset="cannons" burstAt={120} colors={BRONZE_CONFETTI} />
              <Particles preset="confetti" intensity={1.1} colors={BRONZE_CONFETTI} />
              <Particles preset="sparks" intensity={0.8} />
            </>
          )}
        </div>
      </GoldRoom>
    </div>
  );
}

/** A slow heartbeat ring behind a silhouette (the silence before a name). */
function HeartRing({ size, colour }: { size: number; colour: string }) {
  return (
    <motion.div aria-hidden animate={{ scale: [0.85, 1.15, 0.9, 1.25, 0.85], opacity: [0.2, 0.7, 0.3, 0.8, 0.2] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', left: 190 - size / 2, top: 140 - size / 2 + 60, width: size, height: size, borderRadius: '50%', border: `4px solid ${colour}`, boxShadow: `0 0 40px ${colour}`, pointerEvents: 'none' }} />
  );
}

/** The held "two contenders remain" composition (after third place; the champion reveal starts from it). */
function Contenders({ view, third, fresh, dbg }: { view: TvView; third: PodiumEntry; fresh: boolean; dbg?: Record<string, string> }) {
  const two = cast(view).filter((p) => p.id !== third.id);
  return (
    <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage="contenders" {...dbg}>
      <GoldRoom glow={0.16}>
        <ContenderRow two={two} fresh={fresh} t={null} />
        <motion.div initial={fresh ? { opacity: 0, y: -40, letterSpacing: '0.6em' } : false} animate={{ opacity: 1, y: 0, letterSpacing: '0.08em' }} transition={{ duration: 1.4 }} className="display" style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', ...metalText(118, 'gold', 0.4) }}>
          Two contenders remain
        </motion.div>
        <motion.div initial={fresh ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 1.2 }} className="label" style={{ position: 'absolute', left: 0, right: 0, top: 178, textAlign: 'center', fontSize: 30, letterSpacing: '0.6em', color: 'rgba(247,205,104,0.8)' }}>
          One crown
        </motion.div>
        <PlaceCard entry={third} metal="bronze" label="Third place" side="right" fresh={fresh} />
        <Particles preset="gold" intensity={0.7} />
      </GoldRoom>
    </div>
  );
}

/** Two contenders, equal in every respect, a gold seam (and the trophy) between them. `t` = narration seconds (null = held). */
function ContenderRow({ two, fresh, t, lit = [0.4, 0.4], dim = [0, 0], hideTrophy = false, children }: { two: Person[]; fresh: boolean; t: number | null; lit?: [number, number]; dim?: [number, number]; hideTrophy?: boolean; children?: ReactNode }) {
  const sway = t === null ? 0 : Math.sin(t * 0.7);
  return (
    <>
      {two.map((p, i) => (
        <Beam key={`b-${p.id}`} x={SLOTS2[i]} top={-300} height={1500} width={620} opacity={0.15 + 0.7 * lit[i]} angle={(i ? -1 : 1) * (6 + 3 * sway)} />
      ))}
      {/* the seam */}
      {[[240, 170], [730, 270]].map(([top, h]) => (
        <motion.div key={top} aria-hidden initial={fresh ? { scaleY: 0 } : false} animate={{ scaleY: 1 }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }} style={{ position: 'absolute', left: 958, top, width: 4, height: h, background: top < 500 ? 'linear-gradient(180deg, transparent, #fff6d0)' : 'linear-gradient(180deg, #f7cd68, transparent)', boxShadow: '0 0 30px rgba(247,205,104,0.9)', transformOrigin: top < 500 ? '50% 100%' : '50% 0%' }} />
      ))}
      {!hideTrophy && (
        <div style={{ position: 'absolute', left: 960 - 150, top: 420 }}>
          <Glossy3D kind="trophy" size={300} spin={0.7} tilt={0.12} />
        </div>
      )}
      {two.map((p, i) => (
        <motion.div key={p.id} initial={fresh ? { x: i ? 700 : -700, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ duration: 1.3, ease: [0.2, 0.8, 0.2, 1], delay: 0.2 }} style={{ position: 'absolute', left: SLOTS2[i] - 220, width: 440, top: 270, display: 'flex', flexDirection: 'column', alignItems: 'center' }} data-testid={`tv-contender-${p.name}`}>
          <Pool x={220} y={-10} w={520} opacity={0.2 + 0.7 * lit[i]} />
          <div style={{ filter: `brightness(${0.75 + 0.45 * lit[i]})` }}>
            <FramedPortrait person={p} size={330} nameSize={58} dim={dim[i]} />
          </div>
        </motion.div>
      ))}
      {children}
    </>
  );
}

/** A small engraved place card in a lower corner (third place, the runner-up). */
function PlaceCard({ entry, metal, label, side, fresh, testid }: { entry: PodiumEntry; metal: Metal; label: string; side: 'left' | 'right'; fresh: boolean; testid?: string }) {
  return (
    <motion.div data-testid={testid} initial={fresh ? { y: 260, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 22, delay: 0.6 }} style={{ position: 'absolute', [side]: 40, bottom: 34, display: 'flex', alignItems: 'center', gap: 18, padding: '14px 26px 14px 14px', background: 'rgba(12,9,5,0.88)', border: `3px solid ${METAL_GLOW[metal]}0.8)`, boxShadow: `0 0 40px ${METAL_GLOW[metal]}0.3)`, zIndex: 20 } as CSSProperties}>
      <FramedPortrait person={entry} size={96} metal={metal} name={false} />
      <div>
        <div className="label" style={{ fontSize: 22, letterSpacing: '0.3em', color: `${METAL_GLOW[metal]}0.95)` }}>{label}</div>
        <div className="display" style={{ ...metalText(52, metal, 0.2), whiteSpace: 'nowrap' }}>{entry.name}</div>
        <div className="display" style={{ fontSize: 28, color: '#f5ecd7', opacity: 0.85 }}>{entry.score} pts</div>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------- the champion

function Champion({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale!;
  const podium = f.podium.filter(Boolean) as PodiumEntry[];
  const third = podium[podium.length - 1];
  const champs = podium.filter((p) => p.rank === 1);
  const restRanks = podium.filter((p) => p.rank !== 1).map((p) => p.rank);
  const runners = champs.length > 1 ? [] : podium.filter((p) => p.rank !== 1 && p.rank === Math.min(...restRanks));
  const { pos: t, cue, audio } = useFinaleNarration(f.voice.winner, FALLBACK_CUES.winner, f.at, f.voice.leadMs, client);
  const two = cast(view).filter((p) => p.id !== third?.id);
  const hush = cue.hush ?? cue.duration - 3;
  const name = cue.name ?? cue.duration - 1.5;
  const nameEnd = cue.nameEnd ?? name + 1;
  const esc = cue.escalate ?? hush * 0.65;
  const stage = musicStage(t, cue);
  useEffect(() => setFinaleStage({ key: `champ-${f.at}`, stage }), [stage, f.at]);
  useCrossing(t, { hush, name, roar: name + 1.2, encore: name + 9 }, (m) => {
    if (m === 'hush') playCue('clack');
    if (m === 'name') {
      playCue('bassImpact');
      playCue('confettiPop');
      playCue('fireworks', { gain: 0.8 });
    }
    if (m === 'roar') {
      playCue('applauseHuge');
      playCue('stadiumCheer', { gain: 0.8 });
    }
    if (m === 'encore') playCue('applauseHuge', { gain: 0.7 });
  });
  const revealed = t >= name;
  if (revealed && t - name < 2) markReveal('champion', f.at, t);
  if (revealed) return <Crowned view={view} champs={champs} runners={runners} third={third} rt={t - name} settleAt={nameEnd - name + 4} fAt={f.at} dbg={debug(f.voice.winner, audio, t)} />;
  const dark = t >= hush;
  const beats = cue.beats.filter((b) => b < hush);
  const { k: hit, index: bi } = beatPulse(t, beats, 0.9);
  // Alternate the two sides phrase by phrase (and faster once it escalates) — symmetrical, result-blind.
  const side = t < esc ? Math.max(0, bi) % 2 : (Math.max(0, bi) + Math.floor((t - esc) / 0.5)) % 2;
  const heat = prog(t, esc, hush);
  const lit: [number, number] = dark ? [0, 0] : t < 0 ? [0.2, 0.2] : side === 0 ? [0.45 + 0.55 * hit, 0.25] : [0.25, 0.45 + 0.55 * hit];
  const shake = !dark && t >= esc ? Math.sin(t * 70) * 3 * hit * (0.5 + heat) : 0;
  const pan = dark ? 0 : (side === 0 ? -1 : 1) * 14 * (t >= esc ? 1 : 0.5);
  return (
    <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage={dark ? 'champion-hush' : t < 0 ? 'champion-lead' : 'champion-build'} {...debug(f.voice.winner, audio, t)}>
      <GoldRoom glow={dark ? 0.015 : 0.1 + 0.2 * heat + 0.06 * hit}>
        <div style={{ ...full, transform: `translateX(${pan + shake}px) scale(${1 + 0.04 * heat})`, transition: 'transform 0.6s ease-out' }}>
          {!dark && heat > 0 && <Sunburst colour={`rgba(247,205,104,${0.04 + 0.08 * heat})`} speed={Math.max(4, 16 - 10 * heat)} size={3400} style={{ top: -1150 }} />}
          <ContenderRow two={two} fresh={false} t={t} lit={lit} dim={dark ? [0.88, 0.88] : [0, 0]} hideTrophy={dark}>
            {dark && two.map((p, i) => (
              <div key={p.id} style={{ position: 'absolute', left: SLOTS2[i] - 220, top: 260, width: 440 }}>
                <HeartRing size={420} colour="rgba(247,205,104,0.45)" />
              </div>
            ))}
          </ContenderRow>
          {dark && (
            <div aria-hidden style={{ position: 'absolute', left: 960 - 150, top: 420, width: 300, height: 300, borderRadius: '50%', boxShadow: 'inset 0 0 0 2px rgba(247,205,104,0.25)', opacity: 0.6 }} />
          )}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', opacity: dark ? 0.08 : 1, transition: 'opacity 0.3s' }}>
            <div className="display" style={{ ...metalText(124, 'gold', 0.35 + 0.4 * heat) }}>The Grand Champion</div>
            <div className="label" style={{ fontSize: 28, letterSpacing: '0.5em', color: 'rgba(247,205,104,0.8)', marginTop: 14 }}>{brand.shortName}</div>
          </div>
          {/* the fuse: tension until the word before the pause */}
          <div aria-hidden style={{ position: 'absolute', left: 260, right: 260, bottom: 40, height: 6, background: 'rgba(247,205,104,0.12)' }}>
            <div style={{ width: `${100 * prog(t, 0, hush)}%`, height: '100%', background: 'linear-gradient(90deg, #a67c1a, #f7cd68, #fff6d0)', boxShadow: dark ? 'none' : '0 0 18px rgba(255,230,160,0.9)', opacity: dark ? 0.2 : 1 }} />
          </div>
        </div>
        {third && <div style={{ opacity: dark ? 0.08 : 1, transition: 'opacity 0.3s' }}><PlaceCard entry={third} metal="bronze" label="Third place" side="right" fresh={false} /></div>}
        {!dark && t >= esc && <Particles preset="embers" intensity={1} />}
        {!dark && <Particles preset="gold" intensity={0.6} />}
      </GoldRoom>
    </div>
  );
}

/** The crowning: from the onset of the name. `rt` = seconds since the name. */
function Crowned({ view, champs, runners, third, rt, settleAt, fAt, dbg }: { view: TvView; champs: PodiumEntry[]; runners: PodiumEntry[]; third: PodiumEntry | undefined; rt: number; settleAt: number; fAt: number; dbg?: Record<string, string> }) {
  const two = cast(view).filter((p) => p.id !== third?.id);
  const joint = champs.length > 1;
  const fresh = rt < 3;
  const champName = champs.map((c) => c.name).join(' & ');
  const margin = !joint && runners[0] ? champs[0].score - runners[0].score : 0;
  const settled = rt >= settleAt;
  const big = joint ? 360 : 470;
  return (
    <div style={{ ...full, background: '#000', perspective: 1600 }} data-testid="tv-finale" data-stage={settled ? 'champion' : 'champion-reveal'} data-champion={champs.map((c) => c.name).join(',')} {...dbg}>
      <GoldRoom glow={0.42}>
        {[...Array(6)].map((_, i) => (
          <motion.div key={i} aria-hidden animate={{ rotate: [(i - 2.5) * 11 - 5, (i - 2.5) * 11 + 5, (i - 2.5) * 11 - 5], opacity: [0.35, 0.65, 0.35] }} transition={{ duration: 4 + i * 0.6, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', left: 960 - 220, top: -220, width: 440, height: 1800, transformOrigin: '50% 0%', background: 'linear-gradient(180deg, rgba(255,226,150,0.45), rgba(255,226,150,0) 80%)', clipPath: 'polygon(46% 0, 54% 0, 100% 100%, 0 100%)', filter: 'blur(10px)', mixBlendMode: 'screen' }} />
        ))}
        <Sunburst colour="rgba(247,205,104,0.1)" speed={12} size={3800} style={{ top: -1250 }} />
        <motion.div initial={{ scale: fresh ? 1.25 : 1 }} animate={{ scale: [1, 1.025, 1] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} style={full}>
          <motion.div initial={fresh ? { opacity: 0, y: -80, letterSpacing: '0.7em', scale: 1.4 } : false} animate={{ opacity: 1, y: 0, letterSpacing: '0.04em', scale: 1 }} transition={{ duration: 1.3, delay: 0.3 }} style={{ position: 'absolute', left: 0, right: 0, top: 22, textAlign: 'center', zIndex: 6 }}>
            <div className="display" data-testid="tv-champion-title" style={{ ...metalText(130, 'gold', 0.6) }}>Grand Champion</div>
          </motion.div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 190, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 50, zIndex: 4 }}>
            <motion.div initial={fresh ? { y: 500, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.6, delay: 0.6, ease: [0.2, 0.8, 0.2, 1] }} style={{ marginRight: -30 }}>
              <Glossy3D kind="trophy" size={joint ? 280 : 380} spin={1.1} tilt={0.15} />
            </motion.div>
            {champs.map((c, i) => {
              const from = two.findIndex((p) => p.id === c.id);
              const dx = from >= 0 ? SLOTS2[from] - 960 : 0;
              return (
                <motion.div key={c.id} initial={fresh ? { x: dx, y: 80, scale: 0.7 } : false} animate={{ x: 0, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.05 + i * 0.15 }} style={{ position: 'relative' }}>
                  <div style={{ boxShadow: '0 0 160px rgba(247,205,104,0.75)' }}>
                    <FramedPortrait person={c} size={big} name={false} testid="tv-champion-portrait" />
                  </div>
                  <motion.div initial={fresh ? { y: -700, rotate: -50 } : false} animate={{ y: 0, rotate: -14 }} transition={{ type: 'spring', stiffness: 260, damping: 13, delay: 1.3 + i * 0.2 }} style={{ position: 'absolute', left: -175, top: -40 }}>
                    <Glossy3D kind="crown" size={240} spin={0.6} tilt={0.35} />
                  </motion.div>
                </motion.div>
              );
            })}
            <motion.div initial={fresh ? { y: 500, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.6, delay: 0.75, ease: [0.2, 0.8, 0.2, 1] }} style={{ marginLeft: -30 }}>
              <Glossy3D kind="star" size={joint ? 240 : 320} spin={-0.9} />
            </motion.div>
          </div>
          <motion.div initial={fresh ? { scale: 3.2, opacity: 0, filter: 'blur(20px)' } : false} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 380, damping: 20, delay: 0.1 }} style={{ position: 'absolute', left: 0, right: 0, top: joint ? 650 : 760, textAlign: 'center', zIndex: 7 }}>
            <div className="display" data-testid="tv-champion-name" style={{ ...metalText(champName.length > 14 ? 150 : 210, 'gold', 0.7), whiteSpace: 'nowrap' }}>{champName}</div>
          </motion.div>
          <motion.div initial={fresh ? { opacity: 0, y: 30 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.2 }} className="display" style={{ position: 'absolute', left: 0, right: 0, top: joint ? 830 : 965, textAlign: 'center', fontSize: 50, color: '#fff1b8', letterSpacing: '0.12em', textShadow: '0 0 20px rgba(247,205,104,0.6)', zIndex: 7 }}>
            {champs[0]?.score} points{margin > 0 ? ` · won by ${margin}` : joint ? ' · a dead heat' : ''}
          </motion.div>
        </motion.div>
        {/* the runner-up is revealed naturally alongside, and third place stays acknowledged */}
        {runners[0] && (
          <motion.div initial={fresh ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 2.2, duration: 1 }}>
            <PlaceCard entry={runners[0]} metal="silver" label={runners.length > 1 ? 'Joint runner-up' : 'Runner-up'} side="left" fresh={fresh} testid="tv-runner-up" />
          </motion.div>
        )}
        {third && third.rank !== 1 && !runners.some((r) => r.id === third.id) && (
          <motion.div initial={fresh ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 2.6, duration: 1 }}>
            <PlaceCard entry={third} metal="bronze" label="Third place" side="right" fresh={fresh} />
          </motion.div>
        )}
        <Particles preset="gold" intensity={settled ? 1.4 : 0.8} />
        {!settled && (
          <>
            <Particles preset="fireworks" burstAt={150} />
            <Particles preset="cannons" burstAt={250} colors={[...GOLD_CONFETTI, colourById(champs[0]?.colour).hex]} />
            <Particles preset="confetti" intensity={1.4} colors={GOLD_CONFETTI} />
          </>
        )}
        {settled && <Particles preset="confetti" intensity={0.5} colors={GOLD_CONFETTI} />}
      </GoldRoom>
      {rt < 1.2 && <Flash id={`champ-${fAt}`} metal="gold" duration={1.1} />}
      {rt < 1.5 && <Shockwave id={`cw-${fAt}`} x={960} y={440} />}
    </div>
  );
}

// ---------------------------------------------------------------- final standings

const STAND = [
  { idx: 1, x: 300, h: 300, metal: 'silver' as Metal },
  { idx: 0, x: 760, h: 430, metal: 'gold' as Metal },
  { idx: 2, x: 1220, h: 210, metal: 'bronze' as Metal },
];

function FinalStandings({ view }: { view: TvView }) {
  const f = view.production.finale!;
  const podium = f.podium.filter(Boolean) as PodiumEntry[];
  const fresh = view.serverNow - f.at < 8000;
  const metalFor = (e: PodiumEntry): Metal => (e.rank === 1 ? 'gold' : e.rank === 2 ? 'silver' : 'bronze');
  const label = (e: PodiumEntry) => {
    const joint = podium.filter((x) => x.rank === e.rank).length > 1;
    const base = e.rank === 1 ? 'Grand Champion' : e.rank === 2 ? 'Runner-up' : 'Third place';
    return joint ? `Joint ${base.toLowerCase()}` : base;
  };
  return (
    <div style={{ ...full, background: '#000' }} data-testid="tv-finale" data-stage="standings">
      <GoldRoom glow={0.3}>
        <Sunburst colour="rgba(247,205,104,0.05)" speed={30} size={3600} style={{ top: -1300 }} />
        <motion.div initial={fresh ? { opacity: 0, y: -40 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2 }} style={{ position: 'absolute', left: 0, right: 0, top: 30, textAlign: 'center' }}>
          <div className="display" style={{ ...metalText(120, 'gold', 0.45) }}>Final standings</div>
          <div className="label" style={{ fontSize: 26, letterSpacing: '0.5em', color: 'rgba(247,205,104,0.8)', marginTop: 12 }}>{brand.shortName} · {brand.showDate}</div>
        </motion.div>
        {STAND.map(({ idx, x, h }, k) => {
          const e = podium[idx];
          if (!e) return null;
          const metal = metalFor(e);
          return (
            <div key={e.id} style={{ position: 'absolute', left: x, bottom: 0, width: 400, height: h + 560 }} data-testid={`tv-podium-${e.name}`}>
              <motion.div initial={fresh ? { y: h + 40 } : false} animate={{ y: 0 }} transition={{ duration: 1.4, delay: 0.3 + k * 0.25, ease: [0.2, 0.8, 0.2, 1] }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
                <Plinth width={400} height={h} metal={metal} label={<span className="display" style={{ fontSize: 150, color: 'rgba(40,24,4,0.75)', textShadow: '0 3px 0 rgba(255,255,255,0.35)' }}>{e.rank}{podium.filter((p) => p.rank === e.rank).length > 1 ? '=' : ''}</span>} />
              </motion.div>
              <motion.div initial={fresh ? { y: 120, opacity: 0, scale: 0.6 } : false} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 18, delay: 1.2 + (2 - k) * 0.35 }} style={{ position: 'absolute', left: 0, right: 0, bottom: h + 18, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {e.rank === 1 && (
                  <div style={{ marginBottom: -36, zIndex: 3 }}>
                    <Glossy3D kind="crown" size={150} spin={0.7} tilt={0.3} />
                  </div>
                )}
                <FramedPortrait person={e} size={e.rank === 1 ? 230 : 190} metal={metal} nameSize={e.rank === 1 ? 50 : 42} />
                <div className="label" style={{ marginTop: 10, fontSize: 24, letterSpacing: '0.3em', color: `${METAL_GLOW[metal]}0.95)` }}>{label(e)}</div>
                <div style={{ marginTop: 2 }}>
                  <Odometer value={String(e.score)} size={70} metal={metal} delay={fresh ? 1.6 + (2 - k) * 0.35 : 0} duration={fresh ? 1.8 : 0.01} testid={`tv-standings-score-${e.name}`} />
                </div>
              </motion.div>
            </div>
          );
        })}
        <Particles preset="gold" intensity={0.9} />
        <Particles preset="confetti" intensity={0.35} colors={GOLD_CONFETTI} />
      </GoldRoom>
    </div>
  );
}

export type { FinaleCue };
