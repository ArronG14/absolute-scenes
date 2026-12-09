/**
 * Phase 2.1 contestant-led opening ceremony (docs/12-phase-2-1.md §B).
 *
 *   trailer ends → [2 s black] Alise narration → reveal → applause → LIVE (her phone)
 *     → she hands over → [2 s black] Keisha … → Keira … → she taps Continue
 *     → HOST READY (TV black) → host taps "Start my introduction"
 *     → [2 s black] host narration → reveal → ~18 s applause → HOLD → Continue show
 *
 * The TV plays each recording and drives the choreography from its actual
 * playback position; it reports the reveal and the end of the minimum
 * applause (`tv.introCue`), which is what unlocks the live speech. Every
 * start/restart bumps `instance`; handovers, TV reports and host overrides
 * carry the instance they were made for, so double taps, retries, stale
 * messages and a second host device can never skip anyone or restart a
 * narration. No scoring, rule or registration side effects.
 */
import { reject } from './errors';
import { CEREMONY_HOST_INDEX, INTRO_REACTIONS, INTRO_REACTION_GAP_MS, INTRO_REACTION_KEEP, type CeremonyState, type IntroReaction, type ProductionState } from '../shared/production';
import type { ShowState } from '../shared/types';

export const ceremonyOf = (p: ProductionState): CeremonyState | null => p.ceremony ?? null;

/** Starts (or restarts) the introduction for person `index` (0–2 contestants, 3 host). */
export function startIntro(s: ShowState, p: ProductionState, index: number, now: number) {
  const prev = p.ceremony;
  p.ceremony = {
    instance: (prev?.instance ?? 0) + 1,
    index,
    step: 'playing',
    at: now,
    revealedAt: null,
    liveAt: null,
    done: prev?.done ?? [],
  };
  if (index < CEREMONY_HOST_INDEX) {
    p.introIndex = index;
    p.introAt = now;
  }
}

/** The contestant (or host) whose name has been revealed is now public on phones and the host desk. */
function markRevealed(s: ShowState, p: ProductionState, c: CeremonyState, now: number) {
  c.revealedAt ??= now;
  const person = s.contestants[c.index];
  if (c.index < CEREMONY_HOST_INDEX && person) p.introduced = [...new Set([...p.introduced, person.id])];
}

/** Applause done (TV) or ended early (host): contestants go live, the host card holds. */
function applauseDone(s: ShowState, p: ProductionState, c: CeremonyState, now: number) {
  markRevealed(s, p, c, now);
  c.step = c.index === CEREMONY_HOST_INDEX ? 'hold' : 'live';
  c.liveAt = now;
}

/** Moves on from contestant `index` (her handover, or the host recovering it for her). */
function handOver(s: ShowState, p: ProductionState, c: CeremonyState, now: number) {
  const person = s.contestants[c.index];
  if (person) {
    markRevealed(s, p, c, now);
    c.done = [...new Set([...c.done, person.id])];
  }
  if (c.index + 1 < Math.min(CEREMONY_HOST_INDEX, s.contestants.length)) {
    startIntro(s, p, c.index + 1, now);
    return;
  }
  // After the last contestant: TV black, waiting for the host to start his own entrance.
  p.ceremony = { ...c, instance: c.instance + 1, index: CEREMONY_HOST_INDEX, step: 'hostReady', at: now, revealedAt: null, liveAt: null };
}

/** TV report: reached the reveal cue, or the minimum applause has finished. */
export function ceremonyTvCue(s: ShowState, p: ProductionState, action: { instance?: unknown; cue?: unknown }, now: number) {
  const c = p.ceremony;
  if (s.phase !== 'contestantIntros' || !c || action.instance !== c.instance) reject('Stale');
  if (c.step !== 'playing') reject('Stale');
  if (action.cue === 'reveal') {
    if (c.revealedAt) reject('Already revealed');
    markRevealed(s, p, c, now);
  } else if (action.cue === 'applauseDone') applauseDone(s, p, c, now);
  else reject('Unknown cue');
}

/** Contestant phone: "Introduce contestant 2/3" or "Continue". Only the active contestant, only while live. */
export function ceremonyPlayer(s: ShowState, p: ProductionState, contestantId: string, action: { type?: unknown; instance?: unknown; kind?: unknown }, now: number) {
  if (action.type === 'react') return ceremonyReact(s, p, contestantId, action, now);
  if (action.type !== 'handover') reject('Unknown action');
  const c = p.ceremony;
  if (s.phase !== 'contestantIntros' || !c) reject('The introductions have finished');
  const me = s.contestants.findIndex((x) => x.id === contestantId);
  if (c.done.includes(contestantId)) reject('You’ve already handed over — take your seat!');
  if (me !== c.index) reject('It isn’t your turn yet');
  if (action.instance !== c.instance) reject('That button was out of date — try again');
  if (c.step !== 'live') reject('Wait until your introduction has finished on the telly');
  handOver(s, p, c, now);
}

/** Host controls during the ceremony (all recovery overrides except Start my introduction / Continue show). */
export function ceremonyHost(s: ShowState, p: ProductionState, action: { type: string; instance?: unknown }, now: number) {
  const c = p.ceremony;
  if (s.phase !== 'contestantIntros' || !c) reject('Not in the introductions');
  // Overrides that act on "this person" carry the instance the host was looking at.
  const fresh = () => {
    if (action.instance !== undefined && action.instance !== c.instance) reject('The introductions have moved on — check the screen');
  };
  switch (action.type) {
    case 'show.startHostIntro':
      if (c.step !== 'hostReady') reject(c.index === CEREMONY_HOST_INDEX ? 'Your introduction has already started' : 'Waiting for the contestants to finish');
      startIntro(s, p, CEREMONY_HOST_INDEX, now);
      return;
    case 'show.introEndApplause':
      fresh();
      if (c.step !== 'playing') reject('Nothing to cut short');
      applauseDone(s, p, c, now);
      return;
    case 'show.replayIntro':
      fresh();
      if (c.step === 'hostReady') reject('Nobody is being introduced — start your introduction');
      // Restart this person's narration from blackout; older handover taps for it become stale.
      startIntro(s, p, c.index, now);
      p.ceremony!.revealedAt = null;
      return;
    case 'show.nextIntro':
      fresh();
      if (c.index >= CEREMONY_HOST_INDEX) reject('Everyone has been introduced');
      handOver(s, p, c, now);
      return;
  }
  reject('Unknown action');
}

/** Whether `contestantId` may react right now: another contestant's card is revealed (not the host's entrance). */
export function canReact(s: ShowState, c: CeremonyState | null | undefined, contestantId: string): boolean {
  if (s.phase !== 'contestantIntros' || !c || c.step === 'hostReady' || c.index >= CEREMONY_HOST_INDEX) return false;
  const revealed = !!c.revealedAt || c.step === 'live' || c.step === 'hold';
  if (!revealed) return false;
  return s.contestants[c.index]?.id !== contestantId;
}

/** Contestant phone: a reaction to the person being introduced. Presentation only: no score, rule or progress effect. */
function ceremonyReact(s: ShowState, p: ProductionState, contestantId: string, action: { instance?: unknown; kind?: unknown }, now: number) {
  const c = p.ceremony;
  if (!INTRO_REACTIONS.includes(action.kind as IntroReaction)) reject('Unknown reaction');
  if (s.phase !== 'contestantIntros' || !c || action.instance !== c.instance) reject('Stale');
  if (!canReact(s, c, contestantId)) reject('Reactions open once the card is revealed');
  const list = c.reactions ?? [];
  const last = [...list].reverse().find((r) => r.cid === contestantId);
  if (last && now - last.at < INTRO_REACTION_GAP_MS) reject('Slow down');
  const id = (list.at(-1)?.id ?? 0) + 1;
  c.reactions = [...list, { id, cid: contestantId, kind: action.kind as IntroReaction, at: now }].slice(-INTRO_REACTION_KEEP);
}
