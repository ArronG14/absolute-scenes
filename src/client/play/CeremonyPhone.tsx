/**
 * Phase 2.1: the contestant phone during the opening ceremony. Synchronised
 * status for everyone ("Now introducing contestant 2…", "Meet Keisha!"),
 * and — for the active contestant once her recorded introduction and
 * applause are done — the "It's your moment!" stage-management screen with
 * her handover button. Immediate pending feedback; success only once the
 * server has accepted it; actionable errors and retry if still eligible.
 * No unrevealed profile data ever reaches this screen (server-filtered).
 */
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { INTRO_REACTIONS, INTRO_REACTION_EMOJI, INTRO_REACTION_GAP_MS, type IntroReaction } from '../../shared/production';
import type { PlayerView } from '../../shared/types';
import type { ShowClient } from '../net/client';

const BUTTON = ['Introduce contestant 2', 'Introduce contestant 3', 'Continue'];

function Status({ big, small, testid, tone }: { big: string; small?: string; testid: string; tone?: 'quiet' | 'hype' }) {
  return (
    <motion.div key={`${testid}-${big}`} className="play-waiting" data-testid={testid} initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ textAlign: 'center' }}>
      <div className="display" style={{ fontSize: tone === 'hype' ? 50 : 42, lineHeight: 1, textTransform: 'uppercase' }}>{big}</div>
      {small && <p style={{ fontSize: 20, fontWeight: 650, margin: '12px 0 0' }}>{small}</p>}
    </motion.div>
  );
}

export function CeremonyPhone({ view, client }: { view: PlayerView; client: ShowClient }) {
  const c = view.ceremony;
  const [pending, setPending] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ackedAt, setAckedAt] = useState<number | null>(null);
  // A new instance (next person, or a host replay) clears any stale error.
  useEffect(() => setErr(null), [c?.instance]);
  if (!c) return <Status testid="ceremony-waiting" big="Eyes on the telly" small="The introductions are about to begin…" />;

  const eligible = c.mine && c.step === 'live';
  const handover = async () => {
    if (!eligible || pending === c.instance) return;
    setPending(c.instance);
    setErr(null);
    const r = await client.act({ type: 'ceremony', action: { type: 'handover', instance: c.instance } });
    // On success keep the button disabled until the new state arrives (no flash back to "ready").
    if (r.ok) setAckedAt(Date.now());
    else {
      setPending(null);
      setErr(r.reason);
    }
  };

  const doneBanner = c.done && (
    <motion.div data-testid="ceremony-done" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#36c28a', color: '#1a1714', border: '4px solid #1a1714', borderRadius: 16, padding: '12px 16px', marginBottom: 14, boxShadow: '6px 6px 0 #1a1714' }}>
      <motion.span initial={ackedAt && Date.now() - ackedAt < 3000 ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }} style={{ fontSize: 38, lineHeight: 1 }} aria-hidden>✅</motion.span>
      <div>
        <div className="display" style={{ fontSize: 26, lineHeight: 1, textTransform: 'uppercase' }}>You’re done!</div>
        <div style={{ fontWeight: 700 }}>Please take your seat.</div>
      </div>
    </motion.div>
  );

  // ---- The active contestant's live moment
  if (eligible) {
    const label = BUTTON[Math.min(c.index, 2)];
    const sending = pending === c.instance;
    return (
      <motion.div data-testid="ceremony-your-moment" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="play-waiting" style={{ textAlign: 'center', background: '#fff4dc', color: '#1a1714', border: '5px solid #1a1714', boxShadow: '10px 10px 0 #1a1714', borderRadius: 22 }}>
        <motion.div animate={{ rotate: [-2, 2, -2] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} className="display" style={{ fontSize: 52, lineHeight: 0.95, textTransform: 'uppercase' }}>
          It’s your moment!
        </motion.div>
        <p style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.35, margin: '16px 0 22px' }}>
          Stand up and introduce yourself to everyone. Say whatever you like. When you’ve finished, press the button below and take your seat.
        </p>
        <button
          className="btn btn-primary btn-block btn-xl"
          data-testid="ceremony-handover"
          data-state={sending ? 'pending' : 'ready'}
          disabled={sending}
          aria-busy={sending}
          onClick={() => void handover()}
          style={{ fontSize: 26, minHeight: 84 }}
        >
          {sending ? 'Sending…' : `${label} ▶`}
        </button>
        {err && (
          <div className="error-text" role="alert" data-testid="ceremony-error" style={{ marginTop: 12 }}>
            {err} — tap again to retry.
          </div>
        )}
        <p style={{ fontSize: 15, opacity: 0.75, margin: '14px 0 0' }}>No rush — there’s no time limit.</p>
      </motion.div>
    );
  }

  let body;
  if (c.step === 'hostReady')
    body = <Status testid="ceremony-host-ready" big="Over to your host…" small="Arron is getting ready outside. Watch the door — and the telly." />;
  else if (c.number === null)
    body = c.revealed ? <Status testid="ceremony-host-intro" tone="hype" big="Make some noise!" small={`Cheer, clap, whistle — it’s ${c.activeName ?? 'your host'}!`} /> : <Status testid="ceremony-host-intro" big="Please welcome your host…" small="Eyes on the telly. Get ready to make some noise." />;
  else if (c.mine && c.step === 'playing')
    body = c.revealed ? <Status testid="ceremony-me-revealed" tone="hype" big={`Meet ${c.activeName}!`} small="That’s you! Soak up the applause — your moment is coming in a few seconds." /> : <Status testid="ceremony-me-playing" big={`Now introducing contestant ${c.number}…`} small="That’s you! Listen to your introduction on the telly." />;
  else {
    const nextUp = !c.done && c.myNumber === c.number + 1;
    const after = c.done ? 'You’ve done yours — enjoy the show!' : nextUp ? 'You’re up next — get ready!' : c.myNumber > c.number ? 'Your turn is coming.' : 'Enjoy the show!';
    if (c.step === 'live') body = <Status testid="ceremony-other-live" big={`${c.activeName ?? `Contestant ${c.number}`} is introducing herself`} small={after} />;
    else if (c.revealed) body = <Status testid="ceremony-other-revealed" tone="hype" big={`Meet ${c.activeName}!`} small={after} />;
    else body = <Status testid="ceremony-other-playing" big={`Now introducing contestant ${c.number}…`} small={nextUp ? 'Eyes on the telly — you’re up next!' : 'Eyes on the telly.'} />;
  }
  return (
    <div data-testid="ceremony-phone" data-step={c.step} data-index={c.index}>
      {doneBanner}
      {body}
      {c.canReact && <ReactionBar key={c.instance} instance={c.instance} client={client} />}
    </div>
  );
}

const REACTION_LABEL: Record<IntroReaction, string> = { heart: 'Love hearts', confetti: 'Confetti', clap: 'Applause' };

/** FaceTime-style reactions to someone else's introduction: a tap pops on this phone and fires on the TV. */
function ReactionBar({ instance, client }: { instance: number; client: ShowClient }) {
  const [pops, setPops] = useState<{ id: number; kind: IntroReaction; x: number }[]>([]);
  const [coolUntil, setCoolUntil] = useState(0);
  const seq = useRef(0);
  useEffect(() => {
    if (!coolUntil) return;
    const t = setTimeout(() => setCoolUntil(0), Math.max(0, coolUntil - Date.now()));
    return () => clearTimeout(t);
  }, [coolUntil]);
  const cooling = coolUntil > 0;
  const send = (kind: IntroReaction, i: number) => {
    if (cooling) return;
    const id = ++seq.current;
    setCoolUntil(Date.now() + INTRO_REACTION_GAP_MS);
    setPops((p) => [...p.slice(-5), { id, kind, x: (i + 0.5) / INTRO_REACTIONS.length }]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1000);
    // Presentation only: a refusal (moved on) needs no message.
    void client.act({ type: 'ceremony', action: { type: 'react', instance, kind } });
  };
  return (
    <motion.div data-testid="ceremony-reactions" data-cooling={cooling ? 'yes' : 'no'} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ position: 'relative', marginTop: 18, background: '#fff4dc', color: '#1a1714', border: '4px solid #1a1714', borderRadius: 20, boxShadow: '6px 6px 0 #1a1714', padding: '10px 12px 14px' }}>
      <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 15, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>React on the telly</div>
      <div style={{ display: 'flex', gap: 10 }}>
        {INTRO_REACTIONS.map((k, i) => (
          <motion.button
            key={k}
            type="button"
            data-testid={`react-${k}`}
            aria-label={REACTION_LABEL[k]}
            aria-disabled={cooling}
            whileTap={cooling ? undefined : { scale: 0.86 }}
            onClick={() => send(k, i)}
            style={{ flex: 1, minWidth: 0, height: 76, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, background: '#fff', color: '#1a1714', border: '3px solid #1a1714', borderRadius: 16, padding: 0, cursor: 'pointer', touchAction: 'manipulation', opacity: cooling ? 0.55 : 1, transition: 'opacity 160ms' }}
          >
            <span style={{ fontSize: 34, lineHeight: 1 }}>{INTRO_REACTION_EMOJI[k]}</span>
            <span style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase' }}>{REACTION_LABEL[k]}</span>
          </motion.button>
        ))}
      </div>
      {cooling && (
        <motion.div key={coolUntil} aria-hidden initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: INTRO_REACTION_GAP_MS / 1000, ease: 'linear' }} style={{ position: 'absolute', left: 16, right: 16, bottom: 5, height: 4, borderRadius: 2, background: '#1a1714', transformOrigin: 'left' }} />
      )}
      <AnimatePresence>
        {pops.map((p) => (
          <motion.span
            key={p.id}
            aria-hidden
            initial={{ y: 0, opacity: 1, scale: 0.6 }}
            animate={{ y: -120, opacity: 0, scale: 1.4 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            style={{ position: 'absolute', left: `${p.x * 100}%`, top: 34, marginLeft: -18, fontSize: 36, pointerEvents: 'none' }}
          >
            {INTRO_REACTION_EMOJI[p.kind]}
          </motion.span>
        ))}
      </AnimatePresence>
    </motion.div>
  );
}
