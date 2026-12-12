import { useState, type ReactNode } from 'react';
import type { SpecHostView } from '../../../engine/games/specialistRound/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { ActionBar, useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';
import { mmss } from './SpecTv';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

/**
 * Game 07 host: built for rapid fire. During a turn the question and answer
 * sit at the top, and three large fixed buttons (Correct / Incorrect / Pass)
 * sit at the bottom — no scrolling, no confirmation, no animation between
 * questions. Each tap carries the question index so double taps can't skip.
 */
export function SpecHost({ view, client, children, undo }: Props) {
  const g = view.game as SpecHostView;
  const act = useAction(client);
  const now = useServerNow(client, 500);
  if (!g) return null;
  const game = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action });
  const p = g.chair;
  const t = g.turn;
  const name = (pid: string) => view.contestants.find((c) => c.id === pid)?.name ?? pid;
  const dot = (pid: string) => <span className="dot" style={{ background: colourById(view.contestants.find((c) => c.id === pid)?.colour).hex }} />;
  const hc = g.hostChallenge;

  if (g.leaderboard) {
    return (
      <Shell err={act.err} undo={undo} more={children} actions={
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>ROUND COMPLETE ▶</button>
      }>
        <section className="card stack">
          <h2 className="display" style={{ margin: 0, fontSize: 30 }}>Final Specialist results are on the TV</h2>
          {g.leaderboard.map((r) => (
            <div key={r.pid} className="host-status"><span className="name">{r.rank}. {r.name}</span><span className="answer">{r.score} = {r.performance} {signed(r.predictions)} predictions{r.hostBonus ? ` +${r.hostBonus} beat the Host` : ''}</span></div>
          ))}
        </section>
      </Shell>
    );
  }

  // ---- between turns: the wheel, the surprise, the Host Challenge results
  if (!p || !t) {
    const standings = (
      <section className="card stack" data-testid="host-spec-standings">
        <div className="label">Specialist Subjects so far (answers · predictions · beat the Host)</div>
        {g.standings.map((r) => (
          <div key={r.pid} className="host-status">
            <span className="name">{dot(r.pid)} {r.name}</span>
            <span className="answer" style={{ fontSize: 15 }}>{r.subject}{r.done ? ` · ${r.performance} ${signed(r.predictions)}${r.hostBonus ? ` +${r.hostBonus}` : ''} = ${r.total}` : ' · to play'}</span>
          </div>
        ))}
      </section>
    );
    if (!g.allDone) {
      const last = g.remaining.length === 1;
      return (
        <Shell err={act.err} undo={undo} more={children} actions={
          <button className="btn btn-primary btn-block btn-xl" data-testid="host-spec-spin" disabled={act.busy} onClick={() => game({ type: 'spin' })}>
            {last ? `Bring in ${name(g.remaining[0])} — last but not least ▶` : '🎡 Spin the wheel ▶'}
          </button>
        }>
          <section className="stack" data-testid="host-spec-select">
            <div className="label">{last ? 'One left — no spin needed' : `The wheel picks who’s next (${g.remaining.length} left)`}</div>
            {standings}
            {g.canAssign && <AssignSubjects g={g} onAssign={(pid, bankId) => game({ type: 'assign', pid, bankId })} busy={act.busy} />}
          </section>
        </Shell>
      );
    }
    if (!hc && !g.hostSkipped) {
      return (
        <Shell err={act.err} undo={undo} more={children} actions={
          <button className="btn btn-primary btn-block btn-xl" data-testid="host-spec-surprise" disabled={act.busy || !g.hostBank.ready} onClick={() => game({ type: 'revealSurprise' })}>🎭 Reveal the surprise: the Host Challenge ▶</button>
        }>
          <section className="stack" data-testid="host-spec-apparent-end">
            <div className="host-status" style={{ background: 'var(--sunflower)' }}>The TV shows “That’s a wrap…” — let them think it’s over. No winner is declared yet.</div>
            {!g.hostBank.ready && <div className="error-text" data-testid="host-spec-no-bank">The private Arsenal bank isn’t imported. Import it (Scores, devices &amp; recovery → Private Arsenal bank) or skip the Host Challenge.</div>}
            {g.hostBank.ready && <div style={{ fontSize: 14, fontWeight: 700 }} data-testid="host-spec-bank-status">{g.hostBank.dummy ? 'Rehearsal: the Host Challenge uses DUMMY questions.' : `Arsenal bank ready (${g.hostBank.count} questions) — you never see them.`}</div>}
            {standings}
            <SkipHostChallenge busy={act.busy} onSkip={() => game({ type: 'skipHostChallenge' })} />
          </section>
        </Shell>
      );
    }
    if (hc && !hc.started && !hc.done) {
      return (
        <Shell err={act.err} undo={undo} more={children} actions={
          <button className="btn btn-go btn-block btn-xl" data-testid="host-spec-start-host" disabled={act.busy} onClick={() => game({ type: 'startHostChallenge' })}>Into the chair: your Arsenal round ▶</button>
        }>
          <section className="stack" data-testid="host-spec-host-challenge">
            <div className="host-status" style={{ background: 'var(--sunflower)' }}>The surprise and the Host Challenge rules are on the TV. When you’re ready, take the chair — {hc.questionmaster?.name ?? 'your questionmaster'} runs your round from their phone.</div>
            <Questionmaster g={g} view={view} busy={act.busy} onSet={(pid) => game({ type: 'setQuestionmaster', pid })} />
            <SkipHostChallenge busy={act.busy} onSkip={() => game({ type: 'skipHostChallenge' })} />
          </section>
        </Shell>
      );
    }
    if (hc?.done && !hc.results) {
      return (
        <Shell err={act.err} undo={undo} more={children} actions={
          <button className="btn btn-primary btn-block btn-xl" data-testid="host-spec-bth-reveal" disabled={act.busy} onClick={() => game({ type: 'revealHostResults' })}>Reveal who beat the Host ▶</button>
        }>
          <section className="card stack">
            <div className="label">Your benchmark</div>
            <div className="display" style={{ fontSize: 34 }} data-testid="host-spec-host-score">{hc.summary?.points ?? 0} pts · {hc.summary?.correct ?? 0} correct</div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Each contestant whose answers-and-bonuses score beats yours gets +{hc.beatHostPoints}. Ties don’t.</div>
          </section>
          {standings}
        </Shell>
      );
    }
    return (
      <Shell err={act.err} undo={undo} more={children} actions={
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-spec-leaderboard" disabled={act.busy} onClick={() => game({ type: 'showLeaderboard' })}>Final Specialist results ▶</button>
      }>
        {g.hostSkipped && <div className="host-status">Host Challenge skipped.</div>}
        {standings}
      </Shell>
    );
  }

  // ---- the Host's own turn: he is ANSWERING — no question, no answer on this desk, ever
  if (p.guest) return <HostOwnTurn g={g} view={view} client={client} act={act} undo={undo} more={children} game={game} />;

  // ---- preview: subject reveal → predictions → reveal → start the clock
  if (t.status === 'preview') {
    const P = g.predictions;
    const spinning = !!g.spin && g.spin.pick === p.id && now < g.spin.landAt;
    const revealed = P?.revealAt != null;
    const canStart = !P || (revealed && (P.revealEndsAt ?? 0) <= now);
    return (
      <Shell err={act.err} undo={undo} more={children} actions={
        !P || revealed ? (
          <button className="btn btn-go btn-block btn-xl" data-testid="host-spec-start" disabled={act.busy} onClick={() => game({ type: 'startTurn', pid: p.id })}>
            {canStart ? `Start ${p.name}'s 2 minutes ▶` : `Start ${p.name}'s 2 minutes ▶ (let the calls land)`}
          </button>
        ) : (
          <button className="btn btn-primary btn-block btn-xl" data-testid="host-spec-pred-reveal" disabled={act.busy || !P.allLocked} onClick={() => game({ type: 'revealPredictions', pid: p.id })}>
            {P.allLocked ? 'Reveal the predictions ▶' : 'Waiting for both predictions…'}
          </button>
        )
      }>
        <TurnHead g={g} name={p.name} subject={p.subject} guest={false} />
        {spinning && <div className="host-status" data-testid="host-spec-spinning">🎡 The wheel is spinning…</div>}
        {P && (
          <section className="card stack" data-testid="host-spec-predictions">
            <div className="label">Predictions — {g.stakes.threshold}+ correct? Back Your Boy / Calling Bullshit · right {signed(g.stakes.correct)} · wrong {signed(g.stakes.wrong)}</div>
            {P.predictors.map((pid) => (
              <PredictRow key={pid} name={name(pid)} dot={dot(pid)} locked={P.locked[pid]} busy={act.busy || revealed} onSettle={(pick) => game({ type: 'adminPredict', target: p.id, pid, pick })} />
            ))}
            {revealed && <div style={{ fontSize: 14, fontWeight: 700 }}>Calls revealed on the TV — enjoy it, then start the clock.</div>}
          </section>
        )}
        <QuestionCard label="First question (preview)" g={g} />
      </Shell>
    );
  }

  // ---- results
  if (t.status === 'done') {
    const s = t.summary;
    return (
      <Shell err={act.err} undo={undo} more={children} actions={
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-spec-next" disabled={act.busy} onClick={() => game({ type: 'nextParticipant', pid: p.id })}>
          {g.remaining.length ? 'Back to the wheel ▶' : 'Continue ▶'}
        </button>
      }>
        <TurnHead g={g} name={p.name} subject={p.subject} guest={false} />
        <section className="card stack" data-testid="host-spec-results">
          <div className="display" style={{ fontSize: 32 }}>{s.title}</div>
          <div style={{ fontWeight: 700 }}>
            {s.correct} correct · {s.incorrect} incorrect · {s.passed} passed · {s.resolved}/{t.total} resolved · {s.accuracy === null ? 'no answers' : `${s.accuracy}% accuracy`}
          </div>
          <div>{t.endReason === 'time' ? "Time's up" : `All ${t.total} answered`}{s.achievements.length ? ` · ★ ${s.achievements.join(', ')}` : ''}</div>
          <div style={{ fontWeight: 800 }} data-testid="host-spec-points">{s.points} pts = {s.base}{s.milestones.map((m) => ` + ${m.bonus}`).join('')}{s.perfectBonus ? ` + ${s.perfectBonus} perfect` : ''}</div>
          {t.predictionResults?.map((r) => (
            <div key={r.pid} data-testid={`host-spec-pred-result-${name(r.pid)}`}>{name(r.pid)}: {r.pick === 'back' ? '🤝 Back Your Boy' : r.pick === 'bs' ? '🚩 Calling Bullshit' : 'no call'} → <b>{signed(r.points)}</b></div>
          ))}
        </section>
      </Shell>
    );
  }

  // ---- active turn (rapid fire)
  return <ActiveTurn g={g} client={client} act={act} undo={undo} more={children} name={p.name} subject={p.subject} guest={false} pid={p.id} />;
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

function PredictRow({ name, dot, locked, busy, onSettle }: { name: string; dot: ReactNode; locked: boolean; busy: boolean; onSettle: (pick: 'back' | 'bs' | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="host-status" style={{ flexWrap: 'wrap' }} data-testid={`host-spec-pred-${name}`} data-locked={locked}>
      <span className="name">{dot} {name}</span>
      <span className="answer">{locked ? '🔒 Locked' : 'deciding…'}</span>
      {!locked && !open && !busy && <button className="btn btn-small btn-ghost" style={{ flexBasis: '100%' }} data-testid={`host-spec-pred-admin-${name}`} onClick={() => setOpen(true)}>Phone trouble…</button>}
      {!locked && open && (
        <div style={{ width: '100%', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 14, fontWeight: 700, flexBasis: '100%' }}>Only if their phone has failed: enter the call they tell you — or no prediction (0 points).</span>
          <button className="btn btn-small" disabled={busy} onClick={() => { onSettle('back'); setOpen(false); }}>🤝 Back</button>
          <button className="btn btn-small" disabled={busy} onClick={() => { onSettle('bs'); setOpen(false); }}>🚩 Bullshit</button>
          <button className="btn btn-small btn-ghost" disabled={busy} data-testid={`host-spec-pred-none-${name}`} onClick={() => { onSettle(null); setOpen(false); }}>No prediction</button>
          <button className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      )}
    </div>
  );
}

function SkipHostChallenge({ busy, onSkip }: { busy: boolean; onSkip: () => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className="btn btn-small btn-ghost btn-block" data-testid="host-spec-skip-host-open" onClick={() => setOpen(true)}>Skip the Host Challenge…</button>;
  return (
    <div className="card stack">
      <div style={{ fontWeight: 700 }}>Skip straight to the final results? No beat-the-Host bonuses.</div>
      <button className="btn btn-small" data-testid="host-spec-skip-host" disabled={busy} onClick={() => { onSkip(); setOpen(false); }}>Yes, skip it</button>
      <button className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}

function Questionmaster({ g, view, busy, onSet }: { g: SpecHostView; view: HostView; busy: boolean; onSet: (pid: string) => void }) {
  const qm = g.hostChallenge?.questionmaster;
  return (
    <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700 }} data-testid="host-spec-qm">
      <span style={{ flex: 1 }}>Questionmaster (their phone shows your questions)</span>
      <select value={qm?.id ?? ''} disabled={busy} onChange={(e) => onSet(e.target.value)} data-testid="host-spec-qm-select" style={{ fontSize: 16, padding: 6 }}>
        {g.participants.map((x) => (
          <option key={x.id} value={x.id}>{view.contestants.find((c) => c.id === x.id)?.name ?? x.name}</option>
        ))}
      </select>
    </label>
  );
}

/** The Host's own Arsenal turn: clock and counters only. His questionmaster marks answers on their phone. */
function HostOwnTurn({ g, view, client, act, undo, more, game }: { g: SpecHostView; view: HostView; client: ShowClient; act: ReturnType<typeof useAction>; undo?: ReactNode; more?: ReactNode; game: (a: { type: string; [k: string]: unknown }) => Promise<unknown> }) {
  const now = useServerNow(client, 250);
  const t = g.turn!;
  const hc = g.hostChallenge;
  const s = t.summary;
  const left = t.status === 'active' ? Math.max(0, (t.deadline ?? now) - now) : t.status === 'preview' ? g.turnSeconds * 1000 : (t.remainingMs ?? 0);
  const expired = t.status === 'active' && left <= 0;
  return (
    <Shell err={act.err} undo={undo} more={more} actions={
      t.status === 'done' ? (
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-spec-next" disabled={act.busy} onClick={() => game({ type: 'nextParticipant', pid: 'guest' })}>Continue ▶</button>
      ) : t.status === 'preview' ? (
        <button className="btn btn-small btn-block btn-ghost" data-testid="host-spec-host-start-fallback" disabled={act.busy} onClick={() => game({ type: 'startTurn', pid: 'guest' })}>Start the clock from here instead</button>
      ) : expired ? (
        <button className="btn btn-small btn-block" data-testid="host-spec-finish-nofinal" disabled={act.busy} onClick={() => game({ type: 'finishNoFinal', pid: 'guest' })}>No question was underway — finish without a final answer</button>
      ) : null
    }>
      <section className="card stack" data-testid="host-spec-own-turn">
        <div className="display" style={{ fontSize: 30, textTransform: 'uppercase' }}>Your round · {hc?.subject}</div>
        <div className="host-status" style={{ background: 'var(--sunflower)' }}>🙈 {hc?.questionmaster?.name ?? 'Your questionmaster'} has your questions on their phone and runs the clock. Nothing here can spoil them.</div>
        <div className="display" style={{ fontSize: 64, textAlign: 'center' }} data-testid="host-spec-clock">{mmss(left)}</div>
        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 22 }} data-testid="host-spec-counters">
          <b style={{ color: 'var(--correct)' }}>✓{s.correct}</b> <b style={{ color: 'var(--incorrect)' }}>✗{s.incorrect}</b> <b style={{ color: '#b47b00' }}>→{s.passed}</b> · {s.points} pts
        </div>
        {t.status === 'done' && <div style={{ fontWeight: 800 }} data-testid="host-spec-points">Your benchmark: {s.points} pts</div>}
        {t.status !== 'done' && <Questionmaster g={g} view={view} busy={act.busy} onSet={(pid) => game({ type: 'setQuestionmaster', pid })} />}
      </section>
    </Shell>
  );
}

function Shell({ children, actions, err, undo, more }: { children: ReactNode; actions: ReactNode; err: string | null; undo?: ReactNode; more?: ReactNode }) {
  return (
    <>
      <main className="host-main">
        {children}
        {more}
      </main>
      <ActionBar error={err}>
        {undo}
        {actions}
      </ActionBar>
    </>
  );
}

function TurnHead({ g, name, subject, guest }: { g: SpecHostView; name: string; subject: string; guest: boolean }) {
  return (
    <div className="spec-head" data-testid="host-spec-chair" data-name={name}>
      <span className="display" style={{ fontSize: 26, textTransform: 'uppercase' }}>{name}{guest ? ' (guest)' : ''}</span>
      <span style={{ fontWeight: 700, fontSize: 15 }}>{subject}</span>
      <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 700 }}>{g.turnSeconds}s · {g.total} Qs</span>
    </div>
  );
}

function QuestionCard({ g, label }: { g: SpecHostView; label?: string }) {
  const q = g.question;
  if (!q) return null;
  return (
    <section className="spec-q" data-testid="host-question">
      <div className="spec-q-label">{label ?? `Question ${g.questionNumber} of ${g.total}`}</div>
      <p className="spec-q-text" data-testid="host-spec-question">{q.question}</p>
      <div className="spec-q-answer" data-testid="host-answer">
        {q.answer}
        {q.accept?.length ? <span className="spec-q-accept">Also accept: {q.accept.join(' · ')}</span> : null}
      </div>
    </section>
  );
}

function ActiveTurn({
  g,
  client,
  act,
  undo,
  more,
  name,
  subject,
  guest,
  pid,
}: {
  g: SpecHostView;
  client: ShowClient;
  act: ReturnType<typeof useAction>;
  undo?: ReactNode;
  more?: ReactNode;
  name: string;
  subject: string;
  guest: boolean;
  pid: string;
}) {
  const now = useServerNow(client, 200);
  const t = g.turn!;
  const left = Math.max(0, (t.deadline ?? now) - now);
  const expired = left <= 0;
  const s = t.summary;
  // Not disabled while in flight (no flicker); useAction drops taps until the ack and the
  // server rejects any judgement whose index is stale, so a double tap can never skip a question.
  const judge = (result: string) => act.run({ type: 'game', action: { type: 'judge', pid, index: t.index, result } });
  return (
    <>
      <main className="host-main spec-main">
        <div className="spec-bar">
          <span className="display spec-name">{name}{guest ? ' (G)' : ''}</span>
          <span className={`display spec-clock${expired ? ' out' : left <= 10_000 ? ' urgent' : ''}`} data-testid="host-spec-clock">{mmss(left)}</span>
        </div>
        <div className="spec-bar spec-bar-2">
          <span>{subject}</span>
          <span data-testid="host-spec-counters">
            <b style={{ color: 'var(--correct)' }}>✓{s.correct}</b> <b style={{ color: 'var(--incorrect)' }}>✗{s.incorrect}</b> <b style={{ color: '#b47b00' }}>→{s.passed}</b>
          </span>
        </div>
        {expired && <div className="spec-expired" data-testid="host-spec-expired">⏱ TIME'S UP — judge the question already being answered, or finish without it.</div>}
        <QuestionCard g={g} />
        {/* Recovery drawer stays reachable (below the fold); the three buttons stay pinned. */}
        <div style={{ marginTop: 24 }}>{more}</div>
      </main>
      <div className="host-actions spec-actions">
        {act.err && <div className="error-text" role="alert" data-testid="host-error">{act.err}</div>}
        {undo}
        {expired && (
          <button className="btn btn-small btn-block" data-testid="host-spec-finish-nofinal" disabled={act.busy} onClick={() => act.run({ type: 'game', action: { type: 'finishNoFinal', pid } })}>
            No question was underway — finish without a final answer
          </button>
        )}
        <div className="spec-buttons">
          <button className="spec-btn spec-btn-correct" data-testid="host-spec-correct" onClick={() => judge('correct')}>✓<span>Correct</span></button>
          <button className="spec-btn spec-btn-incorrect" data-testid="host-spec-incorrect" onClick={() => judge('incorrect')}>✗<span>Incorrect</span></button>
          <button className="spec-btn spec-btn-pass" data-testid="host-spec-pass" onClick={() => judge('pass')}>→<span>Pass</span></button>
        </div>
      </div>
    </>
  );
}

function AssignSubjects({ g, onAssign, busy }: { g: SpecHostView; onAssign: (pid: string, bankId: string) => void; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const main = g.participants.filter((x) => !x.guest);
  const banks = [...new Map(main.map((x) => [x.bankId, x.subject])).entries()];
  if (!open) return <button className="btn btn-small btn-ghost btn-block" onClick={() => setOpen(true)}>Change who has which subject…</button>;
  return (
    <div className="card stack">
      <div className="label">Subjects (locked once the first turn starts)</div>
      {main.map((x) => (
        <label key={x.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700 }}>
          <span style={{ flex: 1 }}>{x.name}</span>
          <select value={x.bankId} disabled={busy} onChange={(e) => onAssign(x.id, e.target.value)} data-testid={`host-spec-assign-${x.name}`} style={{ fontSize: 16, padding: 6 }}>
            {banks.map(([id, subject]) => (
              <option key={id} value={id}>{subject}</option>
            ))}
          </select>
        </label>
      ))}
      <button className="btn btn-small" onClick={() => setOpen(false)}>Done</button>
    </div>
  );
}
