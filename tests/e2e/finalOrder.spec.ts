import { expect, test, type Page } from './test';
import fs from 'node:fs';
import { lineupIndex } from '../../src/config/show';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, SHOTS, hostBtn, jumpToGame, openShow, type Player } from './fixtures';
import { spawnServer, waitHealthy, wport, wdir } from './server';

/**
 * Final production amendment (10 Dec 2026) against the REAL default show: whole-show.json → disabledGames
 * (Back Chat and Finish That Lyric off), HTTPS still running on the laptop. Everyone — TV, Host, three phones —
 * joins over plain http on the laptop's LAN address (a NON-secure context in the browser, like an iPhone on
 * http://192.168.x.x without a certificate): registration with a photo, the QR, sockets, reload, rehearsal
 * navigation (ten games only) and Perfect Timing's on-phone timing.
 *
 * Automated browsers are NOT physical iPhones/iPads: Safari on the real devices still needs a check.
 */
test.use({ actionTimeout: 15_000 });

const PORT = wport(3261);
const DATA = wdir('data/e2e-final-order');
const DEFAULT_OFF = (JSON.parse(fs.readFileSync('content/show/whole-show.json', 'utf8')).disabledGames as string[]).join(',');

let server: ReturnType<typeof spawnServer>;
let LAN: string | undefined;
test.beforeAll(async () => {
  fs.rmSync(DATA, { recursive: true, force: true });
  server = spawnServer(PORT, DATA, 'data/e2e-show-media', { QB_DISABLED_GAMES: DEFAULT_OFF, QB_HTTPS: '1' });
  await waitHealthy(PORT);
  for (let i = 0; i < 40; i++) {
    const h = await fetch(`http://localhost:${PORT}/api/health`).then((r) => r.json());
    if (h.httpsPort) {
      LAN = h.lan[0];
      break;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
});
test.afterAll(() => {
  try {
    process.kill(-server.pid!, 'SIGKILL');
  } catch {
    /* gone */
  }
});

async function makePhoto(page: Page, file: string) {
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1200;
    const g = c.getContext('2d')!;
    g.fillStyle = 'hsl(200 70% 55%)';
    g.fillRect(0, 0, 900, 1200);
    g.fillStyle = '#f2c9a0';
    g.beginPath();
    g.arc(450, 470, 230, 0, Math.PI * 2);
    g.fill();
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
}

test('Default show over plain http: ten games, no Back Chat/06B, no certificate needed, Perfect Timing timing works @webkit', async ({ browser, browserName }) => {
  test.setTimeout(180_000);
  expect(DEFAULT_OFF.split(',').sort()).toEqual(['back-chat', 'finish-that-lyric']);
  // HTTPS is still offered by the laptop (kept for re-enabling Back Chat)…
  const health = await fetch(`http://localhost:${PORT}/api/health`).then((r) => r.json());
  expect(health.httpsPort).toBe(PORT + 443);
  test.skip(!LAN, 'No LAN address on this machine: the non-secure path needs one');
  const BASE = `http://${LAN}:${PORT}`;
  const shot = async (p: Page, n: string) => {
    if (SHOTS) await p.screenshot({ path: `${SCREEN_DIR}/final-${browserName}-${n}.png` });
  };
  const errors: string[] = [];

  // ---- Rehearsal navigation (iPad over http): the ten enabled games + the ending, never Back Chat or 06B.
  const padCtx = await browser.newContext({ viewport: { width: 1133, height: 744 }, baseURL: BASE });
  const pad = await padCtx.newPage();
  pad.on('pageerror', (e) => errors.push(`pad: ${e.message}`));
  await pad.goto('/host');
  expect(await pad.evaluate(() => window.isSecureContext)).toBe(false);
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.locator('.host-header')).toBeVisible();
  await pad.getByRole('button', { name: /Scores, devices/ }).click();
  await pad.getByTestId('host-enter-rehearsal').click();
  await pad.getByTestId('host-enter-rehearsal-confirm').click();
  await expect(pad.getByTestId('host-jump-select')).toBeVisible({ timeout: 15_000 });
  const options = (await pad.getByTestId('host-jump-select').locator('option').allTextContents()).slice(1);
  expect(options).toEqual([
    '01 · The Big Fat Quiz of 2026', '02 · Bullshit or Britain', '03 · Out of Order', '04 · A Shot in the Dark', '05 · The Connection',
    '06 · Outlasted', '07 · Name That Tune', '08 · Perfect Timing', '09 · The Specialist Round', '10 · The Blind Bet', 'Awards & finale',
  ]);
  await shot(pad, '01-ipad-rehearsal-nav');
  await pad.getByTestId('host-exit-rehearsal').click();
  await expect(pad.getByTestId('host-exit-rehearsal')).toHaveCount(0);
  await padCtx.close();

  // ---- The live show, everyone on the LAN address over http (photo on the first phone).
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const photo = `${SCREEN_DIR}/final-face-${browserName}.jpg`;
  const scratch = await browser.newPage();
  await makePhoto(scratch, photo);
  await scratch.close();
  const show = await openShow(browser, [
    { name: 'Lisey', colour: 'tomato' },
    { name: 'K-Dawg', colour: 'cobalt' },
    { name: 'Kiki', colour: 'mint' },
  ], { baseURL: BASE, photos: [photo, undefined, undefined] });
  const { tv, host, players } = show;
  for (const p of [tv, host, ...players.map((x) => x.page)]) p.on('pageerror', (e) => errors.push(e.message));
  // The QR is plain http on the laptop's own port: no certificate, no HTTPS warning page.
  expect(show.joinUrl).toBe(`http://${LAN}:${PORT}/play?s=${show.joinUrl.split('s=')[1]}`);
  for (const p of players) {
    expect(await p.page.evaluate(() => window.isSecureContext)).toBe(false);
    expect(new URL(p.page.url()).protocol).toBe('http:');
  }
  // The photo went up over http and is stored for the live show.
  expect(fs.readdirSync(`${DATA}/portraits/live`).filter((f) => f.endsWith('.jpg'))).toHaveLength(1);
  // Reload: the phone comes straight back as itself (session token in localStorage, socket reconnects).
  await players[0].page.reload();
  await expect(players[0].page.getByTestId('player-name')).toHaveText('Lisey');
  await shot(players[0].page, '02-phone-http-registered');

  // ---- Perfect Timing's Fastest Finger over http: GO only on the phones, times measured there.
  const down = (p: Player, id: string) => p.page.getByTestId(id).dispatchEvent('pointerdown');
  await jumpToGame(show, lineupIndex('perfect-timing'), false);
  await hostBtn(host, 'host-start-game').click();
  await expect(tv.getByTestId('pt-tv')).toHaveAttribute('data-stage', 'ffIntro');
  await hostBtn(host, 'host-pt-ff-arm').click();
  for (const p of players) {
    await expect(p.page.getByTestId('pt-react')).toHaveAttribute('data-state', 'go', { timeout: 12_000 });
    await p.page.waitForTimeout(120);
    await down(p, 'pt-react');
  }
  await expect(host.getByTestId('host-pt-play').getByTestId('pt-react')).toHaveAttribute('data-state', 'go', { timeout: 12_000 });
  await host.getByTestId('host-pt-play').getByTestId('pt-react').dispatchEvent('pointerdown'); // Beat the Host
  await expect(tv.getByText('The results are in')).toBeVisible();
  await hostBtn(host, 'host-pt-ff-reveal').click();
  for (const n of ['Lisey', 'K-Dawg', 'Kiki']) await expect(tv.getByTestId(`pt-react-ms-${n}`)).toContainText('ms', { timeout: 10_000 });
  await shot(tv, '03-tv-reaction-over-http');

  expect(errors).toEqual([]);
  await show.close();
});
