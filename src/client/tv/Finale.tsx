/**
 * THE GRAND FINALE router (12 Dec, docs/30-grand-finale.md). The previous
 * prerecorded-trailer finale is retired: Night in Numbers (held) → the
 * narrated introduction → third place → the champion → final standings, each
 * started by the Host. The scenes live in ./finale/. Then the closing credits,
 * which end on a held sign-off (nothing closes until the Host does).
 */
import { motion } from 'motion/react';
import type { CSSProperties } from 'react';
import { brand } from '../../config/brand';
import type { TvView } from '../../shared/types';
import { ShowLogo } from '../components/ShowLogo';
import { Particles } from '../components/Particles';
import { useServerNow, type ShowClient } from '../net/client';
import { goldText } from './Awards';
import { GrandFinaleScene } from './finale/GrandFinale';
import { NightInNumbers } from './finale/NightInNumbers';
import { CREAM, GOLD, full } from './kit';

export function TvFinale({ view, client }: { view: TvView; client: ShowClient }) {
  const f = view.production.finale;
  if (!f) return null;
  if (f.step === 'retro') return <NightInNumbers view={view} client={client} />;
  return <GrandFinaleScene view={view} client={client} />;
}

// ---------------------------------------------------------------- credits

const rollStyle: CSSProperties = { textAlign: 'center', color: CREAM };

const ROLL_S = 55;

export function TvCredits({ view, client }: { view: TvView; client: ShowClient }) {
  const c = view.production.credits;
  const now = useServerNow(client, 1000);
  const games = view.lineup.filter((g) => g.implemented);
  if (!c) return null;
  const host = view.production.hostFullName;
  // After the roll: the sign-off holds (logo, the champion's night, the date) until the Host closes the show.
  if (now - c.at > ROLL_S * 1000)
    return (
      <div style={{ ...full, background: 'radial-gradient(ellipse 70% 60% at 50% 45%, #241a08, #050403 75%)' }} data-testid="tv-credits" data-stage="signoff">
        <Particles preset="gold" intensity={0.7} />
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 2 }} style={{ position: 'absolute', left: 0, right: 0, top: 170, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <ShowLogo width={860} animate={false} testid="credits-signoff-logo" />
          <div className="display" style={{ ...goldText(150), textTransform: 'uppercase', marginTop: 40 }}>{brand.signOff}</div>
          <div className="serif" style={{ fontSize: 44, color: CREAM, marginTop: 22, opacity: 0.85 }}>{brand.showDate} · Goodnight.</div>
        </motion.div>
      </div>
    );
  return (
    <div style={{ ...full, background: '#050403' }} data-testid="tv-credits">
      <Particles preset="snow" intensity={0.5} />
      <motion.div initial={{ y: 1100 }} animate={{ y: -2900 }} transition={{ duration: ROLL_S, ease: 'linear' }} style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
        <div style={rollStyle}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <ShowLogo width={900} animate={false} testid="credits-logo" />
          </div>
          <div className="serif" style={{ fontSize: 50, marginTop: 10 }}>{brand.showDate}</div>
          <Credit role="Hosted, directed and unnecessarily overproduced by" names={[host]} />
          <Credit role="Starring" names={c.contestants.map((x) => x.name)} />
          <Credit role="Featuring" names={games.map((g) => g.title)} small />
          <Credit role="The Headmaster Rule" names={[`${view.production.hostName}’s hand, on his head`]} />
          <Credit role="Laws of the land" names={['Passed, broken and repealed by everyone present']} />
          <Credit role="Music & sound" names={['Composed and synthesised in-house, at considerable expense to nobody']} small />
          <Credit role="Legal" names={['No intellectual reputations were preserved in the making of this programme.', 'Every forfeit was a shot. Diplomatic Immunity was the only way out.']} small />
          <div className="display" style={{ ...goldText(220), textTransform: 'uppercase', marginTop: 260 }}>{brand.signOff}</div>
        </div>
      </motion.div>
    </div>
  );
}

function Credit({ role, names, small }: { role: string; names: string[]; small?: boolean }) {
  return (
    <div style={{ marginTop: 130 }}>
      <div className="label" style={{ fontSize: 34, color: GOLD, letterSpacing: '0.2em' }}>{role}</div>
      {names.map((n) => (
        <div key={n} className="display" style={{ fontSize: small ? 54 : 90, lineHeight: 1.1, textTransform: small ? undefined : 'uppercase', marginTop: 8 }}>{n}</div>
      ))}
    </div>
  );
}
