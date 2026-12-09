import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { TvGameView, TvRun } from '../../../engine/games/bigFatQuiz/types';
import { colourById } from '../../../shared/palette';
import type { ContestantPublic, TvView } from '../../../shared/types';
import { ContestantSlab } from '../../components/ContestantSlab';
import { BigCountdown } from '../../components/Countdown';
import { JudgementOverlay } from '../../components/Judgement';
import { Circle, HalfCircle, Pill, Starburst } from '../../components/Shapes';
import { questionFontSize, WordReveal } from '../../components/WordReveal';
import { isRecent, spring } from '../../design/motion';
import { play } from '../../design/sound';
import { BFQ_STAGE_COLOURS } from '../../design/themes';
import { useServerNow, type ShowClient } from '../../net/client';

type Props = { view: TvView; client: ShowClient };

export function BfqTv({ view, client }: Props) {
  const g = view.game as TvGameView;
  if (!g) return null;
  if (g.stepType === 'stageIntro' && g.stage) return <StageIntro g={g} />;
  if (g.stepType === 'complete') return <GameComplete g={g} />;
  if (!g.run || !g.question) return null;
  const common = { g, run: g.run, view, client };
  if (g.run.kind === 'fastestFinger') return <FffTv {...common} />;
  if (g.run.kind === 'typed') return <TypedTv {...common} />;
  return <ChoiceTv {...common} />;
}

// ---------------------------------------------------------------- Stage intro

const STAGE_ICONS: Record<string, ReactNode> = {
  fastestFinger: <Circle size={420} fill="var(--sunflower)" stroke={10} />,
  typed: <Starburst size={460} fill="var(--sunflower)" stroke={10} />,
  multipleChoice: <HalfCircle size={480} fill="var(--cobalt)" stroke={10} />,
  trueFalse: <Starburst size={460} fill="var(--tomato)" stroke={10} points={9} />,
};
const STAGE_GLYPH: Record<string, string> = { fastestFinger: '!', typed: 'Aa', multipleChoice: 'ABCD', trueFalse: 'T/F' };

function StageIntro({ g }: { g: TvGameView }) {
  const stage = g.stage!;
  const col = BFQ_STAGE_COLOURS[stage.kind];
  return (
    <div data-testid="stage-intro" className="halftone" style={{ position: 'absolute', inset: 0, background: col.bg, color: col.ink }}>
      <motion.div
        initial={{ scale: 0, rotate: -90 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 140, damping: 13, delay: 0.3 }}
        style={{ position: 'absolute', right: 120, top: 220, display: 'grid', placeItems: 'center' }}
      >
        {STAGE_ICONS[stage.kind]}
        <span className="display" style={{ position: 'absolute', fontSize: stage.kind === 'multipleChoice' ? 90 : 150, color: 'var(--ink)', marginTop: stage.kind === 'multipleChoice' ? 60 : 0 }}>
          {STAGE_GLYPH[stage.kind]}
        </span>
      </motion.div>
      <div style={{ position: 'absolute', left: 120, top: 170, width: 1060 }}>
        <Pill bg="var(--ink)" color="var(--cream)" style={{ fontSize: 34, padding: '6px 26px' }}>
          Stage {stage.index + 1} of {g.stageCount}
        </Pill>
        <motion.h1
          initial={{ x: -300, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 0.1 }}
          className="display"
          style={{ fontSize: 210, margin: '36px 0 30px', textTransform: 'uppercase', textShadow: '8px 8px 0 var(--ink)', color: stage.kind === 'typed' ? '#fff' : 'var(--paper)' }}
        >
          {stage.title}
        </motion.h1>
        <motion.p
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.5 }}
          style={{ fontSize: 46, fontWeight: 650, margin: 0, lineHeight: 1.2, maxWidth: 1000 }}
        >
          {stage.intro}
        </motion.p>
        <div className="serif" style={{ fontSize: 50, marginTop: 40 }}>{stage.questionCount} questions</div>
      </div>
    </div>
  );
}

function GameComplete({ g }: { g: TvGameView }) {
  return (
    <div data-testid="game-complete" style={{ position: 'absolute', inset: 0, background: 'var(--theme-accent-2)', color: '#fff' }} className="halftone">
      <Starburst size={520} fill="var(--sunflower)" style={{ position: 'absolute', right: 120, top: 160 }} />
      <div style={{ position: 'absolute', left: 120, top: 280, width: 1100 }}>
        <div className="serif" style={{ fontSize: 80 }}>And that’s</div>
        <h1 className="display" style={{ fontSize: 190, margin: '10px 0', textTransform: 'uppercase', textShadow: '8px 8px 0 var(--ink)' }}>
          {g.gameTitle}
        </h1>
        <div style={{ fontSize: 46, fontWeight: 700 }}>done and dusted. {g.totalQuestions} questions down.</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Shared layout

function stageColour(run: TvRun) {
  return BFQ_STAGE_COLOURS[run.kind];
}

function QuestionHeader({ g, run }: { g: TvGameView; run: TvRun }) {
  const col = stageColour(run);
  return (
    <div style={{ position: 'absolute', left: 120, right: 120, top: 56, display: 'flex', alignItems: 'center', gap: 24 }}>
      <Pill bg={col.bg} color={col.ink} style={{ fontSize: 32, padding: '6px 24px', borderWidth: 4 }}>
        {g.stage?.title}
      </Pill>
      <span className="display" style={{ fontSize: 44 }}>
        Question {g.questionInStage}
        <span style={{ opacity: 0.4 }}> / {g.stage?.questionCount}</span>
      </span>
      <div style={{ flex: 1 }} />
      <div style={{ display: 'flex', gap: 10 }}>
        {Array.from({ length: g.stage?.questionCount ?? 0 }, (_, i) => (
          <span
            key={i}
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              border: '4px solid var(--ink)',
              background: i + 1 < (g.questionInStage ?? 0) ? 'var(--ink)' : i + 1 === g.questionInStage ? col.bg : 'transparent',
            }}
          />
        ))}
      </div>
    </div>
  );
}

function ContestantRow({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: 120, right: 120, bottom: 60, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
      {children}
    </div>
  );
}

function ReadyCard({ g, label }: { g: TvGameView; label: string }) {
  return (
    <motion.div
      data-testid="question-ready"
      initial={{ scale: 0.6, rotate: -6, opacity: 0 }}
      animate={{ scale: 1, rotate: -2, opacity: 1 }}
      transition={spring.pop}
      style={{ position: 'absolute', left: 120, top: 200, display: 'flex', alignItems: 'center', gap: 50 }}
    >
      <div className="display" style={{ fontSize: 300, WebkitTextStroke: '8px var(--ink)', color: 'var(--theme-accent)', lineHeight: 0.9 }}>
        Q{g.questionNumber}
      </div>
      <div className="serif" style={{ fontSize: 80, maxWidth: 900 }}>{label}</div>
    </motion.div>
  );
}

function AnswerBanner({ label, answer, delay = 0, tone = 'var(--correct)' }: { label: string; answer: string; delay?: number; tone?: string }) {
  return (
    <motion.div
      data-testid="answer-banner"
      initial={{ y: 60, opacity: 0, rotate: 3 }}
      animate={{ y: 0, opacity: 1, rotate: -1.5 }}
      transition={{ ...spring.pop, delay }}
      style={{
        display: 'inline-flex',
        alignItems: 'baseline',
        gap: 24,
        background: tone,
        color: '#fff',
        border: '6px solid var(--ink)',
        boxShadow: 'var(--drop-l)',
        padding: '14px 36px 20px',
        marginTop: 36,
        maxWidth: 1680,
      }}
    >
      <span style={{ fontSize: 34, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
      <span className="display" style={{ fontSize: 84 }}>{answer}</span>
    </motion.div>
  );
}

function useCue(cue: Parameters<typeof play>[0], key: string | number | null | undefined, when: boolean, now: number, at: number | null | undefined) {
  const last = useRef<string | number | null | undefined>(key);
  useEffect(() => {
    if (key != null && key !== last.current && when && isRecent(at, now)) play(cue);
    last.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

// ---------------------------------------------------------------- Stage 1: Fastest Finger

function FffTv({ g, run, view, client }: { g: TvGameView; run: TvRun; view: TvView; client: ShowClient }) {
  const now = view.serverNow;
  const lastAttempt = run.attempts[run.attempts.length - 1];
  const winner = view.contestants.find((c) => c.id === run.winner) ?? null;
  const judgedKey = run.judgedAt ? `${run.qid}-${run.judgedAt}` : null;
  const judgedCorrect = run.status === 'correct';
  // The final incorrect attempt reveals the answer automatically (status 'unanswered', judged at the attempt time).
  const finalWrong = run.status === 'unanswered' && !!lastAttempt && !lastAttempt.correct && run.judgedAt === lastAttempt.at;
  // Correction 04: a wrong answer reopens the buzzers at once (status back to 'live'); the INCORRECT still plays.
  const wrongReopened = run.status === 'live' && !!lastAttempt && !lastAttempt.correct && run.judgedAt === lastAttempt.at;
  const showJudgement = run.status === 'correct' || finalWrong || wrongReopened || (run.status === 'incorrect' && !!lastAttempt && !lastAttempt.correct);

  useCue('buzz', run.buzzedAt, run.status === 'buzzed', now, run.buzzedAt);
  useCue(judgedCorrect ? 'correct' : 'incorrect', run.judgedAt, run.status === 'correct' || run.status === 'incorrect' || finalWrong || wrongReopened, now, run.judgedAt);
  useCue('whoosh', run.status === 'live' && !wrongReopened ? `${run.reveal.startedAt}` : null, run.status === 'live' && !wrongReopened, now, run.reveal.startedAt);

  const statusFor = (c: ContestantPublic): { text: ReactNode; dim: boolean; hi: boolean } => {
    const out = !run.eligible.includes(c.id) && run.status !== 'correct';
    if (run.status === 'correct' && c.id === run.winner) return { text: '✓ Got it!', dim: false, hi: true };
    if (run.status === 'buzzed' && c.id === run.winner) return { text: 'Answering…', dim: false, hi: true };
    // Correction 04: out = locked out of the current attempt cycle (cleared when all three have been wrong).
    if (out && run.status !== 'unanswered') return { text: '✗ Locked out', dim: true, hi: false };
    if (run.status === 'live') return { text: 'Buzzer live', dim: false, hi: false };
    if (run.status === 'buzzed') return { text: '', dim: true, hi: false };
    return { text: '', dim: false, hi: false };
  };

  return (
    <div style={{ position: 'absolute', inset: 0 }} className="halftone">
      <QuestionHeader g={g} run={run} />
      {run.status === 'ready' ? (
        <ReadyCard g={g} label="Fingers on buzzers…" />
      ) : (
        <div style={{ position: 'absolute', left: 120, right: 120, top: 170 }}>
          <WordReveal client={client} text={g.question!.text} reveal={run.reveal} />
          {(run.status === 'correct' || run.status === 'unanswered') && g.question!.answer && (
            <AnswerBanner label={run.status === 'correct' ? 'Answer' : 'Nobody got it'} answer={g.question!.answer} delay={run.status === 'correct' || finalWrong ? 1.6 : 0.2} tone={run.status === 'correct' ? 'var(--correct)' : 'var(--ink)'} />
          )}
        </div>
      )}

      {run.status === 'incorrect' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 1.8 } }} style={{ position: 'absolute', left: 120, bottom: 300 }}>
          <Pill bg="var(--ink)" color="var(--sunflower)" style={{ fontSize: 40, padding: '8px 28px' }}>
            {run.eligible.length ? 'Steal coming up…' : 'Nobody left to steal'}
          </Pill>
        </motion.div>
      )}

      <ContestantRow>
        {view.contestants.map((c) => {
          const st = statusFor(c);
          return <ContestantSlab key={c.id} contestant={c} status={st.text} dimmed={st.dim} highlight={st.hi} points={run.subs[c.id]?.points} />;
        })}
      </ContestantRow>

      <BuzzTakeover key={run.buzzedAt ?? 'none'} contestant={run.status === 'buzzed' ? winner : null} active={isRecent(run.buzzedAt, now, 1500)} />
      <JudgementOverlay eventKey={showJudgement ? judgedKey : null} correct={judgedCorrect} active={isRecent(run.judgedAt, now)} />
    </div>
  );
}

/** The winner's colour floods the screen with their name — then gets out of the way. */
function BuzzTakeover({ contestant, active }: { contestant: ContestantPublic | null; active: boolean }) {
  const show = !!contestant && active;
  const col = colourById(contestant?.colour);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          data-testid="buzz-takeover"
          initial={{ clipPath: 'circle(0% at 50% 50%)' }}
          animate={{ clipPath: ['circle(0% at 50% 50%)', 'circle(80% at 50% 50%)', 'circle(80% at 50% 50%)', 'circle(0% at 50% 120%)'] }}
          transition={{ duration: 1.4, times: [0, 0.18, 0.78, 1], ease: 'easeInOut' }}
          style={{ position: 'absolute', inset: 0, background: col.hex, color: col.ink, zIndex: 60, display: 'grid', placeItems: 'center' }}
        >
          <motion.div initial={{ scale: 0.4, rotate: -10 }} animate={{ scale: 1, rotate: -3 }} transition={spring.slam} style={{ textAlign: 'center' }}>
            <div className="display" style={{ fontSize: 280, textTransform: 'uppercase', textShadow: '12px 12px 0 var(--ink)', color: col.ink === '#FFFFFF' ? '#fff' : 'var(--paper)' }}>
              {contestant!.name}
            </div>
            <div className="serif" style={{ fontSize: 110 }}>buzzed in!</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------- Stage 2: Typed

function TypedTv({ g, run, view, client }: { g: TvGameView; run: TvRun; view: TvView; client: ShowClient }) {
  const now = view.serverNow;
  const revealed = run.status === 'revealed';
  useCue('whoosh', run.status === 'open' ? run.reveal.startedAt : null, true, now, run.reveal.startedAt);
  useCue('lock', Object.values(run.subs).filter((s) => s.locked).length, run.status === 'open', now, now);
  useCue('reveal', run.revealedAt, revealed, now, run.revealedAt);

  return (
    <div style={{ position: 'absolute', inset: 0 }} className="halftone">
      <QuestionHeader g={g} run={run} />
      {run.status === 'ready' ? (
        <ReadyCard g={g} label="Phones at the ready…" />
      ) : (
        <>
          <div style={{ position: 'absolute', left: 120, top: 170, width: revealed ? 1680 : 1320 }}>
            <WordReveal client={client} text={g.question!.text} reveal={run.reveal} fontSize={questionFontSize(g.question!.text, revealed ? 0.8 : 1)} />
            {revealed && g.question!.answer && <AnswerBanner label="Answer" answer={g.question!.answer} delay={view.contestants.length * 0.8 + 0.4} />}
          </div>
          {!revealed && (
            <div style={{ position: 'absolute', right: 120, top: 170 }}>
              {run.status === 'open' ? (
                <BigCountdown client={client} deadline={run.deadline} total={g.timers.typedSeconds} sound />
              ) : (
                <Stamp text="Pens down!" />
              )}
            </div>
          )}
        </>
      )}
      <ContestantRow>
        {view.contestants.map((c, i) => {
          const sub = run.subs[c.id];
          return (
            <ContestantSlab
              key={c.id}
              contestant={c}
              status={revealed ? undefined : run.status === 'ready' ? '' : sub?.locked ? '🔒 Locked in' : run.status === 'open' ? 'Thinking…' : ''}
              points={revealed ? sub?.points : undefined}
            >
              {revealed && <RevealedAnswer answer={sub?.answer ?? ''} correct={!!sub?.correct} delay={i * 0.8} />}
            </ContestantSlab>
          );
        })}
      </ContestantRow>
    </div>
  );
}

function RevealedAnswer({ answer, correct, delay }: { answer: string; correct: boolean; delay: number }) {
  return (
    <motion.div
      data-testid="revealed-answer"
      initial={{ rotateX: 90, opacity: 0 }}
      animate={{ rotateX: 0, opacity: 1 }}
      transition={{ delay, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 14, background: 'var(--paper)', color: 'var(--ink)', border: '4px solid var(--ink)', padding: '8px 14px' }}
    >
      <span style={{ fontSize: 40, fontWeight: 750, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {answer ? `“${answer}”` : <em style={{ opacity: 0.5 }}>no answer</em>}
      </span>
      <motion.span
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ ...spring.pop, delay: delay + 0.35 }}
        className="display"
        style={{ fontSize: 48, width: 64, height: 64, display: 'grid', placeItems: 'center', background: correct ? 'var(--correct)' : 'var(--incorrect)', color: '#fff', border: '4px solid var(--ink)', borderRadius: '50%' }}
      >
        {correct ? '✓' : '✗'}
      </motion.span>
    </motion.div>
  );
}

function Stamp({ text, colour = 'var(--tomato)' }: { text: string; colour?: string }) {
  return (
    <motion.div
      data-testid="stamp"
      initial={{ scale: 2.2, rotate: -25, opacity: 0 }}
      animate={{ scale: 1, rotate: -8, opacity: 1 }}
      transition={spring.slam}
      className="display"
      style={{ fontSize: 76, color: colour, border: `10px solid ${colour}`, padding: '10px 26px 18px', textTransform: 'uppercase', background: 'var(--paper)', width: 300, textAlign: 'center' }}
    >
      {text}
    </motion.div>
  );
}

// ---------------------------------------------------------------- Stages 3 & 4: choices

const OPTION_COLOURS = ['var(--tomato)', 'var(--cobalt)', 'var(--sunflower)', 'var(--mint)'];

function ChoiceTv({ g, run, view, client }: { g: TvGameView; run: TvRun; view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 100);
  const revealed = run.status === 'revealed';
  const optionsOpen = run.status !== 'ready' && run.opensAt !== null && now >= run.opensAt;
  const isTf = run.kind === 'trueFalse';
  const total = isTf ? g.timers.trueFalseSeconds : g.timers.multipleChoiceSeconds;
  const options = isTf
    ? [
        { value: 'true', label: 'TRUE', text: '' },
        { value: 'false', label: 'FALSE', text: '' },
      ]
    : (g.question!.options ?? []).map((text, i) => ({ value: 'ABCD'[i], label: 'ABCD'[i], text }));

  useCue('whoosh', run.status === 'open' ? run.reveal.startedAt : null, true, view.serverNow, run.reveal.startedAt);
  useCue('reveal', run.revealedAt, revealed, view.serverNow, run.revealedAt);
  useCue('lock', Object.values(run.subs).filter((s) => s.locked).length, run.status === 'open', view.serverNow, view.serverNow);

  // Who picked what (only known after reveal).
  const pickers = (value: string) =>
    revealed
      ? view.contestants.filter((c) => {
          const a = run.subs[c.id]?.answer;
          if (!a) return false;
          return isTf ? (a === 'True') === (value === 'true') : a.startsWith(`${value}:`);
        })
      : [];

  return (
    <div style={{ position: 'absolute', inset: 0 }} className="halftone">
      <QuestionHeader g={g} run={run} />
      {run.status === 'ready' ? (
        <ReadyCard g={g} label={isTf ? 'True… or false?' : 'Four options. One answer.'} />
      ) : (
        <>
          <div style={{ position: 'absolute', left: 120, top: 150, width: 1360 }}>
            <WordReveal client={client} text={g.question!.text} reveal={run.reveal} fontSize={Math.min(80, questionFontSize(g.question!.text, 0.78))} />
          </div>
          <div style={{ position: 'absolute', right: 120, top: 140 }}>
            {run.status === 'open' && optionsOpen && <BigCountdown client={client} deadline={run.deadline} total={total} size={230} sound />}
            {run.status === 'closed' && <Stamp text="Locked!" colour="var(--cobalt)" />}
          </div>
          <div
            data-testid="options"
            style={{
              position: 'absolute',
              left: 120,
              right: 120,
              top: 430,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '28px 40px',
            }}
          >
            {optionsOpen &&
              options.map((o, i) => {
                const isCorrect = revealed && g.question!.correct === o.value;
                const dim = revealed && !isCorrect;
                return (
                  <motion.div
                    key={o.value}
                    data-testid={`option-${o.value}`}
                    data-correct={isCorrect || undefined}
                    initial={{ x: i % 2 ? 300 : -300, opacity: 0 }}
                    animate={{ x: 0, opacity: dim ? 0.4 : 1, scale: isCorrect ? 1.03 : 1 }}
                    transition={{ ...spring.pop, delay: revealed ? 0 : i * 0.08 }}
                    style={{
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 26,
                      minHeight: isTf ? 260 : 140,
                      background: isCorrect ? 'var(--correct)' : 'var(--paper)',
                      color: isCorrect ? '#fff' : 'var(--ink)',
                      border: '6px solid var(--ink)',
                      boxShadow: 'var(--drop-l)',
                      padding: '14px 26px',
                      justifyContent: isTf ? 'center' : undefined,
                    }}
                  >
                    {isTf ? (
                      <span className="display" style={{ fontSize: 150 }}>{o.label}</span>
                    ) : (
                      <>
                        <span className="display" style={{ flex: 'none', width: 96, height: 96, display: 'grid', placeItems: 'center', fontSize: 70, background: OPTION_COLOURS[i], color: i === 1 ? '#fff' : 'var(--ink)', border: '5px solid var(--ink)' }}>
                          {o.label}
                        </span>
                        <span style={{ fontSize: o.text.length > 34 ? 38 : 52, fontWeight: 760, lineHeight: 1.05 }}>{o.text}</span>
                      </>
                    )}
                    <div style={{ position: 'absolute', right: 18, top: -26, display: 'flex', gap: 8 }}>
                      {pickers(o.value).map((c, k) => (
                        <motion.span
                          key={c.id}
                          initial={{ scale: 0, y: -30 }}
                          animate={{ scale: 1, y: 0 }}
                          transition={{ ...spring.pop, delay: 0.6 + k * 0.25 }}
                          className="display"
                          style={{ background: colourById(c.colour).hex, color: colourById(c.colour).ink, border: '4px solid var(--ink)', padding: '4px 14px', fontSize: 34, textTransform: 'uppercase' }}
                        >
                          {c.name}
                        </motion.span>
                      ))}
                    </div>
                  </motion.div>
                );
              })}
          </div>
        </>
      )}
      <ContestantRow>
        {view.contestants.map((c) => {
          const sub = run.subs[c.id];
          const status = revealed
            ? sub?.correct
              ? '✓ Correct'
              : sub?.answer
                ? '✗ Wrong'
                : '✗ No answer'
            : run.status === 'ready' || !optionsOpen
              ? ''
              : sub?.locked
                ? '🔒 Locked in'
                : run.status === 'open'
                  ? 'Choosing…'
                  : 'No answer';
          return <ContestantSlab key={c.id} contestant={c} status={status} points={revealed ? sub?.points : undefined} dimmed={revealed && !sub?.correct} />;
        })}
      </ContestantRow>
    </div>
  );
}
