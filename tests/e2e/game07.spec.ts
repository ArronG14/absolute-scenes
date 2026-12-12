import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import fs from 'node:fs';
import { hostBtn, hostScore, jumpToGame, openShow, finishRound, settle, specSpinAndStart } from './fixtures';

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

test('Game 07: wheel order, predictions, timed turns, undo, the surprise Host Challenge with Alise as questionmaster, final results', async ({ browser }) => {
  test.setTimeout(360_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A] = players; // Alice joins first: roster id "alise" → the default questionmaster
  const tvFrames: string[] = [];
  const hostFrames: string[] = [];
  tv.on('websocket', (ws) => ws.on('framereceived', (f) => tvFrames.push(String(f.payload))));
  host.on('websocket', (ws) => ws.on('framereceived', (f) => hostFrames.push(String(f.payload))));

  // ---- Private guest bank import (validation first, then a good TEST file).
  await openDrawer(host);
  await expect(host.getByTestId('host-private-bank-status')).toContainText('Not loaded');
  await host.getByTestId('host-private-bank-open').click();
  await host.getByTestId('host-private-bank-text').fill(JSON.stringify({ questions: testBank.questions.slice(0, 29) }));
  await host.getByTestId('host-private-bank-submit').click();
  await expect(host.getByTestId('host-private-bank-error')).toContainText('exactly 30 questions (found 29)');
  await host.getByTestId('host-private-bank-text').fill(JSON.stringify(testBank));
  await host.getByTestId('host-private-bank-submit').click();
  await expect(host.getByTestId('host-private-bank-status')).toContainText('30 questions loaded');

  await jumpToGame(show, lineupIndex('specialist-round'), false);
  await settle(tv, 1200);
  await host.getByTestId('host-start-game').click();
  await expect(tv.getByTestId('spec-wheel')).toBeVisible();
  await expect(tv.getByTestId('spec-wheel')).not.toContainText('Host');
  await settle(tv, 900);
  await show.shot(tv, 'g07-02-wheel');

  // ---- Turn 1: the wheel picks; the others predict privately; reveal; instant judging, double-tap protection, undo, expiry.
  await host.getByTestId('host-spec-spin').click();
  await settle(tv, 1200);
  await show.shot(tv, 'g07-02b-wheel-spinning');
  await expect(tv.getByTestId('spec-wheel')).toHaveAttribute('data-landed', 'true', { timeout: 8_000 });
  await show.shot(tv, 'g07-02c-wheel-landed');
  const chairName = await host.getByTestId('host-spec-chair').getAttribute('data-name');
  const T1 = players.find((p) => p.name === chairName)!;
  const others = players.filter((p) => p !== T1);
  await expect(tv.getByTestId('spec-title-card')).toBeVisible({ timeout: 8_000 });
  await expect(tv.getByTestId('spec-pred-status')).toBeVisible();
  await expect(T1.page.getByTestId('spec-predict-back')).toHaveCount(0); // never on yourself
  await others[0].page.getByTestId('spec-predict-bs').click();
  await others[0].page.getByTestId('spec-predict-lock').click();
  await expect(others[0].page.getByTestId('spec-predicted')).toContainText('Calling Bullshit');
  await expect(tv.getByTestId(`spec-pred-lock-${others[0].name}`)).toHaveAttribute('data-locked', 'true');
  await settle(tv, 1800);
  await show.shot(tv, 'g07-03-title-card-predictions');
  await show.shot(others[1].page, 'g07-03b-phone-predict');
  await others[1].page.getByTestId('spec-predict-back').click();
  await others[1].page.getByTestId('spec-predict-lock').click();
  for (const f of [tvFrames, T1.frames, others[1].frames]) expect(f.join('')).not.toContain('"picks":{');
  await host.getByTestId('host-spec-pred-reveal').click();
  await expect(tv.getByTestId('spec-pred-verdict')).toHaveText('A split decision!', { timeout: 6_000 });
  await expect(tv.getByTestId(`spec-pred-card-${others[0].name}`)).toHaveAttribute('data-pick', 'bs');
  await show.shot(tv, 'g07-03c-prediction-reveal');
  await expect(host.getByTestId('host-spec-start')).toHaveText(/2 minutes ▶$/, { timeout: 8_000 });
  await host.getByTestId('host-spec-start').click();
  await expect(tv.getByTestId('spec-active')).toBeVisible();
  await judgeAndWait(host, 'correct', 2);
  await expect(count(tv, 'correct')).toHaveAttribute('data-count', '1');
  await judgeAndWait(host, 'incorrect', 3);
  await judgeAndWait(host, 'pass', 4);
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
  await hostBtn(host, 'host-undo').click();
  await expect(host.getByTestId('host-question')).toContainText('Question 4 of 30');
  await expect(count(tv, 'correct')).toHaveAttribute('data-count', '1');
  await judgeAndWait(host, 'correct', 5);
  await show.shot(tv, 'g07-04-active');
  // Reconnect mid-turn: TV and host keep the running clock.
  await tv.reload();
  await host.reload();
  await expect(host.getByTestId('host-question')).toContainText('Question 5 of 30');
  await expect(tv.getByTestId('spec-active')).toHaveAttribute('data-expired', 'true', { timeout: 15_000 });
  await expect(tv.getByTestId('spec-finish-question')).toBeVisible();
  await host.getByTestId('host-spec-correct').click(); // the final answer
  await expect(tv.getByTestId('spec-results')).toBeVisible();
  await expect(tv.getByTestId('spec-points')).toHaveText('15'); // 3 correct × 5
  // Under 15 correct: Calling Bullshit +20, Back Your Boy −20 — settled on the results.
  await expect(tv.getByTestId(`spec-pred-result-${others[0].name}`)).toHaveAttribute('data-points', '20');
  await expect(tv.getByTestId(`spec-pred-result-${others[1].name}`)).toHaveAttribute('data-points', '-20');
  await settle(tv, 3800);
  await show.shot(tv, 'g07-06-results-predictions');
  expect(await hostScore(host, T1.name)).toBe(15);
  expect(await hostScore(host, others[0].name)).toBe(20);
  expect(await hostScore(host, others[1].name)).toBe(-20);
  await hostBtn(host, 'host-spec-next').click();

  // ---- Turn 2: back to the wheel (two left); a perfect round: 3 correct then time.
  await expect(tv.getByTestId('spec-wheel')).toBeVisible();
  await expect(tv.getByTestId(`spec-wheel-slice-${T1.name}`)).toHaveCount(0); // off the wheel once played
  const T2 = await specSpinAndStart(host, players, 'back');
  for (let q = 2; q <= 4; q++) await judgeAndWait(host, 'correct', q);
  await expect(host.getByTestId('host-spec-expired')).toBeVisible({ timeout: 15_000 });
  await host.getByTestId('host-spec-finish-nofinal').click();
  await expect(tv.getByTestId('spec-points')).toHaveText('25');
  await hostBtn(host, 'host-spec-next').click();

  // ---- Turn 3: the last contestant is brought in without a spin.
  await expect(host.getByTestId('host-spec-spin')).toContainText('last but not least');
  const T3 = await specSpinAndStart(host, players, 'back');
  expect(new Set([T1, T2, T3]).size).toBe(3);
  await expect(host.getByTestId('host-spec-expired')).toBeVisible({ timeout: 15_000 });
  await host.getByTestId('host-spec-finish-nofinal').click();
  await hostBtn(host, 'host-spec-next').click();

  // ---- The apparent conclusion: no winner yet, nothing hints at a fourth round.
  await expect(tv.getByTestId('spec-standings')).toBeVisible();
  await settle(tv, 1500);
  await show.shot(tv, 'g07-07-apparent-end');
  for (const f of [tvFrames, ...players.map((p) => p.frames)]) {
    const j = f.join('');
    expect(j).not.toContain('Test guest question');
    expect(j).not.toContain('"guest":true');
  }

  // ---- The surprise.
  await host.getByTestId('host-spec-surprise').click();
  await expect(tv.getByTestId('spec-surprise')).toBeVisible();
  await settle(tv, 1500);
  await show.shot(tv, 'g07-08a-surprise-thought');
  await settle(tv, 2700);
  await show.shot(tv, 'g07-08b-surprise-final');
  await settle(tv, 2700);
  await show.shot(tv, 'g07-08c-surprise-host');
  await expect(tv.getByTestId('spec-surprise-subject')).toHaveText('Arsenal', { timeout: 12_000 });
  await settle(tv, 1500);
  await show.shot(tv, 'g07-08d-surprise-subject');
  await expect(tv.getByTestId('spec-host-rules')).toBeVisible({ timeout: 8_000 });
  await settle(tv, 1500);
  await show.shot(tv, 'g07-08e-host-rules');

  // ---- The Host's round: Alise runs it from her phone; nothing reaches the TV or the Host's own desk.
  await host.getByTestId('host-spec-start-host').click();
  await expect(A.page.getByTestId('spec-qm')).toBeVisible();
  await expect(A.page.getByTestId('spec-qm-question')).toContainText('Test guest question 1?');
  await expect(host.getByTestId('host-spec-own-turn')).toBeVisible();
  await show.shot(A.page, 'g07-09a-questionmaster-preview');
  await A.page.getByTestId('spec-qm-start').click();
  await expect(tv.getByTestId('spec-active')).toBeVisible();
  for (let i = 1; i <= 4; i++) {
    await A.page.getByTestId('spec-qm-correct').click();
    await expect(A.page.getByTestId('spec-qm-question')).toContainText(`Test guest question ${i + 1}?`);
  }
  await A.page.getByTestId('spec-qm-pass').click();
  await A.page.getByTestId('spec-qm-undo').click(); // a mis-tap taken back
  await expect(A.page.getByTestId('spec-qm-question')).toContainText('Test guest question 5?');
  await show.shot(A.page, 'g07-09b-questionmaster-active');
  await show.shot(host, 'g07-09c-host-own-turn');
  await A.page.reload(); // reconnect: same question, same clock
  await expect(A.page.getByTestId('spec-qm-question')).toContainText('Test guest question 5?');
  await expect(A.page.getByTestId('spec-qm-finish')).toBeVisible({ timeout: 15_000 });
  await A.page.getByTestId('spec-qm-finish').click();
  await expect(tv.getByTestId('spec-results')).toBeVisible();
  await expect(tv.getByTestId('spec-points')).toHaveText('30'); // 4 correct × 5 + perfect round
  for (const f of [tvFrames, hostFrames, ...players.filter((p) => p !== A).map((p) => p.frames)]) expect(f.join('')).not.toContain('Test guest question');
  await hostBtn(host, 'host-spec-next').click();
  await expect(A.page.getByTestId('spec-qm')).toHaveCount(0); // her questionmaster desk is gone

  // ---- Who beat the Host? (T2 had 25, T1 15, T3 0 — none beat 30.)
  await expect(tv.getByTestId('spec-host-results')).toBeVisible();
  await host.getByTestId('host-spec-bth-reveal').click();
  await expect(tv.getByTestId('spec-bth-verdict')).toHaveText('The Host remains unbeaten!', { timeout: 12_000 });
  await expect(tv.getByTestId('spec-host-score')).toHaveText('30');
  await settle(tv, 1000);
  await show.shot(tv, 'g07-10-host-results');
  await hostBtn(host, 'host-spec-leaderboard').click();
  await expect(tv.getByTestId('spec-leaderboard')).toBeVisible();
  await expect(tv.getByTestId('spec-row-The Host')).toHaveCount(0);
  await settle(tv, 3500);
  await show.shot(tv, 'g07-11-final-results');
  await openDrawer(host);
  await expect(host.getByTestId('host-scores')).not.toContainText('The Host');
  await host.getByRole('button', { name: /^Hide/ }).click();
  await finishRound(host);
  await expect(tv.getByTestId('next-game-title')).toHaveText('The Blind Bet');
  await show.close();
});
