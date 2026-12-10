import { expect, test, type Page } from './test';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, hostAct, openShow, primary, runCeremony, type Show, settle } from './fixtures';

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

  // ---- Director's Cut opening: welcome (holds) → Headmaster Rule → House Rules → LEFT HAND ONLY → wheel explainer
  //      → seven power demos (host-paced) → first wheel (private animated phone spins) → POWERS SEALED → Act I → Game 1.
  await primary(pad, /Start the show/);
  await pad.getByTestId('host-skip-trailer').click();
  await runCeremony({ ...show, host: pad }, { fast: true });
  await tv.waitForTimeout(3000);
  await expect(tv.getByTestId('tv-host-entrance')).toBeVisible();
  await shot(tv, '00-tv-welcome-holding');
  await tv.waitForTimeout(4000);
  await expect(tv.getByTestId('tv-host-entrance')).toBeVisible(); // still holding — no auto-advance
  await primary(pad, /Headmaster Rule/);
  await settle(tv, 5500);
  await shot(tv, '01a-tv-headmaster-rule');
  await primary(pad, /House Rules/);
  await expect(tv.getByTestId('tv-house-rules-intro')).toContainText('Snitch');
  await settle(tv, 1800);
  await shot(tv, '01-tv-house-rules-reporting');
  await pad.getByTestId('host-first-rule').click();
  await settle(tv, 2500);
  await shot(tv, '01b-tv-first-rule');
  await hostAct({ ...show, host: pad }, 'dismissFront');
  await primary(pad, /Disciplinary Powers/);
  // Straight on to the wheel from the explainer (no Continue back to the House Rules screen).
  await primary(pad, /Wheel of Chaos/);
  await expect(tv.getByTestId('ov-cards-intro')).toHaveCount(0);
  await expect(tv.getByTestId('tv-wheel')).toHaveAttribute('data-stage', 'intro');
  await expect(tv.locator('[data-testid="tv-wheel-explainer"][data-beat="2"]')).toBeVisible({ timeout: 12_000 });
  await shot(tv, '02-tv-wheel-explainer');
  await primary(pad, /six powers/);
  for (let i = 0; i < 6; i++) {
    const demo = tv.getByTestId('ov-power-tutorial');
    await expect(demo).toBeVisible();
    await tv.waitForTimeout(i === 1 ? 7600 : 1200);
    if (i === 1) await shot(tv, '02b-tv-power-demo-partners');
    if (i === 3) await shot(tv, '02c-tv-power-demo-snitches');
    if (i === 3) await shot(pad, '02d-ipad-next-power');
    // No phone can spin while the powers are being explained.
    await expect(A.page.getByTestId('wheel-spin')).toHaveCount(0);
    await primary(pad, i < 5 ? /Next power/ : /Open the wheel/);
  }
  await expect(A.page.getByTestId('wheel-spin')).toBeVisible();
  await shot(A.page, '03-phone-wheel-spin');
  for (const p of players) await p.page.getByTestId('wheel-spin').click();
  await expect(A.page.getByTestId('wheel-phone')).toHaveAttribute('data-state', 'spinning');
  await settle(A.page, 1500);
  await shot(A.page, '03b-phone-wheel-spinning');
  await expect(tv.getByTestId('tv-wheel-seat-keira')).toHaveAttribute('data-spun', 'yes');
  await shot(tv, '04-tv-wheel-spinning');
  await expect(A.page.getByTestId('wheel-result')).toBeVisible({ timeout: 8000 });
  await shot(A.page, '05-phone-wheel-result');
  await primary(pad, /Seal the wheel/);
  await expect(tv.getByTestId('tv-powers-sealed')).toBeVisible();
  // No acquisition tutorials or announcements, ever.
  await tv.waitForTimeout(2000);
  await expect(tv.getByTestId('ov-power-tutorial')).toHaveCount(0);
  await shot(tv, '06-tv-powers-sealed');
  await shot(pad, '07-ipad-wheel-done');
  // Phase 4.2: Practice Mode sits between the sealed first wheel and Act I.
  await primary(pad, /Practice Mode/);
  await expect(tv.getByTestId('tv-practice')).toBeVisible();
  await primary(pad, /END PRACTICE/);
  await expect(tv.getByTestId('tv-act-title')).toBeVisible();
  await primary(pad, /Game 1/);
  await pad.getByTestId('host-show-demo').click();
  await pad.getByTestId('host-demo-skip').click();
  await expect(tv.getByTestId('tv-game-ready')).toBeVisible();
  await expect(pad.getByTestId('host-house-rules')).toHaveCount(0); // no duplicate social introductions

  // ---- Reports: guilty, then not guilty (between questions — the TV calls them out straight away)
  await expect(A.page.getByTestId('report-button')).toBeVisible();
  await A.page.getByTestId('report-button').click();
  await A.page.getByTestId('report-who-keisha').click();
  await settle(A.page, 400);
  await shot(A.page, '08-phone-report-sheet');
  await A.page.locator('[data-testid^="report-rule-"]').first().click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'pending');
  await expect(A.page.getByTestId('my-case')).toHaveAttribute('data-status', 'pending');
  await settle(tv, 1500);
  await shot(tv, '09-tv-awaiting-verdict');
  await expect(pad.getByTestId('host-verdicts')).toBeVisible();
  await shot(pad, '10-ipad-verdict-desk');
  await pad.getByTestId('host-verdict-guilty').click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'guilty');
  await settle(tv, 1200);
  await shot(tv, '11-tv-guilty');
  await expect(B.page.getByTestId('forfeit-card')).toBeVisible({ timeout: 10_000 });
  await shot(B.page, '12-phone-forfeit');
  await pad.getByTestId('host-overlay-continue').click(); // Correction 01: the verdict holds until the Host clears it
  await expect(tv.getByTestId('ov-accusation')).toHaveCount(0);
  await D.page.getByTestId('report-button').click();
  await D.page.getByTestId('report-who-alise').click();
  await D.page.locator('[data-testid^="report-rule-"]').first().click();
  await pad.getByTestId('host-verdict-not-guilty').click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'notGuilty');
  await settle(tv, 1200);
  await shot(tv, '13-tv-not-guilty');
  await expect(D.page.getByTestId('my-case')).toHaveAttribute('data-status', 'notGuilty');
  await pad.getByTestId('host-overlay-continue').click(); // Correction 01: the verdict holds until the Host clears it
  await expect(tv.getByTestId('ov-accusation')).toHaveCount(0);

  // ---- The Headmaster's Bounty: wanted poster → first-time tutorial (real amounts) → banner → successful claim
  await pad.getByTestId('host-fab-chaos').click();
  await pad.getByTestId('host-bounty-who-Kiki').click();
  await pad.getByTestId('host-bounty-reward-20').click();
  await shot(pad, '14-ipad-bounty-control');
  await pad.getByTestId('host-bounty-place').click();
  await expect(tv.getByTestId('ov-bounty')).toBeVisible();
  await settle(tv, 2000);
  await shot(tv, '15-tv-wanted-poster');
  await pad.getByTestId('host-overlay-continue').click(); // the poster holds until the Host clears it (10 Dec)
  await expect(tv.getByTestId('ov-bounty-tutorial')).toBeVisible({ timeout: 12_000 });
  await expect(tv.locator('[data-testid="ov-bounty-tutorial"][data-beat="3"]')).toBeVisible({ timeout: 16_000 });
  await settle(tv, 800);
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
  await settle(A.page, 400);
  await shot(A.page, '17-phone-inventory');
  await A.page.getByTestId('power-use-partners').first().click();
  await A.page.getByTestId('power-target-keira').click();
  await expect(tv.getByTestId('ov-power-activated')).toHaveAttribute('data-power', 'partners');
  await settle(tv, 1500);
  await shot(tv, '18-tv-partners-announced');
  await B.page.getByTestId('powers-button').click();
  await B.page.getByTestId('power-use-silence').first().click();
  await B.page.getByTestId('power-target-alise').click();
  await expect(tv.getByTestId('tv-effect-silence')).toBeVisible({ timeout: 12_000 });
  await expect(tv.getByTestId('tv-effect-partners')).toBeVisible();
  for (let i = 0; i < 2; i++) await pad.getByTestId('host-overlay-continue').click(); // each power holds until cleared (10 Dec)
  await expect(tv.getByTestId('ov-power-activated')).toHaveCount(0);
  await settle(tv, 800);
  await shot(tv, '19-tv-banners-over-ready');
  // A bounty claim on Kiki (whom Lisey chained to herself): guilty → reward. One-way Partners: Kiki's own offence
  // never reaches Lisey (only Lisey's offences would be shared with Kiki).
  await B.page.getByTestId('claim-button').click();
  await B.page.locator('[data-testid^="report-rule-"]').first().click();
  await pad.getByTestId('host-verdict-guilty').click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'guilty');
  await settle(tv, 1200);
  await shot(tv, '20-tv-bounty-claimed');
  await expect(tv.getByTestId('tv-bounty-banner')).toHaveCount(0);
  await expect(D.page.getByTestId('forfeit-card')).toBeVisible({ timeout: 10_000 });
  await expect(A.page.getByTestId('forfeit-card')).toHaveCount(0);
  await shot(pad, '21-ipad-chaos-drawer');
  await show.close();
});
