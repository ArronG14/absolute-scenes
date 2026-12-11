import { expect, test, type Page } from './test';
import { SCREEN_DIR, SHOTS, hostAct, openForfeits, openShow, startGame01 } from './fixtures';

/**
 * Host experience amendment (docs/23-host-experience.md): major TV announcements hold until 📺 Clear TV; the
 * Host Action Dock (bottom / left / right, remembered; phones fall back to the bottom); a yellow card in two
 * taps, a red card with a confirmation; ONE Forfeits section with per-person rows and a completed history;
 * Buy Your Freedom at 10 settles automatically; collapsible admin sections remember themselves.
 * Screenshots (E2E_SHOTS=1): test-screens/hx-<browser>-*.png.
 */
test.use({ actionTimeout: 15_000 });

const IPAD_LANDSCAPE = { width: 1133, height: 744 };
const IPAD_PORTRAIT = { width: 744, height: 1133 };
const IPHONE = { width: 390, height: 844 };

test('Host experience: held announcements, the action dock, quick cards, one Forfeits section @webkit', async ({ browser, browserName }) => {
  test.setTimeout(300_000);
  const show = await openShow(browser, [
    { name: 'Lisey', colour: 'tomato' },
    { name: 'K-Dawg', colour: 'cobalt' },
    { name: 'Kiki', colour: 'mint' },
  ]);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const shot = async (p: Page, n: string) => {
    if (SHOTS) await p.screenshot({ path: `${SCREEN_DIR}/hx-${browserName}-${n}.png` });
  };
  const overlay = tv.getByTestId('tv-overlay');
  const clearTv = host.getByTestId('host-overlay-continue');
  await startGame01(show);
  await host.setViewportSize(IPAD_LANDSCAPE);

  // ---- The Forfeits section sits at the top of the desk; admin sections start folded as specified.
  await expect(host.getByTestId('host-forfeits-total')).toHaveText('All clear');
  await host.getByTestId('host-fab-chaos').click();
  await expect(host.getByTestId('host-fold-takeovers')).toHaveAttribute('data-open', 'no');
  await expect(host.getByTestId('host-fold-bounty')).toHaveAttribute('data-open', 'yes');
  await host.getByTestId('host-chaos-close').click();

  // ---- A rule break from the dock: the TV holds it (alarm settles, no loop) until Clear TV is the big button.
  await host.getByTestId('host-fab-rule-break').click();
  await expect(host.getByTestId('host-rb-who-The Host')).toHaveCount(0); // never his own name on his screen (11 Dec)
  await expect(host.getByTestId('host-rb-sheet').locator('.quick-person')).toHaveCount(3); // the card pop-up's row
  await host.getByTestId('host-rb-who-Lisey').click();
  await host.getByTestId('host-rb-rule-1').click();
  await expect(overlay).toHaveAttribute('data-kind', 'ruleBreak');
  await tv.waitForTimeout(6500); // longer than the old ~4 s auto-dismiss
  await expect(overlay).toHaveAttribute('data-kind', 'ruleBreak');
  await expect(tv.locator('[data-settled="yes"]')).toBeVisible();
  await expect(clearTv).toHaveText('📺 Clear TV ▶');
  await expect(clearTv).toHaveClass(/thumb-primary-tv/);
  // The primary is far bigger than any admin button.
  const big = (await clearTv.boundingBox())!;
  const small = (await host.getByTestId('host-fab-yellow').boundingBox())!;
  expect(big.width).toBeGreaterThan(small.width * 3);
  // Nothing goes live underneath a held announcement.
  await expect(host.getByTestId('host-forfeits-total')).toHaveText('1 outstanding');
  await shot(host, '01-ipad-clear-tv-primary');
  await shot(tv, '02-tv-rule-break-held');
  // Reconnecting never dismisses it or repeats it.
  await tv.reload();
  await expect(overlay).toHaveAttribute('data-kind', 'ruleBreak');
  await host.reload();
  await expect(clearTv).toHaveText('📺 Clear TV ▶');
  await expect(host.getByTestId('host-forfeits-total')).toHaveText('1 outstanding');
  await clearTv.click();
  await expect(overlay).toHaveCount(0);
  await expect(tv.getByTestId('stage-intro')).toBeVisible(); // the game screen underneath, untouched

  // ---- Yellow card in two taps (dock → who).
  await host.getByTestId('host-fab-yellow').click();
  // Quick reason: the short label fills the full, editable reason.
  await host.getByTestId('host-quick-yellow-reason-chatting-shit').click();
  await expect(host.getByTestId('host-quick-yellow-reason-text')).toHaveValue('Excessive shit-talking');
  await shot(host, '03-ipad-quick-yellow');
  await host.getByTestId('host-quick-yellow-K-Dawg').click();
  await expect(tv.getByTestId('ov-card')).toHaveAttribute('data-card', 'yellow');
  await expect(tv.getByTestId('ov-card-reason')).toHaveText('Excessive shit-talking');
  await B.page.getByTestId('card-choose-shot').click();
  await tv.waitForTimeout(5500);
  await expect(tv.getByTestId('ov-card')).toBeVisible(); // held
  await clearTv.click();
  await expect(overlay).toHaveCount(0);

  // ---- Red card: dock → who → confirm (the safeguard stays).
  await host.getByTestId('host-fab-red').click();
  await host.getByTestId('host-quick-red-Kiki').click();
  await expect(tv.getByTestId('tv-overlay')).toHaveCount(0); // nothing yet
  // A custom reason, typed over a quick one.
  await host.getByTestId('host-quick-red-reason-confirm-moving-mad').click();
  await host.getByTestId('host-quick-red-reason-confirm-text').fill('Moving absolutely mad on the stairs');
  await host.getByTestId('host-quick-red-confirm').click();
  await expect(tv.getByTestId('ov-card')).toHaveAttribute('data-card', 'red');
  await expect(tv.getByTestId('ov-card-reason')).toHaveText('Moving absolutely mad on the stairs');
  await D.page.getByTestId('card-choose-shots').click();
  await clearTv.click();

  // ---- Forfeits: per person, obligations vs shots.
  // The section sits BELOW the game controls and starts folded, the summary still on its header (11 Dec).
  const game = (await host.locator('.host-actions').first().boundingBox())!;
  const ffBox = (await host.getByTestId('host-forfeits').boundingBox())!;
  expect(ffBox.y).toBeGreaterThan(game.y - 400); // not at the top of the desk any more
  await expect(host.getByTestId('host-forfeits')).toHaveAttribute('data-open', 'no');
  await expect(host.getByTestId('host-forfeits-toggle')).toContainText('Lisey 1');
  await openForfeits(host);
  await expect(host.getByTestId('host-ff-count-Lisey')).toHaveText('1');
  await expect(host.getByTestId('host-ff-count-K-Dawg')).toHaveText('1');
  await expect(host.getByTestId('host-ff-count-Kiki')).toHaveText('2'); // a red card's 2 shots = two one-shot obligations
  await expect(host.getByTestId('host-forfeits-total')).toHaveText('4 outstanding');
  await host.getByTestId('host-ff-toggle-Kiki').click();
  await expect(host.getByTestId('host-ff-detail-Kiki').getByTestId('host-owed-Kiki')).toHaveCount(2);
  await expect(host.getByTestId('host-ff-detail-Kiki')).toContainText('Red card');
  await expect(host.getByTestId('host-ff-detail-Kiki')).toContainText('Moving absolutely mad on the stairs'); // the full reason in the history
  await shot(host, '04-ipad-forfeits-expanded');

  // ---- Buy Your Freedom (10): settled automatically, a held announcement, in the history.
  await A.page.getByTestId('forfeit-badge').click();
  await A.page.getByTestId('buy-freedom').first().click();
  await expect(A.page.getByTestId('freedom-confirm')).toContainText('10 championship points');
  await A.page.getByTestId('freedom-confirm-yes').click();
  await expect(tv.getByTestId('ov-freedom')).toBeVisible();
  await expect(tv.getByTestId('ov-freedom-amount')).toHaveText('−10');
  await expect(host.getByTestId('host-ff-count-Lisey')).toHaveText('0');
  await tv.waitForTimeout(1500);
  await shot(tv, '05-tv-freedom-held');
  await clearTv.click();
  // ---- Kiki serves her red card; history records both resolutions.
  await host.getByTestId('host-ff-detail-Kiki').getByTestId('host-shot-taken').first().click();
  await expect(host.getByTestId('host-ff-count-Kiki')).toHaveText('1');
  await host.getByTestId('host-ff-detail-Kiki').getByTestId('host-shot-taken').first().click();
  await expect(host.getByTestId('host-ff-count-Kiki')).toHaveText('0');
  await host.getByTestId('host-fold-ff-history-toggle').click();
  await expect(host.getByTestId('host-ff-done-Lisey')).toHaveAttribute('data-status', 'bought');
  await expect(host.getByTestId('host-ff-done-Kiki').first()).toHaveAttribute('data-status', 'served');
  await shot(host, '06-ipad-forfeit-history');

  // ---- Points from the dock (selection + Apply = the existing safeguard); queued announcements in order.
  await host.getByTestId('host-fab-points').click();
  const pts = host.getByTestId('host-points-sheet');
  await expect(pts.locator('.quick-person')).toHaveCount(3);
  await pts.getByTestId('host-adjust-K-Dawg').click();
  await pts.getByTestId('host-adjust--5').click();
  await expect(pts.getByTestId('host-adjust-reason-dickhead')).toBeVisible(); // deductions get their own reasons
  await expect(pts.getByTestId('host-adjust-reason-generosity')).toHaveCount(0);
  await pts.getByTestId('host-adjust-5').click();
  await pts.getByTestId('host-adjust-reason-sportsmanship').click();
  await expect(pts.getByTestId('host-adjust-reason-text')).toHaveValue('Good sportsmanship');
  await shot(host, '06b-ipad-points-reasons');
  await pts.getByTestId('host-adjust-apply').click();
  await expect(overlay).toHaveAttribute('data-kind', 'pointsAdjust');
  await expect(tv.getByTestId('tv-overlay')).toContainText('Good sportsmanship');
  await hostAct(show, { type: 'social', action: { type: 'headmaster', loserId: 'keira', requestId: 'hx-hm' } });
  await tv.waitForTimeout(5000);
  await expect(overlay).toHaveAttribute('data-kind', 'pointsAdjust'); // the detention waits its turn
  await clearTv.click();
  await expect(overlay).toHaveAttribute('data-kind', 'headmaster');
  await clearTv.click();
  await expect(overlay).toHaveCount(0);
  await expect(host.getByTestId('host-ff-count-Kiki')).toHaveText('1'); // the detention is owed (never auto-served)

  // ---- A contestant reports the Host from her phone (he's on their list, never on his own).
  await A.page.getByTestId('report-button').click();
  await expect(A.page.getByTestId('report-who-alise')).toHaveCount(0);
  await A.page.getByTestId('report-who-host').click();
  await A.page.locator('[data-testid^="report-rule-"]').first().click();
  await expect(tv.getByTestId('ov-accusation')).toBeVisible();
  await expect(host.getByTestId('host-verdicts')).toContainText('you');
  await host.getByTestId('host-verdict-guilty').click();
  await clearTv.click();
  await expect(host.getByTestId('host-ff-The Host')).toHaveAttribute('data-owed', '1');

  // ---- Preferences survive a reload (Kiki's row and the history stay open).
  await host.reload();
  await expect(host.getByTestId('host-ff-detail-Kiki')).toBeVisible();
  await expect(host.getByTestId('host-ff-history')).toHaveAttribute('data-open', 'yes');

  // ---- Dock positions: left / right rails, remembered; the primary stays big on the far side.
  await host.getByTestId('host-fab-chaos').click();
  await host.getByTestId('host-dock-left').click();
  await expect(host.getByTestId('host-dock-rail')).toHaveAttribute('data-dock', 'left');
  await host.getByTestId('host-chaos-close').click();
  await shot(host, '07-ipad-dock-left');
  const railL = (await host.getByTestId('host-dock-rail').boundingBox())!;
  expect(railL.x).toBeLessThan(5);
  await host.reload();
  await expect(host.getByTestId('host-dock-rail')).toHaveAttribute('data-dock', 'left');
  await host.getByTestId('host-fab-chaos').click();
  await host.getByTestId('host-dock-right').click();
  await host.getByTestId('host-chaos-close').click();
  const railR = (await host.getByTestId('host-dock-rail').boundingBox())!;
  expect(railR.x + railR.width).toBeGreaterThan(IPAD_LANDSCAPE.width - 5);
  await host.getByTestId('host-fab-yellow').click();
  await shot(host, '08-ipad-dock-right-yellow-sheet');
  await host.getByTestId('host-quick-yellow').getByRole('button', { name: 'Cancel' }).click();
  // iPad portrait: the right rail still fits.
  await host.setViewportSize(IPAD_PORTRAIT);
  await expect(host.getByTestId('host-dock-rail')).toBeVisible();
  await shot(host, '09-ipad-portrait-dock-right');
  // iPhone: falls back to the bottom (two rows), the saved choice kept for when there's room again.
  await host.setViewportSize(IPHONE);
  await expect(host.getByTestId('host-dock-rail')).toHaveCount(0);
  await expect(host.getByTestId('host-thumbbar')).toHaveAttribute('data-dock', 'bottom');
  // All six admin buttons fit on screen; the game's own big button stays full width above them.
  for (const id of ['rule-break', 'headmaster', 'yellow', 'red', 'points', 'chaos']) {
    const b = (await host.getByTestId(`host-fab-${id}`).boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(IPHONE.width);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  const g = (await host.locator('.host-actions .btn-primary').first().boundingBox())!;
  expect(g.width).toBeGreaterThan(IPHONE.width * 0.8);
  await shot(host, '10-iphone-dock-fallback');
  await host.setViewportSize(IPAD_LANDSCAPE);
  await expect(host.getByTestId('host-dock-rail')).toHaveAttribute('data-dock', 'right');
  // Back to the bottom for whoever uses this browser next.
  await host.getByTestId('host-fab-chaos').click();
  await host.getByTestId('host-dock-bottom').click();
  await expect(host.getByTestId('host-dock-rail')).toHaveCount(0);
  await show.close();
});
