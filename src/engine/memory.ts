/**
 * Phase 3.3 — "Were You Paying Attention?" (docs/17-phase-3-3.md, Part A).
 *
 *  - Scenes: the server records which planted-detail scenes were GENUINELY on the TV (≥ MEMORY.seenMs,
 *    not covered by a takeover). Only those details can be asked about; skipped screens never count.
 *  - At most one challenge per played round, ONLY when the Host presses Trigger now (amendment, 9 Dec: no
 *    automatic timing). Pressed at an unsafe moment it is queued and fires at the first safe, quiet checkpoint
 *    (never over a live question, clock, music, recording, reveal, VAR, meeting or any other takeover). Never
 *    triggered = skipped for that round. It never moves the show on — the host continues afterwards.
 *  - 17-second answer window; closes early once every contestant who isn't excused has answered.
 *  - Points are ordinary CHAMPIONSHIP points only (production.adjustments `memory:<challenge>:<cid>`):
 *    never the ledger, round scores, round winners, House Rule privileges or game statistics.
 */
import type { ShowState } from '../shared/types';
import type { SocialState } from '../shared/social';
import { MEMORY, emptyMemory, type MemoryChallenge, type MemoryState, type PlayerMemoryView } from '../shared/missions';
import { MEMORY_DETAILS } from './memoryQuestions';
import { reject } from './errors';
import { enqueue, newId, shownOverlay } from './social';

export function ensureMemory(soc: SocialState): MemoryState {
  if (!soc.memory) soc.memory = emptyMemory();
  return soc.memory;
}

/** Which planted-detail scene is on the TV right now (null when none, or a takeover covers it). */
export function sceneKey(s: ShowState, gameId: (i: number) => string): string | null {
  const soc = s.social;
  if (soc && shownOverlay(soc)) return null;
  switch (s.phase) {
    case 'hostEntrance':
      return 'opening:welcome';
    case 'headmaster':
      return 'opening:headmaster';
    case 'houseRulesIntro':
      return 'opening:houseRules';
    case 'wheel': {
      const w = soc?.chaos?.wheel;
      return w && w.first && (w.stage === 'intro' || w.stage === 'demos') ? 'opening:wheel' : null;
    }
    case 'gameIntro': {
      const st = s.production?.gameIntro.stage;
      return st ? `${st}:${gameId(s.gameIndex)}` : null;
    }
  }
  return null;
}

/** Tracks the scene on screen; a scene counts as displayed once it has been up for MEMORY.seenMs. */
export function stepScenes(s: ShowState, now: number, gameId: (i: number) => string): boolean {
  const soc = s.social;
  if (!soc) return false;
  const m = ensureMemory(soc);
  const key = sceneKey(s, gameId);
  let changed = false;
  const cur = m.scene;
  const snap = () => ({ at: m.scene!.at, gameIndex: s.gameIndex, demoStep: s.production?.gameIntro.demoStep ?? 0, rules: structuredClone(soc.rules) });
  if (cur && cur.key !== key) {
    if (now - cur.at >= MEMORY.seenMs && !(cur.key in m.seen)) {
      m.seen[cur.key] = cur.at;
      (m.sceneData ??= {})[cur.key] = snap();
    }
    m.scene = null;
    changed = true;
  }
  if (key && (!m.scene || m.scene.key !== key)) {
    m.scene = { key, at: now };
    changed = true;
  } else if (key && m.scene && now - m.scene.at >= MEMORY.seenMs && !(key in m.seen)) {
    m.seen[key] = m.scene.at;
    (m.sceneData ??= {})[key] = snap();
    changed = true;
  }
  return changed;
}

/** When a round starts: make its one challenge available to the Host (kept if the round is re-entered). */
export function armMemory(soc: SocialState, gameIndex: number, now: number, _random?: () => number) {
  const m = ensureMemory(soc);
  if (m.plan[gameIndex]) return;
  m.plan[gameIndex] = { at: now, status: 'armed', note: null, requestedAt: null };
}

/** What the Host could be asked about right now in this round (count + why not, for the host panel). */
export function memoryEligibility(s: ShowState, gameId: (i: number) => string): { eligible: number; reason: string | null } {
  const soc = s.social;
  const m = soc?.memory;
  const ref = referenceRound(s, s.gameIndex, gameId);
  const of = MEMORY_DETAILS.filter((d) => d.round === ref);
  const seen = of.filter((d) => m && d.scene in m.seen);
  const pool = seen.filter((d) => !m!.usedDetails.includes(d.id));
  if (pool.length) return { eligible: pool.length, reason: null };
  const from = ref === 'opening' ? 'the opening' : 'the previous round';
  return { eligible: 0, reason: seen.length ? `Every question from ${from} has already been asked` : `Nothing from ${from} was on the TV long enough (2.5 s) to ask about — e.g. those screens were skipped` };
}

export const currentChallenge = (soc: SocialState): MemoryChallenge | null => {
  const m = soc.memory;
  if (!m) return null;
  const c = m.challenges[m.challenges.length - 1];
  return c && !c.voided && soc.overlays.some((o) => o.id === c.overlayId) ? c : null;
};

/** The round a challenge asks about: the most recently completed round before this one, or the opening. */
function referenceRound(s: ShowState, gameIndex: number, gameId: (i: number) => string): string {
  const prev = (s.social?.rounds ?? []).filter((r) => r.gameIndex < gameIndex).sort((a, b) => b.gameIndex - a.gameIndex)[0];
  return prev ? gameId(prev.gameIndex) : 'opening';
}

export interface MemoryEnv {
  now: number;
  random: () => number;
  /** Nothing live in the game (question, clock, music, recording). */
  safe: boolean;
  complete: boolean;
  gameId: (i: number) => string;
  /** Host launch: ignore the planned time (still only at a safe, clear moment). */
  force?: boolean;
  /** Fires by itself at the planned moment (the show); false = only the host's launch (browser tests). */
  auto?: boolean;
}

/** Fires the round's challenge at the first eligible checkpoint. Returns true if anything changed. */
export function stepMemory(s: ShowState, env: MemoryEnv): boolean {
  const soc = s.social;
  if (!soc || s.phase !== 'game') return false;
  const m = ensureMemory(soc);
  const plan = m.plan[s.gameIndex];
  if (!plan || plan.status !== 'armed' || !plan.requestedAt) return false; // only ever when the Host asked
  const now = env.now;
  const quiet = now - (m.lastGameActionAt ?? 0) >= MEMORY.quietMs;
  if (!env.safe || soc.paused || soc.freeze || soc.overlays.length || (!quiet && !env.force)) return false;
  const ref = referenceRound(s, s.gameIndex, env.gameId);
  const pool = MEMORY_DETAILS.filter((d) => d.round === ref && d.scene in m.seen && !m.usedDetails.includes(d.id));
  if (!pool.length) {
    plan.status = 'skipped';
    plan.note = memoryEligibility(s, env.gameId).reason;
    return true;
  }
  const d = pool[Math.min(pool.length - 1, Math.floor(env.random() * pool.length))];
  const c: MemoryChallenge = { id: newId(soc, 'q'), gameIndex: s.gameIndex, detailId: d.id, question: d.question, options: [...d.options], answer: d.answer, shownAt: null, openAt: null, closesAt: null, closedAt: null, answers: {}, excused: [], scored: false, voided: false, overlayId: null };
  m.challenges.push(c);
  m.usedDetails.push(d.id);
  plan.status = 'fired';
  // The TV gets the question and options only — never the answer before it closes.
  const o = enqueue(soc, 'memory', { challengeId: c.id, question: c.question, options: c.options, locked: [], answer: null, results: null }, now, null);
  c.overlayId = o.id;
  return true;
}

/** Timeline + scoring: opens when the overlay appears; closes after 10 s and scores exactly once. */
export function stepChallenge(s: ShowState, now: number): boolean {
  const soc = s.social;
  const c = soc ? currentChallenge(soc) : null;
  if (!soc || !c) return false;
  const o = soc.overlays.find((x) => x.id === c.overlayId)!;
  let changed = false;
  if (c.shownAt === null && o.shownAt !== null) {
    c.shownAt = o.shownAt;
    c.openAt = o.shownAt + MEMORY.introMs;
    c.closesAt = c.openAt + MEMORY.answerMs;
    o.data = { ...o.data, openAt: c.openAt, closesAt: c.closesAt };
    changed = true;
  }
  // Closes at 17 s, or as soon as everyone who isn't excused has answered (straight to the verdict).
  const allIn = c.openAt !== null && now >= c.openAt && s.contestants.every((x) => c.excused.includes(x.id) || !!c.answers[x.id]);
  if (c.closesAt !== null && !c.closedAt && (now >= c.closesAt || allIn)) {
    c.closedAt = now;
    scoreChallenge(s, c, now);
    changed = true;
  }
  return changed;
}

const adjId = (c: MemoryChallenge, cid: string) => `memory:${c.id}:${cid}`;

function scoreChallenge(s: ShowState, c: MemoryChallenge, now: number) {
  const soc = s.social!;
  const p = s.production!;
  const results: Record<string, { option: number | null; correct: boolean; points: number; excused: boolean }> = {};
  for (const x of s.contestants) {
    const a = c.answers[x.id];
    const excused = c.excused.includes(x.id);
    const correct = !!a && a.option === c.answer;
    const points = excused ? 0 : correct ? MEMORY.correct : a ? MEMORY.wrong : MEMORY.none;
    results[x.id] = { option: a?.option ?? null, correct, points, excused };
    if (!excused && !p.adjustments.some((j) => j.id === adjId(c, x.id))) p.adjustments.push({ id: adjId(c, x.id), contestantId: x.id, amount: points, reason: `Were You Paying Attention? ${correct ? 'correct' : a ? 'wrong' : 'no answer'}`, at: now });
  }
  c.scored = true;
  const o = soc.overlays.find((x) => x.id === c.overlayId);
  // Correction 03: the evidence — the scene the question came from, exactly as recorded when it was on the TV.
  const scene = MEMORY_DETAILS.find((x) => x.id === c.detailId)?.scene ?? null;
  const snap = scene ? soc.memory?.sceneData?.[scene] : undefined;
  const evidence = scene ? { scene, ...(snap ?? { at: soc.memory?.seen[scene] ?? 0, gameIndex: s.gameIndex, demoStep: 0, rules: [] }) } : null;
  if (o) o.data = { ...o.data, answer: c.answer, results, closedAt: now, evidence };
}

export function answerChallenge(s: ShowState, soc: SocialState, cid: string, action: Record<string, unknown>, now: number) {
  const c = currentChallenge(soc);
  if (!c || c.id !== action.challengeId) reject('That question has gone');
  if (c.openAt === null || now < c.openAt) reject('Not yet — watch the telly');
  if (c.closedAt || (c.closesAt !== null && now >= c.closesAt)) reject('Too late — time’s up');
  if (c.answers[cid]) reject('Already locked in');
  if (c.excused.includes(cid)) reject('You’ve been excused from this one');
  const opt = Number(action.option);
  if (!Number.isInteger(opt) || opt < 0 || opt >= c.options.length) reject('Pick an answer');
  c.answers[cid] = { option: opt, at: now };
  const o = soc.overlays.find((x) => x.id === c.overlayId);
  if (o) o.data = { ...o.data, locked: Object.keys(c.answers) };
  void s;
}

/** Host controls: launch now, skip the round's challenge, void it (technical), excuse one contestant. */
export function memoryHost(s: ShowState, soc: SocialState, action: Record<string, unknown>, env: MemoryEnv) {
  const m = ensureMemory(soc);
  switch (action.type) {
    case 'memoryLaunch': {
      if (s.phase !== 'game') reject('Only during a round');
      const plan = m.plan[s.gameIndex];
      if (!plan || plan.status !== 'armed') reject('This round’s challenge has already happened (or was skipped)');
      if (plan.requestedAt) reject('Already queued — it goes up at the next safe moment');
      const el = memoryEligibility(s, env.gameId);
      if (!el.eligible) reject(`No question available: ${el.reason}`);
      plan.requestedAt = env.now;
      // Safe now → straight up; otherwise queued for the first safe, quiet moment (stepMemory on each tick).
      stepMemory(s, { ...env, force: true });
      return;
    }
    case 'memorySkip': {
      const plan = m.plan[s.gameIndex];
      if (!plan || plan.status !== 'armed') reject('Nothing armed for this round');
      plan.status = 'skipped';
      plan.note = 'Skipped by the Host';
      plan.requestedAt = null;
      return;
    }
    case 'memoryVoid': {
      const c = m.challenges.find((x) => x.id === action.challengeId);
      if (!c || c.voided) reject('Nothing to void');
      c.voided = true;
      s.production!.adjustments = s.production!.adjustments.filter((a) => !a.id.startsWith(`memory:${c.id}:`));
      soc.overlays = soc.overlays.filter((o) => o.id !== c.overlayId);
      return;
    }
    case 'memoryExcuse': {
      const c = m.challenges.find((x) => x.id === action.challengeId);
      const cid = String(action.contestantId ?? '');
      if (!c || c.voided) reject('Nothing to excuse');
      if (!s.contestants.some((x) => x.id === cid)) reject('Unknown contestant');
      if (c.excused.includes(cid)) reject('Already excused');
      c.excused.push(cid);
      s.production!.adjustments = s.production!.adjustments.filter((a) => a.id !== adjId(c, cid));
      const o = soc.overlays.find((x) => x.id === c.overlayId);
      const res = o?.data.results as Record<string, { excused: boolean; points: number }> | null | undefined;
      if (o && res?.[cid]) o.data = { ...o.data, results: { ...res, [cid]: { ...res[cid], excused: true, points: 0 } } };
      return;
    }
  }
  reject('Unknown action');
}

/** What a phone sees: the running question, its own lock-in, and (once closed) the answer and its own result. */
export function playerMemory(soc: SocialState, me: string): PlayerMemoryView | null {
  const c = currentChallenge(soc);
  const o = c ? soc.overlays.find((x) => x.id === c.overlayId) : null;
  if (!c || !o || o.shownAt === null || c.openAt === null) return null;
  const closed = !!c.closedAt;
  const res = closed ? (o.data.results as Record<string, { points: number }> | null)?.[me] : null;
  return { id: c.id, question: c.question, options: c.options, openAt: c.openAt, closesAt: c.closesAt, closed, mine: c.answers[me]?.option ?? null, answer: closed ? c.answer : null, excused: c.excused.includes(me), result: res ? res.points : null };
}
