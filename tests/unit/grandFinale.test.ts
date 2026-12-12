/**
 * The Grand Finale (12 Dec, docs/30-grand-finale.md): manual progression with narration holds, the right
 * personalised recording for every outcome (only from its reveal step), ties fall back to no narration, nothing
 * leaks early, rehearsal scenarios produce exact orders, awards and statistics are unchanged.
 */
import { describe, expect, it } from 'vitest';
import { buildView, hostAction } from '../../src/engine/show';
import { computePodium } from '../../src/engine/production';
import { FALLBACK_CUES, FINALE_LEAD_MS, NIN, narrationTarget, stepSeconds } from '../../src/shared/finale';
import { lineupIndex } from '../../src/config/show';
import { harness, wholeShow } from './helpers';

const ALL_SLOTS = ['finale-intro', ...['alise', 'keisha', 'keira'].flatMap((id) => [`finale-third-${id}`, `finale-winner-${id}`])];
const cfg = wholeShow.media.finaleNarration!;
const srcOf = (slot: string) => (slot === 'finale-intro' ? cfg.intro : slot.startsWith('finale-third-') ? cfg.third[slot.slice(13)] : cfg.winner[slot.slice(14)]);

function setup(opts: { audio?: boolean; rehearsal?: boolean } = {}) {
  const h = harness({}, { rehearsal: opts.rehearsal ?? true });
  h.join('Lisey', 'tomato');
  h.join('K-Dawg', 'cobalt');
  h.join('Kiki', 'mint');
  h.openShow();
  const audio = opts.audio ?? true;
  const env = () => ({ ...h.env(), finaleAudio: audio ? Object.fromEntries(ALL_SLOTS.map((s) => [s, true])) : {} });
  const host = (action: Parameters<typeof h.host>[0]) => {
    h.state = hostAction(h.state, action, env()).state;
  };
  const extras = { connected: new Set<string>(), devices: [], lanAddresses: [], showMedia: ALL_SLOTS.map((slot) => ({ slot, label: slot, src: srcOf(slot), exists: audio, bytes: audio ? 1 : 0 })) };
  const tv = () => buildView(h.state, { role: 'tv' }, env(), extras) as any;
  const pv = (id: string) => buildView(h.state, { role: 'player', contestantId: id }, env(), extras) as any;
  const hostView = () => buildView(h.state, { role: 'host' }, env(), extras) as any;
  return { h, host, tv, pv, hostView, env };
}

/** Scenario → awards (none qualify on a clean slate) → finale started. */
function toFinale(t: ReturnType<typeof setup>, order: string[]) {
  t.host({ type: 'show.rehearseFinale', order });
  t.host({ type: 'show.startAwards' });
  t.host({ type: 'show.startFinale' });
}
const pass = (t: ReturnType<typeof setup>) => t.h.advance(Math.max(0, (t.h.state.production!.finale!.holdUntil ?? 0) - t.h.now) + 10);

describe('Grand Finale', () => {
  it.each([
    [['alise', 'keisha', 'keira']],
    [['keira', 'alise', 'keisha']],
    [['keisha', 'keira', 'alise']],
  ])('outcome %j: right recordings, each only from its reveal step; nothing earlier on TV or phones', (order) => {
    const t = setup();
    toFinale(t, order);
    const [first, , third] = order;
    expect(computePodium(t.h.state, null).map((p) => p.id)).toEqual(order);
    // Night in Numbers: no narration, no podium.
    let v = t.tv().production.finale;
    expect(v.step).toBe('retro');
    expect(v.podium).toEqual([null, null, null]);
    expect(v.voice.third).toBeNull();
    expect(v.voice.winner).toBeNull();
    // Preload lists all seven (so it hints at nobody).
    expect(v.voice.preload).toHaveLength(7);
    pass(t);
    t.host({ type: 'show.finaleStep', step: 'intro' });
    v = t.tv().production.finale;
    expect(v.voice.intro).toMatchObject({ src: cfg.intro, exists: true });
    expect(v.voice.third).toBeNull();
    expect(v.voice.winner).toBeNull();
    expect(v.podium).toEqual([null, null, null]);
    // Nothing but the preload list mentions a personalised file before its step.
    const { preload, ...rest } = v.voice;
    expect(preload).toHaveLength(7);
    expect(JSON.stringify(rest)).not.toMatch(/bfqoty_3_|bfqoty_winner_/);
    pass(t);
    t.host({ type: 'show.finaleStep', step: 'third' });
    v = t.tv().production.finale;
    expect(v.voice.third).toMatchObject({ id: third, src: cfg.third[third], cue: cfg.cues.third[third] });
    expect(v.voice.winner).toBeNull();
    expect(v.podium.map((p: { id: string } | null) => p?.id ?? null)).toEqual([null, null, third]);
    // Phones never get the finale or the standings.
    for (const id of order) expect(JSON.stringify(t.pv(id))).not.toMatch(/bfqoty_|"podium"/);
    pass(t);
    t.host({ type: 'show.finaleStep', step: 'champion' });
    v = t.tv().production.finale;
    expect(v.voice.winner).toMatchObject({ id: first, src: cfg.winner[first], cue: cfg.cues.winner[first] });
    expect(v.podium.map((p: { id: string }) => p.id)).toEqual(order);
    pass(t);
    t.host({ type: 'show.finaleStep', step: 'standings' });
    t.host({ type: 'show.credits' });
    expect(t.h.state.phase).toBe('credits');
  });

  it('holds while a narration plays; Skip ahead (force) recovers; repeated taps never duplicate a step', () => {
    const t = setup();
    toFinale(t, ['alise', 'keisha', 'keira']);
    const f = () => t.h.state.production!.finale!;
    expect(f().holdUntil).toBe(t.h.now + NIN.total(f().retro.length));
    expect(() => t.host({ type: 'show.finaleStep', step: 'intro' })).toThrow(/Still playing/);
    t.host({ type: 'show.finaleStep', step: 'intro', force: true });
    expect(f().holdUntil).toBe(t.h.now + FINALE_LEAD_MS + stepSeconds(cfg.cues.intro, 'intro') * 1000);
    expect(() => t.host({ type: 'show.finaleStep', step: 'intro', force: true })).toThrow(/Already done/);
    expect(() => t.host({ type: 'show.finaleStep', step: 'champion', force: true })).toThrow(/Out of order/);
    pass(t);
    t.host({ type: 'show.finaleStep', step: 'third' });
    // Third place = Keira's recording, its own cue sheet (not a shared assumption).
    expect(f().holdUntil).toBe(t.h.now + FINALE_LEAD_MS + stepSeconds(cfg.cues.third.keira, 'third') * 1000);
    expect(() => t.host({ type: 'show.finaleStep', step: 'third', force: true })).toThrow(/Already done/);
    t.host({ type: 'show.finaleStep', step: 'champion', force: true });
    expect(f().holdUntil).toBe(t.h.now + FINALE_LEAD_MS + stepSeconds(cfg.cues.winner.alise, 'winner') * 1000);
    // The desk shows the hold and a Skip ahead recovery.
    const d = t.hostView().production;
    expect(d.primary).toMatchObject({ testid: 'host-final-standings', holdUntil: f().holdUntil });
    expect(d.secondary.map((b: { testid: string }) => b.testid)).toContain('host-finale-skip');
  });

  it('missing audio: the short native fallback hold (the ceremony never waits on a file that is not there)', () => {
    const t = setup({ audio: false });
    toFinale(t, ['keisha', 'keira', 'alise']);
    t.host({ type: 'show.finaleStep', step: 'intro', force: true });
    expect(t.h.state.production!.finale!.holdUntil).toBe(t.h.now + FINALE_LEAD_MS + stepSeconds(FALLBACK_CUES.intro, 'intro') * 1000);
    expect(t.tv().production.finale.voice.intro).toMatchObject({ exists: false });
    pass(t);
    t.host({ type: 'show.finaleStep', step: 'third' });
    expect(t.h.state.production!.finale!.holdUntil).toBe(t.h.now + FINALE_LEAD_MS + stepSeconds(FALLBACK_CUES.third, 'third') * 1000);
  });

  it('ties: no personalised narration for an unresolved tie; the host tie-break (reorder only) restores it', () => {
    const t = setup();
    toFinale(t, ['alise', 'keisha', 'keira']);
    // Make 2nd and 3rd exactly level (a real adjustment, as the Host would).
    const totals = (id: string) => computePodium(t.h.state, null).find((p) => p.id === id)!.score;
    t.h.state.production!.adjustments.push({ id: 'level', contestantId: 'keira', amount: totals('keisha') - totals('keira'), reason: 'test', at: t.h.now });
    t.host({ type: 'show.finaleStep', step: 'intro', force: true });
    expect(narrationTarget(computePodium(t.h.state, null), 'third')).toBeNull();
    expect(t.hostView().production.cue).toMatch(/TIED/);
    t.host({ type: 'show.tiebreak', order: ['alise', 'keira', 'keisha'] });
    t.host({ type: 'show.finaleStep', step: 'third', force: true });
    expect(t.tv().production.finale.voice.third).toMatchObject({ id: 'keisha' });
    expect(narrationTarget([null, null, null], 'winner')).toBeNull();
  });

  it('rehearsal scenarios: refused live; exact order; Night in Numbers stats keep their genuine order', () => {
    const live = setup({ rehearsal: false });
    expect(() => live.host({ type: 'show.rehearseFinale', order: ['alise', 'keisha', 'keira'] })).toThrow(/rehearsal/);
    const t = setup();
    expect(() => t.host({ type: 'show.rehearseFinale', order: ['alise', 'keisha'] })).toThrow(/Seat all three/);
    toFinale(t, ['keira', 'alise', 'keisha']);
    expect(t.h.state.phase).toBe('finale');
    expect(t.h.state.gameIndex).toBeGreaterThan(lineupIndex('blind-bet'));
    expect(t.h.state.production!.finale!.retro.map((r) => r.id)).toEqual(['rounds', 'challenges', 'correct', 'buzzes', 'offences', 'detentions', 'accusations', 'bounties', 'powers', 'duration']);
    // Splits are genuine counts only (no points anywhere in the retrospective).
    expect(JSON.stringify(t.h.state.production!.finale!.retro)).not.toMatch(/score|points/);
  });
});
