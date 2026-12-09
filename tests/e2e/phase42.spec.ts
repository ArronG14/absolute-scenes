import { expect, test, type Page } from './test';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, TV_VIEWPORT, hostAct, openShow, primary, runCeremony, type Show, settle, SHOTS } from './fixtures';

/**
 * Phase 4.2 (docs/19-phase-4-2.md) — asserts the TELEVISION screens, not just host notifications.
 * Screenshots: test-screens/p42-<browser>-*.png.
 */
test.use({ actionTimeout: 15_000 });

async function padLogin(browser: import('@playwright/test').Browser, show?: Show) {
  const padCtx = await browser.newContext({ viewport: { width: 1133, height: 744 }, hasTouch: true });
  show?.contexts.push(padCtx);
  const pad = await padCtx.newPage();
  await pad.goto('/host');
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.getByTestId('host-desk')).toBeVisible();
  return { pad, padCtx };
}

test('Phase 4.2: Practice Mode with real phones, then a genuine claim with optional VAR — on the TV @webkit', async ({ browser, browserName }) => {
  test.setTimeout(360_000);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const show: Show = await openShow(browser, [
    { name: 'Lisey', colour: 'bubblegum' },
    { name: 'K-Dawg', colour: 'teal' },
    { name: 'Kiki', colour: 'tangerine' },
  ]);
  const { tv, players } = show;
  const [A, B, D] = players;
  const shot = (p: Page, n: string) => show.shot(p, `p42-${browserName}-${n}`);
  const { pad } = await padLogin(browser, show);
  const S = { ...show, host: pad };

  // ---- Opening → first wheel (demos skipped, phones spin) → sealed → PRACTICE MODE.
  await primary(pad, /Start the show/);
  await pad.getByTestId('host-skip-trailer').click();
  await runCeremony(S, { fast: true });
  await primary(pad, /Headmaster Rule/);
  await primary(pad, /House Rules/);
  await pad.getByTestId('host-first-rule').click();
  await hostAct(S, 'dismissFront');
  await primary(pad, /Wheel of Chaos/);
  await pad.getByTestId('host-wheel-open').click();
  for (const p of players) await p.page.getByTestId('wheel-spin').click();
  await primary(pad, /Seal the wheel/);
  await primary(pad, /Practice Mode/);
  await expect(tv.getByTestId('tv-practice')).toBeVisible();
  await expect(tv.getByTestId('tv-practice-badge')).toBeVisible();
  await expect(A.page.getByTestId('player-practice-tag')).toBeVisible();
  await settle(tv, 2600);
  await shot(tv, '01-tv-practice-mode');
  await shot(pad, '02-ipad-practice');

  // ---- Practice mission claim (phone) → MISSION COMPLETED? on the TV → VAR → approved: generic, no real mission.
  await A.page.getByTestId('shhh-button').click();
  await expect(A.page.getByTestId('shhh-practice')).toBeVisible();
  await expect(A.page.locator('[data-testid^="claim-"]:not([data-testid="claim-practice"])')).toHaveCount(0); // real claims hidden
  await shot(A.page, '03-phone-shhh-practice');
  await A.page.getByTestId('claim-practice').click();
  await A.page.getByTestId('shhh-close').click();
  await expect(tv.getByTestId('ov-mission-claim')).toHaveAttribute('data-practice', 'yes');
  await expect(tv.getByTestId('tv-practice-badge')).toBeVisible(); // the indicator stays over takeovers
  await pad.getByTestId('host-claim-var').click();
  await expect(tv.getByTestId('ov-claim-var')).toBeVisible();
  await expect(tv.getByTestId('ov-var-context')).toContainText('mission completion claim');
  await settle(tv, 800);
  await shot(tv, '04-tv-practice-claim-var');
  await pad.getByTestId('host-claim-approve').click();
  await expect(tv.getByTestId('ov-mission-practice')).toContainText('practice secret mission');
  await settle(tv, 1000);
  await shot(tv, '05-tv-practice-mission-approved');
  await primary(pad, /Continue/);

  // ---- Practice emergency meeting → VAR (mandatory) → confirm: no mission chosen or revealed.
  await B.page.getByTestId('shhh-button').click();
  await B.page.getByTestId('expose-button').click();
  await B.page.getByTestId('expose-who-keira').click();
  await B.page.getByTestId('shhh-close').click();
  await expect(tv.getByTestId('ov-emergency')).toHaveAttribute('data-stage', 'meeting');
  await pad.getByTestId('host-meeting-var').click();
  await expect(tv.getByTestId('ov-emergency-var')).toBeVisible();
  await pad.getByTestId('host-meeting-confirm').click();
  await expect(tv.getByTestId('ov-exposed-objective')).toContainText('Practice only');
  await settle(tv, 1000);
  await shot(tv, '06-tv-practice-exposed');
  await primary(pad, /Continue/);

  // ---- Practice digital report → verdict "Practice — nothing counts".
  await D.page.getByTestId('report-button').click();
  await D.page.getByTestId('report-who-alise').click();
  await D.page.locator('[data-testid^="report-rule-"]').first().click();
  await expect(tv.getByTestId('ov-accusation')).toBeVisible();
  await pad.getByTestId('host-verdict-guilty').click();
  await expect(tv.getByTestId('ov-verdict')).toContainText('Practice — nothing counts');
  await settle(tv, 800);
  await shot(tv, '07-tv-practice-report-verdict');
  await expect(A.page.getByTestId('forfeit-badge')).toHaveCount(0); // no real forfeit
  await pad.getByTestId('host-overlay-continue').click(); // Correction 01: the verdict holds until the Host clears it
  await expect(tv.getByTestId('ov-accusation')).toHaveCount(0);

  // ---- Host demo: a verbal call-out with "Caught by" + contextual VAR.
  await pad.getByTestId('host-fab-rule-break').click();
  await pad.getByTestId(`host-rb-who-${B.name}`).click();
  await pad.getByTestId(`host-rb-by-${A.name}`).click();
  await pad.getByTestId('host-rb-rule-1').click();
  await expect(tv.getByTestId('ov-reporter')).toContainText(A.name);
  await pad.getByTestId('host-case-var').click();
  await expect(tv.getByTestId('ov-case-var')).toBeVisible();
  await pad.getByTestId('host-verdict-not-guilty').click();
  await pad.getByTestId('host-overlay-continue').click(); // Correction 01: the verdict holds until the Host clears it
  await expect(tv.getByTestId('ov-accusation')).toHaveCount(0);

  // ---- Host participation panel; END PRACTICE & BEGIN GAME 01 (a leftover practice claim never executes).
  await expect(pad.getByTestId('host-practice-alise')).toContainText('✅ Mission claim');
  await expect(pad.getByTestId('host-practice-keisha')).toContainText('✅ Meeting');
  await expect(pad.getByTestId('host-practice-keira')).toContainText('✅ Report');
  await shot(pad, '08-ipad-practice-panel');
  await D.page.getByTestId('shhh-button').click();
  await D.page.getByTestId('claim-practice').click();
  await D.page.getByTestId('shhh-close').click();
  await expect(tv.getByTestId('ov-mission-claim')).toBeVisible();
  await pad.getByTestId('host-claim-deny').click();
  await primary(pad, /Continue/);
  await primary(pad, /END PRACTICE/);
  await expect(tv.getByTestId('tv-act-title')).toBeVisible();
  await expect(tv.getByTestId('tv-practice-badge')).toHaveCount(0);
  await expect(A.page.getByTestId('player-practice-tag')).toHaveCount(0);

  // ---- Genuine claim at a safe checkpoint: on the TV straight away; VAR (optional) → Deny keeps it secret.
  await A.page.getByTestId('shhh-button').click();
  const first = A.page.locator('.mission-card').first();
  const id = ((await first.getAttribute('data-testid')) ?? '').replace('mission-', '');
  const objective = (await first.locator('.mission-obj').textContent())!;
  await A.page.getByTestId(`claim-${id}`).click();
  await A.page.getByTestId('claim-confirm').click();
  await A.page.getByTestId('shhh-close').click();
  await expect(tv.getByTestId('ov-mission-claim')).toHaveAttribute('data-practice', 'no');
  await pad.getByTestId('host-claim-var').click();
  await expect(tv.getByTestId('ov-claim-var')).toBeVisible();
  await pad.getByTestId('host-claim-deny').click();
  await expect(tv.getByTestId('ov-mission-claim')).toHaveAttribute('data-verdict', 'denied');
  expect(await tv.locator('body').innerText()).not.toContain(objective);
  await show.close();
});

test('Phase 4.2: rehearsal Sim claim and Sim meeting produce the real TV screens, in order @webkit', async ({ browser, browserName }) => {
  test.setTimeout(240_000);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const shot = (p: Page, n: string) => (SHOTS ? p.screenshot({ path: `${SCREEN_DIR}/p42-${browserName}-${n}.png` }) : Promise.resolve());
  const { pad, padCtx } = await padLogin(browser);
  const tvCtx = await browser.newContext({ viewport: TV_VIEWPORT });
  const tv = await tvCtx.newPage();
  try {
    if (await pad.getByTestId('host-exit-rehearsal').isVisible()) await pad.getByTestId('host-exit-rehearsal').click();
    await pad.getByRole('button', { name: /Scores, devices/ }).click();
    await pad.getByRole('button', { name: 'New show session…' }).click();
    await pad.getByRole('button', { name: 'Yes, start a new session' }).click();
    await pad.getByRole('button', { name: /Scores, devices/ }).click().catch(() => undefined);
    await pad.getByTestId('host-enter-rehearsal').click();
    await pad.getByTestId('host-enter-rehearsal-confirm').click();
    await expect(pad.getByTestId('host-rehearsal-banner')).toBeVisible();
    await pad.waitForTimeout(300);
    const newSession = pad.getByRole('button', { name: 'New show session…' });
    if (!(await newSession.isVisible())) await pad.getByRole('button', { name: /Scores, devices/ }).click();
    await newSession.click();
    await pad.getByRole('button', { name: 'Yes, start a new session' }).click();
    await tv.goto('/tv');
    await tv.getByLabel('Host PIN').fill(E2E_PIN);
    await tv.getByRole('button', { name: 'Start TV display' }).click();
    await expect(tv.getByTestId('tv-all-registered')).toBeVisible();

    // Jump into Game 1: its wheel (sims spin) → a Sim claim during the spins queues; sealing presents it.
    await pad.getByTestId('host-skip-opening').click();
    await expect(tv.getByTestId('tv-wheel')).toHaveAttribute('data-stage', 'spinning');
    await pad.getByTestId('host-sim-claim').click();
    await expect(pad.getByTestId('host-secret-queue')).toBeVisible(); // the admin notification (kept)
    await expect(tv.getByTestId('ov-mission-claim')).toHaveCount(0);
    await pad.getByTestId('host-wheel-finish').click();
    await expect(tv.getByTestId('ov-mission-claim')).toBeVisible({ timeout: 8000 });
    await settle(tv, 1200);
    await shot(tv, '10-tv-sim-claim');
    // A Sim meeting queued behind it presents by itself once the claim is decided and cleared.
    await pad.getByTestId('host-sim-meeting').click();
    await pad.getByTestId('host-claim-approve').click();
    await expect(tv.getByTestId('ov-mission-revealed')).toBeVisible();
    await primary(pad, /Continue/);
    await expect(tv.getByTestId('ov-emergency')).toBeVisible({ timeout: 8000 });
    await settle(tv, 1200);
    await shot(tv, '11-tv-sim-meeting');
    await pad.getByTestId('host-meeting-var').click();
    await expect(tv.getByTestId('ov-emergency-var')).toBeVisible();
    await pad.getByTestId('host-meeting-deny').click();
    await expect(tv.getByTestId('ov-emergency')).toHaveAttribute('data-verdict', 'denied');
    await primary(pad, /Continue/);
    await expect(tv.getByTestId('ov-emergency')).toHaveCount(0);
    // Leave rehearsal clean for later tests.
    await pad.getByRole('button', { name: /Scores, devices/ }).click().catch(() => undefined);
    const ns = pad.getByRole('button', { name: 'New show session…' });
    if (await ns.isVisible().catch(() => false)) {
      await ns.click();
      await pad.getByRole('button', { name: 'Yes, start a new session' }).click();
    }
  } finally {
    await tvCtx.close();
    await padCtx.close();
  }
});
