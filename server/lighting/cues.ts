/**
 * Room lighting choreography (12 Dec, docs/31-room-lighting.md) — PURE: show
 * state in, effects out. Two zones: `bars` (H6046 light bars) and `downs`
 * (H608A string downlights). Whole-device looks only (the LAN protocol can't
 * address segments).
 *
 *  - Events (from authoritative state changes): an accepted buzz, the answer
 *    that follows it, the rule-break siren, the Headmaster bell.
 *  - Scenes (from the current presentation): the opening ceremony and its four
 *    introductions, End of Games, the awards, DECLASSIFIED, Night in Numbers,
 *    the Grand Finale and the credits. Every scene is timed against the same
 *    server timestamps / narration cue sheets the TV uses.
 *
 * Producer rules: NO gold / mustard / amber on the lights (the TV keeps its
 * gold); restrained during gameplay; never a contestant colour that could
 * reveal a placing before its reveal moment; never sustained rapid strobing.
 */
import type { ShowState } from '../../src/shared/types';
import type { WholeShowConfig } from '../../src/shared/social';
import { HOST_COLOUR, colourById } from '../../src/shared/palette';
import { CEREMONY_BLACKOUT_MS, CEREMONY_HOST_INDEX, type IntroCueSheet } from '../../src/shared/production';
import { AFTER_NAME, FALLBACK_CUES, FINALE_LEAD_MS, NIN, narrationTarget, type FinaleCue } from '../../src/shared/finale';
import { SHOW_CONFIG } from '../../src/config/show';
import type { Look, RGB } from './govee';

export type Zone = 'bars' | 'downs';
export type ZoneLook = Look | 'base';
export interface Step {
  /** ms from the effect's startAt. */
  at: number;
  bars?: ZoneLook;
  downs?: ZoneLook;
}
export interface Effect {
  name: string;
  priority: number;
  /** Absolute server time (ms) step 0 is relative to. */
  startAt: number;
  steps: Step[];
  /** 'base' = restore the captured defaults after the last step; 'hold' = keep the last look until replaced. */
  end: 'base' | 'hold';
}

export const PRIORITY = { buzz: 10, answer: 10, scene: 30, headmaster: 40, alarm: 50, test: 60 } as const;

// ---------------------------------------------------------------- colours (no gold, no mustard, no amber)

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
  cyan: { r: 0, g: 170, b: 255 },
  teal: { r: 0, g: 200, b: 170 },
  turquoise: hex(HOST_COLOUR.hex),
  green: { r: 0, g: 255, b: 40 },
  red: { r: 255, g: 0, b: 0 },
  jamaica: { r: 0, g: 160, b: 60 },
  electric: { r: 0, g: 90, b: 255 },
};
const WHITE = 6500;
const COOL = 5200;
const WARM = 2700;
const rgb = (c: RGB, bri: number): Look => ({ rgb: c, bri });
const white = (kelvin: number, bri: number): Look => ({ kelvin, bri });
/** The light version of a contestant's (or the Host's) own colour. */
export const personRGB = (colourId: string | undefined | null): RGB => hex(colourId === HOST_COLOUR.id ? HOST_COLOUR.hex : colourById(colourId).hex);

/** Lights are fractionally slower than pixels: fire the decisive hits this much early. */
export const LIGHT_LEAD_MS = 60;

// ---------------------------------------------------------------- events

export const buzzEffect = (colour: RGB, now: number): Effect => ({
  name: 'buzz',
  priority: PRIORITY.buzz,
  startAt: now,
  // Bars only, held while the answer is considered (auto-release after 45 s if nobody judges it).
  steps: [{ at: 0, bars: rgb(colour, 100) }, { at: 45_000, bars: 'base' }],
  end: 'base',
});

export const answerEffect = (correct: boolean, now: number): Effect => ({
  name: correct ? 'correct' : 'incorrect',
  priority: PRIORITY.answer,
  startAt: now,
  steps: [{ at: 0, bars: rgb(correct ? C.green : C.red, 100) }, { at: 2000, bars: 'base' }],
  end: 'base',
});

/** The whole room goes into alarm with the siren: red, pulsing (not strobing) for ~4 s. */
export const alarmEffect = (now: number): Effect => ({
  name: 'alarm',
  priority: PRIORITY.alarm,
  startAt: now,
  steps: [...[0, 600, 1200, 1800, 2400, 3000].map((at, i): Step => ({ at, bars: rgb(C.red, i % 2 ? 25 : 100), downs: rgb(C.red, i % 2 ? 30 : 100) })), { at: 4200, bars: 'base', downs: 'base' }],
  end: 'base',
});

/** The Headmaster's signature: a dip, one big electric-blue swell, a fade, back to normal. */
export const headmasterEffect = (now: number): Effect => ({
  name: 'headmaster',
  priority: PRIORITY.headmaster,
  startAt: now,
  steps: [
    { at: 0, bars: rgb(C.midnight, 8), downs: rgb(C.midnight, 6) },
    { at: 350, bars: rgb(C.electric, 100), downs: rgb(C.electric, 100) },
    { at: 1500, bars: rgb(C.electric, 45), downs: rgb(C.electric, 35) },
    { at: 2600, bars: 'base', downs: 'base' },
  ],
  end: 'base',
});

export type Trigger = { kind: 'buzz'; cid: string; gameIndex: number } | { kind: 'answer'; cid: string; correct: boolean } | { kind: 'alarm' } | { kind: 'headmaster' };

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
  return out;
}

// ---------------------------------------------------------------- scenes

export interface SceneCtx {
  whole: WholeShowConfig;
  /** Slot → file present (introduce-<id>, hostEntrance, finale-…), so timelines follow what the TV will actually play. */
  media: Record<string, boolean>;
}

/** The narration word times of the cinematic introductions (copied from src/client/tv/intros/*Intro.tsx → AT). */
export const INTRO_BEATS: Record<string, { hits: number[]; ladies: number; noise: number; theOne: number; theOnly: number; name: number; nameEnd: number }> = {
  alise: { hits: [8.9, 20.92, 22.74, 33.54, 35.96, 38.22], ladies: 40.38, noise: 42.44, theOne: 43.52, theOnly: 44.46, name: 45.68, nameEnd: 47.14 },
  keisha: { hits: [8.3, 10.6, 20.8, 37.3, 39.3, 40.34, 42.34], ladies: 44.44, noise: 46.38, theOne: 47.44, theOnly: 48.4, name: 49.54, nameEnd: 50.86 },
  keira: { hits: [10.0, 13.58, 24.62, 29.9, 32.08, 36.58, 45.0], ladies: 49.36, noise: 51.08, theOne: 52.26, theOnly: 53.14, name: 54.2, nameEnd: 55.3 },
};
export const HOST_BEATS = { jamaica: 12.98, champion: 49.56, king: 57.58, supreme: 70.44, ladies: 75.6, noise: 77.24, theOne: 78.44, theOnly: 79.18, unrivalled: 80.24, arron: 83.02, gill: 83.96, nameEnd: 84.92 };

const s = (sec: number) => Math.round(sec * 1000);
const alternate = (from: number, to: number, every: number, looks: [Look, Look?][]): Step[] => {
  const out: Step[] = [];
  for (let t = from, i = 0; t < to; t += every, i++) {
    const [b, d] = looks[i % looks.length];
    out.push({ at: s(t), bars: b, ...(d ? { downs: d } : {}) });
  }
  return out;
};
const hold = (name: string, startAt: number, steps: Step[]): Effect => ({ name, priority: PRIORITY.scene, startAt, steps: steps.sort((a, b) => a.at - b.at), end: 'hold' });

/** A contestant's introduction, t = narration seconds (t0 = after the 2 s blackout). */
export function contestantIntro(id: string, colour: RGB, t0: number, real: boolean): Effect {
  const b = real ? INTRO_BEATS[id] : undefined;
  if (!b) {
    // No recording: the TV runs a 4 s native beat (reveal 2.5, name end 4).
    return hold(`intro:${id}`, t0, [
      { at: s(-2), bars: rgb(C.midnight, 6), downs: white(WARM, 4) },
      { at: s(2.5), bars: rgb(colour, 100), downs: white(WHITE, 100) },
      { at: s(5), bars: rgb(colour, 75), downs: white(WARM, 55) },
    ]);
  }
  const steps: Step[] = [
    { at: s(-2), bars: rgb(C.midnight, 6), downs: white(WARM, 4) }, // lights down for the blackout
    { at: s(0.1), bars: rgb(C.indigo, 14) },
    ...b.hits.flatMap((h) => [{ at: s(h), bars: rgb(C.violet, 45) }, { at: s(h + 0.45), bars: rgb(C.indigo, 18) }]),
    { at: s(b.ladies), bars: rgb(C.purple, 30), downs: white(COOL, 25) },
    { at: s(b.noise), bars: rgb(C.magenta, 55), downs: white(COOL, 40) },
    { at: s(b.theOne), bars: rgb(C.royal, 75), downs: white(WHITE, 55) },
    { at: s(b.theOnly), bars: rgb(C.violet, 90), downs: white(WHITE, 70) },
    { at: s(b.name - 0.35), bars: rgb(C.midnight, 3), downs: white(WARM, 3) }, // the breath before the name
    // THE NAME: sudden illumination in their colour (never before this moment)
    { at: s(b.name) - LIGHT_LEAD_MS, bars: rgb(colour, 100), downs: white(WHITE, 100) },
    { at: s(b.name + 0.9), downs: rgb(colour, 80) },
    ...alternate(b.nameEnd + 0.3, b.nameEnd + 5.7, 0.9, [[white(WHITE, 100), rgb(colour, 90)], [rgb(colour, 100), white(WHITE, 90)]]),
    { at: s(b.nameEnd + 6.3), bars: rgb(colour, 75), downs: white(WARM, 55) },
  ];
  return hold(`intro:${id}`, t0, steps);
}

/** The Host's introduction: the main event — darkness, a five-stage build in his turquoise, and GILL. */
export function hostIntro(t0: number, cues: IntroCueSheet | undefined, real: boolean): Effect {
  const T = C.turquoise;
  if (!real) {
    return hold('intro:host', t0, [
      { at: s(-2), bars: rgb(C.midnight, 4), downs: white(WARM, 3) },
      { at: s(2.5), bars: rgb(T, 100), downs: rgb(T, 100) },
      { at: s(3.2), downs: white(WHITE, 100) },
      { at: s(6), bars: rgb(T, 80), downs: white(WARM, 60) },
    ]);
  }
  const B = HOST_BEATS;
  const build = cues?.build ?? [10, 45, 51, 61, 70];
  const steps: Step[] = [
    { at: s(-2), bars: rgb(C.midnight, 3), downs: white(WARM, 3) },
    { at: s(0.1), bars: rgb(T, 8) },
    { at: s(build[0]), bars: rgb(C.midnight, 25) },
    { at: s(B.jamaica), bars: rgb(C.jamaica, 55) },
    { at: s(B.jamaica + 1.3), bars: rgb(C.midnight, 25) },
    { at: s(build[1]), bars: rgb(C.purple, 40), downs: rgb(C.royal, 12) },
    { at: s(B.champion), bars: white(WHITE, 70) },
    { at: s(B.champion + 0.6), bars: rgb(C.purple, 45) },
    { at: s(build[2]), bars: rgb(C.magenta, 55), downs: rgb(C.purple, 20) },
    { at: s(B.king), bars: rgb(C.violet, 85) },
    { at: s(B.king + 0.6), bars: rgb(C.magenta, 55) },
    { at: s(build[3]), bars: rgb(T, 65), downs: rgb(C.royal, 35) },
    { at: s(build[4]), downs: rgb(C.royal, 50) },
    ...alternate(build[4], B.ladies - 0.1, 1.2, [[rgb(T, 80)], [rgb(C.violet, 80)]]),
    { at: s(B.ladies), bars: rgb(C.midnight, 15), downs: white(COOL, 60) },
    { at: s(B.noise), bars: rgb(C.violet, 35), downs: white(COOL, 75) },
    { at: s(B.theOne), bars: rgb(T, 60) },
    { at: s(B.theOnly), bars: rgb(C.violet, 80), downs: white(WHITE, 85) },
    { at: s(B.unrivalled), bars: rgb(C.midnight, 3), downs: white(WARM, 3) }, // darkness
    { at: s(B.arron), bars: rgb(T, 35) }, // a glimmer on "ARRON"…
    { at: s(B.gill) - LIGHT_LEAD_MS, bars: rgb(T, 100), downs: rgb(T, 100) }, // …and the wall shatters on "GILL"
    { at: s(B.gill + 0.55), downs: white(WHITE, 100) },
    ...alternate(B.nameEnd + 0.3, B.nameEnd + 14, 0.8, [
      [rgb(T, 100), white(WHITE, 100)],
      [white(WHITE, 100), rgb(T, 100)],
      [rgb(C.violet, 100), rgb(T, 90)],
    ]),
    { at: s(B.nameEnd + 15), bars: rgb(T, 80), downs: white(WARM, 60) },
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
      return { key: `trailer:${p.phaseAt}`, effect: hold('trailer', p.phaseAt, [{ at: 0, bars: rgb(C.midnight, 12), downs: white(WARM, 5) }]) };
    case 'contestantIntros': {
      const c = p.ceremony;
      if (!c) return null;
      if (c.step === 'hostReady') return { key: 'intro:hostReady', effect: hold('intro:hostReady', c.at, [{ at: 0, bars: rgb(C.midnight, 8), downs: white(WARM, 5) }]) };
      const isHost = c.index === CEREMONY_HOST_INDEX;
      const id = isHost ? 'host' : SHOW_CONFIG.roster[c.index]?.id;
      if (!id) return null;
      const t0 = c.at + CEREMONY_BLACKOUT_MS;
      if (c.step === 'playing')
        return {
          key: `intro:${c.instance}`,
          effect: isHost ? hostIntro(t0, ctx.whole.media?.introCues?.host, !!ctx.media.hostEntrance) : contestantIntro(id, colourOf(id), t0, !!ctx.media[`introduce-${id}`]),
        };
      // After the reveal (live speech / hold): their colour stays with them.
      const col = isHost ? C.turquoise : colourOf(id);
      return { key: `intro:${c.instance}:after`, effect: hold(`intro:${id}:after`, c.at, [{ at: 0, bars: rgb(col, 75), downs: white(WARM, 55) }]) };
    }
    case 'hostEntrance':
      return { key: `welcome:${p.phaseAt}`, effect: hold('welcome', p.phaseAt, [{ at: 0, bars: rgb(C.turquoise, 60), downs: white(WARM, 65) }]) };
    case 'transition':
      // Only the End of Games screen (past the last lineup entry) is a scene; between games = the defaults.
      if (SHOW_CONFIG.lineup[st.gameIndex]) return null;
      return {
        key: `eog:${p.phaseAt}`,
        effect: hold('endOfGames', p.phaseAt, [
          { at: 300, bars: white(WHITE, 100), downs: white(WHITE, 100) }, // the final whistle
          { at: 1400, bars: rgb(C.violet, 70), downs: white(WHITE, 70) },
          { at: 3600, bars: rgb(C.royal, 100) }, // "THE GAMES ARE OVER"
          { at: 4300, bars: rgb(C.purple, 60), downs: white(WARM, 50) },
        ]),
      };
    case 'awards': {
      const a = p.awards;
      const cur = a?.list[a.index];
      if (!a || !cur) return { key: 'awards:none', effect: hold('awards', p.phaseAt, [{ at: 0, bars: rgb(C.purple, 50), downs: white(WARM, 30) }]) };
      if (!a.revealed || !a.revealAt) {
        const steps: Step[] = a.index === 0 ? [{ at: 0, bars: rgb(C.violet, 100), downs: white(WHITE, 80) }, { at: 1400, bars: rgb(C.purple, 55), downs: white(WARM, 35) }] : [{ at: 0, bars: rgb(C.purple, 50), downs: white(WARM, 30) }];
        return { key: `awards:${a.index}:intro`, effect: hold('award', a.at, steps) };
      }
      const cols = cur.winners.map((w) => personRGB(w.colour));
      return {
        key: `awards:${a.index}:reveal:${a.revealAt}`,
        effect: hold('awardReveal', a.revealAt, [
          { at: 0, bars: rgb(C.purple, 20), downs: white(WARM, 15) }, // the drumroll
          { at: 800, bars: rgb(C.purple, 32) },
          { at: 1600, bars: rgb(C.purple, 46) },
          { at: 2600 - LIGHT_LEAD_MS, bars: white(WHITE, 100), downs: white(WHITE, 100) }, // the envelope's flash
          { at: 3000, bars: rgb(cols[0] ?? C.violet, 100), downs: white(WHITE, 70) },
          ...(cols.length > 1 ? alternate(4, 9, 1, cols.map((c) => [rgb(c, 100)] as [Look])) : []),
          { at: 9000, bars: rgb(cols[0] ?? C.violet, 70), downs: white(WARM, 50) },
        ]),
      };
    }
    case 'declassified': {
      const d = p.declassified;
      const step = d?.step ?? 0;
      const steps: Step[] = step === 0 ? [{ at: 0, bars: rgb(C.teal, 40), downs: white(WARM, 20) }] : [{ at: 0, bars: rgb(C.cyan, 55), downs: white(WHITE, 70) }, { at: 500, downs: white(WARM, 20) }];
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
      const cycle = [C.midnight, C.purple, C.turquoise, C.magenta];
      const steps: Step[] = [{ at: 0, bars: rgb(C.midnight, 40), downs: white(WARM, 35) }];
      for (let t = 6, i = 1; t < 55; t += 6, i++) steps.push({ at: s(t), bars: rgb(cycle[i % cycle.length], 45) });
      // The roll ends on the sign-off: the room goes back to normal for the after-party.
      steps.push({ at: s(56), bars: 'base', downs: 'base' });
      return { key: `credits:${at}`, effect: { name: 'credits', priority: PRIORITY.scene, startAt: at, steps, end: 'base' } };
    }
  }
  return null;
}

function finaleScene(st: ShowState, ctx: SceneCtx, step: string): Effect {
  const f = st.production!.finale!;
  const lead = FINALE_LEAD_MS;
  const t0 = f.at + lead;
  const dark: Step = { at: s(-lead / 1000), bars: rgb(C.midnight, 3), downs: white(WARM, 3) };
  if (step === 'retro') {
    // Night in Numbers: a new colour for every chapter, then the held wall.
    const looks = [C.royal, C.cyan, C.magenta, C.teal, C.violet, C.purple];
    const steps: Step[] = [{ at: 0, bars: rgb(C.midnight, 30), downs: white(WARM, 20) }, { at: 1600, bars: rgb(C.royal, 70) }];
    f.retro.forEach((_, k) => steps.push({ at: NIN.opener + k * NIN.perStat, bars: rgb(looks[k % looks.length], 70), downs: white(WARM, 25) }));
    steps.push({ at: NIN.total(f.retro.length), bars: rgb(C.midnight, 40), downs: white(WARM, 20) });
    return hold('nightInNumbers', f.startedAt, steps);
  }
  if (step === 'intro') {
    const cfg = ctx.whole.media?.finaleNarration;
    const cue: FinaleCue = cfg?.intro && ctx.media['finale-intro'] ? cfg.cues.intro : FALLBACK_CUES.intro;
    const tri = cue.triptych ?? cue.duration * 0.4;
    const esc = cue.escalate ?? cue.duration * 0.8;
    const steps: Step[] = [dark];
    for (const b of cue.beats) {
      const [hi, lo] = b < tri ? [35, 12] : b < esc ? [55, 25] : [100, 60];
      steps.push({ at: s(b), bars: rgb(b < esc ? C.royal : C.violet, hi) }, { at: s(b + 0.5), bars: rgb(b < esc ? C.royal : C.violet, lo) });
    }
    steps.push({ at: s(tri), downs: white(COOL, 35) }, { at: s(esc), bars: rgb(C.violet, 75), downs: white(WHITE, 50) });
    steps.push({ at: s(cue.duration) - LIGHT_LEAD_MS, bars: white(WHITE, 100), downs: white(WHITE, 100) }, { at: s(cue.duration + 0.5), bars: rgb(C.purple, 60), downs: white(WHITE, 40) });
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
    // The roulette: alternate two NEUTRAL colours phrase by phrase, faster once it escalates (result-blind).
    const steps: Step[] = [dark, { at: s(0.1), downs: white(WARM, 15) }];
    cue.beats.filter((b) => b < esc).forEach((b, i) => steps.push({ at: s(b), bars: rgb(i % 2 ? C.violet : C.royal, 45) }));
    steps.push(...alternate(esc, hush - 0.05, 0.6, [[rgb(C.royal, 70), white(WARM, 25)], [rgb(C.violet, 70)]]));
    steps.push({ at: s(hush), bars: rgb(C.midnight, 2), downs: white(WARM, 3) }); // the silence
    steps.push({ at: s(name) - LIGHT_LEAD_MS, bars: col ? rgb(col, 100) : white(WHITE, 100), downs: white(WHITE, 100) }); // the name
    steps.push({ at: s(name + 0.9), downs: white(WARM, 70) });
    steps.push({ at: s(nameEnd + AFTER_NAME.third - 1.2), bars: rgb(C.royal, 50), downs: white(WHITE, 35) }); // two contenders remain
    return hold('third', t0, steps);
  }
  if (step === 'champion') {
    const id = narrationTarget(f.podium, 'winner');
    const cue = narr(ctx, 'winner', id);
    const champ = f.podium[0];
    // Joint champions (no narration) → white; otherwise the champion's colour, and ONLY from the name.
    const col = id && champ ? personRGB(champ.colour) : null;
    const hush = cue.hush ?? cue.duration - 3;
    const name = cue.name ?? cue.duration - 1.5;
    const esc = cue.escalate ?? hush * 0.65;
    const steps: Step[] = [dark, { at: s(0.1), downs: white(WARM, 15) }];
    cue.beats.filter((b) => b < esc).forEach((b, i) => steps.push({ at: s(b), bars: rgb(i % 2 ? C.violet : C.royal, 40) }));
    // The build: brighter and faster towards the hush, still neutral colours.
    const span = Math.max(0.5, hush - esc);
    for (let t = esc, i = 0; t < hush - 0.05; t += 0.5, i++) {
      const k = (t - esc) / span;
      steps.push({ at: s(t), bars: rgb(i % 2 ? C.violet : C.royal, Math.round(50 + 45 * k)), ...(i % 4 === 0 ? { downs: white(WARM, Math.round(20 + 35 * k)) } : {}) });
    }
    steps.push({ at: s(hush), bars: rgb(C.midnight, 1), downs: white(WARM, 2) }); // near-black, total silence
    steps.push({ at: s(name) - LIGHT_LEAD_MS, bars: white(WHITE, 100), downs: white(WHITE, 100) }); // the name: white light
    const c = col ?? C.violet;
    steps.push({ at: s(name + 0.35), bars: rgb(c, 100), downs: white(WHITE, 100) });
    steps.push(
      ...alternate(name + 1.2, name + 13, 0.8, [
        [rgb(c, 100), white(WHITE, 100)],
        [white(WHITE, 100), rgb(c, 100)],
        [rgb(C.violet, 100), white(WHITE, 90)],
      ]),
    );
    steps.push({ at: s(name + 14), bars: rgb(c, 85), downs: white(WARM, 60) });
    return hold('champion', t0, steps);
  }
  // Final standings: the champion's colour has been revealed; warm room, held.
  const champ = f.podium.find((e) => e.rank === 1);
  const joint = f.podium.filter((e) => e.rank === 1).length > 1;
  return hold('standings', f.at, [{ at: 0, bars: rgb(C.violet, 60), downs: white(WARM, 60) }, { at: 1400, bars: rgb(champ && !joint ? personRGB(champ.colour) : C.violet, 70) }]);
}
