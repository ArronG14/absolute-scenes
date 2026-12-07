import { expect, test } from '@playwright/test';
import { hostBtn, hostScore, jumpToGame, openShow, type Player } from './fixtures';
import fs from 'node:fs';
const bob = JSON.parse(fs.readFileSync('content/games/02-bullshit-or-britain.json', 'utf8'));

/** Game 02 — Bullshit or Britain across five independent browser sessions. */
const PTS = bob.settings.defaultPoints;
const answerOf = (i: number) => bob.headlines[i].answer as 'britain' | 'bullshit';
const flip = (v: string) => (v === 'britain' ? 'bullshit' : 'britain');

async function vote(p: Player, v: string, lock = true) {
  await p.page.getByTestId(`bob-${v}`).click();
  if (lock) await p.page.getByTestId('bob-lock').click();
}

test('Game 02: ten headlines, automatic voting/verdict, host progression, scoring', async ({ browser }) => {
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const pts = { [A.name]: 0, [B.name]: 0, [D.name]: 0 };

  await jumpToGame(show, 1, false);
  await expect(tv.getByTestId('game-intro')).toBeVisible();
  await tv.waitForTimeout(1000);
  await show.shot(tv, 'g02-01-intro');
  await host.getByRole('button', { name: /Start game/ }).click();
  await expect(tv.getByTestId('bob-ready')).toBeVisible();
  await show.shot(tv, 'g02-02-ready');

  // ---- Headline 1 (Britain): voting disabled until the headline animation ends.
  await hostBtn(host, 'host-start-question').click();
  await expect(tv.getByTestId('verdict-britain')).toHaveAttribute('data-state', 'waiting');
  await expect(A.page.getByTestId('bob-britain')).toBeDisabled();
  await expect(A.page.getByTestId('bob-phone-headline')).toContainText('bronze hedgehog');
  await expect(tv.getByTestId('verdict-britain')).toHaveAttribute('data-state', 'open');
  await expect(A.page.getByTestId('bob-britain')).toBeEnabled();
  await A.page.getByTestId('bob-bullshit').click(); // change of mind allowed
  await vote(A, 'britain');
  await vote(B, 'bullshit');
  await show.shot(tv, 'g02-03-voting');
  await show.shot(A.page, 'g02-03-phone-locked');
  await show.shot(B.page, 'g02-03-phone-open');
  // Privacy: nobody (TV or phones) has the explanation or answer before the verdict.
  for (const p of players) expect(p.frames.join('')).not.toContain('suspended sentence');
  await vote(D, 'britain'); // all locked → automatic verdict
  await expect(tv.getByTestId('bob-stamp')).toHaveAttribute('data-verdict', 'britain');
  await tv.waitForTimeout(500);
  await show.shot(tv, 'g02-04a-stamp-slam');
  await expect(tv.getByTestId(`bob-winner-${A.name}`)).toContainText(`+${PTS}`);
  await expect(tv.getByTestId(`bob-winner-${D.name}`)).toBeVisible();
  await expect(tv.getByTestId(`bob-winner-${B.name}`)).toHaveCount(0);
  await expect(tv.getByTestId('verdict-bullshit')).toHaveAttribute('data-state', 'wrong');
  await expect(tv.getByTestId('bob-explanation')).toContainText('suspended sentence');
  await expect(tv.getByTestId('bob-attribution')).toContainText('BBC News');
  await expect(A.page.getByTestId('player-result')).toHaveAttribute('data-correct', 'true');
  await expect(B.page.getByTestId('player-result')).toHaveAttribute('data-correct', 'false');
  pts[A.name] += PTS;
  pts[D.name] += PTS;
  await tv.waitForTimeout(2800);
  await show.shot(tv, 'g02-04-reveal');
  await show.shot(A.page, 'g02-04-phone-result');
  // Reconnect during the reveal: state restored, no replayed points.
  await D.page.reload();
  await expect(D.page.getByTestId('player-result')).toHaveAttribute('data-correct', 'true');
  await tv.reload();
  await expect(tv.getByTestId('bob-stamp')).toBeVisible();
  await expect(tv.getByTestId('bob-explanation')).toBeVisible();
  // Never auto-advances.
  await tv.waitForTimeout(1000);
  await expect(tv.getByTestId('bob-number')).toContainText('1');
  expect(await hostScore(host, A.name)).toBe(pts[A.name]);

  // ---- Headline 2 (Bullshit): host advance starts it; nobody correct → no names, no attribution.
  await hostBtn(host, 'host-next').click();
  await expect(tv.getByTestId('bob-number')).toContainText('2');
  await expect(A.page.getByTestId('bob-britain')).toBeEnabled();
  for (const p of players) await vote(p, 'britain');
  await expect(tv.getByTestId('bob-stamp')).toHaveAttribute('data-verdict', 'bullshit');
  await expect(tv.locator('[data-testid^="bob-winner-"]')).toHaveCount(0);
  await expect(tv.getByTestId('bob-explanation')).toContainText('Completely made up');
  await expect(tv.getByTestId('bob-attribution')).toHaveCount(0);
  await tv.waitForTimeout(2800);
  await show.shot(tv, 'g02-05-nobody-bullshit');

  // ---- Headline 3: timeout. A selects without locking (auto-submitted); others never vote.
  await hostBtn(host, 'host-next').click();
  await expect(A.page.getByTestId('bob-britain')).toBeEnabled();
  await vote(A, answerOf(2), false);
  await expect(tv.getByTestId('bob-stamp')).toBeVisible({ timeout: 12_000 });
  await expect(host.getByTestId(`host-sub-${A.name}`)).toContainText('auto-locked');
  await expect(host.getByTestId(`host-sub-${B.name}`)).toContainText('no vote');
  pts[A.name] += PTS;
  await show.shot(tv, 'g02-06-long-headline');

  // ---- Headlines 4–10: everyone correct on 4 (all three names), then mixed.
  for (let i = 3; i < 10; i++) {
    await hostBtn(host, 'host-next').click();
    await expect(tv.getByTestId('bob-number')).toContainText(String(i + 1));
    await expect(B.page.getByTestId('bob-britain')).toBeEnabled();
    const ans = answerOf(i);
    if (i === 3) {
      for (const p of players) await vote(p, ans);
      await expect(tv.locator('[data-testid^="bob-winner-"]')).toHaveCount(3);
      await tv.waitForTimeout(2600);
      await show.shot(tv, 'g02-07-everyone-correct');
      for (const p of players) pts[p.name] += PTS;
    } else {
      await vote(A, flip(ans));
      await vote(B, ans);
      await vote(D, ans);
      pts[B.name] += PTS;
      pts[D.name] += PTS;
    }
    await expect(tv.getByTestId('bob-stamp')).toBeVisible();
  }
  await hostBtn(host, 'host-next').click();
  await expect(tv.getByTestId('game-complete')).toBeVisible();
  for (const p of players) expect(await hostScore(host, p.name)).toBe(pts[p.name]);
  await hostBtn(host, 'host-finish-game').click();
  await expect(tv.getByTestId('next-game-title')).toHaveText('Out of Order');
  await show.close();
});
