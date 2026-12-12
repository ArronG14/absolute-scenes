/**
 * Phase 2 production layer (docs/11-phase-2.md): pure functions over
 * ShowState.production. Statistics are recorded once from genuine game events
 * (idempotent keys, undo-safe); awards, the retrospective, leaderboard history
 * and the podium are DERIVED from the ledger, adjustments, stat events and the
 * social log — never invented.
 */
import { cardCounts } from './cards';
import { SHOW_CONFIG, actOf } from '../config/show';
import { HOST_ID, type WholeShowConfig } from '../shared/social';
import { HOST_COLOUR } from '../shared/palette';
import { accusationStats } from './chaos';
import {
  emptyProduction,
  type AwardResult,
  type AwardWinner,
  type LeaderboardFrame,
  type LeaderboardRow,
  type PodiumEntry,
  type ProductionState,
  type RetroStat,
  type StatKind,
} from '../shared/production';
import type { ShowState } from '../shared/types';

export function ensureProduction(s: ShowState, now = 0): ProductionState {
  if (!s.production) s.production = emptyProduction(now);
  return s.production;
}

// ---------------------------------------------------------------- statistics

/** Games whose answers are individually graded right/wrong (The Sniper accuracy). Others are not comparable. */
export const ACCURACY_GAMES = ['big-fat-quiz', 'bullshit-or-britain', 'the-connection', 'name-that-tune', 'finish-that-lyric', 'specialist-round'];

/** Records one genuine event (idempotent by key). Only main contestants count (never the Game 07 guest). */
export function track(s: ShowState, gameId: string, key: string, contestantId: string, kind: StatKind, now: number): boolean {
  const p = ensureProduction(s);
  if (!s.contestants.some((c) => c.id === contestantId)) return false;
  const full = `${gameId}:${key}`;
  if (p.events.some((e) => e.key === full)) return false;
  p.events.push({ key: full, gameId, gameIndex: s.gameIndex, contestantId, kind, at: now });
  return true;
}

/** Championship totals: raw game ledger + signed host adjustments (Phase 2 §9.1). */
export function championshipTotals(s: ShowState): Record<string, number> {
  const t: Record<string, number> = Object.fromEntries(s.contestants.map((c) => [c.id, 0]));
  for (const e of s.ledger) t[e.contestantId] = (t[e.contestantId] ?? 0) + e.points;
  for (const a of s.production?.adjustments ?? []) t[a.contestantId] = (t[a.contestantId] ?? 0) + a.amount;
  return t;
}

export function splitTotals(s: ShowState): Record<string, { game: number; adjust: number }> {
  const out: Record<string, { game: number; adjust: number }> = Object.fromEntries(s.contestants.map((c) => [c.id, { game: 0, adjust: 0 }]));
  for (const e of s.ledger) if (out[e.contestantId]) out[e.contestantId].game += e.points;
  for (const a of s.production?.adjustments ?? []) if (out[a.contestantId]) out[a.contestantId].adjust += a.amount;
  return out;
}

/** Competition ranking: equal scores share a rank (1, 1, 3). */
export function rankOf(score: number, all: number[]): number {
  return 1 + all.filter((x) => x > score).length;
}

// ---------------------------------------------------------------- leaderboard history

const gameTitle = (id: string) => SHOW_CONFIG.lineup.find((g) => g.id === id)?.title ?? id;

/**
 * The real chronological championship history between two moments, as frames
 * for the bar-chart race: the totals at `fromAt`, then the totals after each
 * group of genuine deltas (game points and host adjustments) up to `toAt`.
 */
export function leaderboardHistory(s: ShowState, fromAt: number, toAt: number, maxFrames = 32): { start: Record<string, number>; frames: LeaderboardFrame[] } {
  const ids = new Set(s.contestants.map((c) => c.id));
  const deltas = [
    ...s.ledger.filter((e) => ids.has(e.contestantId)).map((e) => ({ at: e.at, cid: e.contestantId, pts: e.points, label: gameTitle(e.gameId) })),
    ...(s.production?.adjustments ?? []).filter((a) => ids.has(a.contestantId)).map((a) => ({ at: a.at, cid: a.contestantId, pts: a.amount, label: 'Host’s discretion' })),
  ]
    .filter((d) => d.at <= toAt)
    .sort((a, b) => a.at - b.at);
  const totals: Record<string, number> = Object.fromEntries([...ids].map((id) => [id, 0]));
  const before = deltas.filter((d) => d.at <= fromAt);
  for (const d of before) totals[d.cid] += d.pts;
  const start = { ...totals };
  const after = deltas.filter((d) => d.at > fromAt);
  const frames: LeaderboardFrame[] = [];
  const per = Math.max(1, Math.ceil(after.length / maxFrames));
  for (let i = 0; i < after.length; i += per) {
    const chunk = after.slice(i, i + per);
    for (const d of chunk) totals[d.cid] += d.pts;
    frames.push({ label: chunk[chunk.length - 1].label, totals: { ...totals } });
  }
  return { start, frames };
}

export function leaderboardRows(s: ShowState, totals: Record<string, number>): LeaderboardRow[] {
  const scores = s.contestants.map((c) => totals[c.id] ?? 0);
  return s.contestants
    .map((c) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait, score: totals[c.id] ?? 0, rank: rankOf(totals[c.id] ?? 0, scores) }))
    .sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------- awards (Phase 2 §7)

interface Person extends AwardWinner {
  host?: boolean;
}

function peopleOf(s: ShowState, cfg: WholeShowConfig, withHost: boolean): Person[] {
  const list: Person[] = s.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait }));
  if (withHost) list.push({ id: HOST_ID, name: cfg.hostName, colour: HOST_COLOUR.id, portrait: hostPortraitOf(s, cfg), host: true });
  return list;
}

export const hostPortraitUrl = (cfg: WholeShowConfig) => (cfg.media?.hostPortrait ? `/media/${cfg.media.hostPortrait}` : null);
/** Final amendment §1: the photo the Host uploaded from his desk, else the optional owner-media portrait. */
export const hostPortraitOf = (s: Pick<ShowState, 'hostPortrait'>, cfg: WholeShowConfig) => s.hostPortrait ?? hostPortraitUrl(cfg);

/** The person(s) with the highest metric (> 0); joint winners when tied. */
function topBy(people: Person[], metric: (p: Person) => number): { winners: Person[]; value: number } | null {
  const vals = people.map((p) => ({ p, v: metric(p) }));
  const best = Math.max(...vals.map((x) => x.v), 0);
  if (best <= 0) return null;
  return { winners: vals.filter((x) => x.v === best).map((x) => x.p), value: best };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const winnerOut = (p: Person): AwardWinner => ({ id: p.id, name: p.name, colour: p.colour, portrait: p.portrait });

/** Per contestant: graded answers in comparable games (correct / attempted; passes and unanswered excluded). */
export function accuracy(s: ShowState): Record<string, { correct: number; attempted: number }> {
  const out: Record<string, { correct: number; attempted: number }> = Object.fromEntries(s.contestants.map((c) => [c.id, { correct: 0, attempted: 0 }]));
  for (const e of s.production?.events ?? []) {
    if (!ACCURACY_GAMES.includes(e.gameId) || !out[e.contestantId]) continue;
    if (e.kind === 'correct') {
      out[e.contestantId].correct += 1;
      out[e.contestantId].attempted += 1;
    } else if (e.kind === 'incorrect') out[e.contestantId].attempted += 1;
  }
  return out;
}

const BB = 'blind-bet';

export function computeAwards(s: ShowState, cfg: WholeShowConfig): { list: AwardResult[]; skipped: { id: string; title: string; why: string }[] } {
  const soc = s.social;
  const incidents = (soc?.incidents ?? []).filter((i) => !i.voided);
  const detentions = (soc?.headmaster ?? []).filter((h) => !h.voided);
  const redemptions = soc?.redemptions ?? [];
  const contestants = peopleOf(s, cfg, false);
  const withHost = peopleOf(s, cfg, true);
  const list: AwardResult[] = [];
  const skipped: { id: string; title: string; why: string }[] = [];
  const add = (id: string, title: string, citation: string, trophy: string, r: { winners: Person[]; value: number } | null, stat: (v: number) => string, why: string) => {
    if (!r) skipped.push({ id, title, why });
    else list.push({ id, title, citation, trophy, winners: r.winners.map(winnerOut), stat: stat(r.value) });
  };

  // The final EIGHT awards (Director's Cut nine, minus The Wooden Spoon — producer, 9 Dec): Most Wanted, Worst
  // Student, Bonnie & Clyde, Above the Law, Sniper, Mastermind, Biggest Snitch, Serial Accuser. No championship points.
  add('most-wanted', 'Most Wanted', 'For an extraordinary inability to follow basic instructions.', 'wanted',
    topBy(withHost, (p) => incidents.filter((i) => i.offenderId === p.id).length), (v) => plural(v, 'House Rule offence'), 'Nobody broke a House Rule');

  add('worst-student', 'The Worst Student', 'For consistently demonstrating the attention span of a fucking goldfish.', 'bell',
    topBy(contestants, (p) => detentions.filter((h) => h.loserId === p.id).length), (v) => plural(v, 'detention'), 'Nobody lost a Headmaster');

  // Bonnie & Clyde: the pair (unordered) with most genuinely shared AND jointly resolved Partners in Crime forfeits.
  const pairs = bonnieAndClyde(s);
  const best = Math.max(0, ...Object.values(pairs).map((x) => x.count));
  if (!best) skipped.push({ id: 'bonnie-clyde', title: 'Bonnie & Clyde', why: 'No Partners in Crime forfeit was shared and resolved' });
  else {
    const top = Object.values(pairs).filter((x) => x.count === best);
    const byId = new Map(contestants.map((p) => [p.id, p]));
    const winners = [...new Set(top.flatMap((x) => x.ids))].map((id) => byId.get(id)).filter((p): p is Person => !!p);
    list.push({
      id: 'bonnie-clyde',
      title: 'Bonnie & Clyde',
      citation: 'For an outstanding commitment to going down together.',
      trophy: 'handcuffs',
      winners: winners.map(winnerOut),
      stat: `${top.map((x) => x.ids.map((id) => byId.get(id)?.name ?? id).join(' & ')).join(' · ')}: ${plural(best, 'shared forfeit')}${top.length > 1 ? ' each' : ''}`,
    });
  }

  add('above-the-law', 'Above the Law', 'For successfully avoiding the consequences of their own actions.', 'shield',
    topBy(contestants, (p) => redemptions.filter((r) => r.contestantId === p.id).length), (v) => `${plural(v, 'Diplomatic Immunity', 'Diplomatic Immunities')} used`, 'No immunity was redeemed');

  // The Sniper: highest correct / attempted over graded answers; zero attempts not eligible; exact ratio ties are joint.
  const acc = accuracy(s);
  const eligible = contestants.filter((p) => acc[p.id]?.attempted > 0);
  if (!eligible.length) skipped.push({ id: 'sniper', title: 'The Sniper', why: 'No graded answers recorded' });
  else {
    const ratio = (p: Person) => acc[p.id].correct / acc[p.id].attempted;
    const top = eligible.reduce((a, b) => (ratio(b) > ratio(a) ? b : a));
    const best = ratio(top);
    // Exact ratio equality (cross-multiplied, no floating point): 3/4 ties with 6/8.
    const winners = eligible.filter((p) => acc[p.id].correct * acc[top.id].attempted === acc[top.id].correct * acc[p.id].attempted);
    if (best <= 0) skipped.push({ id: 'sniper', title: 'The Sniper', why: 'Nobody answered anything correctly' });
    else
      list.push({
        id: 'sniper',
        title: 'The Sniper',
        citation: 'Proof that occasionally, thinking before speaking actually works.',
        trophy: 'target',
        winners: winners.map(winnerOut),
        stat: winners.map((w) => `${acc[w.id].correct} of ${acc[w.id].attempted} correct (${Math.round((acc[w.id].correct / acc[w.id].attempted) * 100)}%)`).join(' · '),
      });
  }

  // The Mastermind: highest Specialist Subjects PERFORMANCE (answers + milestone + perfect-round bonuses).
  // Final gameplay (12 Dec): contestants only — the Host is a benchmark — and predictions / beat-the-Host bonuses don't count.
  const spec = (soc?.rounds ?? []).find((r) => r.gameId === 'specialist-round');
  if (!spec) skipped.push({ id: 'mastermind', title: 'The Mastermind', why: 'The Specialist Round was not played' });
  else {
    const perf = (id: string) => s.ledger.filter((e) => e.gameId === 'specialist-round' && e.contestantId === id && !e.key.includes(':predict:') && !e.key.includes(':bth:')).reduce((a, e) => a + e.points, 0);
    const people: Person[] = spec.scores.filter((x) => !x.guest).map((x) => {
      const c = s.contestants.find((y) => y.id === x.id);
      return { id: x.id, name: c?.name ?? x.name, colour: c?.colour ?? x.colour, portrait: c?.portrait ?? null, host: false };
    });
    add('mastermind', 'The Mastermind', 'For knowing an unreasonable amount about something nobody else gives a shit about.', 'brain',
      topBy(people, (p) => perf(p.id)), (v) => `${v} points on their specialist subject`, 'Nobody scored in the Specialist Round');
  }

  // Phase 3: The High Roller and Financial Ruin left the ceremony (their wager stats stay in the Night in Numbers).

  // Producer, 9 Dec: The Wooden Spoon is removed from the ceremony.

  // Phase 3: contestant reports (bounty claims included). Contestants only — never the host or host-originated offences.
  const reports = accusationStats(s);
  add('biggest-snitch', 'The Biggest Snitch', 'For services to the Crown, and absolutely no loyalty whatsoever.', 'siren',
    topBy(contestants, (p) => reports[p.id]?.grass ?? 0), (v) => `${plural(v, 'successful report')} (Certified Grass)`, 'Nobody successfully reported anyone');
  add('serial-accuser', 'The Serial Accuser', 'For seeing crimes that simply did not happen.', 'gavel',
    topBy(contestants, (p) => reports[p.id]?.failed ?? 0), (v) => `${plural(v, 'failed accusation')} (Contempt of Quiz)`, 'Nobody made a false accusation');

  return { list, skipped };
}

/**
 * Bonnie & Clyde pairs: a qualifying event is a Partners in Crime share (the activator offended, the chosen
 * partner got the shared forfeit) where BOTH obligations were genuinely resolved (done, immunity or freedom —
 * not cancelled or voided). Unordered pair key; each shared incident counts once.
 */
export function bonnieAndClyde(s: ShowState): Record<string, { ids: [string, string]; count: number }> {
  const soc = s.social;
  const out: Record<string, { ids: [string, string]; count: number }> = {};
  const resolved = new Set(['cleared', 'waived', 'bought', 'transferred']);
  const seen = new Set<string>();
  for (const x of soc?.chaos?.extras ?? []) {
    if (x.reason !== 'partner' || !['cleared', 'waived', 'bought'].includes(x.status)) continue;
    const inc = soc?.incidents.find((i) => i.id === x.incidentId && !i.voided);
    if (!inc || !resolved.has(inc.forfeit ?? 'outstanding')) continue;
    const ids = [inc.offenderId, x.holderId].sort() as [string, string];
    const key = ids.join('|');
    if (seen.has(`${key}:${inc.id}`)) continue;
    seen.add(`${key}:${inc.id}`);
    (out[key] ??= { ids, count: 0 }).count += 1;
  }
  return out;
}

// ---------------------------------------------------------------- the night in numbers (finale retrospective)

export function computeRetro(s: ShowState, now: number, cfg: WholeShowConfig): RetroStat[] {
  // Director's Cut: these ten, in this order, genuine values only (zero is shown, never substituted) — plus, only if
  // any card of that colour was shown, Walking on Thin Ice (most yellows) and Early Bath (most reds), before the duration.
  const p = ensureProduction(s);
  const soc = s.social;
  const ev = (k: StatKind) => p.events.filter((e) => e.kind === k).length;
  const rounds = (soc?.rounds ?? []).length;
  const challenges = (p.challenges ?? []).length;
  const offences = (soc?.incidents ?? []).filter((i) => !i.voided).length;
  const detentions = (soc?.headmaster ?? []).filter((h) => !h.voided).length;
  const cases = soc?.chaos?.cases ?? [];
  const successful = cases.filter((k) => k.status === 'guilty').length;
  const bounties = cases.filter((k) => k.status === 'guilty' && k.kind === 'bounty').length;
  const tokens = soc?.chaos?.tokens ?? [];
  // A power counts once when it is genuinely used: spent (usedAt), Above the Law armed on a target, plus every
  // Diplomatic Immunity redeemed. Acquisitions, demos and refused/cancelled attempts never count.
  const powers = tokens.filter((t) => t.kind !== 'immunity' && (t.usedAt !== null || (t.kind === 'aboveLaw' && t.targetId))).length + (soc?.redemptions.length ?? 0);
  const ms = p.showStartedAt ? Math.max(0, now - p.showStartedAt) : 0;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const sec = Math.floor((ms % 60_000) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  // The Host's Disciplinary Powers: most cards of each colour (ties shared; omitted if none of that colour).
  const cardStat = (colour: 'yellow' | 'red', id: string, title: string): RetroStat[] => {
    const counts = cardCounts(soc, colour);
    const top = Math.max(0, ...Object.values(counts));
    if (!top) return [];
    const people = s.contestants.filter((c) => counts[c.id] === top).map((c) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait }));
    return [{ id, value: String(top), label: `${title} · ${top === 1 ? `${colour} card` : `${colour} cards`}`, people }];
  };
  // 12 Dec: genuine per-person breakdowns for the comparison graphics (only where the total is non-zero; never
  // points, accuracy or anything that hints at the standings). The Host appears only if he genuinely features.
  const people = [...s.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait })), { id: HOST_ID, name: cfg.hostName, colour: HOST_COLOUR.id, portrait: hostPortraitOf(s, cfg) }];
  const split = (count: (id: string) => number, host = false): RetroStat['split'] => {
    const rows = people.filter((x) => x.id !== HOST_ID || host).map((x) => ({ ...x, value: count(x.id) })).filter((x) => x.id !== HOST_ID || x.value > 0);
    return rows.some((x) => x.value > 0) ? rows : undefined;
  };
  const liveIncidents = (soc?.incidents ?? []).filter((i) => !i.voided);
  const liveDetentions = (soc?.headmaster ?? []).filter((h) => !h.voided);
  const withSplit = (st: RetroStat, sp: RetroStat['split']): RetroStat => (sp ? { ...st, split: sp } : st);
  return [
    { id: 'rounds', value: String(rounds), label: rounds === 1 ? 'round completed' : 'rounds completed' },
    { id: 'challenges', value: String(challenges), label: 'unique questions and challenges played' },
    { id: 'correct', value: String(ev('correct')), label: 'correct answers' },
    withSplit({ id: 'buzzes', value: String(ev('buzz')), label: 'accepted buzzes' }, split((id) => p.events.filter((e) => e.kind === 'buzz' && e.contestantId === id).length)),
    withSplit({ id: 'offences', value: String(offences), label: offences === 1 ? 'House Rule broken' : 'House Rules broken' }, split((id) => liveIncidents.filter((i) => i.offenderId === id).length, true)),
    withSplit({ id: 'detentions', value: String(detentions), label: detentions === 1 ? 'Headmaster detention' : 'Headmaster detentions' }, split((id) => liveDetentions.filter((h) => h.loserId === id).length)),
    withSplit({ id: 'accusations', value: String(successful), label: successful === 1 ? 'successful accusation' : 'successful accusations' }, split((id) => cases.filter((k) => k.status === 'guilty' && k.reporterId === id).length)),
    { id: 'bounties', value: String(bounties), label: bounties === 1 ? 'bounty claimed' : 'bounties claimed' },
    { id: 'powers', value: String(powers), label: powers === 1 ? 'power activated' : 'powers activated' },
    ...cardStat('yellow', 'thinIce', 'Walking on Thin Ice'),
    ...cardStat('red', 'earlyBath', 'Early Bath'),
    { id: 'duration', value: h ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`, label: h ? 'hours · minutes · seconds of live show' : 'minutes · seconds of live show' },
  ];
}

// ---------------------------------------------------------------- podium

/**
 * Final standings, champion first. Exact ties keep a shared rank unless the
 * host resolves them (tiebreak order): that only reorders exactly-tied
 * scores — no points are ever invented.
 */
export function computePodium(s: ShowState, tiebreak: string[] | null): PodiumEntry[] {
  const t = championshipTotals(s);
  const scores = s.contestants.map((c) => t[c.id] ?? 0);
  const order = (id: string) => (tiebreak ? tiebreak.indexOf(id) : -1);
  const sorted = [...s.contestants].sort((a, b) => (t[b.id] ?? 0) - (t[a.id] ?? 0) || order(a.id) - order(b.id) || s.contestants.indexOf(a) - s.contestants.indexOf(b));
  return sorted.map((c, i) => {
    const score = t[c.id] ?? 0;
    const tied = scores.filter((x) => x === score).length > 1;
    const resolved = tied && !!tiebreak && tiebreak.includes(c.id);
    return { id: c.id, name: c.name, colour: c.colour, portrait: c.portrait, score, rank: resolved ? i + 1 : rankOf(score, scores), tieBroken: resolved };
  });
}

export function tieSummary(podium: PodiumEntry[]): string | null {
  const groups = new Map<number, PodiumEntry[]>();
  for (const p of podium) groups.set(p.rank, [...(groups.get(p.rank) ?? []), p]);
  const ties = [...groups.entries()].filter(([, g]) => g.length > 1);
  if (!ties.length) return null;
  return ties.map(([rank, g]) => `${g.map((x) => x.name).join(' & ')} are tied for ${rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd'} on ${g[0].score}`).join('; ');
}

// ---------------------------------------------------------------- acts

export const actForIndex = (i: number) => {
  const id = SHOW_CONFIG.lineup[i]?.id;
  return id ? actOf(id) : null;
};
