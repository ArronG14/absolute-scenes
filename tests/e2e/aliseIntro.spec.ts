import fs from 'node:fs';
import { expect, test, type Page } from './test';
import { SCREEN_DIR, SHOTS, openShow, primary } from './fixtures';
import { cleanData, kill9, spawnServer, waitHealthy, wdir, wport } from './server';

/**
 * Alise's cinematic introduction (producer, 11 Dec): with her REAL narration and the real cue sheet (no shortened
 * test timings), the TV plays the choreographed sequence over the narration, then the curtains part onto her
 * card; the ceremony's cues, applause and handover are unchanged. Needs the owner's git-ignored recording —
 * skipped on a machine without it. Screenshots (E2E_SHOTS=1): test-screens/alise-<browser>-*.png.
 */
const PORT = wport(3271);
const DATA = wdir('data/e2e-alise');
const REAL = 'media/show/introduce-alise.mp3';

test('Alise’s cinematic introduction plays over the real narration and ends in the curtain reveal @webkit', async ({ browser, browserName }) => {
  test.skip(!fs.existsSync(REAL), 'the owner’s narration is not on this machine');
  test.setTimeout(240_000);
  cleanData(DATA);
  const server = spawnServer(PORT, DATA, 'media/show', { QB_TEST_TIMINGS: '0' });
  try {
    await waitHealthy(PORT);
    const show = await openShow(browser, [{ name: 'Lady Lux', colour: 'plum' }, { name: 'K-Dawg', colour: 'cobalt' }, { name: 'Kiki', colour: 'mint' }], { baseURL: `http://localhost:${PORT}` });
    const { tv, host, players } = show;
    const shot = async (p: Page, n: string) => {
      if (SHOTS) await p.screenshot({ path: `${SCREEN_DIR}/alise-${browserName}-${n}.png` });
    };
    const seq = tv.getByTestId('alise-sequence');
    const at = async (sec: number) => expect.poll(async () => Number((await seq.getAttribute('data-t')) ?? 0), { timeout: 60_000, intervals: [100] }).toBeGreaterThanOrEqual(sec);
    await primary(host, /Start the show/);
    await host.getByTestId('host-skip-trailer').click();
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-person', 'alise', { timeout: 15_000 });
    await expect(seq).toBeVisible({ timeout: 10_000 });
    await expect(tv.getByTestId('ceremony-black')).toHaveCount(0); // the sequence replaces the black screen
    await at(2.0);
    await shot(tv, '01-number-one');
    await at(14.6);
    await shot(tv, '02-millionaire');
    await at(19.2);
    await shot(tv, '03-never');
    expect(await seq.textContent()).not.toMatch(/alise/i); // her name is the payoff — never shown before the reveal
    await at(38.8);
    await shot(tv, '04-expensive-chaos');
    await at(44.8);
    await expect(tv.getByTestId('intro-card')).toHaveCount(0); // still behind the curtain
    await shot(tv, '05-the-only');
    await at(46.0);
    await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'expensive-chaos'); // the curtains part onto her card
    await shot(tv, '06-curtains-part');
    await expect(seq).toHaveCount(0, { timeout: 5_000 }); // the layer gives way to the card
    await expect(tv.getByTestId('intro-name')).toContainText('Alise');
    await expect(tv.getByTestId('intro-nickname-text')).toHaveText('Lady Lux');
    await shot(tv, '07-card');
    // The ceremony carries on exactly as before: applause, then her live moment and the handover from her phone.
    await expect(players[0].page.getByTestId('ceremony-handover')).toBeVisible({ timeout: 20_000 });
    await show.close();
  } finally {
    kill9(server);
    cleanData(DATA);
  }
});
