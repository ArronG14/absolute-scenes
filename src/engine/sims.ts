/**
 * Phase 2.2 Quick Rehearsal: simulated contestants fill empty seats.
 *
 * They exist ONLY in the rehearsal state (seeded by the server tick while the
 * rehearsal lobby is open; `show.simSeat` is refused outside rehearsal) and
 * are ordinary contestants as far as every game, view and score is concerned
 * — flagged `sim: true` on the Contestant. They act through exactly the same
 * player actions a phone sends (`playerAction`), so all validation, scoring,
 * privacy and animation paths are the real ones. Policy per game:
 *   - timed inputs (typed, choices, votes, orders, guesses, bids): answered
 *     within 1–5 s, a mixture of right and wrong;
 *   - buzzers: they buzz only sometimes and only after a human-length delay,
 *     so a real contestant can win; the host judges them like anyone else;
 *   - the opening ceremony: they hand over ~3 s after their speech unlocks.
 * Nothing else changes: no dashboards, no extra host workflow.
 */
import { SHOW_CONFIG } from '../config/show';
import { CONTESTANT_COLOURS } from '../shared/palette';
import type { ShowState } from '../shared/types';
import { buildView, type EngineEnv } from './show';
import { ensureSocial } from './social';
import { onboardingOf } from './missions';
import { currentChallenge } from './memory';

export interface SimAction {
  contestantId: string;
  channel: 'game' | 'ceremony' | 'social';
  action: { type: string; [k: string]: unknown };
}

/** Seats simulated in this rehearsal (default: all three). */
export const simSeats = (s: ShowState): string[] => s.sim?.seats ?? SHOW_CONFIG.roster.map((r) => r.id);

/** Rehearsal lobby only: claim every simulated seat that nobody holds, with a placeholder profile. */
export function seedSims(s: ShowState, env: EngineEnv): boolean {
  if (!env.rehearsal || s.phase !== 'lobby') return false;
  let changed = false;
  for (const id of simSeats(s)) {
    if (s.contestants.some((c) => c.id === id)) continue;
    const r = SHOW_CONFIG.roster.find((x) => x.id === id);
    if (!r) continue;
    // Colours from the end of the palette, so a real phone keeps the popular ones.
    const colour = [...CONTESTANT_COLOURS].reverse().find((c) => !s.contestants.some((x) => x.colour === c.id))?.id ?? CONTESTANT_COLOURS[0].id;
    s.contestants.push({
      id: r.id,
      name: r.name,
      actualName: r.name,
      colour,
      quote: 'Just keeping this seat warm for the real thing.',
      portrait: null,
      profileAt: env.now,
      token: env.token(),
      joinedAt: env.now,
      seatReleased: false,
      sim: true,
    });
    // Phase 3.3: simulated seats have "read" their briefing and are ready.
    const o = onboardingOf(ensureSocial(s), r.id);
    o.stage = 'ready';
    o.orientationAt = o.briefingAckAt = o.readyAt = env.now;
    changed = true;
  }
  if (changed) s.contestants.sort((a, b) => SHOW_CONFIG.roster.findIndex((r) => r.id === a.id) - SHOW_CONFIG.roster.findIndex((r) => r.id === b.id));
  return changed;
}

// ---------------------------------------------------------------- behaviour

/** Per-moment decisions (timing, whether to act, right or wrong), made once and remembered. */
interface Plan {
  firstSeen: number;
  delay: number;
  act: boolean;
  right: boolean;
  n: number;
}
const plans = new Map<string, Plan>();

function plan(key: string, now: number, rnd: () => number, o: { min: number; max: number; p?: number; right?: number }): Plan {
  let p = plans.get(key);
  if (!p) {
    p = { firstSeen: now, delay: o.min + rnd() * (o.max - o.min), act: rnd() < (o.p ?? 1), right: rnd() < (o.right ?? 0.5), n: Math.floor(rnd() * 1000) };
    plans.set(key, p);
    if (plans.size > 4000) plans.delete(plans.keys().next().value!);
  }
  return p;
}
const due = (p: Plan, now: number) => p.act && now - p.firstSeen >= p.delay;

const WRONG = ['No idea', 'Beyoncé', 'Pass', 'Something Kardashian', 'Adele'];

const shuffled = <T,>(xs: T[], seed: number) => {
  const a = [...xs];
  let x = seed + 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (x * 9301 + 49297) % 233280;
    const j = Math.floor((x / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The actions simulated contestants want to take right now (the server applies them; refusals are ignored). */
export function simActions(s: ShowState, env: EngineEnv): SimAction[] {
  if (!env.rehearsal) return [];
  const sims = s.contestants.filter((c) => c.sim);
  if (!sims.length) return [];
  const now = env.now;
  const rnd = env.random ?? Math.random;
  const out: SimAction[] = [];

  // Opening ceremony: hand over a few seconds after the live speech unlocks.
  const cer = s.production?.ceremony;
  if (s.phase === 'contestantIntros' && cer?.step === 'live' && cer.liveAt && now - cer.liveAt > 3000) {
    const who = s.contestants[cer.index];
    if (who?.sim) out.push({ contestantId: who.id, channel: 'ceremony', action: { type: 'handover', instance: cer.instance } });
  }
  // Phase 3: the Wheel of Chaos — each simulated seat spins a moment after the spins open (never reports anyone).
  const w = s.social?.chaos?.wheel;
  if (s.phase === 'wheel' && w?.stage === 'spinning') {
    for (const c of sims) {
      if (w.spins[c.id]) continue;
      const p = plan(`${s.sessionId}:${c.id}:wheel:${w.gameIndex}`, now, rnd, { min: 1500, max: 4500 });
      if (due(p, now)) out.push({ contestantId: c.id, channel: 'social', action: { type: 'spin' } });
    }
  }
  // Phase 3.3: Were You Paying Attention? — sims answer within the window (mostly right).
  const mc = s.social ? currentChallenge(s.social) : null;
  if (mc && mc.openAt !== null && !mc.closedAt && now >= mc.openAt) {
    for (const c of sims) {
      if (mc.answers[c.id]) continue;
      const p = plan(`${s.sessionId}:${c.id}:memory:${mc.id}`, now, rnd, { min: 1500, max: 6000, right: 0.65 });
      if (due(p, now)) out.push({ contestantId: c.id, channel: 'social', action: { type: 'memoryAnswer', challengeId: mc.id, option: p.right ? mc.answer : (mc.answer + 1 + (p.n % 3)) % mc.options.length } });
    }
  }
  // Phase 3.3: a sim whose emergency meeting failed picks its penalty (alternating points / forfeit).
  for (const e of s.social?.missions?.events ?? []) {
    if (e.kind !== 'exposure' || e.status !== 'denied' || !e.consequence || e.consequence.choice) continue;
    const c = sims.find((x) => x.id === e.by);
    if (!c) continue;
    const p = plan(`${s.sessionId}:${c.id}:consequence:${e.id}`, now, rnd, { min: 2500, max: 5000 });
    if (due(p, now)) out.push({ contestantId: c.id, channel: 'social', action: { type: 'exposureConsequence', eventId: e.id, choice: p.n % 2 ? 'forfeit' : 'points' } });
  }
  // Disciplinary cards: a sim takes the points option (never a drink) a few seconds after its card is shown.
  for (const k of s.social?.cards ?? []) {
    if (k.voided || k.shownAt === null || k.choice) continue;
    const c = sims.find((x) => x.id === k.contestantId);
    if (!c) continue;
    const p = plan(`${s.sessionId}:${c.id}:card:${k.id}`, now, rnd, { min: 2500, max: 5000 });
    if (due(p, now)) out.push({ contestantId: c.id, channel: 'social', action: { type: 'cardPenalty', cardId: k.id, choice: 'points' } });
  }
  if (s.phase !== 'game' || s.social?.paused) return out;
  const gameId = SHOW_CONFIG.lineup[s.gameIndex]?.id;
  const extras = { connected: new Set<string>(), devices: [], lanAddresses: [] };
  const hv: any = (buildView(s, { role: 'host' }, env, extras) as any).game;
  if (!hv) return out;

  for (const c of sims) {
    const g: any = (buildView(s, { role: 'player', contestantId: c.id }, env, extras) as any).game;
    if (!g || g.complete) continue;
    const k = (x: string) => `${s.sessionId}:${c.id}:${gameId}:${x}`;
    const push = (action: SimAction['action']) => out.push({ contestantId: c.id, channel: 'game', action });
    switch (gameId) {
      case 'big-fat-quiz': {
        const ctl = g.control;
        const qid = g.qid;
        if (!ctl || !qid) break;
        if (ctl.type === 'buzzer' && ctl.state === 'active') {
          const p = plan(k(`${qid}:buzz:${ctl.winnerId ?? ''}`), now, rnd, { min: 4000, max: 9000, p: 0.4 });
          if (due(p, now)) push({ type: 'buzz', qid });
        } else if (ctl.type === 'typed' && ctl.state === 'open') {
          const p = plan(k(`${qid}:typed`), now, rnd, { min: 1500, max: 5000, right: 0.55 });
          if (due(p, now)) push({ type: 'lock', qid, text: p.right ? (hv.question?.answer ?? 'Yes') : WRONG[p.n % WRONG.length] });
        } else if (ctl.type === 'choice' && ctl.options?.length && (ctl.state === 'open' || (ctl.state === 'waiting' && ctl.opensAt && now >= ctl.opensAt))) {
          const p = plan(k(`${qid}:choice`), now, rnd, { min: 1000, max: 3500, right: 0.5 });
          const correct = hv.question?.correct;
          const opts: string[] = ctl.options.map((o: { value: string }) => o.value);
          const wrong = opts.filter((o) => o !== correct);
          if (due(p, now)) push({ type: 'lock', qid, option: p.right && correct ? correct : wrong[p.n % wrong.length] ?? opts[0] });
        }
        break;
      }
      case 'bullshit-or-britain':
        if (g.status === 'open' && !g.locked && g.hid) {
          const p = plan(k(`${g.hid}:vote`), now, rnd, { min: 1000, max: 3500 });
          if (due(p, now)) push({ type: 'lock', hid: g.hid, option: p.right ? 'britain' : 'bullshit' });
        }
        break;
      case 'out-of-order':
        if (g.status === 'open' && !g.locked && g.sid && g.events?.length) {
          const p = plan(k(`${g.sid}:order`), now, rnd, { min: 2000, max: 5000 });
          if (due(p, now)) push({ type: 'lock', sid: g.sid, order: shuffled(g.events.map((e: { id: string }) => e.id), p.n) });
        }
        break;
      case 'shot-in-the-dark':
        if (g.qid && !g.locked && !['ready', 'guesses', 'results'].includes(g.status)) {
          const p = plan(k(`${g.qid}:guess`), now, rnd, { min: 1500, max: 5000 });
          const answer = Number(hv.question?.answer ?? 100);
          const guess = Math.max(0, Math.round(answer * (p.right ? 0.92 + rnd() * 0.16 : 0.4 + rnd() * 1.4)));
          if (due(p, now)) push({ type: 'lock', qid: g.qid, value: String(guess) });
        }
        break;
      case 'the-connection': {
        const run = g.run;
        if (run?.buzzerOpen && run.qid) {
          const p = plan(k(`${run.qid}:${run.revealedClues?.length ?? 0}:${run.revealedHints?.length ?? 0}:${run.awaitingReopen ? 'r' : ''}`), now, rnd, { min: 4000, max: 9000, p: 0.3 });
          if (due(p, now)) push({ type: 'buzz', qid: run.qid });
        }
        break;
      }
      case 'name-that-tune':
        if (g.buzzOpen && !g.buzz) {
          const p = plan(k(`${g.index}:${g.playing?.until ?? ''}`), now, rnd, { min: 2500, max: 6000, p: 0.3 });
          if (due(p, now)) push({ type: 'buzz', index: g.index });
        }
        break;
      case 'finish-that-lyric':
        if (Array.isArray(g.stealers) && g.stealers.includes(c.id) && !g.stealBuzz && (g.stage === 'steal' || g.stage === 'floor')) {
          const p = plan(k(`${g.index}:steal`), now, rnd, { min: 2500, max: 6000, p: 0.6 });
          if (due(p, now)) push({ type: 'buzz', index: g.index });
        }
        break;
      case 'blind-bet':
        if (g.phase === 'bidding' && !g.myLock && g.category?.id && typeof g.bid === 'number') {
          const p = plan(k(`${g.category.id}:limit`), now, rnd, { min: 0, max: 0 });
          const limit = 2 + (p.n % 7);
          if (g.bid >= limit) push({ type: 'lock', categoryId: g.category.id, bid: g.bid });
        }
        // Final amendment §6.2: a simulated predictor makes its call a few seconds after the top bid lands.
        if (g.phase === 'challenge' && g.predictions?.predictors?.includes(c.id) && !g.myPrediction && g.challenge?.startedAt === null) {
          const p = plan(k(`${g.index}:predict`), now, rnd, { min: 2500, max: 6000 });
          if (due(p, now)) push({ type: 'predict', index: g.index, pick: p.n % 2 ? 'bs' : 'back' });
        }
        break;
      case 'back-chat': {
        // Phase 3.1: simulated seats complete every mandatory step (no microphone: rehearsal fixtures
        // media/placeholder/bc-sim-*.wav stand in for their recordings) and bet or skip.
        const t = g.turn;
        if (!t) break;
        const tk = (x: string) => k(`t${t.index}:${x}`);
        if (g.role === 'guesser') {
          if (t.stage === 'champion') {
            const p = plan(tk('champion'), now, rnd, { min: 1500, max: 3500 });
            const options = [...g.order.filter((id: string) => id !== c.id), 'host'];
            if (due(p, now)) push({ type: 'chooseChampion', turn: t.index, championId: options[p.n % options.length] });
          } else if (t.stage === 'listen' && !t.hasImitation) {
            const p = plan(tk('imitation'), now, rnd, { min: 3000, max: 6000 });
            if (due(p, now)) push({ type: 'submitImitation', turn: t.index, clipId: 'sim-imitation', durationMs: 2430 });
          } else if ((t.stage === 'betting' || t.stage === 'reveal') && t.hasImitation && !t.guesserReady) {
            const p = plan(tk('ready'), now, rnd, { min: 2000, max: 5000 });
            if (due(p, now)) push({ type: 'ready', turn: t.index });
          }
        } else if (g.role === 'champion' && t.stage === 'record') {
          const p = plan(tk('record'), now, rnd, { min: 2000, max: 4000 });
          if (due(p, now)) push({ type: 'recorded', turn: t.index, clipId: 'sim-champion', durationMs: 1960 });
        }
        if (t.stage === 'betting' && g.canBet && g.myBet?.status === 'deciding' && t.betting?.closedAt === null) {
          const p = plan(tk('bet'), now, rnd, { min: 2000, max: 9000, right: 0.6 });
          if (due(p, now)) push(p.n % 4 !== 0 ? { type: 'bet', turn: t.index, prediction: p.right ? 'correct' : 'incorrect', stake: 1 + (p.n % 20) } : { type: 'skipBet', turn: t.index });
        }
        break;
      }
      case 'outlasted': {
        // Answers from the category's known list (so they sometimes match the Host), or a coin-flip 50/50.
        const r = g.round;
        if (g.stage !== 'round' || !r || r.revealedAt || !r.players.includes(c.id) || g.myAnswer) break;
        const p = plan(k(`r${r.n}`), now, rnd, { min: 1500, max: 5000 });
        const list: string[] = hv.suggestions ?? [];
        if (!due(p, now)) break;
        if (r.options) push({ type: 'answer', n: r.n, option: p.n % 2 });
        else if (list.length) push({ type: 'answer', n: r.n, text: list[p.n % list.length] });
        break;
      }
      case 'perfect-timing': {
        // Believable, never perfect: reactions 190–420 ms with the odd false start; stopwatches
        // mostly within ±12% of the target, sometimes well off; Act II targets anywhere 1–30 s.
        const ff = g.myReact;
        if (ff && ff.eligible && !ff.result && ff.goAt) {
          const p = plan(k(`ff${ff.n}`), now, rnd, { min: 0, max: 0, p: 1, right: 0.93 });
          const reaction = 190 + (p.n % 231);
          if (!p.right) {
            // False start: somewhere in the wait, at least two seconds in.
            if (now >= ff.armedAt + 2000 + (p.n % 2500)) push({ type: 'ffFalse', n: ff.n });
          } else if (now >= ff.goAt + reaction) push({ type: 'ffTap', n: ff.n, ms: reaction });
        }
        const w = g.myWatch;
        const ch = g.challenge;
        if (w && ch && ch.n === w.n && !ch.revealedAt && now >= ch.openAt) {
          const start = plan(k(`c${w.n}:${w.restarts}:start`), now, rnd, { min: 700, max: 3500 });
          if (w.status === 'idle' && due(start, now)) push({ type: 'sw', n: w.n, status: 'running', ms: 0 });
          if (w.status === 'running' || w.status === 'paused') {
            const run = plan(k(`c${w.n}:${w.restarts}:run`), now, rnd, { min: 0, max: 0, right: 0.75 });
            const spread = run.right ? 0.12 : 0.4;
            const factor = 1 + ((((run.n * 7919) % 1000) / 1000) * 2 - 1) * spread;
            const ms = Math.max(120, Math.round(ch.targetMs * factor));
            if (now - run.firstSeen >= Math.min(ms, 4000)) push({ type: 'swLock', n: w.n, ms });
          }
        }
        if (g.stage === 'choosing' && !g.myTarget) {
          const p = plan(k('target'), now, rnd, { min: 1500, max: 5000 });
          const hundredths = 100 + (p.n * 37) % 2901;
          if (due(p, now)) push({ type: 'target', value: (p.n % 3 === 0 ? Math.round(hundredths / 100) * 100 : hundredths) / 100 });
        }
        break;
      }
      case 'specialist-round': {
        // Final gameplay: simulated predictors call it a few seconds after the wheel lands.
        const P = g.predictions;
        if (P && P.predictors.includes(c.id) && !g.myPrediction && P.revealAt === null && (!g.spin || now >= g.spin.landAt)) {
          const p = plan(k(`${P.target}:predict`), now, rnd, { min: 2500, max: 6000 });
          if (due(p, now)) push({ type: 'predict', target: P.target, pick: p.n % 2 ? 'bs' : 'back' });
        }
        // A simulated questionmaster runs the Host's round: starts the clock, then marks answers (mostly right).
        const q = g.qm;
        const t = g.turn;
        if (q && t && t.pid === 'guest') {
          if (t.status === 'preview') {
            const p = plan(k('qm:start'), now, rnd, { min: 1500, max: 3000 });
            if (due(p, now)) push({ type: 'qmStart' });
          } else if (t.status === 'active') {
            const left = (t.deadline ?? now) - now;
            const p = plan(k(`qm:q${t.index}`), now, rnd, { min: 1200, max: 2600, right: 0.6 });
            if (left <= 0) push({ type: 'qmFinish' });
            else if (due(p, now)) push({ type: 'qmJudge', index: t.index, result: p.right ? 'correct' : p.n % 3 ? 'incorrect' : 'pass' });
          }
        }
        break;
      }
    }
  }
  return out;
}
