import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import { clearTv, openForfeits, finishRound, hostBtn, jumpToGame, openShow, startGame01, type Player, type Show, register, ROSTER, hostAct, allSeatsReal, settle } from './fixtures';

/**
 * Whole-show layer (docs/10-whole-show.md) across five browser sessions:
 * opening order + first House Rule, the iPad production desk, three-tap
 * RULE BREAK! (deferred while music plays, undo), Headmaster, TV takeovers,
 * leaderboard reveal, pause, round winners with a tie wheel, House Rule
 * proposal → approval, the phone Rules button, and payload privacy.
 */
const IPAD = { width: 1133, height: 744 };
const FTL = lineupIndex('finish-that-lyric'); // 06B: off in the show, kept last; the e2e server enables it

const overlay = (tv: Page) => tv.getByTestId('tv-overlay');

async function ruleBreak(host: Page, who: string, rule = 1) {
  await host.getByTestId('host-side').getByTestId('host-rule-break').click(); // tap 1
  await host.getByTestId(`host-rb-who-${who}`).click(); // tap 2
  await host.getByTestId(`host-rb-rule-${rule}`).click(); // tap 3 — recorded
}

/** Plays Game 6B: original correct on the listed challenge numbers, otherwise no winner. */
async function playFtl(show: Show, wins: number[]) {
  const { host } = show;
  for (let i = 1; i <= 9; i++) {
    await hostBtn(host, 'host-ftl-play-big').click();
    if (wins.includes(i)) await hostBtn(host, 'host-ftl-correct').click();
    else {
      await hostBtn(host, 'host-ftl-wrong').click();
      await hostBtn(host, 'host-ftl-open-steal').click();
      await hostBtn(host, 'host-ftl-nowinner').click();
    }
    await hostBtn(host, 'host-ftl-next-skip').click();
  }
}

test('whole show: opening, iPad desk, RULE BREAK!, Headmaster, takeovers, round winners, House Rule law-making', async ({ browser }) => {
  test.setTimeout(360_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const tvFrames: string[] = [];
  tv.on('websocket', (ws) => ws.on('framereceived', (f) => tvFrames.push(String(f.payload))));
  await host.setViewportSize(IPAD);
  // Phase 2.2 thumb layout: the Chaos Panel is a drawer opened from the thumb bar; keep it open for this test.
  await host.getByTestId('host-fab-chaos').click();
  await expect(host.getByTestId('host-side')).toBeVisible();

  // ---- Opening order: no rules in the lobby; trailer → welcome (Headmaster) → Game 1 rules → House Rules → first rule → Game 1.
  await expect(A.page.getByTestId('rules-button')).toHaveText('RULES (0)');
  await expect(host.getByTestId('host-rule-break')).toBeDisabled();
  await show.shot(host, 'ws-00-ipad-lobby');
  await startGame01(show);
  await expect(A.page.getByTestId('rules-button')).toHaveText('RULES (1)');
  await show.shot(host, 'ws-01-ipad-game1');

  // ---- Phone Rules button: compact sheet, closes back to the same screen.
  await A.page.getByTestId('rules-button').click();
  await expect(A.page.getByTestId('rules-sheet-rule-1')).toContainText('LEFT HAND ONLY');
  await expect(A.page.getByTestId('rules-sheet-rule-1')).toContainText('Introduced by The Host');
  await show.shot(A.page, 'ws-02-phone-rules');
  await A.page.getByTestId('rules-close').click();
  await expect(A.page.getByTestId('rules-sheet')).toHaveCount(0);

  // ---- RULE BREAK! in exactly three taps → TV alarm → exact restore. (11 Dec: the Host's own name is never offered
  // to him as an offender on his screens.)
  await tv.waitForTimeout(7500); // the first-rule proclamation finishes
  await expect(overlay(tv)).toHaveCount(0);
  await host.getByTestId('host-side').getByTestId('host-rule-break').click();
  await expect(host.getByTestId('host-rb-who-The Host')).toHaveCount(0);
  await host.getByTestId('host-rule-break-cancel').click();
  await ruleBreak(host, B.name);
  await expect(overlay(tv)).toHaveAttribute('data-kind', 'ruleBreak');
  await expect(tv.getByTestId('ov-offender')).toHaveText(B.name);
  await settle(tv, 700);
  await show.shot(tv, 'ws-03-rule-break');
  await tv.waitForTimeout(5000);
  await expect(overlay(tv)).toHaveAttribute('data-kind', 'ruleBreak'); // held until the Host clears it (10 Dec)
  await clearTv(host);
  await expect(overlay(tv)).toHaveCount(0);
  await expect(tv.getByTestId('stage-intro')).toBeVisible(); // the game screen underneath, untouched
  await ruleBreak(host, D.name);
  await clearTv(host);
  // The Forfeits section (top of the desk): open the row, undo the accidental call.
  await openForfeits(host);
  await host.getByTestId(`host-ff-toggle-${D.name}`).click();
  await expect(host.getByTestId(`host-owed-${D.name}`)).toContainText('LEFT HAND ONLY');
  await host.getByTestId(`host-owed-${D.name}`).getByTestId('host-incident-undo').click(); // accidental → fast undo
  await expect(host.getByTestId(`host-owed-${D.name}`)).toHaveCount(0);
  await expect(host.getByTestId('host-private-stats')).toContainText('🚨 1');

  // ---- Headmaster (separate stat).
  await hostBtn(host, 'host-headmaster').click();
  await hostBtn(host, `host-hm-${B.name}`).click();
  await expect(tv.getByTestId('ov-headmaster')).toBeVisible();
  await settle(tv, 800);
  await show.shot(tv, 'ws-04-headmaster');
  await clearTv(host);
  await expect(overlay(tv)).toHaveCount(0);

  // ---- TV takeovers (a folded section since 10 Dec): VAR, Breaking News, House Rules, Shot Time, leaderboard, pause.
  if ((await host.getByTestId('host-fold-takeovers').getAttribute('data-open')) !== 'yes') await host.getByTestId('host-fold-takeovers-toggle').click();
  await hostBtn(host, 'host-var').click();
  await expect(tv.getByTestId('ov-var-reviewing')).toBeVisible();
  await show.shot(tv, 'ws-05-var');
  await hostBtn(host, 'host-var-overturned').click();
  await expect(tv.getByTestId('ov-var-decision')).toContainText('overturned');
  await tv.waitForTimeout(1500);
  await expect(overlay(tv)).toHaveAttribute('data-kind', 'var'); // the verdict holds until the host resumes
  await hostBtn(host, 'host-overlay-dismiss').click();
  await expect(overlay(tv)).toHaveCount(0, { timeout: 8000 });
  await host.getByTestId('host-message-text').fill('Keira has been spotted with a second drink');
  await hostBtn(host, 'host-breaking-news').click();
  await expect(tv.getByTestId('ov-news-text')).toHaveText('Keira has been spotted with a second drink');
  await settle(tv, 900);
  await show.shot(tv, 'ws-06-breaking-news');
  await hostBtn(host, 'host-overlay-dismiss').click();
  await hostBtn(host, 'host-show-rules').click();
  await expect(tv.getByTestId('ov-house-rules')).toContainText('LEFT HAND ONLY');
  await show.shot(tv, 'ws-07-house-rules');
  await hostBtn(host, 'host-overlay-dismiss').click();
  expect(tvFrames.join('')).not.toContain('"rows"');
  await hostBtn(host, 'host-leaderboard').click();
  await expect(tv.getByTestId('ov-leaderboard')).toBeVisible();
  await settle(tv, 4500);
  await show.shot(tv, 'ws-08-leaderboard');
  await hostBtn(host, 'host-overlay-dismiss').click();
  await expect(host.getByTestId('host-leaderboard')).toContainText('shown 1');
  await hostBtn(host, 'host-shot-time').click();
  await expect(tv.getByTestId('ov-shot-time')).toBeVisible();
  await show.shot(tv, 'ws-09-shot-time');
  await hostBtn(host, 'host-overlay-dismiss').click(); // holds until the host resumes
  await expect(overlay(tv)).toHaveCount(0, { timeout: 8000 });
  await hostBtn(host, 'host-sfx-airHorn').click();
  await hostBtn(host, 'host-pause').click();
  await expect(tv.getByTestId('ov-paused')).toBeVisible();
  await expect(A.page.getByTestId('player-paused')).toBeVisible();
  await expect(hostBtn(host, 'host-next')).toBeVisible();
  await hostBtn(host, 'host-next').click();
  await expect(host.getByTestId('host-error')).toContainText('paused');
  await hostBtn(host, 'host-resume').click();
  await expect(tv.getByTestId('ov-paused')).toHaveCount(0);
  await hostBtn(host, 'host-intermission').click();
  await expect(tv.getByTestId('ov-intermission')).toBeVisible();
  await settle(tv, 800);
  await show.shot(tv, 'ws-10-intermission');
  await show.shot(host, 'ws-10-ipad-intermission');
  await hostBtn(host, 'host-resume').click();
  await hostBtn(host, 'host-technical').click();
  await expect(tv.getByTestId('ov-technical')).toBeVisible();
  await show.shot(tv, 'ws-11-technical');
  await hostBtn(host, 'host-overlay-dismiss').click();
  // Phones never receive cumulative scores or the leaderboard snapshot.
  for (const p of players) {
    const j = p.frames.join('');
    expect(j).not.toContain('"rows"');
    expect(j).not.toContain('"totals"');
  }

  // ---- During music the alarm is recorded at once but waits for the next safe moment.
  await jumpToGame(show, FTL);
  await hostBtn(host, 'host-ftl-play-big').click();
  await ruleBreak(host, A.name);
  await expect(host.getByTestId('host-overlay-queue')).toContainText('Rule break');
  await tv.waitForTimeout(1500);
  await expect(overlay(tv)).toHaveCount(0); // never over the music
  await expect(overlay(tv)).toHaveAttribute('data-kind', 'ruleBreak', { timeout: 12_000 }); // after the cut
  await clearTv(host);
  await hostBtn(host, 'host-ftl-correct').click();
  await hostBtn(host, 'host-ftl-next-skip').click();

  // ---- Round winners: tie (Alise-seat and Keisha-seat score 5 each) → spin → privilege → House Rule.
  await playFtlFrom(show, 2, [2]);
  await host.getByTestId('host-finish-game').click();
  await expect(tv.getByTestId('tv-round-complete')).toBeVisible(); // the results hold first
  await host.getByTestId('host-reveal-round').click();
  await expect(tv.getByTestId('tv-round-end')).toHaveAttribute('data-winners', `${A.name},${B.name}`);
  await settle(tv, 1500);
  await show.shot(tv, 'ws-12-round-tie');
  await show.shot(host, 'ws-12-ipad-round');
  await hostBtn(host, 'host-round-draw').click();
  await expect(tv.getByTestId('tv-round-wheel')).toHaveAttribute('data-done', 'true', { timeout: 8000 });
  await show.shot(tv, 'ws-13-wheel');
  await hostBtn(host, 'host-round-rule').click();
  const makerName = (await tv.getByTestId('tv-round-rule-maker').textContent())!.match(/(?:🪶|✍️)\s*(.*) is writing/)![1];
  const maker = players.find((p) => p.name === makerName)!;
  const other = players.find((p) => p !== maker && p !== D)!;
  await expect(maker.page.getByTestId('privilege-card')).toHaveAttribute('data-status', 'open');
  await expect(other.page.getByTestId('privilege-card')).toHaveCount(0);
  await show.shot(maker.page, 'ws-14-phone-write-rule');
  await maker.page.getByTestId('privilege-title').fill('NO FIRST NAMES');
  await maker.page.getByTestId('privilege-text').fill('Nobody may say anyone’s first name');
  await maker.page.getByTestId('privilege-submit').click();
  await expect(maker.page.getByTestId('privilege-card')).toHaveAttribute('data-status', 'submitted');
  await expect(host.getByTestId(`host-proposal-${makerName}`)).toHaveAttribute('data-status', 'submitted');
  await show.shot(host, 'ws-15-ipad-approve');
  // Private until approved.
  for (const f of [tvFrames, other.frames, D.frames]) expect(f.join('')).not.toContain('NO FIRST NAMES');
  await host.getByTestId('host-proposal-text').fill('Nobody may say anyone’s first name (surnames are fine)');
  // This host context is an emulated *phone* resized to iPad width; mobile emulation skews click coordinates
  // inside the fixed Chaos Panel (in-page hit-testing confirms the button is on top). Dispatch the click instead.
  await hostBtn(host, 'host-approve-rule').scrollIntoViewIfNeeded();
  await hostBtn(host, 'host-approve-rule').dispatchEvent('click');
  await expect(tv.getByTestId('ov-new-rule')).toBeVisible();
  await settle(tv, 1200);
  await show.shot(tv, 'ws-16-new-rule');
  await expect(A.page.getByTestId('rules-button')).toHaveText('RULES (2)');
  await expect(maker.page.getByTestId('privilege-card')).toHaveAttribute('data-status', 'approved');
  await hostBtn(host, 'host-overlay-continue').click(); // the proclamation holds until the host clears the TV
  await hostBtn(host, 'host-round-continue').click();
  // 06B is kept last in the lineup (final order, 10 Dec): after it comes the closing sequence.
  await expect(host.getByTestId('host-start-awards')).toBeVisible();
  await show.close();
});

/** Plays the rest of 6B starting at challenge `from` (1-based). */
async function playFtlFrom(show: Show, from: number, wins: number[]) {
  const { host } = show;
  for (let i = from; i <= 9; i++) {
    await hostBtn(host, 'host-ftl-play-big').click();
    if (wins.includes(i)) await hostBtn(host, 'host-ftl-correct').click();
    else {
      await hostBtn(host, 'host-ftl-wrong').click();
      await hostBtn(host, 'host-ftl-open-steal').click();
      await hostBtn(host, 'host-ftl-nowinner').click();
    }
    await hostBtn(host, 'host-ftl-next-skip').click();
  }
}

test('phone host: RULE BREAK! still three taps from the header; all-zero round has no House Rule @webkit', async ({ browser }) => {
  test.setTimeout(240_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  await startGame01(show);
  await tv.waitForTimeout(7500);
  await host.getByTestId('host-fab-rule-break').click(); // tap 1
  await host.getByTestId(`host-rb-who-${players[2].name}`).click(); // tap 2
  await show.shot(host, `ws-20-phone-rule-break-${browser.browserType().name()}`);
  await host.getByTestId('host-rb-rule-1').click(); // tap 3
  await expect(tv.getByTestId('ov-offender')).toHaveText(players[2].name);
  await host.getByTestId('host-fab-chaos').click();
  await expect(host.getByTestId('host-chaos-sheet')).toBeVisible();
  await show.shot(host, `ws-21-phone-chaos-${browser.browserType().name()}`);
  await host.getByRole('button', { name: 'Close' }).click();
  await clearTv(host); // the call-out holds until the Host clears it (10 Dec)
  await expect(tv.getByTestId('ov-offender')).toHaveCount(0);
  await jumpToGame(show, FTL);
  await playFtl(show, []);
  await host.getByTestId('host-finish-game').click();
  await host.getByTestId('host-reveal-round').click();
  await expect(tv.getByTestId('tv-round-zero')).toBeVisible({ timeout: 8000 });
  await expect(host.getByTestId('host-round-rule')).toHaveCount(0);
  for (const p of players) await expect(p.page.getByTestId('privilege-card')).toHaveCount(0);
  await finishRoundContinue(host);
  await show.close();
});

async function finishRoundContinue(host: Page) {
  await host.getByTestId('host-round-continue').click();
}

test('rehearsal: TEST immunity designation → POWER UNLOCKED → shield on the phone → waive a forfeit, offence still counted', async ({ browser }) => {
  test.setTimeout(240_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const btn = host.getByRole('button', { name: /Scores, devices/ });
  if (await btn.isVisible()) await btn.click();
  await host.getByTestId('host-enter-rehearsal').click();
  await host.getByTestId('host-enter-rehearsal-confirm').click();
  await expect(host.getByTestId('host-rehearsal-banner')).toBeVisible(); // the view has switched (drawer remounts)
  await host.waitForTimeout(300);
  // Start from a fresh rehearsal session (an earlier test may have left it mid-game with contestants joined).
  const newSession = host.getByRole('button', { name: 'New show session…' });
  if (!(await newSession.isVisible())) await host.getByRole('button', { name: /Scores, devices/ }).click();
  await newSession.click();
  await host.getByRole('button', { name: 'Yes, start a new session' }).click();
  await allSeatsReal(host);
  await expect(host.getByTestId('host-seat-alise')).toContainText('not joined');
  const names = ['Practice A', 'Practice B', 'Practice D'];
  for (const [i, p] of players.entries()) await register(p.page, ROSTER[i], names[i], ['plum', 'teal', 'sunflower'][i]);
  const A: Player = players[0];
  if (await btn.isVisible()) await btn.click();
  await host.getByTestId('host-jump-1').click();
  await host.getByTestId('host-jump-confirm').click();
  // Rehearsal jump (Director's Cut): LEFT HAND ONLY in force + the round's own wheel → seal → ready → start.
  await hostBtn(host, 'host-wheel-finish').click();
  await hostBtn(host, 'host-wheel-next').click();
  await hostBtn(host, 'host-start-game').click();
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  await expect(A.page.getByTestId('buzzer')).toHaveAttribute('data-state', 'active');
  await A.page.getByTestId('buzzer').dispatchEvent('pointerdown');
  await hostBtn(host, 'host-correct').click(); // Game 01 Q01: never an immunity (the Director's Cut bug fix)
  await tv.waitForTimeout(1500);
  await expect(tv.getByTestId('ov-immunity')).toHaveCount(0);
  await expect(A.page.getByTestId('immunity-badge')).toHaveCount(0);
  // A shield (as if from a designated question) arrives PRIVATELY: the phone shows it, the TV shows nothing.
  await hostAct(show, { type: 'test.givePower', contestantId: 'alise', kind: 'immunity' });
  await expect(tv.getByTestId('ov-immunity')).toHaveCount(0);
  await show.shot(tv, 'ws-30-no-public-acquisition');
  await expect(A.page.getByTestId('immunity-badge')).toHaveText('🛡 1');
  await show.shot(A.page, 'ws-31-phone-shield');
  // Caught breaking a rule → use immunity: forfeit waived, offence still on the record.
  await host.getByTestId('host-fab-rule-break').click();
  await host.getByTestId(`host-rb-who-${names[0]}`).click();
  await host.getByTestId('host-rb-rule-1').click();
  await clearTv(host);
  // Immunity from the Forfeits section (the Host's backup for the phone).
  await openForfeits(host);
  if ((await host.getByTestId(`host-ff-${names[0]}`).locator('.ff-detail').count()) === 0) await host.getByTestId(`host-ff-toggle-${names[0]}`).click();
  await host.getByTestId(`host-ff-detail-${names[0]}`).getByTestId('host-use-immunity').click();
  await expect(tv.getByTestId('ov-immunity')).toContainText('Immunity invoked', { timeout: 25_000 });
  await clearTv(host);
  await host.getByTestId('host-fab-chaos').click();
  const sheet = host.getByTestId('host-chaos-sheet');
  await expect(A.page.getByTestId('immunity-badge')).toHaveCount(0);
  await expect(sheet.getByTestId(`stat-immunity-${names[0]}`)).toHaveText('🛡 0/1');
  await expect(sheet.getByTestId('host-private-stats')).toContainText('🚨 1');
  await show.shot(host, 'ws-32-phone-chaos-immunity');
  await host.getByRole('button', { name: 'Close' }).click();
  // Leave rehearsal clean for later tests.
  if (await btn.isVisible()) await btn.click();
  await host.getByRole('button', { name: 'New show session…' }).click();
  await host.getByRole('button', { name: 'Yes, start a new session' }).click();
  await hostBtn(host, 'host-exit-rehearsal').click();
  await show.close();
});
