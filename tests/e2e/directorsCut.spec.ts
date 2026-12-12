import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, clearAllTv, clearTv, openForfeits, hostAct, openShow, primary, startGame01, type Show, settle } from './fixtures';

/**
 * Director's Cut (docs/16-directors-cut.md) — the social layer in a live game, then the final nine awards and
 * the ten-screen Night in Numbers. iPad-size host. Screenshots: test-screens/dc-<browser>-*.png.
 *   one-way Partners banner · Snitches Get Stitches (doubled to the grass) · compact forfeit badge during play ·
 *   forfeit panel · Buy Your Freedom confirm + TV toast over an active question · host Resume after a power ·
 *   host shots-owed controls · Most Wanted / Worst Student / Bonnie & Clyde · Night in Numbers → finale.
 */
test.use({ actionTimeout: 15_000 });

test('Director’s Cut: powers, forfeits, Buy Your Freedom, Resume, nine awards, ten statistics @webkit', async ({ browser, browserName }) => {
  test.setTimeout(420_000);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const show: Show = await openShow(browser, [
    { name: 'Lisey', colour: 'bubblegum' },
    { name: 'K-Dawg', colour: 'teal' },
    { name: 'Kiki', colour: 'sky' },
  ]);
  const { tv, players } = show;
  const [A, B, D] = players;
  const shot = (p: Page, n: string) => show.shot(p, `dc-${browserName}-${n}`);
  const padCtx = await browser.newContext({ viewport: { width: 1133, height: 744 }, hasTouch: true });
  show.contexts.push(padCtx);
  const pad = await padCtx.newPage();
  await pad.goto('/host');
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.getByTestId('host-desk')).toBeVisible();
  const S = { ...show, host: pad };
  const act = (a: Record<string, unknown>) => hostAct(S, a);
  await startGame01(S);

  // ---- Partners in Crime (one-way): Lisey → K-Dawg. Between questions: plays, then holds until Clear TV (10 Dec).
  await act({ type: 'test.givePower', contestantId: 'alise', kind: 'partners' });
  await A.page.getByTestId('powers-button').click();
  await A.page.getByTestId('power-use-partners').first().click();
  await A.page.getByTestId('power-target-keisha').click();
  await expect(tv.getByTestId('ov-power-activated')).toHaveAttribute('data-power', 'partners');
  await tv.waitForTimeout(6000);
  await expect(tv.getByTestId('ov-power-activated')).toBeVisible(); // held
  await clearTv(pad);
  await expect(tv.getByTestId('ov-power-activated')).toHaveCount(0);
  await expect(tv.getByTestId('tv-partners-direction')).toHaveText('LISEY → K-DAWG');
  await shot(tv, '01-tv-partners-banner');

  // ---- The host catches Lisey himself → Lisey's forfeit, shared with K-Dawg (her partner) — not the other way round.
  await act({ type: 'social', action: { type: 'ruleBreak', offenderId: 'alise', ruleId: '$firstRule', requestId: 'dc1' } });
  await expect(A.page.getByTestId('forfeit-badge')).toBeVisible({ timeout: 12_000 });
  await expect(B.page.getByTestId('forfeit-count')).toHaveText('1'); // the shared one
  await clearTv(pad);
  await act({ type: 'social', action: { type: 'ruleBreak', offenderId: 'keisha', ruleId: '$firstRule', requestId: 'dc2' } });
  await expect(B.page.getByTestId('forfeit-count')).toHaveText('2', { timeout: 12_000 });
  await expect(A.page.getByTestId('forfeit-count')).toHaveText('1'); // K-Dawg's own offence never touches Lisey
  await clearTv(pad);

  // ---- Snitches Get Stitches (Phase 4.2): nothing to punish when the Host caught K-Dawg himself; after Kiki's
  // credited call-out is found guilty, K-Dawg sends that forfeit to Kiki — doubled — and K-Dawg's is cancelled.
  await act({ type: 'test.givePower', contestantId: 'keisha', kind: 'snitches' });
  await B.page.getByTestId('forfeit-badge').click();
  await expect(B.page.getByTestId('react-snitches')).toHaveCount(0);
  await B.page.getByTestId('forfeit-badge').click();
  await expect(tv.getByTestId('tv-overlay')).toHaveCount(0); // earlier call-outs were cleared by the Host
  await act({ type: 'social', action: { type: 'verbalReport', offenderId: 'keisha', ruleId: '$firstRule', reporterId: 'keira', requestId: 'dc3' } });
  await expect(tv.getByTestId('ov-accusation')).toBeVisible();
  await pad.getByTestId('host-verdict-guilty').click();
  await pad.getByTestId('host-overlay-continue').click(); // the verdict holds until the Host clears it
  await expect(B.page.getByTestId('forfeit-count')).toHaveText('3', { timeout: 12_000 });
  await B.page.getByTestId('forfeit-badge').click();
  await expect(B.page.getByTestId('react-snitches')).toContainText('Kiki does it ×2');
  await B.page.getByTestId('react-snitches').click();
  await expect(tv.locator('[data-testid="ov-power-activated"][data-power="snitches"]')).toBeVisible({ timeout: 15_000 });
  await expect(tv.getByTestId('ov-power-activated')).toContainText('TWICE');
  await settle(tv, 2600);
  await shot(tv, '02-tv-snitches-double');
  await expect(B.page.getByTestId('forfeit-count')).toHaveText('2');
  await expect(D.page.getByTestId('forfeit-shots')).toHaveText(/2 shots outstanding/);
  await clearTv(pad);
  await expect(tv.getByTestId('ov-power-activated')).toHaveCount(0);

  // ---- During a live question: the compact badge never covers the game; the panel; Buy Your Freedom (−10), whose
  // announcement waits for the end of the question (it never interrupts play) and then holds until Clear TV.
  await pad.getByTestId('host-next').click();
  await pad.getByTestId('host-start-question').click();
  await expect(D.page.getByTestId('buzzer')).toBeVisible();
  await shot(A.page, '03-phone-badge-during-play');
  await A.page.getByTestId('forfeit-badge').click();
  await expect(A.page.getByTestId('forfeit-panel')).toBeVisible();
  await settle(A.page, 300);
  await shot(A.page, '04-phone-forfeit-panel');
  await A.page.getByTestId('buy-freedom').first().click();
  await shot(A.page, '05-phone-freedom-confirm');
  await expect(A.page.getByTestId('freedom-confirm')).toContainText('10 championship points');
  await A.page.getByTestId('freedom-confirm-yes').click();
  await expect(A.page.getByTestId('forfeit-card')).toHaveCount(0); // settled at once
  await expect(tv.getByTestId('ov-freedom')).toHaveCount(0); // not over a live question

  // ---- A power mid-question: the game freezes and the host gets an obvious Resume.
  await pad.getByTestId('host-next').click().catch(() => undefined);
  await act({ type: 'test.givePower', contestantId: 'keira', kind: 'silence' });
  await D.page.getByTestId('powers-button').click();
  await D.page.getByTestId('power-use-silence').first().click();
  await D.page.getByTestId('power-target-alise').click();
  await expect(tv.getByTestId('ov-power-activated')).toHaveAttribute('data-power', 'silence', { timeout: 12_000 });
  const resume = pad.getByTestId('host-overlay-continue');
  if (await resume.isVisible({ timeout: 4000 }).catch(() => false)) {
    await expect(resume).toContainText(/Resume|Continue/);
    await shot(pad, '07-ipad-resume');
    await resume.click();
  }
  await expect(tv.getByTestId('tv-effect-silence')).toBeVisible({ timeout: 12_000 });

  // ---- Host: the Forfeits section (top of the desk) — Served / Waive per obligation.
  await openForfeits(pad);
  await pad.getByTestId('host-ff-toggle-K-Dawg').click();
  await shot(pad, '08-ipad-shots-owed');
  // Resolve K-Dawg's shared Partners forfeit (Lisey already bought hers) → a Bonnie & Clyde event.
  const kdawg = pad.locator('[data-testid="host-owed-K-Dawg"]');
  while ((await kdawg.count()) > 0) await kdawg.first().getByTestId('host-shot-taken').click().then(() => pad.waitForTimeout(250));
  await act({ type: 'social', action: { type: 'headmaster', loserId: 'keira', requestId: 'hm1' } });
  await clearTv(pad); // each detention holds until the Host clears it (10 Dec)
  await pad.waitForTimeout(2600); // (a second detention within 2.5 s would be a duplicate)
  await act({ type: 'social', action: { type: 'headmaster', loserId: 'keira', requestId: 'hm2' } });
  await clearTv(pad);

  // Anything still held on the TV (the freedom announcement after its question, the silence power) is cleared.
  await clearAllTv(pad);
  // ---- The final awards (eight since The Wooden Spoon was removed; only the qualifying ones play).
  await act({ type: 'show.jumpToGame', gameIndex: lineupIndex('finish-that-lyric') + 1 });
  await clearAllTv(pad);
  await primary(pad, /Begin the awards/);
  const want: Record<string, string> = { 'Most Wanted': 'most-wanted', 'The Worst Student': 'worst-student', 'Bonnie & Clyde': 'bonnie-clyde' };
  const shown: string[] = [];
  for (let i = 0; i < 12; i++) {
    await expect(tv.getByTestId('tv-awards')).toBeVisible();
    if (shown.length) await expect(tv.getByTestId('tv-awards')).not.toHaveAttribute('data-award', shown[shown.length - 1]);
    const id = await tv.getByTestId('tv-awards').getAttribute('data-award');
    await primary(pad, /Reveal/);
    await expect(tv.getByTestId('tv-award-stat')).toBeVisible({ timeout: 15_000 });
    await tv.waitForTimeout(2500);
    if (id) shown.push(id);
    if (id && want[id]) await shot(tv, `09-tv-award-${want[id]}`);
    const label = (await pad.locator('.desk-primary').textContent()) ?? '';
    if (/DECLASSIFIED|Grand Finale/.test(label)) break;
    await primary(pad, /Next award/);
  }
  expect(shown.slice(0, 3)).toEqual(['Most Wanted', 'The Worst Student', 'Bonnie & Clyde']);
  // ---- Phase 3.3: DECLASSIFIED sits between the awards and Night in Numbers.
  await primary(pad, /DECLASSIFIED/);
  await expect(tv.getByTestId('tv-declassified')).toBeVisible();
  for (let i = 0; i < 4; i++) await pad.getByTestId('host-declassified-next').click();
  // ---- Night in Numbers: exactly ten screens, then the held wall of numbers.
  await primary(pad, /night in numbers/i);
  const seen: string[] = [];
  for (let i = 0; i < 400 && seen.length < 10; i++) {
    const stat = await tv.locator('[data-stage="retro"]').getAttribute('data-stat').catch(() => null);
    if (stat && !seen.includes(stat)) {
      seen.push(stat);
      if (['rounds', 'offences', 'duration'].includes(stat)) {
        await settle(tv, 1500);
        await shot(tv, `10-tv-retro-${seen.length}-${stat}`);
      }
    }
    await tv.waitForTimeout(150);
  }
  expect(seen).toEqual(['rounds', 'challenges', 'correct', 'buzzes', 'offences', 'detentions', 'accusations', 'bounties', 'powers', 'duration']);
  // 12 Dec: then the held "that was the night" wall, until the Host begins the Grand Finale.
  await expect(tv.locator('[data-stage="retro-hold"]')).toBeVisible({ timeout: 12_000 });
  await settle(tv, 3300);
  await shot(tv, '11-tv-that-was-the-night');
  await show.close();
});
