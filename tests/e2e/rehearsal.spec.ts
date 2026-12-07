import { expect, test, type Page } from '@playwright/test';
import { hostBtn, hostScore, openShow } from './fixtures';

/**
 * Rehearsal mode isolation: a separate session (own join code, contestants,
 * tokens and scores) that can only be entered from the live lobby, and never
 * disturbs the live show.
 */
async function openDrawer(host: Page) {
  const btn = host.getByRole('button', { name: /Scores, devices/ });
  if (await btn.isVisible()) await btn.click();
}

test('rehearsal mode is isolated from the live show and locked once the show starts', async ({ browser }) => {
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const liveCode = await host.getByTestId('host-session-code').textContent();
  const liveQr = await tv.getByTestId('join-qr').locator('svg').getAttribute('data-qr-value');

  // Enter rehearsal from the live lobby (two-step confirmation).
  await openDrawer(host);
  await host.getByTestId('host-enter-rehearsal').click();
  await host.getByTestId('host-enter-rehearsal-confirm').click();
  await expect(host.getByTestId('host-rehearsal-banner')).toBeVisible();
  await expect(tv.getByTestId('tv-rehearsal-badge')).toBeVisible();
  const rehearsalCode = await host.getByTestId('host-session-code').textContent();
  expect(rehearsalCode).not.toBe(liveCode);
  await expect.poll(() => tv.getByTestId('join-qr').locator('svg').getAttribute('data-qr-value')).not.toBe(liveQr);
  await show.shot(tv, 'rehearsal-01-tv-lobby');

  // Live contestants' phones now see the rehearsal join screen; their live seats are untouched.
  for (const p of players) await expect(p.page.getByTestId('play-rehearsal')).toBeVisible();
  await show.shot(A.page, 'rehearsal-02-phone-join');
  const names = ['Practice A', 'Practice B', 'Practice D'];
  const colours = ['plum', 'teal', 'sunflower'];
  for (const [i, p] of players.entries()) {
    await p.page.getByTestId('join-name').fill(names[i]);
    await p.page.getByTestId(`colour-${colours[i]}`).click();
    await p.page.getByTestId('join-submit').click();
    await expect(p.page.getByTestId('player-name')).toHaveText(names[i]);
  }

  // Jump straight to Game 05 and score in rehearsal.
  await openDrawer(host);
  await host.getByTestId('host-jump-5').click();
  await host.getByTestId('host-jump-confirm').click();
  await expect(tv.getByTestId('game-intro')).toBeVisible();
  await host.getByRole('button', { name: /Start game/ }).click();
  await hostBtn(host, 'host-start-question').click();
  await expect(A.page.getByTestId('conn-phone')).toHaveAttribute('data-state', 'ready');
  await A.page.getByTestId('buzzer').dispatchEvent('pointerdown');
  await hostBtn(host, 'host-correct').click();
  expect(await hostScore(host, names[0])).toBe(10);
  await show.shot(host, 'rehearsal-03-host');

  // Back to live: lobby, original code, original identities, zero scores — no rejoining.
  await hostBtn(host, 'host-exit-rehearsal').click();
  await expect(host.getByTestId('host-rehearsal-banner')).toHaveCount(0);
  await expect(tv.getByTestId('tv-rehearsal-badge')).toHaveCount(0);
  await expect(host.getByTestId('host-session-code')).toHaveText(liveCode!);
  await expect(tv.getByTestId('join-qr').locator('svg')).toHaveAttribute('data-qr-value', liveQr!);
  for (const p of players) await expect(p.page.getByTestId('player-name')).toHaveText(p.name);
  for (const p of players) expect(await hostScore(host, p.name)).toBe(0);

  // Re-entering rehearsal resumes it (its own scores and identities).
  await openDrawer(host);
  await host.getByTestId('host-enter-rehearsal').click();
  await host.getByTestId('host-enter-rehearsal-confirm').click();
  await expect(A.page.getByTestId('player-name')).toHaveText(names[0]);
  expect(await hostScore(host, names[0])).toBe(10);
  await hostBtn(host, 'host-exit-rehearsal').click();
  await expect(A.page.getByTestId('player-name')).toHaveText(A.name);

  // Jumping between games is not available on the live show.
  await openDrawer(host);
  await expect(host.getByTestId('host-rehearsal')).toHaveCount(0);

  // Once the live show starts, rehearsal is locked (UI and server).
  await host.getByRole('button', { name: /Play main trailer/ }).click();
  await expect(tv.getByTestId('trailer-placeholder')).toBeVisible();
  await openDrawer(host);
  await expect(host.getByTestId('host-rehearsal-locked')).toBeVisible();
  await expect(host.getByTestId('host-enter-rehearsal')).toHaveCount(0);
  const token = await host.evaluate(() => localStorage.getItem('qb.token.host'));
  const replies = await host.evaluate(async (token) => {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    const got: string[] = [];
    await new Promise((r) => (ws.onopen = r));
    ws.onmessage = (e) => got.push(String(e.data));
    ws.send(JSON.stringify({ t: 'hello', token, page: 'attack' }));
    ws.send(JSON.stringify({ t: 'act', id: 'r1', action: { type: 'show.enterRehearsal' } }));
    await new Promise((r) => setTimeout(r, 500));
    ws.close();
    return got;
  }, token);
  expect(replies.some((m) => m.includes('"id":"r1"') && m.includes('locked once the live show has started'))).toBe(true);
  await expect(tv.getByTestId('tv-rehearsal-badge')).toHaveCount(0);
  for (const p of [A, B, D]) await expect(p.page.getByTestId('player-name')).toHaveText(p.name);
  await show.close();
});
