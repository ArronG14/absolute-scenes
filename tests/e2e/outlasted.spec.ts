import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import { SCREEN_DIR, SHOTS, hostBtn, jumpToGame, openShow, settle, type Player } from './fixtures';

/**
 * Outlasted (docs/games/11-outlasted.md) across five browsers: rules card → private answers (nothing leaks
 * before the reveal) → contestants, then the Host, then SAFE/OUT → a one-tap override → a heat won → a
 * TOTAL WIPEOUT straight into Sudden Death (bonus 10) → four heats → the round winner's House Rule.
 * Categories are drawn at random, so answers are chosen relative to the Host's ("same" vs "different").
 */
const GAME = lineupIndex('outlasted');
const IPAD = { width: 1133, height: 744 };

test('Outlasted: private answers, reveal order, override, heat win, wipeout → Sudden Death, four heats @webkit', async ({ browser, browserName }) => {
  test.setTimeout(240_000);
  const show = await openShow(browser, [
    { name: 'Lisey', colour: 'tomato' },
    { name: 'K-Dawg', colour: 'cobalt' },
    { name: 'Kiki', colour: 'mint' },
  ]);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const shot = async (p: Page, n: string) => {
    if (SHOTS) await p.screenshot({ path: `${SCREEN_DIR}/ol-${browserName}-${n}.png` });
  };
  const ipadShot = async (n: string) => {
    if (!SHOTS) return;
    await host.setViewportSize(IPAD);
    await settle(host, 300);
    await host.screenshot({ path: `${SCREEN_DIR}/ol-${browserName}-ipad-${n}.png` });
    await host.setViewportSize({ width: 390, height: 844 });
  };
  const say = async (p: Player, text: string) => {
    await p.page.getByTestId('ol-input').fill(text);
    await p.page.getByTestId('ol-lock').click();
    await expect(p.page.getByTestId('ol-locked')).toBeVisible();
  };
  const hostSays = async (text: string) => {
    await host.getByTestId('host-ol-input').fill(text);
    await host.getByTestId('host-ol-lock').click();
    await expect(host.getByTestId('host-ol-my-answer')).toContainText(text);
  };
  const card = (name: string) => tv.getByTestId(`ol-card-${name}`);
  const revealAndWait = async () => {
    await hostBtn(host, 'host-ol-reveal').click();
    await expect(card('host')).toHaveAttribute('data-state', /locked|thinking/);
    await expect(tv.getByTestId('ol-card-host-answer')).toBeVisible({ timeout: 6000 });
    await settle(tv, 1800);
  };
  /** A regular category where `outs` say the Host's answer and everyone else something different. */
  const regular = async (alive: Player[], outs: Player[]) => {
    for (const p of alive) await say(p, outs.includes(p) ? 'Same Answer' : `Different ${p.name}`);
    await hostSays('same answer!');
    await revealAndWait();
    await hostBtn(host, 'host-ol-next').click();
  };

  // ---- The rules card, then the first category at once
  await jumpToGame(show, GAME, false);
  await expect(tv.getByTestId('rules-screen')).toBeVisible();
  await settle(tv, 2500);
  await shot(tv, '01-tv-rules');
  await hostBtn(host, 'host-start-game').click();
  await expect(tv.getByTestId('ol-tv')).toHaveAttribute('data-stage', 'round');
  await expect(tv.getByTestId('ol-tv-tier')).toContainText(/Easy/i);
  for (const p of players) await expect(p.page.getByTestId('ol-phone')).toBeVisible();
  await settle(tv, 1200);
  await shot(tv, '02-tv-category');
  await shot(A.page, '03-phone-answer');

  // ---- Heat 1, category 1: private answers; K-Dawg matches the Host; Kiki toggled and restored.
  await say(A, 'Alphabet Soup');
  await say(B, 'Same Answer');
  await expect(card('Lisey')).toHaveAttribute('data-state', 'locked');
  await expect(card('Kiki')).toHaveAttribute('data-state', 'thinking');
  await shot(tv, '04-tv-locking');
  await say(D, 'Dolphin');
  await hostSays('same answer!');
  await expect(tv.getByTestId('ol-tv-status')).toContainText(/locked in/i);
  // Nothing has leaked: not the TV, not the iPad, not the other phones (the whole WebSocket stream).
  expect(await tv.locator('body').innerText()).not.toMatch(/alphabet|dolphin|same answer/i);
  expect(await host.locator('main').innerText()).not.toMatch(/alphabet|dolphin/i);
  for (const p of [B, D]) expect(p.frames.join('\n')).not.toMatch(/Alphabet Soup/);
  for (const p of players) expect(p.frames.join('\n')).not.toMatch(/same answer!/);
  await ipadShot('01-before-reveal');
  await hostBtn(host, 'host-ol-reveal').click();
  // Contestants first …
  await expect(tv.getByTestId('ol-card-Lisey-answer')).toContainText(/alphabet soup/i);
  await expect(tv.getByTestId('ol-card-host-answer')).toHaveCount(0);
  await shot(tv, '05-tv-reveal-contestants');
  // … then the Host, then SAFE / OUT.
  await expect(tv.getByTestId('ol-card-host-answer')).toContainText(/same answer/i, { timeout: 4000 });
  await expect(card('K-Dawg')).toHaveAttribute('data-state', 'out', { timeout: 4000 });
  await expect(card('Lisey')).toHaveAttribute('data-state', 'safe');
  await settle(tv, 1200);
  await shot(tv, '06-tv-reveal-verdict');
  await shot(B.page, '07-phone-out');
  // One-tap override, both ways, instantly on the TV.
  await hostBtn(host, 'host-ol-toggle-Kiki').click();
  await expect(card('Kiki')).toHaveAttribute('data-state', 'out');
  await hostBtn(host, 'host-ol-toggle-Kiki').click();
  await expect(card('Kiki')).toHaveAttribute('data-state', 'safe');
  await ipadShot('02-revealed');
  await hostBtn(host, 'host-ol-next').click();
  await expect(B.page.getByTestId('ol-out')).toBeVisible();
  await expect(card('K-Dawg')).toHaveAttribute('data-state', 'gone');
  await shot(B.page, '08-phone-out-of-heat');

  // ---- Heat 1, category 2: Kiki matches → Lisey wins the heat (+20).
  await regular([A, D], [D]);
  await expect(tv.getByTestId('ol-tv-heat-won')).toBeVisible();
  await expect(tv.getByTestId('ol-tv-bonus')).toContainText('+20');
  await settle(tv, 2500);
  await shot(tv, '09-tv-heat-won');
  await shot(A.page, '10-phone-heat-won');

  // ---- Heat 2: TOTAL WIPEOUT → straight to Sudden Death; the bonus drops to 10.
  await hostBtn(host, 'host-ol-next-heat').click();
  for (const p of players) await expect(p.page.getByTestId('ol-phone')).toBeVisible();
  await regular([A, B, D], [A, B, D]);
  await expect(tv.getByTestId('ol-tv-wipeout')).toBeVisible();
  await settle(tv, 600);
  await shot(tv, '11-tv-wipeout');
  await expect(tv.getByTestId('ol-tv')).toHaveAttribute('data-kind', 'sudden');
  await expect(tv.getByTestId('ol-tv-reduced')).toBeVisible();
  await settle(tv, 3500);
  await shot(tv, '12-tv-sudden-death');
  await A.page.getByTestId('ol-option-0').click();
  await shot(A.page, '13-phone-fifty-fifty');
  await A.page.getByTestId('ol-lock').click();
  for (const p of [B, D]) {
    await p.page.getByTestId('ol-option-1').click();
    await p.page.getByTestId('ol-lock').click();
  }
  await host.getByTestId('host-ol-option-1').click();
  await host.getByTestId('host-ol-lock').click();
  await revealAndWait();
  await shot(tv, '14-tv-sudden-verdict');
  await hostBtn(host, 'host-ol-next').click();
  await expect(tv.getByTestId('ol-tv-bonus')).toContainText('+10');
  await settle(tv, 2500);
  await shot(tv, '15-tv-heat-won-reduced');

  // ---- Heats 3 and 4: two out at once each time.
  for (let heat = 3; heat <= 4; heat++) {
    await hostBtn(host, 'host-ol-next-heat').click();
    for (const p of players) await expect(p.page.getByTestId('ol-phone')).toBeVisible();
    await regular([A, B, D], [B, D]);
    await expect(tv.getByTestId('ol-tv-heat-won')).toBeVisible();
  }

  // ---- Round end: the ordinary round-winner House Rule.
  await hostBtn(host, 'host-finish-game').click();
  await hostBtn(host, 'host-reveal-round').click();
  await expect(tv.getByTestId('tv-round-winner-Lisey')).toBeVisible({ timeout: 8000 });
  await expect(host.getByTestId('host-round-rule')).toBeVisible();
  await settle(tv, 2000);
  await shot(tv, '16-tv-round-winner');
});
