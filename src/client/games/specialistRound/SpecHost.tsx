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
  if (!g) return null;
  const game = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action });
  const p = g.participants.find((x) => x.id === g.current);
  const t = g.turn;

  if (g.leaderboard) {
    return (
      <Shell err={act.err} undo={undo} more={children} actions={
        <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>ROUND COMPLETE ▶</button>
      }>
        <section className="card stack">
          <h2 className="display" style={{ margin: 0, fontSize: 30 }}>Specialist leaderboard is on the TV</h2>
          {g.leaderboard.map((r) => (
            <div key={r.pid} className="host-status"><span className="name">{r.rank}. {r.name}{r.guest ? ' (guest)' : ''}</span><span className="answer">{r.score} · {r.title}</span></div>
          ))}
          <p style={{ margin: 0, fontSize: 14 }}>Guest points are not added to the show scores.</p>
        </section>
      </Shell>
    );
  }

  // ---- choose who's next
  if (!p || !t) {
    return (
      <Shell err={act.err} undo={undo} more={children} actions={
        g.allDone ? <button className="btn btn-primary btn-block btn-xl" data-testid="host-spec-leaderboard" disabled={act.busy} onClick={() => game({ type: 'showLeaderboard' })}>Show Specialist leaderboard ▶</button> : null
      }>
        <section className="stack" data-testid="host-spec-select">
          <div className="label">{g.allDone ? 'All four turns done' : 'Choose who goes in the chair next'}</div>
          {g.participants.map((x) => (
            <div key={x.id} className="host-status" style={{ flexWrap: 'wrap' }}>
              <span className="name"><span className="dot" style={{ background: colourById(x.colour).hex }} /> {x.name}{x.guest ? ' (guest)' : ''}</span>
              <span className="answer" style={{ fontSize: 15 }}>{x.subject}{x.done && x.summary ? ` · ${x.summary.points} pts` : ''}</span>
              {!x.done && (
                <button className="btn btn-small btn-go" data-testid={`host-spec-pick-${x.name}`} disabled={act.busy} onClick={() => game({ type: 'select', pid: x.id })}>
                  Pick
                </button>
              )}
            </div>
          ))}
          {g.canAssign && <AssignSubjects g={g} onAssign={(pid, bankId) => game({ type: 'assign', pid, bankId })} busy={act.busy} />}
        </section>
      </Shell>
    );
  }

  // ---- preview: first question + answer, then start the clock
  if (t.status === 'preview') {
    return (
      <Shell err={act.err} undo={undo} more={children} actions={
        <>
          <button className="btn btn-small btn-block btn-ghost" disabled={act.busy} onClick={() => game({ type: 'cancelSelect', pid: p.id })}>Pick someone else</button>
          <button className="btn btn-go btn-block btn-xl" data-testid="host-spec-start" disabled={act.busy} onClick={() => game({ type: 'startTurn', pid: p.id })}>Start {p.name}'s 2 minutes ▶</button>
        </>
      }>
        <TurnHead g={g} name={p.name} subject={p.subject} guest={p.guest} />
        {p.guest && <div className="host-status" style={{ background: 'var(--sunflower)' }}>🤝 Hand this phone to Alise — she reads {p.name}'s questions.</div>}
        {g.usesDummy && <div className="error-text" data-testid="host-spec-dummy">DUMMY questions — {view.mode === 'rehearsal' ? 'rehearsal always uses dummy content' : 'no private Arsenal bank imported yet'}.</div>}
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
          {g.participants.every((x) => x.done) ? 'All done — continue ▶' : 'Next participant ▶'}
        </button>
      }>
        <TurnHead g={g} name={p.name} subject={p.subject} guest={p.guest} />
        <section className="card stack" data-testid="host-spec-results">
          <div className="display" style={{ fontSize: 32 }}>{s.title}</div>
          <div style={{ fontWeight: 700 }}>
            {s.correct} correct · {s.incorrect} incorrect · {s.passed} passed · {s.resolved}/{t.total} resolved · {s.accuracy === null ? 'no answers' : `${s.accuracy}% accuracy`}
          </div>
          <div>{t.endReason === 'time' ? "Time's up" : `All ${t.total} answered`}{s.achievements.length ? ` · ★ ${s.achievements.join(', ')}` : ''}</div>
          <div style={{ fontWeight: 800 }} data-testid="host-spec-points">{s.points} pts = {s.base}{s.milestones.map((m) => ` + ${m.bonus}`).join('')}{s.perfectBonus ? ` + ${s.perfectBonus} perfect` : ''}</div>
          {p.guest && <div style={{ fontSize: 14 }}>Guest score — not added to the show scores.</div>}
        </section>
      </Shell>
    );
  }

  // ---- active turn (rapid fire)
  return <ActiveTurn g={g} client={client} act={act} undo={undo} more={children} name={p.name} subject={p.subject} guest={p.guest} pid={p.id} />;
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
    <div className="spec-head">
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
