import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { hostBtn, hostScore, jumpToGame, openShow, type Player, type Show, finishRound } from './fixtures';

/** Game 05 — The Connection across five independent browser sessions. */
const conn = JSON.parse(fs.readFileSync('content/games/05-the-connection.json', 'utf8'));
const Q = conn.questions as { answer: string; clues: string[]; hints: string[] }[];

const state = (p: Player) => p.page.getByTestId('conn-phone').getAttribute('data-state');
const expectState = (p: Player, s: string, timeout?: number) => expect(p.page.getByTestId('conn-phone')).toHaveAttribute('data-state', s, timeout ? { timeout } : undefined);
const buzz = (p: Player) => p.page.getByTestId('buzzer').dispatchEvent('pointerdown');

async function judge(host: Page, correct: boolean) {
  await hostBtn(host, correct ? 'host-correct' : 'host-incorrect').click();
}

async function quick(show: Show, p: Player) {
  await hostBtn(show.host, 'host-start-question').click();
  await expectState(p, 'ready');
  await buzz(p);
  await expectState(p, 'answering');
  await judge(show.host, true);
}

test('Game 05: clues, freezes and thaws at every stage, five scoring tiers, undo, privacy, eleven connections', async ({ browser }) => {
  test.setTimeout(300_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const pts = { [A.name]: 0, [B.name]: 0, [D.name]: 0 };
  const tvFrames: string[] = [];
  tv.on('websocket', (ws) => ws.on('framereceived', (f) => tvFrames.push(String(f.payload))));

  await jumpToGame(show, 4, false);
  await tv.waitForTimeout(1500);
  await show.shot(tv, 'g05-01-intro');
  await host.getByRole('button', { name: /Start game/ }).click();
  await expect(tv.getByTestId('question-ready')).toBeVisible();
  await show.shot(tv, 'g05-02-ready');

  // ---- Q1 "52": simultaneous buzz, freeze until next clue, two frozen at once, thaw on clue 2, +5.
  await hostBtn(host, 'host-start-question').click();
  await expect(tv.getByTestId('conn-card-1')).toHaveAttribute('data-revealed', 'true');
  await expect(tv.getByTestId('conn-card-2')).toHaveAttribute('data-revealed', 'false');
  await expect(A.page.getByTestId('phone-clue-1')).toContainText(Q[0].clues[0]);
  for (const f of [...players.map((p) => p.frames), tvFrames]) {
    const j = f.join('');
    expect(j).not.toContain(Q[0].clues[1]);
    expect(j).not.toContain(Q[0].hints[0]);
    expect(j).not.toMatch(/"answer":"52"/);
  }
  for (const p of players) await expectState(p, 'ready');
  await Promise.all(players.map(buzz));
  await expect.poll(async () => (await Promise.all(players.map(state))).filter((s) => s === 'answering').length).toBe(1);
  const states = await Promise.all(players.map(state));
  expect(states.filter((s) => s === 'other')).toHaveLength(2);
  const first = players[states.indexOf('answering')];
  await expect(tv.getByTestId('conn-answering')).toContainText('for 10 points');
  await show.shot(tv, 'g05-03-answering');
  await judge(host, false);
  await expectState(first, 'frozen-clue');
  await expect(tv.getByTestId(`frost-${first.name}`)).toContainText('until next clue', { ignoreCase: true });
  const others = players.filter((p) => p !== first);
  for (const p of others) await expectState(p, 'reopen'); // never reopened automatically
  await tv.waitForTimeout(1000);
  await show.shot(tv, 'g05-04-frozen-tv');
  await show.shot(first.page, 'g05-04-frozen-phone');
  await hostBtn(host, 'host-reopen').click();
  for (const p of others) await expectState(p, 'ready');
  await buzz(first); // frozen contestant cannot buzz
  await expectState(first, 'frozen-clue');
  await buzz(others[0]);
  await expectState(others[0], 'answering');
  await judge(host, false);
  await expect(tv.getByTestId(`frost-${others[0].name}`)).toBeVisible();
  await expect(tv.getByTestId(`frost-${first.name}`)).toBeVisible(); // two frozen simultaneously
  await tv.waitForTimeout(900);
  await show.shot(tv, 'g05-05-two-frozen');
  await hostBtn(host, 'host-reveal-clue').click(); // clue 2 thaws both and opens buzzers
  await expect(tv.getByTestId(`frost-${first.name}-shatter`)).toBeVisible();
  await tv.waitForTimeout(250);
  await show.shot(tv, 'g05-06-shatter');
  for (const p of players) await expectState(p, 'ready');
  await expect(tv.getByTestId('conn-worth')).toContainText('+7');
  await buzz(others[1]);
  await judge(host, true);
  pts[others[1].name] += 7;
  await expect(tv.getByTestId('conn-answer')).toContainText('52');
  await expect(tv.getByTestId('conn-winner')).toContainText(`${others[1].name} +7`); // clue 2 = 7 (amended)
  await expect(tv.getByTestId('conn-card-3')).toHaveAttribute('data-revealed', 'true'); // full board turned over
  await tv.waitForTimeout(1800);
  await show.shot(tv, 'g05-07-cracked');
  await expect(others[1].page.getByTestId('player-result')).toHaveAttribute('data-correct', 'true');
  await show.shot(others[1].page, 'g05-07-phone-result');

  // ---- Q2: +10 at clue 1, with an accidental CORRECT undone first.
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  await buzz(A);
  await expectState(A, 'answering');
  await judge(host, true);
  expect(await hostScore(host, A.name)).toBe(pts[A.name] + 10);
  await hostBtn(host, 'host-undo').click();
  await expectState(A, 'answering');
  expect(await hostScore(host, A.name)).toBe(pts[A.name]);
  await judge(host, true);
  pts[A.name] += 10;
  expect(await hostScore(host, A.name)).toBe(pts[A.name]);

  // ---- Q3: wrong at clue 3 → timed freeze with countdown; a hint does not thaw it; reload keeps it; +2 on hint 1.
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  await hostBtn(host, 'host-reveal-clue').click();
  await hostBtn(host, 'host-reveal-clue').click();
  await expect(tv.getByTestId('conn-card-3')).toHaveAttribute('data-revealed', 'true');
  await expectState(B, 'ready');
  await buzz(B);
  await judge(host, false);
  await expectState(B, 'frozen-timed');
  await expect(tv.getByTestId(`frost-${B.name}`)).toContainText(/Frozen — \d/);
  await expect(B.page.getByTestId('buzzer-caption')).toContainText(/Frozen — \d/);
  await B.page.waitForTimeout(1000);
  await show.shot(B.page, 'g05-08-timed-phone');
  await hostBtn(host, 'host-reveal-hint').click(); // hints never clear timed freezes
  await expect(tv.getByTestId('conn-hint-1')).toHaveAttribute('data-revealed', 'true');
  await expectState(B, 'frozen-timed');
  await B.page.reload(); // reconnect while frozen
  await expectState(B, 'frozen-timed');
  await show.shot(tv, 'g05-09-timed-tv');
  await expectState(B, 'ready', 8000); // 4 s test freeze expires on its own (window already open)
  await buzz(D);
  await judge(host, true);
  pts[D.name] += 3;

  // ---- Q4: +1 on hint 2.
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  await hostBtn(host, 'host-reveal-clue').click();
  await hostBtn(host, 'host-reveal-clue').click();
  await hostBtn(host, 'host-reveal-hint').click();
  await hostBtn(host, 'host-reveal-hint').click();
  await expect(tv.getByTestId('conn-worth')).toContainText('+2');
  await tv.waitForTimeout(800);
  await show.shot(tv, 'g05-10-all-evidence');
  await buzz(B);
  await judge(host, true);
  pts[B.name] += 2;

  // ---- Q5: +3 at clue 3.
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  await hostBtn(host, 'host-reveal-clue').click();
  await hostBtn(host, 'host-reveal-clue').click();
  await buzz(A);
  await judge(host, true);
  pts[A.name] += 5;

  // ---- Q6: nobody gets it — host-only reveal, neutral animation, no points.
  await hostBtn(host, 'host-next').click();
  await hostBtn(host, 'host-start-question').click();
  await hostBtn(host, 'host-reveal-answer').click();
  await expect(tv.getByTestId('conn-answer')).toContainText(Q[5].answer);
  await expect(tv.getByTestId('conn-winner')).toHaveCount(0);
  await tv.waitForTimeout(1600);
  await show.shot(tv, 'g05-11-host-reveal');

  // ---- Q7–Q11 quick.
  for (let i = 6; i < 11; i++) {
    await hostBtn(host, 'host-next').click();
    await expect(tv.getByTestId('conn-number')).toContainText(String(i + 1).padStart(2, '0'));
    const p = players[i % 3];
    await quick(show, p);
    pts[p.name] += 10;
  }
  await hostBtn(host, 'host-next').click();
  await expect(tv.getByTestId('game-complete')).toBeVisible();
  for (const p of players) expect(await hostScore(host, p.name)).toBe(pts[p.name]);
  await finishRound(host);
  await expect(tv.getByTestId('next-game-title')).toHaveText('Name That Tune');
  await expect(tv.getByTestId('transition-placeholder')).toHaveCount(0);
  await show.close();
});
