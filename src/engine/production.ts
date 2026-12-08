/**
 * Phase 2 production layer (docs/11-phase-2.md): pure functions over
 * ShowState.production. Statistics are recorded once from genuine game events
 * (idempotent keys, undo-safe); awards, the retrospective, leaderboard history
 * and the podium are DERIVED from the ledger, adjustments, stat events and the
 * social log — never invented.
 */
import { SHOW_CONFIG, actOf } from '../config/show';
import { HOST_ID, type WholeShowConfig } from '../shared/social';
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
  if (withHost) list.push({ id: HOST_ID, name: cfg.hostName, colour: 'ink', portrait: hostPortraitUrl(cfg), host: true });
  return list;
}

export const hostPortraitUrl = (cfg: WholeShowConfig) => (cfg.media?.hostPortrait ? `/media/${cfg.media.hostPortrait}` : null);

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

  add('public-enemy', 'Public Enemy No. 1', 'For an extraordinary inability to follow basic instructions.', 'siren',
    topBy(withHost, (p) => incidents.filter((i) => i.offenderId === p.id).length), (v) => plural(v, 'House Rule offence'), 'Nobody broke a House Rule');

  add('worst-student', 'The Worst Student', 'For consistently demonstrating the attention span of a fucking goldfish.', 'bell',
    topBy(contestants, (p) => detentions.filter((h) => h.loserId === p.id).length), (v) => plural(v, 'detention'), 'Nobody lost a Headmaster');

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

  // The Mastermind: highest Specialist Round score — the guest (Arron) included.
  const spec = (soc?.rounds ?? []).find((r) => r.gameId === 'specialist-round');
  if (!spec) skipped.push({ id: 'mastermind', title: 'The Mastermind', why: 'The Specialist Round was not played' });
  else {
    const people: Person[] = spec.scores.map((x) => {
      const c = s.contestants.find((y) => y.id === x.id);
      return { id: x.id, name: c?.name ?? x.name, colour: c?.colour ?? x.colour, portrait: c?.portrait ?? (x.guest ? hostPortraitUrl(cfg) : null), host: x.guest };
    });
    add('mastermind', 'The Mastermind', 'For knowing an unreasonable amount about something nobody else gives a shit about.', 'brain',
      topBy(people, (p) => spec.scores.find((x) => x.id === p.id)?.score ?? 0), (v) => `${v} points on their specialist subject`, 'Nobody scored in the Specialist Round');
  }

  // Phase 3: The High Roller and Financial Ruin left the ceremony (their wager stats stay in the Night in Numbers).

  // The Wooden Spoon: outright last among the three contestants in a round (ties for last don't count; the guest is excluded).
  const lasts: Record<string, number> = {};
  for (const r of soc?.rounds ?? []) {
    const main = r.scores.filter((x) => !x.guest);
    if (main.length < 2) continue;
    const low = Math.min(...main.map((x) => x.score));
    const at = main.filter((x) => x.score === low);
    if (at.length === 1) lasts[at[0].id] = (lasts[at[0].id] ?? 0) + 1;
  }
  add('wooden-spoon', 'The Wooden Spoon', 'For consistently making everyone else look intelligent.', 'spoon',
    topBy(contestants, (p) => lasts[p.id] ?? 0), (v) => `Outright last in ${plural(v, 'round')}`, 'Nobody finished outright last in a round');

  // Phase 3: contestant reports (bounty claims included). Contestants only — never the host or host-originated offences.
  const reports = accusationStats(s);
  add('biggest-snitch', 'The Biggest Snitch', 'For services to the Crown, and absolutely no loyalty whatsoever.', 'siren',
    topBy(contestants, (p) => reports[p.id]?.grass ?? 0), (v) => `${plural(v, 'successful report')} (Certified Grass)`, 'Nobody successfully reported anyone');
  add('serial-accuser', 'The Serial Accuser', 'For seeing crimes that simply did not happen.', 'gavel',
    topBy(contestants, (p) => reports[p.id]?.failed ?? 0), (v) => `${plural(v, 'failed accusation')} (Contempt of Quiz)`, 'Nobody made a false accusation');

  return { list, skipped };
}

// ---------------------------------------------------------------- the night in numbers (finale retrospective)

export function computeRetro(s: ShowState, now: number, cfg: WholeShowConfig): RetroStat[] {
  const p = ensureProduction(s);
  const soc = s.social;
  const ids = new Set(s.contestants.map((c) => c.id));
  const ev = (k: StatKind) => p.events.filter((e) => e.kind === k).length;
  const main = s.ledger.filter((e) => ids.has(e.contestantId));
  const earned = main.filter((e) => e.points > 0).reduce((a, e) => a + e.points, 0);
  const lost = main.filter((e) => e.points < 0).reduce((a, e) => a - e.points, 0);
  const gambled = main.filter((e) => e.gameId === BB).reduce((a, e) => a + Math.abs(e.points), 0);
  const incidents = (soc?.incidents ?? []).filter((i) => !i.voided);
  const detentions = (soc?.headmaster ?? []).filter((h) => !h.voided).length;
  const rulesMade = (soc?.ruleLog ?? []).filter((r) => r.type === 'added').length;
  const repealed = (soc?.ruleLog ?? []).filter((r) => r.type !== 'added').length;
  const grants = soc?.immunityAnnounced.length ?? 0;
  const used = soc?.redemptions.length ?? 0;
  const vars = (soc?.varLog ?? []).filter((v) => v.outcome && v.outcome !== 'cancelled');
  const overturned = vars.filter((v) => v.outcome === 'overturned').length;
  // Phase 3.1 Back Chat: wagers are championship adjustments keyed back-chat:bet:… (not host decisions).
  const bcBets = p.adjustments.filter((a) => a.id.startsWith('back-chat:bet:'));
  const bcWon = bcBets.filter((a) => a.amount > 0);
  const bcGain = bcWon.reduce((x, a) => x + a.amount, 0);
  const bcLoss = bcBets.filter((a) => a.amount < 0).reduce((x, a) => x - a.amount, 0);
  const bcCracked = p.events.filter((e) => e.gameId === 'back-chat' && e.kind === 'correct').length;
  const adjust = p.adjustments.filter((a) => !a.id.startsWith('back-chat:'));
  const minutes = p.showStartedAt ? Math.round((now - p.showStartedAt) / 60000) : 0;
  const breakMin = Math.round(p.intermission.totalMs / 60000);
  const rulesBroken = new Set(incidents.map((i) => i.ruleId)).size;
  const stats: (RetroStat | null)[] = [
    minutes > 0 ? { id: 'minutes', value: String(minutes), label: 'minutes of television' } : null,
    { id: 'rounds', value: String(soc?.rounds.length ?? 0), label: 'rounds played' },
    { id: 'correct', value: String(ev('correct')), label: 'correct answers' },
    { id: 'wrong', value: String(ev('incorrect')), label: 'wrong answers, confidently delivered' },
    { id: 'buzzes', value: String(ev('buzz')), label: 'buzzers slammed' },
    { id: 'steals', value: String(ev('steal')), label: 'shameless steals' },
    { id: 'earned', value: String(earned), label: 'points won' },
    { id: 'lost', value: String(lost), label: 'points thrown away' },
    { id: 'gambled', value: String(gambled), label: 'points gambled on The Blind Bet' },
    { id: 'backchat-cracked', value: String(bcCracked), label: bcCracked === 1 ? 'name cracked backwards' : 'names cracked backwards' },
    { id: 'backchat-bets', value: String(bcBets.length), label: `bets at the Back Chat tables${bcBets.length ? ` · ${bcWon.length} came in` : ''}` },
    { id: 'backchat-won', value: String(bcGain), label: 'points won betting on Back Chat' },
    { id: 'backchat-lost', value: String(bcLoss), label: 'points lost to the Back Chat house' },
    { id: 'rules-made', value: String(rulesMade), label: rulesMade === 1 ? 'House Rule passed into law' : 'House Rules passed into law' },
    { id: 'repealed', value: String(repealed), label: 'laws repealed' },
    { id: 'offences', value: String(incidents.length), label: `rule breaks${rulesBroken > 1 ? ` across ${rulesBroken} different laws` : ''}` },
    { id: 'detentions', value: String(detentions), label: detentions === 1 ? 'detention from the Headmaster' : 'detentions from the Headmaster' },
    { id: 'immunity', value: String(grants), label: grants === 1 ? 'Diplomatic Immunity unlocked' : 'Diplomatic Immunities unlocked' },
    { id: 'immunity-used', value: String(used), label: 'forfeits dodged with immunity' },
    { id: 'var', value: String(vars.length), label: `VAR reviews${overturned ? ` · ${overturned} overturned` : ''}` },
    { id: 'adjust', value: String(adjust.length), label: `points decisions made purely because ${cfg.hostName} said so` },
    { id: 'break', value: String(breakMin), label: breakMin === 1 ? 'minute of intermission' : 'minutes of intermission' },
  ];
  // Skip irrelevant zero stats.
  return stats.filter((x): x is RetroStat => !!x && x.value !== '0');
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
