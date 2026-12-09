import { expect, test } from './test';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { PHONE_VIEWPORT, SCREEN_DIR, TV_VIEWPORT, hostAct, register, sealRehearsalWheel, settle, SHOTS } from './fixtures';

/**
 * Phase 2.2 quick rehearsal: TV + iPad host + ONE real phone, two simulated
 * seats. Enter rehearsal → seats default to simulated → make Keira real →
 * phone registers → skip the opening → Game 1 → the real phone wins a buzz →
 * typed answers from the simulated seats arrive by themselves → reset keeps
 * the seats → back to live: no simulated contestant in the live show.
 */
test.use({ actionTimeout: 15_000 });

test('Phase 2.2: quick rehearsal with one real phone and two simulated contestants @webkit', async ({ browser, browserName }) => {
  test.setTimeout(240_000);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const shot = (p: import('@playwright/test').Page, n: string) => (SHOTS ? p.screenshot({ path: `${SCREEN_DIR}/p22-${browserName}-${n}.png` }) : Promise.resolve());
  const tvCtx = await browser.newContext({ viewport: TV_VIEWPORT });
  const padCtx = await browser.newContext({ viewport: { width: 1133, height: 744 }, hasTouch: true });
  const phoneCtx = await browser.newContext({ viewport: PHONE_VIEWPORT, hasTouch: true });
  const tv = await tvCtx.newPage();
  const pad = await padCtx.newPage();
  const phone = await phoneCtx.newPage();
  try {
    await pad.goto('/host');
    await pad.getByLabel('Host PIN').fill(E2E_PIN);
    await pad.getByRole('button', { name: 'Open host panel' }).click();
    await expect(pad.getByTestId('host-desk')).toBeVisible();
    // Start from a fresh live lobby, then enter rehearsal.
    if (await pad.getByTestId('host-exit-rehearsal').isVisible()) await pad.getByTestId('host-exit-rehearsal').click();
    await pad.getByRole('button', { name: /Scores, devices/ }).click();
    await pad.getByRole('button', { name: 'New show session…' }).click();
    await pad.getByRole('button', { name: 'Yes, start a new session' }).click();
    await pad.getByRole('button', { name: /Scores, devices/ }).click().catch(() => undefined);
    await pad.getByTestId('host-enter-rehearsal').click();
    await pad.getByTestId('host-enter-rehearsal-confirm').click();
    await expect(pad.getByTestId('host-rehearsal-banner')).toBeVisible();
    // Fresh rehearsal session (an earlier test may have left one mid-game).
    await pad.waitForTimeout(300);
    const newSession = pad.getByRole('button', { name: 'New show session…' });
    if (!(await newSession.isVisible())) await pad.getByRole('button', { name: /Scores, devices/ }).click();
    await newSession.click();
    await pad.getByRole('button', { name: 'Yes, start a new session' }).click();

    await tv.goto('/tv');
    await tv.getByLabel('Host PIN').fill(E2E_PIN);
    await tv.getByRole('button', { name: 'Start TV display' }).click();

    // Default: all three seats simulated (registered at once).
    for (const id of ['alise', 'keisha', 'keira']) await expect(pad.getByTestId(`host-sim-${id}`)).toHaveAttribute('data-sim', 'sim');
    await expect(tv.getByTestId('tv-all-registered')).toBeVisible();
    // Make Keira real; the QR comes back and the phone registers normally.
    await pad.getByTestId('host-sim-keira').click();
    await expect(pad.getByTestId('host-sim-keira')).toHaveAttribute('data-sim', 'real');
    await expect(tv.getByTestId('join-qr')).toBeVisible();
    await shot(pad, '01-ipad-seats');
    await phone.goto('/play');
    await expect(phone.getByTestId('pick-alise')).toHaveCount(0); // simulated seats are filled
    await register(phone, 'keira', 'Arron', 'tomato', 'Testing, testing.');
    await expect(tv.getByTestId('tv-all-registered')).toBeVisible();

    // Skip the opening (Director's Cut) → LEFT HAND ONLY is in force and Game 1 still gets its own wheel:
    // the simulated seats spin by themselves, the real phone spins, the host seals → ready → start.
    await pad.getByTestId('host-skip-opening').click();
    await expect(tv.getByTestId('tv-wheel')).toHaveAttribute('data-stage', 'spinning');
    await phone.getByTestId('wheel-spin').click();
    await expect(phone.getByTestId('wheel-result')).toBeVisible({ timeout: 10_000 });
    await pad.getByTestId('host-wheel-finish').click();
    await pad.getByTestId('host-wheel-next').click();
    await expect(tv.getByTestId('tv-game-ready')).toBeVisible();
    await expect(phone.getByTestId('rules-button')).toHaveText('RULES (1)');
    await pad.getByTestId('host-start-game').click();
    await expect(tv.getByTestId('stage-intro')).toBeVisible();
    await pad.getByTestId('host-next').click();
    // Fastest finger: the real phone can buzz first (simulated seats wait a human-length moment).
    await pad.getByTestId('host-start-question').click();
    await expect(phone.getByTestId('buzzer')).toHaveAttribute('data-state', 'active');
    await phone.getByTestId('buzzer').dispatchEvent('pointerdown');
    await expect(phone.getByTestId('buzzer')).toHaveAttribute('data-state', 'won');
    await expect(tv.getByTestId('buzz-takeover')).toBeVisible();
    await shot(tv, '02-tv-real-buzz');
    await shot(phone, '02-phone-won');
    await pad.getByTestId('host-correct').click();
    await expect(tv.getByTestId('judgement-correct')).toBeVisible();

    // Jump to round: Game 2 — the simulated seats vote by themselves; the real phone votes too.
    await pad.getByTestId('host-jump-select').selectOption({ label: '02 · Bullshit or Britain' });
    await pad.getByTestId('host-jump-go').click();
    await sealRehearsalWheel(tv, pad);
    await pad.getByTestId('host-start-game').click();
    await pad.getByTestId('host-start-question').click();
    // The simulated seats lock their votes by themselves; the real phone sees the normal vote screen.
    await expect(phone.getByTestId('player-shell')).toBeVisible();
    await expect(pad.getByTestId('host-question')).toBeVisible();
    await settle(pad, 9000);
    await shot(pad, '03-ipad-game2');

    // Reset: back to the lobby, seats kept (the phone stays registered).
    await pad.getByTestId('host-rehearsal-reset').click();
    await pad.getByTestId('host-rehearsal-reset-confirm').click();
    await expect(tv.getByTestId('tv-all-registered')).toBeVisible();
    await expect(phone.getByTestId('player-registered')).toBeVisible();

    // Leave rehearsal clean (fresh rehearsal session) and check the live show has no simulated contestant.
    await pad.getByRole('button', { name: /Scores, devices/ }).click();
    await pad.getByRole('button', { name: 'New show session…' }).click();
    await pad.getByRole('button', { name: 'Yes, start a new session' }).click();
    await pad.getByTestId('host-exit-rehearsal').click();
    await expect(pad.getByTestId('host-rehearsal-banner')).toHaveCount(0);
    await expect(pad.getByTestId('host-seat-alise')).toContainText('not joined');
    await expect(tv.getByTestId('join-qr')).toBeVisible();
  } finally {
    await Promise.all([tvCtx.close(), padCtx.close(), phoneCtx.close()]);
  }
});
