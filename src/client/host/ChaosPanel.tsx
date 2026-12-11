import { useState } from 'react';
import { HOST_COLOUR, colourById } from '../../shared/palette';
import { HOST_ID, SOUNDBOARD } from '../../shared/social';
import { POWERS } from '../../shared/chaos';
import { CARD_OPTIONS, type CardColour } from '../../shared/cards';
import type { HostView, RulePrivilege } from '../../shared/types';
import type { ShowClient } from '../net/client';
import { Fold, PersonRow, ReasonPicker, useAction } from './shared';

/**
 * Host Chaos Panel (docs/10-whole-show.md §6, §8, §10): RULE BREAK! in exactly
 * three taps, the Headmaster, TV takeovers, soundboard, audio, pause, House
 * Rule approvals and private stats. Nothing here changes any score.
 */
type Social = { type: string; [k: string]: unknown };
const rid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const OVERLAY_NAMES: Record<string, string> = {
  ruleBreak: 'Rule break', headmaster: 'Headmaster', ruleAnnounce: 'New House Rule', ruleRepealed: 'Rule repealed', immunityUnlocked: 'Power unlocked', immunityWaived: 'Immunity used',
  shotTime: 'Shot time', var: 'VAR check', breakingNews: 'Breaking news', tvMessage: 'TV message', houseRules: 'House Rules', leaderboard: 'Leaderboard', intermission: 'Intermission', pause: 'Paused', technical: 'Tech difficulties', pointsAdjust: 'Points',
};
const LABELS: Record<string, string> = {
  crickets: '🦗 Crickets', applause: '👏 Applause', booing: '👎 Booing', sadTrombone: '🎺 Sad trombone', gasp: '😱 Gasp', drumRoll: '🥁 Drum roll', airHorn: '📯 Air horn', suspense: '🎻 Suspense', awkwardSilence: '😶 Awkward silence',
};

export function useSocial(client: ShowClient) {
  const act = useAction(client);
  return { ...act, social: (action: Social) => act.run({ type: 'social', action }) };
}

function dot(colour: string) {
  return <span className="dot" style={{ background: colour === 'ink' ? '#1a1714' : colourById(colour).hex }} />;
}

/** The three-tap RULE BREAK! flow. Tap 1 opens it; tap 2 offender; tap 3 rule = recorded. */
export function RuleBreakFlow({ view, client, onDone, startOpen = false }: { view: HostView; client: ShowClient; onDone?: () => void; startOpen?: boolean }) {
  const s = view.social;
  const { social, err } = useSocial(client);
  const [step, setStep] = useState<'closed' | 'who' | 'rule'>(startOpen ? 'who' : 'closed');
  const [who, setWho] = useState<string | null>(null);
  // Phase 4.1: who caught them (default: the Host himself) and, with a bounty on the offender, claim it or not.
  const [by, setBy] = useState<string>(HOST_ID);
  const [asBounty, setAsBounty] = useState(false);
  // 11 Dec: the Host never sees his own name as an offender on his own screens (as a contestant never sees hers).
  const people = view.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait }));
  const close = () => {
    setStep('closed');
    setWho(null);
    setBy(HOST_ID);
    setAsBounty(false);
    onDone?.();
  };
  const bountyOnWho = s.chaos?.bounty && s.chaos.bounty.targetId === who ? s.chaos.bounty : null;
  const record = (ruleId: string) => {
    void social(by === HOST_ID ? { type: 'ruleBreak', offenderId: who, ruleId, requestId: rid() } : { type: 'verbalReport', offenderId: who, ruleId, reporterId: by, bounty: asBounty && !!bountyOnWho, requestId: rid() });
    close();
  };
  if (step === 'closed') {
    return (
      <button className="chaos-rulebreak" data-testid="host-rule-break" disabled={!s.rules.length} onClick={() => setStep('who')}>
        🚨 RULE BREAK!{!s.rules.length && <small>No House Rules yet</small>}
      </button>
    );
  }
  return (
    <div className="chaos-flow" data-testid="host-rule-break-flow">
      <div className="chaos-flow-head">
        <b>{step === 'who' ? 'Who broke a rule?' : `${people.find((p) => p.id === who)?.name} broke…`}</b>
        <button className="btn btn-small btn-ghost" data-testid="host-rule-break-cancel" onClick={close}>Cancel</button>
      </div>
      {step === 'who' && <PersonRow people={people} testid={(p) => `host-rb-who-${p.name}`} onPick={(id) => { setWho(id); setStep('rule'); }} />}
      {step === 'rule' && who !== HOST_ID && (
        <div className="chaos-caught" data-testid="host-rb-caught">
          <span className="label">Caught by</span>
          <button className="chaos-caught-btn" aria-pressed={by === HOST_ID} data-testid="host-rb-by-host" onClick={() => { setBy(HOST_ID); setAsBounty(false); }}>🎤 Me</button>
          {view.contestants.filter((c) => c.id !== who).map((c) => (
            <button key={c.id} className="chaos-caught-btn" aria-pressed={by === c.id} data-testid={`host-rb-by-${c.name}`} style={by === c.id ? { background: colourById(c.colour).hex, color: colourById(c.colour).ink } : undefined} onClick={() => setBy(c.id)}>{c.name}</button>
          ))}
          {bountyOnWho && by !== HOST_ID && (
            <button className="chaos-caught-btn" aria-pressed={asBounty} data-testid="host-rb-bounty" onClick={() => setAsBounty(!asBounty)}>🎯 Bounty claim ({bountyOnWho.reward})</button>
          )}
        </div>
      )}
      {step === 'rule' && (
        <div className="chaos-rules">
          {[...s.rules, ...((s.chaos?.effects ?? []).some((e) => e.kind === 'silence' && e.endedAt === null && e.ids.includes(who ?? '')) ? [{ id: 'silence', title: 'SILENCE, PEASANT', text: 'Silenced (power): no unnecessary talking.' }] : [])].map((r, i) => (
            <button key={r.id} className="chaos-rule" data-testid={`host-rb-rule-${i + 1}`} onClick={() => record(r.id)}>
              <b>{r.title}</b>
              <span>{r.text}</span>
            </button>
          ))}
        </div>
      )}
      {err && <div className="error-text">{err}</div>}
    </div>
  );
}

export function HeadmasterFlow({ view, client, startOpen = false, onDone }: { view: HostView; client: ShowClient; startOpen?: boolean; onDone?: () => void }) {
  const { social } = useSocial(client);
  const [open, setOpenRaw] = useState(startOpen);
  const setOpen = (v: boolean) => {
    setOpenRaw(v);
    if (!v) onDone?.();
  };
  if (!open) return <button className="chaos-btn chaos-headmaster" data-testid="host-headmaster" onClick={() => setOpen(true)}>🔔 HEADMASTER</button>;
  return (
    <div className="chaos-flow" data-testid="host-headmaster-flow">
      <div className="chaos-flow-head"><b>Who was last?</b><button className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>Cancel</button></div>
      <PersonRow people={view.contestants} testid={(c) => `host-hm-${c.name}`} onPick={(id) => { void social({ type: 'headmaster', loserId: id, requestId: rid() }); setOpen(false); }} />
    </div>
  );
}

/** Phase 3: the Host's Bounty — one at a time; reward is championship points. */
function BountyControl({ view, client }: { view: HostView; client: ShowClient }) {
  const c = view.social.chaos;
  const { social, busy, err } = useSocial(client);
  const [who, setWho] = useState('');
  const [reward, setReward] = useState(20);
  const active = c?.bounty ?? null;
  return (
    <section className="chaos-section" data-testid="host-bounty">
      {active ? (
        <div className="chaos-recent-row">
          <span>Active on <b>{view.contestants.find((x) => x.id === active.targetId)?.name}</b> · {active.reward} pts</span>
          <button className="btn btn-small btn-ghost" data-testid="host-bounty-withdraw" disabled={busy} onClick={() => social({ type: 'withdrawBounty' })}>Withdraw</button>
        </div>
      ) : (
        <>
          <div className="chaos-row">
            {view.contestants.map((x) => (
              <button key={x.id} className="btn btn-small" aria-pressed={who === x.id} data-testid={`host-bounty-who-${x.name}`} style={who === x.id ? { background: colourById(x.colour).hex, color: colourById(x.colour).ink } : undefined} onClick={() => setWho(x.id)}>{x.name}</button>
            ))}
          </div>
          <div className="chaos-row">
            {[10, 20, 30, 50].map((n) => (
              <button key={n} className="btn btn-small" aria-pressed={reward === n} data-testid={`host-bounty-reward-${n}`} style={reward === n ? { background: 'var(--sunflower)' } : undefined} onClick={() => setReward(n)}>{n}</button>
            ))}
            <input className="field chaos-input" inputMode="numeric" style={{ maxWidth: 90 }} value={reward} onChange={(e) => setReward(Math.min(view.social.bountyMax, Number(e.target.value.replace(/[^0-9]/g, '')) || 0))} aria-label={`Custom reward (max ${view.social.bountyMax})`} />
          </div>
          <button className="btn btn-primary btn-block" data-testid="host-bounty-place" disabled={busy || !who || reward < 1} onClick={async () => { await social({ type: 'placeBounty', targetId: who, reward }); setWho(''); }}>
            Place bounty{who ? ` on ${view.contestants.find((x) => x.id === who)?.name}` : ''} · {reward} pts
          </button>
          <div style={{ fontSize: 12, opacity: 0.75 }}>Claim right: +{reward}. Claim wrong: −{Math.ceil(reward / 2)} (Bounty Blunder).</div>
        </>
      )}
      {err && <div className="error-text">{err}</div>}
    </section>
  );
}

/** Phase 3 (host only): who holds which powers, what's armed and running. Never shown to contestants. */
function PowersOverview({ view }: { view: HostView }) {
  const c = view.social.chaos;
  if (!c || (!c.tokens.length && !c.effects.length)) return null;
  const name = (id: string | null) => view.contestants.find((x) => x.id === id)?.name ?? '—';
  return (
    <section className="chaos-section" data-testid="host-powers">
      <div className="label">🎁 Powers (private)</div>
      {view.contestants.map((x) => {
        const mine = c.tokens.filter((t) => t.ownerId === x.id && t.usedAt === null);
        if (!mine.length) return null;
        return (
          <div key={x.id} style={{ fontSize: 14 }}>
            <b>{x.name}</b>: {mine.map((t) => `${POWERS[t.kind].emoji} ${POWERS[t.kind].name}${t.targetId ? ` → ${name(t.targetId)} (armed)` : ''}${t.privilegeId ? ' (writing a rule)' : ''}`).join(' · ')}
          </div>
        );
      })}
      {c.effects.filter((e) => e.endedAt === null).map((e) => (
        <div key={e.id} style={{ fontSize: 14 }}>{e.kind === 'partners' ? '⛓ Partners' : '🤫 Silenced'}: {e.ids.map(name).join(' + ')} · {Math.ceil(e.remainingMs / 60000)} min left</div>
      ))}
    </section>
  );
}

/** Phase 3: contestants' reports waiting for the Host's verdict — on the main desk, every screen size. */
export function CaseVerdicts({ view, client }: { view: HostView; client: ShowClient }) {
  const cases = (view.social.chaos?.cases ?? []).filter((k) => k.status === 'pending');
  const { social, busy, err } = useSocial(client);
  if (!cases.length) return null;
  const name = (id: string) => (id === HOST_ID ? 'you' : (view.contestants.find((x) => x.id === id)?.name ?? id));
  return (
    <section className="card stack desk-verdicts" data-testid="host-verdicts" style={{ margin: '8px 12px 0', border: '4px solid var(--tomato)' }}>
      {cases.map((k) => (
        <div key={k.id} className="stack" data-testid={`host-case-${k.id}`}>
          <div className="label" style={{ color: 'var(--tomato)' }}>🚨 {k.kind === 'bounty' ? `Bounty claim (${k.reward} pts)` : 'Rule break reported'}{k.channel === 'verbal' ? ' · called out in the room' : ' · from their phone'}{k.practice ? ' · 🧪 PRACTICE (nothing counts)' : ''}</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>
            {name(k.reporterId)} says <span style={{ textDecoration: 'underline' }}>{name(k.accusedId)}</span> broke “{k.ruleTitle}”
          </div>
          {/* Phase 3.3: contextual VAR on this exact report; the same Guilty / Not guilty decides it. */}
          {(() => {
            const o = view.social.overlays.find((x) => x.kind === 'accusation' && x.data.caseId === k.id);
            return o?.shownAt != null && !o.data.varAt ? (
              <button className="btn" data-testid="host-case-var" disabled={busy} style={{ background: '#1a1714', color: '#f7cd68' }} onClick={() => social({ type: 'caseVar', caseId: k.id })}>📹 Initiate VAR Check</button>
            ) : o?.data.varAt ? <div className="tag" data-testid="host-case-var-on">📹 VAR check on the TV — give your verdict</div> : null;
          })()}
          <div className="chaos-row">
            <button className="btn btn-xl" data-testid="host-verdict-guilty" disabled={busy} style={{ flex: 1, background: 'var(--tomato)', color: '#fff', minHeight: 64 }} onClick={() => social({ type: 'verdict', caseId: k.id, guilty: true })}>🔨 Guilty</button>
            <button className="btn btn-xl" data-testid="host-verdict-not-guilty" disabled={busy} style={{ flex: 1, minHeight: 64 }} onClick={() => social({ type: 'verdict', caseId: k.id, guilty: false })}>Not guilty</button>
          </div>
          <button className="btn btn-small btn-ghost" data-testid="host-case-dismiss" disabled={busy} title="Same incident already dealt with — closed with no reward and no penalty" onClick={() => social({ type: 'dismissCase', caseId: k.id })}>Duplicate — dismiss (no penalty)</button>
          <div style={{ fontSize: 13, opacity: 0.8 }}>{k.kind === 'bounty' ? `Guilty: +${k.reward} to ${name(k.reporterId)}. Not guilty: −${Math.ceil(k.reward / 2)}.` : `Guilty: offence + forfeit, +5 to ${name(k.reporterId)} (Certified Grass). Not guilty: −5 to ${name(k.reporterId)}.`}</div>
        </div>
      ))}
      {err && <div className="error-text">{err}</div>}
    </section>
  );
}

function Takeovers({ view, client }: { view: HostView; client: ShowClient }) {
  const s = view.social;
  const { social, busy, err } = useSocial(client);
  const [text, setText] = useState('');
  const [newsPerson, setNewsPerson] = useState('');
  const front = s.overlays[0];
  const on = front?.shownAt != null ? front : null;
  const queued = s.overlays.filter((o) => o.shownAt == null);
  const o = (kind: string, extra: Record<string, unknown> = {}) => social({ type: 'overlay', kind, ...extra });
  return (
    <section className="chaos-section">
      <div className="label">TV takeovers {s.safe ? '' : '· ⏳ live moment — they’ll wait'}</div>
      {on && (
        <div className="chaos-on" data-testid="host-overlay-on">
          <span>📺 On TV: <b>{OVERLAY_NAMES[on.kind] ?? on.kind}</b></span>
          {on.kind === 'var' && !on.data.decision && (
            <>
              <button className="btn btn-small btn-incorrect" data-testid="host-var-stands" disabled={busy} onClick={() => social({ type: 'varDecision', overlayId: on.id, decision: 'stands' })}>Stands</button>
              <button className="btn btn-small btn-correct" data-testid="host-var-overturned" disabled={busy} onClick={() => social({ type: 'varDecision', overlayId: on.id, decision: 'overturned' })}>Overturned</button>
              <button className="btn btn-small btn-ghost" data-testid="host-var-cancel" disabled={busy} onClick={() => social({ type: 'varDecision', overlayId: on.id, decision: 'cancel' })}>Cancel</button>
            </>
          )}
          {on.kind === 'leaderboard' && !on.data.skipped && <button className="btn btn-small" data-testid="host-skip-animation" disabled={busy} onClick={() => social({ type: 'skipAnimation', overlayId: on.id })}>Skip animation</button>}
          {on.kind !== 'pause' && on.kind !== 'intermission' && <button className="btn btn-small" data-testid="host-overlay-dismiss" disabled={busy} onClick={() => social({ type: 'dismissOverlay', overlayId: on.id })}>{on.autoMs ? 'Dismiss' : 'Resume ▶'}</button>}
          {on.kind === 'intermission' && <IntermissionReason client={client} current={(on.data.reason as string | null) ?? ''} />}
        </div>
      )}
      {queued.length > 0 && <div style={{ fontSize: 13, fontWeight: 700 }} data-testid="host-overlay-queue">Waiting for a safe moment: {queued.map((q) => OVERLAY_NAMES[q.kind] ?? q.kind).join(', ')}</div>}
      <div className="chaos-grid3">
        <button className="chaos-btn" data-testid="host-shot-time" disabled={busy} onClick={() => o('shotTime')}>🥂 Shot time</button>
        <button className="chaos-btn" data-testid="host-var" disabled={busy} onClick={() => o('var')}>📹 VAR check</button>
        <button className="chaos-btn" data-testid="host-show-rules" disabled={busy} onClick={() => o('houseRules')}>📜 Show rules</button>
        <button className="chaos-btn" data-testid="host-leaderboard" disabled={busy} onClick={() => o('leaderboard')}>🏆 Extra leaderboard <small>shown {s.leaderboardReveals}</small></button>
        <button className="chaos-btn" data-testid="host-technical" disabled={busy} onClick={() => o('technical')}>📺 Tech difficulties</button>
        {s.paused ? (
          <button className="chaos-btn chaos-resume" data-testid="host-resume" disabled={busy} onClick={() => social({ type: 'resume' })}>▶ Resume</button>
        ) : (
          <>
            <button className="chaos-btn" data-testid="host-pause" disabled={busy || !s.safe} onClick={() => social({ type: 'pause' })}>⏸ Pause</button>
            <button className="chaos-btn" data-testid="host-intermission" disabled={busy || !s.safe} onClick={() => social({ type: 'pause', intermission: true, reason: text.trim() || null })}>☕ Intermission{text.trim() ? ' (with reason)' : ''}</button>
          </>
        )}
      </div>
      <div className="chaos-message">
        <input className="field" placeholder="Message / headline for the TV…" value={text} maxLength={160} onChange={(e) => setText(e.target.value)} data-testid="host-message-text" />
        <select className="field chaos-input" value={newsPerson} onChange={(e) => setNewsPerson(e.target.value)} data-testid="host-news-portrait" style={{ maxWidth: 150 }}>
          <option value="">No photo</option>
          {view.contestants.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value={HOST_ID}>{s.hostName}</option>
        </select>
        <button className="btn btn-small" data-testid="host-breaking-news" disabled={busy || !text.trim()} onClick={() => { void o('breakingNews', { text, portraitId: newsPerson || null }); setText(''); }}>📰 Go live</button>
        <button className="btn btn-small" data-testid="host-tv-message" disabled={busy || !text.trim()} onClick={() => { void o('tvMessage', { text }); setText(''); }}>💬 TV message</button>
      </div>
      {!s.safe && !s.paused && <div style={{ fontSize: 12 }}>Pause/intermission unlock once nothing is live (no running clock, open question or music).</div>}
      {err && <div className="error-text">{err}</div>}
    </section>
  );
}

function Soundboard({ view, client }: { view: HostView; client: ShowClient }) {
  const { social } = useSocial(client);
  const a = view.social.audio;
  return (
    <section className="chaos-section">
      <div className="label">Soundboard & audio (TV only)</div>
      <div className="chaos-grid3">
        {SOUNDBOARD.map((cue) => (
          <button key={cue} className="chaos-sound" data-testid={`host-sfx-${cue}`} onClick={() => social({ type: 'sfx', cue })}>{LABELS[cue]}</button>
        ))}
      </div>
      <div className="chaos-audio">
        <label>🔈 Master <input type="range" min={0} max={100} value={Math.round((a.master ?? 0.9) * 100)} onChange={(e) => social({ type: 'audio', master: Number(e.target.value) / 100 })} data-testid="host-master-volume" /></label>
        <label>🎵 Music <input type="range" min={0} max={100} value={Math.round(a.music * 100)} onChange={(e) => social({ type: 'audio', music: Number(e.target.value) / 100 })} data-testid="host-music-volume" /></label>
        <label>🔊 SFX <input type="range" min={0} max={100} value={Math.round(a.sfx * 100)} onChange={(e) => social({ type: 'audio', sfx: Number(e.target.value) / 100 })} data-testid="host-sfx-volume" /></label>
        <div className="chaos-row">
          <button className="btn btn-small" data-testid="host-mute" onClick={() => social({ type: 'audio', muted: !a.muted })}>{a.muted ? '🔇 Unmute TV' : '🔇 Mute TV'}</button>
          <button className="btn btn-small btn-incorrect" data-testid="host-stop-audio" onClick={() => social({ type: 'stopAudio' })}>⏹ Stop all audio</button>
        </div>
      </div>
    </section>
  );
}

function Proposal({ p, view, client }: { p: RulePrivilege; view: HostView; client: ShowClient }) {
  const s = view.social;
  const { social, busy, err } = useSocial(client);
  const [title, setTitle] = useState(p.proposal?.title ?? '');
  const [text, setText] = useState(p.proposal?.text ?? '');
  const [replace, setReplace] = useState<string>(p.proposal?.replaceRuleId ?? '');
  const [note, setNote] = useState('');
  const full = s.rules.length >= s.maxRules;
  return (
    <div className="chaos-proposal" data-testid={`host-proposal-${p.holderName}`} data-status={p.status}>
      <div><b>{p.holderName}</b> · {p.gameTitle} · <i>{p.status}</i></div>
      {p.status === 'submitted' && p.proposal ? (
        <>
          <input className="field chaos-input" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="host-proposal-title" />
          <textarea className="field chaos-input" rows={2} value={text} onChange={(e) => setText(e.target.value)} data-testid="host-proposal-text" />
          {full && (
            <select className="field chaos-input" value={replace} onChange={(e) => setReplace(e.target.value)} data-testid="host-proposal-replace">
              <option value="">Replace which rule?</option>
              {s.rules.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          )}
          <div className="chaos-row">
            <button className="btn btn-small btn-correct" data-testid="host-approve-rule" disabled={busy || (full && !replace)} onClick={() => social({ type: 'approveRule', privilegeId: p.id, title, text, replaceRuleId: replace || null })}>Approve & announce</button>
            <button className="btn btn-small btn-incorrect" data-testid="host-reject-rule" disabled={busy} onClick={() => social({ type: 'rejectRule', privilegeId: p.id })}>Reject</button>
          </div>
          <div className="chaos-row">
            <input className="field chaos-input" placeholder="Note for a rewrite (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn btn-small" data-testid="host-revise-rule" disabled={busy} onClick={() => social({ type: 'reviseRule', privilegeId: p.id, note })}>Ask to revise</button>
          </div>
        </>
      ) : p.holderKind === 'guest' && (p.status === 'open' || p.status === 'revise') ? (
        <GuestRuleForm p={p} view={view} client={client} />
      ) : (
        <div style={{ fontSize: 13 }}>{p.status === 'open' ? 'Waiting for them to write it (they can write it at any interlude).' : p.status === 'revise' ? 'Sent back for a rewrite.' : ''}</div>
      )}
      {(p.status === 'open' || p.status === 'revise' || p.status === 'submitted') && (
        <button className="btn btn-small btn-ghost" disabled={busy} onClick={() => social({ type: 'declineRule', privilegeId: p.id })}>Mark declined</button>
      )}
      {err && <div className="error-text">{err}</div>}
    </div>
  );
}

function GuestRuleForm({ p, view, client }: { p: RulePrivilege; view: HostView; client: ShowClient }) {
  const s = view.social;
  const { social, busy } = useSocial(client);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [replace, setReplace] = useState('');
  const full = s.rules.length >= s.maxRules;
  return (
    <>
      <div style={{ fontSize: 13 }}>Guest rule — write it here.</div>
      <input className="field chaos-input" placeholder="Rule name" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="host-guest-rule-title" />
      <textarea className="field chaos-input" rows={2} placeholder="The rule" value={text} onChange={(e) => setText(e.target.value)} data-testid="host-guest-rule-text" />
      {full && (
        <select className="field chaos-input" value={replace} onChange={(e) => setReplace(e.target.value)}>
          <option value="">Replace which rule?</option>
          {s.rules.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      )}
      <button className="btn btn-small" data-testid="host-guest-rule-submit" disabled={busy || !title.trim() || !text.trim() || (full && !replace)} onClick={() => social({ type: 'submitForGuest', privilegeId: p.id, title, text, replaceRuleId: replace || null })}>Submit</button>
    </>
  );
}

function RulesManager({ view, client }: { view: HostView; client: ShowClient }) {
  const s = view.social;
  const { social, busy } = useSocial(client);
  const pending = s.privileges.filter((p) => p.status === 'open' || p.status === 'submitted' || p.status === 'revise');
  return (
    <section className="chaos-section" data-testid="host-rules-manager">
      <div className="label">House Rules · {s.rules.length}/{s.maxRules} active</div>
      {s.rules.map((r) => (
        <div key={r.id} className="chaos-recent-row">
          <span><b>{r.title}</b> · {r.authorName}</span>
          <button className="btn btn-small btn-ghost" data-testid="host-repeal" disabled={busy} onClick={() => social({ type: 'repealRule', ruleId: r.id })}>Repeal</button>
        </div>
      ))}
      {pending.length > 0 && <div style={{ fontSize: 13, fontWeight: 700 }}>📜 {pending.length} rule proposal{pending.length > 1 ? 's' : ''} waiting — on the main desk.</div>}
    </section>
  );
}

/** House Rule proposals on the main desk (every screen size): approve / edit / reject / ask to revise, or decline. */
export function RuleProposals({ view, client }: { view: HostView; client: ShowClient }) {
  const pending = view.social.privileges.filter((p) => p.status === 'open' || p.status === 'submitted' || p.status === 'revise');
  if (!pending.length) return null;
  return (
    <section className="card stack desk-proposals" data-testid="host-rule-proposals" style={{ margin: '8px 12px 0' }}>
      <div className="label">📜 House Rule {pending.some((p) => p.status === 'submitted') ? '— approve, edit or reject' : 'privilege'}</div>
      {pending.map((p) => <Proposal key={`${p.id}-${p.status}`} p={p} view={view} client={client} />)}
    </section>
  );
}

function Stats({ view }: { view: HostView }) {
  const s = view.social;
  const people = [...view.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour })), { id: HOST_ID, name: s.hostName, colour: HOST_COLOUR.id }];
  return (
    <section className="chaos-section" data-testid="host-private-stats">
      <div className="label">Private · championship & offences</div>
      <table className="scores">
        <tbody>
          {people.map((p) => (
            <tr key={p.id}>
              <td>{dot(p.colour)} {p.name}</td>
              <td data-testid={`stat-score-${p.name}`}>{p.id === HOST_ID ? '—' : (view.totals[p.id] ?? 0)}</td>
              <td title="Rule breaks">🚨 {s.incidents.filter((i) => !i.voided && i.offenderId === p.id).length}</td>
              <td title="Detentions">🔔 {s.headmaster.filter((h) => !h.voided && h.loserId === p.id).length}</td>
              <td title="Immunity" data-testid={`stat-immunity-${p.name}`}>🛡 {p.id === HOST_ID ? '—' : `${s.immunity[p.id]?.balance ?? 0}/${s.immunity[p.id]?.earned ?? 0}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {s.rounds.length > 0 && <div style={{ fontSize: 13, marginTop: 6 }}>Round winners: {s.rounds.map((r) => `${r.title}: ${r.winners.map((id) => r.scores.find((x) => x.id === id)?.name).join(' & ') || '—'}`).join(' · ')}</div>}
      {s.designations.length > 0 && <div style={{ fontSize: 12, marginTop: 4 }}>Immunity rewards: {s.designations.map((d) => d.label ?? d.match).join(' · ')}</div>}
      <SecretDossiers view={view} />
    </section>
  );
}

/** Phase 3.3 (host only): every contestant's four secret missions, statuses and secret points. Collapsed by default. */
function SecretDossiers({ view }: { view: HostView }) {
  const [open, setOpen] = useState(false);
  const m = view.social.missions;
  if (!m || !view.secret) return null;
  const st = view.secret.stats as { completed: number; exposed: number; deniedClaims: number; failedExposures: number; varContextual: number; varStandalone: number };
  return (
    <div style={{ marginTop: 8 }} data-testid="host-dossiers">
      <button className="btn btn-small" data-testid="host-dossiers-toggle" onClick={() => setOpen(!open)}>🤫 Secret missions {open ? '▴' : '▾'}</button>
      {open && (
        <div className="stack" style={{ marginTop: 6, fontSize: 13 }}>
          {view.contestants.map((c) => (
            <div key={c.id}>
              <b>{c.name}</b> · secret {view.secret.secretTotals[c.id] ?? 0}
              <ul style={{ margin: '2px 0', paddingLeft: 18 }}>
                {(m.assigned[c.id] ?? []).map((id) => {
                  const d = view.secret.defs.find((x) => x.id === id);
                  const r = m.records[id];
                  return <li key={id}>{d?.title} ({d?.points}) — <i>{r?.status}{r?.exposedBy ? ` by ${view.contestants.find((x) => x.id === r.exposedBy)?.name}` : ''}</i></li>;
                })}
              </ul>
            </div>
          ))}
          <div>Completed {st.completed} · exposed {st.exposed} · denied claims {st.deniedClaims} · failed meetings {st.failedExposures} · VAR: {st.varContextual} contextual / {st.varStandalone} standalone</div>
        </div>
      )}
    </div>
  );
}

function IntermissionReason({ client, current }: { client: ShowClient; current: string }) {
  const { social, busy } = useSocial(client);
  const [v, setV] = useState(current);
  return (
    <div className="chaos-row" style={{ width: '100%' }}>
      <input className="field chaos-input" placeholder="Reason (optional)" value={v} maxLength={100} onChange={(e) => setV(e.target.value)} data-testid="host-intermission-reason" />
      <button className="btn btn-small" disabled={busy} onClick={() => social({ type: 'intermissionReason', reason: v })}>Update</button>
    </div>
  );
}

const PRESETS = [1, 5, 10, 20];
/** Quick reasons for manual points (producer, 11 Dec): short label → the full reason shown on the TV. */
const AWARD_REASONS: [string, string][] = [['Generosity', 'Host’s generosity'], ['Performance', 'Exceptional performance'], ['Entertainment', 'Outstanding entertainment'], ['Initiative', 'Showing initiative'], ['Sportsmanship', 'Good sportsmanship']];
const DEDUCT_REASONS: [string, string][] = [['Attitude', 'Excessive attitude'], ['Conduct', 'Unsportsmanlike conduct'], ['Time wasting', 'Wasting the host’s time'], ['Disrespect', 'Disrespecting the host'], ['Dickhead', 'Being a dickhead']];

const CARD_REASONS = ['Questioning the Supreme Authority', 'Excessive attitude', 'Disrespecting the host', 'Unnecessary commentary', 'Bringing the game into disrepute'];

/**
 * The Host's Disciplinary Powers: card → contestant → (optional) reason → issue. No House Rule, report or VAR
 * needed. It goes on the TV at the next safe moment; the contestant picks the penalty on their phone.
 */
function DisciplinaryCards({ view, client }: { view: HostView; client: ShowClient }) {
  const s = view.social;
  const { social, busy, err } = useSocial(client);
  const [colour, setColour] = useState<CardColour>('yellow');
  const [who, setWho] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [undo, setUndo] = useState<string | null>(null);
  const nameOf = (id: string) => view.contestants.find((c) => c.id === id)?.name ?? id;
  const cards = (s.cards ?? []).filter((k) => !k.voided).slice(-4).reverse();
  const open = s.cardsOpen;
  return (
    <section className="chaos-section" data-testid="host-cards" style={{ border: '4px solid #1a1714', background: colour === 'red' ? '#ffe3e0' : '#fff6cc' }}>
      <div className="label">🟨🟥 Disciplinary cards · your decision is final</div>
      {!open && <div className="note" data-testid="host-cards-closed">Cards can be shown once Game 01 starts.</div>}
      <div className="chaos-row">
        {(['yellow', 'red'] as const).map((c) => (
          <button key={c} className="btn" aria-pressed={colour === c} data-testid={`host-card-${c}`} style={{ flex: 1, minHeight: 64, fontSize: 22, fontWeight: 900, background: c === 'red' ? '#e23b2e' : '#ffd23f', color: c === 'red' ? '#fff' : '#1a1714', outline: colour === c ? '5px solid #1a1714' : undefined, opacity: colour === c ? 1 : 0.55 }} onClick={() => setColour(c)}>
            {c === 'red' ? '🟥 RED' : '🟨 YELLOW'}
          </button>
        ))}
      </div>
      <div className="chaos-grid">
        {view.contestants.map((c) => (
          <button key={c.id} className="chaos-person" aria-pressed={who === c.id} data-testid={`host-card-to-${c.name}`} style={{ background: colourById(c.colour).hex, color: colourById(c.colour).ink, outline: who === c.id ? '4px solid #1a1714' : undefined }} onClick={() => setWho(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      <input className="field chaos-input" placeholder="Offence (optional — default: No explanation required.)" maxLength={90} value={reason} onChange={(e) => setReason(e.target.value)} data-testid="host-card-reason" />
      <div className="chaos-row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {CARD_REASONS.map((r) => (
          <button key={r} className="btn btn-small btn-ghost" onClick={() => setReason(r)}>{r}</button>
        ))}
      </div>
      <button
        className="btn btn-primary btn-block btn-xl"
        data-testid="host-card-issue"
        disabled={busy || !who || !open}
        style={{ background: colour === 'red' ? '#e23b2e' : '#ffd23f', color: colour === 'red' ? '#fff' : '#1a1714' }}
        onClick={async () => {
          const ok = await social({ type: 'issueCard', colour, contestantId: who, reason, requestId: rid() });
          if (ok) {
            setReason('');
            setWho(null);
          }
        }}
      >
        Show {who ? nameOf(who) : '…'} a {colour === 'red' ? 'RED' : 'YELLOW'} card
      </button>
      <div className="note">Their choice: {CARD_OPTIONS[colour].map((o) => o.label).join(' · ')}</div>
      {cards.map((k) => {
        const queued = k.shownAt === null;
        const status = queued ? 'waiting for a safe moment' : k.choice ? `chose ${CARD_OPTIONS[k.colour].find((o) => o.id === k.choice)?.label}${k.choiceBy === 'host' ? ' (you, for them)' : ''}` : 'choosing on their phone…';
        return (
          <div key={k.id} className="chaos-recent-row" data-testid={`host-card-row-${nameOf(k.contestantId)}`} data-card={k.id} data-status={queued ? 'queued' : k.choice ? 'chosen' : 'choosing'}>
            <span>
              {k.colour === 'red' ? '🟥' : '🟨'} <b>{nameOf(k.contestantId)}</b> · {k.reason} · <i>{status}</i>
            </span>
            <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {!queued && !k.choice && CARD_OPTIONS[k.colour].map((o) => (
                <button key={o.id} className="btn btn-small" data-testid={`host-card-choose-${o.id}`} disabled={busy} title="Backup: their phone can't choose" onClick={() => social({ type: 'cardPenalty', cardId: k.id, choice: o.id })}>{o.label}</button>
              ))}
              {undo === k.id ? (
                <button className="btn btn-small" data-testid="host-card-void-confirm" disabled={busy} style={{ background: '#e23b2e', color: '#fff' }} onClick={async () => { await social({ type: 'voidCard', cardId: k.id }); setUndo(null); }}>Withdraw it?</button>
              ) : (
                <button className="btn btn-small btn-ghost" data-testid="host-card-void" disabled={busy} title="Shown by mistake: removes its points and cancels its shots" onClick={() => setUndo(k.id)}>✕</button>
              )}
            </span>
          </div>
        );
      })}
      {err && <div className="error-text">{err}</div>}
    </section>
  );
}

/** Discretionary points (Phase 2 §9.1): championship only. Reverse by applying the opposite amount. */
export function PointsAdjust({ view, client, onDone }: { view: HostView; client: ShowClient; onDone?: () => void }) {
  const { social, busy, err } = useSocial(client);
  const [who, setWho] = useState<string | null>(null);
  const [amount, setAmount] = useState<number>(5);
  const [custom, setCustom] = useState('');
  const [reason, setReason] = useState('');
  const value = custom.trim() ? Number(custom) : amount;
  const valid = Number.isInteger(value) && value !== 0;
  return (
    <section className="chaos-section" data-testid="host-points">
      <div className="label">Points · host’s discretion (overall championship only)</div>
      <PersonRow people={view.contestants} selected={who} testid={(c) => `host-adjust-${c.name}`} onPick={setWho} />
      <div className="chaos-row" style={{ flexWrap: 'wrap' }}>
        {PRESETS.flatMap((n) => [n, -n]).sort((a, b) => b - a).map((n) => (
          <button key={n} className={`btn btn-small ${n > 0 ? 'btn-correct' : 'btn-incorrect'}`} aria-pressed={!custom && amount === n} data-testid={`host-adjust-${n}`} style={{ outline: !custom && amount === n ? '3px solid #1a1714' : undefined }} onClick={() => { setAmount(n); setCustom(''); }}>
            {n > 0 ? `+${n}` : `−${-n}`}
          </button>
        ))}
        <input className="field chaos-input" inputMode="numeric" placeholder="±custom" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^0-9-]/g, ''))} style={{ maxWidth: 100 }} data-testid="host-adjust-custom" />
      </div>
      {/* 11 Dec: quick reasons that follow the sign — awards or deductions — filling the editable reason. */}
      <ReasonPicker options={valid && value < 0 ? DEDUCT_REASONS : AWARD_REASONS} value={reason} onChange={setReason} maxLength={80} placeholder="Reason (default: Because the host said so)" testid="host-adjust-reason" />
      <button className="btn btn-primary btn-block" data-testid="host-adjust-apply" disabled={busy || !who || !valid} onClick={async () => { const ok = await social({ type: 'adjustPoints', contestantId: who, amount: value, reason, requestId: rid() }); setReason(''); setCustom(''); if (ok) onDone?.(); }}>
        Apply {valid ? (value > 0 ? `+${value}` : `−${-value}`) : ''} {who ? `to ${view.contestants.find((c) => c.id === who)?.name}` : ''}
      </button>
      {err && <div className="error-text">{err}</div>}
    </section>
  );
}

/** A standalone VAR check on the TV waits for Stands / Overturned — those buttons live in the takeovers section. */
const varPending = (view: HostView) => {
  const o = view.social.overlays[0];
  return !!o && o.shownAt != null && o.kind === 'var' && !o.data.decision;
};

/** What the collapsed TV takeovers header shows: what's on the TV and what is waiting for a safe moment. */
function takeoverBadge(view: HostView): string | undefined {
  const s = view.social;
  const on = s.overlays[0]?.shownAt != null;
  const queued = s.overlays.filter((o) => o.shownAt == null).length;
  if (!on && !queued) return undefined;
  return [on ? 'on TV' : '', queued ? `${queued} waiting` : ''].filter(Boolean).join(' · ');
}

/** The whole panel (iPad side column, or the phone sheet). */
export function ChaosPanel({ view, client, compact = false }: { view: HostView; client: ShowClient; compact?: boolean }) {
  return (
    <div className="chaos" data-testid="host-chaos">
      {!compact && <RuleBreakFlow view={view} client={client} />}
      <HeadmasterFlow view={view} client={client} />
      {/* Host experience amendment (10 Dec): forfeits live in ONE place now — the Forfeits section at the top of the
          desk (shots owed, their reasons, and the completed history). Less-used admin folds away (remembered). */}
      <Fold id="takeovers" title="📺 TV takeovers" defaultOpen={false} badge={takeoverBadge(view)} attention={!!takeoverBadge(view)} forceOpen={varPending(view)} testid="host-fold-takeovers">
        <Takeovers view={view} client={client} />
      </Fold>
      <Fold id="bounty" title="🎯 Host’s Bounty" defaultOpen badge={view.social.chaos?.bounty ? `${view.social.chaos.bounty.reward} pts on ${view.contestants.find((c) => c.id === view.social.chaos?.bounty?.targetId)?.name ?? '…'}` : undefined} testid="host-fold-bounty">
        <BountyControl view={view} client={client} />
      </Fold>
      <RulesManager view={view} client={client} />
      <DisciplinaryCards view={view} client={client} />
      <PointsAdjust view={view} client={client} />
      <Soundboard view={view} client={client} />
      <PowersOverview view={view} />
      <Stats view={view} />
    </div>
  );
}
