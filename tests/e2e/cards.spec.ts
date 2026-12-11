import { expect, test, type Page } from './test';
import { SCREEN_DIR, SHOTS, clearTv, openForfeits, hostAct, hostBtn, openShow, primary, runCeremony, settle } from './fixtures';

/**
 * The Host's Disciplinary Powers: the opening explainer after the House Rules, then a yellow and a red card from
 * the iPad → TV takeover at a safe moment → the offender chooses on their phone → toast + shots owed.
 */
test('Disciplinary cards: opening explainer, yellow and red takeovers, phone penalty choice @webkit', async ({ browser, browserName }) => {
  const show = await openShow(browser, [
    { name: 'Lisey', colour: 'tomato' },
    { name: 'K-Dawg', colour: 'cobalt' },
    { name: 'Kiki', colour: 'mint' },
  ]);
  const { tv, host, players } = show;
  const shot = async (p: Page, n: string) => {
    if (SHOTS) await p.screenshot({ path: `${SCREEN_DIR}/cards-${browserName}-${n}.png` });
  };

  // ---- The opening: House Rules → LEFT HAND ONLY → the Host's Disciplinary Powers → (skip the wheel) → Game 1
  await hostBtn(host, 'host-seats').waitFor();
  await primary(host, /Start the show/);
  await hostBtn(host, 'host-skip-trailer').click();
  await runCeremony(show, { fast: true });
  await primary(host, /Headmaster Rule/);
  await primary(host, /House Rules/);
  await hostBtn(host, 'host-first-rule').click();
  await hostAct(show, 'dismissFront');
  await hostBtn(host, 'host-disciplinary-powers').click();
  const intro = tv.getByTestId('ov-cards-intro');
  await expect(intro).toBeVisible();
  await expect(tv.getByTestId('ov-cards-not-shield')).toBeVisible();
  await settle(tv, 3500);
  await shot(tv, '01-intro-not-a-shield');
  await expect(intro).toHaveAttribute('data-beat', 'yellow', { timeout: 12_000 });
  await settle(tv, 2000);
  await shot(tv, '02-intro-yellow');
  await expect(intro).toHaveAttribute('data-beat', 'final', { timeout: 12_000 });
  await settle(tv, 1500);
  await shot(tv, '03-intro-final');
  await expect(tv.getByTestId('ov-cards-final')).toContainText('decision is final');
  // Held at the Host's pace (no practice exercise). Production acceptance, 10 Dec: no "clear the TV" back to the
  // House Rules screen — the main button is the Wheel of Chaos, and moving on takes the explainer off the TV.
  await expect(hostBtn(host, 'host-overlay-continue')).toHaveCount(0);
  await expect(host.getByTestId('host-wheel')).toBeVisible();
  await hostBtn(host, 'host-wheel-skip').click();
  await expect(intro).toHaveCount(0);
  await primary(host, /Game 1/);
  await hostBtn(host, 'host-show-demo').click();
  await hostBtn(host, 'host-demo-skip').click();
  await hostBtn(host, 'host-start-game').click();
  await expect(tv.getByTestId('stage-intro')).toBeVisible();

  // ---- A yellow card from the iPad (Chaos drawer, next to the points)
  const open = async () => {
    if (!(await host.getByTestId('host-cards').isVisible())) await host.getByTestId('host-fab-chaos').click();
    await host.getByTestId('host-cards').scrollIntoViewIfNeeded();
  };
  await open();
  await host.getByTestId('host-card-yellow').click();
  await host.getByTestId('host-card-to-K-Dawg').click();
  await host.getByTestId('host-card-reason').fill('Questioning the Supreme Authority');
  await shot(host, '04-ipad-card-control');
  await host.getByTestId('host-card-issue').click();
  const ov = tv.getByTestId('ov-card');
  await expect(ov).toHaveAttribute('data-card', 'yellow');
  await expect(tv.getByTestId('ov-card-reason')).toHaveText('Questioning the Supreme Authority');
  await expect(tv.getByTestId('ov-card-name')).toContainText('K-Dawg');
  await settle(tv, 2200);
  await shot(tv, '05-tv-yellow-card');
  const kdawg = players[1].page;
  await expect(kdawg.getByTestId('card-penalty')).toHaveAttribute('data-card', 'yellow');
  await expect(players[0].page.getByTestId('card-penalty')).toHaveCount(0); // only the offender chooses
  await shot(kdawg, '06-phone-yellow-choice');
  await kdawg.getByTestId('card-choose-points').click();
  await expect(kdawg.getByTestId('card-chosen')).toContainText('−5 points');
  await expect(tv.getByTestId('tv-card-penalty-toast')).toBeVisible({ timeout: 10_000 });
  await clearTv(host); // the card holds until the Host clears it (10 Dec)

  // ---- A red card: the mixed option → 1 shot owed + −5
  await open();
  await host.getByTestId('host-card-red').click();
  await host.getByTestId('host-card-to-Kiki').click();
  await host.getByTestId('host-card-issue').click();
  await expect(ov).toHaveAttribute('data-card', 'red', { timeout: 10_000 });
  await expect(tv.getByTestId('ov-card-reason')).toHaveText('No explanation required.'); // no reason given → the default
  await settle(tv, 2500);
  await shot(tv, '07-tv-red-card');
  const kiki = players[2].page;
  await expect(kiki.getByTestId('card-penalty')).toHaveAttribute('data-card', 'red');
  await expect(kiki.locator('[data-testid^="card-choose-"]')).toHaveCount(3);
  await shot(kiki, '08-phone-red-choice');
  await kiki.getByTestId('card-choose-mixed').click();
  await expect(kiki.getByTestId('card-chosen')).toContainText('1 shot and −5 points');
  await clearTv(host);
  // The shot is in the ONE Forfeits section at the top of the desk (10 Dec).
  if (await host.getByTestId('host-chaos-close').isVisible()) await host.getByTestId('host-chaos-close').click();
  await openForfeits(host);
  await host.getByTestId('host-ff-toggle-Kiki').click();
  await expect(host.getByTestId('host-owed-Kiki')).toContainText('Red card');
  await open();
  await expect(host.getByTestId('host-card-row-Kiki')).toHaveAttribute('data-status', 'chosen');
  await shot(host, '09-ipad-after-cards');
  await show.close();
});
