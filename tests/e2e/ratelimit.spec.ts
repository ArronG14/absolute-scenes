import { expect, test } from './test';
import { E2E_PIN } from '../../playwright.config';
import { cleanData, kill9, spawnServer, waitHealthy, wport, wdir } from './server';

/** Brute-force protection. Uses its own server so the 60 s lockout can't affect other tests. */
const PORT = wport(3202);
const DATA = wdir('data/e2e-ratelimit');

test('host PIN is required and brute force is rate-limited', async ({ browser }) => {
  cleanData(DATA);
  const server = spawnServer(PORT, DATA);
  await waitHealthy(PORT);
  try {
    const ctx = await browser.newContext({ baseURL: `http://localhost:${PORT}` });
    const page = await ctx.newPage();
    await page.goto('/host');
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('Host PIN').fill('000000');
      await page.getByRole('button', { name: 'Open host panel' }).click();
      await expect(page.getByText(/Wrong PIN|Too many/)).toBeVisible();
    }
    await page.getByLabel('Host PIN').fill(E2E_PIN);
    await page.getByRole('button', { name: 'Open host panel' }).click();
    await expect(page.getByText('Too many attempts. Wait a minute and try again.')).toBeVisible();
    await expect(page.locator('.host-header')).toHaveCount(0);
    await ctx.close();
  } finally {
    kill9(server);
    cleanData(DATA);
  }
});
