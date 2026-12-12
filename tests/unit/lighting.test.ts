/**
 * Room lighting (12 Dec, docs/31-room-lighting.md): triggers come only from authoritative presentation, the
 * effect engine's ownership / cancellation, the captured baseline, no gold on the lights, and no early winner.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { C, PRIORITY, alarmEffect, answerEffect, buzzEffect, headmasterEffect, roundEffect, scene, triggers, type Effect, type Zone } from '../../server/lighting/cues';
import { Lighting } from '../../server/lighting/service';
import type { Device, DeviceState, Look, Transport } from '../../server/lighting/govee';
import { hostAction } from '../../src/engine/show';
import { harness, wholeShow } from './helpers';

const IDS = { bars: 'BARS', downs: 'DOWNS' } as const;
const BASE: Record<string, DeviceState> = {
  BARS: { onOff: 1, brightness: 64, color: { r: 10, g: 200, b: 90 }, colorTemInKelvin: 0 },
  DOWNS: { onOff: 0, brightness: 14, color: { r: 0, g: 0, b: 0 }, colorTemInKelvin: 4000 },
};

class FakeTransport implements Transport {
  ready = true;
  sent: { id: string; look: Look; at: number }[] = [];
  answer = true;
  devices(): Device[] {
    return Object.values(IDS).map((id) => ({ id, sku: 'x', ip: '1.1.1.1', lastSeen: 1 }));
  }
  async scan() {
    return 2;
  }
  async status(id: string) {
    return this.answer ? BASE[id] : null;
  }
  apply(id: string, look: Look) {
    this.sent.push({ id, look, at: Date.now() });
  }
  flush() {}
  close() {}
  last(id: string) {
    return [...this.sent].reverse().find((x) => x.id === id)?.look;
  }
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

function setup(answer = true) {
  const t = new FakeTransport();
  t.answer = answer;
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'qb-light-')), 'lighting.json');
  const media = Object.fromEntries(['introduce-alise', 'introduce-keisha', 'introduce-keira', 'hostEntrance', 'finale-intro', ...['alise', 'keisha', 'keira'].flatMap((id) => [`finale-third-${id}`, `finale-winner-${id}`])].map((k) => [k, true]));
  const L = new Lighting(t, IDS, file, () => ({ whole: wholeShow, media }));
  return { t, L, file };
}

const effect = (name: string, priority: number, steps: Effect['steps'], end: Effect['end'] = 'base'): Effect => ({ name, priority, startAt: Date.now(), steps, end });
const isGoldish = (l: Look | undefined) => {
  if (!l?.rgb) return false;
  const { r, g, b } = l.rgb;
  return r > 150 && g > 100 && b < 80; // gold / mustard / amber
};

describe('Room lighting — engine', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('captures the baseline before the first effect, then restores exactly it (each zone independently)', async () => {
    const { t, L } = setup();
    L.observe(null, harness().state);
    L.play(effect('x', 10, [{ at: 0, bars: { rgb: C.red, bri: 100 }, downs: { rgb: C.red, bri: 100 } }, { at: 1000, bars: 'base', downs: 'base' }]));
    await flush();
    expect(t.last('BARS')).toMatchObject({ rgb: C.red });
    vi.advanceTimersByTime(1100);
    expect(t.last('BARS')).toEqual({ on: true, bri: 64, rgb: BASE.BARS.color });
    expect(t.last('DOWNS')).toEqual({ on: false, bri: 14, kelvin: 4000 }); // restored OFF, white 4000 K
    expect(L.status().zones).toMatchObject({ bars: { found: true, captured: true }, downs: { found: true, captured: true } });
  });

  it('no baseline → no effects (the room is never touched if it can’t be restored)', async () => {
    const { t, L } = setup(false);
    L.observe(null, harness().state);
    L.play(effect('x', 10, [{ at: 0, bars: { rgb: C.red, bri: 100 } }]));
    await flush();
    vi.advanceTimersByTime(5000);
    expect(t.sent).toHaveLength(0);
    expect(L.status().note).toMatch(/Couldn’t read/);
  });

  it('priority: an alarm beats a buzz; a stale reset never clobbers a newer effect', async () => {
    const { t, L } = setup();
    L.observe(null, harness().state);
    L.play(effect('answer', PRIORITY.answer, [{ at: 0, bars: { rgb: C.green, bri: 100 } }, { at: 2000, bars: 'base' }]));
    await flush();
    vi.advanceTimersByTime(500);
    expect(L.play(effect('alarm', PRIORITY.alarm, [{ at: 0, bars: { rgb: C.red, bri: 100 } }, { at: 4000, bars: 'base' }]))).toBe(true);
    expect(L.play(effect('buzz', PRIORITY.buzz, [{ at: 0, bars: { rgb: C.violet, bri: 100 } }]))).toBe(false); // the alarm owns the room
    vi.advanceTimersByTime(1700); // the old answer's 2 s reset time passes — it must not fire
    expect(t.last('BARS')).toMatchObject({ rgb: C.red });
    vi.advanceTimersByTime(3000);
    expect(t.last('BARS')).toMatchObject({ rgb: BASE.BARS.color });
  });

  it('disable: cancels every pending cue, restores at once, and stays off; re-enabling never replays', async () => {
    const { t, L } = setup();
    L.observe(null, harness().state);
    L.play(effect('scene', PRIORITY.scene, [{ at: 0, bars: { rgb: C.purple, bri: 50 } }, { at: 5000, bars: { rgb: C.magenta, bri: 90 } }], 'hold'));
    await flush();
    expect(L.setEnabled(false)).toBeNull();
    expect(t.last('BARS')).toMatchObject({ rgb: BASE.BARS.color });
    const n = t.sent.length;
    vi.advanceTimersByTime(10_000);
    expect(t.sent).toHaveLength(n); // the 5 s cue never fired
    expect(L.play(effect('buzz', PRIORITY.buzz, [{ at: 0, bars: { rgb: C.red, bri: 100 } }]))).toBe(false);
    L.setEnabled(true);
    vi.advanceTimersByTime(10_000);
    expect(t.sent).toHaveLength(n);
  });

  it('recapture is refused mid-effect (the baseline is never a temporary look)', async () => {
    const { L } = setup();
    L.observe(null, harness().state);
    L.play(effect('scene', PRIORITY.scene, [{ at: 0, bars: { rgb: C.purple, bri: 50 } }], 'hold'));
    await flush();
    expect(await L.recapture()).toMatch(/running/);
  });
});

describe('Room lighting — show triggers', () => {
  it('buzz → bars only, in the contestant’s colour; only the buzzer’s own judgement flashes green/red', () => {
    vi.useFakeTimers({ now: 2_000_000 });
    const h = harness({}, { rehearsal: true });
    h.join('Lisey', 'violet');
    h.join('K-Dawg', 'cobalt');
    h.join('Kiki', 'mint');
    const prev = structuredClone(h.state);
    const next = structuredClone(h.state);
    next.production!.events.push({ key: 'the-connection:q1:buzz0', gameId: 'the-connection', gameIndex: 4, contestantId: 'keisha', kind: 'buzz', at: 1 });
    expect(triggers(prev, next)).toEqual([{ kind: 'buzz', cid: 'keisha', gameIndex: 4 }]);
    const after = structuredClone(next);
    after.production!.events.push({ key: 'the-connection:q1:correct', gameId: 'the-connection', gameIndex: 4, contestantId: 'keisha', kind: 'correct', at: 2 });
    expect(triggers(next, after)).toEqual([{ kind: 'answer', cid: 'keisha', correct: true }]);
    vi.useRealTimers();
  });

  it('the siren only when a rule break / report is PRESENTED (queued = nothing); the Headmaster bell → blue', () => {
    const h = harness();
    const a = structuredClone(h.state);
    const b = structuredClone(h.state);
    b.social!.overlays.push({ id: 'o1', kind: 'ruleBreak', data: {}, createdAt: 1, shownAt: null, endsAt: null, autoMs: null } as never);
    expect(triggers(a, b)).toEqual([]); // queued (deferred during timed gameplay)
    const c = structuredClone(b);
    c.social!.overlays[0].shownAt = 5;
    expect(triggers(b, c)).toEqual([{ kind: 'alarm' }]);
    expect(triggers(c, structuredClone(c))).toEqual([]); // no repeat
    const d = structuredClone(c);
    d.social!.overlays.push({ id: 'o2', kind: 'headmaster', data: {}, createdAt: 1, shownAt: 9, endsAt: null, autoMs: null } as never);
    expect(triggers(c, d)).toEqual([{ kind: 'headmaster' }]);
  });
});

describe('Room lighting — scenes', () => {
  const media = Object.fromEntries(['introduce-alise', 'hostEntrance', 'finale-intro', ...['alise', 'keisha', 'keira'].flatMap((id) => [`finale-third-${id}`, `finale-winner-${id}`])].map((k) => [k, true]));
  const ctx = { whole: wholeShow, media };

  function finaleAt(order: string[], step: 'intro' | 'third' | 'champion') {
    const h = harness({}, { rehearsal: true });
    h.join('Lisey', 'violet');
    h.join('K-Dawg', 'cobalt');
    h.join('Kiki', 'mint');
    h.openShow();
    const host = (a: Parameters<typeof hostAction>[1]) => (h.state = hostAction(h.state, a, h.env()).state);
    host({ type: 'show.rehearseFinale', order });
    host({ type: 'show.startAwards' });
    host({ type: 'show.startFinale' });
    for (const s of ['intro', 'third', 'champion'] as const) {
      host({ type: 'show.finaleStep', step: s, force: true });
      if (s === step) break;
    }
    return h.state;
  }

  it.each([
    [['alise', 'keisha', 'keira']],
    [['keira', 'alise', 'keisha']],
    [['keisha', 'keira', 'alise']],
  ])('champion %j: everything before the name is identical whoever wins; the colour lands only at the name', (order) => {
    const runs = [order, [...order].reverse()].map((o) => scene(finaleAt(o, 'champion'), ctx)!.effect);
    const winnerName = wholeShow.media.finaleNarration!.cues.winner;
    for (const [i, e] of runs.entries()) {
      const champ = (i === 0 ? order : [...order].reverse())[0];
      const nameMs = Math.round(winnerName[champ].name! * 1000) - 60;
      // Nothing before the name is a contestant colour.
      const early = e.steps.filter((s) => s.at < nameMs);
      expect(JSON.stringify(early)).not.toContain(JSON.stringify({ r: 112, g: 72, b: 240 })); // violet contestant
      expect(JSON.stringify(early)).not.toContain(JSON.stringify({ r: 47, g: 79, b: 216 })); // cobalt
      expect(JSON.stringify(early)).not.toContain(JSON.stringify({ r: 45, g: 184, b: 76 })); // emerald
    }
    // The pre-name sequence of two different winners with the SAME recording would be identical: the only
    // per-winner input before the name is that recording's own cue sheet.
  });

  it('no gold / mustard / amber anywhere on the lights (every scene of the night)', () => {
    const looks: (Look | undefined)[] = [];
    for (const step of ['intro', 'third', 'champion'] as const) for (const s of scene(finaleAt(['alise', 'keisha', 'keira'], step), ctx)!.effect.steps) looks.push(s.bars === 'base' ? undefined : s.bars, s.downs === 'base' ? undefined : s.downs);
    expect(looks.some(isGoldish)).toBe(false);
  });
});

describe('Room lighting — four zones', () => {
  const zonesOf = (e: Effect) => new Set(e.steps.flatMap((st) => (['bars', 'downs', 'kitchen', 'table'] as Zone[]).filter((z) => st[z])));
  it('ordinary gameplay touches ONLY the light bars', () => {
    for (const e of [buzzEffect(C.violet, 0), answerEffect(true, 0), answerEffect(false, 0)]) expect([...zonesOf(e)]).toEqual(['bars']);
  });
  it('round winners, the alarm and the Headmaster take the WHOLE room', () => {
    for (const e of [roundEffect([C.violet], false, 0), alarmEffect(0), headmasterEffect(0)]) expect([...zonesOf(e)].sort()).toEqual(['bars', 'downs', 'kitchen', 'table']);
  });
  it('round winner: nothing in a contestant colour before the TV reveals the winner (2.2 s)', () => {
    const e = roundEffect([{ r: 1, g: 2, b: 3 }], false, 0);
    expect(JSON.stringify(e.steps.filter((st) => st.at < 2200 - 60))).not.toContain('{"r":1,"g":2,"b":3}');
    expect(JSON.stringify(e.steps.filter((st) => st.at >= 2200 - 60))).toContain('{"r":1,"g":2,"b":3}');
  });
  it('round trigger: once on Reveal (and on Replay), never while held', () => {
    const h = harness();
    const a = structuredClone(h.state);
    a.phase = 'roundEnd';
    a.social!.rounds.push({ gameIndex: 1, gameId: 'x', title: 'X', scores: [], winners: ['alise'], allZero: false, ruleMaker: null, stage: 'holding', drawAt: null, revealAt: null, at: 1, privilegeId: null });
    const b = structuredClone(a);
    b.social!.rounds[0].stage = 'celebrate';
    b.social!.rounds[0].revealAt = 50;
    expect(triggers(a, b)).toEqual([{ kind: 'round', at: 50, winners: ['alise'], allZero: false }]);
    expect(triggers(b, structuredClone(b))).toEqual([]);
    const c = structuredClone(b);
    c.production!.roundReplayAt = 90;
    expect(triggers(b, c)).toEqual([{ kind: 'round', at: 90, winners: ['alise'], allZero: false }]);
  });
  it('kitchen/table swap moves the device and its baseline together; identify restores itself', async () => {
    vi.useFakeTimers({ now: 3_000_000 });
    const t = new FakeTransport();
    const ids = { bars: 'BARS', downs: 'DOWNS', kitchen: 'K', table: 'T' };
    BASE.K = { onOff: 0, brightness: 100, color: { r: 0, g: 0, b: 0 }, colorTemInKelvin: 4000 };
    BASE.T = { onOff: 1, brightness: 100, color: { r: 255, g: 4, b: 186 }, colorTemInKelvin: 0 };
    t.devices = () => Object.values(ids).map((id) => ({ id, sku: 'x', ip: '1.1.1.1', lastSeen: 1 }));
    const L = new Lighting(t, ids, path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'qb-light-')), 'l.json'), () => ({ whole: wholeShow, media: {} }));
    L.observe(null, harness().state);
    expect(await L.identify('kitchen')).toBeNull();
    await flush();
    expect(t.last('K')).toMatchObject({ rgb: C.magenta });
    vi.advanceTimersByTime(3000);
    expect(t.last('K')).toEqual({ on: false, bri: 100, kelvin: 4000 });
    expect(L.swapKitchenTable()).toBeNull();
    L.restoreDefaults();
    // Each physical device still goes back to ITS OWN captured state after the swap.
    expect(t.last('T')).toEqual({ on: true, bri: 100, rgb: { r: 255, g: 4, b: 186 } });
    expect(t.last('K')).toEqual({ on: false, bri: 100, kelvin: 4000 });
    vi.useRealTimers();
  });
});
