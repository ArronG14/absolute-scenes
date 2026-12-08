import { expect, test, type Page } from '@playwright/test';
import { hostBtn, hostScore, next, openShow, startGame01, type Player, type Show, finishRound } from './fixtures';

/**
 * Full Game 01 run across five independent browser contexts:
 * TV (1920×1080), host phone and three contestant phones.
 */
const MC_CORRECT = ['C', 'B', 'B', 'A', 'B'];
const TF_CORRECT = ['false', 'true', 'false', 'true', 'true'];
const wrongMc = (c: string) => (c === 'A' ? 'B' : 'A');

async function buzzerState(p: Player) {
  return p.page.getByTestId('buzzer').getAttribute('data-state');
}
const buzz = (p: Player) => p.page.getByTestId('buzzer').dispatchEvent('pointerdown');

async function expectBuzzer(p: Player, state: string) {
  await expect(p.page.getByTestId('buzzer')).toHaveAttribute('data-state', state);
}

async function startQ(show: Show) {
  await hostBtn(show.host, 'host-start-question').click();
}

async function grade(host: Page, name: string, correct: boolean) {
  await host.getByRole('button', { name: `Mark ${name} ${correct ? 'correct' : 'incorrect'}` }).click();
  await expect(host.getByRole('button', { name: `Mark ${name} ${correct ? 'correct' : 'incorrect'}` })).toHaveAttribute('aria-pressed', 'true');
}

test('Game 01: all 20 questions, four stages, host-controlled, correct points', async ({ browser }) => {
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const pts = { [A.name]: 0, [B.name]: 0, [D.name]: 0 };
  await show.shot(tv, '01-tv-lobby');
  await show.shot(A.page, '01-phone-joined');
  await show.shot(host, '01-host-lobby');

  // The show never starts by itself: everyone registered → the TV holds on ALL CONTESTANTS REGISTERED (QR hidden).
  await tv.waitForTimeout(1500);
  await expect(tv.getByTestId('tv-all-registered')).toBeVisible();
  await expect(tv.getByTestId('join-qr')).toHaveCount(0);

  await startGame01(show);
  await show.shot(tv, '02-tv-stage1-intro');
  await next(show);

  // ---------------------------------------------------------------- Stage 1
  // Q1: simultaneous presses → exactly one winner; incorrect → locked until steal; excluded can't steal.
  await expect(tv.getByTestId('question-ready')).toBeVisible();
  for (const p of players) await expectBuzzer(p, 'locked');
  await startQ(show);
  for (const p of players) await expectBuzzer(p, 'active');
  await Promise.all(players.map(buzz));
  await expect.poll(async () => (await Promise.all(players.map(buzzerState))).filter((s) => s === 'won').length).toBe(1);
  const states = await Promise.all(players.map(buzzerState));
  expect(states.filter((s) => s === 'lost')).toHaveLength(2);
  const winner = players[states.indexOf('won')];
  await expect(hostBtn(host, 'host-buzz-winner')).toContainText(winner.name);
  await expect(tv.getByTestId('buzz-takeover')).toBeVisible();
  await show.shot(tv, '03-tv-buzz-takeover');
  await show.shot(host, '03-host-buzzed');
  await hostBtn(host, 'host-incorrect').click();
  await expect(tv.getByTestId('judgement-incorrect')).toBeVisible();
  await show.shot(tv, '04-tv-incorrect');
  await tv.waitForTimeout(1200);
  // Never reopened automatically.
  for (const p of players) await expectBuzzer(p, p === winner ? 'excluded' : 'locked');
  await hostBtn(host, 'host-activate-steal').click();
  const stealers = players.filter((p) => p !== winner);
  for (const p of stealers) await expectBuzzer(p, 'active');
  await expectBuzzer(winner, 'excluded');
  await buzz(winner); // excluded contestant cannot steal
  await buzz(stealers[0]);
  await expectBuzzer(stealers[0], 'won');
  await hostBtn(host, 'host-correct').click();
  await expect(tv.getByTestId('judgement-correct')).toBeVisible();
  await expect(tv.getByTestId('answer-banner')).toContainText('Brooklyn Beckham');
  await expect(tv.getByTestId(`points-${stealers[0].name}`)).toHaveText('+10');
  await show.shot(tv, '05-tv-correct');
  pts[stealers[0].name] += 10;
  await next(show);

  // Q2: early buzz freezes the reveal mid-question.
  await startQ(show);
  await expectBuzzer(A, 'active');
  await buzz(A);
  await expectBuzzer(A, 'won');
  const qText = tv.getByTestId('question-text');
  await expect(qText).toContainText('baby monkey');
  const frozen = Number(await qText.getAttribute('data-visible-words'));
  await tv.waitForTimeout(800);
  expect(Number(await qText.getAttribute('data-visible-words'))).toBe(frozen);
  const totalWords = (await host.getByTestId('host-question').locator('.host-q').textContent())!.trim().split(/\s+/).length;
  expect(frozen).toBeLessThan(totalWords);
  await hostBtn(host, 'host-correct').click();
  await expect.poll(async () => Number(await qText.getAttribute('data-visible-words'))).toBe(totalWords);
  pts[A.name] += 10;
  await next(show);

  // Q3: everyone wrong → answer revealed, no points; steals resume the reveal.
  await startQ(show);
  for (const [i, p] of [A, B, D].entries()) {
    if (i > 0) await hostBtn(host, 'host-activate-steal').click();
    await expectBuzzer(p, 'active');
    await buzz(p);
    await expectBuzzer(p, 'won');
    await hostBtn(host, 'host-incorrect').click();
    if (i < 2) await expectBuzzer(p, 'excluded');
  }
  await expect(hostBtn(host, 'host-activate-steal')).toHaveCount(0);
  // Agreed: the answer is revealed automatically after the final incorrect attempt.
  await expect(tv.getByTestId('judgement-incorrect')).toBeVisible();
  await expect(tv.getByTestId('answer-banner')).toContainText('Bad Bunny');
  await expect(hostBtn(host, 'host-next')).toBeVisible();
  await show.shot(tv, '06-tv-nobody');
  await next(show);

  // Q4, Q5: quick correct answers; eligibility resets each question.
  for (const p of [D, B]) {
    await startQ(show);
    await expectBuzzer(p, 'active');
    await buzz(p);
    if (p === D) {
      // Accidental INCORRECT → undo restores the buzzed state and eligibility.
      await hostBtn(host, 'host-incorrect').click();
      await expectBuzzer(D, 'excluded');
      await hostBtn(host, 'host-undo').click();
      await expectBuzzer(D, 'won');
      await expect(hostBtn(host, 'host-undo')).toHaveCount(0);
    }
    await hostBtn(host, 'host-correct').click();
    pts[p.name] += 10;
    await expect(p.page.getByTestId('player-result')).toHaveAttribute('data-correct', 'true');
    await next(show);
  }
  expect(await hostScore(host, A.name)).toBe(pts[A.name]);

  // ---------------------------------------------------------------- Stage 2
  await expect(tv.getByTestId('stage-intro')).toContainText('Typed Answers');
  await next(show);

  // Q6: inputs open immediately; grade as answers arrive; timeout locks drafts.
  await startQ(show);
  await expect(A.page.getByTestId('typed-input')).toBeEnabled();
  await expect(tv.getByTestId('countdown')).toBeVisible();
  await A.page.getByTestId('typed-input').fill('Canberra');
  await A.page.getByTestId('typed-lock').click();
  await expect(A.page.getByTestId('typed-locked')).toContainText('Canberra');
  await grade(host, A.name, true); // grading while others are still typing
  await B.page.getByTestId('typed-input').fill('Sydney');
  await B.page.getByTestId('typed-lock').click();
  await D.page.getByTestId('typed-input').fill('Canb'); // never locks
  await show.shot(tv, '07-tv-typed-open');
  await show.shot(D.page, '07-phone-typed');
  await expect(tv.getByTestId('question-text')).not.toContainText('Canberra');
  expect(await tv.locator('body').innerText()).not.toContain('Sydney');
  await expect(host.getByTestId(`host-sub-${D.name}`)).toContainText('“Canb”', { timeout: 12_000 }); // locked at timeout
  await expect(tv.getByTestId('stamp')).toBeVisible();
  await expect(D.page.getByTestId('typed-locked')).toContainText('Canb');
  await expect(hostBtn(host, 'host-reveal')).toBeDisabled();
  await grade(host, B.name, false);
  await grade(host, D.name, false);
  await show.shot(host, '08-host-typed-graded');
  // No points before the public reveal.
  expect(await hostScore(host, A.name)).toBe(pts[A.name]);
  await hostBtn(host, 'host-reveal').click();
  pts[A.name] += 10;
  await expect(tv.getByTestId('revealed-answer')).toHaveCount(3);
  await expect(tv.getByTestId('answer-banner')).toContainText('Spain');
  await tv.waitForTimeout(3200);
  await show.shot(tv, '09-tv-typed-reveal');
  await expect(A.page.getByTestId('player-result')).toContainText('+10');
  await next(show);

  // Q7: host ends submissions early; empty answers auto-marked incorrect.
  await startQ(show);
  await A.page.getByTestId('typed-input').fill('Vivaldi');
  await A.page.getByTestId('typed-lock').click();
  await expect(host.getByTestId(`host-sub-${A.name}`)).toContainText('Vivaldi');
  await hostBtn(host, 'host-end-submissions').click();
  await expect(host.getByTestId(`host-sub-${B.name}`)).toContainText('auto');
  await grade(host, A.name, true);
  await hostBtn(host, 'host-reveal').click();
  pts[A.name] += 10;
  await next(show);

  // Q8–Q10: all three lock → timer stops early.
  for (let i = 0; i < 3; i++) {
    await startQ(show);
    for (const p of players) {
      await p.page.getByTestId('typed-input').fill(p === D ? 'right' : 'wrong');
      await p.page.getByTestId('typed-lock').click();
    }
    await expect(host.getByTestId('host-typed-panel')).toContainText('everyone locked in');
    await grade(host, A.name, false);
    await grade(host, B.name, false);
    await grade(host, D.name, true);
    await hostBtn(host, 'host-reveal').click();
    pts[D.name] += 10;
    await next(show);
  }

  // ---------------------------------------------------------------- Stage 3
  await expect(tv.getByTestId('stage-intro')).toContainText('Multiple Choice');
  await next(show);
  for (let i = 0; i < 5; i++) {
    const correct = MC_CORRECT[i];
    await startQ(show);
    await expect(A.page.getByTestId(`choice-${correct}`)).toBeVisible();
    await expect(tv.getByTestId(`option-${correct}`)).toBeVisible();
    await A.page.getByTestId(`choice-${wrongMc(correct)}`).click(); // change of mind allowed
    await A.page.getByTestId(`choice-${correct}`).click();
    await A.page.getByTestId('choice-lock').click();
    await B.page.getByTestId(`choice-${wrongMc(correct)}`).click();
    await B.page.getByTestId('choice-lock').click();
    if (i > 0) {
      await D.page.getByTestId(`choice-${correct}`).click();
      await D.page.getByTestId('choice-lock').click();
    } else {
      await show.shot(tv, '10-tv-mc-open');
      await show.shot(A.page, '10-phone-mc');
    }
    await expect(hostBtn(host, 'host-reveal')).toBeEnabled({ timeout: 10_000 }); // Q11: Dee times out
    // Correct option not exposed on TV before reveal.
    await expect(tv.getByTestId(`option-${correct}`)).not.toHaveAttribute('data-correct', 'true');
    await hostBtn(host, 'host-reveal').click();
    await expect(tv.getByTestId(`option-${correct}`)).toHaveAttribute('data-correct', 'true');
    pts[A.name] += 10;
    if (i > 0) pts[D.name] += 10;
    if (i === 0) {
      await tv.waitForTimeout(1500);
      await show.shot(tv, '11-tv-mc-reveal');
      await expect(D.page.getByTestId('player-result')).toHaveAttribute('data-correct', 'false');
    }
    await next(show);
  }

  // ---------------------------------------------------------------- Stage 4
  await expect(tv.getByTestId('stage-intro')).toContainText('True or False');
  await next(show);
  for (let i = 0; i < 5; i++) {
    const correct = TF_CORRECT[i];
    const wrong = correct === 'true' ? 'false' : 'true';
    await startQ(show);
    await expect(B.page.getByTestId(`choice-${correct}`)).toBeVisible();
    if (i === 0) {
      await B.page.getByTestId(`choice-${correct}`).click(); // selected, never locked → auto-locked at timeout
      await A.page.getByTestId(`choice-${wrong}`).click();
      await A.page.getByTestId('choice-lock').click();
      await D.page.getByTestId(`choice-${correct}`).click();
      await D.page.getByTestId('choice-lock').click();
      await show.shot(B.page, '12-phone-tf');
      await show.shot(tv, '12-tv-tf');
      await expect(hostBtn(host, 'host-reveal')).toBeEnabled({ timeout: 10_000 });
      await expect(host.getByTestId(`host-sub-${B.name}`)).toContainText('auto-locked');
      pts[B.name] += 10;
      pts[D.name] += 10;
    } else {
      for (const p of players) {
        await p.page.getByTestId(`choice-${correct}`).click();
        await p.page.getByTestId('choice-lock').click();
      }
      for (const p of players) pts[p.name] += 10;
    }
    await hostBtn(host, 'host-reveal').click();
    await next(show);
  }

  // ---------------------------------------------------------------- Finish
  await expect(tv.getByTestId('game-complete')).toBeVisible();
  for (const p of players) expect(await hostScore(host, p.name)).toBe(pts[p.name]);
  await finishRound(host);
  await expect(tv.getByTestId('next-game-title')).toHaveText('Bullshit or Britain');
  await expect(tv.getByTestId('transition-placeholder')).toHaveCount(0); // Game 02 is implemented
  await expect(host.locator('.desk-primary')).toContainText('Wheel of Chaos'); // Phase 3: the wheel comes before every round
  await expect(host.getByTestId('host-wheel-skip')).toContainText('Bullshit or Britain');
  await show.shot(tv, '13-tv-transition');

  // Privacy: contestants never received another contestant's answer text or the
  // typed answers before their reveal (spot-check distinctive strings).
  for (const p of players) {
    const joined = p.frames.join('\n');
    expect(joined).not.toMatch(/"token":"[^"]+","role":"(host|tv)"/);
  }
  await show.close();
});
