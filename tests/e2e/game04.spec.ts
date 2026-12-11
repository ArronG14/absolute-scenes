import { expect, test, type Page } from './test';
import fs from 'node:fs';
import { hostBtn, hostScore, jumpToGame, openShow, finishRound, settle } from './fixtures';
import { scoreShot } from '../../src/engine/games/shotInTheDark/engine';

/** Game 04 — A Shot in the Dark across five independent browser sessions. */
const sitd = JSON.parse(fs.readFileSync('content/games/04-a-shot-in-the-dark.json', 'utf8'));
const answers: number[] = sitd.questions.map((q: { answer: number }) => q.answer);

async function guess(page: Page, value: string, lock = true) {
  await page.getByTestId('sitd-input').fill(value);
  if (lock) await page.getByTestId('sitd-lock').click();
}

test('Game 04: guesses held before the answer, rolling reveal, precision tiers, bullseyes, scoring', async ({ browser }) => {
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const pts = { [A.name]: 0, [B.name]: 0, [D.name]: 0 };
  const tally = (i: number, g: Record<string, number | null>) => {
    const r = scoreShot(answers[i], g, sitd.settings);
    for (const k of Object.keys(g)) pts[k] += r[k].total;
  };

  await jumpToGame(show, 3, false);
  await settle(tv, 1300);
  await show.shot(tv, 'g04-01-intro');
  await host.getByTestId('host-start-game').click();
  await expect(tv.getByTestId('question-ready')).toBeVisible();

  // ---- Q1 (2,618): bullseye / ridiculous / nice, D times out with a draft.
  await hostBtn(host, 'host-start-question').click();
  await expect(A.page.getByTestId('sitd-phone-question')).toContainText('Wembley');
  await A.page.getByTestId('sitd-input').fill('2617');
  await expect(A.page.getByTestId('sitd-input')).toHaveValue('2,617'); // separators shown, value unchanged
  await A.page.getByTestId('sitd-lock').click();
  await B.page.getByTestId('sitd-input').fill('-26.5');
  await expect(B.page.getByText(/Whole numbers only/)).toBeVisible();
  await guess(B.page, '2600');
  await guess(D.page, '2700', false); // never locks → latest valid draft submitted at timeout
  await show.shot(tv, 'g04-02-open');
  await show.shot(A.page, 'g04-02-phone-locked');
  await show.shot(D.page, 'g04-02-phone-input');
  await expect(tv.locator('[data-testid^="sitd-guess-"]')).toHaveCount(0); // never before close
  await expect(tv.getByTestId('sitd-stage')).toHaveAttribute('data-phase', 'guesses', { timeout: 12_000 });
  await expect(tv.getByTestId(`sitd-guess-${D.name}`)).toHaveText('2,700');
  await expect(tv.getByTestId(`sitd-guess-${A.name}`)).toHaveText('2,617');
  await settle(tv, 1500);
  await show.shot(tv, 'g04-03-guesses-held');
  // The answer stays hidden — no automatic reveal, not even in the network payloads.
  await expect(tv.getByTestId('sitd-answer')).toHaveCount(0);
  for (const p of players) expect(p.frames.join('')).not.toMatch(/"answer":2618/);
  await expect(host.getByTestId(`host-sub-${D.name}`)).toContainText('auto-submitted');
  await hostBtn(host, 'host-reveal').click();
  await expect(tv.getByTestId('sitd-answer')).toHaveAttribute('data-value', '2618');
  // Final amendment 3.2: the opening of the reveal is a magnitude-free scramble.
  await expect(tv.getByTestId('sitd-scramble')).toBeVisible();
  await expect(tv.getByTestId('sitd-answer')).not.toContainText('2,618');
  const t0 = Date.now();
  const at = (ms: number) => tv.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
  await at(1500);
  await show.shot(tv, 'g04-04-reels-rolling');
  await at(4100);
  await show.shot(tv, 'g04-05-tiers');
  await expect(tv.getByTestId(`sitd-card-${A.name}`)).toHaveAttribute('data-tier', 'bullseye');
  await expect(tv.getByTestId(`sitd-card-${B.name}`)).toHaveAttribute('data-tier', 'ridiculous');
  await expect(tv.getByTestId(`sitd-card-${D.name}`)).toHaveAttribute('data-tier', 'nice');
  await expect(tv.getByTestId(`sitd-total-${A.name}`)).toHaveText('+40');
  await expect(tv.getByTestId(`sitd-total-${B.name}`)).toHaveText('+20');
  await expect(tv.getByTestId(`sitd-total-${D.name}`)).toHaveText('+5');
  await expect(tv.getByTestId(`sitd-bullseye-${A.name}`)).toBeVisible({ timeout: 6000 });
  await settle(tv, 900);
  await show.shot(tv, 'g04-06-bullseye');
  tally(0, { [A.name]: 2617, [B.name]: 2600, [D.name]: 2700 });
  await expect(A.page.getByTestId('player-result')).toHaveAttribute('data-total', '40');
  await show.shot(A.page, 'g04-06-phone-result');
  await at(9000);
  await show.shot(tv, 'g04-07-results');
  // Reconnect during results: no replayed points, answer shown immediately.
  await A.page.reload();
  await expect(A.page.getByTestId('player-result')).toHaveAttribute('data-total', '40');
  await tv.reload();
  await expect(tv.getByTestId('sitd-answer')).toBeVisible();
  for (const p of players) expect(await hostScore(host, p.name)).toBe(pts[p.name]);

  // ---- Q2 (181): two bullseyes; each gets its own jackpot. D guesses zero.
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  await guess(A.page, String(answers[1]));
  await guess(B.page, String(answers[1] + 1));
  await guess(D.page, '0');
  await hostBtn(host, 'host-reveal').click();
  await expect(tv.getByTestId(`sitd-bullseye-${A.name}`)).toBeVisible({ timeout: 8000 });
  await expect(tv.getByTestId(`sitd-bullseye-${B.name}`)).toBeVisible({ timeout: 8000 });
  await settle(tv, 800);
  await show.shot(tv, 'g04-08-second-bullseye');
  tally(1, { [A.name]: answers[1], [B.name]: answers[1] + 1, [D.name]: 0 });

  // ---- Q3: impressive tier and a missing guess.
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  const a3 = answers[2];
  await guess(A.page, String(a3 + Math.floor(a3 * 0.008))); // 0.8% → ABSOLUTELY RIDICULOUS
  await guess(B.page, String(Math.round(a3 * 1.025))); // 2.5% → IMPRESSIVELY CLOSE
  await expect(tv.getByTestId('sitd-stage')).toHaveAttribute('data-phase', 'guesses', { timeout: 12_000 });
  await expect(tv.getByTestId(`sitd-card-${D.name}`)).toContainText('NO GUESS');
  await hostBtn(host, 'host-reveal').click();
  await expect(tv.getByTestId(`sitd-card-${B.name}`)).toHaveAttribute('data-tier', 'impressive');
  await expect(tv.getByTestId(`sitd-card-${A.name}`)).toHaveAttribute('data-tier', 'ridiculous');
  tally(2, { [A.name]: a3 + Math.floor(a3 * 0.008), [B.name]: Math.round(a3 * 1.025), [D.name]: null });
  await settle(tv, 4500);
  await show.shot(tv, 'g04-09-impressive-missing');

  // ---- Q4–Q10: quick rounds.
  for (let i = 3; i < 10; i++) {
    await hostBtn(host, 'host-next').click();
    await expect(tv.getByTestId('sitd-number')).toContainText(String(i + 1).padStart(2, '0'));
    await hostBtn(host, 'host-start-question').click();
    const a = answers[i];
    const g = { [A.name]: a * 2, [B.name]: Math.round(a * 1.04), [D.name]: Math.round(a / 2) };
    for (const p of players) await guess(p.page, String(g[p.name]));
    await hostBtn(host, 'host-reveal').click();
    await expect(tv.getByTestId('sitd-answer')).toBeVisible();
    tally(i, g);
  }
  await hostBtn(host, 'host-next').click();
  await expect(tv.getByTestId('game-complete')).toBeVisible();
  for (const p of players) expect(await hostScore(host, p.name)).toBe(pts[p.name]);
  await finishRound(host);
  await expect(tv.getByTestId('next-game-title')).toHaveText('The Connection');
  await expect(tv.getByTestId('transition-placeholder')).toHaveCount(0); // Game 05 is implemented
  await expect(host.locator('.desk-primary')).toContainText('Wheel of Chaos'); // Phase 3: the wheel comes before every round
  await expect(host.getByTestId('host-wheel-skip')).toContainText('The Connection');
  await show.close();
});
