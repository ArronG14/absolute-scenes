/**
 * Phase 3.3 on the TV (docs/17-phase-3-3.md):
 *   - MemoryChallenge: WERE YOU PAYING ATTENTION? — title, question, four options, 10-second clock, lock-ins,
 *     the reveal and individual results (+20 / −5). Driven by server timestamps (reconnect-safe).
 *   - MissionClaim: MISSION COMPLETED? → the Host's verdict (objective revealed only when approved; never the
 *     difficulty, points or anyone's secret total).
 *   - Emergency: EMERGENCY MEETING (A VS B) → contextual VAR → EXPOSED / ACCUSATION FAILED.
 *   - Declassified: the dossiers unsealed one contestant at a time, then the secret totals (never combined).
 *   - PlantedProp: the small production details the memory questions ask about.
 */
import { motion } from 'motion/react';
import { useEffect, useRef, type CSSProperties } from 'react';
import type { TvView } from '../../shared/types';
import { plantedFor } from '../../shared/memoryBank';
import { playCue } from '../audio/showAudio';
import { Portrait } from '../components/Portrait';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { useServerNow, type ShowClient } from '../net/client';
import { Big, CREAM, GOLD, INK, MINT, NamePlate, RED, Stamp, Stripes, Sunburst, YELLOW, full } from './kit';
import { Var } from './Overlays';

/* eslint-disable @typescript-eslint/no-explicit-any */
type D = Record<string, any>;

/** Plays a cue once per key, only if the moment is recent (never on a reconnect). */
function useOnce(key: string | null, at: number | null | undefined, serverNow: number, fn: () => void) {
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!key || done.current === key) return;
    done.current = key;
    if (isRecent(at ?? null, serverNow, 3000)) fn();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ================================================================= Were You Paying Attention?

export function MemoryChallenge({ d, shownAt, view, client }: { d: D; shownAt: number; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 100);
  const openAt: number | null = d.openAt ?? null;
  const closesAt: number | null = d.closesAt ?? null;
  const intro = !openAt || now < openAt;
  const closed = !!d.results;
  const left = closesAt ? Math.max(0, (closesAt - now) / 1000) : 10;
  const locked: string[] = d.locked ?? [];
  useOnce(`${d.challengeId}:in`, shownAt, view.serverNow, () => playCue('airHorn', { duck: true }));
  useOnce(closed ? `${d.challengeId}:out` : null, d.closedAt, view.serverNow, () => playCue('gavel', { duck: true }));
  const lastTick = useRef(0);
  useEffect(() => {
    if (!intro && !closed && left > 0 && left <= 3.05 && Math.ceil(left) !== lastTick.current) {
      lastTick.current = Math.ceil(left);
      playCue('tick');
    }
  }, [Math.ceil(left), intro, closed]); // eslint-disable-line react-hooks/exhaustive-deps
  const people = view.contestants;
  return (
    <div style={{ ...full, background: '#141a3a' }} data-testid="ov-memory" data-stage={closed ? 'results' : intro ? 'intro' : 'open'}>
      <Sunburst colour="rgba(247,205,104,0.08)" rays={28} speed={90} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56, borderBottom: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={YELLOW} b={INK} animate={!closed} /></div>
      {intro ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 230 }}>
          <motion.div initial={{ scale: 3, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: -3, opacity: 1 }} transition={spring.slam}>
            <Big size={200} colour={YELLOW} from="none">Were you</Big>
            <Big size={200} colour="#fff" from="none" delay={0.15}>paying attention?</Big>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }} className="serif" style={{ textAlign: 'center', fontSize: 52, color: CREAM, marginTop: 30 }}>
            Something you saw earlier. Ten seconds. Phones ready.
          </motion.div>
        </div>
      ) : (
        <>
          <div className="display" style={{ position: 'absolute', left: 80, top: 90, fontSize: 56, color: YELLOW, textTransform: 'uppercase' }}>Were you paying attention?</div>
          <div data-testid="ov-memory-question" style={{ position: 'absolute', left: 80, right: 380, top: 170, fontSize: 64, fontWeight: 800, color: '#fff', lineHeight: 1.1 }}>{d.question}</div>
          {!closed && (
            <motion.div key="clock" data-testid="ov-memory-clock" className="display" style={{ position: 'absolute', right: 90, top: 120, width: 230, height: 230, borderRadius: '50%', background: left <= 3 ? RED : CREAM, color: INK, border: `10px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: 130, boxShadow: `10px 10px 0 ${INK}` }}>
              {Math.ceil(left)}
            </motion.div>
          )}
          <div style={{ position: 'absolute', left: 80, right: 80, top: 430, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>
            {(d.options as string[]).map((o, i) => {
              const right = closed && i === d.answer;
              const dim = closed && i !== d.answer;
              return (
                <motion.div key={i} data-testid={`ov-memory-opt-${i}`} data-right={right ? 'true' : 'false'} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: dim ? 0.35 : 1, scale: right ? 1.04 : 1 }} transition={{ delay: 0.08 * i, ...spring.soft }} style={{ display: 'flex', alignItems: 'center', gap: 24, background: right ? MINT : CREAM, color: INK, border: `8px solid ${INK}`, borderRadius: 20, boxShadow: `10px 10px 0 ${INK}`, padding: '18px 28px', minHeight: 130 }}>
                  <span className="display" style={{ fontSize: 80, width: 70 }}>{'ABCD'[i]}</span>
                  <span style={{ fontSize: 50, fontWeight: 800, lineHeight: 1.05 }}>{o}</span>
                </motion.div>
              );
            })}
          </div>
          <div style={{ position: 'absolute', left: 80, right: 80, bottom: 40, display: 'flex', justifyContent: 'center', gap: 60 }}>
            {people.map((c) => {
              const r = closed ? d.results?.[c.id] : null;
              return (
                <div key={c.id} data-testid={`ov-memory-person-${c.id}`} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <Portrait src={c.portrait} name={c.name} colour={c.colour} size={110} />
                  <div>
                    <div className="display" style={{ fontSize: 40, color: '#fff', textTransform: 'uppercase' }}>{c.name}</div>
                    <div className="display" style={{ fontSize: 44, color: r ? (r.excused ? CREAM : r.points > 0 ? MINT : '#ff8a7a') : locked.includes(c.id) ? YELLOW : 'rgba(255,255,255,0.45)' }}>
                      {r ? (r.excused ? 'excused' : `${r.option === null ? 'no answer' : 'ABCD'[r.option]} · ${r.points > 0 ? '+' : '−'}${Math.abs(r.points)}`) : locked.includes(c.id) ? '🔒 locked in' : 'thinking…'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ================================================================= MISSION COMPLETED?

export function MissionClaim({ d, shownAt, view }: { d: D; shownAt: number; view: TvView }) {
  const v = d.verdict as 'approved' | 'denied' | null;
  useOnce(`${d.eventId}:in`, shownAt, view.serverNow, () => playCue('suspense', { duck: true }));
  useOnce(v ? `${d.eventId}:${v}` : null, d.verdictAt, view.serverNow, () => playCue(v === 'approved' ? 'applauseHuge' : 'sadTrombone', { duck: true }));
  useOnce(d.stage === 'var' ? `${d.eventId}:var` : null, d.varAt, view.serverNow, () => playCue('varSting', { duck: true }));
  const c = d.claimant;
  // Phase 4.2: the optional contextual VAR on a completion claim (the verdict then lands on this card).
  if (d.stage === 'var' && !v) return <Var decision={null} context={`Checking the eligibility of ${c.name}’s secret mission completion claim`} people={[c]} testid="ov-claim-var" />;
  const practice = !!d.practice;
  return (
    <div style={{ ...full, background: v === 'approved' ? '#1d5a35' : v === 'denied' ? '#3a3f4a' : '#1a1714' }} data-testid="ov-mission-claim" data-verdict={v ?? 'pending'} data-practice={practice ? 'yes' : 'no'}>
      <ClassifiedTexture />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 70 }}>
        <Big size={150} colour={v === 'denied' ? CREAM : GOLD}>{v === 'approved' ? (practice ? 'Mission approved' : 'Mission complete!') : v === 'denied' ? 'Claim denied' : 'Mission completed?'}</Big>
      </div>
      <div style={{ position: 'absolute', left: 140, top: 330, display: 'flex', alignItems: 'center', gap: 50 }}>
        <motion.div initial={{ scale: 0, rotate: -8 }} animate={{ scale: 1, rotate: -3 }} transition={spring.pop} style={{ textAlign: 'center' }}>
          <Portrait src={c.portrait} name={c.name} colour={c.colour} size={300} />
          <div style={{ marginTop: -16, position: 'relative' }}><NamePlate name={c.name} colour={c.colour} size={64} testid="ov-claimant" /></div>
        </motion.div>
        <div style={{ maxWidth: 1100 }}>
          {!v && (
            <>
              <div className="display" style={{ fontSize: 76, color: '#fff', lineHeight: 1, textTransform: 'uppercase' }}>{c.name} claims to have completed a secret mission.</div>
              <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.6, repeat: Infinity }} className="display" style={{ fontSize: 60, color: YELLOW, marginTop: 30, textShadow: inkOutline(4, INK, 6, 10) }}>AWAITING THE HOST’S VERDICT</motion.div>
            </>
          )}
          {v === 'approved' && practice && (
            <div className="display" data-testid="ov-mission-practice" style={{ fontSize: 66, color: '#fff', lineHeight: 1.05 }}>
              {c.name} successfully completed a practice secret mission.
              <div style={{ fontSize: 44, color: GOLD, marginTop: 16 }}>Practice only — no points awarded.</div>
            </div>
          )}
          {v === 'approved' && !practice && (
            <motion.div initial={{ y: 40, opacity: 0, rotate: 2 }} animate={{ y: 0, opacity: 1, rotate: -1 }} transition={spring.soft} style={{ ...dossierCard, maxWidth: 1080 }} data-testid="ov-mission-revealed">
              <div className="label" style={{ fontSize: 26, color: RED }}>Declassified objective</div>
              <div className="display" style={{ fontSize: 80, lineHeight: 0.95, textTransform: 'uppercase' }}>{d.title}</div>
              <div style={{ fontSize: 40, fontWeight: 700, marginTop: 12, lineHeight: 1.2 }}>{d.objective}</div>
            </motion.div>
          )}
          {v === 'denied' && <div className="display" style={{ fontSize: 70, color: CREAM, lineHeight: 1.05 }}>{practice ? 'Not this time. (Practice only — nothing counts.)' : 'Not this time. The mission stays secret… and stays live.'}</div>}
        </div>
      </div>
      {v && <Stamp colour={v === 'approved' ? MINT : RED} size={150} rotate={-12} style={{ position: 'absolute', right: 110, bottom: 90 }} testid="ov-mission-stamp">{v === 'approved' ? 'APPROVED' : 'DENIED'}</Stamp>}
    </div>
  );
}

// ================================================================= EMERGENCY MEETING

export function Emergency({ d, shownAt, view }: { d: D; shownAt: number; view: TvView }) {
  const stage = d.stage as 'meeting' | 'var' | 'verdict';
  const v = d.verdict as 'confirmed' | 'denied' | null;
  useOnce(`${d.eventId}:alarm`, shownAt, view.serverNow, () => playCue('siren', { duck: true }));
  useOnce(stage === 'var' ? `${d.eventId}:var` : null, d.varAt, view.serverNow, () => playCue('varSting', { duck: true }));
  useOnce(v ? `${d.eventId}:${v}` : null, d.verdictAt, view.serverNow, () => playCue(v === 'confirmed' ? 'verdictStands' : 'verdictOverturned', { duck: true }));
  const a = d.accuser;
  const b = d.accused;
  if (stage === 'var') {
    return <Var decision={null} context={`Checking the eligibility of ${a.name}’s secret mission exposure claim`} people={[a, b]} testid="ov-emergency-var" />;
  }
  return (
    <div style={{ ...full, background: v === 'confirmed' ? '#5a0f0f' : v === 'denied' ? '#2b2f38' : '#7a0d10' }} data-testid="ov-emergency" data-stage={stage} data-verdict={v ?? 'pending'}>
      {!v && <motion.div animate={{ opacity: [0, 0.5, 0] }} transition={{ duration: 0.9, repeat: Infinity }} style={{ ...full, background: 'radial-gradient(circle at 50% 40%, #ff3b3b, transparent 65%)' }} />}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 70, borderBottom: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={RED} b={INK} animate={!v} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 96 }}>
        <Big size={150} colour={v === 'denied' ? CREAM : '#fff'}>{v === 'confirmed' ? 'Mission exposed!' : v === 'denied' ? 'Accusation failed' : 'Emergency meeting'}</Big>
        {!v && <div className="serif" style={{ textAlign: 'center', fontSize: 48, color: CREAM, marginTop: 6 }}>{a.name} has called an emergency meeting.</div>}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: v ? 270 : 360, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 70 }}>
        <motion.div initial={{ x: -400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring.soft} style={{ textAlign: 'center' }}>
          <Portrait src={a.portrait} name={a.name} colour={a.colour} size={v ? 190 : 300} />
          <div style={{ marginTop: -16, position: 'relative' }}><NamePlate name={a.name} colour={a.colour} size={v ? 48 : 64} testid="ov-emergency-accuser" /></div>
        </motion.div>
        <motion.div initial={{ scale: 4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring.slam, delay: 0.3 }} className="display" style={{ fontSize: 170, color: YELLOW, textShadow: inkOutline(6, INK, 12, 18) }}>VS</motion.div>
        <motion.div initial={{ x: 400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring.soft} style={{ textAlign: 'center' }}>
          <Portrait src={b.portrait} name={b.name} colour={b.colour} size={v ? 190 : 300} shape="mugshot" />
          <div style={{ marginTop: -16, position: 'relative' }}><NamePlate name={b.name} colour={b.colour} size={v ? 48 : 64} testid="ov-emergency-accused" /></div>
        </motion.div>
      </div>
      <div style={{ position: 'absolute', left: 120, right: 120, bottom: 70, display: 'flex', justifyContent: 'center' }}>
        {!v ? (
          <motion.div animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 1.4, repeat: Infinity }} className="display" style={{ fontSize: 80, color: YELLOW, textTransform: 'uppercase', textShadow: inkOutline(5, INK, 10, 16) }} data-testid="ov-emergency-prompt">
            {a.name}, present your accusation.
          </motion.div>
        ) : v === 'confirmed' ? (
          <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.soft} style={{ ...dossierCard, maxWidth: 1500 }} data-testid="ov-exposed-objective">
            <div className="label" style={{ fontSize: 26, color: RED }}>{d.practice ? 'Practice only — no real mission revealed' : `${b.name}’s secret mission`}</div>
            <div className="display" style={{ fontSize: 70, lineHeight: 0.95, textTransform: 'uppercase' }}>{d.title}</div>
            <div style={{ fontSize: 36, fontWeight: 700, marginTop: 8, lineHeight: 1.2 }}>{d.objective}</div>
          </motion.div>
        ) : (
          <div className="display" style={{ fontSize: 64, color: CREAM, textAlign: 'center', lineHeight: 1.05 }}>{d.practice ? 'No mission revealed. (Practice only — no penalty.)' : `No mission revealed. ${a.name} pays the price.`}</div>
        )}
      </div>
    </div>
  );
}

// ================================================================= PRACTICE MODE (Phase 4.2)

export function PracticeScene({ view }: { view: TvView }) {
  useOnce('practice-in', view.production.phaseAt, view.serverNow, () => playCue('gameTitle', { duck: false }));
  return (
    <div style={{ ...full, background: '#0f5c4d' }} data-testid="tv-practice">
      <Sunburst colour="rgba(255,255,255,0.06)" rays={26} speed={90} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56, borderBottom: `8px solid ${INK}`, overflow: 'hidden' }}><Stripes a={MINT} b={INK} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 200 }}>
        <Big size={230} colour={MINT}>Practice mode</Big>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="serif" style={{ textAlign: 'center', fontSize: 70, color: '#fff', marginTop: 24 }}>All the drama. None of the consequences.</motion.div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }} className="display" style={{ textAlign: 'center', fontSize: 64, color: GOLD, marginTop: 40, textTransform: 'uppercase' }}>Nothing counts. Try out your controls.</motion.div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 90, display: 'flex', justifyContent: 'center', gap: 40 }}>
        {['🚨 Report', '🤫 Mission claim', '🚨 Emergency meeting'].map((x, i) => (
          <motion.div key={x} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 2 + i * 0.15, ...spring.soft }} className="display" style={{ background: CREAM, color: INK, border: `7px solid ${INK}`, boxShadow: `9px 9px 0 ${INK}`, borderRadius: 16, padding: '10px 26px 14px', fontSize: 44 }}>{x}</motion.div>
        ))}
      </div>
    </div>
  );
}

/** A clear PRACTICE indicator on every TV screen (scene and takeovers) while Practice Mode is on. */
export function PracticeBadge({ view }: { view: TvView }) {
  if (view.phase !== 'practice') return null;
  return (
    <div data-testid="tv-practice-badge" className="display" style={{ position: 'absolute', left: 40, top: 0, zIndex: 96, background: MINT, color: INK, border: `5px solid ${INK}`, borderTop: 0, padding: '4px 24px 8px', fontSize: 34, textTransform: 'uppercase' }}>
      🧪 Practice · nothing counts
    </div>
  );
}

// ================================================================= DECLASSIFIED

export function Declassified({ view }: { view: TvView }) {
  const dz = view.production.declassified;
  const at = dz?.at ?? null;
  useOnce(dz ? `dz:${dz.step}` : null, at, view.serverNow, () => playCue(dz!.step === 0 ? 'bassImpact' : dz!.step > dz!.total ? 'drumrollShort' : 'stamp', { duck: false }));
  if (!dz) return null;
  const step = dz.step;
  if (step === 0) {
    return (
      <div style={{ ...full, background: INK }} data-testid="tv-declassified" data-step={0}>
        <ClassifiedTexture />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300 }}>
          <motion.div initial={{ scale: 2.4, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -4 }} transition={spring.slam} style={{ display: 'flex', justifyContent: 'center' }}>
            <div className="display" style={{ fontSize: 230, color: RED, border: `16px solid ${RED}`, padding: '0 50px 20px', borderRadius: 18, letterSpacing: '0.04em' }}>DECLASSIFIED</div>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="serif" style={{ textAlign: 'center', fontSize: 58, color: CREAM, marginTop: 40 }}>Every secret mission. Every betrayal. Unsealed.</motion.div>
        </div>
      </div>
    );
  }
  if (step > dz.total) {
    // The secret points only — never combined totals or rankings.
    return (
      <div style={{ ...full, background: '#1a1714' }} data-testid="tv-declassified" data-step={step}>
        <ClassifiedTexture />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 80 }}><Big size={120} colour={GOLD}>Secret points</Big></div>
        <div style={{ position: 'absolute', left: 120, right: 120, top: 330, display: 'flex', justifyContent: 'space-around' }}>
          {dz.dossiers.map((x, i) => (
            <motion.div key={x.id} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + i * 0.5, ...spring.soft }} style={{ textAlign: 'center' }} data-testid={`tv-secret-total-${x.id}`}>
              <Portrait src={x.portrait} name={x.name} colour={x.colour} size={260} />
              <div style={{ marginTop: -16, position: 'relative' }}><NamePlate name={x.name} colour={x.colour} size={60} /></div>
              <div className="display" style={{ fontSize: 170, color: '#fff', marginTop: 14, textShadow: inkOutline(6, INK, 10, 16) }}>{x.total > 0 ? `+${x.total}` : x.total}</div>
            </motion.div>
          ))}
        </div>
        <div className="serif" style={{ position: 'absolute', left: 0, right: 0, bottom: 60, textAlign: 'center', fontSize: 46, color: CREAM }}>…added to the championship. The final standings stay sealed until the finale.</div>
      </div>
    );
  }
  const x = dz.dossiers[step - 1];
  if (!x) return null;
  return (
    <div style={{ ...full, background: '#e9d6a6' }} data-testid="tv-declassified" data-step={step}>
      <div aria-hidden style={{ ...full, background: 'repeating-linear-gradient(0deg, rgba(26,23,20,0.04) 0 2px, transparent 2px 46px)' }} />
      <div style={{ position: 'absolute', left: 70, top: 60, display: 'flex', alignItems: 'center', gap: 30 }}>
        <Portrait src={x.portrait} name={x.name} colour={x.colour} size={180} shape="mugshot" />
        <div>
          <div className="label" style={{ fontSize: 28, color: RED }}>Classified dossier · subject</div>
          <div className="display" style={{ fontSize: 110, lineHeight: 0.9, textTransform: 'uppercase', color: INK }}>{x.name}</div>
        </div>
      </div>
      <motion.div initial={{ scale: 2, opacity: 0, rotate: 8 }} animate={{ scale: 1, opacity: 1, rotate: 6 }} transition={{ ...spring.slam, delay: 0.2 }} className="display" style={{ position: 'absolute', right: 80, top: 70, fontSize: 70, color: RED, border: `8px solid ${RED}`, padding: '0 20px 8px', borderRadius: 10 }}>DECLASSIFIED</motion.div>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 270, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
        {x.missions.map((ms, i) => (
          <motion.div key={ms.id} data-testid={`tv-dossier-${ms.id}`} data-status={ms.status} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 + i * 0.45, ...spring.soft }} style={{ ...dossierCard, padding: '16px 26px 76px', borderTop: `18px solid ${TIER[ms.tier]}`, position: 'relative', minHeight: 290 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: 24, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              <span>{ms.tier}</span>
              <span>{ms.points} pts</span>
            </div>
            <div className="display" style={{ fontSize: 54, lineHeight: 0.95, textTransform: 'uppercase', marginTop: 4 }}>{ms.title}</div>
            <div style={{ fontSize: 24, fontWeight: 650, lineHeight: 1.2, marginTop: 6 }}>{ms.objective}</div>
            <motion.div initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.9 + i * 0.45, ...spring.slam }} className="display" style={{ position: 'absolute', right: 18, bottom: 14, fontSize: 40, padding: '0 14px 4px', borderRadius: 8, border: `6px solid ${OUTCOME[ms.status]}`, color: OUTCOME[ms.status], transform: 'rotate(-6deg)', background: 'rgba(255,250,240,0.85)' }}>
              {ms.status === 'completed' ? `COMPLETED +${ms.points}` : ms.status === 'exposed' ? `EXPOSED BY ${String(ms.exposedBy ?? '').toUpperCase()}` : 'INCOMPLETE'}
            </motion.div>
          </motion.div>
        ))}
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }} style={{ position: 'absolute', left: 70, right: 70, bottom: 36, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', color: INK }}>
        <div style={{ fontSize: 30, fontWeight: 800 }}>
          {x.exposures.length ? `Exposed: ${x.exposures.map((e) => `${e.victim}’s ${e.title} (+${e.points})`).join(' · ')}` : 'Exposed nobody’s mission'}
          {x.penalties ? ` · Failed meetings ${x.penalties}` : ''}
        </div>
        <div className="display" data-testid={`tv-dossier-total-${x.id}`} style={{ fontSize: 90, lineHeight: 0.9 }}>SECRET POINTS {x.total > 0 ? `+${x.total}` : x.total}</div>
      </motion.div>
    </div>
  );
}

const TIER: Record<string, string> = { easy: '#2f8a4e', medium: '#1f4fd8', hard: '#c2410c', extreme: INK };
const OUTCOME: Record<string, string> = { completed: '#2f8a4e', exposed: RED, incomplete: '#6b6257' };
const dossierCard: CSSProperties = { background: '#fffaf0', color: INK, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, borderRadius: 16, padding: '24px 34px' };

function ClassifiedTexture() {
  return <div aria-hidden style={{ ...full, opacity: 0.08, background: 'repeating-linear-gradient(-35deg, #fff 0 2px, transparent 2px 22px)' }} />;
}

// ================================================================= planted details

/** A natural-looking production prop on a scene (the memory questions ask about these). */
export function PlantedProp({ scene, style }: { scene: string; style?: CSSProperties }) {
  const p = plantedFor(scene);
  if (!p) return null;
  const base: CSSProperties = { position: 'absolute', zIndex: 4, pointerEvents: 'none', ...style };
  switch (p.kind) {
    case 'sticker':
      return (
        <div data-testid="planted" data-scene={scene} style={{ ...base, width: 150, height: 150, borderRadius: '50%', background: CREAM, border: `7px solid ${INK}`, boxShadow: `7px 7px 0 ${INK}`, display: 'grid', placeItems: 'center', fontSize: 92, transform: 'rotate(-12deg)' }}>{p.glyph}</div>
      );
    case 'note':
      return (
        <div data-testid="planted" data-scene={scene} style={{ ...base, width: 230, padding: '26px 16px 30px', background: '#ffe066', color: INK, boxShadow: `6px 8px 0 rgba(26,23,20,0.55)`, transform: 'rotate(5deg)', textAlign: 'center', fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: 50, lineHeight: 1 }}>
          <div aria-hidden style={{ position: 'absolute', left: 70, top: -14, width: 90, height: 28, background: 'rgba(255,255,255,0.65)', transform: 'rotate(-4deg)' }} />
          {p.text}
        </div>
      );
    case 'stamp':
      return (
        <div data-testid="planted" data-scene={scene} style={{ ...base, width: 150, height: 180, background: '#fffaf0', border: `5px dashed ${INK}`, outline: `6px solid #fffaf0`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: 'rotate(7deg)', boxShadow: `6px 6px 0 ${INK}` }}>
          <span style={{ fontSize: 90, lineHeight: 1 }}>{p.glyph}</span>
          <span className="display" style={{ fontSize: 28, color: RED }}>1ST</span>
        </div>
      );
    case 'frame':
      return (
        <div data-testid="planted" data-scene={scene} style={{ ...base, width: 190, padding: 12, background: '#7a4a1e', border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, transform: 'rotate(-4deg)' }}>
          <div style={{ background: CREAM, height: 150, display: 'grid', placeItems: 'center', fontSize: 100 }}>{p.glyph}</div>
          <div className="display" style={{ textAlign: 'center', color: GOLD, fontSize: 24, marginTop: 6 }}>{p.text}</div>
        </div>
      );
    case 'chalk':
      return (
        <div data-testid="planted" data-scene={scene} className="serif" style={{ ...base, color: 'rgba(255,255,255,0.88)', fontSize: 64, fontStyle: 'italic', transform: 'rotate(-6deg)', textShadow: '0 0 2px rgba(255,255,255,0.5)' }}>{p.text}</div>
      );
    case 'seal':
      return (
        <div data-testid="planted" data-scene={scene} className="display" style={{ ...base, width: 150, height: 150, borderRadius: '50%', background: '#9e1b1b', color: '#f3c0b0', border: `6px solid #6e0f0f`, boxShadow: `inset 0 0 0 10px #b5302a, 6px 6px 0 ${INK}`, display: 'grid', placeItems: 'center', fontSize: 96, transform: 'rotate(10deg)' }}>{p.text}</div>
      );
    case 'tag':
      return (
        <div data-testid="planted" data-scene={scene} className="display" style={{ ...base, padding: '10px 22px', background: GOLD, color: INK, border: `5px solid ${INK}`, borderRadius: '10px 40px 40px 10px', fontSize: 40, boxShadow: `6px 6px 0 ${INK}`, transform: 'rotate(-8deg)' }}>{p.text}</div>
      );
  }
  return null;
}
