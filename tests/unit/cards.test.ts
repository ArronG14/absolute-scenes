import { describe, expect, it } from 'vitest';
import { harness } from './helpers';
import { totals } from '../../src/engine/show';
import { accusationStats } from '../../src/engine/chaos';
import { computeRetro, computeAwards } from '../../src/engine/production';

/** The Host's Disciplinary Powers: yellow / red cards. */

function show() {
  const h = harness({}, { random: () => 0.3, startNow: 1_796_000_000_000 });
  const a = h.join('Lisey', 'tomato').id;
  const b = h.join('K-Dawg', 'cobalt').id;
  const d = h.join('Kiki', 'mint').id;
  const host = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  const soc = () => h.state.social!;
  const shown = () => soc().overlays.find((o) => o.shownAt !== null) ?? null;
  const tvOverlay = () => h.view({ role: 'tv' }).social.overlay as { kind: string; data: Record<string, unknown> } | null;
  const dismiss = () => host({ type: 'dismissOverlay', overlayId: shown()!.id });
  const pv = (id: string) => h.view({ role: 'player', contestantId: id }).social as { card: { id: string; options: { id: string }[] } | null; forfeits: { reason: string | null; title: string }[]; cardChosen: { label: string } | null };
  const card = (id: string) => soc().cards!.find((k) => k.id === id)!;
  const lastCard = () => soc().cards!.at(-1)!;
  const adj = (cid: string) => h.state.production!.adjustments.filter((x) => x.contestantId === cid && x.id.startsWith('card:')).reduce((n, x) => n + x.amount, 0);
  const shots = (cid: string) => (soc().chaos?.extras ?? []).filter((x) => x.holderId === cid && x.reason === 'card' && x.status === 'outstanding').length;
  /** Opening → House Rules → the Disciplinary Powers explainer → first wheel sealed → Game 01 (competitive). */
  const toGame01 = () => {
    h.openShow();
    h.host({ type: 'show.houseRules' });
    h.host({ type: 'show.announceFirstRule' });
    dismiss();
    expect(h.view({ role: 'host' }).production.primary?.testid).toBe('host-disciplinary-powers');
    h.host({ type: 'show.disciplinaryPowers' });
    expect(tvOverlay()).toMatchObject({ kind: 'cardsIntro' });
    // Cards can't be issued yet (explained in the opening, active from Game 01).
    expect(() => host({ type: 'issueCard', colour: 'yellow', contestantId: a })).toThrow(/once Game 01 starts/);
    dismiss();
    expect(h.view({ role: 'host' }).production.primary?.testid).toBe('host-wheel');
    h.host({ type: 'show.wheel' });
    h.host({ type: 'show.wheelFinish' });
    h.host({ type: 'show.introduceGame' }); // Act I (competitive)
    h.host({ type: 'show.introduceGame' }); // Game 1 title
    h.host({ type: 'show.startGame' });
  };
  return { h, a, b, d, host, phone, soc, shown, tvOverlay, dismiss, pv, card, lastCard, adj, shots, toGame01 };
}

describe('Disciplinary cards', () => {
  it('opening: the cards explainer leads straight to the Wheel of Chaos (never back to the House Rules screen)', () => {
    const t = show();
    t.h.openShow();
    t.h.host({ type: 'show.houseRules' });
    t.h.host({ type: 'show.announceFirstRule' });
    t.dismiss();
    t.h.host({ type: 'show.disciplinaryPowers' });
    expect(t.tvOverlay()).toMatchObject({ kind: 'cardsIntro' });
    // Held at the Host's pace: the main button is the wheel, not "clear the TV"; nothing starts by itself.
    const desk = t.h.view({ role: 'host' }).production;
    expect(desk.primary).toMatchObject({ testid: 'host-wheel', label: '🎡 The Wheel of Chaos ▶' });
    expect([desk.primary, ...desk.secondary].map((b) => b?.testid)).not.toContain('host-overlay-continue');
    expect(desk.secondary.map((b: { testid: string }) => b.testid)).toContain('host-wheel-skip');
    expect(t.h.state.phase).toBe('houseRulesIntro');
    // The wheel takes the explainer off the TV and opens on its own introduction.
    t.h.host({ type: 'show.wheel' });
    expect(t.h.state.phase).toBe('wheel');
    expect(t.soc().overlays.some((o) => o.kind === 'cardsIntro')).toBe(false);
    expect(t.h.view({ role: 'tv' }).social.overlay).toBeNull();
    expect(t.h.view({ role: 'tv' }).social.chaos.wheel).toMatchObject({ stage: 'intro', first: true });
    expect(t.h.view({ role: 'host' }).production.primary?.testid).toBe('host-wheel-demos');
  });

  it('not in Practice Mode; issued from Game 01 with no rule, report or VAR; queued until safe; never interrupts a live question', () => {
    const t = show();
    t.h.openShow();
    t.h.host({ type: 'show.houseRules' });
    t.h.host({ type: 'show.announceFirstRule' });
    t.dismiss();
    t.h.host({ type: 'show.wheel' });
    t.h.host({ type: 'show.wheelFinish' });
    t.h.host({ type: 'show.practice' });
    expect(() => t.host({ type: 'issueCard', colour: 'red', contestantId: t.a })).toThrow(/once Game 01 starts/);
    t.h.host({ type: 'show.endPractice' });
    t.h.host({ type: 'show.introduceGame' });
    t.h.host({ type: 'show.startGame' });
    const g = () => t.h.hostGame();
    while (g().stepType !== 'question') t.h.next();
    t.h.game({ type: 'startQuestion', qid: g().question.id });
    t.host({ type: 'issueCard', colour: 'yellow', contestantId: t.a, reason: '  Questioning the   Supreme Authority ' });
    t.h.advance(5000);
    expect(t.tvOverlay()).toBeNull(); // a live question is never interrupted
    expect(t.pv(t.a).card).toBeNull(); // no choice before the TV has shown it
    t.h.game({ type: 'revealAnswer', qid: g().question.id });
    t.h.advance(4000);
    expect(t.tvOverlay()).toMatchObject({ kind: 'card', data: { card: 'yellow', name: 'Lisey', reason: 'Questioning the Supreme Authority', options: ['1 shot', '−5 points'] } });
    expect(t.pv(t.a).card).toMatchObject({ options: [{ id: 'shot' }, { id: 'points' }] });
    expect(t.pv(t.b).card).toBeNull();
    // Not a House Rule offence: no incident, case, statistic or report reward.
    expect(t.soc().incidents).toHaveLength(0);
    expect(t.soc().chaos?.cases ?? []).toHaveLength(0);
  });

  it('all five penalty combinations apply exactly once: championship points only, shots in the outstanding list', () => {
    const t = show();
    t.toGame01();
    const ledgerBefore = JSON.stringify(t.h.state.ledger);
    const secretBefore = JSON.stringify(t.soc().missions?.ledger ?? []);
    const issue = (colour: 'yellow' | 'red', cid: string) => {
      t.h.clearTv(); // the previous card holds until the Host clears it (10 Dec)
      t.host({ type: 'issueCard', colour, contestantId: cid });
      t.h.advance(10_000); // shown (a safe moment) — and held on the TV
      expect(t.h.view({ role: 'tv' }).social.overlay).toMatchObject({ kind: 'card' });
      return t.lastCard().id;
    };
    const cases: [('yellow' | 'red'), string, number, number][] = [
      ['yellow', 'shot', 0, 1],
      ['yellow', 'points', -5, 0],
      ['red', 'shots', 0, 2],
      ['red', 'points', -10, 0],
      ['red', 'mixed', -5, 1],
    ];
    for (const [colour, choice, points, shots] of cases) {
      const before = totals(t.h.state)[t.b];
      const id = issue(colour, t.b);
      const s0 = t.shots(t.b);
      // Only the offender (the others can't choose for them); invalid options refused.
      expect(() => t.phone(t.a, { type: 'cardPenalty', cardId: id, choice })).toThrow(/isn’t yours/);
      expect(() => t.phone(t.b, { type: 'cardPenalty', cardId: id, choice: colour === 'yellow' ? 'mixed' : 'shot' })).toThrow(/Choose one/);
      t.phone(t.b, { type: 'cardPenalty', cardId: id, choice });
      expect(() => t.phone(t.b, { type: 'cardPenalty', cardId: id, choice })).toThrow(/Already chosen/);
      expect(() => t.host({ type: 'cardPenalty', cardId: id, choice })).toThrow(/Already chosen/);
      expect(totals(t.h.state)[t.b] - before).toBe(points);
      expect(t.shots(t.b) - s0).toBe(shots);
      expect(t.card(id)).toMatchObject({ choice, choiceBy: 'contestant' });
      expect(t.pv(t.b).card).toBeNull();
      expect(t.pv(t.b).cardChosen).toBeTruthy();
      const toast = t.soc().toasts!.at(-1)!;
      expect(toast).toMatchObject({ kind: 'cardPenalty', data: { card: colour, amount: points, shots } });
    }
    // Round scores and secret points untouched; card shots carry the card's title on the phone.
    expect(JSON.stringify(t.h.state.ledger)).toBe(ledgerBefore);
    expect(JSON.stringify(t.soc().missions?.ledger ?? [])).toBe(secretBefore);
    expect(t.adj(t.b)).toBe(-20);
    expect(t.pv(t.b).forfeits.filter((f) => f.reason === 'card').map((f) => f.title)).toEqual(['Yellow card', 'Red card', 'Red card', 'Red card']);
    // The Host confirms / cancels them with the existing controls; immunity and Buy Your Freedom don't apply.
    const owed = t.soc().chaos!.extras.filter((x) => x.reason === 'card' && x.status === 'outstanding');
    expect(() => t.phone(t.b, { type: 'redeemImmunity', kind: 'extra', id: owed[0].id })).toThrow();
    t.host({ type: 'clearForfeit', kind: 'extra', id: owed[0].id });
    t.host({ type: 'cancelForfeit', kind: 'extra', id: owed[1].id });
    expect(t.shots(t.b)).toBe(2);
  });

  it('host backup choice, withdraw (points removed, shots cancelled), no escalation; Night in Numbers stats with ties; no rule stats or awards', () => {
    const t = show();
    t.toGame01();
    const issue = (colour: 'yellow' | 'red', cid: string) => {
      t.h.clearTv();
      t.host({ type: 'issueCard', colour, contestantId: cid, reason: 'Excessive attitude' });
      t.h.advance(10_000);
      return t.lastCard().id;
    };
    const y1 = issue('yellow', t.a);
    const y2 = issue('yellow', t.a);
    expect(t.soc().cards!.every((k) => k.colour === 'yellow')).toBe(true); // two yellows never become a red
    t.host({ type: 'cardPenalty', cardId: y1, choice: 'points' });
    expect(t.card(y1).choiceBy).toBe('host');
    t.phone(t.a, { type: 'cardPenalty', cardId: y2, choice: 'shot' });
    const y3 = issue('yellow', t.b);
    const y4 = issue('yellow', t.b);
    const r1 = issue('red', t.d);
    t.phone(t.d, { type: 'cardPenalty', cardId: r1, choice: 'mixed' });
    // Withdrawn by mistake: its points go and its shots are cancelled (never "done"); it no longer counts.
    const before = totals(t.h.state)[t.d];
    t.host({ type: 'voidCard', cardId: r1 });
    expect(totals(t.h.state)[t.d] - before).toBe(5);
    expect(t.shots(t.d)).toBe(0);
    void y3;
    void y4;
    let retro = computeRetro(t.h.state, t.h.now, t.h.env().whole);
    const thin = retro.find((r) => r.id === 'thinIce')!;
    expect(thin.value).toBe('2');
    expect(thin.people!.map((p) => p.name).sort()).toEqual(['K-Dawg', 'Lisey']); // a tie: both shown
    expect(retro.find((r) => r.id === 'earlyBath')).toBeUndefined(); // the only red was withdrawn
    expect(retro.at(-1)!.id).toBe('duration');
    issue('red', t.d);
    retro = computeRetro(t.h.state, t.h.now, t.h.env().whole);
    expect(retro.find((r) => r.id === 'earlyBath')).toMatchObject({ value: '1', people: [{ name: 'Kiki' }] }); // counted before any choice
    // Cards never touch House Rule statistics or awards.
    expect(retro.find((r) => r.id === 'offences')!.value).toBe('0');
    expect(Object.values(accusationStats(t.h.state)).every((x) => !x.grass && !x.failed)).toBe(true);
    const awards = computeAwards(t.h.state, t.h.env().whole);
    expect(JSON.stringify(awards)).not.toMatch(/card/i);
  });
});
