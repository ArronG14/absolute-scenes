import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';

export const TV_VIEWPORT = { width: 1920, height: 1080 };
export const PHONE_VIEWPORT = { width: 390, height: 844 };
export const SCREEN_DIR = 'test-screens';

export interface Player {
  name: string;
  colour: string;
  page: Page;
  ctx: BrowserContext;
  /** Every WebSocket frame this contestant's browser received (privacy checks). */
  frames: string[];
}

export interface Show {
  tv: Page;
  host: Page;
  players: Player[];
  contexts: BrowserContext[];
  shot(page: Page, name: string): Promise<void>;
  close(): Promise<void>;
}

async function signIn(page: Page, path: '/tv' | '/host') {
  await page.goto(path);
  await page.getByLabel('Host PIN').fill(E2E_PIN);
  await page.getByRole('button', { name: path === '/tv' ? 'Start TV display' : 'Open host panel' }).click();
}

/** Opens TV + host, resets to a fresh session, and joins three contestants via the TV's QR URL. */
export async function openShow(
  browser: Browser,
  names: { name: string; colour: string }[] = [
    { name: 'Alice', colour: 'tomato' },
    { name: 'Bartholomew Long', colour: 'cobalt' },
    { name: 'Dee', colour: 'mint' },
  ],
  opts: { baseURL?: string } = {},
): Promise<Show> {
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const base = opts.baseURL ? { baseURL: opts.baseURL } : {};
  // WebKit (Playwright's Safari engine) doesn't support isMobile; touch is still emulated.
  const mobile = browser.browserType().name() === 'webkit' ? { hasTouch: true } : { hasTouch: true, isMobile: true };
  const tvCtx = await browser.newContext({ viewport: TV_VIEWPORT, ...base });
  const hostCtx = await browser.newContext({ viewport: PHONE_VIEWPORT, ...mobile, ...base });
  const tv = await tvCtx.newPage();
  const host = await hostCtx.newPage();
  await signIn(host, '/host');
  await expect(host.locator('.host-header')).toBeVisible();
  // Always start from the live show (a previous test may have left rehearsal on).
  const exit = host.getByTestId('host-exit-rehearsal');
  if (await exit.isVisible()) {
    await exit.click();
    await expect(exit).toHaveCount(0);
  }

  // Fresh session for every test.
  await host.getByRole('button', { name: /Scores, devices/ }).click();
  await host.getByRole('button', { name: 'New show session…' }).click();
  await host.getByRole('button', { name: 'Yes, start a new session' }).click();
  await expect(host.getByTestId('host-seats')).toContainText('Seat 1 — waiting');
  const hide = host.getByRole('button', { name: /^Hide/ });
  if (await hide.isVisible()) await hide.click();

  await signIn(tv, '/tv');
  const qr = tv.getByTestId('join-qr').locator('svg');
  await expect(qr).toBeVisible();
  const joinUrl = (await qr.getAttribute('data-qr-value'))!;
  expect(joinUrl).not.toContain('localhost');
  expect(joinUrl).toMatch(/^http:\/\/\d+\.\d+\.\d+\.\d+:\d+\/play\?s=[A-Z0-9]{5}$/);
  const sessionCode = await host.getByTestId('host-session-code').textContent();
  expect(joinUrl.endsWith(`s=${sessionCode}`)).toBe(true);
  // Contestants open the QR's path on this machine (LAN reachability is covered separately).
  const localJoin = new URL(joinUrl);
  const joinPath = `${localJoin.pathname}${localJoin.search}`;

  const players: Player[] = [];
  for (const n of names) {
    const ctx = await browser.newContext({ viewport: PHONE_VIEWPORT, ...mobile, ...base });
    const page = await ctx.newPage();
    const frames: string[] = [];
    page.on('websocket', (ws) => ws.on('framereceived', (f) => frames.push(String(f.payload))));
    await page.goto(joinPath);
    await page.getByTestId('join-name').fill(n.name);
    await page.getByTestId(`colour-${n.colour}`).click();
    await page.getByTestId('join-submit').click();
    await expect(page.getByTestId('player-name')).toHaveText(n.name);
    players.push({ ...n, page, ctx, frames });
  }

  const contexts = [tvCtx, hostCtx, ...players.map((p) => p.ctx)];
  return {
    tv,
    host,
    players,
    contexts,
    async shot(page, name) {
      await page.screenshot({ path: `${SCREEN_DIR}/${name}.png` });
    },
    async close() {
      await Promise.all(contexts.map((c) => c.close()));
    },
  };
}

export const hostBtn = (host: Page, id: string) => host.getByTestId(id);

/** Runs the show from the lobby to Game 01's first stage intro. */
export async function startGame01(show: Show) {
  const { host, tv } = show;
  await hostBtn(host, 'host-seats').waitFor();
  // Approved opening order: trailer → welcome + Headmaster → Game 1 rules → House Rules → first rule → Game 1.
  await host.getByRole('button', { name: /Play main trailer/ }).click();
  await expect(tv.getByTestId('trailer-placeholder')).toBeVisible();
  await hostBtn(host, 'host-welcome').click();
  await expect(tv.getByTestId('tv-welcome')).toBeVisible();
  await hostBtn(host, 'host-introduce-1').click();
  await expect(tv.getByTestId('game-intro-title')).toHaveText('The Big Fat Quiz of 2026');
  await hostBtn(host, 'host-house-rules').click();
  await expect(tv.getByTestId('tv-house-rules-intro')).toBeVisible();
  await hostBtn(host, 'host-first-rule').click();
  await expect(tv.getByTestId('tv-first-rule')).toContainText('LEFT HAND ONLY');
  await hostBtn(host, 'host-start-game').click();
  await expect(tv.getByTestId('stage-intro')).toBeVisible();
}

/** Ends a game: Finish → the round-winner celebration → Continue to the next game. */
export async function finishRound(host: Page) {
  await host.getByTestId('host-finish-game').click();
  await expect(host.getByTestId('host-round')).toBeVisible();
  await host.getByTestId('host-round-continue').click();
}

export async function next(show: Show) {
  await hostBtn(show.host, 'host-next').click();
}

export async function hostScore(host: Page, name: string): Promise<number> {
  const drawer = host.getByRole('button', { name: /Scores, devices/ });
  if (await drawer.isVisible()) await drawer.click();
  const v = Number(await host.getByTestId(`score-${name}`).textContent());
  await host.getByRole('button', { name: /Hide/ }).click();
  return v;
}

/** Jump the show to a game's intro via the host rehearsal action (contestants and scores kept), then start it. */
export async function jumpToGame(show: Show, gameIndex: number, start = true) {
  const token = await show.host.evaluate(() => localStorage.getItem('qb.token.host'));
  await show.host.evaluate(
    async ({ token, gameIndex }) => {
      const ws = new WebSocket(`ws://${location.host}/ws`);
      await new Promise((r) => (ws.onopen = r));
      ws.send(JSON.stringify({ t: 'hello', token, page: 'test' }));
      ws.send(JSON.stringify({ t: 'act', id: 'jump', action: { type: 'show.jumpToGame', gameIndex } }));
      await new Promise((r) => setTimeout(r, 300));
      ws.close();
    },
    { token, gameIndex },
  );
  await expect(show.tv.getByTestId('game-intro-title')).toBeVisible();
  if (start) await show.host.getByRole('button', { name: /Start game/ }).click();
}
