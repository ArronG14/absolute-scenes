import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { PlayerView } from '../../shared/types';
import { colourById } from '../../shared/palette';
import { useAction } from '../host/shared';
import type { ShowClient } from '../net/client';

/**
 * Contestant phone whole-show pieces: the always-available RULES (n) button
 * (a compact drop-down sheet — the game screen underneath stays mounted, so
 * no lock-in or buzz is lost), the Diplomatic Immunity shield count, the
 * round-winner screen and the House Rule proposal card.
 */
export function RulesButton({ view, onOpen }: { view: PlayerView; onOpen: () => void }) {
  const n = view.social?.rules.length ?? 0;
  return (
    <button className="rules-btn" data-testid="rules-button" onClick={onOpen} aria-label={`House Rules (${n})`}>
      RULES ({n})
    </button>
  );
}

export function Shield({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="shield-badge" data-testid="immunity-badge" title="Diplomatic Immunity">
      🛡 {count}
    </span>
  );
}

export function RulesSheet({ view, onClose }: { view: PlayerView; onClose: () => void }) {
  const rules = view.social?.rules ?? [];
  return (
    <motion.div className="rules-sheet" data-testid="rules-sheet" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.15 }}>
      <div className="rules-sheet-head">
        <b>House Rules</b>
        <button className="btn btn-small" data-testid="rules-close" onClick={onClose}>Close ✕</button>
      </div>
      {rules.length === 0 && <p style={{ margin: 0, fontWeight: 700 }}>No House Rules in force yet.</p>}
      {rules.map((r, i) => (
        <div key={r.id} className="rules-sheet-rule" data-testid={`rules-sheet-rule-${i + 1}`}>
          <div className="display">{i + 1}. {r.title}</div>
          <div>{r.text}</div>
          <small>Introduced by {r.authorName}</small>
        </div>
      ))}
      {(view.social?.immunity ?? 0) > 0 && <p style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>🛡 You hold {view.social.immunity} Diplomatic Immunity — it can waive a forfeit (the offence still counts).</p>}
    </motion.div>
  );
}

/** Round end on the phone: winners of that round (round points only). */
export function RoundEndPhone({ view }: { view: PlayerView }) {
  const r = view.social?.round;
  if (!r) return null;
  const won = r.winners.some((w) => w.id === view.me.id);
  return (
    <div className="play-waiting" data-testid="player-round-end">
      <div className="label" style={{ color: 'inherit' }}>{r.title} — round over</div>
      {r.holding ? (
        <div className="display" style={{ fontSize: 44, textTransform: 'uppercase' }}>The results are in…</div>
      ) : r.allZero ? (
        <div className="display" style={{ fontSize: 44, textTransform: 'uppercase' }}>Nobody scored!</div>
      ) : (
        <div className="display" style={{ fontSize: 48, textTransform: 'uppercase' }}>
          {won ? (r.winners.length > 1 ? 'Joint winner!' : 'You won the round!') : `${r.winners.map((w) => w.name).join(' & ')} won`}
        </div>
      )}
      {r.myScore !== null && <p style={{ fontSize: 20, fontWeight: 700, margin: '10px 0 0' }}>You scored {r.myScore} this round.</p>}
    </div>
  );
}

/** The round winner writes a House Rule here (between games). Private until the host approves it. */
export function PrivilegeCard({ view, client }: { view: PlayerView; client: ShowClient }) {
  const p = view.social?.privilege;
  const act = useAction(client);
  const rules = view.social?.rules ?? [];
  const full = rules.length >= (view.social?.maxRules ?? 3);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [replace, setReplace] = useState('');
  if (!p) return null;
  const canWrite = (p.status === 'open' || p.status === 'revise') && (view.phase !== 'game' || view.social.paused);
  const run = (action: Record<string, unknown>) => act.run({ type: 'social', action: { ...action, privilegeId: p.id } as never });
  if (p.status === 'submitted')
    return <div className="privilege-card" data-testid="privilege-card" data-status="submitted">⏳ Your House Rule <b>“{p.proposal?.title}”</b> is with the host…</div>;
  if (p.status === 'approved' || p.status === 'rejected' || p.status === 'declined') {
    // Brief feedback only during the interlude it happened in.
    if (view.phase === 'game') return null;
    return (
      <div className="privilege-card" data-testid="privilege-card" data-status={p.status}>
        {p.status === 'approved' ? '✅ Your House Rule is now law!' : p.status === 'rejected' ? '❌ The host turned that one down.' : 'You passed on your House Rule.'}
      </div>
    );
  }
  if (!canWrite) return <div className="privilege-card" data-testid="privilege-card" data-status="later">✍️ You’ve earned a House Rule — write it between games.</div>;
  return (
    <div className="privilege-card privilege-form" data-testid="privilege-card" data-status={p.status}>
      <div className="display" style={{ fontSize: 28, textTransform: 'uppercase' }}>✍️ Write a House Rule</div>
      <div style={{ fontSize: 14, fontWeight: 700 }}>You won {p.gameTitle}. Keep it fun and social — no points, timers or answers.</div>
      {p.status === 'revise' && <div className="error-text" data-testid="privilege-revise">The host asked for a rewrite{p.note ? `: “${p.note}”` : '.'}</div>}
      <input className="field" placeholder="Rule name (e.g. NO NAMES)" maxLength={view.social.limits.ruleTitle} value={title} onChange={(e) => setTitle(e.target.value)} data-testid="privilege-title" />
      <textarea className="field" rows={3} placeholder="The rule…" maxLength={view.social.limits.ruleText} value={text} onChange={(e) => setText(e.target.value)} data-testid="privilege-text" style={{ minHeight: 90 }} />
      {full && (
        <fieldset className="privilege-replace">
          <legend>Three rules already — pick one to replace</legend>
          {rules.map((r) => (
            <label key={r.id}>
              <input type="radio" name="replace" checked={replace === r.id} onChange={() => setReplace(r.id)} data-testid={`privilege-replace-${r.title}`} /> {r.title}
            </label>
          ))}
        </fieldset>
      )}
      {act.err && <div className="error-text">{act.err}</div>}
      <button className="btn btn-primary btn-block btn-xl" data-testid="privilege-submit" disabled={act.busy || !title.trim() || !text.trim() || (full && !replace)} onClick={() => run({ type: 'submitRule', title, text, replaceRuleId: replace || null })}>
        Send to the host
      </button>
      <button className="btn btn-small btn-block btn-ghost" data-testid="privilege-decline" disabled={act.busy} onClick={() => run({ type: 'declineRule' })}>I’ll pass</button>
    </div>
  );
}

export const colourFor = (id: string) => colourById(id);

/**
 * The TV's current moment, mirrored as a compact pop-up (Phase 2 §4): BUSTED
 * for a rule-break offender (others see who and which rule), DETENTION, a
 * private POWER UNLOCKED / IMMUNITY INVOKED, and a targeted points notice.
 * It never covers the controls: a short slide-down strip that ignores taps.
 */
export function PhoneMoment({ view }: { view: PlayerView }) {
  const m = view.social?.moment;
  if (!m) return null;
  const mine = m.targetId === view.me.id;
  let title = '';
  let text = '';
  let bg = '#e23b2e';
  switch (m.kind) {
    case 'ruleBreak':
      title = mine ? '🚨 BUSTED!' : `🚨 ${m.name} broke a rule`;
      text = m.title;
      break;
    case 'headmaster':
      title = mine ? '🔔 DETENTION!' : `🔔 ${m.name}: detention`;
      text = mine ? 'Last to copy the Headmaster.' : 'Last to copy the Headmaster.';
      bg = '#1f4d3a';
      break;
    case 'immunityUnlocked':
      title = '🛡 POWER UNLOCKED';
      text = 'You earned Diplomatic Immunity.';
      bg = '#14214a';
      break;
    case 'immunityWaived':
      title = mine ? '🛡 IMMUNITY INVOKED' : `🛡 ${m.name} used immunity`;
      text = 'Forfeit waived.';
      bg = '#14214a';
      break;
    case 'accusation': {
      const reporter = m.reporterId === view.me.id;
      if (!m.verdict) {
        title = mine ? '🚨 You’ve been reported!' : reporter ? '🚨 Report sent' : `🚨 ${m.name} reported`;
        text = `${m.title} — awaiting the Headmaster’s verdict`;
      } else if (m.verdict === 'guilty') {
        title = mine ? '🔨 GUILTY — BUSTED!' : reporter ? '🔨 Guilty! Certified Grass 🌱' : `🔨 ${m.name}: guilty`;
        text = m.title;
      } else {
        title = mine ? '🔨 Not guilty — you’re free' : reporter ? `🔨 Not guilty — ${m.amount ?? -5} points` : `🔨 ${m.name}: not guilty`;
        text = reporter ? 'Contempt of Quiz.' : m.title;
        bg = '#3a3f4a';
      }
      break;
    }
    case 'pointsAdjust':
      title = `${(m.amount ?? 0) >= 0 ? '+' : '−'}${Math.abs(m.amount ?? 0)} POINTS`;
      text = m.text;
      bg = (m.amount ?? 0) >= 0 ? '#127a4a' : '#8e1020';
      break;
  }
  return (
    <motion.div key={m.id} className="phone-moment" data-testid="phone-moment" data-kind={m.kind} data-mine={mine} initial={{ y: -120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 26 }} style={{ background: bg }}>
      <div className="display" style={{ fontSize: 26, textTransform: 'uppercase' }}>{title}</div>
      {text && <div style={{ fontSize: 15, fontWeight: 700 }}>{text}</div>}
    </motion.div>
  );
}

/** Own outstanding forfeits (a shot each) as a compact count; redeem Diplomatic Immunity here (server checks once-only and the balance). */
export function ForfeitCard({ view, client }: { view: PlayerView; client: ShowClient }) {
  const act = useAction(client);
  const [framing, setFraming] = useState(false);
  const f = view.social?.forfeits ?? [];
  const bal = view.social?.immunity ?? 0;
  if (!f.length) return null;
  const shots = f.reduce((n, x) => n + (x.units ?? 1), 0);
  const latest = f[f.length - 1];
  // Reactions apply to your own most recent rule-break forfeit (one reaction per forfeit).
  const own = [...f].reverse().find((x) => x.kind === 'rule');
  const people = view.social?.chaos?.accusable ?? [];
  const why = (x: (typeof f)[number]) => (x.reason === 'partner' ? 'partner in crime' : x.reason === 'snitch' ? 'snitches get stitches' : x.reason === 'framed' ? 'framed!' : x.kind === 'headmaster' ? 'Headmaster' : x.title);
  return (
    <div className="forfeit-chip" data-testid="forfeit-card">
      <div className="forfeit-chip-row">
        <span className="display" style={{ fontSize: 20, textTransform: 'uppercase' }}>🥃 Forfeits active: <b data-testid="forfeit-count">{f.length}</b></span>
        <span style={{ fontSize: 13, fontWeight: 700, opacity: 0.8 }}>Latest: {why(latest)}{(latest.units ?? 1) > 1 ? ' (×2)' : ''}</span>
      </div>
      <div style={{ fontSize: 14, fontWeight: 700 }} data-testid="forfeit-shots">{shots === 1 ? 'One shot' : `${shots} shots`} to take — whenever you’re ready, before the night’s out.</div>
      {bal > 0 && (
        <button className="btn btn-block" data-testid="redeem-immunity" disabled={act.busy} style={{ background: '#14214a', color: '#f7cd68', minHeight: 44 }} onClick={() => act.run({ type: 'social', action: { type: 'redeemImmunity', kind: latest.kind, id: latest.id } })}>
          🛡 Use Diplomatic Immunity — skip one ({bal} left)
        </button>
      )}
      {own?.canSnitch && (
        <button className="btn btn-block" data-testid="react-snitches" disabled={act.busy} style={{ background: '#2f8a4e', color: '#fff', minHeight: 44 }} onClick={() => act.run({ type: 'social', action: { type: 'react', power: 'snitches', incidentId: own.id } })}>
          🐀 Snitches Get Stitches — send it back to the snitch
        </button>
      )}
      {own?.canFrame && !framing && (
        <button className="btn btn-block" data-testid="react-framed" disabled={act.busy} style={{ background: '#c2410c', color: '#fff', minHeight: 44 }} onClick={() => setFraming(true)}>
          🖼 I’ve Been Framed! — pick who takes it
        </button>
      )}
      {own?.canFrame && framing && (
        <div className="chaos-grid-phone">
          {people.map((x) => (
            <button key={x.id} className="chaos-person-phone" data-testid={`react-framed-${x.id}`} disabled={act.busy} style={{ background: colourById(x.colour).hex, color: colourById(x.colour).ink }} onClick={async () => { await act.run({ type: 'social', action: { type: 'react', power: 'framed', incidentId: own.id, targetId: x.id } }); setFraming(false); }}>{x.name}</button>
          ))}
        </div>
      )}
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}

/** First shield ever: explain what Diplomatic Immunity is and how to use it (once per contestant per session). */
export function ImmunityExplainer({ view }: { view: PlayerView }) {
  const bal = view.social?.immunity ?? 0;
  const key = `qb.immunityHelp.${view.mode}.${view.sessionId}.${view.me.id}`;
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  const show = !seen && bal >= 1;
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => done(), 16_000); // closes itself with the TV demo
    return () => clearTimeout(t);
  }, [show]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!show) return null;
  function done() {
    try {
      localStorage.setItem(key, '1');
    } catch {
      /* private mode: it just shows again next time */
    }
    setSeen(true);
  }
  return (
    <div className="immunity-help-backdrop" data-testid="immunity-explainer" role="dialog" aria-modal="true">
      <motion.div className="immunity-help" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
        <div style={{ fontSize: 64, lineHeight: 1 }} aria-hidden>🛡</div>
        <div className="display" style={{ fontSize: 34, lineHeight: 0.95, textTransform: 'uppercase', color: '#f7cd68' }}>Diplomatic Immunity!</div>
        <p style={{ fontSize: 18, fontWeight: 700, margin: '12px 0 6px' }}>You’ve earned a shield.</p>
        <ul style={{ textAlign: 'left', fontSize: 16, fontWeight: 600, lineHeight: 1.4, margin: '0 0 14px', paddingLeft: 20 }}>
          <li>Caught breaking a House Rule, or last at the Headmaster? That’s a shot.</li>
          <li>Instead, tap <b>🛡 Use Diplomatic Immunity</b> on your forfeit and that shot is cancelled.</li>
          <li>One shield = one shot skipped. They stack, they’re yours only, and they’re gone at the end of the night.</li>
          <li>Your shields show as 🛡 at the top of your screen.</li>
        </ul>
        <button className="btn btn-primary btn-block btn-xl" data-testid="immunity-explainer-ok" onClick={done}>Got it</button>
      </motion.div>
    </div>
  );
}

export function Intermission({ reason }: { reason: string | null }) {
  return (
    <div className="play-waiting" data-testid="player-intermission">
      <div className="display" style={{ fontSize: 46, textTransform: 'uppercase' }}>We’ll be right back</div>
      <p style={{ fontSize: 18, fontWeight: 700, margin: '10px 0 0' }}>{reason ?? 'The competition isn’t over. House Rules and the Headmaster still apply!'}</p>
    </div>
  );
}
