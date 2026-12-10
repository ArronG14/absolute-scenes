import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, hostAct, hostBtn, jumpToGame, openShow, primary, type Show, settle } from './fixtures';

/**
 * Phase 2 production walkthrough: registration with real photo uploads →
 * opening ceremony → Game 1 title/demo/ready → a real round (6B) → ROUND
 * COMPLETE → reveal → House Rule → scheduled leaderboard race → the signature
 * moments → awards → grand finale (auto trailer fallback) → credits.
 * Screenshots of TV, iPad desk and phones land in test-screens/p2-*.png.
 */

async function makePhoto(page: Page, file: string, hue: number) {
  const data = await page.evaluate((hue) => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1200; // portrait, so the crop/orientation path runs
    const g = c.getContext('2d')!;
    g.fillStyle = `hsl(${hue} 70% 55%)`;
    g.fillRect(0, 0, 900, 1200);
    g.fillStyle = '#f2c9a0';
    g.beginPath();
    g.arc(450, 470, 230, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1a1714';
    g.beginPath();
    g.arc(370, 430, 26, 0, Math.PI * 2);
    g.arc(530, 430, 26, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 16;
    g.beginPath();
    g.arc(450, 520, 90, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, hue);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
}

test('Phase 2: the whole production, end to end', async ({ browser }) => {
  test.setTimeout(600_000);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const scratch = await browser.newPage();
  const photos = [`${SCREEN_DIR}/face-a.jpg`, `${SCREEN_DIR}/face-b.jpg`];
  await makePhoto(scratch, photos[0], 200);
  await makePhoto(scratch, photos[1], 330);
  await scratch.close();

  const show: Show = await openShow(browser, [
    { name: 'Lisey', colour: 'bubblegum' },
    { name: 'K-Dawg', colour: 'cobalt' },
    { name: 'Kiki', colour: 'mint' },
  ], { photos: [photos[0], photos[1], undefined], quotes: ['I came here to win and to drink. Mostly the second.', 'Second place is just first loser.', 'I have read the rules. Once.'] });
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const shot = (p: Page, n: string) => show.shot(p, `p2-${n}`);

  // An iPad Mini landscape host alongside the phone host.
  const padCtx = await browser.newContext({ viewport: { width: 1133, height: 744 }, hasTouch: true });
  const pad = await padCtx.newPage();
  await pad.goto('/host');
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.getByTestId('host-desk')).toBeVisible();
  await pad.getByTestId('host-fab-chaos').click(); // the Chaos Panel drawer stays open on the iPad for this walkthrough

  // ---- Registration done: lobby → ALL CONTESTANTS REGISTERED, QR hidden; profiles secret from the host.
  await expect(tv.getByTestId('tv-all-registered')).toBeVisible();
  await expect(tv.getByTestId('join-qr')).toHaveCount(0);
  await expect(pad.getByTestId('host-seats')).not.toContainText('Lisey');
  await settle(tv, 1200);
  await shot(tv, '01-tv-all-registered');
  await shot(pad, '01-ipad-lobby');
  await shot(A.page, '01-phone-registered');
  // Privacy on the wire: B's phone never received A's nickname or quote before the intros.
  expect(B.frames.join('')).not.toContain('Lisey');
  expect(B.frames.join('')).not.toContain('came here to win');

  // ---- Opening (Phase 2.1): trailer (placeholder) → blackout → contestant-led intros, no host click until host-ready
  await primary(pad, /Start the show/);
  await hostBtn(pad, 'host-play-trailer').click();
  await expect(tv.getByTestId('trailer-placeholder')).toBeVisible();
  await settle(tv, 3000);
  await shot(tv, '02-tv-trailer-placeholder');
  await expect(tv.getByTestId('tv-ceremony')).toBeVisible({ timeout: 12_000 });
  for (const [i, p] of [A, B, D].entries()) {
    await expect(p.page.getByTestId('ceremony-handover')).toBeVisible({ timeout: 20_000 });
    await expect(tv.getByTestId('intro-card')).toBeVisible();
    await settle(tv, 2500);
    await shot(tv, `0${5 + i}-tv-intro-${i + 1}${i === 2 ? '-no-photo' : ''}`);
    await p.page.getByTestId('ceremony-handover').click();
    await expect(p.page.getByTestId('ceremony-done')).toBeVisible();
  }
  await expect(pad.getByTestId('host-start-my-intro')).toBeVisible();
  await pad.getByTestId('host-start-my-intro').click();
  await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'calculated-chaos', { timeout: 12_000 });
  await primary(pad, /Continue show/);
  await expect(tv.getByTestId('tv-host-entrance')).toBeVisible();
  await settle(tv, 2500);
  await shot(tv, '04-tv-host-welcome');
  await shot(pad, '04-ipad-entrance');
  await primary(pad, /Headmaster Rule/);
  await settle(tv, 5500);
  await shot(tv, '08-tv-headmaster');
  // Director's Cut: House Rules → LEFT HAND ONLY now open the show (the wheel is covered by directorsCut.spec).
  await primary(pad, /House Rules/);
  await hostBtn(pad, 'host-first-rule').click();
  await settle(tv, 2500);
  await shot(tv, '12-tv-proclamation');
  await hostAct(show, 'dismissFront');
  await hostBtn(pad, 'host-wheel-skip').click();
  await settle(tv, 4000);
  await shot(tv, '09-tv-act-one');

  // ---- Game 1: title sequence → demo (all four steps) → ready
  await primary(pad, /Game 1/);
  await settle(tv, 3000);
  await shot(tv, '10-tv-game1-title');
  await hostBtn(pad, 'host-show-demo').click();
  for (let s = 1; s <= 4; s++) {
    await expect(tv.getByTestId('tv-demo')).toHaveAttribute('data-step', String(s));
    await settle(tv, 4500);
    await shot(tv, `11-tv-game1-demo-${s}`);
    if (s === 2) await shot(pad, '11-ipad-demo');
    if (s < 4) await hostBtn(pad, 'host-demo-next').click();
  }
  await hostBtn(pad, 'host-ready').click();
  await settle(tv, 2000);
  await shot(tv, '13-tv-game1-ready');

  // ---- A real round: Game 6B (host-driven; switched off in the show, kept last in the lineup), Lisey wins
  await jumpToGame(show, lineupIndex('finish-that-lyric'), false);
  await settle(tv, 1500);
  await shot(tv, '14-tv-6b-ready');
  await hostBtn(host, 'host-start-game').click();
  for (let i = 0; i < 9; i++) {
    await hostAct(show, { type: 'game', action: { type: 'playCue', index: i } });
    if (i === 0 || i === 3) await hostAct(show, { type: 'game', action: { type: 'originalCorrect', index: i } });
    else {
      await hostAct(show, { type: 'game', action: { type: 'originalWrong', index: i } });
      await hostAct(show, { type: 'game', action: { type: 'openSteal', index: i } });
      await hostAct(show, { type: 'game', action: { type: 'noWinner', index: i } });
    }
    await hostAct(show, { type: 'game', action: { type: 'next', index: i } });
  }
  await expect(tv.getByTestId('ftl-recap')).toBeVisible(); // the game's own recap is preserved
  await shot(tv, '15-tv-6b-recap');
  await hostBtn(pad, 'host-finish-game').click();
  await expect(tv.getByTestId('tv-round-complete')).toBeVisible();
  await settle(tv, 1500);
  await shot(tv, '16-tv-round-complete');
  await shot(A.page, '16-phone-results-in');
  await shot(pad, '16-ipad-round-holding');
  expect(A.frames.slice(-3).join('')).not.toContain('"winners":["alise"]'); // nothing leaks during the hold
  await hostBtn(pad, 'host-reveal-round').click();
  await settle(tv, 1000);
  await shot(tv, '17-tv-round-build');
  await expect(tv.getByTestId('tv-round-winner-Lisey')).toBeVisible({ timeout: 6000 });
  await settle(tv, 1800);
  await shot(tv, '18-tv-round-winner');
  await hostBtn(pad, 'host-round-rule').click();
  await expect(A.page.getByTestId('privilege-card')).toBeVisible();
  await shot(A.page, '19-phone-privilege');
  await shot(tv, '19-tv-rule-maker');
  await hostBtn(pad, 'host-round-continue').click();

  // ---- A leaderboard (06B is now last in the lineup, so it's the Chaos Panel's extra reveal): one press runs the whole race
  await hostAct(show, { type: 'social', action: { type: 'adjustPoints', contestantId: 'keira', amount: -3, reason: 'Talking during the rules' } });
  await expect(tv.getByTestId('ov-points')).toBeVisible();
  await hostAct(show, 'dismissFront'); // the points award holds until the Host clears it (10 Dec)
  await hostAct(show, { type: 'social', action: { type: 'overlay', kind: 'leaderboard' } });
  await expect(tv.getByTestId('ov-leaderboard')).toBeVisible();
  await settle(tv, 1200);
  await shot(tv, '20-tv-leaderboard-start');
  await settle(tv, 4000);
  await shot(tv, '21-tv-leaderboard-race');
  await settle(tv, 8000);
  await shot(tv, '22-tv-leaderboard-locked');
  for (const p of players) expect(p.frames.join('')).not.toContain('"frames"');
  await hostAct(show, 'dismissFront');

  // ---- Signature moments
  const moment = async (action: Record<string, unknown>, name: string, wait = 1600) => {
    await hostAct(show, { type: 'social', action });
    await tv.waitForTimeout(wait);
    await shot(tv, name);
  };
  await hostAct(show, { type: 'social', action: { type: 'ruleBreak', offenderId: 'keisha', ruleId: '$firstRule', requestId: 'p2-rb' } });
  await settle(tv, 1500);
  await shot(tv, '23-tv-rule-break');
  await expect(B.page.getByTestId('phone-moment')).toHaveAttribute('data-mine', 'true');
  await shot(B.page, '23-phone-busted');
  await expect(B.page.getByTestId('forfeit-card')).toBeVisible();
  await hostAct(show, 'dismissFront'); // held until the Host clears it (10 Dec)
  await moment({ type: 'headmaster', loserId: 'keira', requestId: 'p2-hm' }, '24-tv-detention', 2200);
  await shot(D.page, '24-phone-detention');
  await hostAct(show, 'dismissFront'); // held until the Host clears it (10 Dec)
  await moment({ type: 'adjustPoints', contestantId: 'alise', amount: 10, reason: 'Best dressed' }, '25-tv-points-up', 1500);
  await shot(A.page, '25-phone-points');
  await hostAct(show, 'dismissFront'); // held until the Host clears it (10 Dec)
  await moment({ type: 'overlay', kind: 'var' }, '26-tv-var-reviewing', 2000);
  await hostBtn(pad, 'host-var-overturned').click();
  await settle(tv, 1200);
  await shot(tv, '27-tv-var-verdict');
  await hostAct(show, 'dismissFront');
  await moment({ type: 'overlay', kind: 'shotTime' }, '28-tv-shot-time', 2500);
  await hostAct(show, 'dismissFront');
  await moment({ type: 'overlay', kind: 'breakingNews', text: 'Local woman insists she knew the answer all along', portraitId: 'keisha' }, '29-tv-breaking-news', 2500);
  await hostAct(show, 'dismissFront');
  await moment({ type: 'pause', intermission: true, reason: 'Arron has to take a piss' }, '30-tv-intermission', 2000);
  await shot(A.page, '30-phone-intermission');
  await shot(pad, '30-ipad-intermission');
  await hostAct(show, { type: 'social', action: { type: 'resume' } });
  await moment({ type: 'overlay', kind: 'houseRules' }, '31-tv-house-rules', 1500);
  await hostAct(show, 'dismissFront');
  await moment({ type: 'overlay', kind: 'technical' }, '32-tv-technical', 1000);
  await hostAct(show, 'dismissFront');

  // ---- Awards (jump past the remaining games, as in rehearsal)
  await hostAct(show, { type: 'show.jumpToGame', gameIndex: lineupIndex('finish-that-lyric') + 1 });
  await expect(tv.getByTestId('tv-transition-awards')).toBeVisible();
  await shot(tv, '33-tv-games-done');
  await primary(pad, /Start the awards/);
  for (let i = 0; i < 8; i++) {
    await expect(tv.getByTestId('tv-awards')).toBeVisible();
    await settle(tv, 1500);
    if (i < 2) await shot(tv, `34-tv-award-${i + 1}-intro`);
    await hostBtn(pad, 'host-reveal-award').click();
    await expect(tv.getByTestId('tv-award-winners')).toBeVisible({ timeout: 6000 });
    await settle(tv, 1200);
    if (i < 3) await shot(tv, `35-tv-award-${i + 1}-winner`);
    if (i === 0) await shot(pad, '35-ipad-awards');
    // Wait for the desk to settle on the next step (never an instant check right after a reveal).
    await expect(pad.locator('.desk-primary')).toHaveText(/Next award|DECLASSIFIED|Grand Finale/);
    if (!(await pad.getByTestId('host-next-award').isVisible())) break;
    await hostBtn(pad, 'host-next-award').click();
  }

  // ---- The grand finale
  await hostBtn(pad, 'host-start-finale').click();
  await expect(tv.getByTestId('tv-finale')).toHaveAttribute('data-stage', 'retro-intro');
  await settle(tv, 1800);
  await shot(tv, '36-tv-retro-intro');
  await expect(tv.locator('[data-stage="retro"]')).toBeVisible({ timeout: 6000 });
  await settle(tv, 1500);
  await shot(tv, '37-tv-retro-stat');
  await expect(tv.locator('[data-stage="comes-down"]')).toBeVisible({ timeout: 90_000 });
  await settle(tv, 3500);
  await shot(tv, '38-tv-comes-down');
  await expect(tv.locator('[data-stage="blackout"]')).toBeVisible({ timeout: 8000 });
  await shot(tv, '39-tv-blackout');
  await expect(tv.locator('[data-stage="trailer-fallback"]')).toBeVisible({ timeout: 8000 });
  await settle(tv, 2500);
  await shot(tv, '40-tv-trailer-fallback');
  // The TV reports the (fallback) trailer's end itself → the podium, no host click.
  await expect(tv.locator('[data-stage="podium"]')).toBeVisible({ timeout: 15_000 });
  await settle(tv, 3500);
  await shot(tv, '41-tv-podium');
  await shot(pad, '41-ipad-podium');
  await hostBtn(pad, 'host-reveal-third').click();
  await settle(tv, 1500);
  await shot(tv, '42-tv-third');
  await hostBtn(pad, 'host-reveal-champion').click();
  await settle(tv, 1200);
  await shot(tv, '43-tv-champion-flip');
  await expect(tv.locator('[data-stage="champion"]')).toBeVisible({ timeout: 6000 });
  await settle(tv, 3500);
  await shot(tv, '44-tv-champion');
  await settle(tv, 3000);
  await shot(tv, '45-tv-champion-later');
  await hostBtn(pad, 'host-final-standings').click();
  await settle(tv, 1500);
  await shot(tv, '46-tv-standings');
  await hostBtn(pad, 'host-credits').click();
  await settle(tv, 6000);
  await shot(tv, '47-tv-credits');
  await shot(A.page, '47-phone-end');

  await padCtx.close();
  await show.close();
});
