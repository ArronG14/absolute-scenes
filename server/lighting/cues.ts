/**
 * Room lighting choreography (12 Dec, docs/31-room-lighting.md) — PURE: show
 * state in, effects out. Four whole-device zones: `bars` (H6046 light bars),
 * `downs` (H608A string downlights), `kitchen` and `table` (H618A strips).
 *
 * Philosophy (producer): ordinary gameplay is visual feedback → LIGHT BARS
 * ONLY. Major events (round winners, the rule-break alarm, the Headmaster)
 * take the WHOLE ROOM. Cinematic sequences (the four introductions, the
 * closing ceremony) are a full lighting production: chases between zones,
 * rainbow and aurora sweeps, brief controlled flash bursts, darkness on the
 * pauses, explosions on the names. Timed from the same server timestamps and
 * narration cue sheets the TV uses.
 *
 * Rules: NO gold / mustard / amber / orange on the lights; never a contestant
 * colour that could reveal a placing before its name; flash bursts are short
 * (≤ ~1.5 s) and never total darkness (dark moments keep a low glow).
 */
import type { ShowState } from '../../src/shared/types';
import type { WholeShowConfig } from '../../src/shared/social';
import { HOST_COLOUR, colourById } from '../../src/shared/palette';
import { CEREMONY_BLACKOUT_MS, CEREMONY_HOST_INDEX, type IntroCueSheet } from '../../src/shared/production';
import { AFTER_NAME, FALLBACK_CUES, FINALE_LEAD_MS, NIN, narrationTarget, type FinaleCue } from '../../src/shared/finale';
import { SHOW_CONFIG } from '../../src/config/show';
import type { Look, RGB } from './govee';

export type Zone = 'bars' | 'downs' | 'kitchen' | 'table';
export const ALL_ZONES: Zone[] = ['bars', 'downs', 'kitchen', 'table'];
export type ZoneLook = Look | 'base';
export type Step = { at: number } & Partial<Record<Zone, ZoneLook>>;
export interface Effect {
  name: string;
  priority: number;
  /** Absolute server time (ms) step 0 is relative to. */
  startAt: number;
  steps: Step[];
  /** 'base' = restore the captured defaults after the last step; 'hold' = keep the last look until replaced. */
  end: 'base' | 'hold';
}

export const PRIORITY = { buzz: 10, answer: 10, scene: 30, round: 35, headmaster: 40, alarm: 50, test: 60 } as const;

// ---------------------------------------------------------------- colours (no gold, mustard, amber or orange)

const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};
export const C = {
  midnight: { r: 10, g: 20, b: 140 },
  royal: { r: 30, g: 40, b: 255 },
  indigo: { r: 60, g: 0, b: 220 },
  violet: { r: 130, g: 0, b: 255 },
  purple: { r: 190, g: 0, b: 255 },
  magenta: { r: 255, g: 0, b: 170 },
  pink: { r: 255, g: 40, b: 120 },
  cyan: { r: 0, g: 170, b: 255 },
  sky: { r: 60, g: 140, b: 255 },
  teal: { r: 0, g: 200, b: 170 },
  aqua: { r: 0, g: 255, b: 150 },
  turquoise: hex(HOST_COLOUR.hex),
  green: { r: 0, g: 255, b: 40 },
  red: { r: 255, g: 0, b: 0 },
  subway: { r: 238, g: 30, b: 46 },
  lilac: { r: 170, g: 120, b: 255 },
  jamaica: { r: 0, g: 160, b: 60 },
  electric: { r: 0, g: 90, b: 255 },
  white: { r: 255, g: 255, b: 255 },
};
/** A rainbow without the yellow/orange band (the producer's no-gold rule). */
export const RAINBOW: RGB[] = [C.red, C.pink, C.magenta, C.purple, C.violet, C.royal, C.cyan, C.aqua, C.green];
/** Aurora: drifting greens, teals and violets. */
export const AURORA: RGB[] = [C.aqua, C.teal, C.cyan, C.violet, C.purple, C.green];
const WHITE = 6500;
const COOL = 5200;
const WARM = 2700;
const rgb = (c: RGB, bri: number): Look => ({ rgb: c, bri });
const white = (kelvin: number, bri: number): Look => ({ kelvin, bri });
export const personRGB = (colourId: string | undefined | null): RGB => hex(colourId === HOST_COLOUR.id ? HOST_COLOUR.hex : colourById(colourId).hex);

/** Lights are fractionally slower than pixels: fire the decisive hits this much early. */
export const LIGHT_LEAD_MS = 60;

const s = (sec: number) => Math.round(sec * 1000);
const room = (l: ZoneLook): Partial<Record<Zone, ZoneLook>> => ({ bars: l, downs: l, kitchen: l, table: l });
/** The same look on every zone at `at` (seconds). */
const all = (at: number, l: ZoneLook): Step => ({ at: s(at), ...room(l) });
/** Colours travelling around the room: each step shifts the sequence one zone along (bars → downs → table → kitchen). */
const ORDER: Zone[] = ['bars', 'downs', 'table', 'kitchen'];
function chase(from: number, to: number, every: number, colours: RGB[], bri: number): Step[] {
  const out: Step[] = [];
  for (let t = from, i = 0; t < to - 0.01; t += every, i++) {
    const st: Step = { at: s(t) };
    ORDER.forEach((z, k) => (st[z] = rgb(colours[(i + k) % colours.length], bri)));
    out.push(st);
  }
  return out;
}
/** A slow aurora drift: each zone on its own phase. */
const aurora = (from: number, to: number, bri: number, every = 2.2) => chase(from, to, every, AURORA, bri);
/** A brief controlled flash burst (≤ ~1.5 s): two looks swapping on the given zones (split = neighbours opposite). */
function burst(from: number, n: number, every: number, a: Look, b: Look, zones: Zone[] = ORDER, split = true): Step[] {
  const out: Step[] = [];
  for (let i = 0; i < n; i++) {
    const st: Step = { at: s(from + i * every) };
    zones.forEach((z, k) => (st[z] = (i + (split ? k : 0)) % 2 ? b : a));
    out.push(st);
  }
  return out;
}
/** One zone at a time lights up on a punchline (rotating around the room), then drops back. */
function hits(times: number[], back: (t: number) => Look, colour?: RGB): Step[] {
  return times.flatMap((t, i) => {
    const z = ORDER[i % ORDER.length];
    return [{ at: s(t), [z]: colour ? rgb(colour, 100) : white(WHITE, 100) } as Step, { at: s(t + 0.35), [z]: back(t) } as Step];
  });
}
const effect = (name: string, priority: number, startAt: number, steps: Step[], end: 'base' | 'hold'): Effect => ({ name, priority, startAt, steps: steps.sort((a, b) => a.at - b.at), end });
const hold = (name: string, startAt: number, steps: Step[]) => effect(name, PRIORITY.scene, startAt, steps, 'hold');

// ---------------------------------------------------------------- ordinary gameplay: LIGHT BARS ONLY

export const buzzEffect = (colour: RGB, now: number): Effect => effect('buzz', PRIORITY.buzz, now, [{ at: 0, bars: rgb(colour, 100) }, { at: 45_000, bars: 'base' }], 'base');

export const answerEffect = (correct: boolean, now: number): Effect =>
  effect(correct ? 'correct' : 'incorrect', PRIORITY.answer, now, [{ at: 0, bars: rgb(correct ? C.green : C.red, 100) }, { at: 2000, bars: 'base' }], 'base');

// ---------------------------------------------------------------- major events: THE WHOLE ROOM

/** The siren: the whole room in red — hard flashes with the siren (2.5 s), then heavy pulses, then back. */
export const alarmEffect = (now: number): Effect =>
  effect('alarm', PRIORITY.alarm, now, [...burst(0, 9, 0.3, rgb(C.red, 100), rgb(C.red, 6)), ...[2.7, 3.3, 3.9].map((t, i) => all(t, rgb(C.red, i % 2 ? 30 : 100))), all(4.5, 'base')], 'base');

/** The Headmaster's signature: the room dips, a blue wave travels round it, one huge electric-blue swell, back. */
export const headmasterEffect = (now: number): Effect =>
  effect('headmaster', PRIORITY.headmaster, now, [all(0, rgb(C.midnight, 6)), ...ORDER.map((z, i) => ({ at: s(0.2 + i * 0.12), [z]: rgb(C.electric, 100) }) as Step), all(1.0, rgb(C.electric, 100)), all(1.6, rgb(C.royal, 45)), all(2.8, 'base')], 'base');

/**
 * Round winner — the whole room joins the TV's reveal: 2.2 s of drumroll (room dimmed, the bars pulsing
 * neutral white — never a contestant colour), then on the winner the room EXPLODES in their colour (joint
 * winners: their colours split across the room), a flash burst, pulses, and back to normal.
 */
export function roundEffect(winners: RGB[], allZero: boolean, at: number): Effect {
  const steps: Step[] = [all(0, rgb(C.midnight, 8)), ...[0, 0.55, 1.1, 1.65].map((t, i) => ({ at: s(t), bars: white(WHITE, i % 2 ? 20 : 70) }) as Step)];
  const hit = 2.2;
  if (allZero || !winners.length) {
    steps.push(all(hit, rgb(C.midnight, 18)), all(hit + 1.5, rgb(C.indigo, 10)), all(hit + 4, 'base'));
    return effect('round', PRIORITY.round, at, steps, 'base');
  }
  const col = (k: number) => winners[k % winners.length];
  const explode: Step = { at: s(hit) - LIGHT_LEAD_MS };
  ORDER.forEach((z, k) => (explode[z] = rgb(col(k), 100)));
  steps.push(explode, ...burst(hit + 0.3, 6, 0.2, rgb(col(0), 100), white(WHITE, 100)));
  for (let t = hit + 1.5, i = 0; t < hit + 7; t += 0.5, i++) {
    const st: Step = { at: s(t) };
    ORDER.forEach((z, k) => (st[z] = rgb(col(k + (winners.length > 1 ? i : 0)), (i + k) % 2 ? 45 : 100)));
    steps.push(st);
  }
  steps.push(all(hit + 7.5, rgb(col(0), 70)), all(hit + 9, 'base'));
  return effect('round', PRIORITY.round, at, steps, 'base');
}

/** Identify a zone (host panel): a bright magenta/white blink for ~2.4 s, then exactly what it was. */
export const identifyEffect = (zone: Zone, now: number): Effect =>
  effect(`identify:${zone}`, PRIORITY.test, now, [...[0, 0.4, 0.8, 1.2, 1.6, 2.0].map((t, i) => ({ at: s(t), [zone]: i % 2 ? white(WHITE, 100) : rgb(C.magenta, 100) }) as Step), { at: s(2.4), [zone]: 'base' } as Step], 'base');

export type Trigger =
  | { kind: 'buzz'; cid: string; gameIndex: number }
  | { kind: 'answer'; cid: string; correct: boolean }
  | { kind: 'alarm' }
  | { kind: 'headmaster' }
  | { kind: 'round'; at: number; winners: string[]; allZero: boolean };

/** Authoritative events between two committed states (never on the first load). */
export function triggers(prev: ShowState, next: ShowState): Trigger[] {
  const out: Trigger[] = [];
  const seen = new Set((prev.production?.events ?? []).map((e) => e.key));
  for (const e of next.production?.events ?? []) {
    if (seen.has(e.key)) continue;
    if (e.kind === 'buzz') out.push({ kind: 'buzz', cid: e.contestantId, gameIndex: e.gameIndex });
    else if (e.kind === 'correct' || e.kind === 'incorrect') out.push({ kind: 'answer', cid: e.contestantId, correct: e.kind === 'correct' });
  }
  // The siren / bell play when the overlay is actually PRESENTED (queued reports wait for a safe moment).
  const before = new Map((prev.social?.overlays ?? []).map((o) => [o.id, o.shownAt]));
  for (const o of next.social?.overlays ?? []) {
    if (o.shownAt === null || before.get(o.id) === o.shownAt) continue;
    if (o.kind === 'ruleBreak' || o.kind === 'accusation') out.push({ kind: 'alarm' });
    else if (o.kind === 'headmaster') out.push({ kind: 'headmaster' });
  }
  // The round winner: when the Host presses Reveal (or Replay) — the TV's reveal runs from the same moment.
  if (next.phase === 'roundEnd') {
    const r = next.social?.rounds.at(-1);
    const pr = prev.social?.rounds.at(-1);
    const at = Math.max(r?.revealAt ?? 0, next.production?.roundReplayAt ?? 0);
    const prevAt = prev.phase === 'roundEnd' && pr && pr.gameIndex === r?.gameIndex ? Math.max(pr.revealAt ?? 0, prev.production?.roundReplayAt ?? 0) : 0;
    if (r && r.stage !== 'holding' && r.revealAt && at > prevAt) out.push({ kind: 'round', at, winners: r.winners, allZero: r.allZero });
  }
  return out;
}

// ---------------------------------------------------------------- scenes

export interface SceneCtx {
  whole: WholeShowConfig;
  /** Slot → file present (introduce-<id>, hostEntrance, finale-…), so timelines follow what the TV will actually play. */
  media: Record<string, boolean>;
}

/** Narration word times of the cinematic introductions (copied from src/client/tv/intros/*Intro.tsx → AT). */
export const INTRO_BEATS: Record<string, { hits: number[]; ladies: number; noise: number; theOne: number; theOnly: number; name: number; nameEnd: number; palette: RGB[]; flavour: Step[] }> = {
  // Alise — the empress: royal purples and magentas; "Queen… Empress… CHAOS" crowns the build.
  alise: {
    hits: [1.2, 4.0, 8.9, 13.46, 16.24, 20.92, 22.74, 26.2, 31.0],
    ladies: 40.38, noise: 42.44, theOne: 43.52, theOnly: 44.46, name: 45.68, nameEnd: 47.14,
    palette: [C.purple, C.magenta, C.violet, C.pink],
    flavour: [all(33.54, rgb(C.magenta, 70)), all(35.96, rgb(C.purple, 85)), ...burst(38.22, 5, 0.22, rgb(C.magenta, 100), white(WHITE, 100)), all(39.4, rgb(C.violet, 30))],
  },
  // Keisha — New York: subway red, sky blue and white; "PANIC" and "OVERTHINKING" hit hard.
  keisha: {
    hits: [2.5, 5.86, 8.3, 10.6, 13.36, 15.8, 19.64, 20.8, 23.54, 25.82, 28.2, 31.32, 34.24],
    ladies: 44.44, noise: 46.38, theOne: 47.44, theOnly: 48.4, name: 49.54, nameEnd: 50.86,
    palette: [C.subway, C.sky, C.royal, C.pink],
    flavour: [...burst(37.3, 5, 0.2, rgb(C.subway, 100), white(WHITE, 100)), ...burst(39.3, 4, 0.22, rgb(C.sky, 100), rgb(C.subway, 100)), all(40.34, rgb(C.royal, 70)), all(42.34, rgb(C.subway, 60)), all(43.2, rgb(C.royal, 25))],
  },
  // Keira — the daydream over Hounslow: a lilac, sky and pink aurora drifting round the room.
  keira: {
    hits: [2.62, 6.78, 10.0, 13.58, 17.92, 21.78, 24.62, 29.9, 32.08, 36.58, 40.28, 43.44, 45.0, 47.3],
    ladies: 49.36, noise: 51.08, theOne: 52.26, theOnly: 53.14, name: 54.2, nameEnd: 55.3,
    palette: [C.lilac, C.sky, C.pink, C.aqua],
    flavour: [...chase(33.12, 36.4, 0.55, [C.lilac, C.sky, C.pink, C.aqua], 60)],
  },
};
export const HOST_BEATS = {
  contestants: 3.06, but: 4.8, mastermind: 7.84, representing: 10.58, island: 11.78, jamaica: 12.98,
  punch: [14.32, 16.04, 17.14, 18.14, 19.76, 21.4, 21.98, 23.52, 25.96, 26.68, 29.14, 30.96, 32.12, 33.34, 35.72, 39.32, 41.42, 42.18, 44.46],
  swear: 25.22, arsenal: 36.8, master: 45.7, champion: 49.56, trend: 51.48, king: 57.58,
  hero: 61.04, inspiration: 62.16, global: 63.74, wonder: 65.72, phenomenon: 67.74, supreme: 70.44,
  ladies: 75.6, noise: 77.24, theOne: 78.44, theOnly: 79.18, unrivalled: 80.24, arron: 83.02, gill: 83.96, nameEnd: 84.92,
};

/** A contestant's introduction, t = narration seconds (t0 = after the 2 s blackout). */
export function contestantIntro(id: string, colour: RGB, t0: number, real: boolean): Effect {
  const b = real ? INTRO_BEATS[id] : undefined;
  if (!b) {
    // No recording: the TV runs a 4 s native beat (reveal 2.5, name end 4).
    return hold(`intro:${id}`, t0, [all(-2, rgb(C.midnight, 5)), all(2.5, rgb(colour, 100)), ...burst(2.8, 5, 0.2, rgb(colour, 100), white(WHITE, 100)), all(5, rgb(colour, 70))]);
  }
  const P = b.palette;
  const back = (t: number) => rgb(P[Math.floor(t / 2.4) % P.length], 22);
  const steps: Step[] = [
    all(-2, rgb(C.midnight, 4)), // the room goes dark for the blackout
    ...chase(0.1, b.ladies - 0.1, 2.4, P, 22), // their palette drifting round the room under the narration
    ...hits(b.hits, back), // punchlines: a white hit travelling zone to zone
    ...b.flavour,
    // "Ladies and gentlemen…": the room drops, one cold spotlight.
    all(b.ladies, rgb(C.midnight, 8)),
    { at: s(b.ladies), downs: white(COOL, 55) },
    // "…make some NOISE": a rainbow tears round the room.
    ...chase(b.noise, b.theOne, 0.3, RAINBOW, 85),
    all(b.theOne, rgb(C.violet, 95)),
    ...burst(b.theOnly, 3, 0.2, rgb(C.royal, 100), white(WHITE, 100)),
    all(b.name - 0.35, rgb(C.midnight, 2)), // the breath before the name
    // THE NAME — the whole room explodes in their colour (never before this moment), then a flash burst.
    { at: s(b.name) - LIGHT_LEAD_MS, ...room(rgb(colour, 100)) },
    ...burst(b.name + 0.25, 6, 0.2, rgb(colour, 100), white(WHITE, 100)),
    // The applause: their colour chasing white round the room.
    ...chase(b.nameEnd + 0.3, b.nameEnd + 6, 0.45, [colour, colour, C.white, P[0]], 100),
    // During their speech: the room stays theirs, softly.
    { at: s(b.nameEnd + 6.3), bars: rgb(colour, 75), downs: white(WARM, 50), kitchen: rgb(colour, 45), table: rgb(colour, 45) },
  ];
  return hold(`intro:${id}`, t0, steps);
}

/** The Host's introduction — the headline act. Darkness, Jamaica, Arsenal, an aurora, a rainbow storm, and GILL. */
export function hostIntro(t0: number, cues: IntroCueSheet | undefined, real: boolean): Effect {
  const T = C.turquoise;
  void cues;
  if (!real) {
    return hold('intro:host', t0, [all(-2, rgb(C.midnight, 3)), all(2.5, rgb(T, 100)), ...burst(2.8, 7, 0.18, rgb(T, 100), white(WHITE, 100)), ...chase(4.2, 9, 0.4, RAINBOW, 100), all(9.5, rgb(T, 80))]);
  }
  const B = HOST_BEATS;
  const steps: Step[] = [
    all(-2, rgb(C.midnight, 2)), // darkness (just enough glow to move)
    // A turquoise heartbeat on the bars alone…
    ...[0.2, 1.4, 2.6].flatMap((t) => [{ at: s(t), bars: rgb(T, 35) } as Step, { at: s(t + 0.5), bars: rgb(T, 6) } as Step]),
    { at: s(B.contestants), kitchen: rgb(C.royal, 25) },
    { at: s(B.but), table: rgb(C.royal, 25) },
    all(B.mastermind, white(WHITE, 100)), // MASTERMIND — the whole room flashes
    all(B.mastermind + 0.3, rgb(C.midnight, 12)),
    // "Representing… the island of… JAMAICA": green and dark racing round the room.
    { at: s(B.representing), bars: rgb(C.jamaica, 40) },
    ...chase(B.jamaica, B.jamaica + 1.3, 0.25, [C.jamaica, C.midnight, C.jamaica, C.green], 100),
    // The CV: an aurora rolling round the room, every punchline landing somewhere new.
    ...aurora(B.jamaica + 1.4, B.master, 25, 1.8),
    ...hits(B.punch, () => rgb(C.teal, 25)),
    all(B.swear, rgb(C.red, 100)), // the swear: red
    all(B.swear + 0.35, rgb(C.violet, 25)),
    ...burst(B.arsenal, 6, 0.2, rgb(C.red, 100), white(WHITE, 100)), // Arsenal: red and white
    all(B.arsenal + 1.3, rgb(C.teal, 25)),
    // MASTER OF CEREMONIES (build 2): the aurora rises.
    ...aurora(B.master, B.trend, 55, 1.2),
    all(B.champion, white(WHITE, 100)),
    all(B.champion + 0.3, rgb(C.violet, 55)),
    // TREND SETTER (build 3): a rainbow rolling round the room.
    ...chase(B.trend, B.hero, 0.6, RAINBOW, 70),
    ...burst(B.king, 4, 0.2, rgb(C.purple, 100), white(WHITE, 100)), // KING
    // YOUR HERO (build 4): faster, brighter, punchlines in white.
    ...chase(B.hero, B.supreme, 0.38, RAINBOW, 90),
    ...hits([B.inspiration, B.global, B.wonder, B.phenomenon], () => rgb(C.magenta, 90)),
    // SUPREME AUTHORITY (build 5): turquoise against magenta, the room split in two and swapping.
    ...burst(B.supreme, 17, 0.3, rgb(T, 100), rgb(C.magenta, 100)),
    // LADIES AND GENTLEMEN: the room drops, one cold spotlight…
    all(B.ladies, rgb(C.midnight, 8)),
    { at: s(B.ladies), downs: white(COOL, 70) },
    // …MAKE SOME NOISE: a rainbow storm.
    ...chase(B.noise, B.theOne, 0.25, RAINBOW, 100),
    all(B.theOne, white(WHITE, 100)),
    all(B.theOne + 0.3, rgb(C.violet, 70)),
    all(B.theOnly, rgb(C.magenta, 100)),
    all(B.theOnly + 0.4, rgb(C.purple, 60)),
    all(B.unrivalled, rgb(C.midnight, 2)), // darkness
    { at: s(B.arron), bars: rgb(T, 45) }, // "ARRON…" a glimmer
    // "…GILL": the LED wall shatters — the WHOLE ROOM turquoise, a flash storm, then a victory lap.
    { at: s(B.gill) - LIGHT_LEAD_MS, ...room(rgb(T, 100)) },
    ...burst(B.gill + 0.2, 8, 0.18, rgb(T, 100), white(WHITE, 100)),
    ...chase(B.nameEnd + 0.6, B.nameEnd + 9, 0.35, [T, C.magenta, T, C.violet, T, C.cyan], 100),
    ...burst(B.nameEnd + 9, 5, 0.22, white(WHITE, 100), rgb(T, 100)),
    ...chase(B.nameEnd + 10.2, B.nameEnd + 15, 0.5, RAINBOW, 100),
    { at: s(B.nameEnd + 15.5), bars: rgb(T, 80), downs: white(WARM, 60), kitchen: rgb(T, 50), table: rgb(T, 50) },
  ];
  return hold('intro:host', t0, steps);
}

const narr = (ctx: SceneCtx, which: 'third' | 'winner', id: string | null): FinaleCue => {
  const cfg = ctx.whole.media?.finaleNarration;
  return id && cfg?.[which][id] && cfg.cues[which][id] && ctx.media[`finale-${which}-${id}`] ? cfg.cues[which][id] : FALLBACK_CUES[which];
};

/** The presentation-driven scene for this state, or null (= ordinary show: the captured defaults). */
export function scene(st: ShowState, ctx: SceneCtx): { key: string; effect: Effect } | null {
  const p = st.production;
  if (!p) return null;
  const colourOf = (id: string) => personRGB(st.contestants.find((c) => c.id === id)?.colour);
  switch (st.phase) {
    case 'trailer':
      return { key: `trailer:${p.phaseAt}`, effect: hold('trailer', p.phaseAt, [all(0, rgb(C.midnight, 10)), ...aurora(1, 120, 15, 3)]) };
    case 'contestantIntros': {
      const c = p.ceremony;
      if (!c) return null;
      if (c.step === 'hostReady') return { key: 'intro:hostReady', effect: hold('intro:hostReady', c.at, [all(0, rgb(C.midnight, 6)), { at: 0, bars: rgb(C.turquoise, 10) }]) };
      const isHost = c.index === CEREMONY_HOST_INDEX;
      const id = isHost ? 'host' : SHOW_CONFIG.roster[c.index]?.id;
      if (!id) return null;
      const t0 = c.at + CEREMONY_BLACKOUT_MS;
      if (c.step === 'playing')
        return {
          key: `intro:${c.instance}`,
          effect: isHost ? hostIntro(t0, ctx.whole.media?.introCues?.host, !!ctx.media.hostEntrance) : contestantIntro(id, colourOf(id), t0, !!ctx.media[`introduce-${id}`]),
        };
      const col = isHost ? C.turquoise : colourOf(id);
      return { key: `intro:${c.instance}:after`, effect: hold(`intro:${id}:after`, c.at, [{ at: 0, bars: rgb(col, 75), downs: white(WARM, 50), kitchen: rgb(col, 45), table: rgb(col, 45) }]) };
    }
    case 'hostEntrance':
      return { key: `welcome:${p.phaseAt}`, effect: hold('welcome', p.phaseAt, [{ at: 0, bars: rgb(C.turquoise, 60), downs: white(WARM, 65), kitchen: rgb(C.turquoise, 40), table: white(WARM, 50) }]) };
    case 'transition':
      // Only the End of Games screen (past the last lineup entry) is a scene; between games = the defaults.
      if (SHOW_CONFIG.lineup[st.gameIndex]) return null;
      return {
        key: `eog:${p.phaseAt}`,
        effect: hold('endOfGames', p.phaseAt, [
          all(0.3, white(WHITE, 100)), // the final whistle
          ...chase(0.6, 3.4, 0.2, [C.violet, C.cyan, C.magenta, C.royal], 90), // the games stamped one by one
          all(3.6, rgb(C.royal, 100)), // "THE GAMES ARE OVER"
          ...burst(3.7, 4, 0.2, white(WHITE, 100), rgb(C.royal, 100)),
          { at: s(4.6), bars: rgb(C.purple, 60), downs: white(WARM, 50), kitchen: rgb(C.violet, 40), table: rgb(C.violet, 40) },
          ...chase(6.6, 8.4, 0.3, [C.purple, C.violet, C.magenta, C.royal], 70), // "…far from over"
          { at: s(8.6), bars: rgb(C.purple, 60), downs: white(WARM, 50), kitchen: rgb(C.violet, 40), table: rgb(C.violet, 40) },
        ]),
      };
    case 'awards': {
      const a = p.awards;
      const cur = a?.list[a.index];
      const anticipation: Step = { at: 0, bars: rgb(C.purple, 50), downs: white(WARM, 30), kitchen: rgb(C.violet, 30), table: rgb(C.violet, 30) };
      if (!a || !cur) return { key: 'awards:none', effect: hold('awards', p.phaseAt, [anticipation]) };
      if (!a.revealed || !a.revealAt) {
        const steps: Step[] = a.index === 0 ? [...chase(0, 1.4, 0.2, [C.violet, C.white, C.purple, C.magenta], 100), { ...anticipation, at: 1500 }] : [anticipation];
        return { key: `awards:${a.index}:intro`, effect: hold('award', a.at, steps) };
      }
      const cols = cur.winners.map((w) => personRGB(w.colour));
      const c0 = cols[0] ?? C.violet;
      const land: Step = { at: 3000 };
      ORDER.forEach((z, k) => (land[z] = rgb(cols[k % Math.max(1, cols.length)] ?? c0, 100)));
      return {
        key: `awards:${a.index}:reveal:${a.revealAt}`,
        effect: hold('awardReveal', a.revealAt, [
          all(0, rgb(C.purple, 15)), // the drumroll: the room dims and builds
          ...[0.4, 0.8, 1.2, 1.6, 2.0].map((t, i) => ({ at: s(t), bars: rgb(C.purple, 20 + i * 15), kitchen: rgb(C.violet, 15 + i * 10), table: rgb(C.violet, 15 + i * 10) }) as Step),
          { at: 2600 - LIGHT_LEAD_MS, ...room(white(WHITE, 100)) }, // the envelope's flash
          land,
          ...burst(3.2, 4, 0.2, rgb(c0, 100), white(WHITE, 100)),
          ...(cols.length > 1 ? chase(4.2, 9, 0.6, cols, 90) : []),
          { at: 9000, bars: rgb(c0, 70), downs: white(WARM, 50), kitchen: rgb(c0, 40), table: rgb(c0, 40) },
        ]),
      };
    }
    case 'declassified': {
      const d = p.declassified;
      const step = d?.step ?? 0;
      const spy: Step = { at: 600, bars: rgb(C.cyan, 50), downs: white(WARM, 20), kitchen: rgb(C.teal, 25), table: rgb(C.teal, 25) };
      const steps: Step[] = step === 0 ? [{ ...spy, at: 0 }] : [{ at: 0, ...room(white(WHITE, 80)) }, spy];
      return { key: `declassified:${step}`, effect: hold('declassified', d?.at ?? p.phaseAt, steps) };
    }
    case 'finale': {
      const f = p.finale;
      if (!f) return null;
      const step = f.step === 'podium' ? 'intro' : f.step;
      return { key: `finale:${step}:${f.at}`, effect: finaleScene(st, ctx, step) };
    }
    case 'credits': {
      const at = p.creditsAt ?? p.phaseAt;
      const steps: Step[] = [...aurora(0, 55, 40, 3), { at: s(56), ...room('base') }]; // the sign-off: the room goes back to normal
      return { key: `credits:${at}`, effect: effect('credits', PRIORITY.scene, at, steps, 'base') };
    }
  }
  return null;
}

function finaleScene(st: ShowState, ctx: SceneCtx, step: string): Effect {
  const f = st.production!.finale!;
  const lead = FINALE_LEAD_MS;
  const t0 = f.at + lead;
  const dark = all(-lead / 1000, rgb(C.midnight, 3));
  if (step === 'retro') {
    // Night in Numbers: every chapter repaints the room in a new colour (landing zone by zone).
    const looks = [C.royal, C.cyan, C.magenta, C.teal, C.violet, C.purple];
    const steps: Step[] = [all(0, rgb(C.midnight, 25)), ...chase(1.6, 4.8, 0.3, RAINBOW, 60)];
    f.retro.forEach((_, k) => {
      const c = looks[k % looks.length];
      const at = (NIN.opener + k * NIN.perStat) / 1000;
      steps.push(...ORDER.map((z, i) => ({ at: s(at + i * 0.12), [z]: z === 'downs' ? white(WARM, 20) : rgb(c, 70) }) as Step));
    });
    steps.push({ at: NIN.total(f.retro.length), ...room(rgb(C.midnight, 35)), downs: white(WARM, 20) });
    return hold('nightInNumbers', f.startedAt, steps);
  }
  if (step === 'intro') {
    const cfg = ctx.whole.media?.finaleNarration;
    const cue: FinaleCue = cfg?.intro && ctx.media['finale-intro'] ? cfg.cues.intro : FALLBACK_CUES.intro;
    const tri = cue.triptych ?? cue.duration * 0.4;
    const esc = cue.escalate ?? cue.duration * 0.8;
    const steps: Step[] = [dark];
    // Every phrase: a pulse on the bars and one more zone (travelling round the room); violet as it escalates.
    cue.beats.forEach((b, i) => {
      const z = ORDER[1 + (i % 3)];
      const [hi, lo] = b < tri ? [45, 10] : b < esc ? [70, 25] : [100, 55];
      const c = b < esc ? C.royal : C.violet;
      steps.push({ at: s(b), bars: rgb(c, hi), [z]: rgb(c, hi) } as Step, { at: s(b + 0.6), bars: rgb(c, lo), [z]: rgb(c, lo) } as Step);
    });
    steps.push({ at: s(tri), downs: white(COOL, 40) }, ...aurora(esc, cue.duration - 0.2, 70, 0.9));
    steps.push({ at: s(cue.duration) - LIGHT_LEAD_MS, ...room(white(WHITE, 100)) }, ...burst(cue.duration + 0.2, 3, 0.2, white(WHITE, 100), rgb(C.purple, 100)));
    steps.push({ at: s(cue.duration + 1), bars: rgb(C.purple, 60), downs: white(WHITE, 40), kitchen: rgb(C.violet, 40), table: rgb(C.violet, 40) });
    return hold('finaleIntro', t0, steps);
  }
  if (step === 'third') {
    const id = narrationTarget(f.podium, 'third');
    const cue = narr(ctx, 'third', id);
    const third = f.podium[f.podium.length - 1];
    const col = id && third ? personRGB(third.colour) : null;
    const hush = cue.hush ?? cue.duration - 3;
    const name = cue.name ?? cue.duration - 1.5;
    const nameEnd = cue.nameEnd ?? name + 1;
    const esc = cue.escalate ?? hush * 0.6;
    // The roulette: a neutral royal/violet light jumping between zones phrase by phrase (result-blind)…
    const steps: Step[] = [dark];
    cue.beats.filter((b) => b < esc).forEach((b, i) => steps.push({ at: s(b), ...room(rgb(C.midnight, 10)), [ORDER[i % 4]]: rgb(i % 2 ? C.violet : C.royal, 85) } as Step));
    // …racing faster once it escalates…
    for (let t = esc, i = 0; t < hush - 0.05; t += 0.4, i++) steps.push({ at: s(t), ...room(rgb(C.midnight, 12)), [ORDER[i % 4]]: rgb(i % 2 ? C.violet : C.royal, 100) } as Step);
    steps.push(all(hush, rgb(C.midnight, 2))); // …then the silence
    // The name: the whole room in their colour, a burst, a celebration.
    steps.push({ at: s(name) - LIGHT_LEAD_MS, ...room(col ? rgb(col, 100) : white(WHITE, 100)) });
    steps.push(...burst(name + 0.25, 5, 0.2, col ? rgb(col, 100) : white(WHITE, 100), white(WHITE, 100)));
    if (col) steps.push(...chase(name + 1.4, nameEnd + AFTER_NAME.third - 1.5, 0.5, [col, C.violet, col, C.royal], 85));
    // Two contenders remain: neutral, tense, held.
    steps.push({ at: s(nameEnd + AFTER_NAME.third - 1.2), bars: rgb(C.royal, 50), downs: white(WHITE, 30), kitchen: rgb(C.midnight, 25), table: rgb(C.midnight, 25) });
    return hold('third', t0, steps);
  }
  if (step === 'champion') {
    const id = narrationTarget(f.podium, 'winner');
    const cue = narr(ctx, 'winner', id);
    const champ = f.podium[0];
    // Joint champions (no narration) → violet; otherwise the champion's colour, ONLY from the name.
    const col = id && champ ? personRGB(champ.colour) : null;
    const hush = cue.hush ?? cue.duration - 3;
    const name = cue.name ?? cue.duration - 1.5;
    const esc = cue.escalate ?? hush * 0.65;
    const steps: Step[] = [dark, { at: 100, downs: white(WARM, 12) }];
    // The build: neutral royal/violet, phrase by phrase, the two halves of the room alternating.
    cue.beats.filter((b) => b < esc).forEach((b, i) => steps.push({ at: s(b), bars: rgb(i % 2 ? C.violet : C.royal, 45), table: rgb(i % 2 ? C.royal : C.violet, 35), kitchen: rgb(i % 2 ? C.violet : C.royal, 35) }));
    // The escalation: a neutral blue storm getting brighter and faster towards the hush.
    const span = Math.max(0.5, hush - esc);
    for (let t = esc, i = 0; t < hush - 0.05; i++) {
      const k = (t - esc) / span;
      const st: Step = { at: s(t) };
      ORDER.forEach((z, j) => (st[z] = rgb([C.royal, C.violet, C.cyan, C.indigo][(i + j) % 4], Math.round(45 + 55 * k))));
      steps.push(st);
      t += Math.max(0.25, 0.7 - 0.45 * k);
    }
    steps.push(all(hush, rgb(C.midnight, 1))); // near-black, total silence
    steps.push({ at: s(name) - LIGHT_LEAD_MS, ...room(white(WHITE, 100)) }); // the name: the room goes WHITE
    const c = col ?? C.violet;
    steps.push({ at: s(name + 0.3), ...room(rgb(c, 100)) }); // …then THEIR colour, everywhere
    steps.push(...burst(name + 0.5, 8, 0.18, rgb(c, 100), white(WHITE, 100)));
    steps.push(...chase(name + 2, name + 9, 0.35, [c, C.white, c, C.violet], 100));
    steps.push(...chase(name + 9, name + 13.5, 0.4, RAINBOW, 100));
    steps.push(...burst(name + 13.5, 4, 0.22, rgb(c, 100), white(WHITE, 100)));
    steps.push({ at: s(name + 14.5), bars: rgb(c, 85), downs: white(WARM, 60), kitchen: rgb(c, 55), table: rgb(c, 55) });
    return hold('champion', t0, steps);
  }
  // Final standings: the champion's colour, the room warm.
  const champ = f.podium.find((e) => e.rank === 1);
  const joint = f.podium.filter((e) => e.rank === 1).length > 1;
  const c = champ && !joint ? personRGB(champ.colour) : C.violet;
  return hold('standings', f.at, [all(0, rgb(C.violet, 60)), ...chase(0.4, 1.6, 0.3, [c, C.violet, c, C.royal], 80), { at: 1700, bars: rgb(c, 75), downs: white(WARM, 60), kitchen: rgb(c, 45), table: rgb(c, 45) }]);
}
