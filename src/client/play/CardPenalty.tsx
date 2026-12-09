/**
 * The Host's Disciplinary Powers on the offender's phone: after their card has been on the TV, they choose ONE
 * penalty from the card's menu. Never automatic, no timeout; only they (or the Host, as a backup) can choose.
 */
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { PlayerView } from '../../shared/types';
import { useAction } from '../host/shared';
import type { ShowClient } from '../net/client';

export function CardPenalty({ view, client }: { view: PlayerView; client: ShowClient }) {
  const card = view.social?.card;
  const chosen = view.social?.cardChosen ?? null;
  const act = useAction(client);
  const [, tick] = useState(0);
  const showChosen = !card && !!chosen && client.now() - chosen.at < 8000;
  useEffect(() => {
    if (!showChosen) return;
    const t = setTimeout(() => tick((n) => n + 1), 8100 - (client.now() - chosen!.at));
    return () => clearTimeout(t);
  }, [showChosen, chosen?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (showChosen)
    return (
      <div className="consequence-card" data-testid="card-chosen" style={{ background: chosen!.colour === 'red' ? '#e0241b' : '#ffd23f', color: chosen!.colour === 'red' ? '#fff' : '#1a1714', border: '4px solid #1a1714', borderRadius: 14, padding: '10px 14px', fontWeight: 800 }}>
        {chosen!.colour === 'red' ? '🟥' : '🟨'} You chose: {chosen!.label}
      </div>
    );
  if (!card) return null;
  const red = card.colour === 'red';
  return (
    <motion.div
      key={card.id}
      className="consequence-card"
      data-testid="card-penalty"
      data-card={card.colour}
      initial={{ scale: 0.85, rotate: -3, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      style={{ background: red ? '#e0241b' : '#ffd23f', color: red ? '#fff' : '#1a1714', border: '5px solid #1a1714', boxShadow: '8px 8px 0 #1a1714', borderRadius: 18, padding: '16px 16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}
    >
      <div className="display" style={{ fontSize: 40, lineHeight: 1, textTransform: 'uppercase' }}>{red ? '🟥 Red card' : '🟨 Yellow card'}</div>
      <div style={{ fontWeight: 800 }}>Offence: {card.reason}</div>
      <div style={{ fontWeight: 700 }}>Choose your punishment:</div>
      {card.options.map((o) => (
        <button
          key={o.id}
          className="btn btn-block btn-xl"
          data-testid={`card-choose-${o.id}`}
          disabled={act.busy}
          style={{ background: '#fff', color: '#1a1714', border: '4px solid #1a1714', minHeight: 64, fontSize: 22 }}
          onClick={() => void act.run({ type: 'social', action: { type: 'cardPenalty', cardId: card.id, choice: o.id } })}
        >
          {o.shots ? `🥃 Take ${o.shots === 1 ? '1 shot' : `${o.shots} shots`}` : ''}
          {o.shots && o.points ? ' and ' : ''}
          {o.points ? `${o.shots ? 'lose' : 'Lose'} ${o.points} championship points` : ''}
        </button>
      ))}
      {act.err && <div className="error-text">{act.err}</div>}
    </motion.div>
  );
}
