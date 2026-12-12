import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import { hostBtn, hostScore, jumpToGame, openShow, type Player, type Show, finishRound, register, ROSTER, allSeatsReal, sealRehearsalWheel, settle } from './fixtures';
import { kill9, spawnServer, waitHealthy, cleanData, wport, wdir } from './server';

/**
 * Game 08 — The Blind Bet across five browser sessions: native rules screen,
 * private ascending bids, the reveal, timed challenge with manual judgement,
 * two- and three-way sudden death, host recovery lock, undo, privacy on the
 * wire, reconnect, crash/restart and rehearsal isolation.
 */
const GAME = lineupIndex('blind-bet');

const states = (frames: string[]) => frames.filter((f) => f.includes('"t":"state"'));

async function raiseTo(host: Page, n: number) {
  for (let cur = Number(await host.getByTestId('host-bb-bid').textContent()); cur < n; cur++) {
    await host.getByTestId('host-bb-raise').click();
    await expect(host.getByTestId('host-bb-bid')).toHaveText(String(cur + 1));
  }
}

async function lockAt(p: Player, n: number) {
  await expect(p.page.getByTestId('bb-phone-bid')).toHaveText(String(n));
  await p.page.getByTestId('bb-lock').click();
  // Locked (or, for the last lock, bidding closed straight away and the phone moved on).
  await expect(p.page.getByTestId('bb-lock')).toHaveCount(0);
  const locked = p.page.getByTestId('bb-locked');
  if (await locked.isVisible()) await expect(locked).toContainText(String(n));
}

/** Reveal the category and lock everyone at the given bids (any order of increasing bids). */
async function bidRound(show: Show, bids: [Player, number][]) {
  const { host } = show;
  await hostBtn(host, 'host-bb-reveal').click();
  for (const [p, n] of [...bids].sort((a, b) => a[1] - b[1])) {
    await raiseTo(host, n);
    await lockAt(p, n);
  }
}

/**
 * Final amendment §6: the two non-bidders predict before Start. With `picks` the phones make the calls; otherwise
 * the Host settles any missing prediction as "No prediction" (0 points). Then Start → the reveal → the clock.
 */
async function startChallenge(show: Show, picks: [Player, 'back' | 'bs'][] = []) {
  const { host, players } = show;
  for (const [p, pick] of picks) {
    await p.page.getByTestId(`bb-predict-${pick}`).click();
    await p.page.getByTestId('bb-predict-lock').click();
    await expect(p.page.getByTestId('bb-predicted')).toBeVisible();
  }
  for (const p of players) {
    const row = host.getByTestId(`host-bb-pred-${p.name}`);
    if ((await row.count()) && (await row.getAttribute('data-locked')) === 'false') {
      await row.getByTestId(`host-bb-pred-admin-${p.name}`).click();
      await host.getByTestId(`host-bb-pred-none-${p.name}`).click();
      await expect(row).toHaveAttribute('data-locked', 'true');
    }
  }
  await hostBtn(host, 'host-bb-start').click();
  await expect(host.getByTestId('host-bb-pass')).toBeVisible({ timeout: 10_000 });
}

async function next(show: Show) {
  await hostBtn(show.host, 'host-bb-next').click();
  await expect(show.tv.getByTestId('bb-teaser')).toBeVisible();
}

test('Game 08: rules screen, private bids, reveal, timed challenge, sudden death, recovery lock, undo, full run', async ({ browser }) => {
  test.setTimeout(420_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const tvFrames: string[] = [];
  tv.on('websocket', (ws) => ws.on('framereceived', (f) => tvFrames.push(String(f.payload))));
  const score = { [A.name]: 0, [B.name]: 0, [D.name]: 0 };

  // ---- Native rules screen: stays up until the host taps Start game.
  await jumpToGame(show, GAME, false);
  await expect(tv.getByTestId('rules-screen')).toBeVisible();
  await expect(tv.getByTestId('game-intro-title')).toContainText('The Blind');
  for (const i of [1, 2, 3]) await expect(tv.getByTestId(`rules-step-${i}`)).toBeVisible();
  await expect(tv.getByTestId('rules-step-2')).toContainText('3 seconds an answer');
  await expect(tv.getByTestId('rules-step-3')).toContainText('Right call +5 · wrong call −5');
  await expect(tv.getByTestId('rules-footnote')).toContainText('the more thinking time you give your opponent'); // THINK FAST (12 Dec)
  await expect(host.getByTestId('host-cue')).toContainText('start the game');
  await settle(tv, 3500);
  await show.shot(tv, 'g08-01-rules');
  await expect(tv.getByTestId('rules-screen')).toBeVisible(); // no auto-start
  await expect(A.page.getByTestId('player-waiting')).toBeVisible();
  await hostBtn(host, 'host-start-game').click();

  // ---- Category 1: teaser → reveal everywhere at once.
  await expect(tv.getByTestId('bb-teaser')).toBeVisible();
  await expect(host.getByTestId('host-bb-prompt')).toHaveText('Name countries beginning with S');
  await expect(A.page.getByTestId('player-waiting')).toContainText('Category 1 of 13');
  await expect(tv.locator('body')).not.toContainText('countries');
  await settle(tv, 900);
  await show.shot(tv, 'g08-02-teaser');
  await hostBtn(host, 'host-bb-reveal').click();
  await expect(tv.getByTestId('bb-bidding')).toHaveAttribute('data-bid', '1');
  await expect(tv.getByTestId('bb-category')).toHaveText('Name countries beginning with S');
  for (const p of players) await expect(p.page.getByTestId('bb-phone-bid')).toHaveText('1');

  // Private lock: only the host and the locking phone hear about it — not even a frame elsewhere.
  const before = { tv: states(tvFrames).length, b: states(B.frames).length, d: states(D.frames).length };
  await lockAt(A, 1);
  await expect(host.getByTestId(`host-bb-lock-${A.name}`)).toHaveAttribute('data-locked', 'true');
  await expect(host.getByTestId('host-bb-locks')).toContainText('1 of 3 locked');
  await tv.waitForTimeout(800);
  expect(states(tvFrames).length).toBe(before.tv);
  expect(states(B.frames).length).toBe(before.b);
  expect(states(D.frames).length).toBe(before.d);
  await expect(B.page.getByTestId('bb-lock')).toBeEnabled();
  await show.shot(A.page, 'g08-03-phone-locked');
  await show.shot(B.page, 'g08-03-phone-bidding');

  await raiseTo(host, 2);
  await expect(tv.getByTestId('bb-bid')).toBeVisible();
  await lockAt(B, 2);
  await raiseTo(host, 3);
  await expect(A.page.getByTestId('bb-locked')).toContainText('1'); // immutable, still 1
  await settle(tv, 400);
  await show.shot(tv, 'g08-04-bidding');
  await show.shot(host, 'g08-04-host-bidding');
  await lockAt(D, 3); // last lock closes bidding

  // Reveal: bids are in → flash (name + amount) → ready. Lower bids never shown.
  await expect(tv.getByTestId('bb-closed')).toBeVisible();
  await show.shot(tv, 'g08-05-closed');
  await expect(tv.getByTestId('bb-flash-name')).toHaveText(D.name);
  await settle(tv, 700);
  await show.shot(tv, 'g08-06-flash');
  await expect(tv.getByTestId('bb-ready')).toBeVisible({ timeout: 8000 });
  await expect(tv.getByTestId('bb-challenge-text')).toHaveText('Name 3 countries beginning with S');
  await expect(host.getByTestId('host-bb-bids')).toContainText('Alice');
  await settle(tv, 800);
  await show.shot(tv, 'g08-07-ready');
  await show.shot(host, 'g08-07-host-ready');
  await expect(D.page.getByTestId('bb-phone')).toContainText('you’re up');
  for (const f of [tvFrames, B.frames, D.frames]) {
    const j = f.join('');
    expect(j).not.toContain('"locks"');
    expect(j).not.toContain('"admin"');
  }
  expect(B.frames.join('')).not.toContain('"myLock":{"bid":1}'); // A's bid never reaches B
  // Raising after closure is refused (stale raw +1).
  const hostToken = await host.evaluate(() => localStorage.getItem('qb.token.host'));
  const late = await host.evaluate(async (token) => {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    const got: string[] = [];
    await new Promise((r) => (ws.onopen = r));
    ws.onmessage = (e) => got.push(String(e.data));
    ws.send(JSON.stringify({ t: 'hello', token, page: 'late' }));
    ws.send(JSON.stringify({ t: 'act', id: 'r1', action: { type: 'game', action: { type: 'raise', index: 0, from: 3 } } }));
    await new Promise((r) => setTimeout(r, 400));
    ws.close();
    return got;
  }, hostToken);
  expect(late.some((m) => m.includes('"id":"r1"') && m.includes('Bidding is closed'))).toBe(true);

  // Timer never starts on its own.
  await tv.waitForTimeout(1500);
  await expect(tv.getByTestId('bb-ready')).toBeVisible();
  // Final amendment §6: Start waits for both predictions (status only, never the call).
  await expect(host.getByTestId('host-bb-waiting-predictions')).toBeVisible();
  await A.page.getByTestId('bb-predict-back').click();
  await A.page.getByTestId('bb-predict-lock').click();
  await expect(A.page.getByTestId('bb-predicted')).toContainText('Back Your Boy');
  await expect(tv.getByTestId(`bb-pred-status-${A.name}`)).toHaveAttribute('data-locked', 'true');
  await expect(host.getByTestId(`host-bb-pred-${A.name}`)).toHaveAttribute('data-locked', 'true');
  await expect(host.getByTestId(`host-bb-pred-${A.name}`)).not.toContainText('Back Your Boy');
  await show.shot(B.page, 'g08-07b-phone-predict');
  await B.page.getByTestId('bb-predict-bs').click();
  await B.page.getByTestId('bb-predict-lock').click();
  expect(tvFrames.join('')).not.toContain('"bs"'); // picks never reach the TV before Start
  await show.shot(tv, 'g08-07c-predictions-locked');
  await hostBtn(host, 'host-bb-start').click();
  // Producer, 12 Dec: Start → the clock at once; the calls stay sealed while it runs.
  await expect(tv.getByTestId('bb-challenge')).toBeVisible();
  expect(Number(await tv.getByTestId('bb-clock').getAttribute('data-ms'))).toBeLessThanOrEqual(9000);
  expect(await tv.getByTestId('bb-pred-reveal').count()).toBe(0);
  await show.shot(tv, 'g08-08-challenge');
  // TV reconnect mid-challenge keeps the authoritative clock.
  await tv.reload();
  await expect(tv.getByTestId('bb-challenge')).toBeVisible();
  expect(Number(await tv.getByTestId('bb-clock').getAttribute('data-ms'))).toBeLessThan(9000);
  expect(tvFrames.join('')).not.toContain('"bs"'); // still secret while the clock runs
  // Time's up: the calls are revealed while the Host decides; no score change yet.
  await expect(tv.getByTestId('bb-pred-reveal')).toBeVisible({ timeout: 12_000 });
  await expect(tv.getByTestId(`bb-pred-card-${B.name}`)).toHaveAttribute('data-pick', 'bs', { timeout: 5000 });
  await expect(tv.getByTestId('bb-pred-verdict')).toContainText('split decision', { ignoreCase: true });
  await expect(host.getByTestId('host-bb-expired')).toBeVisible();
  await settle(tv, 600);
  await show.shot(tv, 'g08-09-awaiting');
  await show.shot(host, 'g08-09-host-expired');
  expect(await hostScore(host, D.name)).toBe(0);
  await hostBtn(host, 'host-bb-pass').click();
  await expect(tv.getByTestId('bb-result')).toHaveAttribute('data-kind', 'pass');
  await expect(tv.getByTestId('bb-delta')).toHaveText('+6'); // double stakes
  await expect(D.page.getByTestId('player-result')).toContainText('+6');
  await expect(A.page.getByTestId('player-result')).toContainText('+5'); // backed their boy
  await expect(B.page.getByTestId('player-result')).toContainText('−5'); // called bullshit, wrongly
  await expect(tv.getByTestId(`bb-pred-result-${B.name}`)).toHaveAttribute('data-points', '-5');
  await settle(tv, 2500);
  await show.shot(tv, 'g08-10-pass');
  expect(await hostScore(host, D.name)).toBe(6);
  expect(await hostScore(host, A.name)).toBe(5);
  // Undo → back to the frozen clock (no new time); then Fail −6. Every award reversed and re-applied exactly once.
  await hostBtn(host, 'host-undo').click();
  await expect(tv.getByTestId('bb-pred-reveal')).toBeVisible(); // back to time's up, calls already public
  expect(await hostScore(host, D.name)).toBe(0);
  expect(await hostScore(host, A.name)).toBe(0);
  await hostBtn(host, 'host-bb-fail').click();
  await expect(tv.getByTestId('bb-result')).toHaveAttribute('data-kind', 'fail');
  await expect(tv.getByTestId('bb-delta')).toHaveText('−6');
  await expect(B.page.getByTestId('player-result')).toContainText('+5'); // called bullshit, rightly (symmetrical ±5)
  await expect(A.page.getByTestId('player-result')).toContainText('−5'); // backed their boy, wrongly
  await settle(tv, 2500);
  await show.shot(tv, 'g08-11-fail');
  score[D.name] -= 6;
  score[B.name] += 5;
  score[A.name] -= 5;
  expect(await hostScore(host, D.name)).toBe(-6);
  expect(await hostScore(host, B.name)).toBe(5);
  expect(await hostScore(host, A.name)).toBe(-5);
  await tv.waitForTimeout(3000);
  await expect(tv.getByTestId('bb-result')).toBeVisible(); // holds until the host advances
  await next(show);

  // ---- Category 2: two-way tie → sudden death (host chooses who starts).
  await bidRound(show, [[D, 1], [A, 2], [B, 2]]);
  await expect(tv.getByTestId('bb-flash')).toContainText('IT’S A TIE!');
  await settle(tv, 600);
  await show.shot(tv, 'g08-12-tie-flash');
  await expect(tv.getByTestId('bb-sd')).toBeVisible({ timeout: 8000 });
  await hostBtn(host, `host-bb-sd-first-${A.name}`).click();
  await expect(tv.getByTestId('bb-sd-next')).toContainText(A.name);
  await hostBtn(host, 'host-bb-sd-start').click();
  await expect(tv.getByTestId(`bb-sd-card-${A.name}`)).toHaveAttribute('data-state', 'active');
  await expect(tv.getByTestId('bb-sd-clock')).toBeVisible();
  await show.shot(tv, 'g08-13-sd-two');
  await host.getByTestId('host-bb-sd-note').fill('Spain');
  await hostBtn(host, 'host-bb-sd-valid').click();
  await expect(tv.getByTestId(`bb-sd-card-${B.name}`)).toHaveAttribute('data-state', 'active');
  await expect(host.getByTestId('host-bb-accepted')).toContainText('Spain');
  await show.shot(host, 'g08-13-host-sd');
  expect(tvFrames.join('')).not.toContain('Spain'); // notes are host-only
  await hostBtn(host, 'host-bb-sd-eliminate').click();
  await expect(tv.getByTestId('bb-result')).toHaveAttribute('data-kind', 'suddenDeath');
  await expect(tv.getByTestId('bb-sd-winner')).toHaveText(A.name);
  await expect(tv.getByTestId(`bb-delta-${B.name}`)).toContainText('−4');
  await settle(tv, 1600);
  await show.shot(tv, 'g08-14-sd-result');
  score[A.name] += 4;
  score[B.name] -= 4;
  await next(show);

  // ---- Category 3: three-way tie; elimination pauses for the host; expiry waits for judgement.
  await bidRound(show, [[A, 1], [B, 1], [D, 1]]);
  await expect(tv.getByTestId('bb-sd')).toBeVisible({ timeout: 8000 });
  await hostBtn(host, 'host-bb-sd-start').click(); // default rotation: Dee starts category 3
  await expect(tv.getByTestId(`bb-sd-card-${D.name}`)).toHaveAttribute('data-state', 'active');
  await show.shot(tv, 'g08-15-sd-three');
  await hostBtn(host, 'host-bb-sd-eliminate').click();
  await expect(tv.getByTestId(`bb-sd-out-${D.name}`)).toBeVisible();
  await expect(tv.getByTestId('bb-sd-next')).toContainText(A.name);
  await settle(tv, 700);
  await show.shot(tv, 'g08-16-sd-eliminated');
  await hostBtn(host, 'host-bb-sd-start').click();
  await expect(tv.getByTestId('bb-sd-awaiting')).toBeVisible({ timeout: 8000 });
  await expect(host.getByTestId('host-bb-sd-expired')).toBeVisible();
  await hostBtn(host, 'host-bb-sd-valid').click(); // answered before the horn
  await expect(tv.getByTestId(`bb-sd-card-${B.name}`)).toHaveAttribute('data-state', 'active');
  await hostBtn(host, 'host-bb-sd-eliminate').click();
  await expect(tv.getByTestId('bb-sd-winner')).toHaveText(A.name);
  score[A.name] += 2;
  score[B.name] -= 2;
  score[D.name] -= 2;
  for (const p of players) expect(await hostScore(host, p.name)).toBe(score[p.name]);
  await next(show);

  // ---- Category 4: host recovery lock for a "lost" phone; phone reload keeps the acknowledged bid.
  await hostBtn(host, 'host-bb-reveal').click();
  await lockAt(A, 1);
  await A.page.reload();
  await expect(A.page.getByTestId('bb-locked')).toContainText('1');
  await raiseTo(host, 2);
  await hostBtn(host, `host-bb-admin-${B.name}`).click();
  await host.getByTestId(`host-bb-admin-value-${B.name}`).fill('2');
  await show.shot(host, 'g08-17-host-admin-lock');
  await hostBtn(host, `host-bb-admin-confirm-${B.name}`).click();
  await expect(host.getByTestId(`host-bb-lock-${B.name}`)).toContainText('2 (host)');
  await expect(B.page.getByTestId('bb-locked')).toContainText('2');
  await raiseTo(host, 4);
  await lockAt(D, 4);
  await expect(tv.getByTestId('bb-ready')).toBeVisible({ timeout: 8000 });
  await startChallenge(show);
  await hostBtn(host, 'host-bb-pass').click(); // early pass
  await expect(tv.getByTestId('bb-delta')).toHaveText('+8');
  score[D.name] += 8;
  await next(show);

  // ---- Categories 5–13, quickly, in the approved order (13 categories, 11 Dec; Female singers last).
  const prompts = ['Name former or current Love Island UK contestants', 'Name Drake songs', 'Name countries in Europe', 'Name UK high-street clothing retailers', 'Name cocktails', 'Name British slang words for money', 'Name former or current Arsenal players', 'Name British slang words for arse', 'Name female singers'];
  for (const [i, prompt] of prompts.entries()) {
    await expect(host.getByTestId('host-bb-prompt')).toHaveText(prompt);
    await bidRound(show, [[B, 1], [D, 1], [A, 2]]);
    await expect(tv.getByTestId('bb-challenge-text')).toHaveText(prompt.replace('Name ', 'Name 2 '), { timeout: 8000 });
    await startChallenge(show);
    await hostBtn(host, i % 2 ? 'host-bb-fail' : 'host-bb-pass').click();
    await expect(tv.getByTestId('bb-result')).toBeVisible();
    score[A.name] += i % 2 ? -4 : 4;
    if (i < prompts.length - 1) await next(show);
  }
  await hostBtn(host, 'host-bb-next').click();
  await expect(tv.getByTestId('bb-recap')).toBeVisible();
  await settle(tv, 2200);
  await show.shot(tv, 'g08-18-recap');
  for (const p of players) expect(await hostScore(host, p.name)).toBe(score[p.name]);
  await finishRound(host);
  await expect(tv.getByTestId('next-game-title')).toHaveText('Back Chat'); // Phase 3.1: Game 09 is playable
  await expect(tv.getByTestId('transition-placeholder')).toHaveCount(0);
  await show.close();
});

test('Game 08: stale, fabricated, duplicate and wrong-category locks are refused; racing +1 keeps the displayed bid', async ({ browser }) => {
  const show = await openShow(browser);
  const { host, players, tv } = show;
  const [A, B, D] = players;
  await jumpToGame(show, GAME);
  await hostBtn(host, 'host-bb-reveal').click();
  await raiseTo(host, 3);

  const raw = (p: Page, msgs: object[]) =>
    p.evaluate(async (msgs) => {
      const token = localStorage.getItem('qb.token.player');
      const ws = new WebSocket(`ws://${location.host}/ws`);
      const got: string[] = [];
      await new Promise((r) => (ws.onopen = r));
      ws.onmessage = (e) => got.push(String(e.data));
      ws.send(JSON.stringify({ t: 'hello', token, page: 'raw' }));
      await new Promise((r) => setTimeout(r, 200));
      for (const m of msgs) ws.send(JSON.stringify(m));
      await new Promise((r) => setTimeout(r, 500));
      ws.close();
      return got;
    }, msgs);
  const lock = (id: string, bid: unknown, categoryId = 'countries-s') => ({ t: 'act', id, action: { type: 'game', action: { type: 'lock', categoryId, bid } } });

  const r1 = await raw(A.page, [lock('future', 4), lock('fab', 99), lock('str', '3'), lock('cat', 3, 'cocktails'), lock('old', 1)]);
  const nack = (id: string, text: string) => r1.some((m) => m.includes('"t":"nack"') && m.includes(`"id":"${id}"`) && m.includes(text));
  expect(nack('future', 'Invalid bid')).toBe(true);
  expect(nack('fab', 'Invalid bid')).toBe(true);
  expect(nack('str', 'Invalid bid')).toBe(true);
  expect(nack('cat', 'different category')).toBe(true);
  expect(nack('old', 'moved to 3')).toBe(true);
  await expect(host.getByTestId('host-bb-locks')).toContainText('0 of 3 locked');

  // Duplicate: the first lock wins, the second is refused; the bid never changes.
  const r2 = await raw(A.page, [lock('l1', 3), lock('l2', 3)]);
  expect(r2.some((m) => m.includes('"t":"ack"') && m.includes('"id":"l1"'))).toBe(true);
  expect(r2.some((m) => m.includes('"t":"nack"') && m.includes('"id":"l2"') && m.includes('already locked in at 3'))).toBe(true);
  await expect(A.page.getByTestId('bb-locked')).toContainText('3');

  // Race: the host's +1 lands just before B's lock for the number B was looking at (3).
  const hostToken = await host.evaluate(() => localStorage.getItem('qb.token.host'));
  await host.evaluate(async (token) => {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    await new Promise((r) => (ws.onopen = r));
    ws.send(JSON.stringify({ t: 'hello', token, page: 'race' }));
    ws.send(JSON.stringify({ t: 'act', id: 'up', action: { type: 'game', action: { type: 'raise', index: 0, from: 3 } } }));
    await new Promise((r) => setTimeout(r, 300));
    ws.close();
  }, hostToken);
  const r3 = await raw(B.page, [lock('b', 3)]);
  expect(r3.some((m) => m.includes('"t":"ack"') && m.includes('"id":"b"'))).toBe(true);
  await expect(host.getByTestId(`host-bb-lock-${B.name}`)).toContainText('🔒 3'); // not silently upgraded to 4
  await expect(host.getByTestId('host-bb-bid')).toHaveText('4');
  await lockAt(D, 4);
  await expect(tv.getByTestId('bb-ready')).toBeVisible({ timeout: 8000 });
  await expect(tv.getByTestId('bb-challenger')).toHaveText(D.name);
  await show.close();
});

test('Game 08: crash/restart mid-bidding and mid-challenge restores locks, bid and clock @webkit', async ({ browser }) => {
  test.setTimeout(240_000);
  const PORT = wport(3202);
  const DATA = wdir('data/e2e-restart-g08');
  cleanData(DATA);
  let server = spawnServer(PORT, DATA);
  await waitHealthy(PORT);
  try {
    const show = await openShow(browser, undefined, { baseURL: `http://localhost:${PORT}` });
    const { tv, host, players } = show;
    const [A, B, D] = players;
    await jumpToGame(show, GAME);
    await hostBtn(host, 'host-bb-reveal').click();
    await raiseTo(host, 2);
    await lockAt(A, 2);
    await raiseTo(host, 5);

    kill9(server);
    await expect(A.page.getByTestId('reconnecting')).toBeVisible({ timeout: 15_000 });
    server = spawnServer(PORT, DATA);
    await waitHealthy(PORT);
    for (const p of [A.page, B.page, D.page, tv, host]) await expect(p.getByTestId('reconnecting')).toBeHidden({ timeout: 20_000 });
    await expect(A.page.getByTestId('bb-locked')).toContainText('2');
    await expect(B.page.getByTestId('bb-phone-bid')).toHaveText('5');
    await expect(tv.getByTestId('bb-bidding')).toHaveAttribute('data-bid', '5');
    await expect(host.getByTestId(`host-bb-lock-${A.name}`)).toContainText('🔒 2');

    await lockAt(B, 5);
    await raiseTo(host, 6);
    await lockAt(D, 6);
    await startChallenge(show); // 18 s, after the prediction reveal
    await expect(tv.getByTestId('bb-challenge')).toBeVisible();
    kill9(server);
    await tv.waitForTimeout(1500);
    server = spawnServer(PORT, DATA);
    await waitHealthy(PORT);
    // Every device must be back before the host judges (a tap while reconnecting is refused — "try again").
    for (const p of [tv, host]) await expect(p.getByTestId('reconnecting')).toBeHidden({ timeout: 20_000 });
    await expect(tv.getByTestId('bb-challenge')).toBeVisible();
    const ms = Number(await tv.getByTestId('bb-clock').getAttribute('data-ms'));
    expect(ms).toBeLessThan(17_000); // the original deadline, not restarted
    expect(ms).toBeGreaterThan(0);
    await hostBtn(host, 'host-bb-pass').click();
    await expect(tv.getByTestId('bb-delta')).toHaveText('+12');
    expect(await hostScore(host, D.name)).toBe(12);
    await show.close();
  } finally {
    kill9(server);
  }
});

test('Game 08: phones and host at 320 px (bidding, locked, challenge) @webkit', async ({ browser }) => {
  const show = await openShow(browser, [
    { name: 'Maximiliana-Joy', colour: 'plum' },
    { name: 'W', colour: 'sunflower' },
    { name: 'Christopherson', colour: 'teal' },
  ]);
  const { host, players } = show;
  const [A, B, D] = players;
  const engine = browser.browserType().name();
  for (const p of [host, ...players.map((x) => x.page)]) await p.setViewportSize({ width: 320, height: 640 });
  await jumpToGame(show, GAME);
  await hostBtn(host, 'host-bb-reveal').click();
  await raiseTo(host, 12);
  const noSideScroll = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  for (const p of [host, A.page]) await noSideScroll(p);
  await show.shot(A.page, `g08-320-phone-bidding-${engine}`);
  await show.shot(host, `g08-320-host-bidding-${engine}`);
  await A.page.getByTestId('bb-lock').tap();
  await expect(A.page.getByTestId('bb-locked')).toContainText('12');
  await show.shot(A.page, `g08-320-phone-locked-${engine}`);
  await lockAt(B, 12);
  await raiseTo(host, 13);
  await lockAt(D, 13);
  await expect(D.page.getByTestId('bb-phone')).toHaveAttribute('data-state', 'awaiting-predictions');
  await expect(A.page.getByTestId('bb-phone')).toHaveAttribute('data-state', 'predict');
  for (const p of [A.page, B.page]) await noSideScroll(p);
  await show.shot(A.page, `g08-320-phone-predict-${engine}`);
  await startChallenge(show, [[A, 'back'], [B, 'bs']]);
  await expect(D.page.getByTestId('bb-phone')).toHaveAttribute('data-state', 'challenge');
  for (const p of [host, D.page]) await noSideScroll(p);
  await show.shot(host, `g08-320-host-challenge-${engine}`);
  await show.shot(D.page, `g08-320-phone-challenge-${engine}`);
  await show.close();
});

test('Game 08 in rehearsal: jump straight in, play a bid, and the live show is untouched', async ({ browser }) => {
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const btn = host.getByRole('button', { name: /Scores, devices/ });
  if (await btn.isVisible()) await btn.click();
  await host.getByTestId('host-enter-rehearsal').click();
  await host.getByTestId('host-enter-rehearsal-confirm').click();
  await expect(host.getByTestId('host-rehearsal-banner')).toBeVisible();
  await allSeatsReal(host);
  const names = ['Practice A', 'Practice B', 'Practice D'];
  for (const [i, p] of players.entries()) await register(p.page, ROSTER[i], names[i], ['plum', 'teal', 'sunflower'][i]);
  if (await btn.isVisible()) await btn.click();
  await host.getByTestId(`host-jump-${GAME + 1}`).click(); // by lineup id, never a hard-coded number
  await host.getByTestId('host-jump-confirm').click();
  await sealRehearsalWheel(tv, host);
  await expect(tv.getByTestId('rules-screen')).toBeVisible();
  await hostBtn(host, 'host-start-game').click();
  await hostBtn(host, 'host-bb-reveal').click();
  for (const p of players) await lockAt(p, 1);
  await expect(tv.getByTestId('bb-sd')).toBeVisible({ timeout: 8000 });
  await hostBtn(host, 'host-bb-sd-start').click();
  await hostBtn(host, 'host-bb-sd-eliminate').click();
  await hostBtn(host, 'host-bb-sd-start').click();
  await hostBtn(host, 'host-bb-sd-eliminate').click();
  await expect(tv.getByTestId('bb-result')).toBeVisible();
  // Leave rehearsal clean for later tests (a fresh rehearsal session), then back to live:
  // lobby, original identities, no Blind Bet points anywhere.
  if (await btn.isVisible()) await btn.click();
  await host.getByRole('button', { name: 'New show session…' }).click();
  await host.getByRole('button', { name: 'Yes, start a new session' }).click();
  await expect(host.getByTestId('host-seat-alise')).toContainText('not joined');
  await hostBtn(host, 'host-exit-rehearsal').click();
  await expect(tv.getByTestId('tv-all-registered')).toBeVisible();
  for (const p of players) {
    await expect(p.page.getByTestId('player-name')).toHaveText(p.name);
    expect(await hostScore(host, ['Alise', 'Keisha', 'Keira'][players.indexOf(p)])).toBe(0); // live lobby: roster names (profiles secret)
  }
  await show.close();
});
