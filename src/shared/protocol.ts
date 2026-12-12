import type { AnyView, Role, ShowMode } from './types';
import type { IntroReaction } from './production';

/** Messages from clients to the server. */
export type ClientMessage =
  | { t: 'hello'; token?: string | null; rehearsalToken?: string | null; page: string }
  | { t: 'auth'; pin: string; as: 'host' | 'tv' }
  /** Claim a preset roster identity (alise / keisha / keira). The profile follows. */
  | { t: 'join'; sessionId: string; rosterId: string }
  | { t: 'claim'; sessionId: string; contestantId: string }
  | { t: 'act'; id: string; action: ShowAction }
  | { t: 'ping'; c: number; rtt?: number | null }
  /** TV only: decode results for music media (readiness check). */
  | { t: 'media'; reports: { src: string; ok: boolean; durationSec: number | null; error: string | null }[] };

/** Messages from the server to clients. */
export type ServerMessage =
  | { t: 'welcome'; role: Role; contestantId?: string; mode: ShowMode; clear?: ShowMode | null }
  | { t: 'token'; token: string; role: Role; contestantId?: string; mode?: ShowMode }
  | { t: 'state'; view: AnyView }
  | { t: 'ack'; id: string }
  | { t: 'nack'; id: string; reason: string }
  | { t: 'error'; reason: string; code?: string }
  | { t: 'pong'; c: number; s: number };

/** Show-level host actions. Game actions are wrapped in `game`. */
export type ShowAction =
  | { type: 'show.startTrailer' }
  | { type: 'show.introduceGame' }
  | { type: 'show.startGame' }
  | { type: 'show.finishGame' }
  | { type: 'show.newSession' }
  | { type: 'show.removeContestant'; contestantId: string }
  | { type: 'show.releaseSeat'; contestantId: string }
  | { type: 'show.undo'; rev: number }
  | { type: 'show.jumpToGame'; gameIndex: number; resetScores?: boolean }
  | { type: 'show.enterRehearsal' }
  | { type: 'show.skipGame' }
  /** Phase 3: the Wheel of Chaos (start, open the spins, finish/seal). */
  | { type: 'show.wheel' }
  | { type: 'show.wheelOpen' }
  | { type: 'show.wheelDemo'; step: number }
  | { type: 'show.wheelFinish' }
  /** Automated tests only (QB_TEST_TIMINGS): give a contestant a power. */
  | { type: 'test.givePower'; contestantId: string; kind: import('./chaos').PowerKind }
  /** Phase 2.2 (rehearsal only): make a roster seat simulated or real (lobby). */
  | { type: 'show.simSeat'; contestantId: string; sim: boolean }
  /** Phase 2.2 (rehearsal only): back to the lobby with everyone still seated; scores, rules and stats cleared. */
  | { type: 'show.rehearsalReset' }
  | { type: 'admin.importGuestBank'; text: string }
  | { type: 'show.exitRehearsal' }
  /** Phase 2.1 opening ceremony: skip/recover the trailer, host start, recovery overrides, continue to the welcome. */
  | { type: 'show.skipTrailer' }
  | { type: 'show.startHostIntro' }
  | { type: 'show.introEndApplause'; instance?: number }
  | { type: 'show.nextIntro'; instance?: number }
  | { type: 'show.replayIntro'; instance?: number }
  | { type: 'show.continueShow' }
  | { type: 'show.headmaster' }
  | { type: 'show.introStage'; stage: 'title' | 'demo' | 'ready' }
  | { type: 'show.demoStep'; step: number }
  | { type: 'show.revealRound' }
  | { type: 'show.replayRound' }
  | { type: 'show.leaderboard' }
  | { type: 'show.skipLeaderboard' }
  | { type: 'show.startAwards' }
  | { type: 'show.revealAward' }
  | { type: 'show.nextAward' }
  | { type: 'show.startFinale' }
  | { type: 'show.finaleStep'; step: 'intro' | 'podium' | 'third' | 'champion' | 'standings'; force?: boolean }
  /** Rehearsal only: scores that produce this exact final order (1st, 2nd, 3rd), then straight to "all games done". */
  | { type: 'show.rehearseFinale'; order: string[] }
  /** 12 Dec room lighting (handled by the server's lighting service, never the show engine). */
  | { type: 'lighting.set'; enabled: boolean }
  | { type: 'lighting.restore' }
  | { type: 'lighting.recapture' }
  | { type: 'lighting.test'; kind: string; contestantId?: string | null }
  | { type: 'lighting.identify'; zone: string }
  | { type: 'lighting.swap' }
  | { type: 'show.tiebreak'; order: string[] | null }
  | { type: 'show.credits' }
  // Phase 3.3
  | { type: 'show.declassified' }
  | { type: 'show.declassifiedStep'; step: number }
  | { type: 'show.forceReady'; contestantId: string }
  | { type: 'show.simMission'; kind: 'claim' | 'meeting' }
  | { type: 'show.practice' }
  | { type: 'show.endPractice' }
  | { type: 'show.resetProfile'; contestantId: string }
  | { type: 'show.hostPhoto'; portrait: string | null }
  | { type: 'show.houseRules' }
  | { type: 'show.announceFirstRule' }
  /** The Host's Disciplinary Powers explainer (after the House Rules, before the first wheel). */
  | { type: 'show.disciplinaryPowers' }
  | { type: 'show.playTrailer' }
  | { type: 'show.roundDraw' }
  | { type: 'show.roundRule' }
  | { type: 'show.endRound' }
  | { type: 'game'; action: { type: string; [k: string]: unknown } }
  /** Contestant phone: registration profile. */
  | { type: 'profile'; action: { type: 'submit'; name: string; colour: string; quote: string; portrait: string | null } | { type: 'edit' } | { type: 'onboard'; step: 'orientation' | 'briefing' | 'ready' } }
  /** TV only: an owner video/audio slot finished (or failed) — moves the show on with no extra host click. */
  | { type: 'tv.mediaEnded'; slot: 'openingTrailer' | 'finaleTrailer'; startedAt: number }
  /** TV only (Phase 2.1): an introduction reached its name reveal, or its minimum applause finished. */
  | { type: 'tv.introCue'; instance: number; cue: 'reveal' | 'applauseDone' }
  /** Contestant phone (Phase 2.1): hand the ceremony on after a live self-introduction. */
  | { type: 'ceremony'; action: { type: 'handover'; instance: number } | { type: 'react'; instance: number; kind: IntroReaction } }
  /** Whole-show layer (host: rules, rule breaks, overlays…; players: House Rule proposals). */
  | { type: 'social'; action: { type: string; [k: string]: unknown } };
