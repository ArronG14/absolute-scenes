import { AnimatePresence, motion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';
import { OL_REVEAL, type OlPublicRound, type OlTvView } from '../../../engine/games/outlasted/engine';
import { HOST_COLOUR, colourById } from '../../../shared/palette';
import type { TvView } from '../../../shared/types';
import { Portrait } from '../../components/Portrait';
import { RulesScreen, useLoop } from '../../components/RulesScreen';
import { isRecent, spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { useEventCue } from '../../design/sequence';
import { useServerNow, type ShowClient } from '../../net/client';

/**
 * Outlasted TV: a survival show. Charcoal set, bone-white type, survival orange; difficulty climbs
 * green → amber → orange → red, Sudden Death is violet. Alive = full colour, OUT = greyed with a red
 * stamp. The reveal is one short beat: contestants' answers together, the Host's 1.6 s later, then
 * SAFE/OUT. No answers are shown before the reveal (the TV only knows who has locked).
 */
export const OL = { bg: '#121417', panel: '#1d2127', bone: '#efe6d2', orange: HOST_COLOUR.hex, // the Host's colour — the one source (final amendment §1)
   safe: '#2fbf71', out: '#e23b2e', ink: '#0b0c0f', steel: '#8a93a3' } as const;
export const TIER: Record<string, { label: string; colour: string; ink: string }> = {
  easy: { label: 'Easy', colour: '#2fbf71', ink: OL.ink },
  medium: { label: 'Medium', colour: '#f5b700', ink: OL.ink },
  hard: { label: 'Hard', colour: '#ff6a13', ink: OL.ink },
  brutal: { label: 'Brutal', colour: '#e23b2e', ink: '#fff' },
  sudden: { label: 'Sudden Death · 50/50', colour: '#9b5de5', ink: '#fff' },
};
const INK = OL.ink;
type G = OlTvView;
export type Who = { id: string; name: string; hex: string; colour: string; portrait: string | null };

export function usePeople(view: TvView) {
  return (id: string | null | undefined): Who => {
    if (id === 'host') return { id: 'host', name: view.social.hostName, hex: HOST_COLOUR.hex, colour: HOST_COLOUR.id, portrait: view.production?.media?.hostPortrait ?? null };
    const c = view.contestants.find((x) => x.id === id);
    return { id: id ?? '', name: c?.name ?? '—', hex: colourById(c?.colour).hex, colour: c?.colour ?? '', portrait: c?.portrait ?? null };
  };
}

export function OlLogo({ size = 46 }: { size?: number }) {
  return (
    <span className="display" style={{ fontSize: size, letterSpacing: '0.04em', color: OL.bone, textShadow: inkOutline(size / 18, INK, size / 9), whiteSpace: 'nowrap' }}>
      OUT<span style={{ color: OL.orange }}>LAST</span>ED
    </span>
  );
}

const tierLabel = (r: OlPublicRound, perTier: number) => (r.kind === 'sudden' ? TIER.sudden.label : `${TIER[r.tier].label} · ${(r.step % perTier) + 1} of ${perTier}`);

function Header({ g }: { g: G }) {
  const r = g.round;
  const steps = 8;
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, top: 40, display: 'flex', alignItems: 'center', gap: 28, zIndex: 5 }}>
      <OlLogo />
      <span className="display" data-testid="ol-tv-heat" style={{ fontSize: 34, background: OL.bone, color: INK, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '0 16px 4px', textTransform: 'uppercase' }}>
        Heat {g.heat.n} of {g.heats}
      </span>
      {g.heat.reduced && <span className="display" data-testid="ol-tv-reduced" style={{ fontSize: 28, color: OL.out, textTransform: 'uppercase' }}>Bonus cut to {g.settings.reducedBonus}</span>}
      <div style={{ flex: 1 }} />
      {/* The difficulty ladder: 2 Easy · 2 Medium · 2 Hard · 2 Brutal · Sudden Death */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }} aria-label="difficulty">
        {Array.from({ length: steps }, (_, i) => {
          const t = ['easy', 'medium', 'hard', 'brutal'][Math.floor(i / 2)];
          const here = g.stage === 'round' && r.kind === 'regular' && r.step === i;
          const past = r.kind === 'sudden' || r.step > i;
          return <span key={i} style={{ width: here ? 34 : 22, height: 22, border: `4px solid ${INK}`, background: past || here ? TIER[t].colour : OL.panel, opacity: past && !here ? 0.5 : 1 }} />;
        })}
        <span className="display" style={{ marginLeft: 6, fontSize: 26, padding: '0 10px 3px', border: `4px solid ${INK}`, background: r.kind === 'sudden' ? TIER.sudden.colour : OL.panel, color: '#fff' }}>50/50</span>
      </div>
    </div>
  );
}

const Big = ({ children, size = 120, colour = OL.bone, style }: { children: ReactNode; size?: number; colour?: string; style?: CSSProperties }) => (
  <div className="display" style={{ fontSize: size, lineHeight: 0.95, textTransform: 'uppercase', color: colour, textShadow: inkOutline(size / 28, INK, size / 14), textAlign: 'center', ...style }}>{children}</div>
);

// ---------------------------------------------------------------- root

export function OlTv({ view, client }: { view: TvView; client: ShowClient }) {
  const g = view.game as G | null;
  const now = useServerNow(client, 100);
  const person = usePeople(view);
  if (!g) return <div style={{ position: 'absolute', inset: 0, background: OL.bg }} />;
  const key = g.stage === 'heatWon' ? `won-${g.heat.n}` : `r-${g.round.n}`;
  return (
    <div data-testid="ol-tv" data-stage={g.stage} data-kind={g.round.kind} style={{ position: 'absolute', inset: 0, background: OL.bg, color: OL.bone, overflow: 'hidden' }}>
      <Stripes colour={g.stage === 'round' ? (g.round.kind === 'sudden' ? TIER.sudden.colour : TIER[g.round.tier].colour) : OL.orange} />
      <Header g={g} />
      <AnimatePresence mode="wait">
        <motion.div key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} style={{ position: 'absolute', inset: 0 }}>
          {g.stage === 'heatWon' ? <HeatWon g={g} person={person} now={now} /> : <RoundScene g={g} person={person} now={now} ids={view.contestants.map((c) => c.id)} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** A flat diagonal band in the tier colour (static). */
function Stripes({ colour }: { colour: string }) {
  return (
    <svg width={1920} height={1080} aria-hidden style={{ position: 'absolute', inset: 0 }}>
      <polygon points="0,700 1920,420 1920,560 0,840" fill={colour} opacity={0.16} />
      <polygon points="0,860 1920,580 1920,600 0,880" fill={colour} opacity={0.3} />
    </svg>
  );
}

// ---------------------------------------------------------------- a category

function RoundScene({ g, person, now, ids }: { g: G; person: (id: string | null | undefined) => Who; now: number; ids: string[] }) {
  const r = g.round;
  const tier = r.kind === 'sudden' ? TIER.sudden : TIER[r.tier];
  const t = r.revealedAt === null ? -1 : isRecent(r.revealedAt, now, 60_000) ? now - r.revealedAt : Infinity;
  const hostShown = t >= OL_REVEAL.hostAt;
  const verdict = t >= OL_REVEAL.verdictAt;
  useEventCue('reveal', r.revealedAt, now);
  useEventCue('stamp', r.revealedAt, now, OL_REVEAL.hostAt);
  useEventCue((r.outcome && Object.values(r.outcome).every((v) => v === 'out') ? 'trapdoor' : 'gavel'), r.revealedAt, now, OL_REVEAL.verdictAt);
  // All three, always in the same seats: anyone out of this heat stays on screen, greyed.
  const everyone = ids;
  const safeCount = r.outcome ? r.players.filter((p) => r.outcome![p] === 'safe').length : null;
  const banner = (at: number | null, ms: number) => at !== null && isRecent(at, now, ms) && now - at >= 0;
  return (
    <>
      <motion.div initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.soft} style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center' }}>
        <span className="display" data-testid="ol-tv-tier" style={{ fontSize: 40, background: tier.colour, color: tier.ink, border: `5px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: '2px 22px 6px', textTransform: 'uppercase' }}>
          {tierLabel(r, g.settings.perTier)}
        </span>
      </motion.div>
      {r.options ? (
        <div style={{ position: 'absolute', left: 140, right: 140, top: 250, display: 'flex', gap: 60, alignItems: 'center', justifyContent: 'center' }}>
          {r.options.map((o, i) => (
            <motion.div key={o} initial={{ scale: 0.6, opacity: 0, rotate: i ? 4 : -4 }} animate={{ scale: 1, opacity: 1, rotate: i ? 1.5 : -1.5 }} transition={{ ...spring.slam, delay: 0.15 * i }} className="display" style={{ flex: 1, textAlign: 'center', fontSize: o.length > 12 ? 78 : 104, background: i ? OL.bone : TIER.sudden.colour, color: i ? INK : '#fff', border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '24px 20px 32px', textTransform: 'uppercase' }}>
              {o}
            </motion.div>
          ))}
        </div>
      ) : (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.soft} style={{ position: 'absolute', left: 120, right: 120, top: 245 }}>
          <Big size={r.text.length > 34 ? 96 : 116} style={{ textTransform: 'none' }}>
            <span data-testid="ol-tv-category">{r.text}</span>
          </Big>
        </motion.div>
      )}
      {/* Contestants + the Host */}
      <div style={{ position: 'absolute', left: 60, right: 60, top: 520, display: 'flex', justifyContent: 'center', gap: 34 }}>
        {everyone.map((id) => {
          const p = person(id);
          const inIt = r.players.includes(id);
          const v = verdict && r.outcome ? r.outcome[id] : null;
          return (
            <Card key={id} who={p} testid={`ol-card-${p.name}`} state={!inIt ? 'gone' : v ? v : r.locked[id] ? 'locked' : 'thinking'} answer={t >= 0 && inIt ? r.answers?.[id] ?? '' : null} points={v === 'safe' && r.kind === 'regular' ? g.settings.survivePoints : null} />
          );
        })}
        <Card who={person('host')} host testid="ol-card-host" state={r.hostLocked ? 'locked' : 'thinking'} answer={hostShown ? r.hostAnswer ?? '' : null} />
      </div>
      {verdict && safeCount !== null && !r.committed && (
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.5 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 34 }}>
          <Big size={64} colour={safeCount === 0 ? OL.out : safeCount === 1 ? OL.orange : OL.bone}>
            {safeCount === 0 ? 'Nobody survived…' : safeCount === 1 ? `${person(r.players.find((p) => r.outcome![p] === 'safe')).name} is the last one standing…` : `${safeCount} survive`}
          </Big>
        </motion.div>
      )}
      {r.revealedAt === null && (
        <div className="display" data-testid="ol-tv-status" style={{ position: 'absolute', left: 0, right: 0, bottom: 44, textAlign: 'center', fontSize: 44, textTransform: 'uppercase', color: r.players.every((p) => r.locked[p]) && r.hostLocked ? OL.orange : OL.steel }}>
          {r.players.every((p) => r.locked[p]) && r.hostLocked ? 'Everyone’s locked in · here come the answers' : 'Don’t say what the Host says'}
        </div>
      )}
      {/* Entry stings, briefly over the first 50/50 */}
      {banner(g.heat.wipeoutAt, 3600) && r.kind === 'sudden' && r.revealedAt === null && (
        <Takeover key={`w${g.heat.wipeoutAt}`} colour={OL.out} title="Total wipeout!" sub="Nobody survived. We’re going straight to Sudden Death." testid="ol-tv-wipeout" />
      )}
      {!banner(g.heat.wipeoutAt, 3600) && banner(g.heat.suddenAt, 3200) && r.kind === 'sudden' && r.revealedAt === null && (
        <Takeover key={`s${g.heat.suddenAt}`} colour={TIER.sudden.colour} title="Sudden death" sub="Fifty-fifty. Pick the side the Host doesn’t." testid="ol-tv-sudden" />
      )}
    </>
  );
}

function Takeover({ colour, title, sub, testid }: { colour: string; title: string; sub: string; testid: string }) {
  return (
    <motion.div data-testid={testid} initial={{ opacity: 1 }} animate={{ opacity: [1, 1, 0] }} transition={{ duration: 3.4, times: [0, 0.85, 1] }} style={{ position: 'absolute', inset: 0, background: colour, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 20, pointerEvents: 'none' }}>
      <motion.div initial={{ scale: 2, rotate: -6 }} animate={{ scale: 1, rotate: -2 }} transition={spring.slam}>
        <Big size={200} colour="#fff">{title}</Big>
      </motion.div>
      <div className="serif" style={{ fontSize: 60, marginTop: 26, color: '#fff' }}>{sub}</div>
    </motion.div>
  );
}

function Card({ who, state, answer, points, host, testid }: { who: Who; state: 'thinking' | 'locked' | 'safe' | 'out' | 'gone'; answer: string | null; points?: number | null; host?: boolean; testid: string }) {
  const gone = state === 'gone';
  const border = state === 'safe' ? OL.safe : state === 'out' ? OL.out : host ? OL.orange : INK;
  return (
    <motion.div data-testid={testid} data-state={state} animate={{ scale: state === 'safe' ? 1.04 : 1, opacity: gone ? 0.4 : 1 }} transition={spring.soft} style={{ position: 'relative', width: 390, filter: gone ? 'grayscale(1)' : undefined }}>
      <div style={{ background: host ? '#2a1a10' : OL.panel, border: `7px solid ${border}`, boxShadow: `12px 12px 0 ${INK}`, padding: '18px 14px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <Portrait src={who.portrait} name={who.name} colour={who.colour} size={150} border={6} shadow={false} />
        <div className="display" style={{ fontSize: 46, textTransform: 'uppercase', color: OL.bone, textShadow: inkOutline(2.5, INK, 5), whiteSpace: 'nowrap' }}>{host ? `${who.name} · Host` : who.name}</div>
        <div style={{ height: 96, width: '100%', display: 'grid', placeItems: 'center' }}>
          {answer !== null ? (
            <motion.div data-testid={`${testid}-answer`} initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ ...spring.pop }} className="display" style={{ width: '100%', textAlign: 'center', fontSize: answer.length > 16 ? 34 : answer.length > 10 ? 42 : 52, background: host ? OL.orange : OL.bone, color: INK, border: `5px solid ${INK}`, padding: '6px 10px 10px', textTransform: 'uppercase', overflowWrap: 'anywhere', lineHeight: 1 }}>
              {answer}
            </motion.div>
          ) : (
            <div className="display" style={{ fontSize: 34, textTransform: 'uppercase', color: gone ? OL.out : state === 'locked' ? OL.safe : OL.steel }}>
              {gone ? 'Out' : state === 'locked' ? '🔒 Locked in' : 'Thinking…'}
            </div>
          )}
        </div>
      </div>
      {(state === 'safe' || state === 'out') && (
        <motion.div initial={{ scale: 2.4, opacity: 0, rotate: -18 }} animate={{ scale: 1, opacity: 1, rotate: -9 }} transition={spring.slam} className="display" style={{ position: 'absolute', left: '50%', top: 40, translate: '-50% 0', fontSize: 70, color: '#fff', background: state === 'safe' ? OL.safe : OL.out, border: `6px solid ${INK}`, padding: '0 22px 8px', textTransform: 'uppercase', whiteSpace: 'nowrap', zIndex: 3 }}>
          {state === 'safe' ? (points ? `Safe +${points}` : 'Safe') : 'Out'}
        </motion.div>
      )}
    </motion.div>
  );
}

// ---------------------------------------------------------------- heat winner

function HeatWon({ g, person, now }: { g: G; person: (id: string | null | undefined) => Who; now: number }) {
  const w = person(g.heat.winner);
  useEventCue('fanfare', g.heat.wonAt, now);
  return (
    <div data-testid="ol-tv-heat-won" style={{ position: 'absolute', inset: 0 }}>
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={spring.soft} style={{ position: 'absolute', left: 0, right: 0, top: 150 }}>
        <div className="serif" style={{ textAlign: 'center', fontSize: 62, color: OL.orange }}>Heat {g.heat.n} · the last one standing</div>
      </motion.div>
      <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring.slam, delay: 0.3 }} style={{ position: 'absolute', left: 0, right: 0, top: 250, display: 'flex', justifyContent: 'center' }}>
        <Portrait src={w.portrait} name={w.name} colour={w.colour} size={330} border={12} />
      </motion.div>
      <motion.div initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring.slam, delay: 0.9 }} style={{ position: 'absolute', left: 0, right: 0, top: 620 }}>
        <Big size={150}>{w.name}</Big>
        <Big size={96} colour={OL.orange}>Outlasted everyone</Big>
      </motion.div>
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 1.6 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 60, textAlign: 'center' }}>
        <span className="display" data-testid="ol-tv-bonus" style={{ fontSize: 72, background: OL.safe, color: INK, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '0 28px 10px' }}>
          +{g.heat.bonus} victory bonus
        </span>
        {g.heat.reduced && <div className="display" style={{ marginTop: 22, fontSize: 40, color: OL.out, textTransform: 'uppercase' }}>Cut from {g.settings.winBonus} after a total wipeout</div>}
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------- the ready card

const RULES_PALETTE = { bg: OL.bg, text: OL.bone, title: OL.bone, accent: OL.orange, panel: OL.bone, panelText: INK, ink: INK };

function SameExample() {
  const f = useLoop([0, 1, 2] as const, 1300);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
      {['MARS', 'TWIX'].map((x, i) => (
        <div key={x} className="display" style={{ fontSize: 40, background: f >= 2 ? (i ? OL.out : OL.safe) : OL.bone, color: f >= 2 ? '#fff' : INK, border: `5px solid ${INK}`, padding: '4px 14px 8px' }}>{x}</div>
      ))}
      <div className="display" style={{ fontSize: 40, background: OL.orange, color: INK, border: `5px solid ${INK}`, padding: '4px 14px 8px', opacity: f >= 1 ? 1 : 0.15 }}>TWIX</div>
    </div>
  );
}

function LadderExample() {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 10, paddingBottom: 50 }}>
      {(['easy', 'medium', 'hard', 'brutal', 'sudden'] as const).map((t, i) => (
        <div key={t} className="display" style={{ width: 86, height: 60 + i * 34, background: TIER[t].colour, border: `5px solid ${INK}`, color: TIER[t].ink, display: 'grid', placeItems: 'end center', fontSize: 18, paddingBottom: 6, textTransform: 'uppercase' }}>{t === 'sudden' ? '50/50' : t}</div>
      ))}
    </div>
  );
}

function BonusExample() {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <div className="display" style={{ fontSize: 46, background: OL.safe, color: INK, border: `5px solid ${INK}`, padding: '2px 18px 6px' }}>SAFE +5</div>
      <div className="display" style={{ fontSize: 46, background: OL.orange, color: INK, border: `5px solid ${INK}`, padding: '2px 18px 6px' }}>LAST ONE +20</div>
    </div>
  );
}

export function OlIntro({ number }: { number: string; title: string }) {
  return (
    <RulesScreen
      number={number}
      palette={RULES_PALETTE}
      title={<>Out<span style={{ color: OL.orange }}>last</span>ed</>}
      tagline="Everyone answers. Including me."
      steps={[
        { heading: 'One rule', body: <>Same category for everyone — <b>including the Host</b>. Answer privately. <b>Say the same thing as the Host and you’re out.</b></>, visual: <SameExample /> },
        { heading: 'It gets tighter', body: <>Two Easy, two Medium, two Hard, two Brutal — fewer answers each time. Then <b>Sudden Death: 50/50s</b> until one is left.</>, visual: <LadderExample /> },
        { heading: 'Four heats', body: <>Survive a category: <b>+5</b>. Last one standing: <b>+20</b>. Everyone back in for the next heat.</>, visual: <BonusExample /> },
      ]}
      footnote={
        <>
          <span className="display" style={{ fontSize: 40, background: OL.out, color: '#fff', border: `4px solid ${INK}`, padding: '0 14px 4px', textTransform: 'uppercase', flex: 'none' }}>Wipeout</span>
          <span>Nobody survives? You all come back — straight to Sudden Death, and the bonus drops to 10. 50/50s earn no +5.</span>
        </>
      }
    />
  );
}
