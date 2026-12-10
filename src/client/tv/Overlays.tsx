/**
 * Whole-show TV takeovers (Phase 2 §4 signature moments + §6 leaderboards).
 * One overlay at a time on top of whatever scene is running; the server only
 * puts one on screen at a safe moment and removes it afterwards, so the
 * scene underneath (never unmounted) is exactly as it was. Short moments
 * (~4 s) auto-return; long ones hold until the host resumes.
 */
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { brand } from '../../config/brand';
import type { LeaderboardFrame, LeaderboardRow } from '../../shared/production';
import type { Overlay } from '../../shared/social';
import type { HouseRule, TvView } from '../../shared/types';
import { playCue } from '../audio/showAudio';
import { Glossy3D } from '../components/Glossy3D';
import { Particles } from '../components/Particles';
import { Portrait, colourOfId } from '../components/Portrait';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { play, type Cue } from '../design/sound';
import { useServerNow, type ShowClient } from '../net/client';
import { Accusation, BountyPoster, BountyTutorial, FreedomBought, PowerActivated, PowerTutorial } from './Chaos';
import { Emergency, MemoryChallenge, MissionClaim } from './Secret';
import { CardTakeover, CardsIntro } from './Cards';
import { Big, CREAM, GOLD, INK, MINT, NAVY, NamePlate, PINK, PURPLE, RED, Stamp, Stripes, Sunburst, YELLOW, full, useSettled } from './kit';

export const colourOf = (id: unknown) => colourOfId(String(id ?? ''));

/** Stings when an overlay appears (or a VAR verdict lands). */
const STINGS: Partial<Record<Overlay['kind'], string>> = {
  ruleBreak: 'siren',
  headmaster: 'schoolBell',
  ruleAnnounce: 'royalFanfare',
  ruleRepealed: 'stamp',
  immunityUnlocked: 'immunityUnlock',
  immunityWaived: 'immunityRedeem',
  shotTime: 'shotTime',
  var: 'varSting',
  breakingNews: 'newsSting',
  tvMessage: 'whooshUp',
  houseRules: 'gavel',
  technical: 'techBeep',
  intermission: 'whooshDown',
  accusation: 'siren',
  bounty: 'drumRoll',
  bountyTutorial: 'gameTitle',
  powerActivated: 'immunityUnlock',
  freedom: 'stamp',
};

export function TvSocialLayer({ view, client }: { view: TvView; client: ShowClient }) {
  const s = view.social;
  const o = s?.overlay ?? null;
  useOverlayCue(o, view.serverNow);
  useSoundboard(s?.sfx ?? null, view.serverNow);
  if (!s) return null;
  // No exit fade: a finished takeover vanishes at once (fading exits ghost over the next screen).
  return o ? <OverlayScreen key={o.id} o={o} view={view} client={client} /> : null;
}

function useOverlayCue(o: Overlay | null, serverNow: number) {
  const played = useRef<string | null>(null);
  const key = o ? `${o.id}:${o.shownAt}:${String(o.data.decision ?? '')}:${o.kind === 'accusation' && o.data.varAt && !o.data.verdict ? 'var' : ''}` : null;
  useEffect(() => {
    if (!o || !key || played.current === key) return;
    played.current = key;
    const at = (o.kind === 'accusation' && o.data.varAt && !o.data.verdict ? (o.data.varAt as number) : null) ?? (o.data.decidedAt as number | null) ?? o.shownAt;
    if (!isRecent(at, serverNow, 3000)) return;
    if (o.kind === 'var' && o.data.decision) {
      playCue(o.data.decision === 'overturned' ? 'verdictOverturned' : 'verdictStands', { duck: true });
      return;
    }
    // Correction 01: the contextual VAR on a report / bounty claim starts with the same VAR sting.
    if (o.kind === 'accusation' && o.data.varAt && !o.data.verdict) {
      playCue('varSting', { duck: true });
      return;
    }
    if (o.kind === 'pointsAdjust') {
      playCue((o.data.amount as number) >= 0 ? 'pointsUp' : 'pointsDown', { duck: true });
      return;
    }
    const sting = STINGS[o.kind];
    if (sting) playCue(sting, { duck: true });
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

function OverlayScreen({ o, view, client }: { o: Overlay; view: TvView; client: ShowClient }) {
  const d = o.data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const fresh = isRecent(o.shownAt, view.serverNow, 6000);
  const settled = useSettled(o.shownAt, view.serverNow);
  const verdictSettled = useSettled((o.data.verdictAt as number | undefined) ?? null, view.serverNow) && !!o.data.verdict;
  let body: ReactNode = null;
  switch (o.kind) {
    case 'ruleBreak':
      body = <RuleBreak d={d} settled={settled} />;
      break;
    case 'headmaster':
      body = <Detention d={d} />;
      break;
    case 'ruleAnnounce':
      body = <Proclamation d={d} shownAt={o.shownAt} view={view} client={client} />;
      break;
    case 'ruleRepealed':
      body = <Repealed title={d.title} text={d.text} />;
      break;
    case 'immunityUnlocked':
      body = d.first ? <ImmunityFirstDemo d={d} /> : <Immunity d={d} unlock />;
      break;
    case 'immunityWaived':
      body = <Immunity d={d} unlock={false} settled={settled} />;
      break;
    case 'shotTime':
      body = <ShotTime />;
      break;
    case 'var':
      body = <Var decision={d.decision} />;
      break;
    case 'breakingNews':
      body = <News text={d.text} person={d.person} />;
      break;
    case 'tvMessage':
      body = <Message text={d.text} />;
      break;
    case 'houseRules':
      body = <RulesBoard rules={view.social.rules} max={view.social.maxRules} />;
      break;
    case 'leaderboard':
      body = <LeaderboardRace d={d} shownAt={o.shownAt!} fresh={fresh} client={client} />;
      break;
    case 'intermission':
      body = <Intermission reason={d.reason ?? null} />;
      break;
    case 'pause':
      body = <Paused />;
      break;
    case 'technical':
      body = <Technical />;
      break;
    case 'pointsAdjust':
      body = <PointsAdjust d={d} settled={settled} />;
      break;
    // Phase 3 — the Chaos Expansion
    case 'accusation':
      // Phase 3.3: a contextual VAR check on this report, until the Host's verdict lands on the report card.
      body = d.varAt && !d.verdict ? <Var decision={null} context={d.kind === 'bounty' ? `Checking the eligibility of ${d.reporter.name}’s bounty claim on ${d.accused.name}` : `Checking a potential House Rule violation: ${d.accused.name} — “${d.ruleTitle}”`} people={[d.reporter, d.accused]} testid="ov-case-var" /> : <Accusation d={d} settled={verdictSettled} />;
      break;
    // Phase 3.3
    case 'memory':
      body = <MemoryChallenge d={d} shownAt={o.shownAt!} view={view} client={client} />;
      break;
    case 'missionClaim':
      body = <MissionClaim d={d} shownAt={o.shownAt!} view={view} />;
      break;
    case 'emergency':
      body = <Emergency d={d} shownAt={o.shownAt!} view={view} />;
      break;
    case 'bounty':
      body = <BountyPoster d={d} />;
      break;
    case 'bountyTutorial':
      body = <BountyTutorial d={d} />;
      break;
    case 'powerTutorial':
      body = <PowerTutorial d={d} />;
      break;
    case 'freedom':
      body = <FreedomBought d={d} />;
      break;
    case 'powerActivated':
      body = <PowerActivated d={d} />;
      break;
    // The Host's Disciplinary Powers (sounds are played by the components, timed to their beats)
    case 'card':
      body = <CardTakeover d={d} shownAt={o.shownAt} serverNow={view.serverNow} />;
      break;
    case 'cardsIntro':
      body = <CardsIntro shownAt={o.shownAt} client={client} />;
      break;
  }
  return (
    <motion.div data-testid="tv-overlay" data-kind={o.kind} style={{ ...full, zIndex: 90 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }}>
      {body}
    </motion.div>
  );
}

// ---------------------------------------------------------------- 4.1 RULE BREAK!

function RuleBreak({ d, settled }: { d: Record<string, any>; settled: boolean }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  // The alarm (flash, moving hazard tape, spinning sirens, pulsing title) runs for the entrance, then settles still.
  return (
    <div style={{ ...full, background: RED }} data-settled={settled ? 'yes' : 'no'}>
      {!settled && <motion.div animate={{ opacity: [0, 0.35, 0] }} transition={{ duration: 1, repeat: Infinity }} style={{ ...full, background: 'radial-gradient(circle, #ff8a7a, transparent 70%)' }} />}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 80, borderBottom: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={YELLOW} b={INK} animate={!settled} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 80, borderTop: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={YELLOW} b={INK} animate={!settled} /></div>
      <div style={{ position: 'absolute', left: 30, top: 90 }}><Glossy3D key={settled ? 's' : 'a'} kind="siren" size={360} spin={settled ? 0 : 0.4} /></div>
      <div style={{ position: 'absolute', right: 30, top: 90 }}><Glossy3D key={settled ? 's' : 'a'} kind="siren" size={360} spin={settled ? 0 : -0.4} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 110 }}>
        <motion.div animate={settled ? { scale: 1 } : { scale: [1, 1.04, 1] }} transition={settled ? { duration: 0.3 } : { duration: 1, repeat: Infinity }}>
          <Big size={210} testid="ov-rule-break">Rule break!</Big>
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 260, right: 160, top: 400, display: 'flex', alignItems: 'center', gap: 70 }}>
        <motion.div initial={{ rotate: -14, scale: 0 }} animate={{ rotate: -4, scale: 1 }} transition={{ ...spring.pop, delay: 0.3 }} style={{ textAlign: 'center' }}>
          <Portrait src={d.portrait} name={d.name} colour={d.colour} size={340} shape="mugshot" />
          <div style={{ marginTop: -14, position: 'relative' }}>
            <NamePlate name={d.name} colour={d.colour} size={70} delay={0.4} testid="ov-offender" />
          </div>
        </motion.div>
        <motion.div initial={{ x: 300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.6 }} style={{ flex: 1, background: CREAM, color: INK, border: `8px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '20px 36px 28px', transform: 'rotate(1.5deg)' }}>
          <div className="label" style={{ fontSize: 26, color: RED }}>Broken law</div>
          <div className="display" style={{ fontSize: d.ruleTitle.length > 22 ? 70 : 90, lineHeight: 0.95, textTransform: 'uppercase' }}>{d.ruleTitle}</div>
          <div className="serif" style={{ fontSize: 40, lineHeight: 1.2, marginTop: 10 }}>{d.ruleText}</div>
        </motion.div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 4.2 the Headmaster: DETENTION!

function Detention({ d }: { d: Record<string, any> }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  return (
    <div style={{ ...full, background: '#6b4423' }}>
      <div style={{ position: 'absolute', left: 60, top: 50, right: 60, bottom: 50, background: '#1f4d3a', border: '22px solid #8a5a2b', boxShadow: `inset 0 0 120px rgba(0,0,0,0.5)` }}>
        <motion.div initial={{ rotate: -30 }} animate={{ rotate: [-25, 25, -25] }} transition={{ duration: 0.35, repeat: 5 }} style={{ position: 'absolute', right: 40, top: 30, transformOrigin: '50% 10%' }}>
          <Glossy3D kind="bell" size={300} spin={0} wobble={0} />
        </motion.div>
        <motion.div initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 0.7, ease: 'linear' }} data-testid="ov-headmaster" style={{ position: 'absolute', left: 100, top: 40, fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: 210, color: '#f3f1e7', textShadow: '0 0 3px rgba(255,255,255,0.5)' }}>
          Detention!
        </motion.div>
        <div style={{ position: 'absolute', left: 140, top: 340, display: 'flex', alignItems: 'center', gap: 70 }}>
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: -3 }} transition={{ ...spring.pop, delay: 0.4 }}>
            <Portrait src={d.portrait} name={d.name} colour={d.colour} size={360} shape="square" />
          </motion.div>
          <div>
            <NamePlate name={d.name} colour={d.colour} size={110} delay={0.6} />
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: 60, color: '#f3f1e7', marginTop: 30 }}>
              was last to respond to the Headmaster Rule.
            </motion.div>
          </div>
        </div>
        <div style={{ position: 'absolute', right: 120, bottom: 60 }}>
          <Stamp size={190} colour={RED} rotate={-12} delay={1.3}>Guilty</Stamp>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 4.3 House Rule: royal proclamation

function Proclamation({ d, shownAt, view, client }: { d: Record<string, any>; shownAt: number | null; view: TvView; client: ShowClient }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const now = useServerNow(client, 200);
  const repealed = d.repealed as { title: string; text: string } | null;
  // With a replacement: the old rule is struck and REPEALED first, then the new law is ENACTED.
  const stage1 = repealed && isRecent(shownAt, view.serverNow, 3200) && now - (shownAt ?? 0) < 3000;
  const stampedOnce = useRef(false);
  useEffect(() => {
    if (!stage1 && repealed && !stampedOnce.current && isRecent(shownAt, view.serverNow, 5000)) {
      stampedOnce.current = true;
      playCue('royalFanfare', { duck: true });
    }
  }, [stage1]); // eslint-disable-line react-hooks/exhaustive-deps
  if (stage1) return <Repealed title={repealed!.title} text={repealed!.text} />;
  const author = colourOf(d.authorColour);
  return (
    <div style={{ ...full, background: PURPLE }}>
      <Sunburst colour="rgba(247,205,104,0.13)" speed={50} />
      <Particles preset="gold" intensity={0.8} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, display: 'flex', justifyContent: 'center' }}>
        <Glossy3D kind="crown" size={330} spin={0.5} tilt={0.3} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 285 }}>
        <Big size={130} colour={GOLD} testid="ov-new-rule">{repealed ? 'Enacted!' : 'New House Rule'}</Big>
      </div>
      <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...spring.soft, delay: 0.35 }} style={{ position: 'absolute', left: 260, right: 260, top: 450, background: '#f3e6c4', color: INK, border: `8px solid ${INK}`, borderRadius: 18, boxShadow: `18px 18px 0 ${INK}`, padding: '28px 60px 34px', textAlign: 'center', transformOrigin: 'top' }}>
        <div className="display" style={{ fontSize: d.title.length > 22 ? 80 : 104, lineHeight: 0.95, textTransform: 'uppercase' }}>{d.title}</div>
        <div className="serif" style={{ fontSize: 46, lineHeight: 1.2, marginTop: 14 }}>{d.text}</div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 60, textAlign: 'center' }}>
        <span className="display" style={{ fontSize: 50, textTransform: 'uppercase', color: CREAM }}>
          By order of <span style={{ background: author.hex, color: author.ink, border: `5px solid ${INK}`, padding: '0 16px 4px' }}>{d.authorName}</span>
          <span style={{ color: GOLD }}> · effective immediately</span>
        </span>
      </motion.div>
      <div style={{ position: 'absolute', left: 120, bottom: 120 }}><Glossy3D kind="gavel" size={200} spin={0} wobble={0.4} /></div>
    </div>
  );
}

function Repealed({ title, text }: { title: string; text: string }) {
  return (
    <div style={{ ...full, background: INK }}>
      <div style={{ position: 'absolute', left: 260, right: 260, top: 280, background: CREAM, border: `8px solid ${INK}`, boxShadow: `18px 18px 0 #444`, padding: '22px 44px 30px', textAlign: 'center', transform: 'rotate(2deg)', opacity: 0.85 }}>
        <div className="display" style={{ fontSize: 96, lineHeight: 0.95, textTransform: 'uppercase' }}>{title}</div>
        <div className="serif" style={{ fontSize: 42, lineHeight: 1.2, marginTop: 10 }}>{text}</div>
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.25, duration: 0.35 }} style={{ position: 'absolute', left: -30, right: -30, top: '48%', height: 16, background: RED, transformOrigin: 'left' }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 380, textAlign: 'center' }}>
        <Stamp size={240} colour={RED} rotate={-14} delay={0.55} testid="ov-repealed">Repealed!</Stamp>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 4.4 Diplomatic Immunity

function Immunity({ d, unlock, settled = false }: { d: Record<string, any>; unlock: boolean; settled?: boolean }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  return (
    <div style={{ ...full, background: NAVY }}>
      <motion.div animate={settled ? { opacity: 0.6 } : { opacity: [0.4, 0.8, 0.4] }} transition={settled ? { duration: 0.6 } : { duration: 2, repeat: Infinity }} style={{ ...full, background: 'radial-gradient(circle at 28% 50%, rgba(247,205,104,0.4), transparent 45%)' }} />
      {!settled && <Particles preset="gold" intensity={1.3} />}
      <div style={{ position: 'absolute', left: 60, top: 140 }}><Glossy3D kind="shield" size={720} spin={1.1} tilt={0} /></div>
      <div style={{ position: 'absolute', left: 820, right: 80, top: 190, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 26 }}>
        <Big size={unlock ? 150 : 130} colour={GOLD} testid="ov-immunity" style={{ textAlign: 'left' }}>{unlock ? 'Power unlocked!' : 'Immunity invoked!'}</Big>
        <div className="display" style={{ fontSize: 76, textTransform: 'uppercase', color: CREAM }}>{unlock ? 'Diplomatic Immunity' : 'Forfeit waived'}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30, marginTop: 20 }}>
          <Portrait src={d.portrait} name={d.name} colour={d.colour} size={200} />
          <NamePlate name={d.name} colour={d.colour} size={90} />
        </div>
        {!unlock && <div className="serif" style={{ fontSize: 40, color: CREAM, opacity: 0.85 }}>The offence ({d.ruleTitle}) stays on the record.</div>}
      </div>
    </div>
  );
}

/**
 * The first shield of the night: the normal POWER UNLOCKED moment, then a
 * quick native how-to (three beats, mock phone tap), then it closes itself.
 * Same navy/gold shield identity; never shown again.
 */
function ImmunityFirstDemo({ d }: { d: Record<string, any> }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const id = setInterval(() => setT((performance.now() - t0) / 1000), 100);
    return () => clearInterval(id);
  }, []);
  const beat = t < 3.6 ? 0 : t < 7.4 ? 1 : t < 11.4 ? 2 : 3;
  useEffect(() => {
    if (beat > 0) playCue(beat === 2 ? 'immunityRedeem' : 'whooshUp');
  }, [beat]);
  if (beat === 0) return <Immunity d={d} unlock />;
  const card = (children: ReactNode, key: string) => (
    <motion.div key={key} initial={{ y: 80, opacity: 0, rotate: -2 }} animate={{ y: 0, opacity: 1, rotate: -1 }} transition={spring.pop} style={{ background: CREAM, color: INK, border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${GOLD}`, padding: '34px 46px', borderRadius: 24, maxWidth: 1100 }}>
      {children}
    </motion.div>
  );
  return (
    <div style={{ ...full, background: NAVY }} data-testid="ov-immunity-demo" data-beat={beat}>
      <Particles preset="gold" intensity={0.6} />
      <div style={{ position: 'absolute', left: 60, top: 60, display: 'flex', alignItems: 'center', gap: 24 }}>
        <Glossy3D kind="shield" size={220} spin={0.8} tilt={0} intro={false} />
        <div>
          <div className="display" style={{ fontSize: 34, letterSpacing: '0.3em', color: CREAM, opacity: 0.8 }}>HOW IT WORKS</div>
          <div className="display" style={{ fontSize: 86, lineHeight: 0.9, color: GOLD, textTransform: 'uppercase' }}>Diplomatic Immunity</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 330, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 60 }}>
        {beat === 1 &&
          card(
            <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
              <div style={{ fontSize: 120 }}>🚨</div>
              <div className="display" style={{ fontSize: 74, lineHeight: 1, textTransform: 'uppercase' }}>
                Break a House Rule
                <br />
                or lose to the Headmaster Rule…
                <div style={{ color: RED, marginTop: 14 }}>= 🥃 a shot</div>
              </div>
            </div>,
            'b1',
          )}
        {beat === 2 && (
          <>
            <motion.div key="phone" initial={{ x: -200, opacity: 0, rotate: -8 }} animate={{ x: 0, opacity: 1, rotate: -4 }} transition={spring.pop} style={{ width: 300, height: 560, borderRadius: 46, background: INK, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${GOLD}`, padding: 18, position: 'relative' }}>
              <div style={{ background: '#fff0ee', borderRadius: 30, height: '100%', padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 }}>
                <div className="display" style={{ fontSize: 30, textTransform: 'uppercase' }}>🥃 Forfeits active: 1</div>
                <motion.div animate={{ scale: [1, 1, 0.92, 1] }} transition={{ duration: 1.2, times: [0, 0.5, 0.65, 1], delay: 0.6 }} style={{ background: '#14214a', color: GOLD, borderRadius: 16, padding: '18px 12px', textAlign: 'center', fontWeight: 900, fontSize: 24 }}>
                  🛡 Use Diplomatic Immunity
                </motion.div>
              </div>
              <motion.div aria-hidden initial={{ x: 140, y: 120, opacity: 0 }} animate={{ x: 70, y: 300, opacity: [0, 1, 1, 0] }} transition={{ duration: 1.4, delay: 0.2 }} style={{ position: 'absolute', left: 60, top: 80, fontSize: 80 }}>👆</motion.div>
            </motion.div>
            {card(
              <div className="display" style={{ fontSize: 74, lineHeight: 1, textTransform: 'uppercase' }}>
                Tap it on your phone
                <div style={{ marginTop: 18 }}>
                  <Stamp size={86} colour={MINT} rotate={-6} delay={1.4}>Shot cancelled</Stamp>
                </div>
              </div>,
              'b2',
            )}
          </>
        )}
        {beat === 3 &&
          card(
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {['🛡 One shield = one shot skipped', '➕ They stack', '🔒 Yours only', '🌙 Gone at the end of the night'].map((x, i) => (
                <motion.div key={x} initial={{ x: 120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: i * 0.35 }} className="display" style={{ fontSize: 66, lineHeight: 1, textTransform: 'uppercase' }}>
                  {x}
                </motion.div>
              ))}
            </div>,
            'b3',
          )}
      </div>
      <div style={{ position: 'absolute', right: 60, bottom: 50, display: 'flex', alignItems: 'center', gap: 20 }}>
        <span className="serif" style={{ fontSize: 40, color: CREAM }}>First shield of the night:</span>
        <NamePlate name={d.name} colour={d.colour} size={60} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 4.5 VAR

/**
 * The VAR review. Standalone (decision Stands / Overturned), or Phase 3.3 contextual: `context` names the
 * social event under review and `people` shows who is involved (the verdict then plays on that event's card).
 */
export function Var({ decision, context, people, testid }: { decision: 'stands' | 'overturned' | null; context?: string; people?: { name: string; colour: string; portrait: string | null }[]; testid?: string }) {
  return (
    <div style={{ ...full, background: '#050b1e' }} data-testid={testid} data-context={context ? 'true' : undefined}>
      <div style={{ position: 'absolute', left: 160, top: 90, right: 160, bottom: 130, background: 'linear-gradient(180deg, #0f2f7a, #071a48)', border: `14px solid #222`, borderRadius: 24, boxShadow: `0 0 0 6px #000, 0 0 80px rgba(80,140,255,0.35)`, overflow: 'hidden' }}>
        <div aria-hidden style={{ ...full, background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.05) 0 2px, transparent 2px 6px)' }} />
        {!decision && <motion.div aria-hidden animate={{ y: [0, 760, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 8, background: '#7fd1ff', boxShadow: '0 0 30px #7fd1ff' }} />}
        <div style={{ position: 'absolute', left: 50, top: 30, display: 'flex', alignItems: 'center', gap: 20 }}>
          <motion.span animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 1, repeat: Infinity }} style={{ width: 30, height: 30, borderRadius: '50%', background: '#ff3b3b' }} />
          <span className="display" style={{ fontSize: 50, color: '#cfe6ff', letterSpacing: '0.12em' }}>VAR · REVIEW</span>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 200, textAlign: 'center' }}>
          {decision ? (
            <motion.div initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.slam} data-testid="ov-var-decision" className="display" style={{ display: 'inline-block', fontSize: 150, lineHeight: 0.95, padding: '20px 60px 34px', textTransform: 'uppercase', color: '#fff', background: decision === 'stands' ? RED : MINT, border: `10px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}` }}>
              Decision
              <br />
              {decision === 'stands' ? 'stands' : 'overturned'}
            </motion.div>
          ) : context ? (
            <>
              <div className="display" style={{ fontSize: 120, color: '#fff', letterSpacing: '0.05em', textShadow: '0 0 30px rgba(127,209,255,0.7)' }}>CHECK IN PROGRESS</div>
              <div data-testid="ov-var-context" style={{ fontSize: 50, fontWeight: 800, color: '#cfe6ff', margin: '16px 120px 0', lineHeight: 1.15 }}>{context}</div>
              {people && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 60, marginTop: 34 }}>
                  {people.map((p) => (
                    <div key={p.name} style={{ textAlign: 'center' }}>
                      <Portrait src={p.portrait} name={p.name} colour={p.colour} size={150} />
                      <div className="display" style={{ fontSize: 40, color: '#fff', textTransform: 'uppercase' }}>{p.name}</div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="display" style={{ fontSize: 150, color: '#fff', letterSpacing: '0.05em', textShadow: '0 0 30px rgba(127,209,255,0.7)' }}>CHECK</div>
              <motion.div data-testid="ov-var-reviewing" animate={{ opacity: [0.35, 1, 0.35] }} transition={{ duration: 1.2, repeat: Infinity }} className="display" style={{ fontSize: 110, color: '#7fd1ff', textTransform: 'uppercase' }}>
                In progress…
              </motion.div>
            </>
          )}
        </div>
      </div>
      <div className="serif" style={{ position: 'absolute', left: 0, right: 0, bottom: 40, textAlign: 'center', fontSize: 40, color: '#8fa6d6' }}>The referee’s decision is final(ish).</div>
    </div>
  );
}

// ---------------------------------------------------------------- 4.6 SHOT TIME

function ShotTime() {
  return (
    <div style={{ ...full, background: PINK }}>
      <Sunburst colour="rgba(255,255,255,0.2)" speed={14} />
      <Particles preset="confetti" intensity={1.6} />
      <Particles preset="cannons" />
      <motion.div animate={{ rotate: [12, 2, 12], x: [0, 40, 0] }} transition={{ duration: 0.9, repeat: Infinity }} style={{ position: 'absolute', left: 330, top: 120 }}>
        <Glossy3D kind="shotglass" size={420} spin={0.3} />
      </motion.div>
      <motion.div animate={{ rotate: [-12, -2, -12], x: [0, -40, 0] }} transition={{ duration: 0.9, repeat: Infinity }} style={{ position: 'absolute', right: 330, top: 120 }}>
        <Glossy3D kind="shotglass" size={420} spin={-0.3} />
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560 }}>
        <Big size={240} colour={YELLOW} testid="ov-shot-time">Shot time!</Big>
        <div className="serif" style={{ fontSize: 52, color: '#fff', textAlign: 'center', marginTop: 20 }}>Cheers! Everybody drinks.</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 4.7 BREAKING NEWS

function News({ text, person }: { text: string; person?: { name: string; colour: string; portrait: string | null } }) {
  return (
    <div style={{ ...full, background: 'linear-gradient(180deg, #0b1530, #14214a)' }}>
      <div style={{ position: 'absolute', right: 40, top: 60 }}><Glossy3D kind="globe" size={560} spin={0.35} tilt={0.3} /></div>
      <div style={{ position: 'absolute', left: 90, top: 80, display: 'flex', alignItems: 'center', gap: 20 }}>
        <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 1, repeat: Infinity }} className="display" style={{ background: RED, color: '#fff', padding: '4px 24px 10px', fontSize: 60, border: `5px solid #fff` }}>● LIVE</motion.span>
        <span className="display" style={{ fontSize: 46, color: '#cfd8ee', letterSpacing: '0.1em', textTransform: 'uppercase' }}>{brand.newsDesk}</span>
      </div>
      <motion.div initial={{ x: -1920 }} animate={{ x: 0 }} transition={spring.slam} style={{ position: 'absolute', left: 0, right: 600, top: 260, background: RED, borderTop: `8px solid #fff`, borderBottom: `8px solid #fff`, padding: '10px 90px 16px' }}>
        <span className="display" style={{ fontSize: 120, color: '#fff', textTransform: 'uppercase' }}>Breaking news</span>
      </motion.div>
      <div style={{ position: 'absolute', left: 90, right: person ? 520 : 90, top: 480, display: 'flex', gap: 40, alignItems: 'flex-start' }}>
        <motion.div data-testid="ov-news-text" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="display" style={{ fontSize: text.length > 80 ? 66 : 92, lineHeight: 1.04, color: '#fff', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>
          {text}
        </motion.div>
      </div>
      {person && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: 2 }} transition={{ ...spring.pop, delay: 0.7 }} style={{ position: 'absolute', right: 120, top: 560, textAlign: 'center' }} data-testid="ov-news-person">
          <Portrait src={person.portrait} name={person.name} colour={person.colour} size={300} shape="square" />
          <div className="display" style={{ marginTop: 14, fontSize: 40, color: '#fff', background: INK, padding: '4px 16px 8px' }}>PICTURED: {person.name.toUpperCase()}</div>
        </motion.div>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 96, background: YELLOW, borderTop: `8px solid ${INK}`, overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
        <div className="display" style={{ flex: 'none', height: '100%', background: INK, color: YELLOW, fontSize: 46, padding: '14px 30px', zIndex: 2 }}>NEWS</div>
        <motion.div animate={{ x: ['0%', '-50%'] }} transition={{ duration: 20, repeat: Infinity, ease: 'linear' }} className="display" style={{ whiteSpace: 'nowrap', fontSize: 50, color: INK, paddingLeft: 30 }}>
          {Array.from({ length: 6 }, () => `${text}  ✦  `).join('')}
        </motion.div>
      </div>
    </div>
  );
}

function Message({ text }: { text: string }) {
  return (
    <div style={{ ...full, background: 'rgba(26,23,20,0.6)', display: 'grid', placeItems: 'center' }}>
      <motion.div data-testid="ov-message" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: -1 }} transition={spring.pop} className="display" style={{ background: CREAM, color: INK, border: `8px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, padding: '30px 60px 40px', fontSize: text.length > 60 ? 80 : 110, lineHeight: 1, maxWidth: 1500, textAlign: 'center', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>
        {text}
      </motion.div>
    </div>
  );
}

export function RulesBoard({ rules, max }: { rules: HouseRule[]; max: number }) {
  return (
    <div style={{ ...full, background: PURPLE }} data-testid="ov-house-rules">
      <Sunburst colour="rgba(247,205,104,0.08)" speed={80} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 50 }}><Big size={130} colour={GOLD}>The House Rules</Big></div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 240, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {rules.length === 0 && <div className="display" style={{ fontSize: 80, textAlign: 'center', color: CREAM }}>No House Rules in force (yet…)</div>}
        {rules.map((r, i) => (
          <motion.div key={r.id} initial={{ x: -300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: i * 0.2 }} style={{ background: '#f3e6c4', border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '14px 30px 18px', display: 'flex', gap: 26, alignItems: 'center' }}>
            <span className="display" style={{ fontSize: 90, width: 70, color: PURPLE }}>{i + 1}</span>
            <div style={{ flex: 1 }}>
              <div className="display" style={{ fontSize: 58, textTransform: 'uppercase', lineHeight: 1 }}>{r.title}</div>
              <div style={{ fontSize: 31, fontWeight: 650, marginTop: 6 }}>{r.text}</div>
            </div>
            <span style={{ fontSize: 26, fontWeight: 800, width: 260, textAlign: 'right' }}>by {r.authorName}</span>
          </motion.div>
        ))}
        <div style={{ fontSize: 28, fontWeight: 700, textAlign: 'center', color: CREAM }}>{rules.length} of {max} slots · plus the Headmaster Rule, always · they apply to everyone, the host included</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 4.9 INTERMISSION

function Intermission({ reason }: { reason: string | null }) {
  return (
    <div style={{ ...full, background: '#2f4fd8' }} data-testid="ov-intermission">
      <Sunburst colour="rgba(255,255,255,0.06)" speed={120} />
      {[...Array(9)].map((_, i) => (
        <motion.div key={i} aria-hidden animate={{ y: [0, -40, 0], rotate: [0, 14, 0] }} transition={{ duration: 3 + i * 0.4, repeat: Infinity }} style={{ position: 'absolute', left: 60 + i * 210, top: i % 2 ? 820 : 90, width: 120, height: 120, borderRadius: i % 3 ? '50%' : 10, background: [YELLOW, PINK, MINT, CREAM][i % 4], border: `7px solid ${INK}` }} />
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 300 }}>
        <Big size={190} colour={YELLOW}>We’ll be right back</Big>
        <Big size={80} colour={CREAM} from="rise" delay={0.4}>The competition isn’t over</Big>
        {reason && (
          <motion.div key={reason} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: -1 }} transition={spring.pop} data-testid="ov-intermission-reason" style={{ margin: '50px auto 0', maxWidth: 1300, background: CREAM, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '16px 40px 22px', textAlign: 'center' }} className="serif">
            <span style={{ fontSize: 52, overflowWrap: 'anywhere' }}>{reason}</span>
          </motion.div>
        )}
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
  const bars = ['#f5ecd7', YELLOW, MINT, '#2f4fd8', PINK, RED, '#7e2f7a'];
  return (
    <div style={{ ...full, background: INK }} data-testid="ov-technical">
      <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
        {bars.map((b) => (
          <div key={b} style={{ flex: 1, background: b, borderRight: `6px solid ${INK}` }} />
        ))}
      </div>
      <motion.div animate={{ rotate: [-1, 1, -1] }} transition={{ duration: 3, repeat: Infinity }} style={{ position: 'absolute', left: 160, right: 160, top: 330, background: CREAM, border: `10px solid ${INK}`, boxShadow: `20px 20px 0 ${INK}`, padding: '30px 50px 40px', textAlign: 'center' }}>
        <div className="display" style={{ fontSize: 130, lineHeight: 0.95, textTransform: 'uppercase' }}>Technical difficulties</div>
        <div className="serif" style={{ fontSize: 56, marginTop: 14 }}>Please stand by. Someone has probably sat on a cable.</div>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------- 9.1 host's discretion

function PointsAdjust({ d, settled }: { d: Record<string, any>; settled: boolean }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const amount = d.amount as number;
  const up = amount >= 0;
  return (
    <div style={{ ...full, background: up ? '#127a4a' : '#8e1020' }} data-testid="ov-points" data-amount={amount}>
      <Sunburst colour={up ? 'rgba(247,205,104,0.18)' : 'rgba(0,0,0,0.18)'} speed={up ? 20 : 60} />
      {up && !settled && <Particles preset="gold" intensity={1.4} />}
      {up && <Particles preset="cannons" colors={['#f7cd68', '#fff1b8', '#36c28a', '#ffffff']} />}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 70 }}>
        <Big size={110} colour={up ? GOLD : '#ffd4d4'}>By order of the host</Big>
      </div>
      <div style={{ position: 'absolute', left: 180, right: 180, top: 300, display: 'flex', alignItems: 'center', gap: 80 }}>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: up ? -3 : 3 }} transition={spring.pop}>
          <Portrait src={d.portrait} name={d.name} colour={d.colour} size={380} />
        </motion.div>
        <div style={{ flex: 1 }}>
          <NamePlate name={d.name} colour={d.colour} size={100} />
          <motion.div initial={{ y: up ? 120 : -120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.slam, delay: 0.4 }} className="display" style={{ fontSize: 300, lineHeight: 1, color: up ? GOLD : '#ffb3ad', textShadow: inkOutline(10, INK, 20, 28), marginTop: 20 }}>
            {up ? '+' : '−'}
            {Math.abs(amount)}
          </motion.div>
          <div className="serif" style={{ display: 'inline-block', marginTop: 10, fontSize: 50, color: INK, background: CREAM, border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '8px 30px 14px', transform: 'rotate(-1deg)' }}>“{d.reason}”</div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- §6 leaderboard race

const LB = { intro: 1700, race: 9000, lockGap: 600 };

function LeaderboardRace({ d, shownAt, fresh, client }: { d: Record<string, any>; shownAt: number; fresh: boolean; client: ShowClient }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const now = useServerNow(client, 33);
  const rows = d.rows as LeaderboardRow[];
  const frames = (d.frames as LeaderboardFrame[]) ?? [];
  const start = (d.start as Record<string, number>) ?? {};
  const people = (d.people as Record<string, { name: string; colour: string; portrait: string | null }>) ?? Object.fromEntries(rows.map((r) => [r.id, r]));
  const t = fresh && !d.skipped ? now - shownAt : Infinity;
  const ids = rows.map((r) => r.id);
  // Totals at time t: interpolate through the real history frames.
  const all = [start, ...frames.map((f) => f.totals)];
  let cur: Record<string, number>;
  let label = frames.length ? 'And we’re off…' : 'Where it stands';
  if (t <= LB.intro) cur = start;
  else if (t >= LB.intro + LB.race || all.length < 2) {
    cur = Object.fromEntries(rows.map((r) => [r.id, r.score]));
    label = 'The standings';
  } else {
    const x = ((t - LB.intro) / LB.race) * (all.length - 1);
    const i = Math.floor(x);
    const f = x - i;
    cur = Object.fromEntries(ids.map((id) => [id, (all[i][id] ?? 0) + ((all[i + 1]?.[id] ?? all[i][id] ?? 0) - (all[i][id] ?? 0)) * f]));
    label = frames[Math.min(frames.length - 1, i)]?.label ?? label;
  }
  const values = all.flatMap((a) => ids.map((id) => a[id] ?? 0)).concat(rows.map((r) => r.score));
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const W = 880;
  const zeroX = ((0 - min) / (max - min)) * W;
  const order = [...ids].sort((a, b) => (cur[b] ?? 0) - (cur[a] ?? 0));
  const locked = t >= LB.intro + LB.race;
  const lockT = locked ? t - (LB.intro + LB.race) : -1;
  const lastLocks = useRef(-1);
  useEffect(() => {
    if (!locked || !fresh) return;
    const k = Math.min(rows.length, Math.floor(lockT / LB.lockGap) + 1);
    if (k > lastLocks.current) {
      lastLocks.current = k;
      playCue('lockIn');
    }
  }, [locked, Math.floor(lockT / LB.lockGap)]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoom = !locked && t > LB.intro ? 1.06 : 1;
  const rankOf = (id: string) => rows.find((r) => r.id === id)?.rank ?? 0;
  const tied = (id: string) => rows.filter((r) => r.rank === rankOf(id)).length > 1;
  return (
    <div style={{ ...full, background: '#0d1330' }} data-testid="ov-leaderboard">
      <Sunburst colour="rgba(247,205,104,0.06)" speed={30} />
      {locked && <Particles preset="gold" intensity={0.9} />}
      <motion.div animate={{ scale: zoom }} transition={{ duration: 2.5, ease: 'easeInOut' }} style={{ ...full, transformOrigin: '62% 58%' }}>
        <div style={{ position: 'absolute', left: 100, top: 60 }}>
          <Big size={120} colour={YELLOW} style={{ textAlign: 'left' }}>The standings</Big>
        </div>
        <div style={{ position: 'absolute', right: 100, top: 80, textAlign: 'right' }}>
          <div className="display" style={{ fontSize: 36, color: CREAM }}>Reveal #{d.reveal}</div>
          <div className="serif" data-testid="ov-lb-label" style={{ fontSize: 40, color: GOLD }}>{label}</div>
        </div>
        <div style={{ position: 'absolute', left: 520 + zeroX, top: 260, bottom: 120, width: 4, background: 'rgba(255,255,255,0.35)' }} />
        {order.map((id, pos) => {
          const p = people[id];
          const c = colourOf(p?.colour);
          const v = cur[id] ?? 0;
          const w = Math.max(6, (Math.abs(v) / (max - min)) * W);
          const lockedRow = locked && rows.length - 1 - pos <= Math.floor(lockT / LB.lockGap);
          const final = rows.find((r) => r.id === id);
          return (
            <motion.div key={id} data-testid={`ov-standing-${p?.name}`} data-rank={final?.rank} layout transition={{ type: 'spring', stiffness: 160, damping: 22 }} style={{ position: 'absolute', left: 120, right: 100, top: 280 + pos * 230, height: 190 }}>
              <div className="display" style={{ position: 'absolute', left: 0, top: 30, width: 140, fontSize: 120, color: CREAM, textShadow: inkOutline(4, INK, 8) }}>
                {locked ? `${final?.rank}${tied(id) ? '=' : ''}` : pos + 1}
              </div>
              <div style={{ position: 'absolute', left: 150, top: 10 }}>
                <Portrait src={p?.portrait} name={p?.name ?? ''} colour={p?.colour ?? ''} size={170} border={7} />
                {locked && final?.rank === 1 && (
                  <motion.div initial={{ y: -200, rotate: -30 }} animate={{ y: 0, rotate: -14 }} transition={spring.slam} style={{ position: 'absolute', left: -20, top: -100 }}>
                    <Glossy3D kind="crown" size={180} spin={0.8} tilt={0.4} />
                  </motion.div>
                )}
              </div>
              <div style={{ position: 'absolute', left: 400 + (v < 0 ? zeroX - w : zeroX), top: 30, width: w, height: 130, background: v < 0 ? '#e23b2e' : c.hex, border: `6px solid ${INK}`, boxShadow: lockedRow ? `0 0 40px ${GOLD}` : `10px 10px 0 ${INK}` }} />
              <div className="display" style={{ position: 'absolute', left: 400 + zeroX + (v < 0 ? 20 : w + 20), top: 22, fontSize: 64, color: '#fff', textShadow: inkOutline(3, INK, 6), whiteSpace: 'nowrap' }}>
                {p?.name.toUpperCase()} <span style={{ color: GOLD }}>{Math.round(v)}</span>
              </div>
              {lockedRow && (
                <motion.div initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.slam} style={{ position: 'absolute', right: 0, top: 40, fontSize: 70 }}>🔒</motion.div>
              )}
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
