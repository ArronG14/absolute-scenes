/**
 * The Grand Finale (12 Dec, docs/30-grand-finale.md) in a real browser.
 *
 *  - With the REAL recordings (media/show/finale, git-ignored; skipped if absent): the three producer outcomes.
 *    Each plays the general introduction, the right third-place and champion recordings, and the decisive reveal
 *    lands on the measured onset of the spoken name (read from the audio clock). The Host's controls hold while a
 *    narration plays; nothing reveals a place early on the TV or the phones.
 *  - With NO recordings (empty media dir): the native fallback runs, the ceremony still completes.
 * Screenshots → test-screens/finale-*.png when E2E_SHOTS=1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { hostAct, openShow, SCREEN_DIR, SHOTS, type Show } from './fixtures';
import { cleanData, kill9, spawnServer, waitHealthy, wdir, wport } from './server';

const REAL = 'media/show';
const HAS_REAL = ['bfqoty_finale_intro', 'bfqoty_3_alise', 'bfqoty_3_keisha', 'bfqoty_3_keira', 'bfqoty_winner_alise', 'bfqoty_winner_keisha', 'bfqoty_winner_keira'].every((f) => fs.existsSync(path.join(REAL, 'finale', `${f}.mp3`)));
const whole = JSON.parse(fs.readFileSync('content/show/whole-show.json', 'utf8'));
const cues = (whole as { media: { finaleNarration: { cues: { third: Record<string, { name: number }>; winner: Record<string, { name: number }> } } } }).media.finaleNarration.cues;
const NAMES = [
  { name: 'Alise', colour: 'tomato' },
  { name: 'Keisha', colour: 'cobalt' },
  { name: 'Keira', colour: 'mint' },
];
const nameOf = (id: string) => NAMES[['alise', 'keisha', 'keira'].indexOf(id)].name;

test.describe.configure({ mode: 'serial' });

async function boot(port: number, dir: string, media: string) {
  cleanData(dir);
  const server = spawnServer(port, dir, media);
  await waitHealthy(port);
  return server;
}

async function toGrandFinale(show: Show, order: string[]) {
  const { tv, host } = show;
  if (await tv.getByTestId('enable-sound').isVisible()) await tv.getByTestId('enable-sound').click();
  await hostAct(show, { type: 'show.rehearseFinale', order });
  // End of Games → awards (none qualify on a clean slate) → skip DECLASSIFIED → Night in Numbers.
  await expect(tv.getByTestId('tv-end-of-games')).toBeVisible();
  await host.getByTestId('host-start-awards').click();
  await host.getByTestId('host-start-finale').first().click();
  await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'retro-intro');
  // The Host's control holds while the numbers play…
  await expect(host.getByTestId('host-finale-intro')).toBeDisabled();
  await expect(host.getByTestId('host-finale-intro')).toContainText('Playing');
}

const stage = (tv: Page) => tv.getByTestId('tv-finale').getAttribute('data-stage');
const attr = (tv: Page, a: string) => tv.getByTestId('tv-finale').getAttribute(a);

/** Waits for the reveal and returns where the recording was when the scene flipped. */
async function revealPos(tv: Page, revealStage: string, timeout: number) {
  await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', revealStage, { timeout });
  // The TV records the narration position of its FIRST revealed frame (independent of how fast we poll).
  const mark = (await tv.evaluate(() => document.documentElement.dataset.finaleReveal)) ?? '';
  return { pos: Number(mark.split(':')[1]), which: mark.split(':')[0], audio: await attr(tv, 'data-audio'), file: await attr(tv, 'data-narration') };
}

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SCREEN_DIR}/finale-${name}.png` });
};

test.describe('Grand Finale with the real recordings', () => {
  test.skip(!HAS_REAL, 'The finale recordings are not on this machine (media/show/finale)');
  const PORT = wport(3960);
  const DIR = wdir('data/e2e-finale-real');
  let server: ReturnType<typeof spawnServer>;
  test.beforeAll(async () => {
    server = await boot(PORT, DIR, REAL);
  });
  test.afterAll(() => kill9(server));

  for (const [i, order] of [['alise', 'keisha', 'keira'], ['keira', 'alise', 'keisha'], ['keisha', 'keira', 'alise']].entries()) {
    test(`outcome ${i + 1}: ${order.map(nameOf).join(' > ')} — right recordings, reveals on the names`, async ({ browser }) => {
      test.setTimeout(420_000);
      const show = await openShow(browser, NAMES, { baseURL: `http://localhost:${PORT}` });
      const { tv, host, players } = show;
      const errors: string[] = [];
      tv.on('pageerror', (e) => errors.push(e.message));
      const [first, second, third] = order;
      await toGrandFinale(show, order);
      if (i === 0) {
        await tv.waitForTimeout(2600);
        await shot(tv, 'nin-opener');
        await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'retro', { timeout: 10_000 });
        await tv.waitForTimeout(3000);
        await shot(tv, 'nin-chapter1');
        await tv.waitForTimeout(6200 * 3);
        await shot(tv, 'nin-chapter4');
      }
      // Recovery path from the desk: Skip ahead past the rest of the numbers.
      await hostAct(show, { type: 'show.finaleStep', step: 'intro', force: true });
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-narration', 'bfqoty_finale_intro.mp3');
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-audio', 'file', { timeout: 8000 });
      if (i === 0) {
        await tv.waitForTimeout(9000);
        await shot(tv, 'intro-forge');
        await tv.waitForTimeout(13_000);
        await shot(tv, 'intro-triptych');
      }
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'intro-hold', { timeout: 70_000 });
      if (i === 0) await shot(tv, 'intro-hold');
      // Nothing reveals a place yet, anywhere.
      for (const p of players) expect(await p.page.content()).not.toMatch(/Third place|Grand Champion/);
      expect(await tv.getByTestId('tv-third-person').count()).toBe(0);

      // ---- Third place
      await expect(host.getByTestId('host-reveal-third')).toBeEnabled({ timeout: 10_000 });
      await host.getByTestId('host-reveal-third').click();
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-narration', `bfqoty_3_${third}.mp3`);
      if (i === 0) {
        await tv.waitForTimeout(14_000);
        await shot(tv, 'third-roulette');
      }
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'third-hush', { timeout: 60_000 });
      if (i === 0) await shot(tv, 'third-hush');
      expect(await tv.getByTestId('tv-third-person').count()).toBe(0);
      const r3 = await revealPos(tv, 'third-reveal', 15_000);
      expect(r3.which).toBe('third');
      expect(r3.audio).toBe('file');
      // The reveal is the first frame at/after the measured onset of the name (one ~50 ms frame + scheduling).
      expect(r3.pos).toBeGreaterThanOrEqual(cues.third[third].name);
      expect(r3.pos - cues.third[third].name).toBeLessThan(0.35);
      await expect(tv.getByTestId('tv-third-person')).toHaveAttribute('data-name', nameOf(third));
      if (i === 0) {
        await tv.waitForTimeout(1500);
        await shot(tv, 'third-reveal');
      }
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'contenders', { timeout: 20_000 });
      if (i === 0) await shot(tv, 'contenders');
      for (const id of order.slice(0, 2)) await expect(tv.getByTestId(`tv-contender-${nameOf(id)}`)).toBeVisible();

      // ---- The champion (a double tap never starts a second announcement)
      await expect(host.getByTestId('host-reveal-champion')).toBeEnabled({ timeout: 10_000 });
      await host.getByTestId('host-reveal-champion').click();
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-narration', `bfqoty_winner_${first}.mp3`);
      await expect(hostAct(show, { type: 'show.finaleStep', step: 'champion', force: true })).rejects.toThrow(/Already done/);
      if (i === 0) {
        await tv.waitForTimeout(30_000);
        await shot(tv, 'champion-build');
        await tv.waitForTimeout(29_000);
        await shot(tv, 'champion-escalate');
      }
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'champion-hush', { timeout: 95_000 });
      if (i === 0) await shot(tv, 'champion-hush');
      expect(await tv.getByTestId('tv-champion-name').count()).toBe(0);
      const r1 = await revealPos(tv, 'champion-reveal', 15_000);
      expect(r1.which).toBe('champion');
      expect(r1.audio).toBe('file');
      expect(r1.pos).toBeGreaterThanOrEqual(cues.winner[first].name);
      expect(r1.pos - cues.winner[first].name).toBeLessThan(0.35);
      await expect(tv.getByTestId('tv-champion-name')).toHaveText(nameOf(first));
      await expect(tv.getByTestId('tv-runner-up')).toContainText(nameOf(second));
      if (i === 0) {
        await tv.waitForTimeout(2500);
        await shot(tv, 'champion-crowned');
      }
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'champion', { timeout: 20_000 });
      if (i === 0) await shot(tv, 'champion-held');

      // ---- Standings → credits; nothing closes by itself.
      await expect(host.getByTestId('host-final-standings')).toBeEnabled({ timeout: 15_000 });
      await host.getByTestId('host-final-standings').click();
      await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'standings');
      for (const id of order) await expect(tv.getByTestId(`tv-podium-${nameOf(id)}`)).toBeVisible();
      if (i === 0) {
        await tv.waitForTimeout(4500);
        await shot(tv, 'standings');
      }
      await expect(host.getByTestId('host-credits')).toBeEnabled({ timeout: 10_000 });
      await host.getByTestId('host-credits').click();
      await expect(tv.getByTestId('tv-credits')).toBeVisible();
      expect(errors).toEqual([]);
      await show.close();
    });
  }
});

test.describe('Grand Finale without recordings (audio failure)', () => {
  const PORT = wport(3961);
  const DIR = wdir('data/e2e-finale-empty');
  let server: ReturnType<typeof spawnServer>;
  test.beforeAll(async () => {
    fs.mkdirSync('data/e2e-show-media-empty', { recursive: true });
    server = await boot(PORT, DIR, 'data/e2e-show-media-empty');
  });
  test.afterAll(() => kill9(server));

  test('the native fallback runs and the ceremony completes; a reload mid-reveal never re-reveals early', async ({ browser }) => {
    test.setTimeout(180_000);
    const show = await openShow(browser, NAMES, { baseURL: `http://localhost:${PORT}` });
    const { tv, host } = show;
    await toGrandFinale(show, ['keisha', 'keira', 'alise']);
    await hostAct(show, { type: 'show.finaleStep', step: 'intro', force: true });
    await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-audio', 'fallback');
    await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'intro-hold', { timeout: 20_000 });
    await expect(host.getByTestId('host-reveal-third')).toBeEnabled({ timeout: 10_000 });
    await host.getByTestId('host-reveal-third').click();
    // A reload during the build: the TV rejoins the same moment (no reveal yet).
    await tv.waitForTimeout(2500);
    await tv.reload();
    expect(['third-build', 'third-lead', 'third-hush']).toContain(await stage(tv));
    expect(await tv.getByTestId('tv-third-person').count()).toBe(0);
    await expect(tv.getByTestId('tv-third-person')).toHaveAttribute('data-name', 'Alise', { timeout: 20_000 });
    await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'contenders', { timeout: 25_000 });
    await expect(host.getByTestId('host-reveal-champion')).toBeEnabled({ timeout: 10_000 });
    await host.getByTestId('host-reveal-champion').click();
    await expect(tv.getByTestId('tv-champion-name')).toHaveText('Keisha', { timeout: 25_000 });
    await expect(tv.getByTestId('tv-runner-up')).toContainText('Keira');
    // A reload after the reveal lands on the held champion (no replay of the build-up).
    await tv.waitForTimeout(6000);
    await tv.reload();
    await expect(tv.getByTestId('tv-champion-name')).toHaveText('Keisha');
    await expect(host.getByTestId('host-final-standings')).toBeEnabled({ timeout: 20_000 });
    await host.getByTestId('host-final-standings').click();
    await expect(tv.getByTestId('tv-podium-Alise')).toBeVisible();
    await show.close();
  });
});
