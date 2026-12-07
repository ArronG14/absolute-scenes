import { motion } from 'motion/react';
import type { SpecPlayerView } from '../../../engine/games/specialistRound/engine';
import { colourById } from '../../../shared/palette';
import type { PlayerView } from '../../../shared/types';
import { spring } from '../../design/motion';
import { useServerNow, type ShowClient } from '../../net/client';
import { Waiting } from '../../play/PlayApp';
import { mmss } from './SpecTv';

type Props = { view: PlayerView; client: ShowClient };

/** Game 07 phone: passive. Who's in the chair, their subject, the clock and counters — no controls, no questions. */
export function SpecPlay({ view, client }: Props) {
  const g = view.game as SpecPlayerView;
  if (!g) return null;
  if (g.leaderboard) {
    const mine = g.leaderboard.find((r) => r.pid === g.me);
    return <Waiting big={mine ? `#${mine.rank} · ${mine.score} pts` : 'Leaderboard'} small="The Specialist leaderboard is on the TV." />;
  }
  const p = g.participants.find((x) => x.id === g.current);
  const mine = g.participants.find((x) => x.id === g.me);
  if (!p || !g.turn) {
    return <Waiting big="Who's next in the chair?" small={mine ? `Your subject: ${mine.subject}${mine.done && mine.summary ? ` · you scored ${mine.summary.correct}` : ''}` : ''} />;
  }
  return <SpecPassive g={g} client={client} name={p.name} subject={p.subject} colour={p.colour} isMe={p.id === g.me} guest={p.guest} />;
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
        <div className="display" style={{ fontSize: 40, textTransform: 'uppercase', lineHeight: 0.95 }}>{name}{guest ? ' (guest)' : ''}</div>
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
