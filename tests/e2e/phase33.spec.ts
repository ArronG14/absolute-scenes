import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, hostAct, openShow, primary, runCeremony, type Show, settle, SHOTS } from './fixtures';

/**
 * Phase 3.3 (docs/17-phase-3-3.md) end to end, iPad-size host. Screenshots: test-screens/p33-<browser>-*.png.
 *   onboarding tour + confidential briefing · TV lobby readiness · Were You Paying Attention? (intro, open, results)
 *   · 🤫 sheet · MISSION COMPLETED? → approved · EMERGENCY MEETING → contextual VAR → private selection → EXPOSED
 *   · failed meeting → penalty choice · contextual VAR on a report · DECLASSIFIED → Night in Numbers.
 * Privacy on the wire: a rival's phone never receives another dossier's objective before it is revealed.
 */
test.use({ actionTimeout: 15_000 });

test('Phase 3.3: onboarding, memory challenge, secret missions, emergency meetings, contextual VAR, DECLASSIFIED @webkit', async ({ browser, browserName }) => {
  test.setTimeout(420_000);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const shotName = (n: string) => `p33-${browserName}-${n}`;
  const show: Show = await openShow(
    browser,
    [
      { name: 'Lisey', colour: 'bubblegum' },
      { name: 'K-Dawg', colour: 'teal' },
      { name: 'Kiki', colour: 'tangerine' },
    ],
    { onboardingShots: async (page, step) => void (SHOTS && (await page.screenshot({ path: `${SCREEN_DIR}/${shotName(`01-phone-${step}`)}.png` }))) },
  );
  const { tv, players } = show;
  const [A, B, D] = players;
  const shot = (p: Page, n: string) => show.shot(p, shotName(n));
  const padCtx = await browser.newContext({ viewport: { width: 1133, height: 744 }, hasTouch: true });
  show.contexts.push(padCtx);
  const pad = await padCtx.newPage();
  await pad.goto('/host');
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.getByTestId('host-desk')).toBeVisible();
  const S = { ...show, host: pad };
  const act = (a: Record<string, unknown>) => hostAct(S, a);

  // ---- Lobby: everyone READY (TV only says ready; the host sees the private stages).
  await expect(tv.getByTestId('tv-all-registered')).toBeVisible();
  await expect(pad.getByTestId('host-seat-stage-alise')).toHaveText('✓ READY');
  await shot(tv, '02-tv-all-ready');

  // ---- My own dossier only (on the wire as well as on screen).
  await A.page.getByTestId('shhh-button').click();
  await expect(A.page.getByTestId('shhh-sheet')).toBeVisible();
  await expect(A.page.getByTestId('shhh-closed')).toBeVisible(); // claims open once the games begin
  const aObjectives = await A.page.locator('.mission-obj').allTextContents();
  expect(aObjectives).toHaveLength(4);
  await shot(A.page, '03-phone-shhh-lobby');
  await A.page.getByTestId('shhh-close').click();
  for (const o of aObjectives) {
    expect(B.frames.join('')).not.toContain(o);
    expect(D.frames.join('')).not.toContain(o);
  }

  // ---- Opening (the Headmaster Rule board stays up long enough to count as "seen").
  await primary(pad, /Start the show/);
  await pad.getByTestId('host-skip-trailer').click();
  await runCeremony(S, { fast: true });
  await primary(pad, /Headmaster Rule/);
  await expect(tv.getByTestId('planted')).toHaveAttribute('data-scene', 'opening:headmaster');
  await tv.waitForTimeout(3200); // functional: a detail only counts once its scene has been on the TV for 2.5 s
  await shot(tv, '04-tv-headmaster-chalk');
  await primary(pad, /House Rules/);
  await pad.getByTestId('host-first-rule').click();
  await hostAct(S, 'dismissFront');
  await pad.getByTestId('host-wheel-skip').click();
  await primary(pad, /Game 1/);
  await expect(tv.getByTestId('planted')).toHaveAttribute('data-scene', 'title:big-fat-quiz');
  await settle(tv, 1200);
  await shot(tv, '05-tv-title-sticker');
  await pad.getByTestId('host-show-demo').click();
  await pad.getByTestId('host-demo-skip').click();
  await expect(tv.getByTestId('tv-game-ready')).toBeVisible();
  await settle(tv, 800);
  await shot(tv, '06-tv-ready-stamp');
  await pad.getByTestId('host-start-game').click();
  await expect(tv.getByTestId('stage-intro')).toBeVisible();

  // ---- Were You Paying Attention? (only ever on the host's "Trigger now").
  await expect(pad.getByTestId('host-memory-armed')).toBeVisible();
  await pad.getByTestId('host-memory-launch').click();
  await expect(tv.getByTestId('ov-memory')).toHaveAttribute('data-stage', 'intro');
  await settle(tv, 1800);
  await shot(tv, '07-tv-memory-intro');
  await expect(tv.getByTestId('ov-memory')).toHaveAttribute('data-stage', 'open', { timeout: 8000 });
  await expect(A.page.getByTestId('memory-phone')).toBeVisible();
  const q = await tv.getByTestId('ov-memory-question').textContent();
  expect(q).toMatch(/Headmaster|host’s welcome|House Rules|Wheel of Chaos/); // Game 1 asks about an opening scene that was genuinely on screen
  await A.page.getByTestId('memory-opt-0').click();
  await B.page.getByTestId('memory-opt-1').click();
  await shot(A.page, '08-phone-memory-locked');
  await shot(tv, '09-tv-memory-open');
  await shot(pad, '10-ipad-memory');
  await expect(tv.getByTestId('ov-memory')).toHaveAttribute('data-stage', 'results', { timeout: 22_000 }); // 17-s window (not everyone answers)
  await settle(tv, 1200);
  await shot(tv, '11-tv-memory-results');
  await expect(A.page.getByTestId('memory-result')).toBeVisible();
  await shot(A.page, '12-phone-memory-result');
  // Correction 03: THE VERDICT, then IT WAS RIGHT THERE… (the recorded scene, the detail circled) — held for the Host.
  await expect(tv.getByTestId('ov-memory')).toHaveAttribute('data-stage', 'verdict', { timeout: 6000 });
  await expect(tv.locator('[data-testid^="ov-verdict-"]')).toHaveCount(3);
  await settle(tv, 4000);
  await shot(tv, '12a-tv-memory-verdict');
  await expect(tv.getByTestId('ov-memory')).toHaveAttribute('data-stage', 'evidence', { timeout: 10_000 });
  await expect(tv.getByTestId('tv-evidence-scene').getByTestId('planted')).toBeVisible();
  await expect(tv.getByTestId('ov-evidence-circle')).toBeVisible({ timeout: 6000 });
  await settle(tv, 2500);
  await shot(tv, '12b-tv-memory-evidence');
  await expect(tv.getByTestId('ov-memory')).toHaveAttribute('data-stage', 'evidence'); // holds until Continue
  await primary(pad, /Clear TV|Continue/);
  await expect(tv.getByTestId('ov-memory')).toHaveCount(0);

  // ---- MISSION COMPLETED? → Approve: the objective is revealed, never the points.
  await A.page.getByTestId('shhh-button').click();
  const first = A.page.locator('.mission-card').first();
  const firstId = ((await first.getAttribute('data-testid')) ?? '').replace('mission-', '');
  const firstObjective = await first.locator('.mission-obj').textContent();
  await A.page.getByTestId(`claim-${firstId}`).click();
  await shot(A.page, '13-phone-claim-confirm');
  await A.page.getByTestId('claim-confirm').click();
  await A.page.getByTestId('shhh-close').click();
  await expect(tv.getByTestId('ov-mission-claim')).toHaveAttribute('data-verdict', 'pending');
  expect(B.frames.join('')).not.toContain(firstObjective!);
  await settle(tv, 800);
  await shot(tv, '14-tv-mission-claim');
  await shot(pad, '15-ipad-claim');
  await pad.getByTestId('host-claim-approve').click();
  await expect(tv.getByTestId('ov-mission-revealed')).toContainText(firstObjective!);
  await settle(tv, 1200);
  await shot(tv, '16-tv-mission-approved');
  await primary(pad, /Clear TV|Continue/);

  // ---- EMERGENCY MEETING: K-Dawg exposes Lisey → mandatory VAR → Confirm → the host picks the mission privately.
  await B.page.getByTestId('shhh-button').click();
  await B.page.getByTestId('expose-who-alise').click();
  await shot(B.page, '17-phone-expose-confirm');
  await B.page.getByTestId('shhh-close').click();
  await expect(tv.getByTestId('ov-emergency')).toHaveAttribute('data-stage', 'meeting');
  await settle(tv, 1200);
  await shot(tv, '18-tv-emergency-meeting');
  await pad.getByTestId('host-meeting-var').click();
  await expect(tv.getByTestId('ov-emergency-var')).toBeVisible();
  await expect(tv.getByTestId('ov-var-context')).toContainText('secret mission exposure');
  await settle(tv, 800);
  await shot(tv, '19-tv-emergency-var');
  await pad.getByTestId('host-meeting-confirm').click();
  await expect(tv.getByTestId('ov-emergency-var')).toBeVisible(); // still VAR until the selection
  await shot(pad, '20-ipad-meeting-select');
  const pick = pad.locator('[data-testid^="host-meeting-pick-"]').first();
  await pick.click();
  await expect(tv.getByTestId('ov-exposed-objective')).toBeVisible();
  await settle(tv, 1200);
  await shot(tv, '21-tv-exposed');
  await primary(pad, /Clear TV|Continue/);

  // ---- A failed meeting: Kiki → K-Dawg, denied → Kiki chooses her penalty (never both).
  await D.page.getByTestId('shhh-button').click();
  await D.page.getByTestId('expose-who-keisha').click();
  await D.page.getByTestId('shhh-close').click();
  await pad.getByTestId('host-meeting-var').click();
  await pad.getByTestId('host-meeting-deny').click();
  await expect(tv.getByTestId('ov-emergency')).toHaveAttribute('data-verdict', 'denied');
  await settle(tv, 1000);
  await shot(tv, '22-tv-meeting-failed');
  await expect(D.page.getByTestId('consequence-card')).toBeVisible();
  await shot(D.page, '23-phone-consequence');
  await D.page.getByTestId('consequence-points').click();
  await expect(D.page.getByTestId('consequence-card')).toHaveCount(0);
  await primary(pad, /Clear TV|Continue/);

  // ---- Contextual VAR on a contestant's report; the same Guilty decides it.
  await B.page.getByTestId('report-button').click();
  await B.page.getByTestId('report-who-alise').click();
  await B.page.locator('[data-testid^="report-rule-"]').first().click();
  await expect(tv.getByTestId('ov-accusation')).toBeVisible();
  await pad.getByTestId('host-case-var').click();
  await expect(tv.getByTestId('ov-case-var')).toBeVisible();
  await settle(tv, 800);
  await shot(tv, '24-tv-report-var');
  await pad.getByTestId('host-verdict-guilty').click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'guilty');

  // ---- Missions close before the awards; DECLASSIFIED reveals all twelve, then Night in Numbers.
  await pad.getByTestId('host-overlay-continue').click(); // the verdict holds until the Host clears it
  await act({ type: 'show.jumpToGame', gameIndex: lineupIndex('finish-that-lyric') + 1 });
  await primary(pad, /Start the awards/);
  for (let i = 0; i < 12; i++) {
    await expect(tv.getByTestId('tv-awards')).toBeVisible();
    await primary(pad, /Reveal/);
    await expect(tv.getByTestId('tv-award-stat')).toBeVisible({ timeout: 15_000 });
    await expect(pad.locator('.desk-primary')).not.toHaveText(/Reveal/);
    const label = (await pad.locator('.desk-primary').textContent()) ?? '';
    if (/DECLASSIFIED/.test(label)) break;
    await primary(pad, /Next award/);
  }
  await primary(pad, /DECLASSIFIED/);
  await expect(tv.getByTestId('tv-declassified')).toHaveAttribute('data-step', '0');
  await settle(tv, 2000);
  await shot(tv, '25-tv-declassified-title');
  await pad.getByTestId('host-declassified-next').click();
  await expect(tv.getByTestId('tv-declassified')).toHaveAttribute('data-step', '1');
  await expect(tv.locator('[data-testid^="tv-dossier-"][data-status]')).toHaveCount(4);
  await expect(tv.getByTestId(`tv-dossier-${firstId}`)).toHaveAttribute('data-status', 'completed');
  await settle(tv, 3500);
  await shot(tv, '26-tv-declassified-dossier');
  for (const step of ['2', '3', '4']) {
    await pad.getByTestId('host-declassified-next').click();
    await expect(tv.getByTestId('tv-declassified')).toHaveAttribute('data-step', step);
  }
  await settle(tv, 2500);
  await shot(tv, '27-tv-secret-totals');
  await shot(pad, '28-ipad-declassified');
  await primary(pad, /night in numbers/i);
  await expect(tv.locator('[data-stage="retro"]')).toBeVisible({ timeout: 10_000 });
  await show.close();
});
