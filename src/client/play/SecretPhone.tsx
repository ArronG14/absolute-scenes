import { motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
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
export function Onboarding({ view, client, shhhOpen = false }: { view: PlayerView; client: ShowClient; shhhOpen?: boolean }) {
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
  // Final onboarding (producer, 9 Dec): one classified briefing → the real 🤫 menu (arrow) → I'M READY once it has
  // been opened (server: the 'briefing' step) and closed again.
  const opened = !!ob.briefingAckAt;
  const canReady = opened && !shhhOpen;
  return (
    <div className="dossier-page brief" data-testid="briefing" data-opened={opened ? 'yes' : 'no'}>
      <motion.div className="dossier-stamp" initial={{ scale: 2.4, rotate: -18, opacity: 0 }} animate={{ scale: 1, rotate: -6, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }}>STRICTLY CONFIDENTIAL</motion.div>
      <Reveal d={0.35}><h1 className="brief-head display">You have secret missions.</h1></Reveal>
      <Reveal d={0.6}><p className="brief-lead">Throughout tonight’s show, you have <b>four secret missions</b> to complete without arousing suspicion.</p></Reveal>
      <Reveal d={0.8}><p className="brief-p">Successfully complete your missions to earn up to <span className="brief-pts">100</span> additional points.</p></Reveal>
      <Reveal d={1.0}><p className="brief-p">Once you’ve completed a mission, submit a completion claim through your <b>🤫 SHHH menu</b> for the host to approve.</p></Reveal>
      <Reveal d={1.3}><div className="brief-catch display">But here’s the catch…</div></Reveal>
      <Reveal d={1.55}><p className="brief-p brief-redacted">Other contestants may have secret missions of their own.</p></Reveal>
      <Reveal d={1.75}><p className="brief-p">If you think you’ve discovered another contestant’s mission, report them through your <b>🤫 SHHH menu</b>.</p></Reveal>
      <Reveal d={1.95}>
        <ul className="brief-odds">
          <li className="win">Get it right and their mission points become yours.</li>
          <li className="lose">Get it wrong and you’ll lose 5 secret points or take a shot.</li>
        </ul>
      </Reveal>
      <Reveal d={2.2}><p className="brief-motto serif">Keep your eyes open. Act naturally. Trust nobody.</p></Reveal>
      <Reveal d={2.45}>
        <div className={`brief-cta${opened ? ' done' : ''}`} data-testid="briefing-cta">
          {opened ? (shhhOpen ? 'Have a good look — close it when you’re done.' : '✓ Missions discovered. They’re in 🤫 whenever you need them.') : <>Open your <b>🤫 SHHH</b> menu now to discover your missions.</>}
        </div>
      </Reveal>
      <button className="btn btn-primary btn-block btn-xl ready-btn" data-testid="player-ready" disabled={act.busy || !canReady} onClick={() => void send('ready')}>
        {canReady ? 'I’M READY' : '🔒 I’M READY'}
      </button>
      <button className="btn btn-small" data-testid="onboard-guide" style={{ alignSelf: 'center' }} onClick={() => setGuide(true)}>Show me round my phone again</button>
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}

function Reveal({ d, children }: { d: number; children: ReactNode }) {
  return <motion.div initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: d, duration: 0.45, ease: 'easeOut' }}>{children}</motion.div>;
}

/**
 * Final onboarding: a gently bouncing arrow under the REAL 🤫 icon (measured from the DOM, so it follows the icon on any
 * phone size), shown until the contestant taps it.
 */
export function ShhhGuide() {
  const [box, setBox] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      const el = document.querySelector<HTMLElement>('[data-testid="shhh-button"]');
      if (el) {
        const r = el.getBoundingClientRect();
        setBox((b) => (b && Math.abs(b.x - (r.left + r.width / 2)) < 0.5 && Math.abs(b.y - r.bottom) < 0.5 ? b : { x: r.left + r.width / 2, y: r.bottom }));
      }
      raf = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(raf);
  }, []);
  if (!box) return null;
  return (
    <div className="shhh-guide" data-testid="shhh-guide" style={{ left: box.x, top: box.y + 4 }} aria-hidden>
      <motion.div animate={{ y: [0, 10, 0] }} transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }} className="shhh-guide-arrow">
        <svg width="34" height="40" viewBox="0 0 34 40"><path d="M17 3 L31 19 H22 V37 H12 V19 H3 Z" fill="#e23b2e" stroke="#1a1714" strokeWidth="3" strokeLinejoin="round" /></svg>
      </motion.div>
      <div className="shhh-guide-label">Tap 🤫</div>
    </div>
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

export function ShhhButton({ view, onOpen, guide = false }: { view: PlayerView; onOpen: () => void; guide?: boolean }) {
  const m = view.social?.missions;
  // Onboarding refinement: available from the confidential briefing on (read-only until Game 01).
  if (!m || !(onboardingDone(view) || !!m.onboarding.orientationAt)) return null;
  const alert = !!m.consequence;
  return (
    <button className={`shhh-btn${alert ? ' alert' : ''}${guide ? ' guide' : ''}`} data-testid="shhh-button" aria-label="Secret missions" onClick={onOpen}>
      🤫
    </button>
  );
}

export function ShhhSheet({ view, client, onClose }: { view: PlayerView; client: ShowClient; onClose: () => void }) {
  const m = view.social.missions;
  const act = useAction(client);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [nick, setNick] = useState('');
  if (!m) return null;
  const run = async (action: Record<string, unknown>) => {
    const ok = await act.run({ type: 'social', action: action as never });
    if (ok) {
      setConfirm(null);
    }
    return ok;
  };
  return (
    <motion.div className="rules-sheet shhh-sheet" data-testid="shhh-sheet" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.15 }}>
      <div className="rules-sheet-head">
        <b>🤫 SHHHHH… <span className="shhh-conf">CONFIDENTIAL</span></b>
        <button className="btn btn-small" data-testid="shhh-close" onClick={onClose}>Close ✕</button>
      </div>
      {/* Correction 02: two taps — open 🤫, tap a name. The meeting is requested at once (accuse out loud on the telly). */}
      <div className="shhh-expose shhh-expose-top" data-testid="expose-section">
        {m.pendingExposure ? (
          <div className="mission-wait" data-testid="meeting-pending">🚨 Meeting requested against {m.pendingExposure.accusedName} — it comes up on the telly at the next safe moment. Get your accusation ready!</div>
        ) : m.rivals.length ? (
          <div className={m.open ? '' : 'shhh-hl'}>
            <div className="label">🚨 Expose a contestant{m.open ? ' — tap who:' : ''}</div>
            {!m.open && <div className="shhh-help" data-testid="expose-help">Suspect someone has a secret mission? Select their name to request an emergency meeting.</div>}
            <div className="chaos-grid-phone">
              {m.rivals.map((r) => (
                <button key={r.id} className="chaos-person-phone" data-testid={`expose-who-${r.id}`} disabled={act.busy || !m.open} style={r.colour ? { background: colourById(r.colour).hex, color: colourById(r.colour).ink } : { background: 'var(--paper)', color: 'var(--ink)' }} onClick={() => void run({ type: 'callMeeting', accusedId: r.id })}>{m.open ? '' : '🔒 '}{r.name}</button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      {!m.open && <div className="shhh-note" data-testid="shhh-closed">🔒 Exposing and claiming become available when <b>Game 01</b> starts.</div>}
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
          {c.status === 'active' && !m.open && (
            <div className="shhh-hl shhh-hl-claim">
              <button className="btn btn-small mission-claim" data-testid={`claim-${c.id}`} disabled>🔒 Claim completion</button>
              {c === m.cards.find((x) => x.status === 'active') && <div className="shhh-help" data-testid="claim-help">Completed your mission? Submit a claim for the host to approve. (From Game 01.)</div>}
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
        <button className="btn" data-testid="consequence-points" disabled={act.busy} onClick={() => void choose('points')}>−5 secret points</button>
        <button className="btn" data-testid="consequence-forfeit" disabled={act.busy} onClick={() => void choose('forfeit')}>🥃 Take a shot</button>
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
  const left = q.closesAt ? Math.max(0, Math.ceil((q.closesAt - now) / 1000)) : 17;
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
