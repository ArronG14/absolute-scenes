/**
 * The host's production desk (Phase 2 §3): what's on the TV, the host's cue,
 * what's next, and the ONE primary action for this moment (plus a few
 * secondary ones). Computed on the server from state so the iPad never has to
 * know the running order.
 */
import { SHOW_CONFIG, actOf } from '../config/show';
import { DEMO_STEPS } from '../config/demos';
import type { ShowAction } from '../shared/protocol';
import type { LineupView, ShowState } from '../shared/types';
import type { EngineEnv } from './show';
import { CEREMONY_HOST_INDEX } from '../shared/production';
import { actGames, leaderboardGames } from './lineup';
import { WHEEL_POWERS } from '../shared/chaos';
import { HOST_ID } from '../shared/social';
import { readiness } from './missions';
import { computePodium } from './production';
import { narrationTarget } from '../shared/finale';
const POWER_COUNT = WHEEL_POWERS.length;
const POWER_WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][POWER_COUNT] ?? String(POWER_COUNT);

export interface ProductionCopy {
  cues: Record<string, string>;
  games: Record<string, { tagline: string; talkingPoints: string[] }>;
}

/** `holdUntil` (server time): the desk shows the button dimmed with a countdown until then (a narration is playing). */
type Btn = { label: string; action: ShowAction; testid: string; holdUntil?: number | null };

const OVERLAY_NAMES: Record<string, string> = {
  cardsIntro: 'the Host’s Disciplinary Powers',
  freedom: 'Buy Your Freedom',
  ruleBreak: 'the rule break',
  headmaster: 'the detention',
  immunityWaived: 'Diplomatic Immunity',
  pointsAdjust: 'the points award',
  bounty: 'the bounty poster',
  card: 'a disciplinary card',
  powerActivated: 'a power going off',
  accusation: 'the report verdict',
  ruleAnnounce: 'the House Rule proclamation',
  ruleRepealed: 'the repeal',
  shotTime: 'Shot Time',
  var: 'the VAR check',
  breakingNews: 'Breaking News',
  leaderboard: 'the leaderboard',
  houseRules: 'the House Rules board',
  tvMessage: 'your TV message',
  technical: 'Technical difficulties',
  bountyTutorial: 'the bounty explainer',
  powerTutorial: 'a new power’s explainer',
  memory: 'Were You Paying Attention? (results)',
  missionClaim: 'the mission verdict',
  emergency: 'the emergency meeting verdict',
};

const fill = (t: string | undefined, vars: Record<string, string>) => (t ?? '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

export function deskFor(s: ShowState, env: EngineEnv, lineup: LineupView[], safe: boolean, gameComplete = false) {
  const p = s.production!;
  const soc = s.social!;
  const copy = env.copy ?? { cues: {}, games: {} };
  const cue = (k: string, vars: Record<string, string> = {}) => fill(copy.cues[k], vars);
  const entry = lineup[s.gameIndex];
  const gName = entry ? `Game ${entry.code} · ${entry.title}` : '';
  let nowShowing = '';
  let cueText = '';
  let upNext = '';
  let primary: Btn | null = null;
  const secondary: Btn[] = [];
  const btn = (label: string, action: ShowAction, testid = 'host-primary'): Btn => ({ label, action, testid });

  const wheelDone = (i: number) => !!soc.chaos?.wheelsDone.includes(i);
  const nextGameLabel = () => {
    if (!entry) return 'The awards ceremony';
    if (!entry.implemented) return `${gName} (parked)`;
    const act = actOf(entry.id);
    return act && !p.actsShown.includes(act.id) ? `${act.title}: ${act.subtitle}` : gName;
  };

  switch (s.phase) {
    case 'lobby': {
      // Phase 3.3: ready = profile + phone tour + confidential briefing read + I'M READY.
      const rd = readiness(s);
      const ready = Object.values(rd).filter((x) => x === 'ready').length;
      const all = ready === SHOW_CONFIG.roster.length;
      nowShowing = all ? 'ALL CONTESTANTS READY' : `Registration · ${ready} of ${SHOW_CONFIG.roster.length} ready`;
      cueText = all ? cue('lobbyReady') : cue('lobby');
      upNext = 'The opening trailer';
      if (all) primary = btn('Start the show ▶', { type: 'show.startTrailer' });
      break;
    }
    case 'trailer':
      nowShowing = soc.trailerAt ? 'Opening trailer (rolling)' : 'Opening trailer (ready)';
      cueText = cue('trailer');
      upNext = 'Alise’s introduction (starts by itself 2 s after the trailer ends)';
      if (!soc.trailerAt) primary = btn('▶ Roll the opening trailer', { type: 'show.playTrailer' }, 'host-play-trailer');
      secondary.push(btn('Skip trailer → introductions', { type: 'show.skipTrailer' }, 'host-skip-trailer'));
      break;
    case 'contestantIntros': {
      const c = p.ceremony;
      if (!c) break;
      const inst = c.instance;
      const person = s.contestants[c.index];
      const isHost = c.index >= CEREMONY_HOST_INDEX;
      const name = isHost ? (env.whole.hostFullName ?? env.whole.hostName) : (person?.actualName ?? '');
      const nextName = s.contestants[c.index + 1]?.actualName;
      if (c.step === 'hostReady') {
        nowShowing = 'TV black · the contestants are done';
        cueText = cue('hostReady');
        upNext = 'Your grand entrance (01:26 + ~18 s applause)';
        primary = btn('🎤 Start my introduction', { type: 'show.startHostIntro' }, 'host-start-my-intro');
        break;
      }
      if (isHost) {
        nowShowing = c.step === 'hold' ? 'Your host card (holding)' : c.revealedAt ? 'Your entrance · applause' : 'Your entrance · narration';
        cueText = cue(c.step === 'hold' ? 'hostHold' : 'hostIntro');
        upNext = 'Your live welcome';
        if (c.step === 'hold' || c.revealedAt) primary = btn('Continue show ▶', { type: 'show.continueShow' }, 'host-continue-show');
        if (c.step === 'playing') secondary.push(btn('⏹ End applause', { type: 'show.introEndApplause', instance: inst }, 'host-end-applause'));
        secondary.push(btn('↺ Replay my introduction', { type: 'show.replayIntro', instance: inst }, 'host-replay-intro'));
        break;
      }
      const num = c.index + 1;
      if (c.step === 'playing') {
        nowShowing = `Contestant ${num} · ${name} — ${c.revealedAt ? 'applause' : 'recorded introduction'}`;
        cueText = cue('ceremonyPlaying', { name });
      } else {
        nowShowing = `Contestant ${num} · ${name} — live self-introduction`;
        cueText = cue('ceremonyLive', { name });
      }
      upNext = nextName ? `${nextName} (after ${name} taps her button)` : `Host-ready (after ${name} taps Continue)`;
      if (c.step === 'playing') secondary.push(btn('⏹ End applause', { type: 'show.introEndApplause', instance: inst }, 'host-end-applause'));
      secondary.push(btn(`↺ Replay ${name}`, { type: 'show.replayIntro', instance: inst }, 'host-replay-intro'));
      secondary.push(btn(nextName ? `Hand over for ${name} → ${nextName}` : `Hand over for ${name} → host-ready`, { type: 'show.nextIntro', instance: inst }, 'host-next-intro'));
      break;
    }
    case 'hostEntrance':
      // Director's Cut opening: welcome (holds) → Headmaster Rule → House Rules → LEFT HAND ONLY → the wheel
      // explainer → the power demos → first wheel → Act I → Game 1.
      nowShowing = 'Your live welcome (holding screen)';
      cueText = cue('hostEntrance');
      upNext = 'The Headmaster Rule';
      primary = btn('The Headmaster Rule ▶', { type: 'show.headmaster' }, 'host-headmaster-rule');
      break;
    case 'headmaster':
      nowShowing = 'The Headmaster Rule';
      cueText = cue('headmaster');
      if (!soc.firstRuleAt) {
        upNext = 'House Rules';
        primary = btn('House Rules ▶', { type: 'show.houseRules' }, 'host-house-rules');
      } else {
        upNext = nextGameLabel();
        primary = btn(`${nextGameLabel()} ▶`, { type: 'show.introduceGame' });
      }
      break;
    case 'actTitle': {
      const act = SHOW_CONFIG.acts.find((a) => a.id === p.actId);
      nowShowing = act ? `${act.title}: ${act.subtitle}` : 'Act title';
      cueText = cue('actTitle', { act: act?.title ?? '', subtitle: act?.subtitle ?? '' });
      upNext = gName;
      // Game 1's wheel belongs to the opening segment (offered there; skipping it there is final).
      if (!wheelDone(s.gameIndex) && s.gameIndex > 0) {
        upNext = `The Wheel of Chaos, then ${gName}`;
        primary = btn('🎡 The Wheel of Chaos ▶', { type: 'show.wheel' }, 'host-wheel');
        secondary.push(btn(`Skip the wheel → ${gName}`, { type: 'show.introduceGame' }, 'host-wheel-skip'));
      } else primary = btn(`${gName} ▶`, { type: 'show.introduceGame' });
      break;
    }
    case 'gameIntro': {
      const gi = p.gameIntro;
      const steps = DEMO_STEPS[entry?.id ?? ''] ?? 1;
      const houseRulesNext = false; // Director's Cut: House Rules are part of the opening segment now
      if (gi.stage === 'title') {
        nowShowing = `${gName} · title sequence`;
        cueText = cue('gameTitle', { game: entry?.title ?? '' });
        upNext = 'How-to-play demo';
        primary = btn('Show the demo ▶', { type: 'show.introStage', stage: 'demo' }, 'host-show-demo');
      } else if (gi.stage === 'demo') {
        nowShowing = `${gName} · demo step ${gi.demoStep + 1} of ${steps}`;
        cueText = cue('gameDemo');
        const last = gi.demoStep + 1 >= steps;
        upNext = last ? (houseRulesNext ? 'House Rules' : 'Ready to play') : `Demo step ${gi.demoStep + 2}`;
        primary = !last
          ? btn('Next demo step ▶', { type: 'show.demoStep', step: gi.demoStep + 1 }, 'host-demo-next')
          : houseRulesNext
            ? btn('House Rules ▶', { type: 'show.houseRules' }, 'host-house-rules')
            : btn('Ready to play ▶', { type: 'show.introStage', stage: 'ready' }, 'host-ready');
        secondary.push(btn('↺ Replay step', { type: 'show.demoStep', step: gi.demoStep }, 'host-demo-replay'));
        if (gi.demoStep > 0) secondary.push(btn('◀ Previous step', { type: 'show.demoStep', step: gi.demoStep - 1 }, 'host-demo-prev'));
        if (!last) secondary.push(houseRulesNext ? btn('Skip demo → House Rules', { type: 'show.houseRules' }, 'host-demo-skip') : btn('Skip demo → ready', { type: 'show.introStage', stage: 'ready' }, 'host-demo-skip'));
      } else {
        nowShowing = `${gName} · ready to play`;
        cueText = cue('gameReady');
        upNext = 'The game';
        primary = houseRulesNext ? btn('House Rules ▶', { type: 'show.houseRules' }, 'host-house-rules') : btn('Start game ▶', { type: 'show.startGame' }, 'host-start-game');
        secondary.push(btn('↺ Replay the demo', { type: 'show.introStage', stage: 'demo' }, 'host-demo-again'));
      }
      break;
    }
    case 'houseRulesIntro':
      nowShowing = 'House Rules explained';
      cueText = soc.firstRuleAt ? cue('houseRulesAnnounced') : cue('houseRules');
      upNext = soc.firstRuleAt ? 'Ready to play Game 1' : 'LEFT HAND ONLY';
      // Straight after the House Rules: the Host's Disciplinary Powers (yellow / red cards), explained once.
      if (soc.firstRuleAt && !soc.cardsIntroAt) {
        cueText = 'The House Rules are not a shield. Introduce your yellow and red cards — then on to the Wheel of Chaos.';
        upNext = 'The Host’s Disciplinary Powers, then the Wheel of Chaos';
        primary = btn('🟨🟥 The Host’s Disciplinary Powers ▶', { type: 'show.disciplinaryPowers' }, 'host-disciplinary-powers');
        if (!wheelDone(s.gameIndex)) {
          secondary.push(btn('Skip → 🎡 The Wheel of Chaos', { type: 'show.wheel' }, 'host-wheel'));
          secondary.push(btn(`Skip the wheel → ${nextGameLabel()}`, { type: 'show.introduceGame' }, 'host-wheel-skip'));
        }
        break;
      }
      if (soc.firstRuleAt && !wheelDone(s.gameIndex)) {
        upNext = `The Wheel of Chaos: how it works, the ${POWER_WORD} powers, then everyone spins`;
        primary = btn('🎡 The Wheel of Chaos ▶', { type: 'show.wheel' }, 'host-wheel');
        secondary.push(btn(`Skip the wheel → ${nextGameLabel()}`, { type: 'show.introduceGame' }, 'host-wheel-skip'));
        break;
      }
      primary = soc.firstRuleAt
        ? btn('Ready to play ▶', { type: 'show.introStage', stage: 'ready' }, 'host-ready')
        : btn(`Announce ${env.whole.firstRule.title} ▶`, { type: 'show.announceFirstRule' }, 'host-first-rule');
      break;
    case 'wheel': {
      const w = soc.chaos?.wheel;
      const spun = w ? Object.keys(w.spins).length : 0;
      const n = s.contestants.length;
      nowShowing = `🎡 The Wheel of Chaos${w?.stage === 'spinning' ? ` · ${spun} of ${n} spun` : w?.stage === 'done' ? ' · sealed' : w?.stage === 'demos' ? ` · power ${(w.demo ?? 0) + 1} of ${POWER_COUNT}` : ''}`;
      upNext = w?.then === 'ready' ? 'Game 1 — ready to play' : nextGameLabel();
      if (!w || w.stage === 'intro') {
        cueText = `Explain the wheel: one new secret power each before every round; save them, duplicates allowed, single use; nobody knows what anyone else holds. Then the ${POWER_WORD} powers.`;
        upNext = `The ${POWER_WORD} powers`;
        primary = btn(`The ${POWER_WORD} powers ▶`, { type: 'show.wheelDemo', step: 0 }, 'host-wheel-demos');
        secondary.push(btn('Skip the powers → open the wheel', { type: 'show.wheelOpen' }, 'host-wheel-open'));
      } else if (w.stage === 'demos') {
        const d = w.demo ?? 0;
        cueText = 'Explain this power in your own words — move on when you’re ready.';
        if (d + 1 < POWER_COUNT) {
          upNext = `Power ${d + 2} of ${POWER_COUNT}`;
          primary = btn(`Next power ▶ (${d + 2}/${POWER_COUNT})`, { type: 'show.wheelDemo', step: d + 1 }, 'host-next-power');
          secondary.push(btn('Skip to the wheel', { type: 'show.wheelOpen' }, 'host-wheel-open'));
        } else {
          upNext = 'Everyone spins';
          primary = btn('🎡 Open the wheel ▶', { type: 'show.wheelOpen' }, 'host-wheel-open');
        }
        if (d > 0) secondary.push(btn('◀ Previous power', { type: 'show.wheelDemo', step: d - 1 }, 'host-prev-power'));
        secondary.push(btn('↺ Replay this power', { type: 'show.wheelDemo', step: d }, 'host-replay-power'));
      } else if (w.stage === 'spinning') {
        cueText = 'Everyone spins on their phone. Prizes are secret until used.';
        if (spun >= n) primary = btn('Seal the wheel ▶', { type: 'show.wheelFinish' }, 'host-wheel-finish');
        else secondary.push(btn('Spin for anyone missing & seal', { type: 'show.wheelFinish' }, 'host-wheel-finish'));
      } else if (w.then === 'introduce' && !soc.competitiveAt) {
        // Phase 4.2: the first wheel closes the opening → Practice Mode, then Game 01.
        cueText = 'Powers sealed. Now a practice: nothing counts — try your controls and grass each other up.';
        upNext = 'Practice Mode, then Game 01';
        primary = btn('🧪 Practice Mode ▶', { type: 'show.practice' }, 'host-practice');
        secondary.push(btn(`Skip practice → ${nextGameLabel()}`, { type: 'show.introduceGame' }, 'host-wheel-next'));
      } else {
        cueText = 'Powers sealed. On with the show.';
        primary = btn(`${w.then === 'ready' ? 'Game 1 — ready to play' : nextGameLabel()} ▶`, { type: 'show.introduceGame' }, 'host-wheel-next');
      }
      break;
    }
    case 'practice': {
      const used = soc.practice?.used ?? {};
      const tried = Object.values(used).reduce((n, x) => n + x.length, 0);
      nowShowing = '🧪 PRACTICE MODE — nothing counts';
      cueText = 'Nothing counts yet. Try out your controls and grass each other up. Demo a called-out report with “Caught by”, VAR, and a practice bounty if you like. (Secret missions aren’t practised — they go live with Game 01.)';
      upNext = `${nextGameLabel()} (${tried} practice ${tried === 1 ? 'try' : 'tries'} so far)`;
      primary = btn('END PRACTICE & BEGIN GAME 01 ▶', { type: 'show.endPractice' }, 'host-end-practice');
      break;
    }
    case 'game':
      nowShowing = `${gName}${soc.paused ? ` · ${soc.paused.kind === 'intermission' ? 'INTERMISSION' : 'PAUSED'}` : ''}`;
      // 11 Dec: no routine "game on" cue mid-game — the cue line only appears when it says something you need.
      cueText = gameComplete ? cue('roundHolding') : '';
      upNext = 'Round complete → the results';
      // The game's own controls carry the ROUND COMPLETE button (testid host-finish-game).
      if (gameComplete) upNext = 'Press ROUND COMPLETE below → the results';
      break;
    case 'roundEnd': {
      const r = soc.rounds.find((x) => x.gameIndex === s.gameIndex);
      const nm = (id: string | null) => r?.scores.find((x) => x.id === id)?.name ?? '';
      nowShowing = r?.stage === 'holding' ? 'ROUND COMPLETE — the results are in' : `${entry?.title ?? ''} · round winner`;
      if (!r || r.stage === 'holding') {
        cueText = cue('roundHolding');
        upNext = 'The round winner';
        primary = btn('Reveal round winner ▶', { type: 'show.revealRound' }, 'host-reveal-round');
        break;
      }
      const tie = r.winners.length > 1;
      if (tie && !r.drawAt && r.ruleMaker) {
        cueText = cue('roundRevealed');
        primary = btn('Spin for the House Rule ▶', { type: 'show.roundDraw' }, 'host-round-draw');
      } else if (r.ruleMaker && r.stage !== 'rule') {
        cueText = cue('roundRevealed');
        primary = btn(`${nm(r.ruleMaker)} writes a House Rule ▶`, { type: 'show.roundRule' }, 'host-round-rule');
      } else {
        cueText = r.ruleMaker ? cue('roundRule', { name: nm(r.ruleMaker) }) : cue('roundRevealed');
        const priv = soc.privileges.find((x) => x.gameIndex === s.gameIndex && !x.bonus && ['open', 'submitted', 'revise'].includes(x.status));
        if (priv?.status === 'submitted') {
          // A rule is waiting: approving it (below, on the desk) is the next step, not skipping on.
          cueText = `${priv.holderName}'s House Rule has arrived — approve & announce, edit, ask for a rewrite or reject it below.`;
          upNext = 'The proclamation on the TV';
          primary = null;
        } else primary = btn(priv ? `Continue — ${priv.holderName} can write it later ▶` : 'Continue ▶', { type: 'show.endRound' }, 'host-round-continue');
      }
      if (primary?.action.type !== 'show.endRound') secondary.push(btn('Skip to the next game ▶', { type: 'show.endRound' }, 'host-round-continue'));
      secondary.push(btn('↺ Replay celebration', { type: 'show.replayRound' }, 'host-round-replay'));
      if (primary) upNext = leaderboardGames(env.whole).includes(entry?.id ?? '') ? 'Scheduled leaderboard reveal' : 'Next game';
      break;
    }
    case 'transition':
      if (p.leaderboardDue) {
        nowShowing = 'Between games';
        cueText = cue('leaderboardDue');
        upNext = nextGameLabel();
        primary = btn('🏆 Reveal the leaderboard', { type: 'show.leaderboard' }, 'host-leaderboard-due');
        secondary.push(btn('Skip this leaderboard', { type: 'show.skipLeaderboard' }, 'host-leaderboard-skip'));
        break;
      }
      nowShowing = entry ? `Next up: ${gName}` : 'All games complete';
      if (!entry) {
        cueText = cue('awardsReady');
        upNext = 'The awards ceremony';
        primary = btn('🏆 Begin the awards ▶', { type: 'show.startAwards' }, 'host-start-awards');
      } else if (!entry.implemented) {
        cueText = cue('parked', { game: gName });
        upNext = lineup[s.gameIndex + 1] ? `Game ${lineup[s.gameIndex + 1].code}` : 'The awards ceremony';
        primary = btn(`Skip ${gName} (parked) ▶`, { type: 'show.skipGame' }, 'host-skip-game');
      } else {
        cueText = cue('transition');
        upNext = nextGameLabel();
        const act = actOf(entry.id);
        if (act && !p.actsShown.includes(act.id)) {
          // Director's Cut order: act title first, then the wheel, then the game.
          upNext = `${act.title}, the Wheel of Chaos, then ${gName}`;
          primary = btn(`${act.title}: ${act.subtitle} ▶`, { type: 'show.introduceGame' });
        } else if (!wheelDone(s.gameIndex)) {
          upNext = `The Wheel of Chaos, then ${nextGameLabel()}`;
          primary = btn('🎡 The Wheel of Chaos ▶', { type: 'show.wheel' }, 'host-wheel');
          secondary.push(btn(`Skip the wheel → ${nextGameLabel()}`, { type: 'show.introduceGame' }, 'host-wheel-skip'));
        } else primary = btn(`${nextGameLabel()} ▶`, { type: 'show.introduceGame' });
      }
      break;
    case 'awards': {
      const a = p.awards;
      const cur = a?.list[a.index];
      if (!a || !cur) {
        nowShowing = 'Awards (none qualified)';
        primary = btn('🗂 DECLASSIFIED ▶', { type: 'show.declassified' }, 'host-declassified');
        secondary.push(btn('Skip DECLASSIFIED → Night in Numbers', { type: 'show.startFinale' }, 'host-start-finale'));
        upNext = 'DECLASSIFIED: the secret missions';
        break;
      }
      nowShowing = `Award ${a.index + 1} of ${a.list.length}: ${cur.title}`;
      if (!a.revealed) {
        cueText = cue('awardIntro', { award: cur.title });
        upNext = `Winner: ${cur.winners.map((w) => w.name).join(' & ')} (${cur.stat})`;
        primary = btn(`Reveal: ${cur.title} ▶`, { type: 'show.revealAward' }, 'host-reveal-award');
      } else if (a.index + 1 < a.list.length) {
        cueText = cue('awardRevealed');
        upNext = a.list[a.index + 1].title;
        primary = btn('Next award ▶', { type: 'show.nextAward' }, 'host-next-award');
      } else {
        cueText = 'The last award is done. Next: DECLASSIFIED — every secret mission revealed.';
        upNext = 'DECLASSIFIED: the secret missions';
        primary = btn('🗂 DECLASSIFIED ▶', { type: 'show.declassified' }, 'host-declassified');
        secondary.push(btn('Skip DECLASSIFIED → Night in Numbers', { type: 'show.startFinale' }, 'host-start-finale'));
      }
      break;
    }
    case 'declassified': {
      const d = p.declassified;
      const n = s.contestants.length;
      const step = d?.step ?? 0;
      const who = (i: number) => s.contestants[i]?.name ?? '';
      nowShowing = step === 0 ? 'DECLASSIFIED · title' : step <= n ? `DECLASSIFIED · ${who(step - 1)}’s dossier` : 'DECLASSIFIED · the secret points';
      cueText = step === 0 ? 'Every secret mission tonight, unsealed. Take them one dossier at a time.' : step <= n ? `Talk through ${who(step - 1)}’s four missions.` : 'Secret totals only — they’ve been added to the championship, but no combined scores until the finale.';
      if (step < n + 1) {
        upNext = step < n ? `${who(step)}’s dossier` : 'The secret points';
        primary = btn(step === 0 ? `Open ${who(0)}’s dossier ▶` : step < n ? `Next: ${who(step)} ▶` : 'The secret points ▶', { type: 'show.declassifiedStep', step: step + 1 }, 'host-declassified-next');
      } else {
        upNext = 'Night in Numbers → the Grand Finale';
        primary = btn('📊 Begin Night in Numbers ▶', { type: 'show.startFinale' }, 'host-start-finale');
      }
      if (step > 0) secondary.push(btn('◀ Back', { type: 'show.declassifiedStep', step: step - 1 }, 'host-declassified-back'));
      break;
    }
    case 'finale': {
      // 12 Dec: every major moment is the host's call; each control holds while its narration plays
      // ("Skip ahead" is the recovery if audio or an animation gets stuck).
      const f = p.finale!;
      const step = f.step === 'podium' ? 'intro' : f.step;
      const hold = (b: Btn): Btn => ({ ...b, holdUntil: f.holdUntil ?? null });
      const podiumNow = computePodium(s, f.tiebreak);
      const tieWarn = (which: 'third' | 'winner') => (narrationTarget(podiumNow, which) ? '' : ' ⚠ That place is TIED — resolve the tie-break below first, or this reveal plays without its narration.');
      const steps: Record<string, [string, string, Btn | null, string]> = {
        retro: ['Night in Numbers', cue('finaleRunning') || 'The night in numbers plays by itself, then holds. Talk it through — then begin the Grand Finale.', hold(btn('👑 Begin the Grand Finale ▶', { type: 'show.finaleStep', step: 'intro' }, 'host-finale-intro')), 'The Grand Finale introduction'],
        intro: ['The Grand Finale — introduction', (cue('podium') || 'The announcer opens the Grand Finale. When it holds, build it up — then reveal third place.') + tieWarn('third'), hold(btn('🥉 Reveal third place ▶', { type: 'show.finaleStep', step: 'third' }, 'host-reveal-third')), 'Third place'],
        third: ['Third place → two contenders remain', (cue('third') || 'Celebrate third place. Two contenders remain — milk it, then crown the champion.') + tieWarn('winner'), hold(btn('🏆 Crown the champion ▶', { type: 'show.finaleStep', step: 'champion' }, 'host-reveal-champion')), 'THE CHAMPION'],
        champion: ['THE CHAMPION', cue('champion') || 'Let it land. Champion first, runner-up alongside.', hold(btn('📊 Final standings ▶', { type: 'show.finaleStep', step: 'standings' }, 'host-final-standings')), 'Final standings'],
        standings: ['Final standings', cue('standings') || 'All three, their places and their scores. Take your time.', btn('🎬 Roll the credits ▶', { type: 'show.credits' }, 'host-credits'), 'Closing credits'],
      };
      [nowShowing, cueText, primary, upNext] = steps[step];
      const next = primary?.action.type === 'show.finaleStep' ? primary.action.step : null;
      if (next) secondary.push(btn('⏭ Skip ahead (narration or animation stuck)', { type: 'show.finaleStep', step: next, force: true }, 'host-finale-skip'));
      break;
    }
    case 'credits':
      nowShowing = 'Closing credits';
      cueText = cue('credits') || 'The credits roll, then hold on the sign-off. Nothing closes until you do.';
      upNext = '—';
      break;
  }

  // A held moment on the TV (proclamation, Shot Time, VAR verdict, leaderboard, news…) waits for the host:
  // make clearing it the desk's main button, so the show never looks frozen. The phase's own next step
  // stays available underneath as a secondary.
  const held = soc.overlays.find(
    (o) =>
      o.shownAt !== null &&
      o.autoMs === null &&
      o.kind !== 'pause' &&
      o.kind !== 'intermission' &&
      !(o.kind === 'accusation' && !o.data.verdict) &&
      !(o.kind === 'var' && !o.data.decision) &&
      // Phase 3.3: these hold for the host's decision first; once decided, Continue clears them.
      !(o.kind === 'memory' && !o.data.results) &&
      !((o.kind === 'missionClaim' || o.kind === 'emergency') && !o.data.verdict),
  );
  // Phase 3.3: a memory challenge / claim / emergency meeting on the TV is the moment.
  const secretOn = soc.overlays.find((o) => o.shownAt !== null && !held && (o.kind === 'memory' || o.kind === 'missionClaim' || o.kind === 'emergency'));
  if (secretOn) {
    if (primary) secondary.unshift({ ...primary, testid: `${primary.testid}-after` });
    primary = null;
    const st = String(secretOn.data.stage ?? '');
    nowShowing = secretOn.kind === 'memory' ? '🧠 WERE YOU PAYING ATTENTION?' : secretOn.kind === 'missionClaim' ? (st === 'var' ? '📹 VAR · mission completion claim' : '🤫 MISSION COMPLETED?') : st === 'meeting' ? '🚨 EMERGENCY MEETING' : '📹 VAR · secret mission exposure';
    cueText =
      secretOn.kind === 'memory'
        ? 'Ten seconds on the clock — it scores itself. Continue once the results are up.'
        : secretOn.kind === 'missionClaim'
          ? (st === 'var' ? 'VAR check on the TV — Approve or Deny below.' : 'Hear them out, then Approve or Deny below — or send it to the VAR first (optional).')
          : st === 'meeting'
            ? 'Let the accuser name ONE specific mission out loud, then start the VAR check below.'
            : 'Confirm or Deny below. Confirm → pick privately which mission was exposed.';
  }
  // Phase 3: a contestant's report waits for the Host's verdict (Guilty / Not guilty on the desk).
  const pendingCase = soc.chaos?.cases.find((k) => k.status === 'pending');
  if (pendingCase && !held) {
    const nm = (id: string) => (id === HOST_ID ? env.whole.hostName : (s.contestants.find((c) => c.id === id)?.name ?? id));
    if (primary) secondary.unshift({ ...primary, testid: `${primary.testid}-after` });
    nowShowing = `🚨 ${nm(pendingCase.reporterId)} reported ${nm(pendingCase.accusedId)} · ${nowShowing}`;
    cueText = `Your verdict: did ${nm(pendingCase.accusedId)} break “${pendingCase.ruleTitle}”? Guilty or Not guilty below.`;
    primary = null;
  }
  if (held && held.kind === 'cardsIntro' && s.phase === 'houseRulesIntro' && primary) {
    // Production acceptance, 10 Dec: the cards explainer stays up at the Host's pace; the next step (the Wheel
    // of Chaos) takes it off the TV itself — no "clear the TV" back to the House Rules screen.
    nowShowing = `On the TV: ${OVERLAY_NAMES.cardsIntro} · ${nowShowing}`;
    cueText = 'Explain the yellow and red cards at your own pace — then on to the Wheel of Chaos.';
  } else if (held) {
    if (primary) secondary.unshift({ ...primary, testid: `${primary.testid}-after` });
    nowShowing = `On the TV: ${OVERLAY_NAMES[held.kind] ?? 'a held moment'} · ${nowShowing}`;
    cueText = 'The TV is holding this moment until you continue.';
    primary = soc.freeze
      ? btn('▶ Resume the game', { type: 'social', action: { type: 'dismissOverlay', overlayId: held.id } }, 'host-overlay-continue')
      : btn('📺 Clear TV ▶', { type: 'social', action: { type: 'dismissOverlay', overlayId: held.id } }, 'host-overlay-continue');
  }

  const games = copy.games[entry?.id ?? ''];
  const showTalking = ['actTitle', 'gameIntro', 'houseRulesIntro', 'game'].includes(s.phase);
  const progress = SHOW_CONFIG.acts.map((a) => ({
    id: a.id,
    numeral: a.numeral,
    title: a.title,
    games: actGames(env.whole, a.games).map((id) => {
      const i = SHOW_CONFIG.lineup.findIndex((g) => g.id === id);
      const done = (soc.rounds ?? []).some((r) => r.gameIndex === i) || i < s.gameIndex;
      return { index: i, code: SHOW_CONFIG.lineup[i].code, title: SHOW_CONFIG.lineup[i].title, done, current: i === s.gameIndex && !['lobby', 'transition', 'awards', 'finale', 'credits'].includes(s.phase), implemented: lineup[i]?.implemented ?? false };
    }),
  }));
  void safe;
  return {
    nowShowing,
    cue: cueText,
    upNext,
    primary,
    secondary,
    talkingPoints: showTalking ? (games?.talkingPoints ?? []) : [],
    progress,
    roundsCompleted: soc.rounds.length,
  };
}
