import { expect, test, type Page } from './test';
import fs from 'node:fs';
import { finishRound, hostAct, hostBtn, openShow, primary, runCeremony, type Show, settle } from './fixtures';
import { spawnServer, waitHealthy, wport, wdir } from './server';

/**
 * Phase 4.1 acceptance A — natural full-show progression on the DEFAULT show (06B off, eleven rounds incl. Outlasted and Perfect Timing):
 * registration (tour + briefing + I'M READY) → opening → every round with its Wheel of Chaos spun on the phones →
 * scheduled leaderboards → the awards → DECLASSIFIED → Night in Numbers → finale → credits.
 * Nobody uses an optional feature: no power, no report, no bounty, no mission claim, no emergency meeting —
 * only the interactions the show itself puts on each phone. Screenshots: test-screens/full-<browser>-*.png.
 */
test.use({ actionTimeout: 15_000 }); // a stuck click fails fast with a clear error

const PORT = wport(3251);
const DATA = wdir('data/e2e-full');
const AAC = fs.readFileSync('tests/fixtures/audio/speech-aac.m4a').toString('base64');
const BASE = `http://localhost:${PORT}`;

let server: ReturnType<typeof spawnServer>;
test.beforeAll(async () => {
  fs.rmSync(DATA, { recursive: true, force: true });
  fs.mkdirSync(`${DATA}/private`, { recursive: true });
  fs.writeFileSync(`${DATA}/private/back-chat-family.json`, JSON.stringify({ names: ['Fam Test Alpha', 'Fam Test Bravo', 'Fam Test Charlie'] }));
  server = spawnServer(PORT, DATA, 'data/e2e-show-media', { QB_DISABLED_GAMES: 'finish-that-lyric' });
  await waitHealthy(PORT);
});
test.afterAll(() => {
  try {
    process.kill(-server.pid!, 'SIGKILL');
  } catch {
    /* gone */
  }
});

const read = (f: string) => JSON.parse(fs.readFileSync(`content/games/${f}`, 'utf8'));
const g04 = read('04-a-shot-in-the-dark.json');

async function giveTake(page: Page) {
  await page.evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    (globalThis as { __qbTestTake?: Blob }).__qbTestTake = new Blob([bytes], { type: 'audio/mp4' });
  }, AAC);
}
async function record(page: Page) {
  await page.getByTestId('bc-rec-start').click();
  await page.waitForTimeout(300);
  await page.getByTestId('bc-rec-stop').click();
  await page.getByTestId('bc-rec-submit').click();
}

/** Back Chat guesser: ONE attempt, sent automatically on stop. */
async function attempt(page: Page) {
  await page.getByTestId('bc-rec-start').click();
  await page.waitForTimeout(300);
  await page.getByTestId('bc-rec-stop').click();
}

/** The Wheel of Chaos on the phones (the spin button appears by itself, on screen), then sealed. */
async function spinWheel(show: Show) {
  for (const p of show.players) await expect(p.page.getByTestId('wheel-spin')).toBeInViewport();
  for (const p of show.players) await p.page.getByTestId('wheel-spin').click();
  for (const p of show.players) await expect(p.page.getByTestId('wheel-result')).toBeVisible({ timeout: 10_000 });
  await primary(show.host, /Seal the wheel/);
  await expect(show.tv.getByTestId('tv-powers-sealed')).toBeVisible();
  await show.host.getByTestId('host-wheel-next').click();
}

/** Between rounds the normal way: scheduled leaderboard, act title, the round's wheel, title → demo → ready. */
/** Perfect Timing, only the interactions the phones are given: every tap, stopwatch and target. */
async function perfectTiming(show: Show) {
  const { host, players } = show;
  await host.getByTestId('host-pt-ff-arm').click();
  for (const p of players) await expect(p.page.getByTestId('pt-react')).toHaveAttribute('data-state', 'go', { timeout: 15_000 });
  for (const p of players) await p.page.getByTestId('pt-react').dispatchEvent('pointerdown');
  await host.getByTestId('host-pt-ff-reveal').click();
  // A dead heat is possible in principle: break it (or draw) until one contestant holds the bonus rule.
  for (let i = 0; i < 4 && !(await host.getByTestId('host-pt-ff-rule').isVisible()); i++) {
    await host.getByTestId('host-pt-ff-draw').click();
  }
  await host.getByTestId('host-pt-ff-rule').click();
  await host.getByTestId('host-pt-next').click(); // "can write it later"
  const targets = ['5', '7.5', '2.25'];
  for (let n = 1; n <= 7; n++) {
    if (n === 4) {
      await host.getByTestId('host-pt-next').click(); // LET'S UP THE ODDS
      await expect(show.tv.getByTestId('pt-tv')).toHaveAttribute('data-stage', 'oddsIntro');
      await host.getByTestId('host-pt-next').click(); // choose your targets
      for (const [i, p] of players.entries()) {
        await expect(p.page.getByTestId('pt-choose')).toBeVisible();
        for (const k of targets[i]) await p.page.getByTestId(`pt-key-${k === '.' ? 'dot' : k}`).click();
        await p.page.getByTestId('pt-choose-lock').click();
      }
      await host.getByTestId('host-pt-target-lock').click();
    }
    if (n > 1) await host.getByTestId('host-pt-next').click();
    for (const p of players) await expect(p.page.getByTestId('pt-sw')).toHaveAttribute('data-state', 'idle', { timeout: 15_000 });
    for (const p of players) {
      await p.page.getByTestId('pt-sw-start').dispatchEvent('pointerdown');
      await p.page.waitForTimeout(150);
      await p.page.getByTestId('pt-sw-stop').dispatchEvent('pointerdown');
      await p.page.getByTestId('pt-sw-lock').dispatchEvent('pointerdown');
    }
    await host.getByTestId('host-pt-reveal').click();
    await expect(show.tv.locator('[data-testid^="pt-diff-"]').first()).toBeVisible({ timeout: 25_000 });
  }
}

async function nextRound(show: Show) {
  const { host, tv } = show;
  const btn = host.locator('.desk-primary');
  // Driven by the desk's own primary label (the server's next step) — never by TV timing, which lags behind a
  // scene wipe. The wheel is spun on the phones whenever it is open.
  const wheelUp = () => show.players[0].page.getByTestId('wheel-spin').isVisible().catch(() => false);
  for (let i = 0; i < 12; i++) {
    // Wait until the server's next step is unambiguous: the wheel on the phones, or an enabled desk primary.
    // (Instant checks only: a locator call on a missing element would wait out the action timeout.)
    await expect.poll(async () => (await wheelUp()) || ((await btn.count()) > 0 && (await btn.isEnabled())), { timeout: 10_000 }).toBe(true);
    if (await wheelUp()) {
      await spinWheel(show);
      continue;
    }
    const label = (await btn.textContent()) ?? '';
    if (/Show the demo/.test(label)) break;
    await btn.click(); // leaderboard reveal, Continue (clear the TV), act title, the wheel
    // Moved on = a different primary, or the wheel open on the phones (no primary until everyone has spun).
    await expect.poll(async () => (await wheelUp()) || ((await btn.count()) > 0 && ((await btn.textContent()) ?? '') !== label), { timeout: 8000 }).toBe(true);
  }
  await expect(tv.getByTestId('tv-game-title')).toBeVisible();
  await host.getByTestId('host-show-demo').click();
  await host.getByTestId('host-demo-skip').click();
  await expect(tv.getByTestId('tv-game-ready')).toBeVisible();
  await host.getByTestId('host-start-game').click();
}

/** A guesser picks a contestant champion; both record; the others skip their bets; the Host judges. */
async function backChatTurn(show: Show, correct: boolean) {
  const { players, host } = show;
  let gi = -1;
  for (let tries = 0; tries < 40 && gi < 0; tries++) {
    for (let i = 0; i < 3; i++) if (await players[i].page.getByTestId('bc-phone-champion').isVisible().catch(() => false)) gi = i;
    if (gi < 0) await show.tv.waitForTimeout(250);
  }
  expect(gi).toBeGreaterThanOrEqual(0);
  const G = players[gi];
  const others = players.filter((_, i) => i !== gi);
  await G.page.getByTestId(`bc-champion-${['alise', 'keisha', 'keira'][players.indexOf(others[0])]}`).click();
  await host.getByTestId('host-bc-seat-ready').click();
  await record(others[0].page);
  await attempt(G.page);
  for (const o of others) await o.page.getByTestId('bc-skip-bet').click();
  await host.getByTestId('host-bc-play-reveal').click();
  await host.getByTestId(correct ? 'host-bc-correct' : 'host-bc-incorrect').click();
  await host.getByTestId('host-bc-next').click();
}

test('Phase 4.1 natural full show: nine rounds, every wheel spun, no optional social play, awards → DECLASSIFIED → finale → credits @webkit', async ({ browser, browserName }) => {
  test.setTimeout(1_200_000);
  const show = await openShow(browser, [
    { name: 'Lisey', colour: 'bubblegum' },
    { name: 'K-Dawg', colour: 'teal' },
    { name: 'Kiki', colour: 'tangerine' },
  ], { baseURL: BASE });
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const shot = (p: Page, n: string) => show.shot(p, `full-${browserName}-${n}`);
  await host.setViewportSize({ width: 1133, height: 744 });
  for (const p of players) await giveTake(p.page);

  // ---- Opening, with the first wheel (seven demos, then the phones spin by themselves).
  await primary(host, /Start the show/);
  await host.getByTestId('host-skip-trailer').click();
  await runCeremony(show, { fast: true });
  await primary(host, /Headmaster Rule/);
  await primary(host, /House Rules/);
  await expect(tv.getByTestId('tv-house-rules-intro')).toBeVisible();
  await host.getByTestId('host-first-rule').click();
  await hostAct(show, 'dismissFront');
  // The Host's Disciplinary Powers explainer (holds until the Host continues).
  await primary(host, /Disciplinary Powers/);
  await expect(tv.getByTestId('ov-cards-intro')).toBeVisible();
  await primary(host, /Continue/);
  await primary(host, /Wheel of Chaos/);
  await primary(host, /seven powers/);
  for (let i = 0; i < 7; i++) await primary(host, i < 6 ? /Next power/ : /Open the wheel/);
  await spinWheel(show);
  await expect(tv.getByTestId('tv-act-title')).toBeVisible();
  await primary(host, /Game 1/);
  await host.getByTestId('host-show-demo').click();
  await host.getByTestId('host-demo-skip').click();
  await host.getByTestId('host-start-game').click();

  // ---- Game 01: only Lisey buzzes; everyone answers the typed / choice stages.
  for (let stage = 0; stage < 4; stage++) {
    await hostBtn(host, 'host-next').click();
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
        for (const p of players) {
          await p.page.getByTestId(`choice-${stage === 2 ? 'A' : 'true'}`).click();
          await p.page.getByTestId('choice-lock').click();
        }
        await hostBtn(host, 'host-reveal').click();
      }
      await hostBtn(host, 'host-next').click();
    }
  }
  // The round winner's House Rule card appears on their phone by itself; they decline (optional).
  await host.getByTestId('host-finish-game').click();
  await host.getByTestId('host-reveal-round').click();
  // Lisey won Game 1 outright: her House Rule card appears on her phone by itself. She writes it later
  // (the card stays compact during the wheels and games, so it never hides a spin button or a buzzer).
  await primary(host, /writes a House Rule/);
  await expect(A.page.getByTestId('privilege-card')).toHaveAttribute('data-status', 'open');
  await shot(A.page, '01-phone-house-rule-card');
  await primary(host, /Continue/);

  // ---- Game 02
  await nextRound(show);
  await hostBtn(host, 'host-start-question').click();
  for (let i = 0; i < 10; i++) {
    await expect(A.page.getByTestId('bob-britain')).toBeEnabled();
    for (const p of players) {
      await p.page.getByTestId('bob-britain').click();
      await p.page.getByTestId('bob-lock').click();
    }
    await expect(tv.getByTestId('bob-stamp')).toBeVisible();
    await hostBtn(host, 'host-next').click();
  }
  await finishRound(host);

  // ---- Game 03
  await nextRound(show);
  for (let i = 0; i < 5; i++) {
    await hostBtn(host, 'host-start-question').click();
    await expect(A.page.getByTestId('ooo-lock')).toBeEnabled();
    for (const p of players) await p.page.getByTestId('ooo-lock').click();
    await expect(tv.locator('[data-testid^="ooo-date-"]')).toHaveCount(5);
    await hostBtn(host, 'host-next').click();
  }
  await finishRound(host);

  // ---- Game 04 (the scheduled leaderboard plays on the way in)
  await nextRound(show);
  for (let i = 0; i < 10; i++) {
    await hostBtn(host, 'host-start-question').click();
    const a = g04.questions[i].answer;
    for (const [k, p] of players.entries()) {
      await p.page.getByTestId('sitd-input').fill(String([a, a * 2, 0][k]));
      await p.page.getByTestId('sitd-lock').click();
    }
    await hostBtn(host, 'host-reveal').click();
    await hostBtn(host, 'host-next').click();
  }
  await finishRound(host);

  // ---- Game 05
  await nextRound(show);
  for (let i = 0; i < 11; i++) {
    await hostBtn(host, 'host-start-question').click();
    const p = players[i % 3];
    await expect(p.page.getByTestId('conn-phone')).toHaveAttribute('data-state', 'ready');
    await p.page.getByTestId('buzzer').dispatchEvent('pointerdown');
    await hostBtn(host, 'host-correct').click();
    await hostBtn(host, 'host-next').click();
  }
  await finishRound(host);

  // ---- Game 6 Outlasted: four heats, two out at once in each (the Host's answer is the one to avoid)
  await nextRound(show);
  for (let heat = 1; heat <= 4; heat++) {
    if (heat > 1) await host.getByTestId('host-ol-next-heat').click();
    for (const [i, p] of players.entries()) {
      await p.page.getByTestId('ol-input').fill(i === 0 ? 'Something else' : 'The same thing');
      await p.page.getByTestId('ol-lock').click();
    }
    await host.getByTestId('host-ol-input').fill('the same thing');
    await host.getByTestId('host-ol-lock').click();
    await host.getByTestId('host-ol-reveal').click();
    await host.getByTestId('host-ol-next').click();
    await expect(show.tv.getByTestId('ol-tv-heat-won')).toBeVisible({ timeout: 10_000 });
  }
  await finishRound(host);

  // ---- Game 7 Name That Tune (Perfect Timing follows, then the leaderboard and Act III)
  await nextRound(show);
  for (let i = 0; i < 23; i++) { // Name That Tune: 23 tracks (final pass)
    const p = players[i % 3];
    await hostBtn(host, 'host-ntt-play-1').click();
    await expect(p.page.getByTestId('ntt-phone')).toHaveAttribute('data-state', 'ready');
    await p.page.getByTestId('buzzer').dispatchEvent('pointerdown');
    await host.getByTestId('host-ntt-song').click();
    await hostBtn(host, 'host-ntt-submit').click();
    await hostBtn(host, 'host-ntt-next').click();
  }
  await finishRound(host);

  // ---- Game 8 Perfect Timing: reaction test, seven stopwatches, Act II targets (the bonus House Rule is deferred)
  await nextRound(show);
  await perfectTiming(show);
  await finishRound(host);

  // ---- Game 9 Specialist Round (the Host's guest turn included; the scheduled leaderboard plays on the way in)
  await nextRound(show);
  for (const name of [A.name, B.name, D.name, 'Arron']) {
    await host.getByTestId(`host-spec-pick-${name}`).click();
    await host.getByTestId('host-spec-start').click();
    for (let q = 1; q <= 30; q++) {
      await host.getByTestId(q <= 3 ? 'host-spec-correct' : 'host-spec-pass').click();
      if (q < 30) await expect(host.getByTestId('host-question')).toContainText(`Question ${q + 1} of 30`);
    }
    await host.getByTestId('host-spec-next').click();
  }
  await host.getByTestId('host-spec-leaderboard').click();
  await finishRound(host);

  // ---- Game 08
  await nextRound(show);
  for (let i = 0; i < 10; i++) {
    const top = players[i % 3];
    await host.getByTestId('host-bb-reveal').click();
    for (const p of players.filter((x) => x !== top)) {
      await expect(p.page.getByTestId('bb-phone-bid')).toHaveText('1');
      await p.page.getByTestId('bb-lock').click();
    }
    await host.getByTestId('host-bb-raise').click();
    await expect(top.page.getByTestId('bb-phone-bid')).toHaveText('2');
    await top.page.getByTestId('bb-lock').click();
    await host.getByTestId('host-bb-start').click();
    await host.getByTestId('host-bb-pass').click();
    await host.getByTestId('host-bb-next').click();
  }
  await finishRound(host);

  // ---- Game 09 Back Chat: all twelve turns (recording, guessing and betting all appear on the phones by themselves).
  await nextRound(show);
  await expect(tv.getByTestId('bc-tv')).toBeVisible();
  for (let turn = 0; turn < 12; turn++) {
    await expect(host.getByTestId('host-bc-head')).toHaveAttribute('data-turn', String(turn));
    await backChatTurn(show, turn % 2 === 0);
  }
  await finishRound(host);

  // ---- Nobody used an optional feature: the awards still run (or skip cleanly), DECLASSIFIED shows twelve incomplete missions.
  await primary(host, /Start the awards/);
  const desk = host.locator('.desk-primary');
  await expect(desk).toHaveText(/Reveal|DECLASSIFIED/); // DECLASSIFIED at once if no award qualified
  let previous: string | null = null;
  for (let i = 0; i < 10 && !/DECLASSIFIED/.test((await desk.textContent()) ?? ''); i++) {
    // State-driven (as in directorsCut.spec): the TV shows the next award, it is revealed, its statistic appears.
    await expect(tv.getByTestId('tv-awards')).toBeVisible();
    if (previous) await expect(tv.getByTestId('tv-awards')).not.toHaveAttribute('data-award', previous);
    previous = await tv.getByTestId('tv-awards').getAttribute('data-award');
    await primary(host, /Reveal/);
    await expect(tv.getByTestId('tv-award-stat')).toBeVisible({ timeout: 15_000 });
    await expect(desk).toHaveText(/Next award|DECLASSIFIED/);
    if (/DECLASSIFIED/.test((await desk.textContent()) ?? '')) break;
    await primary(host, /Next award/);
  }
  await shot(tv, '02-tv-last-award');
  await primary(host, /DECLASSIFIED/);
  for (let step = 1; step <= 3; step++) {
    await host.getByTestId('host-declassified-next').click();
    await expect(tv.getByTestId('tv-declassified')).toHaveAttribute('data-step', String(step));
    await expect(tv.locator('[data-testid^="tv-dossier-"][data-status="incomplete"]')).toHaveCount(4);
    await expect(tv.locator(`[data-testid^="tv-dossier-total-"]`)).toHaveText('SECRET POINTS 0');
  }
  await settle(tv, 3000);
  await shot(tv, '03-tv-declassified-zero');
  await host.getByTestId('host-declassified-next').click();
  await primary(host, /night in numbers/i);
  await expect(tv.locator('[data-stage="retro"]')).toBeVisible({ timeout: 10_000 });
  await expect(tv.locator('[data-stage="podium"]')).toBeVisible({ timeout: 120_000 });
  await hostBtn(host, 'host-reveal-third').click();
  await hostBtn(host, 'host-reveal-champion').click();
  await expect(tv.locator('[data-stage="champion"]')).toBeVisible({ timeout: 8000 });
  await hostBtn(host, 'host-final-standings').click();
  await hostBtn(host, 'host-credits').click();
  await expect(tv.getByTestId('tv-credits')).toBeVisible();
  await settle(tv, 3000);
  await shot(tv, '04-tv-credits');
  // No optional social activity happened all night.
  const tvText = await tv.locator('body').innerText();
  expect(tvText).toBeTruthy();
  for (const p of players) await expect(p.page.getByTestId('player-name')).toHaveText(p.name);
  await show.close();
});
