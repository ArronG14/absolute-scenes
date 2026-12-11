import { describe, expect, it } from 'vitest';
import { harness } from './helpers';
import { totals } from '../../src/engine/show';
import { FREEDOM_COST } from '../../src/shared/chaos';
import { OVERLAY_MS } from '../../src/engine/social';
import { forfeitBook } from '../../src/client/host/forfeitBook';

/** Host experience amendment (docs/23-host-experience.md): freedom at 10, held announcements, one forfeit book. */

function show() {
  const h = harness({}, { random: () => 0.1, startNow: 1_796_000_000_000 });
  const a = h.join('Lisey', 'tomato').id;
  const b = h.join('K-Dawg', 'cobalt').id;
  const d = h.join('Kiki', 'mint').id;
  h.openShow();
  h.host({ type: 'show.houseRules' });
  h.host({ type: 'show.announceFirstRule' });
  h.clearTv();
  const host = (action: Record<string, unknown>) => h.host({ type: 'social', action: action as never });
  const phone = (id: string, action: Record<string, unknown>) => h.playerSocial(id, action as never);
  const rule = () => h.state.social!.rules[0].id;
  const give = (owner: string, kind: string) => {
    const c = h.state.social!.chaos ?? (h.state.social!.chaos = { cases: [], bounty: null, bounties: [], tokens: [], effects: [], extras: [], discovered: [], wheel: null, wheelsDone: [] });
    const id = `t-${kind}-${owner}-${c.tokens.length}`;
    c.tokens.push({ id, ownerId: owner, kind: kind as never, gotAt: h.now, gameIndex: 0, usedAt: null, targetId: null, privilegeId: null });
    return id;
  };
  const tvOverlay = () => h.view({ role: 'tv' }).social.overlay as { kind: string; id: string } | null;
  const primary = () => h.view({ role: 'host' }).production.primary as { testid: string; label: string } | null;
  const book = () => forfeitBook(h.state.social!, h.state.contestants.map((c) => ({ id: c.id, name: c.name, colour: c.colour, portrait: c.portrait })), 'Arron');
  return { h, a, b, d, host, phone, rule, give, tvOverlay, primary, book };
}

describe('Buy Your Freedom costs 10', () => {
  it('−10 championship points, settles the obligation at once, exactly once; held on the TV; clearing or reconnecting never repeats it', () => {
    expect(FREEDOM_COST).toBe(10);
    const t = show();
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'r1' });
    t.h.clearTv();
    const f = t.h.view({ role: 'player', contestantId: t.a }).social.forfeits[0];
    const before = totals(t.h.state)[t.a];
    t.phone(t.a, { type: 'buyFreedom', kind: 'rule', id: f.id });
    expect(totals(t.h.state)[t.a]).toBe(before - 10);
    expect(t.h.state.social!.incidents[0].forfeit).toBe('bought'); // settled automatically
    expect(t.book().find((p) => p.id === t.a)).toMatchObject({ outstanding: [], history: [expect.objectContaining({ status: 'bought' })] });
    expect(() => t.phone(t.a, { type: 'buyFreedom', kind: 'rule', id: f.id })).toThrow(/already resolved/);
    t.h.advance(100);
    expect(t.tvOverlay()).toMatchObject({ kind: 'freedom' });
    t.h.advance(300_000);
    t.h.view({ role: 'tv' }); // a TV reconnecting just reads the same state
    expect(t.tvOverlay()).toMatchObject({ kind: 'freedom' });
    const adjustments = JSON.stringify(t.h.state.production!.adjustments);
    t.h.clearTv();
    expect(t.tvOverlay()).toBeNull();
    expect(JSON.stringify(t.h.state.production!.adjustments)).toBe(adjustments);
    expect(totals(t.h.state)[t.a]).toBe(before - 10);
  });
});

describe('Major announcements hold until the Host clears the TV', () => {
  it('rule break, detention, points, card, power, immunity, bounty, verdicts and freedom never time out; minor notices still do', () => {
    // Only the informational "power unlocked" notice still dismisses itself.
    expect(Object.keys(OVERLAY_MS)).toEqual(['immunityUnlocked']);
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    const hold = (make: () => void, kind: string) => {
      make();
      t.h.advance(100);
      expect(t.tvOverlay()).toMatchObject({ kind });
      t.h.advance(10 * 60_000); // ten minutes of arguing
      expect(t.tvOverlay()).toMatchObject({ kind });
      expect(t.primary()).toMatchObject({ testid: 'host-overlay-continue', label: '📺 Clear TV ▶' });
      t.h.clearTv();
      expect(t.tvOverlay()).toBeNull();
    };
    hold(() => t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'h1' }), 'ruleBreak');
    hold(() => t.host({ type: 'headmaster', loserId: t.b, requestId: 'h2' }), 'headmaster');
    hold(() => t.host({ type: 'adjustPoints', contestantId: t.d, amount: -3, reason: 'Cheek', requestId: 'h3' }), 'pointsAdjust');
    hold(() => t.phone(t.a, { type: 'usePower', tokenId: t.give(t.a, 'silence'), targetId: t.b }), 'powerActivated');
    hold(() => t.host({ type: 'placeBounty', targetId: t.d, reward: 10 }), 'bounty');
    // A contestant's report, then the Host's Guilty verdict: the verdict stamp holds too.
    t.phone(t.a, { type: 'accuse', accusedId: t.b, ruleId: t.rule() });
    t.h.advance(100);
    t.host({ type: 'verdict', caseId: t.h.state.social!.chaos!.cases.at(-1)!.id, guilty: true });
    t.h.advance(10 * 60_000);
    expect(t.h.view({ role: 'tv' }).social.overlay).toMatchObject({ kind: 'accusation', data: expect.objectContaining({ verdict: 'guilty' }) });
    const points = JSON.stringify(t.h.state.production!.adjustments);
    t.h.clearTv();
    expect(JSON.stringify(t.h.state.production!.adjustments)).toBe(points); // dismissing never re-applies a verdict
    // Diplomatic Immunity on the reported offence.
    const inc = t.h.state.social!.incidents.filter((i) => i.offenderId === t.b).at(-1)!;
    t.give(t.b, 'immunity');
    hold(() => t.phone(t.b, { type: 'redeemImmunity', kind: 'rule', id: inc.id }), 'immunityWaived');
  });

  it('several at once: shown one at a time in order, none discarded; the game controls wait while one is up', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'q1' });
    t.host({ type: 'headmaster', loserId: t.b, requestId: 'q2' });
    t.host({ type: 'adjustPoints', contestantId: t.d, amount: 5, requestId: 'q3' });
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      t.h.advance(60_000);
      seen.push(t.tvOverlay()!.kind);
      t.host({ type: 'dismissOverlay', overlayId: t.tvOverlay()!.id });
    }
    t.h.advance(100);
    expect(seen).toEqual(['ruleBreak', 'headmaster', 'pointsAdjust']);
    expect(t.tvOverlay()).toBeNull();
    expect(t.h.state.social!.incidents).toHaveLength(1);
    expect(t.h.state.social!.headmaster).toHaveLength(1);
  });

  it('a waiting Buy Your Freedom never holds up a call-out mid-question: the call-out steps ahead; freedom follows at a safe moment', () => {
    const t = show();
    t.host({ type: 'ruleBreak', offenderId: t.a, ruleId: t.rule(), requestId: 'w0' });
    t.h.clearTv();
    const f = t.h.view({ role: 'player', contestantId: t.a }).social.forfeits[0];
    t.h.state = { ...t.h.state, phase: 'gameIntro', gameIndex: 0 };
    t.h.host({ type: 'show.startGame' });
    const g = () => t.h.hostGame();
    while (g().stage.kind !== 'typed') {
      if (g().stepType === 'question') {
        t.h.game({ type: 'startQuestion', qid: g().question.id });
        t.h.game({ type: 'revealAnswer', qid: g().question.id });
      }
      t.h.next();
    }
    t.h.next();
    const qid = g().question.id;
    t.h.game({ type: 'startQuestion', qid });
    t.phone(t.a, { type: 'buyFreedom', kind: 'rule', id: f.id });
    t.h.advance(100);
    expect(t.tvOverlay()).toBeNull(); // freedom waits: the question is live
    t.host({ type: 'headmaster', loserId: t.b, requestId: 'w1' });
    t.h.advance(100);
    expect(t.tvOverlay()).toMatchObject({ kind: 'headmaster' }); // the call-out jumps ahead and freezes play
    expect(t.h.state.social!.freeze).toBeTruthy();
    t.h.clearTv(); // Resume
    expect(t.h.state.social!.overlays.map((o) => o.kind)).toEqual(['freedom']); // still queued, never dropped
    t.h.game({ type: 'endSubmissions', qid });
    t.h.advance(100);
    if (!t.tvOverlay()) t.h.game({ type: 'revealAnswer', qid });
    t.h.advance(100);
    expect(t.tvOverlay()).toMatchObject({ kind: 'freedom' });
  });

  it('mid-question: the clock stays frozen for as long as the Host keeps it up, then Resume hands the time back', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'gameIntro', gameIndex: 0 };
    t.h.host({ type: 'show.startGame' });
    const g = () => t.h.hostGame();
    while (g().stage.kind !== 'typed') {
      if (g().stepType === 'question') {
        t.h.game({ type: 'startQuestion', qid: g().question.id });
        t.h.game({ type: 'revealAnswer', qid: g().question.id });
      }
      t.h.next();
    }
    t.h.next();
    const qid = g().question.id;
    t.h.game({ type: 'startQuestion', qid });
    const deadline = g().run.deadline;
    t.host({ type: 'headmaster', loserId: t.d, requestId: 'f1' });
    t.h.advance(100);
    expect(t.h.state.social!.freeze).toBeTruthy();
    t.h.advance(120_000);
    expect(g().run.status).not.toBe('closed');
    expect(t.primary()).toMatchObject({ label: '▶ Resume the game' });
    t.h.clearTv();
    expect(t.h.state.social!.freeze).toBeFalsy();
    expect(g().run.deadline).toBeGreaterThanOrEqual(deadline + 120_000);
    t.h.player(t.a, { type: 'lock', qid, text: 'Spain' }); // play carries on
  });
});

describe('One forfeit book (the Forfeits section)', () => {
  it('per person: outstanding obligations vs shots, why each was incurred, and a history of how each was resolved', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    // A reported offence snitched back to the reporter — doubled.
    t.give(t.b, 'snitches');
    t.phone(t.a, { type: 'accuse', accusedId: t.b, ruleId: t.rule() });
    t.host({ type: 'verdict', caseId: t.h.state.social!.chaos!.cases[0].id, guilty: true });
    const inc = t.h.state.social!.incidents[0];
    t.phone(t.b, { type: 'react', power: 'snitches', incidentId: inc.id });
    t.h.clearTv();
    // The Host's own rule break, a detention, and one cancelled in error.
    t.host({ type: 'ruleBreak', offenderId: 'host', ruleId: t.rule(), requestId: 'b1' });
    t.host({ type: 'headmaster', loserId: t.d, requestId: 'b2' });
    t.h.advance(5000); // (a second call on the same person within 2.5 s is a duplicate)
    t.host({ type: 'headmaster', loserId: t.d, requestId: 'b3' });
    t.h.clearTv(60_000);
    const hm = t.h.state.social!.headmaster;
    t.host({ type: 'clearForfeit', kind: 'headmaster', id: hm[0].id });
    t.host({ type: 'cancelForfeit', kind: 'headmaster', id: hm[1].id });
    // A voided rule break disappears entirely.
    t.h.advance(5000);
    t.host({ type: 'ruleBreak', offenderId: t.d, ruleId: t.rule(), requestId: 'b4' });
    t.host({ type: 'voidIncident', incidentId: t.h.state.social!.incidents.at(-1)!.id });

    const p = Object.fromEntries(t.book().map((x) => [x.id, x]));
    // Lisey reported K-Dawg; K-Dawg snitched: Lisey owes ONE obligation worth TWO shots.
    expect(p[t.a].outstanding).toHaveLength(1);
    expect(p[t.a].units).toBe(2);
    expect(p[t.a].outstanding[0]).toMatchObject({ kind: 'extra', units: 2, title: 'LEFT HAND ONLY' });
    expect(p[t.a].outstanding[0].origin).toMatch(/Snitches Get Stitches — from K-Dawg/);
    // K-Dawg owes nothing; his history shows it went to Lisey.
    expect(p[t.b]).toMatchObject({ outstanding: [], history: [expect.objectContaining({ status: 'transferred', toId: t.a })] });
    expect(p[t.b].history[0].origin).toBe('Reported by Lisey');
    // Kiki: one served, one waived by the Host, none outstanding; the voided offence is gone.
    expect(p[t.d].outstanding).toHaveLength(0);
    expect(p[t.d].history.map((o) => o.status).sort()).toEqual(['cancelled', 'served']);
    // The Host appears once he owes something.
    expect(p.host).toMatchObject({ isHost: true, units: 1 });
    expect(p.host.outstanding[0]).toMatchObject({ kind: 'rule', origin: 'Called by you' });
    // Serving from the book is the existing action — once only.
    t.host({ type: 'clearForfeit', kind: 'extra', id: p[t.a].outstanding[0].id });
    expect(() => t.host({ type: 'clearForfeit', kind: 'extra', id: p[t.a].outstanding[0].id })).toThrow(/already resolved/);
    expect(t.book().find((x) => x.id === t.a)).toMatchObject({ outstanding: [], history: [expect.objectContaining({ status: 'served', units: 2 })] });
  });
});

describe('Contestants can report the Host (11 Dec)', () => {
  it('the Host is on every contestant’s report list (never their own name); Guilty makes his offence and pays the reporter +5; bounties stay on contestants', () => {
    const t = show();
    t.h.state = { ...t.h.state, phase: 'transition' };
    const list = (id: string) => (t.h.view({ role: 'player', contestantId: id }).social.chaos.accusable as { id: string; name: string }[]).map((x) => x.id);
    expect(list(t.a)).toEqual([t.b, t.d, 'host']);
    expect(list(t.b)).not.toContain(t.b);
    const before = totals(t.h.state)[t.a];
    t.phone(t.a, { type: 'accuse', accusedId: 'host', ruleId: t.rule() });
    t.h.advance(100);
    expect(t.tvOverlay()).toMatchObject({ kind: 'accusation', data: expect.objectContaining({ accused: expect.objectContaining({ name: 'The Host' }) }) });
    t.host({ type: 'verdict', caseId: t.h.state.social!.chaos!.cases[0].id, guilty: true });
    expect(t.h.state.social!.incidents.at(-1)).toMatchObject({ offenderId: 'host', source: 'accusation', reporterId: t.a, forfeit: 'outstanding' });
    expect(totals(t.h.state)[t.a]).toBe(before + 5);
    // The Host's forfeit appears in his Forfeits section.
    expect(t.book().find((p) => p.id === 'host')).toMatchObject({ isHost: true, units: 1 });
    // Bounties can't be placed on the Host or claimed on him.
    expect(() => t.host({ type: 'placeBounty', targetId: 'host', reward: 10 })).toThrow();
  });
});
