import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, hostAct, openShow, primary, runCeremony, type Show } from './fixtures';

/**
 * Phase 3 — The Chaos Expansion, end to end with a TV, an iPad host and three
 * phones: the Wheel of Chaos before Game 1 (private spins, first-power
 * tutorials), a guilty report (forfeit + reactions), a not-guilty report
 * (Contempt of Quiz), the Headmaster's Bounty (wanted poster, first-time
 * tutorial, corner banner, successful claim), Partners in Crime and Silence
 * (announcements + TV banners), the phone inventory and the host's verdict
 * desk. Screenshots: test-screens/p3-*.png.
 */
test.use({ actionTimeout: 15_000 });

test('Phase 3: wheel, reports and verdicts, bounty, powers and banners @webkit', async ({ browser, browserName }) => {
  test.setTimeout(420_000);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const show: Show = await openShow(browser, [
    { name: 'Lisey', colour: 'bubblegum' },
    { name: 'K-Dawg', colour: 'teal' },
    { name: 'Kiki', colour: 'tangerine' },
  ]);
  const { tv, players } = show;
  const [A, B, D] = players;
  const shot = (p: Page, n: string) => show.shot(p, `p3-${browserName}-${n}`);
  const padCtx = await browser.newContext({ viewport: { width: 1133, height: 744 }, hasTouch: true });
  show.contexts.push(padCtx);
  const pad = await padCtx.newPage();
  await pad.goto('/host');
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.getByTestId('host-desk')).toBeVisible();

  // ---- Opening (fast) → Headmaster → Act I → Game 1 title/demo → House Rules (reporting explained) → LEFT HAND ONLY
  await primary(pad, /Start the show/);
  await pad.getByTestId('host-skip-trailer').click();
  await runCeremony({ ...show, host: pad }, { fast: true });
  await primary(pad, /Headmaster/);
  await primary(pad, /Act One/);
  await primary(pad, /Game 1/);
  await pad.getByTestId('host-show-demo').click();
  await pad.getByTestId('host-demo-skip').click();
  await expect(tv.getByTestId('tv-house-rules-intro')).toContainText('Snitch');
  await tv.waitForTimeout(1800);
  await shot(tv, '01-tv-house-rules-reporting');
  await pad.getByTestId('host-first-rule').click();
  await hostAct({ ...show, host: pad }, 'dismissFront');

  // ---- The Wheel of Chaos (first wheel explains itself)
  await primary(pad, /Wheel of Chaos/);
  await expect(tv.getByTestId('tv-wheel')).toHaveAttribute('data-stage', 'intro');
  await expect(tv.locator('[data-testid="tv-wheel-explainer"][data-beat="1"]')).toBeVisible({ timeout: 8000 });
  await shot(tv, '02-tv-wheel-explainer');
  await primary(pad, /Open the spins/);
  await expect(A.page.getByTestId('wheel-spin')).toBeVisible();
  await shot(A.page, '03-phone-wheel-spin');
  for (const p of players) await p.page.getByTestId('wheel-spin').click();
  await expect(tv.getByTestId('tv-wheel-seat-keira')).toHaveAttribute('data-spun', 'yes');
  await tv.waitForTimeout(800);
  await shot(tv, '04-tv-wheel-spinning');
  await expect(A.page.getByTestId('wheel-result')).toBeVisible({ timeout: 8000 });
  await shot(A.page, '05-phone-wheel-result');
  await primary(pad, /Seal the wheel/);
  await expect(tv.getByTestId('tv-wheel')).toHaveAttribute('data-stage', 'done');
  // First discoveries: one anonymous tutorial per new power, each held until the host continues.
  const seen: string[] = [];
  for (let i = 0; i < 7; i++) {
    const tut = tv.getByTestId('ov-power-tutorial');
    if (!(await tut.isVisible({ timeout: 1500 }).catch(() => false))) {
      await tv.waitForTimeout(1500);
      if (!(await tut.isVisible().catch(() => false))) break;
    }
    const power = (await tut.getAttribute('data-power')) ?? '';
    seen.push(power);
    await tv.waitForTimeout(5000);
    await shot(tv, `06-tv-power-tutorial-${power}`);
    await pad.getByTestId('host-overlay-continue').click();
    await expect(tv.locator(`[data-testid="ov-power-tutorial"][data-power="${power}"]`)).toHaveCount(0);
  }
  expect(seen.length).toBeGreaterThan(0);
  await shot(pad, '07-ipad-wheel-done');
  await primary(pad, /Game 1 — ready to play/);
  await expect(tv.getByTestId('tv-game-ready')).toBeVisible();

  // ---- Reports: guilty, then not guilty (between questions — the TV calls them out straight away)
  await expect(A.page.getByTestId('report-button')).toBeVisible();
  await A.page.getByTestId('report-button').click();
  await A.page.getByTestId('report-who-keisha').click();
  await A.page.waitForTimeout(400);
  await shot(A.page, '08-phone-report-sheet');
  await A.page.locator('[data-testid^="report-rule-"]').first().click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'pending');
  await expect(A.page.getByTestId('my-case')).toHaveAttribute('data-status', 'pending');
  await tv.waitForTimeout(1500);
  await shot(tv, '09-tv-awaiting-verdict');
  await expect(pad.getByTestId('host-verdicts')).toBeVisible();
  await shot(pad, '10-ipad-verdict-desk');
  await pad.getByTestId('host-verdict-guilty').click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'guilty');
  await tv.waitForTimeout(1200);
  await shot(tv, '11-tv-guilty');
  await expect(B.page.getByTestId('forfeit-card')).toBeVisible({ timeout: 10_000 });
  await shot(B.page, '12-phone-forfeit');
  await expect(tv.getByTestId('ov-accusation')).toHaveCount(0, { timeout: 10_000 });
  await D.page.getByTestId('report-button').click();
  await D.page.getByTestId('report-who-alise').click();
  await D.page.locator('[data-testid^="report-rule-"]').first().click();
  await pad.getByTestId('host-verdict-not-guilty').click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'notGuilty');
  await tv.waitForTimeout(1200);
  await shot(tv, '13-tv-not-guilty');
  await expect(D.page.getByTestId('my-case')).toHaveAttribute('data-status', 'notGuilty');
  await expect(tv.getByTestId('ov-accusation')).toHaveCount(0, { timeout: 10_000 });

  // ---- The Headmaster's Bounty: wanted poster → first-time tutorial (real amounts) → banner → successful claim
  await pad.getByTestId('host-fab-chaos').click();
  await pad.getByTestId('host-bounty-who-Kiki').click();
  await pad.getByTestId('host-bounty-reward-20').click();
  await shot(pad, '14-ipad-bounty-control');
  await pad.getByTestId('host-bounty-place').click();
  await expect(tv.getByTestId('ov-bounty')).toBeVisible();
  await tv.waitForTimeout(2000);
  await shot(tv, '15-tv-wanted-poster');
  await expect(tv.getByTestId('ov-bounty-tutorial')).toBeVisible({ timeout: 12_000 });
  await expect(tv.locator('[data-testid="ov-bounty-tutorial"][data-beat="3"]')).toBeVisible({ timeout: 16_000 });
  await tv.waitForTimeout(800);
  await shot(tv, '16-tv-bounty-tutorial-stakes');
  await pad.getByTestId('host-overlay-continue').click();
  await expect(tv.getByTestId('tv-bounty-banner')).toBeVisible();
  await expect(A.page.getByTestId('claim-button')).toContainText('20');
  await expect(D.page.getByTestId('claim-button')).toHaveCount(0); // the target can't claim on themself

  // ---- Powers: Partners in Crime and Silence, Peasant (announcement → corner banner with countdown)
  await hostAct({ ...show, host: pad }, { type: 'test.givePower', contestantId: 'alise', kind: 'partners' });
  await hostAct({ ...show, host: pad }, { type: 'test.givePower', contestantId: 'keisha', kind: 'silence' });
  await hostAct({ ...show, host: pad }, { type: 'test.givePower', contestantId: 'keisha', kind: 'framed' });
  await A.page.getByTestId('powers-button').click();
  await A.page.waitForTimeout(400);
  await shot(A.page, '17-phone-inventory');
  await A.page.getByTestId('power-use-partners').first().click();
  await A.page.getByTestId('power-target-keira').click();
  await expect(tv.getByTestId('ov-power-activated')).toHaveAttribute('data-power', 'partners');
  await tv.waitForTimeout(1500);
  await shot(tv, '18-tv-partners-announced');
  await B.page.getByTestId('powers-button').click();
  await B.page.getByTestId('power-use-silence').first().click();
  await B.page.getByTestId('power-target-alise').click();
  await expect(tv.getByTestId('tv-effect-silence')).toBeVisible({ timeout: 12_000 });
  await expect(tv.getByTestId('tv-effect-partners')).toBeVisible();
  await expect(tv.getByTestId('ov-power-activated')).toHaveCount(0, { timeout: 12_000 });
  await tv.waitForTimeout(800);
  await shot(tv, '19-tv-banners-over-ready');
  // A bounty claim on Kiki (who is partnered with Lisey): guilty → reward, and the partner shares the forfeit.
  await B.page.getByTestId('claim-button').click();
  await B.page.locator('[data-testid^="report-rule-"]').first().click();
  await pad.getByTestId('host-verdict-guilty').click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'guilty');
  await tv.waitForTimeout(1200);
  await shot(tv, '20-tv-bounty-claimed');
  await expect(tv.getByTestId('tv-bounty-banner')).toHaveCount(0);
  await expect(A.page.getByTestId('forfeit-card')).toBeVisible({ timeout: 10_000 }); // shared via Partners in Crime
  await expect(D.page.getByTestId('forfeit-card')).toBeVisible();
  await shot(pad, '21-ipad-chaos-drawer');
  await show.close();
});
