import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { hostBtn, hostScore, jumpToGame, openShow } from './fixtures';

/** Game 03 — Out of Order across five independent browser sessions. */
const ooo = JSON.parse(fs.readFileSync('content/games/03-out-of-order.json', 'utf8'));
type Set = { id: string; events: { id: string }[]; answer: string[] };
const sets: Set[] = ooo.sets;
const display = (s: Set) => s.events.map((e) => e.id);
function score(order: string[], answer: string[]) {
  const c = answer.filter((id, i) => order[i] === id).length;
  return c + (c === 5 ? 5 : c === 3 ? 1 : 0);
}

async function currentOrder(page: Page): Promise<string[]> {
  return page.locator('[data-testid^="ooo-item-"]').evaluateAll((els) =>
    els
      .map((el) => ({ id: el.getAttribute('data-testid')!.replace('ooo-item-', ''), i: Number(el.getAttribute('data-index')) }))
      .sort((a, b) => a.i - b.i)
      .map((x) => x.id),
  );
}

/** Accessible fallback: arrange with the ▲ buttons. */
async function arrangeWithButtons(page: Page, target: string[]) {
  for (let i = 0; i < target.length; i++) {
    let j = (await currentOrder(page)).indexOf(target[i]);
    while (j > i) {
      await page.getByTestId(`ooo-up-${target[i]}`).click();
      await expect.poll(() => currentOrder(page).then((o) => o.indexOf(target[i]))).toBe(j - 1);
      j--;
    }
  }
}

/** Drag a card by its handle with real pointer movement (as a finger would). */
async function dragToTop(page: Page, id: string) {
  const handle = page.getByTestId(`ooo-handle-${id}`);
  const first = page.locator('[data-testid^="ooo-item-"][data-index="0"]');
  const hb = (await handle.boundingBox())!;
  const fb = (await first.boundingBox())!;
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  const steps = 14;
  for (let k = 1; k <= steps; k++) {
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 - ((hb.y - fb.y + 30) * k) / steps);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

test('Game 03: five sets, drag/buttons reorder, timeout, automatic chronological reveal, perfect timelines', async ({ browser }) => {
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const pts = { [A.name]: 0, [B.name]: 0, [D.name]: 0 };

  await jumpToGame(show, 2, false);
  await expect(tv.getByTestId('game-intro')).toBeVisible();
  await tv.waitForTimeout(900);
  await show.shot(tv, 'g03-01-intro');
  await host.getByRole('button', { name: /Start game/ }).click();
  await expect(tv.getByTestId('ooo-ready')).toBeVisible();
  await show.shot(tv, 'g03-02-ready');

  // ---- Set 1
  const s1 = sets[0];
  await hostBtn(host, 'host-start-question').click();
  await expect(tv.getByTestId(`ooo-card-${s1.events[0].id}`)).toBeVisible();
  expect(await currentOrder(A.page)).toEqual(display(s1)); // same initial order as the TV
  await expect(A.page.getByTestId('ooo-lock')).toBeEnabled(); // countdown + interaction start together
  await expect(tv.locator('[data-testid^="ooo-date-"]')).toHaveCount(0); // no dates before reveal
  for (const p of players) expect(p.frames.join('')).not.toContain('19 Nov');

  // A: accessible buttons → perfect. B: real drag of the earliest card to the top.
  await arrangeWithButtons(A.page, s1.answer);
  await A.page.getByTestId('ooo-lock').click();
  await dragToTop(B.page, s1.answer[0]);
  await expect.poll(() => currentOrder(B.page).then((o) => o[0])).toBe(s1.answer[0]);
  const bOrder = await currentOrder(B.page);
  await show.shot(B.page, 'g03-03-phone-dragged');
  await B.page.getByTestId('ooo-lock').click();
  // D moves one card, refreshes mid-set (draft restored), then times out.
  await D.page.getByTestId(`ooo-down-${display(s1)[0]}`).click();
  const dOrder = await currentOrder(D.page);
  await D.page.waitForTimeout(500);
  await D.page.reload();
  await expect.poll(() => currentOrder(D.page)).toEqual(dOrder);
  await show.shot(tv, 'g03-04-arranging');
  await show.shot(A.page, 'g03-04-phone-locked');
  // Timeout → automatic reveal with D's latest acknowledged draft.
  await expect(tv.locator('[data-testid^="ooo-date-"]')).toHaveCount(5, { timeout: 15_000 });
  const revealStart = Date.now();
  const at = (ms: number) => tv.waitForTimeout(Math.max(0, ms - (Date.now() - revealStart)));
  await at(1500);
  await show.shot(tv, 'g03-05-cards-travelling');
  await at(4200);
  await show.shot(tv, 'g03-05b-dates-stamping');
  for (const [i, id] of s1.answer.entries()) await expect(tv.getByTestId(`ooo-card-${id}`)).toHaveAttribute('data-slot', String(i));
  await expect(host.getByTestId(`host-sub-${D.name}`)).toContainText('auto-submitted');
  await expect(tv.getByTestId(`ooo-perfect-${A.name}`)).toBeVisible({ timeout: 10_000 });
  await at(7000);
  await show.shot(tv, 'g03-06-perfect');
  pts[A.name] += 10;
  pts[B.name] += score(bOrder, s1.answer);
  pts[D.name] += score(dOrder, s1.answer);
  await at(9800);
  await show.shot(tv, 'g03-07-results');
  await expect(A.page.getByTestId('player-result')).toHaveAttribute('data-correct', '5');
  await show.shot(B.page, 'g03-07-phone-result');
  // Reconnect during results: no replayed points.
  await tv.reload();
  await expect(tv.locator('[data-testid^="ooo-date-"]')).toHaveCount(5);
  expect(await hostScore(host, A.name)).toBe(pts[A.name]);
  expect(await hostScore(host, B.name)).toBe(pts[B.name]);
  expect(await hostScore(host, D.name)).toBe(pts[D.name]);

  // ---- Set 2: two simultaneous perfect timelines.
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  const s2 = sets[1];
  await expect(A.page.getByTestId('ooo-lock')).toBeEnabled();
  await arrangeWithButtons(A.page, s2.answer);
  await arrangeWithButtons(B.page, s2.answer);
  await A.page.getByTestId('ooo-lock').click();
  await B.page.getByTestId('ooo-lock').click();
  await D.page.getByTestId('ooo-lock').click(); // untouched initial order, locked explicitly
  await expect(tv.getByTestId(`ooo-perfect-${A.name}`)).toBeVisible({ timeout: 10_000 });
  await expect(tv.getByTestId(`ooo-perfect-${B.name}`)).toBeVisible();
  await tv.waitForTimeout(6800);
  await show.shot(tv, 'g03-08-double-perfect');
  pts[A.name] += 10;
  pts[B.name] += 10;
  pts[D.name] += score(display(s2), s2.answer);

  // ---- Sets 3–5: everyone locks the initial order.
  for (let i = 2; i < 5; i++) {
    await hostBtn(host, 'host-next').click();
    await expect(tv.getByTestId('ooo-set-number')).toContainText(`${i + 1}/5`);
    await hostBtn(host, 'host-start-question').click();
    await expect(A.page.getByTestId('ooo-lock')).toBeEnabled();
    for (const p of players) await p.page.getByTestId('ooo-lock').click();
    await expect(tv.locator('[data-testid^="ooo-date-"]')).toHaveCount(5);
    for (const p of players) pts[p.name] += score(display(sets[i]), sets[i].answer);
  }
  await hostBtn(host, 'host-next').click();
  await expect(tv.getByTestId('game-complete')).toBeVisible();
  for (const p of players) expect(await hostScore(host, p.name)).toBe(pts[p.name]);
  await hostBtn(host, 'host-finish-game').click();
  await expect(tv.getByTestId('next-game-title')).toHaveText('A Shot in the Dark');
  await show.close();
});
