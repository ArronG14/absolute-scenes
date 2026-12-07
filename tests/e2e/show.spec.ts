import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { hostBtn, hostScore, openShow, startGame01, type Show } from './fixtures';
import { scoreShot } from '../../src/engine/games/shotInTheDark/engine';

/**
 * One continuous show session: lobby → trailer → Games 01–05, 07, 08 → Game 09
 * placeholder (Game 06 parked). Contestants join once and never rejoin; scores accumulate.
 */
const read = (f: string) => JSON.parse(fs.readFileSync(`content/games/${f}`, 'utf8'));
const g01 = read('01-big-fat-quiz.json');
const g02 = read('02-bullshit-or-britain.json');
const g03 = read('03-out-of-order.json');
const g04 = read('04-a-shot-in-the-dark.json');

async function playGame01(show: Show) {
  const { host, players } = show;
  const [A] = players;
  for (let stage = 0; stage < 4; stage++) {
    await hostBtn(host, 'host-next').click(); // stage intro → first question
    for (let q = 0; q < 5; q++) {
      await hostBtn(host, 'host-start-question').click();
      if (stage === 0) {
        await expect(A.page.getByTestId('buzzer')).toHaveAttribute('data-state', 'active');
        await A.page.getByTestId('buzzer').dispatchEvent('pointerdown');
        await hostBtn(host, 'host-correct').click();
      } else if (stage === 1) {
        for (const p of players) {
          await p.page.getByTestId('typed-input').fill('answer');
          await p.page.getByTestId('typed-lock').click();
        }
        for (const p of players) await host.getByRole('button', { name: `Mark ${p.name} correct` }).click();
        await hostBtn(host, 'host-reveal').click();
      } else {
        const opt = stage === 2 ? 'A' : 'true';
        for (const p of players) {
          await p.page.getByTestId(`choice-${opt}`).click();
          await p.page.getByTestId('choice-lock').click();
        }
        await hostBtn(host, 'host-reveal').click();
      }
      await hostBtn(host, 'host-next').click();
    }
  }
  await hostBtn(host, 'host-finish-game').click();
}

test('complete show: Games 01–05, 07 and 08 in one session (06 parked), cumulative scores, no rejoining', async ({ browser }) => {
  test.setTimeout(480_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const pts = { [A.name]: 0, [B.name]: 0, [D.name]: 0 };
  // Every contestant's page stays open for the whole show (no rejoin).
  const playerUrls = players.map((p) => p.page.url());

  // ---- Game 01
  await startGame01(show);
  await playGame01(show);
  const mcA = g01.stages[2].questions.filter((q: { correct: string }) => q.correct === 'A').length;
  const tfTrue = g01.stages[3].questions.filter((q: { correct: string }) => q.correct === 'true').length;
  const p01 = g01.settings.points;
  pts[A.name] += 5 * p01.fastestFinger;
  for (const p of players) pts[p.name] += 5 * p01.typed + mcA * p01.multipleChoice + tfTrue * p01.trueFalse;
  await expect(tv.getByTestId('next-game-title')).toHaveText('Bullshit or Britain');
  await show.shot(tv, 'show-01-transition-to-g02');

  // ---- Game 02
  await host.getByRole('button', { name: /Introduce Bullshit or Britain/ }).click();
  await expect(tv.getByTestId('game-intro')).toBeVisible();
  await host.getByRole('button', { name: /Start game/ }).click();
  await hostBtn(host, 'host-start-question').click();
  for (let i = 0; i < 10; i++) {
    await expect(A.page.getByTestId('bob-britain')).toBeEnabled();
    for (const p of players) {
      await p.page.getByTestId('bob-britain').click();
      await p.page.getByTestId('bob-lock').click();
    }
    await expect(tv.getByTestId('bob-stamp')).toBeVisible();
    if (g02.headlines[i].answer === 'britain') for (const p of players) pts[p.name] += g02.headlines[i].points ?? g02.settings.defaultPoints;
    await hostBtn(host, 'host-next').click();
  }
  await hostBtn(host, 'host-finish-game').click();
  await expect(tv.getByTestId('next-game-title')).toHaveText('Out of Order');

  // ---- Game 03
  await host.getByRole('button', { name: /Introduce Out of Order/ }).click();
  await host.getByRole('button', { name: /Start game/ }).click();
  for (let i = 0; i < 5; i++) {
    await hostBtn(host, 'host-start-question').click();
    await expect(A.page.getByTestId('ooo-lock')).toBeEnabled();
    for (const p of players) await p.page.getByTestId('ooo-lock').click();
    await expect(tv.locator('[data-testid^="ooo-date-"]')).toHaveCount(5);
    const set = g03.sets[i];
    const display = set.events.map((e: { id: string }) => e.id);
    const c = set.answer.filter((id: string, k: number) => display[k] === id).length;
    for (const p of players) pts[p.name] += c + (c === 5 ? 5 : c === 3 ? 1 : 0);
    await hostBtn(host, 'host-next').click();
  }
  await hostBtn(host, 'host-finish-game').click();
  await expect(tv.getByTestId('next-game-title')).toHaveText('A Shot in the Dark');

  // ---- Game 04
  await host.getByRole('button', { name: /Introduce A Shot in the Dark/ }).click();
  await host.getByRole('button', { name: /Start game/ }).click();
  for (let i = 0; i < 10; i++) {
    await hostBtn(host, 'host-start-question').click();
    const a = g04.questions[i].answer;
    const guesses = { [A.name]: a, [B.name]: a * 2, [D.name]: 0 };
    for (const p of players) {
      await p.page.getByTestId('sitd-input').fill(String(guesses[p.name]));
      await p.page.getByTestId('sitd-lock').click();
    }
    await hostBtn(host, 'host-reveal').click();
    const r = scoreShot(a, guesses, g04.settings);
    for (const p of players) pts[p.name] += r[p.name].total;
    await hostBtn(host, 'host-next').click();
  }
  await hostBtn(host, 'host-finish-game').click();
  await expect(tv.getByTestId('next-game-title')).toHaveText('The Connection');

  // ---- Game 05: each connection cracked on clue 1 by a different contestant.
  await host.getByRole('button', { name: /Introduce The Connection/ }).click();
  await host.getByRole('button', { name: /Start game/ }).click();
  for (let i = 0; i < 11; i++) {
    await hostBtn(host, 'host-start-question').click();
    const p = players[i % 3];
    await expect(p.page.getByTestId('conn-phone')).toHaveAttribute('data-state', 'ready');
    await p.page.getByTestId('buzzer').dispatchEvent('pointerdown');
    await hostBtn(host, 'host-correct').click();
    pts[p.name] += 10;
    await hostBtn(host, 'host-next').click();
  }
  await hostBtn(host, 'host-finish-game').click();

  // ---- Game 06 is parked: the host skips it explicitly (no auto-skip, no renumbering).
  await expect(tv.getByTestId('next-game-title')).toHaveText('Jeopardy');
  await expect(tv.getByTestId('transition-placeholder')).toBeVisible();
  await expect(host.getByRole('button', { name: /Introduce Jeopardy/ })).toHaveCount(0);
  await show.shot(tv, 'show-02-game06-placeholder');
  await host.getByTestId('host-skip-game').click();
  await expect(tv.getByTestId('next-game-title')).toHaveText('The Specialist Round');

  // ---- Game 07: each contestant answers 5 correct then passes to the end; guest scores but never counts.
  await host.getByRole('button', { name: /Introduce The Specialist Round/ }).click();
  await host.getByRole('button', { name: /Start game/ }).click();
  for (const name of [A.name, B.name, D.name, 'Arron']) {
    await host.getByTestId(`host-spec-pick-${name}`).click();
    await host.getByTestId('host-spec-start').click();
    for (let q = 1; q <= 30; q++) {
      await host.getByTestId(q <= 5 ? 'host-spec-correct' : 'host-spec-pass').click();
      if (q < 30) await expect(host.getByTestId('host-question')).toContainText(`Question ${q + 1} of 30`);
    }
    await expect(tv.getByTestId('spec-results')).toBeVisible();
    if (name !== 'Arron') pts[name] += 5;
    await host.getByTestId('host-spec-next').click();
  }
  await host.getByTestId('host-spec-leaderboard').click();
  await expect(tv.getByTestId('spec-row-Arron')).toContainText('GUEST');
  await host.getByTestId('host-finish-game').click();
  await expect(tv.getByTestId('next-game-title')).toHaveText('The Blind Bet');

  // ---- Game 08: rules screen, then ten categories; contestants take turns as the unique top bidder.
  await host.getByRole('button', { name: /Introduce The Blind Bet/ }).click();
  await expect(tv.getByTestId('rules-screen')).toBeVisible();
  await host.getByTestId('host-start-game').click();
  for (let i = 0; i < 10; i++) {
    const top = players[i % 3];
    await host.getByTestId('host-bb-reveal').click();
    for (const p of players.filter((x) => x !== top)) {
      await expect(p.page.getByTestId('bb-phone-bid')).toHaveText('1');
      await p.page.getByTestId('bb-lock').click();
      await expect(p.page.getByTestId('bb-locked')).toBeVisible();
    }
    await host.getByTestId('host-bb-raise').click();
    await expect(top.page.getByTestId('bb-phone-bid')).toHaveText('2');
    await top.page.getByTestId('bb-lock').click();
    await host.getByTestId('host-bb-start').click();
    await host.getByTestId(i < 9 ? 'host-bb-pass' : 'host-bb-fail').click();
    pts[top.name] += i < 9 ? 2 : -2;
    await host.getByTestId('host-bb-next').click();
  }
  await expect(tv.getByTestId('bb-recap')).toBeVisible();
  await host.getByTestId('host-finish-game').click();
  await expect(tv.getByTestId('next-game-title')).toHaveText('The Final Gamble');
  await expect(tv.getByTestId('transition-placeholder')).toBeVisible();
  for (const [i, p] of players.entries()) {
    expect(p.page.url()).toBe(playerUrls[i]);
    await expect(p.page.getByTestId('player-name')).toHaveText(p.name);
    expect(await hostScore(host, p.name)).toBe(pts[p.name]);
  }
  await show.close();
});
