import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import { SCREEN_DIR, SHOTS, hostAct, hostBtn, jumpToGame, openShow, settle, type Player } from './fixtures';

/**
 * Perfect Timing (docs/games/10-perfect-timing.md) across five browsers: rules card → Fastest Finger with a
 * private false start, the 5 s minimum and a mid-game bonus House Rule → three hidden cumulative stopwatches
 * (pause/resume, reload recovery) → LET'S UP THE ODDS: private keypad targets + the Host's → the secret order,
 * the Host's Special last → round end with the ordinary House Rule. Screens at TV, iPad and phone sizes.
 */
const GAME = lineupIndex('perfect-timing');
const IPAD = { width: 1133, height: 744 };

test('Perfect Timing: reaction bonus, hidden stopwatches, Act II targets, both House Rules @webkit', async ({ browser, browserName }) => {
  test.setTimeout(300_000);
  const show = await openShow(browser, [
    { name: 'Lisey', colour: 'tomato' },
    { name: 'K-Dawg', colour: 'cobalt' },
    { name: 'Kiki', colour: 'mint' },
  ]);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const shot = async (p: Page, n: string) => {
    if (SHOTS) await p.screenshot({ path: `${SCREEN_DIR}/pt-${browserName}-${n}.png` });
  };
  const ipadShot = async (n: string) => {
    if (!SHOTS) return;
    await host.setViewportSize(IPAD);
    await settle(host, 300);
    await host.screenshot({ path: `${SCREEN_DIR}/pt-${browserName}-ipad-${n}.png` });
    await host.setViewportSize({ width: 390, height: 844 });
  };
  const down = (p: Player, id: string) => p.page.getByTestId(id).dispatchEvent('pointerdown');
  // Final amendment §5 — Beat the Host: the Host plays on his own panel (the same screens as a phone).
  const mine = () => host.getByTestId('host-pt-play');
  const hostDown = (id: string) => mine().getByTestId(id).dispatchEvent('pointerdown');
  const hostRun = async (ms: number) => {
    await expect(mine().getByTestId('pt-sw')).toHaveAttribute('data-state', 'idle', { timeout: 10_000 });
    await hostDown('pt-sw-start');
    await host.waitForTimeout(ms);
    await hostDown('pt-sw-stop');
    await hostDown('pt-sw-lock');
    await expect(mine().getByTestId('pt-sw-locked')).toBeVisible();
  };
  const stage = () => tv.getByTestId('pt-tv');

  // ---- The rules card, then Fastest Finger
  await jumpToGame(show, GAME, false);
  await expect(tv.getByTestId('rules-screen')).toBeVisible();
  await settle(tv, 2500);
  await shot(tv, '01-tv-rules');
  await hostBtn(host, 'host-start-game').click();
  await expect(stage()).toHaveAttribute('data-stage', 'ffIntro');
  await settle(tv, 4500);
  await shot(tv, '02-tv-reaction-intro');
  await hostBtn(host, 'host-pt-ff-arm').click();
  const armedAt = Date.now();
  for (const p of players) await expect(p.page.getByTestId('pt-react')).toHaveAttribute('data-state', 'wait');
  await shot(A.page, '03-phone-red');
  // K-Dawg jumps the gun: only K-Dawg's phone knows.
  await down(B, 'pt-react');
  await expect(B.page.getByTestId('pt-false-start')).toBeVisible();
  await shot(B.page, '04-phone-false-start');
  await expect(A.page.getByTestId('pt-react')).toHaveAttribute('data-state', 'wait');
  await expect(tv.getByText('Eyes on your phones')).toBeVisible();
  await expect(stage()).toHaveAttribute('data-stage', 'ff');
  expect(await tv.locator('body').innerText()).not.toMatch(/false start|TAP!/i);
  // GO: never sooner than five seconds after the red screen (and never on the TV).
  await expect(A.page.getByTestId('pt-react')).toHaveAttribute('data-state', 'go', { timeout: 12_000 });
  expect(Date.now() - armedAt).toBeGreaterThanOrEqual(4800);
  await shot(A.page, '05-phone-go');
  expect(await tv.locator('body').innerText()).not.toMatch(/TAP!/);
  await down(A, 'pt-react');
  await expect(D.page.getByTestId('pt-react')).toHaveAttribute('data-state', 'go', { timeout: 6000 });
  await D.page.waitForTimeout(150);
  await down(D, 'pt-react');
  await expect(A.page.getByTestId('pt-react-in')).toBeVisible();
  // The Host's own screen went green too; the reveal (and the TV's "results are in") waits for him.
  await expect(tv.getByText('Eyes on your phones')).toBeVisible();
  await expect(host.getByTestId('host-pt-ff-reveal')).toHaveCount(0);
  await expect(mine().getByTestId('pt-react')).toHaveAttribute('data-state', 'go');
  await shot(host, '05b-host-own-go');
  await host.waitForTimeout(700); // a slow Host: Lisey and Kiki should both beat him
  await hostDown('pt-react');
  await expect(host.getByTestId('host-pt-status-The Host')).toHaveAttribute('data-status', '✓ You’re in');
  await expect(tv.getByText('The results are in')).toBeVisible();
  await hostBtn(host, 'host-pt-ff-reveal').click();
  await expect(tv.getByTestId('pt-react-lane-K-Dawg')).toContainText('FALSE START', { timeout: 10_000 });
  await expect(tv.getByTestId('pt-react-ms-Lisey')).toContainText('ms', { timeout: 10_000 });
  await expect(tv.getByTestId('pt-react-ms-Kiki')).toContainText('ms', { timeout: 10_000 });
  await expect(tv.getByText(/fastest finger!/i)).toBeVisible({ timeout: 10_000 });
  await expect(tv.getByTestId('pt-react-ms-host')).toContainText('ms');
  await expect(tv.getByTestId('pt-bth-Lisey')).toBeVisible({ timeout: 4000 });
  await expect(tv.getByTestId('pt-bth-K-Dawg')).toHaveCount(0); // a false start never beats anyone
  await settle(tv, 1500);
  await shot(tv, '06-tv-reaction-results');
  await ipadShot('01-reaction-results');

  // ---- The bonus House Rule, written mid-game on the winner's phone and approved on the iPad
  await hostBtn(host, 'host-pt-ff-rule').click();
  await expect(stage()).toHaveAttribute('data-stage', 'ffRule');
  const winner = (await A.page.getByTestId('privilege-title').isVisible()) ? A : D;
  await expect(winner.page.getByTestId('privilege-title')).toBeVisible();
  await shot(tv, '07-tv-bonus-rule');
  await shot(winner.page, '08-phone-bonus-rule');
  await winner.page.getByTestId('privilege-title').fill('NO BLINKING');
  await winner.page.getByTestId('privilege-text').fill('No blinking while the Host is talking.');
  await winner.page.getByTestId('privilege-submit').click();
  await hostBtn(host, 'host-approve-rule').click();
  await expect(tv.getByText('NO BLINKING').first()).toBeVisible({ timeout: 10_000 });
  await hostAct(show, 'dismissFront');

  // ---- Challenge 1: ONE SECOND — independent starts, cumulative pause/resume, hidden times
  await hostBtn(host, 'host-pt-next').click();
  await expect(tv.getByText('ONE', { exact: true })).toBeVisible();
  await settle(tv, 3000);
  await shot(tv, '09-tv-target-one-second');
  for (const p of players) await expect(p.page.getByTestId('pt-sw')).toHaveAttribute('data-state', 'idle', { timeout: 10_000 });
  await shot(A.page, '10-phone-start');
  await down(A, 'pt-sw-start');
  await expect(A.page.getByTestId('pt-sw')).toHaveAttribute('data-state', 'running');
  await expect(host.getByTestId('host-pt-status-Lisey')).toHaveAttribute('data-status', '▶ Running');
  await shot(A.page, '11-phone-running');
  await A.page.waitForTimeout(500);
  await down(A, 'pt-sw-stop');
  await expect(A.page.getByTestId('pt-sw')).toHaveAttribute('data-state', 'paused');
  await shot(A.page, '12-phone-stopped');
  await down(A, 'pt-sw-resume'); // adds time — no reset
  await A.page.waitForTimeout(400);
  await down(A, 'pt-sw-stop');
  await down(A, 'pt-sw-lock');
  await expect(A.page.getByTestId('pt-sw-locked')).toBeVisible();
  // The TV knows only "locked"; nothing shows a time.
  await expect(tv.getByTestId('pt-clock-Lisey')).toContainText('Locked');
  await expect(tv.getByTestId('pt-clock-Lisey-readout')).toHaveText('?.??');
  for (const [p, ms] of [[B, 1300], [D, 1050]] as const) {
    await down(p, 'pt-sw-start');
    await p.page.waitForTimeout(ms);
    await down(p, 'pt-sw-stop');
    await down(p, 'pt-sw-lock');
  }
  await expect(tv.getByTestId('pt-host-clock')).toBeVisible();
  await expect(tv.getByTestId('pt-tv-status')).not.toContainText('All locked in'); // the Host hasn't locked yet
  await shot(host, '12b-host-own-stopwatch');
  await hostRun(1300);
  await expect(tv.getByTestId('pt-host-locked')).toBeVisible();
  await expect(tv.getByTestId('pt-clock-host-readout')).toHaveText('?.??'); // his result stays hidden until the reveal
  await expect(tv.getByTestId('pt-tv-status')).toContainText('All locked in');
  await shot(tv, '13-tv-all-locked');
  await ipadShot('02-all-locked');
  expect(await host.locator('main').innerText()).not.toMatch(/\d\.\d\d s/); // no measurement on the iPad before the reveal
  await hostBtn(host, 'host-pt-reveal').click();
  // The Host's benchmark shows at once — his final time and accuracy — while the contestants still count up.
  await expect(tv.getByTestId('pt-diff-host')).toBeVisible({ timeout: 1500 });
  await expect(tv.getByTestId('pt-clock-host-readout')).toHaveText(/^\d+\.\d+$/);
  await expect(tv.getByTestId('pt-diff-Lisey')).toHaveCount(0);
  await settle(tv, 3800);
  await shot(tv, '14-tv-reveal-counting');
  for (const n of ['Lisey', 'K-Dawg', 'Kiki', 'host']) await expect(tv.getByTestId(`pt-diff-${n}`)).toBeVisible({ timeout: 12_000 });
  await expect(tv.locator('[data-testid^="pt-points-"]').first()).toBeVisible({ timeout: 6000 });
  await settle(tv, 1500);
  await shot(tv, '15-tv-reveal-winner');
  await shot(A.page, '16-phone-result');
  await ipadShot('03-reveal');

  // ---- Challenges 2 and 3 — with a reload mid-attempt (paused keeps its time; running is "interrupted", never invented)
  for (const n of [2, 3]) {
    await hostBtn(host, 'host-pt-next').click();
    for (const p of players) await expect(p.page.getByTestId('pt-sw')).toHaveAttribute('data-state', 'idle', { timeout: 10_000 });
    await down(A, 'pt-sw-start');
    await A.page.waitForTimeout(300);
    if (n === 2) {
      await down(A, 'pt-sw-stop');
      await A.page.reload();
      await expect(A.page.getByTestId('pt-sw')).toHaveAttribute('data-state', 'paused');
      await down(A, 'pt-sw-resume');
      await A.page.waitForTimeout(300);
    } else {
      // Reload mid-run: the page stops the watch as it goes away (honest time kept); if that message is lost the
      // phone says "interrupted" and offers to carry on from the last stop. Never an invented running time.
      await A.page.reload();
      const paused = A.page.locator('[data-testid="pt-sw"][data-state="paused"]');
      await expect(paused.or(A.page.getByTestId('pt-sw-interrupted'))).toBeVisible();
      await shot(A.page, '17-phone-after-reload');
      if (await A.page.getByTestId('pt-sw-interrupted').isVisible()) await down(A, 'pt-sw-recover');
      await expect(paused).toBeVisible();
      await down(A, 'pt-sw-resume');
      await A.page.waitForTimeout(200);
    }
    await down(A, 'pt-sw-stop');
    await down(A, 'pt-sw-lock');
    for (const p of [B, D]) {
      await down(p, 'pt-sw-start');
      await p.page.waitForTimeout(250 * n);
      await down(p, 'pt-sw-stop');
      await down(p, 'pt-sw-lock');
    }
    // Challenge 2: the Host skips (recovery path: no benchmark → no bonus). Challenge 3: he plays.
    if (n === 2) await hostBtn(host, 'host-pt-skip-mine').click();
    else await hostRun(900);
    await hostBtn(host, 'host-pt-reveal').click();
    await expect(tv.locator('[data-testid^="pt-diff-"]').first()).toBeVisible({ timeout: 15_000 });
    await settle(tv, 2500);
  }

  // ---- Act II: LET'S UP THE ODDS — private keypad targets, the Host's own, a secret order
  await hostBtn(host, 'host-pt-next').click();
  await expect(stage()).toHaveAttribute('data-stage', 'oddsIntro');
  await settle(tv, 5500);
  await shot(tv, '18-tv-up-the-odds');
  await hostBtn(host, 'host-pt-next').click();
  await expect(A.page.getByTestId('pt-choose')).toBeVisible();
  const type = async (p: Player, keys: string) => {
    for (const k of keys) await p.page.getByTestId(`pt-key-${k === '.' ? 'dot' : k}`).click();
  };
  await type(A, '26.59');
  await expect(A.page.getByTestId('pt-choose-points')).toContainText('27 points');
  await shot(A.page, '19-phone-choose');
  await A.page.getByTestId('pt-choose-lock').click();
  await expect(A.page.getByTestId('pt-target-locked')).toContainText('26.59');
  await type(B, '12.25');
  await expect(B.page.getByTestId('pt-choose-points')).toContainText('13 points');
  await B.page.getByTestId('pt-choose-lock').click();
  await type(D, '7');
  await D.page.getByTestId('pt-choose-lock').click();
  await expect(tv.getByTestId('pt-choice-Lisey')).toHaveAttribute('data-locked', 'true');
  await settle(tv, 1500);
  await shot(tv, '20-tv-choosing');
  await ipadShot('04-choosing');
  await expect(host.getByTestId('host-pt-target-input')).toHaveValue('30');
  await hostBtn(host, 'host-pt-target-lock').click();
  await expect(host.getByTestId('host-pt-host-target')).toContainText('30 s');
  // Nobody else ever received Lisey's number before her challenge: not the TV, not the iPad, not the other phones.
  for (const p of [B, D]) expect(p.frames.join('\n')).not.toContain('2659');
  expect(await host.locator('body').innerText()).not.toContain('26.59');
  expect(await tv.locator('body').innerText()).not.toContain('26.59');
  await expect(tv.getByText('The stakes are set')).toBeVisible();

  const expected: Record<string, { target: string; points: string }> = { Lisey: { target: '26.59', points: '27' }, 'K-Dawg': { target: '12.25', points: '13' }, Kiki: { target: '7', points: '7' } };
  const seen: string[] = [];
  for (let n = 4; n <= 7; n++) {
    await hostBtn(host, 'host-pt-next').click();
    const chip = tv.getByTestId('pt-tv-chip');
    await expect(chip).toContainText(n === 7 ? 'Host’s Special' : `Challenge ${n}`);
    if (n === 4) {
      await settle(tv, 5000);
      await shot(tv, '21-tv-contestant-choice');
    }
    if (n === 7) {
      await settle(tv, 4000);
      await shot(tv, '22-tv-hosts-special');
    }
    for (const p of players) await expect(p.page.getByTestId('pt-sw')).toHaveAttribute('data-state', 'idle', { timeout: 15_000 });
    const target = (await tv.getByTestId('pt-tv-target').textContent())!.replace(/\s*s$/, '');
    const strip = (await tv.locator('body').innerText()).toLowerCase(); // the TV uppercases with CSS
    if (n < 7) {
      const who = Object.keys(expected).find((k) => strip.includes(`${k.toLowerCase()}’s choice`))!;
      expect(who).toBeTruthy();
      expect(target).toBe(expected[who].target);
      expect(strip).toContain(`for ${expected[who].points} pts`);
      seen.push(who);
    } else expect(target).toBe('30');
    for (const p of players) {
      await down(p, 'pt-sw-start');
      await p.page.waitForTimeout(200);
      await down(p, 'pt-sw-stop');
      await down(p, 'pt-sw-lock');
    }
    await hostRun(100); // the Host stops even earlier: everyone beats him
    await hostBtn(host, 'host-pt-reveal').click();
    await expect(tv.locator('[data-testid^="pt-diff-"]').first()).toBeVisible({ timeout: 20_000 });
    if (n === 4) {
      await expect(tv.getByTestId('pt-bth-Lisey')).toBeVisible({ timeout: 20_000 });
      await settle(tv, 800);
      await shot(tv, '22b-tv-beat-the-host');
    }
  }
  expect(seen.sort()).toEqual(['K-Dawg', 'Kiki', 'Lisey']);
  await settle(tv, 2500);
  await shot(tv, '23-tv-final-reveal');

  // ---- Round end: the ordinary round-winner House Rule (separate from the Fastest Finger bonus)
  await hostBtn(host, 'host-finish-game').click();
  await hostBtn(host, 'host-reveal-round').click();
  await expect(host.getByTestId('host-round-rule').or(host.getByTestId('host-round-draw'))).toBeVisible();
  await settle(tv, 3000);
  await shot(tv, '24-tv-round-winner');
  await hostBtn(host, 'host-round-continue').click();
  // Perfect Timing opens Act III: no scheduled leaderboard after it (the second one follows Name That Tune).
  await expect(host.getByTestId('host-wheel')).toBeVisible();
  await expect(host.getByTestId('host-leaderboard-due')).toHaveCount(0);
});
