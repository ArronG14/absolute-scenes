/**
 * The Host's Disciplinary Powers (yellow / red cards). A thin layer on existing infrastructure:
 *  - presentation: an ordinary overlay ('card') queued only at a safe checkpoint (`canPresent`, like claims/meetings),
 *    never a priority interrupt, and never while Back Chat may be recording;
 *  - penalty: the offender picks on their phone (host backup); shots become ordinary outstanding forfeits
 *    (`chaos.extras`, reason 'card' — host clears/cancels them as usual), points are a championship adjustment
 *    `card:<id>` (exactly once), shown with the existing non-blocking toast.
 * Cards are NOT House Rule offences: no incident, report/bounty reward, rule statistic or award; no escalation.
 */
import { reject } from './errors';
import { ensureChaos } from './chaos';
import { canPresent } from './missions';
import { enqueue, newId, personOf } from './social';
import type { SocialState, WholeShowConfig } from '../shared/social';
import type { ShowState } from '../shared/types';
import { CARD_OPTIONS, type CardChoice, type CardColour, type DisciplinaryCard } from '../shared/cards';

/** Cards can be issued from Game 01 onwards (never in Practice Mode or the opening). */
const CARD_PHASES = new Set(['actTitle', 'gameIntro', 'game', 'roundEnd', 'transition', 'wheel']);
export const cardsOpen = (s: ShowState) => CARD_PHASES.has(s.phase) && !!s.social?.competitiveAt;

/** No reason typed: the Host's decision needs no explanation. */
const DEFAULT_REASON: Record<CardColour, string> = { yellow: 'No explanation required.', red: 'No explanation required.' };
/** How long the takeover stays up (red is the bigger moment). */
/** How long each card's entrance runs (the TV settles after it). The takeover itself HOLDS until the Host clears the TV (10 Dec). */
export const CARD_MS: Record<CardColour, number> = { yellow: 7000, red: 9500 };

/** On the TV already (or cleared before it played)? The penalty choice opens then. */
export const cardShown = (soc: SocialState, c: DisciplinaryCard) => c.shownAt !== null || (!!c.overlayId && (soc.overlays.find((o) => o.id === c.overlayId)?.shownAt ?? null) !== null);

const cardOf = (soc: SocialState, id: unknown) => {
  const c = (soc.cards ?? []).find((x) => x.id === id);
  if (!c || c.voided) reject('That card no longer exists');
  return c;
};

/** Host: issue a card. Recorded now; it goes on the TV at the next safe moment. */
export function issueCard(s: ShowState, soc: SocialState, action: Record<string, unknown>, now: number) {
  if (!cardsOpen(s)) reject(s.phase === 'practice' || !soc.competitiveAt ? 'Cards can be shown once Game 01 starts' : 'Not during this part of the show');
  const colour = action.colour === 'red' ? 'red' : action.colour === 'yellow' ? 'yellow' : reject('Yellow or red?');
  const cid = String(action.contestantId ?? '');
  if (!s.contestants.some((c) => c.id === cid)) reject('Pick a contestant');
  const raw = typeof action.reason === 'string' ? action.reason.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) : '';
  const card: DisciplinaryCard = { id: newId(soc, 'k'), contestantId: cid, colour, reason: raw || DEFAULT_REASON[colour], at: now, overlayId: null, shownAt: null, choice: null, choiceAt: null, choiceBy: null, voided: false };
  soc.cards = [...(soc.cards ?? []), card];
}

/** Back Chat records audio on phones in these stages: a whistle on the TV would end up in the recording. */
function recordingNow(s: ShowState): boolean {
  if (s.phase !== 'game') return false;
  const g = s.game as { turn?: { stage?: string } } | null;
  return !!g?.turn && (g.turn.stage === 'record' || g.turn.stage === 'listen') && 'slots' in (g as object);
}

/** Per tick: put the oldest waiting card on the TV when it's safe (claims/meetings' checkpoint rule). */
export function stepCards(s: ShowState, soc: SocialState, cfg: WholeShowConfig, now: number, safe: boolean): boolean {
  let changed = false;
  for (const c of soc.cards ?? []) {
    if (c.overlayId && c.shownAt === null) {
      const o = soc.overlays.find((x) => x.id === c.overlayId);
      if (o?.shownAt != null) {
        c.shownAt = o.shownAt;
        changed = true;
      } else if (!o) {
        c.shownAt = now; // cleared by the host before it played: the penalty choice still opens
        changed = true;
      }
    }
  }
  const next = (soc.cards ?? []).find((c) => !c.voided && !c.overlayId);
  if (!next || !canPresent(s, safe, now) || recordingNow(s)) return changed;
  const who = personOf(s, next.contestantId, cfg);
  next.overlayId = enqueue(soc, 'card', { cardId: next.id, card: next.colour, contestantId: next.contestantId, name: who.name, colour: who.colour, portrait: who.portrait, reason: next.reason, options: CARD_OPTIONS[next.colour].map((o) => o.label) }, now, null).id;
  return true;
}

/** The offender (or the Host as backup) chooses the penalty — exactly once. */
export function chooseCardPenalty(s: ShowState, soc: SocialState, action: Record<string, unknown>, by: 'contestant' | 'host', actorId: string | null, now: number, cfg: WholeShowConfig) {
  const c = cardOf(soc, action.cardId);
  if (actorId && c.contestantId !== actorId) reject('That card isn’t yours');
  if (!cardShown(soc, c)) reject('Wait for your card on the TV');
  if (c.choice) reject('Already chosen');
  const opt = CARD_OPTIONS[c.colour].find((o) => o.id === action.choice);
  if (!opt) reject('Choose one of your options');
  const p = s.production;
  const adjId = `card:${c.id}`;
  if (opt.points) {
    if (!p) reject('The show hasn’t started');
    if (p.adjustments.some((a) => a.id === adjId)) reject('Already applied');
    p.adjustments.push({ id: adjId, contestantId: c.contestantId, amount: -opt.points, reason: `${c.colour === 'red' ? 'Red' : 'Yellow'} card: ${c.reason}`, at: now });
  }
  const chaos = ensureChaos(soc);
  for (let i = 0; i < opt.shots; i++) chaos.extras.push({ id: newId(soc, 'f'), holderId: c.contestantId, incidentId: c.id, reason: 'card', units: 1, status: 'outstanding', at: now });
  c.choice = opt.id as CardChoice;
  c.choiceAt = now;
  c.choiceBy = by;
  const who = personOf(s, c.contestantId, cfg);
  soc.toasts = [...(soc.toasts ?? []).filter((t) => now - t.at < 10_000), { id: newId(soc, 'z'), kind: 'cardPenalty', at: now, data: { contestantId: c.contestantId, name: who.name, colour: who.colour, portrait: who.portrait, card: c.colour, amount: opt.points ? -opt.points : 0, shots: opt.shots } }];
}

/** Host: withdraw a card shown by mistake. Removes its points and cancels its outstanding shots (never "done"). */
export function voidCard(soc: SocialState, s: ShowState, action: Record<string, unknown>) {
  const c = cardOf(soc, action.cardId);
  c.voided = true;
  soc.overlays = soc.overlays.filter((o) => o.id !== c.overlayId || o.shownAt !== null);
  if (s.production) s.production.adjustments = s.production.adjustments.filter((a) => a.id !== `card:${c.id}`);
  for (const x of soc.chaos?.extras ?? []) if (x.reason === 'card' && x.incidentId === c.id && x.status === 'outstanding') x.status = 'cancelled';
}

/** Night in Numbers: cards received per contestant (voided ones never count; the penalty chosen doesn't matter). */
export function cardCounts(soc: SocialState | undefined, colour: CardColour): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of soc?.cards ?? []) if (!c.voided && c.colour === colour) out[c.contestantId] = (out[c.contestantId] ?? 0) + 1;
  return out;
}
