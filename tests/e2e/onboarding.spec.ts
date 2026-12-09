import { expect, test } from './test';
import { SCREEN_DIR, SHOTS, openShow } from './fixtures';

/**
 * Final Secret Mission onboarding (docs/19-phase-4-2.md): the classified briefing → the arrow under the REAL 🤫 icon
 * (checked on three phone sizes) → the full SHHH menu, every control visible but locked → open + close → I'M READY.
 * Screenshots: test-screens/onb-<browser>-<w>x<h>-*.png.
 */
const PHONES = [
  { width: 320, height: 568 }, // iPhone SE (1st gen)
  { width: 390, height: 844 }, // iPhone 13/14
  { width: 430, height: 932 }, // iPhone Pro Max
];
const ROSTER = ['alise', 'keisha', 'keira'];

test('Final onboarding: briefing, arrow to the real 🤫 on three phone sizes, locked SHHH menu, readiness gate @webkit', async ({ browser, browserName }) => {
  test.setTimeout(180_000);
  const show = await openShow(browser, []);
  const join = new URL(show.joinUrl);
  const mobile = browserName === 'webkit' ? { hasTouch: true } : { hasTouch: true, isMobile: true };
  for (const [i, vp] of PHONES.entries()) {
    const ctx = await browser.newContext({ viewport: vp, ...mobile });
    show.contexts.push(ctx);
    const page = await ctx.newPage();
    const shot = async (n: string, fullPage = false) => {
      if (SHOTS) await page.screenshot({ path: `${SCREEN_DIR}/onb-${browserName}-${vp.width}x${vp.height}-${n}.png`, fullPage });
    };
    await page.goto(`${join.pathname}${join.search}`);
    await page.getByTestId(`pick-${ROSTER[i]}`).click();
    await page.getByTestId('profile-name').fill(`Seat ${i + 1}`);
    await page.locator('[data-testid^="colour-"]').nth(i).click();
    await page.getByTestId('profile-quote').fill('Here to win.');
    await page.getByTestId('profile-preview-btn').click();
    await page.getByTestId('profile-submit').click();
    for (let k = 0; k < 6; k++) await page.getByTestId('onboard-next').click();

    // The briefing: approved wording, no missions on it, I'M READY locked.
    const brief = page.getByTestId('briefing');
    await expect(brief).toContainText('STRICTLY CONFIDENTIAL');
    await expect(brief).toContainText('Other contestants may have secret missions of their own.');
    await expect(brief).toContainText('Open your 🤫 SHHH menu now to discover your missions.');
    await expect(page.locator('.mission-card')).toHaveCount(0);
    await expect(page.getByTestId('player-ready')).toBeDisabled();

    // The arrow sits directly under the real icon and points at it.
    const icon = await page.getByTestId('shhh-button').boundingBox();
    const arrow = await page.getByTestId('shhh-guide').boundingBox();
    expect(icon && arrow).toBeTruthy();
    expect(Math.abs(arrow!.x + arrow!.width / 2 - (icon!.x + icon!.width / 2))).toBeLessThan(2);
    expect(arrow!.y).toBeGreaterThanOrEqual(icon!.y + icon!.height - 1);
    expect(arrow!.y).toBeLessThan(icon!.y + icon!.height + 30);
    await expect(page.getByTestId('shhh-button')).toHaveClass(/guide/);
    await page.waitForTimeout(2800); // the reveal animations
    await shot('1-briefing');
    await shot('1-briefing-full', true);

    // The real SHHH menu: expose section on top with both names, four missions, claim controls — all locked.
    await page.getByTestId('shhh-button').click();
    await expect(page.getByTestId('shhh-guide')).toHaveCount(0);
    const sheet = page.getByTestId('shhh-sheet');
    await expect(sheet.getByTestId('expose-help')).toContainText('Select their name to request an emergency meeting');
    const who = sheet.locator('[data-testid^="expose-who-"]');
    await expect(who).toHaveCount(2);
    for (const b of await who.all()) await expect(b).toBeDisabled();
    await expect(sheet.locator('.mission-card')).toHaveCount(4);
    await expect(sheet.locator('.mission-pts')).toHaveCount(4);
    await expect(sheet.locator('.mission-tier')).toHaveCount(4);
    const claims = sheet.locator('.mission-claim');
    await expect(claims).toHaveCount(4);
    for (const b of await claims.all()) await expect(b).toBeDisabled();
    await expect(sheet.getByTestId('claim-help')).toContainText('Submit a claim for the host to approve');
    await expect(sheet.getByTestId('shhh-closed')).toContainText('Game 01');
    const top = await sheet.getByTestId('expose-section').boundingBox();
    const firstCard = await sheet.locator('.mission-card').first().boundingBox();
    expect(top!.y).toBeLessThan(firstCard!.y); // expose at the very top
    await page.waitForTimeout(600);
    await shot('2-shhh');
    await expect(page.getByTestId('player-ready')).toBeDisabled(); // still open
    await page.getByTestId('shhh-close').click();

    // Opened and closed → I'M READY.
    await expect(page.getByTestId('player-ready')).toBeEnabled();
    await expect(page.getByTestId('briefing-cta')).toContainText('Missions discovered');
    await shot('3-ready');
    await page.getByTestId('player-ready').click();
    await expect(page.getByTestId('player-registered')).toBeVisible();
  }
  // Nothing was submitted and the TV shows no mission or briefing content.
  await expect(show.tv.getByText('STRICTLY CONFIDENTIAL')).toHaveCount(0);
  await expect(show.tv.locator('.mission-card')).toHaveCount(0);
  await show.close();
});
