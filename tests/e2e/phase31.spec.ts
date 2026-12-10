import { chromium, expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, jumpToGame, openShow, type Show, settle, SHOTS } from './fixtures';
import { spawnServer, waitHealthy, wport, wdir } from './server';

/**
 * Phase 3.1 (docs/15-phase-3-1.md) with Back Chat RE-ENABLED by configuration
 * (it is off in the default show since 10 Dec — see finalOrder.spec): 06B
 * switched off, HTTPS on, Back Chat with a private family file. Recordings: real
 * speech fixtures. WebKit and Chromium both run a real AAC/MP4 recording
 * (what iPhones produce) through the phone's own decode → WAV → upload path
 * (window.__qbTestTake stands in for the microphone, which automation can't
 * provide on WebKit); a Chromium-only test also drives a real MediaRecorder
 * from a fake microphone device. Screenshots: test-screens/p31-<browser>-*.
 *
 * Automated browsers are NOT physical iPhones: microphone permission,
 * headphone routing and the HTTPS trust prompt still need the real devices.
 */
test.use({ actionTimeout: 15_000 });

const PORT = wport(3241);
const DATA = wdir('data/e2e-p31');
const FAMILY = ['Fam Test Alpha', 'Fam Test Bravo', 'Fam Test Charlie'];
const AAC = fs.readFileSync('tests/fixtures/audio/speech-aac.m4a').toString('base64');

let server: ReturnType<typeof spawnServer>;
test.beforeAll(async () => {
  fs.rmSync(DATA, { recursive: true, force: true });
  fs.mkdirSync(`${DATA}/private`, { recursive: true });
  fs.writeFileSync(`${DATA}/private/back-chat-family.json`, JSON.stringify({ names: FAMILY }));
  server = spawnServer(PORT, DATA, 'data/e2e-show-media', { QB_DISABLED_GAMES: 'finish-that-lyric', QB_HTTPS: '1' });
  await waitHealthy(PORT);
});
test.afterAll(() => {
  try {
    process.kill(-server.pid!, 'SIGKILL');
  } catch {
    /* gone */
  }
});

const BASE = `http://localhost:${PORT}`;
/** The host's own state view (as the iPad receives it), over a raw socket. */
async function hostView(host: Page): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const token = await host.evaluate(() => localStorage.getItem('qb.token.host'));
  return host.evaluate(async (token) => {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    await new Promise((r) => (ws.onopen = r));
    const view = await new Promise((resolve) => {
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.t === 'state' && m.view.role === 'host') resolve(m.view);
      };
      ws.send(JSON.stringify({ t: 'hello', token, page: 'test' }));
    });
    ws.close();
    return view;
  }, token);
}

/** Fetches a Back Chat recording as this page's device; returns HTTP status and 16-bit samples. */
async function fetchSamples(page: Page, tokenKey: string, clipId: string, kind: string) {
  return page.evaluate(
    async ({ tokenKey, clipId, kind }) => {
      const token = localStorage.getItem(tokenKey) ?? '';
      const res = await fetch(`/api/backchat/audio?clip=${clipId}&kind=${kind}`, { headers: { 'x-qb-token': token } });
      if (!res.ok) return { status: res.status, samples: [] as number[] };
      const buf = new DataView(await res.arrayBuffer());
      const out: number[] = [];
      for (let i = 44; i + 1 < buf.byteLength; i += 2) out.push(buf.getInt16(i, true));
      return { status: res.status, samples: out };
    },
    { tokenKey, clipId, kind },
  );
}

async function giveTake(page: Page) {
  await page.evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    (globalThis as { __qbTestTake?: Blob }).__qbTestTake = new Blob([bytes], { type: 'audio/mp4' });
  }, AAC);
}

async function record(page: Page, prefix = 'bc-rec') {
  await page.getByTestId(`${prefix}-start`).click();
  await page.waitForTimeout(300);
  await page.getByTestId(`${prefix}-stop`).click();
  await page.getByTestId(`${prefix}-submit`).click();
}

/** The guesser's ONE attempt: start, stop — it's sent automatically (no submit, no retake). */
async function attempt(page: Page) {
  await page.getByTestId('bc-rec-start').click();
  await page.waitForTimeout(300);
  await page.getByTestId('bc-rec-stop').click();
  await expect(page.getByTestId('bc-ready-done')).toBeVisible();
}

/** Which phone is guessing (its champion picker is showing). */
async function guesserIndex(show: Show) {
  for (let tries = 0; tries < 40; tries++) {
    for (let i = 0; i < 3; i++) if (await show.players[i].page.getByTestId('bc-phone-champion').isVisible().catch(() => false)) return i;
    await show.tv.waitForTimeout(250);
  }
  throw new Error('No guesser found');
}

test('Phase 3.1 (Back Chat on): rehearsal navigation without 06B; HTTPS + certificate; lineup on the TV', async ({ browser, browserName }) => {
  const res = await fetch(`${BASE}/api/health`).then((r) => r.json());
  expect(res.httpsPort).toBe(PORT + 443);
  expect((await fetch(`${BASE}/ca`)).headers.get('content-type')).toContain('x509');
  const ctx = await browser.newContext({ viewport: { width: 1133, height: 744 }, baseURL: BASE, ignoreHTTPSErrors: true });
  const pad = await ctx.newPage();
  // The same app over HTTPS (secure context → microphones allowed).
  await pad.goto(`https://localhost:${PORT + 443}/host`);
  expect(await pad.evaluate(() => window.isSecureContext)).toBe(true);
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.locator('.host-header')).toBeVisible();
  await pad.getByRole('button', { name: /Scores, devices/ }).click();
  await pad.getByTestId('host-enter-rehearsal').click();
  await pad.getByTestId('host-enter-rehearsal-confirm').click();
  await expect(pad.getByTestId('host-jump-select')).toBeVisible({ timeout: 15_000 });
  const options = await pad.getByTestId('host-jump-select').locator('option').allTextContents();
  expect(options.join('|')).not.toMatch(/6B|Finish That Lyric/);
  expect(options.join('|')).toMatch(/Back Chat/);
  if (SHOTS) await pad.screenshot({ path: `${SCREEN_DIR}/p31-${browserName}-01-ipad-rehearsal-nav.png` });
  await pad.getByTestId('host-exit-rehearsal').click();
  await ctx.close();
});

test('Phase 3.1 Back Chat: demo, champion, seat, secret recording, reversal, one attempt, casino, reveal, verdicts, family 20 @webkit', async ({ browser, browserName }) => {
  test.setTimeout(420_000);
  const show = await openShow(browser, [
    { name: 'Lisey', colour: 'bubblegum' },
    { name: 'K-Dawg', colour: 'teal' },
    { name: 'Kiki', colour: 'tangerine' },
  ], { baseURL: BASE });
  const { tv, host, players } = show;
  const shot = (p: Page, n: string) => show.shot(p, `p31-${browserName}-${n}`);
  expect(show.joinUrl).toMatch(/^https:\/\//); // the QR sends phones to the secure page
  await host.setViewportSize({ width: 1133, height: 744 });
  for (const p of [host, ...players.map((x) => x.page)]) await giveTake(p);
  const enable = tv.getByTestId('enable-sound');
  if (await enable.isVisible()) await enable.click();

  // ---- Title → demo (5 steps) → ready card
  await jumpToGame(show, lineupIndex('back-chat'), false);
  await settle(tv, 2500);
  await shot(tv, '02-tv-ready-card');
  await host.getByTestId('host-demo-again').click();
  await expect(tv.getByTestId('tv-demo')).toBeVisible();
  {
    for (let i = 0; i < 5; i++) {
      await settle(tv, 4200);
      await shot(tv, `03-tv-demo-${i + 1}`);
      const next = host.getByTestId('host-demo-next');
      if (await next.isVisible().catch(() => false)) {
        await next.click();
        await expect(tv.getByTestId('tv-demo')).toHaveAttribute('data-step', String(i + 2)); // the step really moved on
      } else break;
    }
    const skip = host.getByTestId('host-demo-skip');
    if (await skip.isVisible().catch(() => false)) await skip.click();
  }
  if (!(await tv.getByTestId('tv-game-ready').isVisible())) await host.locator('.desk-primary').click(); // last step → ready
  await expect(tv.getByTestId('tv-game-ready')).toBeVisible();
  await settle(tv, 2500);
  await shot(tv, '02-tv-ready-card');
  await host.getByTestId('host-start-game').click();
  await expect(tv.getByTestId('bc-tv')).toBeVisible();

  // ---- Turn 1: a contestant champion, correct, with bets
  let gi = await guesserIndex(show);
  let G = players[gi];
  let others = players.filter((_, i) => i !== gi);
  await shot(G.page, '04-phone-champion-pick');
  await shot(tv, '05-tv-choosing');
  await G.page.getByTestId(`bc-champion-${['alise', 'keisha', 'keira'][players.indexOf(others[0])]}`).click();
  await expect(tv.getByTestId('bc-tv')).toHaveAttribute('data-stage', 'seat');
  await settle(tv, 900);
  await shot(tv, '06-tv-guessing-seat');
  await shot(G.page, '07-phone-seat');
  // Nobody has the name before the seat is confirmed.
  for (const p of players) await expect(p.page.getByTestId('bc-secret-name')).toHaveCount(0);
  await host.getByTestId('host-bc-seat-ready').click();
  const champ = others[0];
  await expect(champ.page.getByTestId('bc-secret-name')).toBeVisible();
  const secret = (await champ.page.getByTestId('bc-secret-name').textContent())!;
  await shot(champ.page, '08-phone-champion-secret');
  await shot(host, '09-ipad-answer-card');
  for (const p of [G, others[1]]) expect(await p.page.content()).not.toContain(secret);
  await record(champ.page);
  await expect(G.page.getByTestId('bc-back-to-seat')).toBeVisible();
  await settle(tv, 700);
  await shot(tv, '10-tv-listening');
  // Privacy on the wire: the backwards clip plays on the TV (producer's flow, 9 Dec); nobody gets the original before the verdict.
  const orig = (await hostView(host)).game.clips.original.id as string;
  expect((await fetchSamples(G.page, 'qb.token.player', orig, 'original')).status).toBe(403);
  expect((await fetchSamples(G.page, 'qb.token.player', orig, 'originalRev')).status).toBe(403);
  expect((await fetchSamples(tv, 'qb.token.tv', orig, 'original')).status).toBe(403);
  expect((await fetchSamples(tv, 'qb.token.tv', orig, 'originalRev')).status).toBe(200);
  expect((await fetchSamples(others[1].page, 'qb.token.player', orig, 'originalRev')).status).toBe(403);
  await expect(G.page.getByTestId('bc-back-to-seat')).toContainText('Headphones off');
  await G.page.getByTestId('bc-play-backwards').click();
  await expect.poll(async () => (await hostView(host)).game.turn.tvPlay?.clip).toBe('originalRev');
  await shot(G.page, '11-phone-guesser-listen');
  await expect(G.page.getByTestId('bc-play-backwards')).toHaveAttribute('data-playing', 'no', { timeout: 10_000 });
  await G.page.getByTestId('bc-play-backwards').click(); // as many times as they like
  await expect.poll(async () => (await hostView(host)).game.turn.tvPlay?.seq).toBe(2);
  await expect(G.page.getByTestId('bc-play-backwards')).toHaveAttribute('data-playing', 'no', { timeout: 10_000 });
  await attempt(G.page);
  await expect(G.page.getByTestId('bc-rec-start')).toHaveCount(0); // one take only
  // Betting opens the instant the attempt lands.
  await expect(tv.getByTestId('bc-casino')).toBeVisible();
  await settle(tv, 1600);
  await shot(tv, '12-tv-casino-open');
  await expect(others[0].page.getByTestId('bc-bet-slip')).toBeVisible();
  await others[0].page.getByTestId('bc-predict-correct').click();
  await others[0].page.getByTestId('bc-stake-15').click();
  await shot(others[0].page, '13-phone-bet-slip');
  await others[0].page.getByTestId('bc-lock-bet').click();
  await expect(tv.getByTestId(`bc-bettor-${['alise', 'keisha', 'keira'][players.indexOf(others[0])]}`)).toHaveAttribute('data-status', 'locked');
  // The TV never shows a stake or prediction before settlement.
  expect(await tv.getByTestId('bc-casino').textContent()).not.toMatch(/15|correct/i);
  await others[1].page.getByTestId('bc-predict-incorrect').click();
  await others[1].page.getByTestId('bc-stake-plus').click();
  await others[1].page.getByTestId('bc-lock-bet').click();
  await expect(tv.getByTestId('bc-bets-closed')).toBeVisible();
  await shot(tv, '14-tv-bets-closed');
  await expect(host.getByTestId('host-bc-play-reveal')).toBeVisible(); // bets in → the host's controls, no extra step
  await shot(host, '15-ipad-play-reveal');
  await host.getByTestId('host-bc-play-reveal').click();
  await expect(tv.getByTestId('bc-reveal')).toBeVisible();
  await settle(tv, 400);
  await shot(tv, '16-tv-reconstruction');
  await host.getByTestId('host-bc-correct').click();
  await expect(tv.getByTestId('bc-verdict')).toHaveAttribute('data-correct', 'yes');
  await expect(tv.getByTestId('bc-answer')).toHaveText(secret);
  await settle(tv, 2600);
  await shot(tv, '17-tv-correct-and-settlement');
  await expect(tv.getByTestId('bc-settlements')).toContainText('+15');
  await shot(others[0].page, '18-phone-settlement');
  await host.getByTestId('host-bc-next').click();

  // ---- Turn 2: the host is champion (records on the iPad), incorrect → the original plays
  gi = await guesserIndex(show);
  G = players[gi];
  others = players.filter((_, i) => i !== gi);
  await G.page.getByTestId('bc-champion-host').click();
  await host.getByTestId('host-bc-seat-ready').click();
  await expect(host.getByTestId('host-bc-recorder')).toBeVisible();
  await shot(host, '19-ipad-host-champion-recorder');
  await record(host, 'host-bc-rec');
  await attempt(G.page);
  for (const o of others) await o.page.getByTestId('bc-skip-bet').click();
  await host.getByTestId('host-bc-play-reveal').click();
  await host.getByTestId('host-bc-incorrect').click();
  await expect(tv.getByTestId('bc-verdict')).toHaveAttribute('data-correct', 'no');
  await expect(tv.getByTestId('bc-original')).toHaveAttribute('data-playing', 'yes');
  await settle(tv, 1500);
  await shot(tv, '20-tv-incorrect-original');
  await host.getByTestId('host-bc-next').click();

  // ---- Skip ahead (host recovery) to a secret family name, then get it right: only now +20.
  await expect(host.getByTestId('host-bc-head')).toHaveAttribute('data-turn', '2');
  for (let i = 2; i < 12; i++) {
    await expect(host.getByTestId('host-bc-head')).toHaveAttribute('data-turn', String(i));
    const answer = (await host.getByTestId('host-bc-answer').locator('.display').textContent())!;
    if (FAMILY.includes(answer)) break;
    if (!(await host.getByTestId('host-bc-skip').isVisible())) await host.getByTestId('host-bc-recovery-toggle').click();
    await host.getByTestId('host-bc-skip').click();
    await host.getByTestId('host-bc-next').click();
  }
  const fam = (await host.getByTestId('host-bc-answer').locator('.display').textContent())!;
  expect(FAMILY).toContain(fam);
  gi = await guesserIndex(show);
  G = players[gi];
  others = players.filter((_, i) => i !== gi);
  // Looks exactly like any other turn: no family/bonus hints anywhere before the verdict.
  for (const p of [tv, ...players.map((x) => x.page)]) {
    const text = (await p.locator('body').innerText()).toLowerCase();
    const hit = /family|\b20 points|double/.exec(text);
    expect(hit ? text.slice(Math.max(0, hit.index - 80), hit.index + 40) : null).toBeNull();
  }
  await G.page.getByTestId(`bc-champion-${['alise', 'keisha', 'keira'][players.indexOf(others[1])]}`).click();
  await host.getByTestId('host-bc-seat-ready').click();
  await record(others[1].page);
  await attempt(G.page);
  await others[0].page.getByTestId('bc-predict-correct').click();
  await others[0].page.getByTestId('bc-stake-20').click();
  await others[0].page.getByTestId('bc-lock-bet').click();
  await others[1].page.getByTestId('bc-skip-bet').click();
  await host.getByTestId('host-bc-play-reveal').click();
  await host.getByTestId('host-bc-correct').click();
  await expect(tv.getByTestId('bc-verdict')).toHaveAttribute('data-points', '20');
  await expect(tv.getByTestId('bc-points')).toHaveText('+20 points');
  await settle(tv, 2600);
  await shot(tv, '21-tv-family-correct-20');
  await shot(host, '22-ipad-verdict');
  await show.close();
});

test('Phase 3.1 06A with the real recordings: tiers and the optional full clip', async ({ browser, browserName }) => {
  test.skip(!fs.existsSync('media/ntt-15.m4a'), 'real 06A recordings are local to the show laptop');
  const show = await openShow(browser, undefined, { baseURL: BASE });
  const { tv, host } = show;
  await host.setViewportSize({ width: 1133, height: 744 });
  await tv.evaluate(() => ((globalThis as { __qbClips?: unknown[] }).__qbClips = []));
  const enable = tv.getByTestId('enable-sound');
  if (await enable.isVisible()) await enable.click();
  await jumpToGame(show, lineupIndex('name-that-tune'));
  // Curated order (final pass): Work It (ntt-15, 5.6 s) opens the round.
  await expect(host.getByTestId('media-badge-ntt-15')).toHaveAttribute('data-state', 'real', { timeout: 15_000 });
  await host.getByTestId('host-ntt-play-2').click();
  await tv.waitForTimeout(600);
  await expect(host.getByTestId('host-ntt-play-full')).toBeVisible();
  await shot(host, '23-ipad-06a-real-media');
  await host.getByTestId('host-ntt-play-full').click();
  await expect(tv.getByTestId('ntt-playing')).toHaveText('The full clip');
  await settle(tv, 800);
  await shot(tv, '24-tv-06a-full-clip');
  await expect
    .poll(async () => {
      const c = ((await tv.evaluate(() => (globalThis as { __qbClips?: { src: string; from: number; to: number }[] }).__qbClips)) ?? []).at(-1);
      return !!c && c.src === 'ntt-15.m4a' && c.from < 0.4 && c.to > 5.4;
    })
    .toBe(true);
  await show.close();

  async function shot(p: Page, n: string) {
    if (SHOTS) await p.screenshot({ path: `${SCREEN_DIR}/p31-${browserName}-${n}.png` });
  }
});

test('Phase 3.1 real microphone path (Chromium fake device): MediaRecorder → decode → WAV → server → genuine reversal', async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${process.cwd()}/tests/fixtures/audio/speech-justin-bieber.wav`] });
  try {
    const show = await openShow(b, undefined, { baseURL: BASE });
    for (const c of show.contexts) await c.grantPermissions(['microphone'], { origin: BASE });
    await jumpToGame(show, lineupIndex('back-chat'));
    const gi = await guesserIndex(show);
    const others = show.players.filter((_, i) => i !== gi);
    await show.players[gi].page.getByTestId(`bc-champion-${['alise', 'keisha', 'keira'][show.players.indexOf(others[0])]}`).click();
    await show.host.getByTestId('host-bc-seat-ready').click();
    const champ = others[0].page;
    await champ.getByTestId('bc-rec-start').click();
    await expect(champ.getByTestId('bc-recorder-champion')).toHaveAttribute('data-state', 'recording');
    await champ.waitForTimeout(1600);
    await champ.getByTestId('bc-rec-stop').click();
    await expect(champ.getByTestId('bc-recorder-champion')).toHaveAttribute('data-state', 'ready', { timeout: 10_000 });
    await champ.getByTestId('bc-rec-submit').click();
    await expect(show.players[gi].page.getByTestId('bc-back-to-seat')).toBeVisible();
    // The host fetches both stored files: genuine sample-level reversal of what the microphone captured.
    const id = (await hostView(show.host)).game.clips.original.id as string;
    const a = await fetchSamples(show.host, 'qb.token.host', id, 'original');
    const r = await fetchSamples(show.host, 'qb.token.host', id, 'originalRev');
    expect(a.samples.length).toBeGreaterThan(22050 * 0.5);
    expect(r.samples.length).toBe(a.samples.length);
    const n = a.samples.length;
    for (const i of [0, 100, Math.floor(n / 3), Math.floor(n / 2), n - 1]) expect(r.samples[i]).toBe(a.samples[n - 1 - i]);
    expect(Math.max(...a.samples.map(Math.abs))).toBeGreaterThan(300); // real sound from the fake microphone, not silence
    await show.close();
  } finally {
    await b.close();
  }
});
