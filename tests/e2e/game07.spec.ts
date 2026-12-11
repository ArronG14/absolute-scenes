import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import fs from 'node:fs';
import { hostBtn, hostScore, jumpToGame, openShow, finishRound, settle } from './fixtures';

/**
 * Game 07 — The Specialist Round across five browser sessions (QB_TEST_TIMINGS:
 * 12-second turns). Uses a TEST guest bank, never the real Arsenal questions.
 */
const spec = JSON.parse(fs.readFileSync('content/games/07-specialist-round.json', 'utf8'));
const friends = spec.banks[0].questions as { question: string; answer: string }[];
const testBank = { questions: Array.from({ length: 30 }, (_, i) => ({ id: `t${i + 1}`, question: `Test guest question ${i + 1}?`, answer: `Test answer ${i + 1}`, accept: ['alt'] })) };

const count = (tv: Page, k: string) => tv.getByTestId(`spec-count-${k}`);

async function openDrawer(host: Page) {
  const b = host.getByRole('button', { name: /Scores, devices/ });
  if (await b.isVisible()) await b.click();
}

async function judgeAndWait(host: Page, which: 'correct' | 'incorrect' | 'pass', expectQ: number | null) {
  await host.getByTestId(`host-spec-${which}`).click();
  if (expectQ !== null) await expect(host.getByTestId('host-question')).toContainText(`Question ${expectQ} of 30`);
}

test('Game 07: four timed turns, instant judging, expiry final question, undo, guest isolation, leaderboard', async ({ browser }) => {
  test.setTimeout(300_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const tvFrames: string[] = [];
  tv.on('websocket', (ws) => ws.on('framereceived', (f) => tvFrames.push(String(f.payload))));

  // ---- Private guest bank import (validation first, then a good file).
  await openDrawer(host);
  await expect(host.getByTestId('host-private-bank-status')).toContainText('Not loaded');
  await host.getByTestId('host-private-bank-open').click();
  await host.getByTestId('host-private-bank-text').fill(JSON.stringify({ questions: testBank.questions.slice(0, 29) }));
  await host.getByTestId('host-private-bank-submit').click();
  await expect(host.getByTestId('host-private-bank-error')).toContainText('exactly 30 questions (found 29)');
  await host.getByTestId('host-private-bank-text').fill(JSON.stringify(testBank));
  await host.getByTestId('host-private-bank-submit').click();
  await expect(host.getByTestId('host-private-bank-status')).toContainText('30 questions loaded');
  await show.shot(host, 'g07-00-host-import');

  await jumpToGame(show, lineupIndex('specialist-round'), false);
  await settle(tv, 1200);
  await show.shot(tv, 'g07-01-intro');
  await host.getByTestId('host-start-game').click();
  await expect(tv.getByTestId('spec-select')).toBeVisible();
  await settle(tv, 900);
  await show.shot(tv, 'g07-02-select');

  // ---- Turn 1: Alice (Friends) — instant judging, double-tap protection, undo, expiry with a final answer.
  await host.getByTestId(`host-spec-pick-${A.name}`).click();
  await expect(tv.getByTestId('spec-title-card')).toBeVisible();
  await expect(host.getByTestId('host-spec-question')).toHaveText(friends[0].question); // preview
  await settle(tv, 1800);
  await show.shot(tv, 'g07-03-title-card');
  await host.getByTestId('host-spec-start').click();
  await expect(tv.getByTestId('spec-active')).toBeVisible();
  await judgeAndWait(host, 'correct', 2);
  await expect(host.getByTestId('host-spec-question')).toHaveText(friends[1].question);
  await expect(host.getByTestId('host-answer')).toContainText(friends[1].answer);
  await expect(count(tv, 'correct')).toHaveAttribute('data-count', '1');
  await judgeAndWait(host, 'incorrect', 3);
  await judgeAndWait(host, 'pass', 4);
  await expect(count(tv, 'incorrect')).toHaveAttribute('data-count', '1');
  await expect(count(tv, 'passed')).toHaveAttribute('data-count', '1');
  // A duplicated judgement for an already-judged question is rejected (raw socket double send).
  const token = await host.evaluate(() => localStorage.getItem('qb.token.host'));
  const replies = await host.evaluate(async (token) => {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    const got: string[] = [];
    await new Promise((r) => (ws.onopen = r));
    ws.onmessage = (e) => got.push(String(e.data));
    ws.send(JSON.stringify({ t: 'hello', token, page: 'dup' }));
    await new Promise((r) => setTimeout(r, 200));
    const view = JSON.parse(got.find((m) => m.includes('"t":"state"'))!).view;
    const pid = view.game.current;
    ws.send(JSON.stringify({ t: 'act', id: 'j1', action: { type: 'game', action: { type: 'judge', pid, index: 3, result: 'correct' } } }));
    ws.send(JSON.stringify({ t: 'act', id: 'j2', action: { type: 'game', action: { type: 'judge', pid, index: 3, result: 'correct' } } }));
    await new Promise((r) => setTimeout(r, 400));
    ws.close();
    return got;
  }, token);
  expect(replies.some((m) => m.includes('"t":"ack"') && m.includes('"id":"j1"'))).toBe(true);
  expect(replies.some((m) => m.includes('"t":"nack"') && m.includes('"id":"j2"') && m.includes('Stale'))).toBe(true);
  await expect(host.getByTestId('host-question')).toContainText('Question 5 of 30');
  await expect(count(tv, 'correct')).toHaveAttribute('data-count', '2');
  // Undo the last judgement: counter and score go back, same question returns, no time added.
  const clockBefore = Number(await tv.getByTestId('spec-clock').getAttribute('data-ms'));
  await hostBtn(host, 'host-undo').click();
  await expect(host.getByTestId('host-question')).toContainText('Question 4 of 30');
  await expect(count(tv, 'correct')).toHaveAttribute('data-count', '1');
  expect(Number(await tv.getByTestId('spec-clock').getAttribute('data-ms'))).toBeLessThanOrEqual(clockBefore);
  await judgeAndWait(host, 'correct', 5);
  await show.shot(tv, 'g07-04-active');
  await show.shot(host, 'g07-04-host-active');
  // Privacy: no question or answer text ever reaches the TV or phones.
  for (const f of [tvFrames, ...players.map((p) => p.frames)]) {
    const j = f.join('');
    expect(j).not.toContain(friends[0].question);
    expect(j).not.toContain(friends[1].answer);
  }
  // Reconnect mid-turn: TV and host keep the running clock (never restart it).
  await tv.reload();
  await host.reload();
  await expect(host.getByTestId('host-question')).toContainText('Question 5 of 30');
  expect(Number(await tv.getByTestId('spec-clock').getAttribute('data-ms'))).toBeLessThan(12_000);
  // Final ten seconds then expiry: FINISH THE QUESTION; one final judgement ends the turn.
  await expect(tv.getByTestId('spec-active')).toHaveAttribute('data-expired', 'true', { timeout: 15_000 });
  await expect(tv.getByTestId('spec-finish-question')).toBeVisible();
  await expect(host.getByTestId('host-spec-expired')).toBeVisible();
  await settle(tv, 500);
  await show.shot(tv, 'g07-05-finish-question');
  await show.shot(host, 'g07-05-host-expired');
  await host.getByTestId('host-spec-correct').click(); // the final answer
  await expect(tv.getByTestId('spec-results')).toBeVisible();
  await expect(tv.getByTestId('spec-end-reason')).toHaveText('TIME’S UP');
  await expect(tv.getByTestId('spec-points')).toHaveText('15'); // 3 correct × 5 (an incorrect and a pass: no perfect bonus)
  await expect(tv.getByTestId('spec-breakdown')).toContainText('5 of 30 resolved · 75% accuracy');
  await expect(tv.getByTestId('spec-title')).toHaveText('QUESTIONABLE SPECIALISM');
  await settle(tv, 1500);
  await show.shot(tv, 'g07-06-results');
  await expect(A.page.getByTestId('player-result')).toBeVisible();
  expect(await hostScore(host, A.name)).toBe(15);
  await hostBtn(host, 'host-spec-next').click();

  // ---- Turn 2: guest (Arron) — private bank on the host only; clean sweep; never in show scores.
  await host.getByTestId('host-spec-pick-Arron').click();
  await expect(host.getByTestId('host-spec-question')).toHaveText('Test guest question 1?');
  await expect(host.getByText(/Hand this phone to Alise/)).toBeVisible();
  await expect(host.getByTestId('host-spec-dummy')).toHaveCount(0);
  await host.getByTestId('host-spec-start').click();
  for (let i = 1; i <= 30; i++) await judgeAndWait(host, 'correct', i < 30 ? i + 1 : null);
  await expect(tv.getByTestId('spec-end-reason')).toHaveText('ALL 30 ANSWERED!');
  await expect(tv.getByTestId('spec-clean-sweep')).toBeVisible();
  await expect(tv.getByTestId('spec-perfect-round')).toHaveCount(0); // superseded, never both
  await settle(tv, 2200);
  await show.shot(tv, 'g07-07-clean-sweep');
  for (const f of [tvFrames, ...players.map((p) => p.frames)]) expect(f.join('')).not.toContain('Test guest question');
  await openDrawer(host);
  await expect(host.getByTestId('host-scores')).not.toContainText('The Host');
  await host.getByRole('button', { name: /^Hide/ }).click();
  await hostBtn(host, 'host-spec-next').click();

  // ---- Turn 3: Bob — nothing answered; finish without a final answer.
  await host.getByTestId(`host-spec-pick-${B.name}`).click();
  await host.getByTestId('host-spec-start').click();
  await expect(host.getByTestId('host-spec-expired')).toBeVisible({ timeout: 15_000 });
  await host.getByTestId('host-spec-finish-nofinal').click();
  await expect(tv.getByTestId('spec-breakdown')).toContainText('0 of 30 resolved · no answers given');
  await hostBtn(host, 'host-spec-next').click();

  // ---- Turn 4: Dee — perfect round (amended rule: no wrong answers AND no passes) → +10.
  await host.getByTestId(`host-spec-pick-${D.name}`).click();
  await host.getByTestId('host-spec-start').click();
  await judgeAndWait(host, 'correct', 2);
  await judgeAndWait(host, 'correct', 3);
  await judgeAndWait(host, 'correct', 4);
  await expect(host.getByTestId('host-spec-expired')).toBeVisible({ timeout: 15_000 });
  await host.getByTestId('host-spec-finish-nofinal').click();
  await expect(tv.getByTestId('spec-achievement-perfect-round')).toBeVisible();
  await expect(tv.getByTestId('spec-points')).toHaveText('25');
  await expect(tv.getByTestId('spec-score-breakdown')).toContainText('+10 perfect round');
  await settle(tv, 1700);
  await show.shot(tv, 'g07-08-perfect-round');
  await hostBtn(host, 'host-spec-next').click();

  // ---- Leaderboard: guest included and labelled; show scores exclude the guest.
  await hostBtn(host, 'host-spec-leaderboard').click();
  await expect(tv.getByTestId('spec-leaderboard')).toBeVisible();
  await expect(tv.getByTestId('spec-row-Arron')).toHaveAttribute('data-rank', '1');
  await expect(tv.getByTestId('spec-row-Arron')).toContainText('GUEST');
  await expect(tv.getByTestId(`spec-row-${D.name}`)).toHaveAttribute('data-rank', '2');
  await expect(tv.getByTestId(`spec-row-${A.name}`)).toHaveAttribute('data-rank', '3');
  await expect(tv.getByTestId(`spec-row-${B.name}`)).toHaveAttribute('data-rank', '4');
  await settle(tv, 2500);
  await show.shot(tv, 'g07-09-leaderboard');
  expect(await hostScore(host, A.name)).toBe(15);
  expect(await hostScore(host, D.name)).toBe(25);
  expect(await hostScore(host, B.name)).toBe(0);
  await finishRound(host);
  await expect(tv.getByTestId('next-game-title')).toHaveText('The Blind Bet');
  await expect(tv.getByTestId('transition-placeholder')).toHaveCount(0); // Game 08 is implemented
  await show.close();
});
