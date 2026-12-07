import { motion } from 'motion/react';
import { useState } from 'react';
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
      {r.allZero ? (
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
      <div style={{ fontSize: 14, fontWeight: 700 }}>You won {p.gameTitle}. Keep it fun and social — no points, timers or answers. Drinking is always optional.</div>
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
