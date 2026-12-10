import { expect, test } from './test';
import { lineupIndex } from '../../src/config/show';
import fs from 'node:fs';
import { hostBtn, hostScore, jumpToGame, openShow } from './fixtures';
import { kill9, spawnServer, waitHealthy as waitUp, wport, wdir } from './server';

/**
 * Crash recovery: the server is SIGKILLed mid-game (no graceful save) and
 * restarted. Every device must reconnect on its own and the session, scores,
 * locked answers and drafts must survive.
 */
const PORT = wport(3201);
const DATA = wdir('data/e2e-restart');
const base = `http://localhost:${PORT}`;

const startServer = () => spawnServer(PORT, DATA);
const waitHealthy = () => waitUp(PORT);

test('server killed mid-question and restarted: session, scores, locked guesses and drafts recover @webkit', async ({ browser }) => {
  test.setTimeout(240_000);
  fs.rmSync(DATA, { recursive: true, force: true });
  let server = startServer();
  await waitHealthy();
  try {
    const show = await openShow(browser, undefined, { baseURL: base });
    const { tv, host, players } = show;
    const [A, B, D] = players;

    // Score some points in Game 02 first.
    await jumpToGame(show, 1);
    await hostBtn(host, 'host-start-question').click();
    await expect(A.page.getByTestId('bob-britain')).toBeEnabled();
    for (const p of players) {
      await p.page.getByTestId('bob-britain').click();
      await p.page.getByTestId('bob-lock').click();
    }
    await expect(tv.getByTestId('bob-stamp')).toBeVisible();
    const before = await hostScore(host, A.name);
    expect(before).toBeGreaterThan(0);

    // Game 04, mid-question: A locked, B has a draft, D nothing.
    await jumpToGame(show, 3);
    await hostBtn(host, 'host-start-question').click();
    await A.page.getByTestId('sitd-input').fill('2617');
    await A.page.getByTestId('sitd-lock').click();
    await B.page.getByTestId('sitd-input').fill('2600');
    await B.page.waitForTimeout(600); // draft acknowledged + persisted

    kill9(server);
    for (const p of [A.page, B.page, tv]) await expect(p.getByTestId('reconnecting')).toBeVisible({ timeout: 15_000 });
    await show.shot(A.page, 'restart-01-phone-reconnecting');
    server = startServer();
    await waitHealthy();

    // Everyone reconnects by themselves (no reloads).
    for (const p of [A.page, B.page, D.page, tv, host]) await expect(p.getByTestId('reconnecting')).toBeHidden({ timeout: 20_000 });
    await expect(A.page.getByTestId('player-name')).toHaveText(A.name);
    // The 8s deadline passed while the server was down → closed on restart with B's draft.
    await expect(tv.getByTestId('sitd-stage')).toHaveAttribute('data-phase', 'guesses', { timeout: 15_000 });
    await expect(tv.getByTestId(`sitd-guess-${A.name}`)).toHaveText('2,617');
    await expect(tv.getByTestId(`sitd-guess-${B.name}`)).toHaveText('2,600');
    await expect(tv.getByTestId(`sitd-card-${D.name}`)).toContainText('NO GUESS');
    expect(await hostScore(host, A.name)).toBe(before);
    await hostBtn(host, 'host-reveal').click();
    await expect(tv.getByTestId(`sitd-total-${A.name}`)).toHaveText('+23');
    expect(await hostScore(host, A.name)).toBe(before + 23);
    await show.close();
  } finally {
    kill9(server);
    fs.rmSync(DATA, { recursive: true, force: true });
  }
});

test('server killed while a contestant is frozen: freeze, buzz lock and scores survive @webkit', async ({ browser }) => {
  test.setTimeout(240_000);
  fs.rmSync(DATA, { recursive: true, force: true });
  let server = startServer();
  await waitHealthy();
  try {
    const show = await openShow(browser, undefined, { baseURL: base });
    const { tv, host, players } = show;
    const [A, B] = players;
    const phone = (p: typeof A) => p.page.getByTestId('conn-phone');
    await jumpToGame(show, 4);
    await hostBtn(host, 'host-start-question').click();
    await expect(phone(A)).toHaveAttribute('data-state', 'ready');
    await A.page.getByTestId('buzzer').dispatchEvent('pointerdown');
    await hostBtn(host, 'host-incorrect').click();
    await expect(phone(A)).toHaveAttribute('data-state', 'frozen-clue');

    kill9(server);
    await expect(A.page.getByTestId('reconnecting')).toBeVisible({ timeout: 15_000 });
    server = startServer();
    await waitHealthy();
    for (const p of [A.page, B.page, tv, host]) await expect(p.getByTestId('reconnecting')).toBeHidden({ timeout: 20_000 });

    // Still frozen until clue 2; others still waiting for the host to reopen.
    await expect(phone(A)).toHaveAttribute('data-state', 'frozen-clue');
    await expect(tv.getByTestId(`frost-${A.name}`)).toBeVisible();
    await expect(phone(B)).toHaveAttribute('data-state', 'reopen');
    await hostBtn(host, 'host-reopen').click();
    await expect(phone(B)).toHaveAttribute('data-state', 'ready');
    await expect(phone(A)).toHaveAttribute('data-state', 'frozen-clue');
    await hostBtn(host, 'host-reveal-clue').click();
    await expect(phone(A)).toHaveAttribute('data-state', 'ready');
    await A.page.getByTestId('buzzer').dispatchEvent('pointerdown');
    await hostBtn(host, 'host-correct').click();
    expect(await hostScore(host, A.name)).toBe(7); // clue 2 = 7 (amended)
    await show.close();
  } finally {
    kill9(server);
    fs.rmSync(DATA, { recursive: true, force: true });
  }
});

test('server killed mid Specialist turn: clock keeps its deadline, question and counters restored @webkit', async ({ browser }) => {
  test.setTimeout(240_000);
  fs.rmSync(DATA, { recursive: true, force: true });
  let server = startServer();
  await waitHealthy();
  try {
    const show = await openShow(browser, undefined, { baseURL: base });
    const { tv, host, players } = show;
    const [A] = players;
    await jumpToGame(show, lineupIndex('specialist-round'));
    await host.getByTestId(`host-spec-pick-${A.name}`).click();
    await host.getByTestId('host-spec-start').click();
    await host.getByTestId('host-spec-correct').click();
    await expect(host.getByTestId('host-question')).toContainText('Question 2 of 30');
    await host.getByTestId('host-spec-pass').click();
    await expect(host.getByTestId('host-question')).toContainText('Question 3 of 30');
    const before = Number(await tv.getByTestId('spec-clock').getAttribute('data-ms'));

    kill9(server);
    await expect(host.getByTestId('reconnecting')).toBeVisible({ timeout: 15_000 });
    server = startServer();
    await waitHealthy();
    for (const p of [host, tv, A.page]) await expect(p.getByTestId('reconnecting')).toBeHidden({ timeout: 20_000 });
    await expect(host.getByTestId('host-question')).toContainText('Question 3 of 30');
    await expect(tv.getByTestId('spec-count-correct')).toHaveAttribute('data-count', '1');
    expect(Number(await tv.getByTestId('spec-clock').getAttribute('data-ms'))).toBeLessThan(before); // never restarted
    await host.getByTestId('host-spec-correct').click();
    await expect(tv.getByTestId('spec-count-correct')).toHaveAttribute('data-count', '2');
    expect(await hostScore(host, A.name)).toBe(10); // 2 correct × 5 (amended)
    await show.close();
  } finally {
    kill9(server);
    fs.rmSync(DATA, { recursive: true, force: true });
  }
});
