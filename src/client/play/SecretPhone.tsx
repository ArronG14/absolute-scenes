import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import type { PlayerView } from '../../shared/types';
import type { PlayerMissionCard } from '../../shared/missions';
import { colourById } from '../../shared/palette';
import { useAction } from '../host/shared';
import { useServerNow, type ShowClient } from '../net/client';
import './secret.css';

/**
 * Phase 3.3 contestant phone: the device orientation and the confidential SHHHHH… briefing (registration),
 * the discreet 🤫 control (own dossier, completion claims, emergency meetings), the failed-meeting penalty
 * choice and "Were You Paying Attention?" answers. Only ever this contestant's own secret data.
 */

const TIER_NAME: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', extreme: 'Extreme' };
const STATUS: Record<string, string> = { active: 'Active', claimed: 'Claim pending', completed: 'Completed', exposed: 'Exposed' };

// ---------------------------------------------------------------- onboarding

type Slide = { key: string; title: string; text: string; demo: ReactNode };

const SLIDES: Slide[] = [
  {
    key: 'controller',
    title: 'Your controller',
    text: 'Your phone is used to answer questions, buzz in and interact with the show. Follow the television for instructions.',
    demo: (
      <div className="ob-demo ob-demo-buzzer">
        <motion.div className="ob-buzzer" animate={{ scale: [1, 0.92, 1] }} transition={{ repeat: Infinity, duration: 1.6, repeatDelay: 0.6 }}>BUZZ</motion.div>
        <div className="ob-tv">📺 Watch the telly</div>
      </div>
    ),
  },
  {
    key: 'inventory',
    title: 'Your inventory',
    text: 'Any powers you acquire will be accessible through your private inventory.',
    demo: (
      <div className="ob-demo">
        <span className="chaos-strip-btn chaos-strip-powers ob-pill">🎁 Powers</span>
        <div className="ob-caption">Private — only you can see it</div>
      </div>
    ),
  },
  {
    key: 'report',
    title: 'Report a contestant',
    text: 'Use this control to report potential House Rule violations to the host.',
    demo: (
      <div className="ob-demo">
        <span className="chaos-strip-btn chaos-strip-report ob-pill">🚨 Report</span>
        <div className="ob-caption">The Host gives the verdict</div>
      </div>
    ),
  },
  {
    key: 'shhh',
    title: 'SHHHHH…',
    text: 'Review your confidential objectives and submit mission completion claims.',
    demo: (
      <div className="ob-demo">
        <span className="shhh-btn ob-pill">🤫</span>
        <div className="ob-caption">Top of your screen, all night</div>
      </div>
    ),
  },
  {
    key: 'meeting',
    title: 'Emergency Meetings',
    text: 'If you believe you’ve discovered another contestant’s secret mission, you can call an emergency meeting. You must have a specific reason for your accusation. Incorrect accusations carry consequences.',
    demo: (
      <div className="ob-demo">
        <span className="ob-pill ob-pill-red">🚨 Expose a contestant</span>
        <div className="ob-caption">Inside 🤫 SHHH</div>
      </div>
    ),
  },
  {
    key: 'forfeits',
    title: 'Outstanding forfeits',
    text: 'Anything you owe shows up here, so you can review your outstanding obligations.',
    demo: (
      <div className="ob-demo">
        <span className="forfeit-badge ob-pill" style={{ pointerEvents: 'none' }}>
          <span>🥃 Forfeits: <b>1</b></span>
        </span>
        <div className="ob-caption">Only appears when you owe one</div>
      </div>
    ),
  },
];

/** Lobby, after the profile: tour → confidential briefing → I'M READY. Progress lives on the server. */
export function Onboarding({ view, client }: { view: PlayerView; client: ShowClient }) {
  const act = useAction(client);
  const ob = view.social?.missions?.onboarding;
  const [i, setI] = useState(0);
  const [guide, setGuide] = useState(false);
  const send = (step: 'orientation' | 'briefing' | 'ready') => act.run({ type: 'profile', action: { type: 'onboard', step } });
  if (!ob) return null;
  const toured = !!ob.orientationAt;
  if (!toured || guide) {
    const s = SLIDES[i];
    const last = i === SLIDES.length - 1;
    return (
      <div className="ob" data-testid="onboarding" data-step={s.key}>
        <div className="ob-progress">{SLIDES.map((x, n) => <span key={x.key} className={n <= i ? 'on' : ''} />)}</div>
        <div className="label">Your phone, in {SLIDES.length} taps</div>
        <motion.div key={s.key} className="ob-card" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 28 }}>
          {s.demo}
          <div className="display ob-title">{s.title}</div>
          <p className="ob-text">{s.text}</p>
        </motion.div>
        <div className="ob-nav">
          <button className="btn" data-testid="onboard-back" disabled={i === 0} onClick={() => setI(i - 1)}>◀ Back</button>
          {!last ? (
            <button className="btn btn-primary" data-testid="onboard-next" onClick={() => setI(i + 1)}>Next ▶</button>
          ) : guide ? (
            <button className="btn btn-primary" data-testid="onboard-done" onClick={() => { setGuide(false); setI(0); }}>Done ✓</button>
          ) : (
            <button className="btn btn-primary" data-testid="onboard-next" disabled={act.busy} onClick={() => void send('orientation')}>Got it ▶</button>
          )}
        </div>
        {act.err && <div className="error-text">{act.err}</div>}
      </div>
    );
  }
  const cards = view.social.missions?.cards ?? [];
  if (!ob.briefingAckAt) {
    return (
      <div className="dossier-page" data-testid="briefing">
        <motion.div className="dossier-stamp" initial={{ scale: 2.2, rotate: -18, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>STRICTLY CONFIDENTIAL</motion.div>
        <div className="dossier-hush display">SHHHHH…</div>
        <div className="dossier-sub">Your secret missions. Trust nobody.</div>
        <div className="dossier-cards">
          {cards.map((c, n) => <MissionCard key={c.id} card={c} delay={0.25 + n * 0.18} />)}
        </div>
        <div className="dossier-rules" data-testid="briefing-rules">
          <p><b>Completing your missions — or exposing someone else’s — earns secret points towards the final championship result.</b></p>
          <p className="dossier-rule-main">Every stated completion condition must be satisfied. Partial completion does not count. All completion claims are subject to host approval. Exposing another contestant requires a VAR review.</p>
          <ul>
            <li>Missions only become active when the official show begins — nothing before the show counts.</li>
            <li>Never disclose an objective to get help. No mission collusion or trading assistance.</li>
            <li>Don’t sabotage or deliberately interrupt the quiz.</li>
            <li>You may ask people directly — unless your mission says otherwise.</li>
            <li>Taking part is always voluntary. Respect a no.</li>
          </ul>
        </div>
        <button className="btn btn-primary btn-block btn-xl" data-testid="briefing-ack" disabled={act.busy} onClick={() => void send('briefing')}>I understand — trust nobody 🤫</button>
        {act.err && <div className="error-text">{act.err}</div>}
      </div>
    );
  }
  return (
    <motion.div className="play-waiting" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} data-testid="ready-step">
      <div className="display" style={{ fontSize: 40, textTransform: 'uppercase' }}>Briefing received</div>
      <p style={{ fontSize: 18, fontWeight: 650 }}>Your dossier is under 🤫 at the top of your screen whenever you need it.</p>
      <button className="btn btn-primary btn-block btn-xl ready-btn" data-testid="player-ready" disabled={act.busy} onClick={() => void send('ready')}>I’M READY</button>
      <button className="btn btn-small" data-testid="onboard-guide" style={{ marginTop: 12 }} onClick={() => setGuide(true)}>Show me round my phone again</button>
      {act.err && <div className="error-text">{act.err}</div>}
    </motion.div>
  );
}

export const onboardingDone = (view: PlayerView) => view.social?.missions?.onboarding.stage === 'ready' || !!view.social?.missions?.onboarding.override;

/** Lobby after I'M READY: revisit the phone tour any time (progress unaffected). */
export function GuideAgain() {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  if (!open) return <button className="btn btn-small" data-testid="onboard-guide" onClick={() => setOpen(true)}>📱 Phone guide</button>;
  const s = SLIDES[i];
  return (
    <div className="ob ob-inline" data-testid="onboarding-guide">
      <div className="ob-card">
        {s.demo}
        <div className="display ob-title">{s.title}</div>
        <p className="ob-text">{s.text}</p>
      </div>
      <div className="ob-nav">
        <button className="btn btn-small" disabled={i === 0} onClick={() => setI(i - 1)}>◀</button>
        {i < SLIDES.length - 1 ? <button className="btn btn-small" onClick={() => setI(i + 1)}>▶</button> : <button className="btn btn-small" onClick={() => { setOpen(false); setI(0); }}>Close</button>}
      </div>
    </div>
  );
}

function MissionCard({ card, delay = 0, children }: { card: PlayerMissionCard; delay?: number; children?: ReactNode }) {
  return (
    <motion.div className={`mission-card tier-${card.tier} st-${card.status}`} data-testid={`mission-${card.id}`} data-status={card.status} initial={{ y: 24, opacity: 0, rotate: -2 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay, type: 'spring', stiffness: 300, damping: 24 }}>
      <div className="mission-head">
        <span className="mission-tier">{TIER_NAME[card.tier]}</span>
        <span className="mission-pts">{card.points} pts</span>
      </div>
      <div className="mission-title display">{card.title}</div>
      <div className="mission-obj">{card.objective}</div>
      {card.note && <div className="mission-note">{card.note}</div>}
      <div className="mission-status" data-testid="mission-status">{STATUS[card.status]}</div>
      {children}
    </motion.div>
  );
}

// ---------------------------------------------------------------- the 🤫 control

export function ShhhButton({ view, onOpen }: { view: PlayerView; onOpen: () => void }) {
  const m = view.social?.missions;
  if (!m || !onboardingDone(view)) return null;
  const alert = !!m.consequence;
  return (
    <button className={`shhh-btn${alert ? ' alert' : ''}`} data-testid="shhh-button" aria-label="Secret missions" onClick={onOpen}>
      🤫
    </button>
  );
}

export function ShhhSheet({ view, client, onClose }: { view: PlayerView; client: ShowClient; onClose: () => void }) {
  const m = view.social.missions;
  const act = useAction(client);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [expose, setExpose] = useState<'closed' | 'pick' | string>('closed');
  const [nick, setNick] = useState('');
  if (!m) return null;
  const run = async (action: Record<string, unknown>) => {
    const ok = await act.run({ type: 'social', action: action as never });
    if (ok) {
      setConfirm(null);
      setExpose('closed');
    }
    return ok;
  };
  return (
    <motion.div className="rules-sheet shhh-sheet" data-testid="shhh-sheet" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.15 }}>
      <div className="rules-sheet-head">
        <b>🤫 SHHHHH… <span className="shhh-conf">CONFIDENTIAL</span></b>
        <button className="btn btn-small" data-testid="shhh-close" onClick={onClose}>Close ✕</button>
      </div>
      {/* Correction 01: EXPOSE A CONTESTANT sits at the top; tapping a name calls the meeting at once (accuse out loud on the telly). */}
      <div className="shhh-expose shhh-expose-top">
        {m.pendingExposure ? (
          <div className="mission-wait" data-testid="meeting-pending">🚨 Meeting requested against {m.pendingExposure.accusedName} — it comes up on the telly at the next safe moment. Get your accusation ready!</div>
        ) : expose === 'closed' ? (
          <button className="btn btn-block ob-pill-red" data-testid="expose-button" disabled={(!m.open && !m.practice.on) || !m.rivals.length || (m.practice.on && m.practice.used.includes('meeting'))} onClick={() => setExpose('pick')}>{m.practice.on ? (m.practice.used.includes('meeting') ? '✓ Practice meeting called' : '🚨 Expose a contestant (practice)') : '🚨 Expose a contestant'}</button>
        ) : (
          <>
            <div className="label">Whose secret mission have you uncovered? Tap to call the meeting.</div>
            <div className="chaos-grid-phone">
              {m.rivals.map((r) => (
                <button key={r.id} className="chaos-person-phone" data-testid={`expose-who-${r.id}`} disabled={act.busy} style={{ background: colourById(r.colour).hex, color: colourById(r.colour).ink }} onClick={() => void run({ type: 'callMeeting', accusedId: r.id })}>{r.name}</button>
              ))}
            </div>
            <button className="btn btn-small" data-testid="expose-cancel" onClick={() => setExpose('closed')}>Cancel</button>
          </>
        )}
      </div>
      {m.practice.on ? (
        <div className="shhh-note shhh-practice" data-testid="shhh-practice">
          🧪 <b>Practice Mode — nothing counts.</b> Your real missions stay secret. Try it:
          <button className="btn btn-small" data-testid="claim-practice" disabled={act.busy || m.practice.used.includes('claim')} onClick={() => void run({ type: 'missionClaim', missionId: 'practice' })}>{m.practice.used.includes('claim') ? '✓ Practice claim sent' : '🧪 Practice mission claim'}</button>
        </div>
      ) : (
        !m.open && <div className="shhh-note" data-testid="shhh-closed">Claims and emergency meetings open once the games begin.</div>
      )}
      {m.cards.map((c) => (
        <MissionCard key={c.id} card={c}>
          {c.nickname && c.status !== 'exposed' && c.status !== 'completed' && (
            <div className="mission-nick" data-testid="nickname-box">
              {m.nickname && <div>Nickname: <b>{m.nickname.name}</b> — {m.nickname.status === 'approved' ? '✅ approved by the Host' : m.nickname.status === 'pending' ? '⏳ waiting for the Host' : '❌ not approved — try another'}</div>}
              {(!m.nickname || m.nickname.status === 'rejected') && (
                <div className="row" style={{ gap: 6 }}>
                  <input className="field" data-testid="nickname-input" maxLength={24} value={nick} placeholder="Your new nickname" onChange={(e) => setNick(e.target.value)} />
                  <button className="btn btn-small" data-testid="nickname-send" disabled={act.busy || !nick.trim()} onClick={() => void run({ type: 'nickname', name: nick }).then((ok) => ok && setNick(''))}>Ask the Host</button>
                </div>
              )}
            </div>
          )}
          {c.status === 'active' && m.open && (confirm === c.id ? (
            <div className="mission-confirm">
              <b>Every condition met? The Host decides.</b>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn-primary" data-testid="claim-confirm" disabled={act.busy} onClick={() => void run({ type: 'missionClaim', missionId: c.id })}>Claim it ✓</button>
                <button className="btn" onClick={() => setConfirm(null)}>Not yet</button>
              </div>
            </div>
          ) : (
            <button className="btn btn-small mission-claim" data-testid={`claim-${c.id}`} onClick={() => setConfirm(c.id)}>Claim completion</button>
          ))}
          {c.status === 'claimed' && <div className="mission-wait">⏳ Claimed — it comes up on the telly at the next safe moment.</div>}
        </MissionCard>
      ))}
      <div className="shhh-points" data-testid="secret-points">Your secret points so far: <b>{m.secretPoints}</b></div>
      {act.err && <div className="error-text" data-testid="shhh-error">{act.err}</div>}
    </motion.div>
  );
}

/** A failed emergency meeting: the accuser picks ONE consequence (never both). Stays until chosen. */
export function ConsequenceCard({ view, client }: { view: PlayerView; client: ShowClient }) {
  const c = view.social?.missions?.consequence;
  const act = useAction(client);
  if (!c) return null;
  const choose = (choice: 'points' | 'forfeit') => act.run({ type: 'social', action: { type: 'exposureConsequence', eventId: c.eventId, choice } });
  return (
    <div className="consequence-card" data-testid="consequence-card">
      <b>Your emergency meeting against {c.accusedName} failed.</b>
      <span>Choose your penalty:</span>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn" data-testid="consequence-points" disabled={act.busy} onClick={() => void choose('points')}>−10 secret points</button>
        <button className="btn" data-testid="consequence-forfeit" disabled={act.busy} onClick={() => void choose('forfeit')}>🥃 A forfeit (a shot — soft drinks welcome)</button>
      </div>
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- moments on the phone

export function MissionMoment({ view }: { view: PlayerView }) {
  const mm = view.social?.missionMoment;
  if (!mm) return null;
  const text =
    mm.kind === 'missionClaim'
      ? mm.verdict === 'approved'
        ? `✅ MISSION COMPLETE — ${mm.title}`
        : mm.verdict === 'denied'
          ? `❌ Claim denied — ${mm.mine ? 'your mission stays secret. Try again!' : 'the mission stays secret.'}`
          : `🤫 ${mm.mine ? 'You claim' : `${mm.byName} claims`} a secret mission…`
      : mm.verdict === 'confirmed'
        ? `🚨 EXPOSED — ${mm.title}`
        : mm.verdict === 'denied'
          ? `🚨 Exposure denied`
          : mm.stage === 'var'
            ? '📹 VAR CHECK — secret mission exposure'
            : `🚨 EMERGENCY MEETING · ${mm.byName} vs ${mm.accusedName}`;
  return (
    <div className={`mission-moment ${mm.kind}`} data-testid="mission-moment" data-verdict={mm.verdict ?? ''}>
      <b>{text}</b>
      {mm.objective && <span>{mm.objective}</span>}
    </div>
  );
}

/** Were You Paying Attention? — four options, private lock-in, server clock. */
export function MemoryPhone({ view, client }: { view: PlayerView; client: ShowClient }) {
  const q = view.social?.memory;
  const act = useAction(client);
  const now = useServerNow(client, 200);
  if (!q) return null;
  const left = q.closesAt ? Math.max(0, Math.ceil((q.closesAt - now) / 1000)) : 10;
  const open = !q.closed && q.openAt !== null && now >= q.openAt;
  return (
    <div className="memory-phone" data-testid="memory-phone" data-closed={q.closed ? 'true' : 'false'}>
      <div className="memory-phone-title display">Were you paying attention?</div>
      <div className="memory-phone-q">{q.question}</div>
      {!q.closed && <div className="memory-phone-clock" data-testid="memory-clock">{q.mine !== null ? '🔒 Locked in' : `${left}s`}</div>}
      <div className="memory-phone-opts">
        {q.options.map((o, i) => {
          const cls = q.closed ? (i === q.answer ? ' right' : q.mine === i ? ' wrong' : '') : q.mine === i ? ' picked' : '';
          return (
            <button key={i} className={`memory-opt${cls}`} data-testid={`memory-opt-${i}`} disabled={!open || q.mine !== null || q.excused || act.busy} onClick={() => void act.run({ type: 'social', action: { type: 'memoryAnswer', challengeId: q.id, option: i } })}>
              <span className="memory-letter">{'ABCD'[i]}</span> {o}
            </button>
          );
        })}
      </div>
      {q.closed && <div className="memory-phone-result" data-testid="memory-result">{q.excused ? 'Excused — no points either way' : q.result === null ? '' : q.result > 0 ? `✅ +${q.result} points` : `❌ ${q.result} points`}</div>}
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}
