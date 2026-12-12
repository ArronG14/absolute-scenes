import { motion } from 'motion/react';
import { useState } from 'react';
import type { BbPick, BbPlayerView } from '../../../engine/games/blindBet/engine';
import type { PlayerView } from '../../../shared/types';
import { spring } from '../../design/motion';
import { buzzHaptic } from '../../design/sound';
import { useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';
import { signed } from './BbTv';

type Props = { view: PlayerView; client: ShowClient };

/**
 * Game 08 phone: a private bidding gadget. Shows the live bid and a Lock In
 * button; after locking, only the contestant's own number. Never shows
 * anyone else's bid or whether they've locked. Passive during challenges.
 */
export function BbPlay({ view, client }: Props) {
  const g = view.game as BbPlayerView;
  const act = useAction(client);
  if (!g) return null;
  const name = (pid: string | null | undefined) => view.contestants.find((c) => c.id === pid)?.name ?? '—';
  if (g.complete) return <Waiting big="That’s the Blind Bet" small="Eyes on the TV." />;
  if (g.phase === 'preview') return <Waiting big={`Category ${g.index + 1} of ${g.total}`} small="Here it comes — eyes on the TV." />;

  if (g.phase === 'bidding') {
    const bid = g.bid!;
    if (g.myLock) {
      return (
        <div className="bb-phone" data-testid="bb-phone" data-state="locked">
          <div className="bb-phone-cat">{g.category!.prompt}</div>
          <motion.div className="bb-phone-locked" data-testid="bb-locked" initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring.pop}>
            <div className="label" style={{ color: 'inherit' }}>🔒 You locked in at</div>
            <div className="display bb-phone-num">{g.myLock.bid}</div>
            <div style={{ fontWeight: 750 }}>Win {signed(g.myLock.bid * g.stakes.multiplier)} · lose {signed(-g.myLock.bid * g.stakes.multiplier)}</div>
          </motion.div>
          <p className="bb-phone-note">Waiting for bidding to close… Keep a straight face.</p>
        </div>
      );
    }
    const lock = async () => {
      buzzHaptic(30);
      // Sends exactly the number on screen; the server never upgrades it to a newer bid.
      await act.run({ type: 'game', action: { type: 'lock', categoryId: g.category!.id, bid } });
    };
    return (
      <div className="bb-phone" data-testid="bb-phone" data-state="bidding">
        <div className="bb-phone-cat" data-testid="bb-phone-category">{g.category!.prompt}</div>
        <div className="bb-phone-card">
          <div className="label" style={{ color: 'inherit' }}>Current bid</div>
          <motion.div key={bid} className="display bb-phone-num" data-testid="bb-phone-bid" initial={{ scale: 1.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 16 }}>
            {bid}
          </motion.div>
          <div className="bb-phone-stakes"><span className="win">{signed(bid * g.stakes.multiplier)}</span><span className="lose">{signed(-bid * g.stakes.multiplier)}</span></div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>Double stakes: win or lose twice your bid</div>
          <div style={{ fontWeight: 750 }}>{bid} {bid === 1 ? 'answer' : 'answers'} in {bid * g.secondsPerBid}s</div>
        </div>
        {act.err && <div className="error-text" role="alert" data-testid="bb-lock-error">{act.err}</div>}
        <button className="btn btn-block btn-xl bb-lock" data-testid="bb-lock" disabled={act.busy} onClick={() => void lock()}>
          Lock in {bid}
        </button>
      </div>
    );
  }

  // Bidding closed: public outcome + my own bid only.
  const mine = g.myLock?.bid ?? null;
  const youBid = mine !== null ? `You bid ${mine}.` : '';
  if (g.phase === 'result') {
    const d = g.result!.deltas.find((x) => x.pid === g.me);
    const pts = d?.points ?? 0;
    const myPred = g.result!.predictions?.find((x) => x.pid === g.me);
    const line = myPred
      ? myPred.pick === null
        ? 'No prediction this time.'
        : `${PICK[myPred.pick].title}: ${myPred.points > 0 ? 'you called it!' : myPred.points < 0 ? 'wrong call.' : 'no points.'}`
      : pts > 0 ? 'You won your bid!' : pts < 0 ? 'You lost your bid.' : 'No points this category.';
    return (
      <motion.div className={`result ${pts > 0 ? 'good' : 'bad'}`} data-testid="player-result" data-points={pts} initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring.pop}>
        <div className="display" style={{ fontSize: 64 }}>{signed(pts)}</div>
        <div style={{ fontWeight: 750 }}>{line} {youBid}</div>
      </motion.div>
    );
  }
  if (g.phase === 'challenge') {
    const ch = g.challenge!;
    const me = ch.pid === g.me;
    const P = g.predictions;
    // Final amendment §6.2: the other two call it before the clock starts.
    if (P && P.predictors.includes(g.me) && ch.startedAt === null) return <Predict g={g} client={client} bidder={name(ch.pid)} />;
    if (P && me && ch.startedAt === null)
      return (
        <div className="bb-phone" data-testid="bb-phone" data-state="awaiting-predictions">
          <div className="bb-phone-card">
            <div className="label" style={{ color: 'inherit' }}>Highest bid — you’re up!</div>
            <div className="display" style={{ fontSize: 30, lineHeight: 1 }}>{ch.text}</div>
            <div style={{ fontWeight: 750 }}>The others are deciding: are they backing you… or calling bullshit?</div>
            <div style={{ fontWeight: 650 }}>Win {signed(ch.target * g.stakes.multiplier)} · lose {signed(-ch.target * g.stakes.multiplier)}</div>
          </div>
        </div>
      );
    return (
      <div className="bb-phone" data-testid="bb-phone" data-state="challenge">
        <div className="bb-phone-card">
          <div className="label" style={{ color: 'inherit' }}>{me ? 'Highest bid — you’re up!' : `Highest bid: ${name(ch.pid)}`}</div>
          <div className="display" style={{ fontSize: 30, lineHeight: 1 }}>{ch.text}</div>
          <ChallengeClock client={client} deadline={ch.deadline} startedAt={ch.startedAt} seconds={ch.seconds} />
          <div style={{ fontWeight: 750 }}>{me ? 'Answer out loud!' : 'Watch the TV.'} {youBid}</div>
        </div>
      </div>
    );
  }
  // Sudden death
  const sd = g.sd!;
  const inIt = sd.order.includes(g.me);
  const out = inIt && !sd.alive.includes(g.me);
  const myTurn = sd.current === g.me && sd.deadline !== null;
  return (
    <div className="bb-phone" data-testid="bb-phone" data-state="suddenDeath">
      <div className={`bb-phone-card${myTurn ? ' bb-my-turn' : ''}`}>
        <div className="label" style={{ color: 'inherit' }}>Sudden death · tied at {sd.bid}</div>
        <div className="display" style={{ fontSize: 34, lineHeight: 1 }}>
          {!inIt ? 'Not your fight' : out ? 'You’re out' : myTurn ? 'Your turn — answer!' : 'You’re in sudden death'}
        </div>
        <div style={{ fontWeight: 750 }}>{g.category!.prompt}</div>
        <div style={{ fontWeight: 650 }}>{youBid}</div>
      </div>
    </div>
  );
}

export const PICK: Record<BbPick, { title: string; emoji: string; line: string }> = {
  back: { title: 'Back Your Boy', emoji: '🤝', line: 'They’ll do it.' },
  bs: { title: 'Calling Bullshit', emoji: '🚩', line: 'No chance.' },
};

/** The private prediction: two big, unmistakable choices, then one confirm. Stakes in plain sight. */
function Predict({ g, client, bidder }: { g: BbPlayerView; client: ShowClient; bidder: string }) {
  const act = useAction(client);
  const [pick, setPick] = useState<BbPick | null>(null);
  const ch = g.challenge!;
  const k = g.stakes;
  if (g.myPrediction)
    return (
      <div className="bb-phone" data-testid="bb-phone" data-state="predicted">
        <motion.div className={`bb-pred bb-pred-${g.myPrediction.pick ?? 'none'} bb-pred-locked`} data-testid="bb-predicted" initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring.pop}>
          <div className="label" style={{ color: 'inherit' }}>🔒 Your call on {bidder}</div>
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
    await act.run({ type: 'game', action: { type: 'predict', index: g.index, pick } });
  };
  const odds = (p: BbPick) => (p === 'back' ? [k.backPass, k.backFail] : [k.bsPass, k.bsFail]);
  return (
    <div className="bb-phone" data-testid="bb-phone" data-state="predict">
      <div className="bb-phone-cat">{bidder} must {ch.text.replace(/^Name/, 'name')}</div>
      <div className="bb-pred-q display">Can {bidder} do it?</div>
      <div className="bb-think-fast" data-testid="bb-think-fast">⚡ Think fast — every second you take is thinking time for {bidder}.</div>
      {(['back', 'bs'] as const).map((p) => {
        const [ok, bad] = odds(p);
        return (
          <button key={p} type="button" className={`bb-pred bb-pred-${p}`} aria-pressed={pick === p} data-testid={`bb-predict-${p}`} onClick={() => setPick(p)}>
            <span className="bb-pred-emoji">{PICK[p].emoji}</span>
            <span className="display bb-pred-title">{PICK[p].title}</span>
            <span className="bb-pred-line">{PICK[p].line}</span>
            <span className="bb-pred-odds">
              <span>If {bidder} succeeds <b>{signed(ok)}</b></span>
              <span>If {bidder} fails <b>{signed(bad)}</b></span>
            </span>
          </button>
        );
      })}
      {act.err && <div className="error-text" role="alert">{act.err}</div>}
      <button className="btn btn-block btn-xl bb-lock" data-testid="bb-predict-lock" disabled={!pick || act.busy} onClick={() => void lock()}>
        {pick ? `Lock in: ${PICK[pick].title}` : 'Pick one'}
      </button>
    </div>
  );
}

function ChallengeClock({ client, deadline, startedAt, seconds }: { client: ShowClient; deadline: number | null; startedAt: number | null; seconds: number }) {
  const now = useServerNow(client, 250);
  if (startedAt !== null && now < startedAt) return <div className="display bb-phone-num" style={{ fontSize: 44 }}>Predictions…</div>;
  const left = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : seconds;
  return <div className="display bb-phone-num" style={{ fontSize: 80 }}>{deadline ? (left > 0 ? `${left}s` : 'TIME') : `${seconds}s`}</div>;
}
