/** TV music: a bed chosen while the browser still blocks audio must start once Enable sound is clicked (fix, 9 Dec). */
import { expect, test } from './test';
import { openShow } from './fixtures';

test('TV lobby music starts after Enable sound, even if the loop loaded first (Chromium only: headless WebKit has no audio device)', async ({ browser }) => {
  const show = await openShow(browser, []);
  const tv = show.tv;
  await tv.addInitScript(() => {
    const AC = window.AudioContext;
    (window as unknown as { AudioContext: unknown }).AudioContext = class extends AC { constructor(...a: unknown[]) { super(...(a as [])); void this.suspend(); } };
    const w = window as unknown as { __loops: number };
    w.__loops = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a: unknown[]) {
      if (this.loop) w.__loops++;
      return start.apply(this, a as []);
    };
  });
  await tv.reload();
  await expect(tv.getByTestId('enable-sound')).toBeVisible();
  await tv.waitForTimeout(5000); // the lobby loop has long finished loading while sound is locked
  expect(await tv.evaluate(() => (window as unknown as { __loops: number }).__loops)).toBe(0);
  await tv.getByTestId('enable-sound').click();
  await expect.poll(() => tv.evaluate(() => (window as unknown as { __loops: number }).__loops), { timeout: 5000 }).toBe(1);
  await tv.waitForTimeout(1500);
  expect(await tv.evaluate(() => (window as unknown as { __loops: number }).__loops)).toBe(1); // never doubled
  await show.close();
});
