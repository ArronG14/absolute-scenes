/**
 * Host experience amendment (10 Dec): ONE place for forfeits. A pure, read-only projection of the existing
 * authoritative records — rule-break incidents, Headmaster detentions, and the extra obligations created by
 * powers, cards and failed meetings (`chaos.extras`). It never creates a second ledger: every settlement
 * button on the desk still sends the existing server actions (clearForfeit / cancelForfeit / redeemImmunity).
 */
import { HOST_ID, type SocialState } from '../../shared/social';
import { HOST_COLOUR } from '../../shared/palette';

export type ObligationKind = 'rule' | 'headmaster' | 'extra';
export type Resolution = 'outstanding' | 'served' | 'bought' | 'immunity' | 'transferred' | 'cancelled';

export interface Obligation {
  /** The server's id for this obligation (incident, detention or extra), as clearForfeit expects it. */
  id: string;
  kind: ObligationKind;
  holderId: string;
  /** What it's for: the House Rule title, "Headmaster detention", "Yellow card"… */
  title: string;
  /** Where it came from, in a few words (reporter, power, card…). */
  origin: string;
  units: number;
  at: number;
  status: Resolution;
  /** For a transferred obligation: who it went to. */
  toId?: string;
}

export interface PersonForfeits {
  id: string;
  name: string;
  colour: string;
  portrait: string | null;
  isHost: boolean;
  outstanding: Obligation[];
  /** Outstanding units (shots) — an obligation can carry more than one. */
  units: number;
  history: Obligation[];
}

const RESOLUTION_LABEL: Record<Resolution, string> = {
  outstanding: 'Outstanding',
  served: '✓ Served',
  bought: '💸 Bought freedom',
  immunity: '🛡 Immunity used',
  transferred: '↪ Transferred',
  cancelled: '✕ Waived by you',
};
export const resolutionLabel = (o: Obligation, nameOf: (id: string) => string) =>
  o.status === 'transferred' && o.toId ? `↪ Transferred to ${nameOf(o.toId)}` : RESOLUTION_LABEL[o.status];

const ruleStatus = (f: string | undefined, waived: boolean): Resolution =>
  f === 'cleared' ? 'served' : f === 'bought' ? 'bought' : f === 'waived' || waived ? 'immunity' : f === 'transferred' ? 'transferred' : f === 'cancelled' ? 'cancelled' : 'outstanding';
const extraStatus = (st: string): Resolution => (st === 'cleared' ? 'served' : st === 'bought' ? 'bought' : st === 'waived' ? 'immunity' : st === 'cancelled' ? 'cancelled' : 'outstanding');

export function forfeitBook(s: SocialState, contestants: { id: string; name: string; colour: string; portrait: string | null }[], hostName: string): PersonForfeits[] {
  const nameOf = (id: string) => (id === HOST_ID ? hostName : (contestants.find((c) => c.id === id)?.name ?? 'Someone'));
  const extras = s.chaos?.extras ?? [];
  const incidents = s.incidents.filter((i) => !i.voided);
  const byIncident = new Map(incidents.map((i) => [i.id, i]));
  const all: Obligation[] = [];
  for (const i of incidents) {
    const status = ruleStatus(i.forfeit, i.waived);
    // A snitched / framed forfeit went to someone else: that's the extra they now hold.
    const moved = status === 'transferred' ? extras.find((x) => x.incidentId === i.id && (x.reason === 'snitch' || x.reason === 'framed')) : undefined;
    const origin = i.source === 'bounty' ? `Bounty claim by ${nameOf(i.reporterId ?? '')}` : i.source === 'accusation' ? `Reported by ${nameOf(i.reporterId ?? '')}` : i.reporterId ? `Caught by ${nameOf(i.reporterId)}` : 'Called by you';
    all.push({ id: i.id, kind: 'rule', holderId: i.offenderId, title: i.ruleTitle, origin, units: i.units ?? 1, at: i.at, status, toId: moved?.holderId });
  }
  for (const h of s.headmaster.filter((x) => !x.voided)) {
    all.push({ id: h.id, kind: 'headmaster', holderId: h.loserId, title: 'Headmaster detention', origin: 'Last to answer', units: 1, at: h.at, status: ruleStatus(h.forfeit, !!h.waived) });
  }
  for (const x of extras) {
    const inc = byIncident.get(x.incidentId);
    // An extra whose offence was undone disappears with it (the server cancels it too).
    if ((x.reason === 'partner' || x.reason === 'snitch' || x.reason === 'framed') && !inc) continue;
    const card = x.reason === 'card' ? (s.cards ?? []).find((k) => k.id === x.incidentId) : undefined;
    if (card?.voided) continue;
    const title =
      x.reason === 'card' ? (card?.colour === 'red' ? '🟥 Red card' : '🟨 Yellow card') : x.reason === 'exposure' ? 'Failed emergency meeting' : (inc?.ruleTitle ?? 'House Rule');
    const origin =
      x.reason === 'partner'
        ? `⛓ Partners in Crime — ${nameOf(inc?.offenderId ?? '')}’s offence`
        : x.reason === 'snitch'
          ? `🐀 Snitches Get Stitches — from ${nameOf(inc?.offenderId ?? '')}`
          : x.reason === 'framed'
            ? `🖼 I’ve Been Framed! — from ${nameOf(inc?.offenderId ?? '')}`
            : x.reason === 'card'
              ? (card?.reason ?? 'Disciplinary card')
              : 'Accused the wrong person';
    all.push({ id: x.id, kind: 'extra', holderId: x.holderId, title, origin, units: x.units, at: x.at, status: extraStatus(x.status) });
  }
  all.sort((a, b) => a.at - b.at);
  const people = [...contestants.map((c) => ({ ...c, isHost: false })), { id: HOST_ID, name: hostName, colour: HOST_COLOUR.id, portrait: null, isHost: true }];
  return people
    .map((p) => {
      const mine = all.filter((o) => o.holderId === p.id);
      const outstanding = mine.filter((o) => o.status === 'outstanding');
      return { ...p, outstanding, units: outstanding.reduce((n, o) => n + o.units, 0), history: mine.filter((o) => o.status !== 'outstanding').reverse() };
    })
    .filter((p) => !p.isHost || p.outstanding.length || p.history.length);
}
