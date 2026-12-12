import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';

export const TV_VIEWPORT = { width: 1920, height: 1080 };
export const PHONE_VIEWPORT = { width: 390, height: 844 };
export const SCREEN_DIR = 'test-screens';
/**
 * Screenshots for visual review are taken only when E2E_SHOTS=1 (npm run test:e2e:shots). A normal regression
 * skips them AND the pauses that only let an animation settle for the picture (settle()); every functional wait
 * and assertion still runs.
 */
export const SHOTS = process.env.E2E_SHOTS === '1';
export async function settle(page: Page, ms: number) {
  if (SHOTS) await page.waitForTimeout(ms);
}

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
  /** The live join URL the TV's QR encoded (the QR hides once everyone has registered). */
  joinUrl: string;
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
  opts: { baseURL?: string; photos?: (string | undefined)[]; quotes?: string[]; onboardingShots?: (page: Page, step: string) => Promise<void> } = {},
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
  await expect(host.getByTestId('host-seat-alise')).toContainText('not joined');
  const hide = host.getByRole('button', { name: /^Hide/ });
  if (await hide.isVisible()) await hide.click();

  await signIn(tv, '/tv');
  const qr = tv.getByTestId('join-qr').locator('svg');
  await expect(qr).toBeVisible();
  const joinUrl = (await qr.getAttribute('data-qr-value'))!;
  expect(joinUrl).not.toContain('localhost');
  expect(joinUrl).toMatch(/^https?:\/\/\d+\.\d+\.\d+\.\d+:\d+\/play\?s=[A-Z0-9]{5}$/); // https only while Back Chat is enabled (microphones); plain http otherwise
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
    // The first Diplomatic Immunity shows a one-time explainer: tap "Got it" whenever it appears.
    await page.addLocatorHandler(page.getByTestId('immunity-explainer'), async () => {
      await page.getByTestId('immunity-explainer-ok').click();
    });
    await page.goto(joinPath);
    await register(page, ROSTER[players.length], n.name, n.colour, opts.quotes?.[players.length], opts.photos?.[players.length], players.length === 0 ? opts.onboardingShots : undefined);
    players.push({ ...n, page, ctx, frames });
  }

  const contexts = [tvCtx, hostCtx, ...players.map((p) => p.ctx)];
  return {
    tv,
    host,
    players,
    contexts,
    joinUrl,
    async shot(page, name) {
      if (SHOTS) await page.screenshot({ path: `${SCREEN_DIR}/${name}.png` });
    },
    async close() {
      await Promise.all(contexts.map((c) => c.close()));
    },
  };
}

export const ROSTER = ['alise', 'keisha', 'keira'];

/** Phase 2 registration on a phone: pick the roster identity, then the private profile (no photo by default). */
export async function register(page: Page, rosterId: string, name: string, colour: string, quote = `${name} is here to win.`, photo?: string, shots?: (page: Page, step: string) => Promise<void>) {
  await page.getByTestId(`pick-${rosterId}`).click();
  await page.getByTestId('profile-name').fill(name);
  await page.getByTestId(`colour-${colour}`).click();
  if (photo) {
    await page.getByTestId('profile-photo').setInputFiles(photo);
    await expect(page.getByTestId('profile-photo-label')).toContainText('Change photo', { timeout: 15_000 });
  }
  await page.getByTestId('profile-quote').fill(quote);
  await page.getByTestId('profile-preview-btn').click();
  await page.getByTestId('profile-submit').click();
  await expect(page.getByTestId('player-name')).toHaveText(name);
  await completeOnboarding(page, shots);
}

/** Phase 3.3 + final onboarding: the phone tour (six cards), the classified briefing → 🤫 open/close → I'M READY. */
export async function completeOnboarding(page: Page, shots?: (page: Page, step: string) => Promise<void>) {
  await expect(page.getByTestId('onboarding')).toBeVisible();
  for (let i = 0; i < 6; i++) {
    if (shots && (i === 0 || i === 4)) {
      await page.waitForTimeout(500);
      await shots(page, `onboarding-${i + 1}`);
    }
    await page.getByTestId('onboard-next').click();
  }
  await expect(page.getByTestId('briefing')).toBeVisible();
  if (shots) {
    await page.waitForTimeout(1400);
    await shots(page, 'briefing');
  }
  // Final onboarding: the arrow points at the real 🤫; open it, close it, then I'M READY unlocks.
  await expect(page.getByTestId('player-ready')).toBeDisabled();
  await expect(page.getByTestId('shhh-guide')).toBeVisible();
  await page.getByTestId('shhh-button').click();
  await expect(page.getByTestId('shhh-sheet')).toBeVisible();
  await expect(page.getByTestId('shhh-guide')).toHaveCount(0);
  if (shots) await shots(page, 'briefing-shhh');
  await page.getByTestId('shhh-close').click();
  await expect(page.getByTestId('player-ready')).toBeEnabled();
  await page.getByTestId('player-ready').click();
  await expect(page.getByTestId('player-registered')).toBeVisible();
}

export const hostBtn = (host: Page, id: string) => host.getByTestId(id);

/** The desk's one big primary button. */
export async function primary(host: Page, expectLabel?: RegExp) {
  const b = host.locator('.desk-primary');
  if (expectLabel) await expect(b).toHaveText(expectLabel);
  await b.click();
}

/** Sends one show action as the host over a raw socket ('dismissFront' dismisses the overlay on the TV). */
export async function hostAct(show: Show, action: Record<string, unknown> | 'dismissFront') {
  const token = await show.host.evaluate(() => localStorage.getItem('qb.token.host'));
  return show.host.evaluate(
    async ({ token, action }) => {
      const ws = new WebSocket(`ws://${location.host}/ws`);
      await new Promise((r) => (ws.onopen = r));
      const view = await new Promise<any>((resolve) => { // eslint-disable-line @typescript-eslint/no-explicit-any
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.t === 'state' && m.view.role === 'host') resolve(m.view);
        };
        ws.send(JSON.stringify({ t: 'hello', token, page: 'test' }));
      });
      const a =
        action === 'dismissFront'
          ? { type: 'social', action: { type: 'dismissOverlay', overlayId: view.social.overlays[0]?.id } }
          : JSON.parse(JSON.stringify(action).replace('"$firstRule"', JSON.stringify(view.social.rules[0]?.id ?? '')).replace('"$front"', JSON.stringify(view.social.overlays[0]?.id ?? '')));
      const reply = new Promise<string>((resolve) => {
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.t === 'ack' && m.id === 'x') resolve('ok');
          if (m.t === 'nack' && m.id === 'x') resolve(m.reason);
        };
      });
      ws.send(JSON.stringify({ t: 'act', id: 'x', action: a }));
      const r = await Promise.race([reply, new Promise<string>((res) => setTimeout(() => res('timeout'), 3000))]);
      ws.close();
      return r;
    },
    { token, action },
  ).then((r) => {
    if (r !== 'ok') throw new Error(`hostAct ${JSON.stringify(action)} → ${r}`);
  });
}

/** Phase 2.2: rehearsal seats default to simulated — make all three real so phones can join (rehearsal lobby). */
export async function allSeatsReal(host: Page) {
  for (const id of ROSTER) {
    const b = host.getByTestId(`host-sim-${id}`);
    await expect(b).toBeVisible();
    if ((await b.getAttribute('data-sim')) === 'sim') {
      await b.click();
      await expect(b).toHaveAttribute('data-sim', 'real');
    }
  }
}

/** Runs the show from the lobby to Game 01's first stage intro. */
export async function startGame01(show: Show) {
  const { host, tv } = show;
  await hostBtn(host, 'host-seats').waitFor();
  // Director's Cut opening: trailer → contestant-led intros → host entrance → live welcome (holds) → Headmaster Rule
  // → House Rules → LEFT HAND ONLY → (Wheel of Chaos — skipped in game tests) → Act I → Game 1 title/demo → ready.
  await primary(host, /Start the show/);
  await expect(tv.getByTestId('trailer-standby')).toBeVisible();
  await hostBtn(host, 'host-skip-trailer').click();
  await runCeremony(show, { fast: true });
  await primary(host, /Headmaster Rule/);
  await expect(tv.getByTestId('tv-welcome')).toBeVisible();
  await primary(host, /House Rules/);
  await expect(tv.getByTestId('tv-house-rules-intro')).toBeVisible();
  await hostBtn(host, 'host-first-rule').click();
  await expect(tv.getByTestId('tv-first-rule')).toContainText('LEFT HAND ONLY');
  await hostAct(show, 'dismissFront'); // the proclamation holds until the host continues
  await hostBtn(host, 'host-wheel-skip').click(); // game tests skip the wheel (phase3/dc specs cover it)
  await expect(tv.getByTestId('tv-act-title')).toBeVisible();
  await primary(host, /Game 1/);
  await expect(tv.getByTestId('game-intro-title')).toHaveAttribute('aria-label', 'The Big Fat Quiz of 2026');
  await hostBtn(host, 'host-show-demo').click();
  await expect(tv.getByTestId('tv-demo')).toBeVisible();
  await hostBtn(host, 'host-demo-skip').click();
  await expect(tv.getByTestId('tv-game-ready')).toBeVisible();
  await hostBtn(host, 'host-start-game').click();
  await expect(tv.getByTestId('stage-intro')).toBeVisible();
}

/**
 * Phase 2.1 ceremony: each contestant hands over from her own phone; then the
 * host starts his own entrance and continues to the live welcome. `fast` cuts
 * each recorded intro short with the host's End applause override.
 */
export async function runCeremony(show: Show, opts: { fast?: boolean } = {}) {
  const { host, tv, players } = show;
  await expect(tv.getByTestId('tv-ceremony')).toBeVisible();
  for (let i = 0; i < 3; i++) {
    const phone = players[i].page;
    if (opts.fast) {
      await expect(hostBtn(host, 'host-end-applause')).toBeVisible();
      await hostBtn(host, 'host-end-applause').click();
    }
    const btn = phone.getByTestId('ceremony-handover');
    await expect(btn).toBeVisible({ timeout: 20_000 });
    await btn.click();
    await expect(phone.getByTestId('ceremony-done')).toBeVisible();
  }
  await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-stage', 'hostReady');
  await primary(host, /Start my introduction/);
  if (opts.fast) await hostBtn(host, 'host-end-applause').click();
  await primary(host, /Continue show/);
  await expect(tv.getByTestId('tv-host-entrance')).toBeVisible();
}

/** From between games: (skip a due leaderboard) → act title if any → title sequence → demo → ready to play. */
export async function introduceNext(show: Show) {
  const { host, tv } = show;
  const btn = host.locator('.desk-primary');
  // Click through (skip a due leaderboard, act title) until the desk offers "Show the demo" (= title sequence on TV).
  for (let i = 0; i < 4; i++) {
    await expect(btn).toBeEnabled();
    const label = (await btn.textContent()) ?? '';
    if (/Show the demo/.test(label)) break;
    if (/leaderboard/i.test(label)) await host.getByTestId('host-leaderboard-skip').click();
    else if (/Wheel of Chaos/.test(label)) await host.getByTestId('host-wheel-skip').click(); // Phase 3 wheel: skipped in game tests
    else await btn.click();
    await expect(btn).not.toHaveText(label, { timeout: 5000 });
  }
  await expect(tv.getByTestId('tv-game-title')).toBeVisible();
  await host.getByTestId('host-show-demo').click();
  await expect(tv.getByTestId('tv-demo')).toBeVisible();
  await host.getByTestId('host-demo-skip').click();
  await expect(tv.getByTestId('tv-game-ready')).toBeVisible();
}

/** Ends a game: ROUND COMPLETE → Reveal round winner → Continue to the next game. */
/** Blind Bet (final amendment §6): the two non-bidders lock a prediction on their phones, then the Host starts (reveal → clock). */
export async function bbPredictAndStart(host: Page, predictors: Player[], pick: 'back' | 'bs' = 'back') {
  for (const p of predictors) {
    await p.page.getByTestId(`bb-predict-${pick}`).click();
    await p.page.getByTestId('bb-predict-lock').click();
    await expect(p.page.getByTestId('bb-predicted')).toBeVisible();
  }
  await host.getByTestId('host-bb-start').click();
  await expect(host.getByTestId('host-bb-pass')).toBeVisible({ timeout: 10_000 });
}

/**
 * Specialist Subjects (final gameplay): the Host spins the wheel; the two others lock a prediction on their phones;
 * the Host reveals them, lets them land and starts the clock. Returns the contestant the wheel picked.
 */
export async function specSpinAndStart(host: Page, players: Player[], pick: 'back' | 'bs' = 'back', tv?: Page): Promise<Player> {
  await host.getByTestId('host-spec-spin').click();
  const chair = host.getByTestId('host-spec-chair');
  await expect(chair).toBeVisible();
  const name = await chair.getAttribute('data-name');
  const target = players.find((p) => p.name === name)!;
  for (const p of players) {
    if (p === target) continue;
    await p.page.getByTestId(`spec-predict-${pick}`).click({ timeout: 15_000 }); // appears once the wheel lands
    await p.page.getByTestId('spec-predict-lock').click();
    await expect(p.page.getByTestId('spec-predicted')).toBeVisible();
  }
  await host.getByTestId('host-spec-pred-reveal').click();
  if (tv) await expect(tv.getByTestId('spec-pred-reveal')).toBeVisible();
  await expect(host.getByTestId('host-spec-start')).toHaveText(/2 minutes ▶$/, { timeout: 10_000 });
  await host.getByTestId('host-spec-start').click();
  await expect(host.getByTestId('host-spec-correct')).toBeVisible();
  return target;
}

/** Specialist Subjects: after the three turns, skip the surprise Host Challenge (recovery path) and show the final results. */
export async function specSkipHostAndFinish(host: Page) {
  await host.getByTestId('host-spec-skip-host-open').click();
  await host.getByTestId('host-spec-skip-host').click();
  await host.getByTestId('host-spec-leaderboard').click();
}

export async function finishRound(host: Page) {
  await host.getByTestId('host-finish-game').click();
  await expect(host.getByTestId('host-round')).toBeVisible();
  await host.getByTestId('host-reveal-round').click();
  await host.getByTestId('host-round-continue').click();
}

export async function next(show: Show) {
  await hostBtn(show.host, 'host-next').click();
}

export async function hostScore(host: Page, name: string): Promise<number> {
  const drawer = host.getByRole('button', { name: /Scores, devices/ });
  const hide = host.getByRole('button', { name: /^Hide/ });
  await expect(drawer.or(hide).first()).toBeVisible();
  const cell = host.getByTestId(`score-${name}`);
  // A state update can remount the game panel (closing the drawer) just as it opens: retry.
  for (let i = 0; i < 4 && !(await cell.isVisible()); i++) {
    if (await drawer.isVisible()) await drawer.click();
    await cell.waitFor({ state: 'visible', timeout: 2500 }).catch(() => undefined);
  }
  await expect(cell).toBeVisible();
  const v = Number(await cell.textContent());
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
  await expect(show.tv.getByTestId('tv-game-ready')).toBeVisible();
  if (start) await show.host.getByTestId('host-start-game').click();
}

/** Director's Cut: a rehearsal jump opens the round's own Wheel of Chaos first — seal it (spins for anyone missing) → ready card. */
export async function sealRehearsalWheel(tv: Page, host: Page) {
  await expect(tv.getByTestId('tv-wheel')).toBeVisible();
  await host.getByTestId('host-wheel-finish').click();
  await host.getByTestId('host-wheel-next').click();
  await expect(tv.getByTestId('tv-game-ready')).toBeVisible();
}

/** Host experience amendment (10 Dec): major announcements hold until the Host presses 📺 Clear TV (or ▶ Resume). */
export async function clearTv(host: Page) {
  const b = host.getByTestId('host-overlay-continue');
  await expect(b).toBeVisible({ timeout: 15_000 });
  await b.click();
  await expect(b).toHaveCount(0, { timeout: 5_000 }).catch(() => undefined); // another may follow from the queue
}

/** Clears whatever the TV is still holding (announcements that queued up), waiting briefly for each. */
export async function clearAllTv(host: Page, wait = 2500) {
  const b = host.getByTestId('host-overlay-continue');
  for (let i = 0; i < 8; i++) {
    const up = await b.waitFor({ state: 'visible', timeout: wait }).then(() => true).catch(() => false);
    if (!up) return;
    await b.click();
    await host.waitForTimeout(300);
  }
}

/** 11 Dec: the Forfeits section (below the game) starts folded — open it if it isn't already. */
export async function openForfeits(host: Page) {
  const s = host.getByTestId('host-forfeits');
  await expect(s).toBeVisible({ timeout: 15_000 });
  if ((await s.getAttribute('data-open')) !== 'yes') await host.getByTestId('host-forfeits-toggle').click();
  await expect(s).toHaveAttribute('data-open', 'yes');
}

/**
 * 12 Dec Grand Finale: from Night in Numbers (running) through the narrated reveals to the credits. Each desk
 * control holds while its narration (or, with no recordings, the short native fallback) plays.
 */
export async function runGrandFinale(tv: Page, host: Page, shot?: (page: Page, name: string) => Promise<void>) {
  await expect(tv.locator('[data-stage="retro-hold"]')).toBeVisible({ timeout: 120_000 });
  await shot?.(tv, 'finale-nin-hold');
  const steps: [string, string][] = [['host-finale-intro', 'intro-hold'], ['host-reveal-third', 'contenders'], ['host-reveal-champion', 'champion'], ['host-final-standings', 'standings']];
  for (const [id, held] of steps) {
    await expect(host.getByTestId(id)).toBeEnabled({ timeout: 120_000 });
    await host.getByTestId(id).click();
    await expect(tv.locator(`[data-testid="tv-finale"][data-stage="${held}"]`)).toBeVisible({ timeout: 120_000 });
    await shot?.(tv, `finale-${held}`);
  }
  await expect(host.getByTestId('host-credits')).toBeEnabled({ timeout: 20_000 });
  await host.getByTestId('host-credits').click();
  await expect(tv.getByTestId('tv-credits')).toBeVisible();
}
