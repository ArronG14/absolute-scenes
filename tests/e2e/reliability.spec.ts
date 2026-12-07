import { expect, test, type Page } from '@playwright/test';
import { E2E_PIN, E2E_PORT } from '../../playwright.config';
import { hostBtn, hostScore, next, openShow, PHONE_VIEWPORT, startGame01 } from './fixtures';

/** Sends raw protocol messages from a page, as a malicious/modified client could. */
async function rawSocket(page: Page, token: string | null, action: unknown): Promise<string[]> {
  return page.evaluate(
    async ({ token, action }) => {
      const ws = new WebSocket(`ws://${location.host}/ws`);
      const got: string[] = [];
      await new Promise((r) => (ws.onopen = r));
      ws.onmessage = (e) => got.push(String(e.data));
      ws.send(JSON.stringify({ t: 'hello', token, page: 'attack' }));
      ws.send(JSON.stringify({ t: 'act', id: 'x1', action }));
      await new Promise((r) => setTimeout(r, 500));
      ws.close();
      return got;
    },
    { token, action },
  );
}

test('authorisation: contestants and guests cannot perform host actions', async ({ browser }) => {
  const show = await openShow(browser);
  const [A] = show.players;
  const token = await A.page.evaluate(() => localStorage.getItem('qb.token.player'));
  expect(token).toBeTruthy();
  const asPlayer = await rawSocket(A.page, token, { type: 'show.startTrailer' });
  expect(asPlayer.some((m) => m.includes('"t":"nack"') && m.includes('Not allowed'))).toBe(true);
  const asGuest = await rawSocket(A.page, null, { type: 'show.startTrailer' });
  expect(asGuest.some((m) => m.includes('"t":"nack"'))).toBe(true);
  // Contestant can't fake another contestant's buzz/judgement either.
  const judge = await rawSocket(A.page, token, { type: 'game', action: { type: 'judge', correct: true, qid: 'fff-1' } });
  expect(judge.some((m) => m.includes('"t":"nack"'))).toBe(true);
  await expect(show.host.getByRole('button', { name: /Play main trailer/ })).toBeVisible(); // still in lobby
  await show.close();
});

test('privacy: answers and private submissions never reach contestant or TV devices before reveal', async ({ browser }) => {
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B] = players;
  const tvFrames: string[] = [];
  tv.on('websocket', (ws) => ws.on('framereceived', (f) => tvFrames.push(String(f.payload))));
  await tv.reload();
  await startGame01(show);
  await next(show);

  // FFF: the answer ("Mars") is not sent to contestants or the TV before judgement,
  // and contestants never receive the question text at all before it's judged.
  await hostBtn(host, 'host-start-question').click();
  await expect(A.page.getByTestId('buzzer')).toHaveAttribute('data-state', 'active');
  await A.page.getByTestId('buzzer').dispatchEvent('pointerdown');
  await expect(hostBtn(host, 'host-correct')).toBeVisible();
  for (const p of players) {
    expect(p.frames.join('')).not.toContain('Mars');
    expect(p.frames.join('')).not.toContain('Red Planet');
  }
  expect(tvFrames.join('')).not.toContain('Mars');
  await hostBtn(host, 'host-correct').click();
  await expect(tv.getByTestId('answer-banner')).toContainText('Mars');

  // Skip to the typed stage.
  await next(show);
  for (let i = 0; i < 4; i++) {
    await hostBtn(host, 'host-start-question').click();
    await hostBtn(host, 'host-reveal-answer').click();
    await next(show);
  }
  await next(show); // typed stage intro → Q6
  await hostBtn(host, 'host-start-question').click();
  await A.page.getByTestId('typed-input').fill('Zebracorn');
  await A.page.getByTestId('typed-lock').click();
  await expect(host.getByTestId(`host-sub-${A.name}`)).toContainText('Zebracorn');
  await B.page.getByTestId('typed-input').fill('Secretdraft');
  await B.page.waitForTimeout(600); // draft synced to server
  expect(B.frames.join('')).not.toContain('Zebracorn');
  expect(tvFrames.join('')).not.toContain('Zebracorn');
  expect(A.frames.join('')).not.toContain('Secretdraft');
  expect(tvFrames.join('')).not.toContain('Canberra');
  expect(A.frames.join('')).not.toContain('Canberra');
  // Drafts are not shown even to the host – only locked answers.
  await expect(host.getByTestId(`host-sub-${B.name}`)).not.toContainText('Secretdraft');
  await show.close();
});

test('reconnection: reload and network loss restore identity, drafts and locked answers', async ({ browser }) => {
  const show = await openShow(browser);
  const { host, players } = show;
  const [A, B, D] = players;
  await startGame01(show);
  await next(show);

  // Network drop during FFF: the phone recovers on its own and sees the live buzzer.
  await B.ctx.setOffline(true);
  await expect(B.page.getByTestId('reconnecting')).toBeVisible({ timeout: 15_000 });
  await hostBtn(host, 'host-start-question').click();
  await B.ctx.setOffline(false);
  await expect(B.page.getByTestId('reconnecting')).toBeHidden({ timeout: 15_000 });
  await expect(B.page.getByTestId('buzzer')).toHaveAttribute('data-state', 'active');
  await expect(B.page.getByTestId('player-name')).toHaveText(B.name);
  await B.page.getByTestId('buzzer').dispatchEvent('pointerdown');
  await hostBtn(host, 'host-correct').click();
  await next(show);

  for (let i = 0; i < 4; i++) {
    await hostBtn(host, 'host-start-question').click();
    await hostBtn(host, 'host-reveal-answer').click();
    await next(show);
  }
  await next(show); // → typed Q6

  await hostBtn(host, 'host-start-question').click();
  await D.page.getByTestId('typed-input').fill('Restored text');
  await D.page.waitForTimeout(600);
  await D.page.reload(); // phone refresh / browser killed
  await expect(D.page.getByTestId('player-name')).toHaveText(D.name);
  await expect(D.page.getByTestId('typed-input')).toHaveValue('Restored text');
  await A.page.getByTestId('typed-input').fill('Locked answer');
  await A.page.getByTestId('typed-lock').click();
  await A.page.reload();
  await expect(A.page.getByTestId('typed-locked')).toContainText('Locked answer');

  // Host phone reload keeps control (gameplay doesn't depend on the host staying connected).
  await host.reload();
  await expect(host.getByTestId(`host-sub-${A.name}`)).toContainText('Locked answer');
  expect(await hostScore(host, B.name)).toBe(10);
  await show.close();
});

test('seat release: a contestant who loses their phone rejoins from a new device with points kept', async ({ browser }) => {
  const show = await openShow(browser);
  const { host, players } = show;
  const [A, B] = players;
  await startGame01(show);
  await next(show);
  await hostBtn(host, 'host-start-question').click();
  await B.page.getByTestId('buzzer').dispatchEvent('pointerdown');
  await hostBtn(host, 'host-correct').click();

  await host.getByRole('button', { name: /Scores, devices/ }).click();
  await host.getByRole('button', { name: `Release ${B.name}'s seat` }).click();
  const newCtx = await browser.newContext({ viewport: PHONE_VIEWPORT, isMobile: true, hasTouch: true });
  const newPhone = await newCtx.newPage();
  await newPhone.goto('/play');
  await newPhone.getByRole('button', { name: `I'm ${B.name}` }).click();
  await expect(newPhone.getByTestId('player-name')).toHaveText(B.name);
  // Old device is demoted to guest.
  await expect(B.page.getByTestId('player-name')).toHaveCount(0);
  await expect(host.getByTestId(`score-${B.name}`)).toHaveText('10');
  await expect(A.page.getByTestId('player-name')).toHaveText(A.name);
  await newCtx.close();
  await show.close();
});

test('QR join URL is reachable on the laptop LAN address, not just localhost', async ({ browser, request }) => {
  const show = await openShow(browser);
  const url = await show.tv.getByTestId('join-qr').locator('svg').getAttribute('data-qr-value');
  const lan = new URL(url!);
  expect(lan.hostname).not.toMatch(/^(localhost|127\.)/);
  const res = await request.get(`http://${lan.hostname}:${E2E_PORT}/api/health`);
  expect(res.ok()).toBe(true);
  const page = await browser.newPage();
  await page.goto(url!);
  await expect(page.getByTestId('join-name')).toHaveCount(0); // seats full → but page loads
  await expect(page.getByText('All seats taken')).toBeVisible();
  await page.close();
  await show.close();
});

test('layout: TV scales to any 16:9 screen; phones never scroll sideways', async ({ browser }) => {
  const show = await openShow(browser, [
    { name: 'Maximiliana-Joy', colour: 'plum' },
    { name: 'W', colour: 'sunflower' },
    { name: 'Christopherson', colour: 'teal' },
  ]);
  for (const vp of [
    { width: 1280, height: 720 },
    { width: 3840, height: 2160 },
    { width: 1440, height: 900 },
  ]) {
    await show.tv.setViewportSize(vp);
    const stage = show.tv.getByTestId('tv-stage');
    // Fills the screen along one axis, never overflows the other (letterboxed).
    await expect
      .poll(async () => {
        const box = (await stage.boundingBox())!;
        const fits = box.width <= vp.width + 1 && box.height <= vp.height + 1;
        return fits && Math.max(box.width / vp.width, box.height / vp.height) > 0.99;
      })
      .toBe(true);
  }
  await show.tv.setViewportSize({ width: 1920, height: 1080 });
  await startGame01(show);
  await show.shot(show.tv, 'layout-tv-long-names-intro');
  for (const p of [...show.players.map((x) => x.page), show.host]) {
    await p.setViewportSize({ width: 320, height: 568 });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
  await show.shot(show.host, 'layout-host-320');
  await show.shot(show.players[0].page, 'layout-phone-320');
  await show.close();
});


test('rehearsal: host jumps straight to a game from the drawer, keeping contestants; optional score reset', async ({ browser }) => {
  const show = await openShow(browser);
  const { tv, host, players } = show;
  await startGame01(show);
  await next(show);
  await hostBtn(host, 'host-start-question').click();
  await players[0].page.getByTestId('buzzer').dispatchEvent('pointerdown');
  await hostBtn(host, 'host-correct').click();
  expect(await hostScore(host, players[0].name)).toBe(10);

  await host.getByRole('button', { name: /Scores, devices/ }).click();
  await host.getByTestId('host-jump-3').click();
  await expect(host.getByTestId('host-rehearsal')).toContainText('will be abandoned');
  await host.getByTestId('host-jump-confirm').click();
  await expect(tv.getByTestId('game-intro-title')).toBeVisible();
  await expect(tv.getByTestId('game-intro')).toContainText('Out');
  await show.shot(host, 'rehearsal-host-drawer');
  await host.getByRole('button', { name: /Start game/ }).click();
  await expect(tv.getByTestId('ooo-ready')).toBeVisible();
  for (const p of players) await expect(p.page.getByTestId('player-name')).toHaveText(p.name);
  expect(await hostScore(host, players[0].name)).toBe(10); // scores kept by default

  await host.getByRole('button', { name: /Scores, devices/ }).click();
  await host.getByTestId('host-jump-4').click();
  await host.getByTestId('host-jump-reset').check();
  await host.getByTestId('host-jump-confirm').click();
  await expect(tv.getByTestId('game-intro')).toBeVisible();
  expect(await hostScore(host, players[0].name)).toBe(0);
  await show.close();
});
