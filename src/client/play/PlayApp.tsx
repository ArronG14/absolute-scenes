import { useState, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { brand } from '../../config/brand';
import { colourById } from '../../shared/palette';
import type { PlayerView } from '../../shared/types';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { useWakeLock } from '../components/useWakeLock';
import { CLIENT_GAMES } from '../games/registry';
import { useShowClient, type ShowClient } from '../net/client';
import './play.css';
import { ForfeitCard, ImmunityExplainer, Intermission, PhoneMoment, PrivilegeCard, RoundEndPhone, RulesButton, RulesSheet, Shield } from './SocialPhone';
import { PickIdentity, ProfileForm, Registered } from './Register';
import { CeremonyPhone } from './CeremonyPhone';
import { ChaosStrip, WheelPhone } from './ChaosPhone';
import { Portrait } from '../components/Portrait';

export function PlayApp() {
  const { client, status, view, error } = useShowClient('play', 'qb.token.player');
  useWakeLock(true);
  if (!view) return <ConnectionBanner status={status} />;
  if (view.role === 'player') {
    return (
      <>
        <ConnectionBanner status={status} compact />
        <PlayerShell view={view} client={client} />
      </>
    );
  }
  if (view.role !== 'guest') return null;
  return (
    <>
      <ConnectionBanner status={status} compact />
      <PickIdentity view={view} client={client} error={error} />
    </>
  );
}

function PlayerShell({ view, client }: { view: PlayerView; client: ShowClient }) {
  const col = colourById(view.me.colour);
  const [rulesOpen, setRulesOpen] = useState(false);
  const entry = view.lineup[view.gameIndex];
  // Registration: the profile form takes the whole phone until submitted.
  if (view.phase === 'lobby' && !view.profile.submitted) return <ProfileForm view={view} client={client} />;
  let content: ReactNode;
  switch (view.phase) {
    case 'lobby':
      content = <Registered view={view} client={client} />;
      break;
    case 'trailer':
      content = <Waiting big="Eyes on the telly" small="The show is about to begin…" />;
      break;
    case 'hostEntrance':
      content = <Waiting big="Welcome!" small="Your host is welcoming everyone. Let the games begin…" />;
      break;
    case 'contestantIntros':
      content = <CeremonyPhone view={view} client={client} />;
      break;
    case 'headmaster':
      content = <Waiting big="The Headmaster Rule" small="Watch the host’s hands. All night." />;
      break;
    case 'actTitle':
      content = <Waiting big="Here we go" small="A new act is starting." />;
      break;
    case 'awards':
      content = <Waiting big="The awards" small="Rehearse your acceptance speech. Just in case." />;
      break;
    case 'finale':
      content = <Waiting big="The finale" small="Eyes on the telly. It all comes down to this." />;
      break;
    case 'credits':
      content = <Waiting big="That’s the show!" small="Thanks for playing." />;
      break;
    case 'houseRulesIntro':
      content = <Waiting big="House Rules" small="Tap RULES at the top any time to check them." />;
      break;
    case 'roundEnd':
      content = <RoundEndPhone view={view} />;
      break;
    case 'gameIntro':
      content = <Waiting big={`Game ${entry?.code ?? view.gameIndex + 1}`} small={`${entry?.title ?? ''} — watch the telly to see how it works.`} />;
      break;
    case 'game': {
      const mod = entry && CLIENT_GAMES[entry.id];
      content = mod ? <mod.Play view={view} client={client} /> : null;
      break;
    }
    case 'transition':
      content = <Waiting big="Breather" small="The next game is on its way." />;
      break;
    case 'wheel':
      content = <WheelPhone view={view} client={client} />;
      break;
  }
  return (
    <div className="play" data-testid="player-shell" style={{ ['--me' as string]: col.hex, ['--me-ink' as string]: col.ink } as CSSProperties}>
      <header className="play-header">
        <Portrait src={view.me.portrait} name={view.me.name} colour={view.me.colour} size={34} border={3} shadow={false} />
        <span className="play-name" data-testid="player-name">{view.me.name}</span>
        <Shield count={view.social?.immunity ?? 0} />
        <RulesButton view={view} onOpen={() => setRulesOpen(!rulesOpen)} />
        {view.mode === 'rehearsal' && <span className="tag">🎭 Rehearsal</span>}
      </header>
      {/* The sheet floats over the game; the game screen stays mounted (no lost lock-ins or buzzes). */}
      {rulesOpen && <RulesSheet view={view} onClose={() => setRulesOpen(false)} />}
      <ChaosStrip view={view} client={client} />
      {view.social?.paused && view.phase === 'game' && !view.social.intermission && <div className="paused-strip" data-testid="player-paused">⏸ Paused — hang tight</div>}
      <PhoneMoment view={view} />
      <ImmunityExplainer view={view} />
      <div className="play-body">
        <ForfeitCard view={view} client={client} />
        <PrivilegeCard view={view} client={client} />
        {view.social?.intermission ? <Intermission reason={view.social.intermission.reason} /> : content}
      </div>
    </div>
  );
}

export function Waiting({ big, small }: { big: string; small?: string }) {
  return (
    <motion.div className="play-waiting" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} data-testid="player-waiting">
      <div className="display" style={{ fontSize: 54, textTransform: 'uppercase' }}>{big}</div>
      {small && <p style={{ fontSize: 20, fontWeight: 650, margin: '10px 0 0' }}>{small}</p>}
    </motion.div>
  );
}
