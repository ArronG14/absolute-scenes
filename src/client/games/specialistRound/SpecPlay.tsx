import { motion } from 'motion/react';
import { useState } from 'react';
import type { SpecPick, SpecPlayerView } from '../../../engine/games/specialistRound/engine';
import { colourById } from '../../../shared/palette';
import type { PlayerView } from '../../../shared/types';
import { spring } from '../../design/motion';
import { buzzHaptic } from '../../design/sound';
import { useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';
import { mmss } from './SpecTv';

type Props = { view: PlayerView; client: ShowClient };

/** Game 07 phone: passive. Who's in the chair, their subject, the clock and counters — no controls, no questions. */
export function SpecPlay({ view, client }: Props) {
  const g = view.game as SpecPlayerView;
  const now = useServerNow(client, 250);
  if (!g) return null;
  // The Host Challenge: the temporary questionmaster's phone becomes the Host's question desk.
  if (g.qm) return <QuestionmasterPhone g={g} client={client} />;
  if (g.leaderboard) {
    const mine = g.leaderboard.find((r) => r.pid === g.me);
    return <Waiting big={mine ? `#${mine.rank} · ${mine.score} pts` : 'Final results'} small="The final Specialist results are on the TV." />;
  }
  const hc = g.hostChallenge;
  if (hc?.results) {
    const r = hc.results.rows.find((x) => x.pid === g.me);
    return <Waiting big={r?.beat ? `You beat the Host! +${r.points}` : 'Did you beat the Host?'} small="Eyes on the TV." />;
  }
  const p = g.chair;
  const mine = g.participants.find((x) => x.id === g.me);
  if (!p || !g.turn) {
    if (hc) return <Waiting big="Wait… what?" small="Eyes on the TV." />;
    if (g.allDone) return <Waiting big="That’s all three…" small="Eyes on the TV." />;
    return <Waiting big="Who’s next in the chair?" small={mine ? `Your subject: ${mine.subject}${mine.done && mine.summary ? ` · you scored ${mine.summary.points}` : ' · the wheel decides'}` : ''} />;
  }
  // Never get ahead of the wheel on the TV.
  if (g.spin && g.spin.pick === p.id && now < g.spin.landAt) return <Waiting big="🎡 The wheel is spinning…" small="Watch the TV!" />;
  const P = g.predictions;
  if (P && g.turn.status === 'preview' && P.predictors.includes(g.me) && P.revealAt === null) return <Predict g={g} client={client} target={p.name} />;
  return <SpecPassive g={g} client={client} name={p.name} subject={p.subject} colour={p.colour} isMe={p.id === g.me} guest={p.guest} />;
}

const PICK: Record<SpecPick, { title: string; emoji: string; line: string }> = {
  back: { title: 'Back Your Boy', emoji: '🤝', line: 'They’ll get it.' },
  bs: { title: 'Calling Bullshit', emoji: '🚩', line: 'No chance.' },
};
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** The private call on another contestant's round: two big choices, then one confirm. Locked = final. */
function Predict({ g, client, target }: { g: SpecPlayerView; client: ShowClient; target: string }) {
  const act = useAction(client);
  const [pick, setPick] = useState<SpecPick | null>(null);
  const k = g.stakes;
  if (g.myPrediction)
    return (
      <div className="bb-phone" data-testid="spec-phone" data-state="predicted">
        <motion.div className={`bb-pred bb-pred-${g.myPrediction.pick ?? 'none'} bb-pred-locked`} data-testid="spec-predicted" initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring.pop}>
          <div className="label" style={{ color: 'inherit' }}>🔒 Your call on {target}</div>
          {g.myPrediction.pick ? (
            <>
              <div className="bb-pred-emoji">{PICK[g.myPrediction.pick].emoji}</div>
              <div className="display bb-pred-title">{PICK[g.myPrediction.pick].title}</div>
            </>
          ) : (
            <div className="display bb-pred-title">No prediction</div>
          )}
        </motion.div>
        <p className="bb-phone-note">Secret until the reveal. Keep a straight face.</p>
      </div>
    );
  const lock = async () => {
    if (!pick) return;
    buzzHaptic(30);
    await act.run({ type: 'game', action: { type: 'predict', target: g.predictions!.target, pick } });
  };
  return (
    <div className="bb-phone" data-testid="spec-phone" data-state="predict">
      <div className="bb-phone-cat">Will {target} get <b>{k.threshold} or more</b> right in 2 minutes?</div>
      <div className="bb-pred-q display">Your call</div>
      {(['back', 'bs'] as const).map((p) => (
        <button key={p} type="button" className={`bb-pred bb-pred-${p}`} aria-pressed={pick === p} data-testid={`spec-predict-${p}`} onClick={() => setPick(p)}>
          <span className="bb-pred-emoji">{PICK[p].emoji}</span>
          <span className="display bb-pred-title">{PICK[p].title}</span>
          <span className="bb-pred-line">{p === 'back' ? `${k.threshold}+ correct` : `Fewer than ${k.threshold}`}</span>
          <span className="bb-pred-odds">
            <span>Right call <b>{signed(k.correct)}</b></span>
            <span>Wrong call <b>{signed(k.wrong)}</b></span>
          </span>
        </button>
      ))}
      {act.err && <div className="error-text" role="alert">{act.err}</div>}
      <button className="btn btn-block btn-xl bb-lock" data-testid="spec-predict-lock" disabled={!pick || act.busy} onClick={() => void lock()}>
        {pick ? `Lock in: ${PICK[pick].title}` : 'Pick one'}
      </button>
    </div>
  );
}

/**
 * The temporary questionmaster (Host Challenge only): the Host's current question and answer,
 * the clock, and Correct / Incorrect / Pass — the same rapid-fire layout as the host desk.
 * Every judgement carries the question index (a double tap can't skip); Undo takes back the last.
 */
function QuestionmasterPhone({ g, client }: { g: SpecPlayerView; client: ShowClient }) {
  const act = useAction(client);
  const now = useServerNow(client, 200);
  const t = g.turn;
  const q = g.qm!;
  if (!t) return <Waiting big="You’re the questionmaster" small="The Host’s questions appear here when he takes the chair." />;
  const s = t.summary;
  const left = t.status === 'active' ? Math.max(0, (t.deadline ?? now) - now) : t.status === 'preview' ? g.turnSeconds * 1000 : (t.remainingMs ?? 0);
  const expired = t.status === 'active' && left <= 0;
  const qmAct = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action });
  return (
    <div className="spec-qm" data-testid="spec-qm" data-status={t.status}>
      <div className="spec-qm-head">
        <span className="display">🎤 Questionmaster · The Host · {g.hostChallenge?.subject}</span>
        <span className={`display spec-qm-clock${expired ? ' out' : left <= 10_000 && t.status === 'active' ? ' urgent' : ''}`} data-testid="spec-qm-clock">{mmss(left)}</span>
      </div>
      <div className="spec-qm-counts" data-testid="spec-qm-counters">
        <b style={{ color: '#18a35e' }}>✓{s.correct}</b> <b style={{ color: '#e23b2e' }}>✗{s.incorrect}</b> <b style={{ color: '#b47b00' }}>→{s.passed}</b> · {s.points} pts · Q{Math.min(t.index + 1, t.total)}/{t.total}
      </div>
      {q.usesDummy && <div className="error-text" data-testid="spec-qm-dummy">DUMMY questions (rehearsal)</div>}
      {t.status === 'done' ? (
        <div className="spec-q" data-testid="spec-qm-done">
          <div className="spec-q-label">Round over</div>
          <p className="spec-q-text">{s.points} points · {s.correct} correct. Thanks, questionmaster! Hand back to the Host.</p>
        </div>
      ) : q.question ? (
        <section className="spec-q" data-testid="spec-qm-question">
          <div className="spec-q-label">{t.status === 'preview' ? 'First question (read it once the clock starts)' : `Question ${q.questionNumber} of ${t.total}`}</div>
          <p className="spec-q-text">{q.question.question}</p>
          <div className="spec-q-answer" data-testid="spec-qm-answer">
            {q.question.answer}
            {q.question.accept?.length ? <span className="spec-q-accept">Also accept: {q.question.accept.join(' · ')}</span> : null}
          </div>
        </section>
      ) : null}
      {expired && <div className="spec-expired">⏱ TIME’S UP — mark the answer he’s giving, or finish without it.</div>}
      {act.err && <div className="error-text" role="alert">{act.err}</div>}
      <div className="spec-qm-actions">
        {t.status === 'preview' && (
          <button className="btn btn-go btn-block btn-xl" data-testid="spec-qm-start" disabled={act.busy} onClick={() => qmAct({ type: 'qmStart' })}>Start the Host’s 2 minutes ▶</button>
        )}
        {t.status === 'active' && (
          <>
            <div className="spec-buttons">
              <button className="spec-btn spec-btn-correct" data-testid="spec-qm-correct" onClick={() => qmAct({ type: 'qmJudge', index: t.index, result: 'correct' })}>✓<span>Correct</span></button>
              <button className="spec-btn spec-btn-incorrect" data-testid="spec-qm-incorrect" onClick={() => qmAct({ type: 'qmJudge', index: t.index, result: 'incorrect' })}>✗<span>Incorrect</span></button>
              <button className="spec-btn spec-btn-pass" data-testid="spec-qm-pass" onClick={() => qmAct({ type: 'qmJudge', index: t.index, result: 'pass' })}>→<span>Pass</span></button>
            </div>
            {expired && <button className="btn btn-small btn-block" data-testid="spec-qm-finish" disabled={act.busy} onClick={() => qmAct({ type: 'qmFinish' })}>No question was underway — finish</button>}
          </>
        )}
        {t.status !== 'preview' && s.resolved > 0 && (
          <button className="btn btn-small btn-ghost btn-block" data-testid="spec-qm-undo" disabled={act.busy} onClick={() => qmAct({ type: 'qmUndo', seq: s.resolved })}>↶ Undo last mark</button>
        )}
      </div>
    </div>
  );
}

function SpecPassive({ g, client, name, subject, colour, isMe, guest }: { g: SpecPlayerView; client: ShowClient; name: string; subject: string; colour: string; isMe: boolean; guest: boolean }) {
  const now = useServerNow(client, 250);
  const t = g.turn!;
  const s = t.summary;
  const left = t.status === 'active' ? Math.max(0, (t.deadline ?? now) - now) : t.status === 'preview' ? g.turnSeconds * 1000 : (t.remainingMs ?? 0);
  const col = colourById(colour);
  return (
    <div className="spec-phone" data-testid="spec-phone" data-status={t.status}>
      <div className="spec-phone-card" style={{ borderColor: col.hex }}>
        <div className="label" style={{ color: '#f5b900' }}>{isMe ? "You're in the chair" : 'In the chair'}</div>
        <div className="display" style={{ fontSize: 40, textTransform: 'uppercase', lineHeight: 0.95 }}>{name}{guest ? ' · the benchmark' : ''}</div>
        <div style={{ fontWeight: 700 }}>Specialist subject: {subject}</div>
      </div>
      {t.status === 'done' ? (
        <motion.div className="result good" data-testid="player-result" initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring.pop} style={{ margin: 0 }}>
          <div className="display" style={{ fontSize: 34, textTransform: 'uppercase' }}>{s.title}</div>
          <div className="display" style={{ fontSize: 50 }}>{s.points} pts</div>
          <div style={{ fontWeight: 700 }}>✓{s.correct} · ✗{s.incorrect} · →{s.passed}{s.achievements.length ? ` · ★ ${s.achievements[0]}` : ''}</div>
        </motion.div>
      ) : (
        <>
          <div className="display spec-phone-clock" data-testid="spec-phone-clock">{mmss(left)}</div>
          <div className="spec-phone-counts">
            <span style={{ background: '#18a35e' }}>✓ {s.correct}</span>
            <span style={{ background: '#e23b2e' }}>✗ {s.incorrect}</span>
            <span style={{ background: '#f0a500', color: '#1a1714' }}>→ {s.passed}</span>
          </div>
          <p style={{ textAlign: 'center', fontWeight: 700, margin: 0 }}>{isMe ? (t.status === 'preview' ? 'Get comfy — the host will start your clock.' : 'Answer out loud!') : 'Watch the TV.'}</p>
        </>
      )}
    </div>
  );
}
