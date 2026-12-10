import { expect, test, type Page } from './test';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, hostAct, openShow, primary, runCeremony, type Show, settle } from './fixtures';

/**
 * Phase 4.1 acceptance B — targeted social play, iPad-size host. Screenshots: test-screens/p41-<browser>-*.png.
 *   three ordinary House Rules (TV board, phone sheet) + the separate Headmaster Rule · a fourth rule replaces one
 *   · RULE BREAK! with "Caught by" (default the Host) · a credited verbal report → TV "Caught by" → contextual
 *   VAR → Guilty · a verbal bounty claim · a duplicate dismissed without penalty.
 */
test.use({ actionTimeout: 15_000 });

/** A contestant uses Executive Order to write a House Rule (between games); the Host approves it on the desk. */
async function writeRule(S: Show, pad: Page, who: number, title: string, replace?: string) {
  const p = S.players[who].page;
  await hostAct(S, { type: 'test.givePower', contestantId: ['alise', 'keisha', 'keira'][who], kind: 'executive' });
  await p.getByTestId('powers-button').click();
  await p.getByTestId('power-use-executive').first().click();
  await expect(p.getByTestId('privilege-card')).toHaveAttribute('data-status', 'open');
  await p.getByTestId('privilege-title').fill(title);
  await p.getByTestId('privilege-text').fill(`${title}: everyone, all night.`);
  if (replace) await p.getByTestId(`privilege-replace-${replace}`).check();
  await p.getByTestId('privilege-submit').click();
  await pad.getByTestId('host-approve-rule').click();
  await hostAct(S, 'dismissFront'); // the proclamation holds until the Host continues
}

test('Phase 4.1: three House Rules, verbal reports with credit, verbal bounty, duplicates @webkit', async ({ browser, browserName }) => {
  test.setTimeout(360_000);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const show: Show = await openShow(browser, [
    { name: 'Lisey', colour: 'bubblegum' },
    { name: 'K-Dawg', colour: 'teal' },
    { name: 'Kiki', colour: 'tangerine' },
  ]);
  const { tv, players } = show;
  const [A, B] = players;
  const shot = (p: Page, n: string) => show.shot(p, `p41-${browserName}-${n}`);
  const padCtx = await browser.newContext({ viewport: { width: 1133, height: 744 }, hasTouch: true });
  show.contexts.push(padCtx);
  const pad = await padCtx.newPage();
  await pad.goto('/host');
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.getByTestId('host-desk')).toBeVisible();
  const S = { ...show, host: pad };

  // ---- Opening to LEFT HAND ONLY; the House Rules explainer says three.
  await primary(pad, /Start the show/);
  await pad.getByTestId('host-skip-trailer').click();
  await runCeremony(S, { fast: true });
  await primary(pad, /Headmaster Rule/);
  await primary(pad, /House Rules/);
  await expect(tv.getByTestId('tv-house-rules-intro')).toBeVisible();
  await settle(tv, 2500);
  await shot(tv, '01-tv-house-rules-intro');
  await pad.getByTestId('host-first-rule').click();
  await hostAct(S, 'dismissFront');

  // ---- Rules 2 and 3 fit; the fourth must replace one.
  await writeRule(S, pad, 0, 'NO NAMES');
  await writeRule(S, pad, 1, 'POSH VOICES');
  await A.page.getByTestId('rules-button').click();
  await expect(A.page.getByTestId('rules-sheet-rule-3')).toBeVisible();
  await shot(A.page, '02-phone-three-rules');
  await A.page.getByTestId('rules-close').click();
  await hostAct(S, { type: 'social', action: { type: 'overlay', kind: 'houseRules' } });
  await expect(tv.getByTestId('ov-house-rules')).toBeVisible();
  await settle(tv, 1500);
  await shot(tv, '03-tv-three-rules-board');
  await hostAct(S, 'dismissFront');
  await writeRule(S, pad, 2, 'NO PHONES', 'POSH VOICES');
  await A.page.getByTestId('rules-button').click();
  await expect(A.page.locator('[data-testid^="rules-sheet-rule-"]')).toHaveCount(3);
  await expect(A.page.getByTestId('rules-sheet')).toContainText('NO PHONES');
  await expect(A.page.getByTestId('rules-sheet')).not.toContainText('POSH VOICES');
  await A.page.getByTestId('rules-close').click();

  // ---- Into Game 1.
  await pad.getByTestId('host-wheel-skip').click();
  await primary(pad, /Game 1/);
  await pad.getByTestId('host-show-demo').click();
  await pad.getByTestId('host-demo-skip').click();
  await pad.getByTestId('host-start-game').click();
  await expect(tv.getByTestId('stage-intro')).toBeVisible();

  // ---- A credited verbal report: offender → rule step with "Caught by" (default: the Host) → K-Dawg → rule.
  await pad.getByTestId('host-fab-rule-break').click();
  await pad.getByTestId(`host-rb-who-${A.name}`).click();
  await expect(pad.getByTestId('host-rb-by-host')).toHaveAttribute('aria-pressed', 'true');
  await expect(pad.getByTestId(`host-rb-by-${A.name}`)).toHaveCount(0); // never the offender
  await pad.getByTestId(`host-rb-by-${B.name}`).click();
  await shot(pad, '04-ipad-caught-by');
  await pad.getByTestId('host-rb-rule-1').click();
  await expect(tv.getByTestId('ov-accusation')).toBeVisible();
  await expect(tv.getByTestId('ov-reporter')).toContainText(B.name);
  await settle(tv, 1200);
  await shot(tv, '05-tv-caught-by');
  await shot(pad, '06-ipad-verbal-verdict');
  await pad.getByTestId('host-case-var').click();
  await expect(tv.getByTestId('ov-case-var')).toBeVisible();
  await pad.getByTestId('host-verdict-guilty').click();
  await expect(tv.getByTestId('ov-accusation')).toHaveAttribute('data-verdict', 'guilty');
  await expect(A.page.getByTestId('forfeit-badge')).toBeVisible({ timeout: 12_000 });

  // ---- A duplicate of the same incident is dismissed: no penalty.
  await pad.getByTestId('host-overlay-continue').click(); // the verdict card holds until the Host clears it
  await pad.getByTestId('host-fab-rule-break').click();
  await pad.getByTestId(`host-rb-who-${A.name}`).click();
  await pad.getByTestId(`host-rb-by-${players[2].name}`).click();
  await pad.getByTestId('host-rb-rule-1').click();
  await expect(pad.getByTestId('host-case-dismiss')).toBeVisible();
  await pad.getByTestId('host-case-dismiss').click();
  await expect(pad.getByTestId('host-verdicts')).toHaveCount(0);
  await expect(tv.getByTestId('ov-accusation')).toHaveCount(0);

  // ---- A verbal bounty claim: the bounty toggle only appears for the bounty's target and a contestant reporter.
  await hostAct(S, { type: 'social', action: { type: 'placeBounty', targetId: 'keisha', reward: 20 } });
  await expect(tv.getByTestId('ov-bounty')).toBeVisible(); // the wanted poster plays and holds (10 Dec)…
  await pad.getByTestId('host-overlay-continue').click();
  await expect(tv.getByTestId('ov-bounty-tutorial')).toBeVisible(); // …then the first-bounty explainer, which holds
  await pad.getByTestId('host-overlay-continue').click();
  await expect(tv.getByTestId('tv-overlay')).toHaveCount(0);
  await pad.getByTestId('host-fab-rule-break').click();
  await pad.getByTestId(`host-rb-who-${B.name}`).click();
  await expect(pad.getByTestId('host-rb-bounty')).toHaveCount(0); // the Host himself can't claim it
  await pad.getByTestId(`host-rb-by-${A.name}`).click();
  await pad.getByTestId('host-rb-bounty').click();
  await shot(pad, '07-ipad-verbal-bounty');
  await pad.getByTestId('host-rb-rule-1').click();
  await expect(tv.getByTestId('ov-accusation')).toContainText('Bounty claim');
  await pad.getByTestId('host-verdict-guilty').click();
  await expect(tv.getByTestId('ov-verdict')).toContainText(`+20 to ${A.name}`);
  await settle(tv, 1000);
  await shot(tv, '08-tv-verbal-bounty-claimed');
  await show.close();
});
