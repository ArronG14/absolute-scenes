import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import fs from 'node:fs';
import { hostBtn, jumpToGame, openShow } from './fixtures';

/**
 * Phone-controller checks that also run on WebKit (Safari's engine): touch
 * reordering, numeric input, Game 02 voting, reconnect-by-reload and narrow
 * layouts. Automated WebKit ≠ a real iPhone; physical testing is still needed.
 */
const ooo = JSON.parse(fs.readFileSync('content/games/03-out-of-order.json', 'utf8'));

async function order(page: Page) {
  return page.locator('[data-testid^="ooo-item-"]').evaluateAll((els) =>
    els
      .map((el) => ({ id: el.getAttribute('data-testid')!.replace('ooo-item-', ''), i: Number(el.getAttribute('data-index')) }))
      .sort((a, b) => a.i - b.i)
      .map((x) => x.id),
  );
}

async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test('phone controllers: G02 vote, G03 drag + buttons, G04 numeric input, reload, 320px layouts @webkit', async ({ browser }) => {
  const show = await openShow(browser, [
    { name: 'Maximiliana-Joy', colour: 'plum' },
    { name: 'W', colour: 'sunflower' },
    { name: 'Christopherson', colour: 'teal' },
  ]);
  const { host, players } = show;
  const [A, B, D] = players;
  const engine = browser.browserType().name();

  // ---- Game 02 voting on a narrow phone
  await jumpToGame(show, 1);
  await hostBtn(host, 'host-start-question').click();
  await A.page.setViewportSize({ width: 320, height: 640 });
  await expect(A.page.getByTestId('bob-britain')).toBeEnabled();
  await A.page.getByTestId('bob-britain').tap();
  await A.page.getByTestId('bob-lock').tap();
  await noSideScroll(A.page);
  await show.shot(A.page, `mobile-${engine}-g02-320`);
  for (const p of [B, D]) {
    await p.page.getByTestId('bob-bullshit').click();
    await p.page.getByTestId('bob-lock').click();
  }
  await expect(A.page.getByTestId('player-result')).toBeVisible();

  // ---- Game 03: real pointer drag of a handle + accessible buttons, long text at 320px
  await jumpToGame(show, 2);
  await hostBtn(host, 'host-start-question').click();
  await expect(A.page.getByTestId('ooo-lock')).toBeEnabled();
  const s1 = ooo.sets[0];
  const target = s1.answer[0];
  const handle = A.page.getByTestId(`ooo-handle-${target}`);
  const top = A.page.locator('[data-testid^="ooo-item-"][data-index="0"]');
  const hb = (await handle.boundingBox())!;
  const tb = (await top.boundingBox())!;
  await A.page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await A.page.mouse.down();
  for (let k = 1; k <= 16; k++) {
    await A.page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 - ((hb.y - tb.y + 30) * k) / 16);
    await A.page.waitForTimeout(16);
  }
  await A.page.mouse.up();
  await expect.poll(async () => (await order(A.page))[0]).toBe(target);
  await noSideScroll(A.page);
  await show.shot(A.page, `mobile-${engine}-g03-320`);
  // Buttons on another phone, then reload restores the draft.
  const first = (await order(B.page))[0];
  await B.page.getByTestId(`ooo-down-${first}`).tap();
  await expect.poll(async () => (await order(B.page))[1]).toBe(first);
  const bOrder = await order(B.page);
  await B.page.waitForTimeout(500);
  await B.page.reload();
  await expect.poll(() => order(B.page)).toEqual(bOrder);
  for (const p of players) await p.page.getByTestId('ooo-lock').click();
  await expect(A.page.getByTestId('player-result')).toBeVisible();

  // ---- Game 04: numeric keypad input, separators, validation hint
  await jumpToGame(show, 3);
  await hostBtn(host, 'host-start-question').click();
  const input = A.page.getByTestId('sitd-input');
  await expect(input).toHaveAttribute('inputmode', 'numeric');
  await input.fill('1084170');
  await expect(input).toHaveValue('1,084,170');
  await input.fill('-12.5');
  await expect(A.page.getByText(/Whole numbers only/)).toBeVisible();
  await input.fill('2618');
  await noSideScroll(A.page);
  await show.shot(A.page, `mobile-${engine}-g04-320`);
  await A.page.getByTestId('sitd-lock').click();
  await expect(A.page.getByTestId('sitd-locked')).toContainText('2,618');
  await A.page.reload();
  await expect(A.page.getByTestId('sitd-locked')).toContainText('2,618');

  // ---- Game 05: frost creeps over the buzzer, then shatters on the next clue
  await jumpToGame(show, 4);
  await hostBtn(host, 'host-start-question').click();
  await expect(A.page.getByTestId('conn-phone')).toHaveAttribute('data-state', 'ready');
  await A.page.getByTestId('buzzer').dispatchEvent('pointerdown');
  await hostBtn(host, 'host-incorrect').click();
  await expect(A.page.getByTestId('phone-frost')).toBeVisible();
  await A.page.waitForTimeout(1000);
  await noSideScroll(A.page);
  await show.shot(A.page, `mobile-${engine}-g05-frozen-320`);
  await hostBtn(host, 'host-reveal-clue').click();
  await expect(A.page.getByTestId('phone-frost-shatter')).toBeVisible();
  await expect(A.page.getByTestId('conn-phone')).toHaveAttribute('data-state', 'ready');

  // ---- Game 07: rapid-fire host panel at 320 px — buttons always on screen, no scrolling needed.
  await jumpToGame(show, lineupIndex('specialist-round'));
  await host.setViewportSize({ width: 320, height: 568 });
  await host.getByTestId(`host-spec-pick-${A.name}`).click();
  await host.getByTestId('host-spec-start').click();
  for (let q = 1; q <= 4; q++) {
    await host.getByTestId(q % 2 ? 'host-spec-correct' : 'host-spec-pass').tap();
    await expect(host.getByTestId('host-question')).toContainText(`Question ${q + 1} of 30`);
  }
  await noSideScroll(host);
  for (const id of ['host-spec-correct', 'host-spec-incorrect', 'host-spec-pass', 'host-answer']) {
    const box = (await host.getByTestId(id).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(568);
  }
  await show.shot(host, `mobile-${engine}-g07-host-320`);
  await expect(A.page.getByTestId('spec-phone')).toBeVisible();
  await noSideScroll(A.page);
  await show.shot(A.page, `mobile-${engine}-g07-phone-320`);
  await show.close();
});
