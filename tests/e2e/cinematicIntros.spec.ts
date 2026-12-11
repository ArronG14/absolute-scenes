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
const REAL_K = 'media/show/introduce-keisha.mp3';
const REAL_R = 'media/show/introduce-keira.mp3';
const REAL_H = 'media/show/host-entrance.mp3';

test('all four cinematic introductions play over the real narrations and end in their reveals @webkit', async ({ browser, browserName }) => {
  test.skip(![REAL, REAL_K, REAL_R, REAL_H].every((f) => fs.existsSync(f)), 'the owner’s narrations are not on this machine');
  test.setTimeout(720_000);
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
    await players[0].page.getByTestId('ceremony-handover').click();

    // ---- Keisha: New York, an organised mess, and the 2 train.
    const kseq = tv.getByTestId('keisha-sequence');
    const kat = async (sec: number) => expect.poll(async () => Number((await kseq.getAttribute('data-t')) ?? 0), { timeout: 60_000, intervals: [100] }).toBeGreaterThanOrEqual(sec);
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-person', 'keisha', { timeout: 15_000 });
    await expect(kseq).toBeVisible({ timeout: 10_000 });
    await kat(2.8);
    await shot(tv, 'k01-number-two');
    await kat(26.5);
    await shot(tv, 'k02-national-emergency');
    expect(await kseq.textContent()).not.toMatch(/keisha/i); // her name is the payoff
    await kat(42.9);
    await shot(tv, 'k03-organised-mess');
    await kat(48.9);
    await expect(tv.getByTestId('intro-card')).toHaveCount(0); // the train hasn't opened yet
    await kat(49.9);
    await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'organised-mess'); // the doors open onto her card
    await shot(tv, 'k04-doors-open');
    await expect(kseq).toHaveCount(0, { timeout: 5_000 });
    await expect(tv.getByTestId('intro-name')).toContainText('Keisha');
    await expect(players[1].page.getByTestId('ceremony-handover')).toBeVisible({ timeout: 20_000 });
    await players[1].page.getByTestId('ceremony-handover').click();

    // ---- Keira: a daydream over Hounslow, and the aircraft window blind.
    const rseq = tv.getByTestId('keira-sequence');
    const rat = async (sec: number) => expect.poll(async () => Number((await rseq.getAttribute('data-t')) ?? 0), { timeout: 70_000, intervals: [100] }).toBeGreaterThanOrEqual(sec);
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-person', 'keira', { timeout: 15_000 });
    await expect(rseq).toBeVisible({ timeout: 10_000 });
    await rat(3.0);
    await shot(tv, 'r01-number-three');
    await rat(18.8);
    await shot(tv, 'r02-latin');
    expect(await rseq.textContent()).not.toMatch(/keira/i); // her name is the payoff
    await rat(47.8);
    await shot(tv, 'r03-barely-surviving');
    await rat(53.6);
    await expect(tv.getByTestId('intro-card')).toHaveCount(0); // the blind is still down
    await rat(54.5);
    await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'barely-surviving'); // the blind lifts onto her card
    await shot(tv, 'r04-window');
    await expect(rseq).toHaveCount(0, { timeout: 5_000 });
    await expect(tv.getByTestId('intro-name')).toContainText('Keira');
    await expect(players[2].page.getByTestId('ceremony-handover')).toBeVisible({ timeout: 20_000 });
    await players[2].page.getByTestId('ceremony-handover').click();

    // ---- The Host: the main event. Host-ready, he starts his own entrance, the arena escalates, the wall shatters.
    await host.getByTestId('host-start-my-intro').click();
    const hseq = tv.getByTestId('host-sequence');
    // (a sequence that has already finished counts as past any time)
    const hat = async (sec: number) => expect.poll(async () => ((await hseq.count()) ? Number((await hseq.getAttribute('data-t', { timeout: 1000 }).catch(() => '999')) ?? 0) : 999), { timeout: 100_000, intervals: [50] }).toBeGreaterThanOrEqual(sec);
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-person', 'host', { timeout: 15_000 });
    await expect(hseq).toBeVisible({ timeout: 10_000 });
    await hat(13.4);
    await shot(tv, 'h01-jamaica');
    await hat(25.9);
    await shot(tv, 'h02-olympic');
    await hat(59.9);
    await shot(tv, 'h03-king');
    expect(await hseq.textContent()).not.toMatch(/arron|gill/i); // his name is the payoff
    await hat(66.4);
    await shot(tv, 'h04-eighth-wonder');
    await hat(83.2);
    await expect(tv.getByTestId('intro-card')).toHaveCount(0); // still behind the wall (checked before the slow screenshot)
    await shot(tv, 'h05-arron');
    await hat(84.3);
    await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'calculated-chaos'); // the wall shatters onto his card
    await shot(tv, 'h06-shatter');
    await expect(hseq).toHaveCount(0, { timeout: 5_000 });
    // The stadium applause and the held card, then Continue show — unchanged.
    await expect(host.locator('.desk-primary')).toHaveText(/Continue show/, { timeout: 30_000 });
    await show.close();
  } finally {
    kill9(server);
    cleanData(DATA);
  }
});
