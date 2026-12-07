import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { hostBtn, hostScore, jumpToGame, openShow } from './fixtures';
import { kill9, spawnServer, waitHealthy as waitUp } from './server';

/**
 * Crash recovery: the server is SIGKILLed mid-game (no graceful save) and
 * restarted. Every device must reconnect on its own and the session, scores,
 * locked answers and drafts must survive.
 */
const PORT = 3201;
const DATA = 'data/e2e-restart';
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
