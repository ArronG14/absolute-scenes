import { expect, test, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import { hostBtn, hostScore, jumpToGame, openShow, type Player, type Show, finishRound, settle } from './fixtures';
import { cleanData, kill9, spawnServer, waitHealthy, wport, wdir } from './server';

/**
 * Games 06A (Name That Tune) and 06B (Finish That Lyric) with the labelled
 * PLACEHOLDER audio: native rules screens, clip playback scheduled on the TV
 * (offsets/ends checked through an opt-in test log), buzzing, scoring,
 * clues, the trapdoor/steal chain, reveal + continuation, privacy on the wire,
 * reconnect and restart.
 */
const NTT = lineupIndex('name-that-tune');
const FTL = lineupIndex('finish-that-lyric'); // 06B: off in the show, kept last; the e2e server enables it
const LINE1 = 'Placeholder next line number 1 goes here';

type Clip = { src: string; from: number; to: number };
const clips = (tv: Page) => tv.evaluate(() => (globalThis as unknown as { __qbClips: Clip[] }).__qbClips ?? []);
/** Last clip the TV scheduled: same file, exact end; the start may be a few ms later if the command arrived late (it catches up). */
async function expectClip(tv: Page, src: string, from: number, to: number) {
  await expect.poll(async () => {
    const c = (await clips(tv)).at(-1);
    return !!c && c.src === src && Math.abs(c.to - to) < 0.001 && c.from >= from && c.from - from < 0.35;
  }).toBe(true);
}

async function prepTv(show: Show) {
  await show.tv.evaluate(() => ((globalThis as unknown as { __qbClips: unknown[] }).__qbClips = []));
  const enable = show.tv.getByTestId('enable-sound');
  if (await enable.isVisible()) await enable.click();
}

async function buzz(p: Player, testid = 'ntt-phone') {
  await expect(p.page.getByTestId(testid)).toHaveAttribute('data-state', /ready|steal/);
  await p.page.getByTestId('buzzer').dispatchEvent('pointerdown');
}

test('Game 06A Name That Tune: rules, half-second tier, clip tiers, buzz/wrong/reopen, credits, clues, undo, all 23 tracks in the curated order', async ({ browser }) => {
  test.setTimeout(300_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const tvFrames: string[] = [];
  tv.on('websocket', (ws) => ws.on('framereceived', (f) => tvFrames.push(String(f.payload))));

  await jumpToGame(show, NTT, false);
  await expect(tv.getByTestId('rules-screen')).toBeVisible();
  await expect(tv.getByTestId('game-intro-title')).toContainText('Name That');
  await expect(tv.getByText('Game 07 · How to play')).toBeVisible(); // display code 7 since the final order
  await expect(host.getByTestId('host-cue')).toContainText('start the game');
  await settle(tv, 3000);
  await show.shot(tv, 'g06a-01-rules');
  await expect(tv.getByTestId('rules-screen')).toBeVisible(); // waits for the host
  await prepTv(show);
  await hostBtn(host, 'host-start-game').click();

  // Readiness: the TV decoded the owner's real recording for track 1 (Phase 3.1: 14.16 s excerpt).
  await expect(host.getByTestId('media-badge-ntt-15')).toHaveAttribute('data-state', 'real'); // the current (first) track: Work It
  await expect(host.getByTestId('media-badge-ntt-15')).toContainText('TV ✓ 5.6');
  await hostBtn(host, 'host-media-toggle').click();
  await expect(host.getByTestId('host-media-list')).toContainText('ntt-23');
  await show.shot(host, 'g06a-02-host-ready');
  await hostBtn(host, 'host-media-toggle').click();

  // Final pass: the curated order opens with Work It (ntt-15); the half-second tier is worth 15.
  await expect(tv.getByTestId('ntt-stage')).toHaveAttribute('data-points', '15');
  await expect(host.getByTestId('host-ntt-title')).toHaveText('Work It');
  await expect(tv.getByTestId('ntt-track-number')).toContainText('/23');
  await settle(tv, 1200);
  await show.shot(tv, 'g06a-03-ready');
  await hostBtn(host, 'host-ntt-play-0.5').click();
  await expectClip(tv, 'ntt-15.m4a', 0, 0.5);
  await expect(tv.getByTestId('ntt-stage')).toHaveAttribute('data-points', '15');

  // 2-second clip: value 7, TV schedules exactly 0→2 s of the track-1 file.
  await hostBtn(host, 'host-ntt-play-2').click();
  await expect(tv.getByTestId('ntt-stage')).toHaveAttribute('data-playing', 'true');
  await expect(tv.getByTestId('ntt-stage')).toHaveAttribute('data-points', '7');
  await settle(tv, 500);
  await show.shot(tv, 'g06a-04-playing');
  await expectClip(tv, 'ntt-15.m4a', 0, 2);
  // Shorter replay: value stays 7; a new clip replaces the old one (never layered).
  await hostBtn(host, 'host-ntt-play-1').click();
  await expectClip(tv, 'ntt-15.m4a', 0, 1);
  await expect(tv.getByTestId('ntt-stage')).toHaveAttribute('data-points', '7');
  await expect(tv.getByTestId('ntt-tier-1')).toHaveAttribute('data-state', 'passed');
  await expect(tv.getByTestId('ntt-tier-0.5')).toHaveAttribute('data-state', 'passed');

  // Buzz: first wins, others locked, TV name flash; wrong → zero, reopen.
  await expect(host.getByTestId('host-ntt-close')).toBeVisible(); // playing a clip opens the buzzers (producer, 9 Dec)
  await expect(tv.getByTestId('ntt-buzzers-open')).toBeVisible();
  await buzz(A);
  await expect(tv.getByTestId('ntt-buzz-name')).toHaveText(A.name);
  await expect(tv.getByTestId('ntt-buzz-worth')).toHaveText('7');
  await expect(B.page.getByTestId('ntt-phone')).toHaveAttribute('data-state', 'locked');
  await expect(A.page.getByTestId('ntt-phone')).toHaveAttribute('data-state', 'answering');
  await settle(tv, 600);
  await show.shot(tv, 'g06a-05-buzz');
  await expect(hostBtn(host, 'host-ntt-submit')).toBeDisabled(); // song must be ticked first
  await show.shot(host, 'g06a-05-host-judge');
  await hostBtn(host, 'host-ntt-wrong').click();
  await expect(tv.getByTestId('ntt-not-quite')).toBeVisible();
  await show.shot(tv, 'g06a-06-not-quite');
  await expect(A.page.getByTestId('ntt-phone')).toHaveAttribute('data-state', 'ready'); // not eliminated
  await buzz(B);
  await host.getByTestId('host-ntt-song').click();
  await host.getByTestId('host-ntt-artist').click();
  await expect(host.getByTestId('host-ntt-feature-1')).toHaveCount(0); // Work It has no featured artist
  await expect(hostBtn(host, 'host-ntt-submit')).toContainText('+9');
  await show.shot(host, 'g06a-07-host-ticks');
  // Privacy: no title/credits on TV or phones before the track is resolved.
  for (const f of [tvFrames, ...players.map((p) => p.frames)]) {
    const j = f.join('');
    expect(j).not.toContain('Work It');
    expect(j).not.toContain('Missy Elliott');
    expect(j).not.toContain('played backwards');
  }
  expect(A.frames.join('')).not.toContain('ntt-15.m4a');
  await hostBtn(host, 'host-ntt-submit').click();
  await expect(tv.getByTestId('ntt-result')).toHaveAttribute('data-kind', 'won');
  await expect(tv.getByTestId('ntt-answer-title')).toHaveText('Work It');
  await expect(tv.getByTestId('ntt-total')).toHaveText('+9');
  await expect(tv.getByTestId('ntt-breakdown')).toContainText('Missy Elliott');
  await settle(tv, 1500);
  await show.shot(tv, 'g06a-08-result');
  expect(await hostScore(host, B.name)).toBe(9);
  // Undo the award, re-judge as song only: exactly one award.
  await hostBtn(host, 'host-undo').click();
  await expect(host.getByTestId('host-ntt-judge')).toBeVisible();
  expect(await hostScore(host, B.name)).toBe(0);
  await host.getByTestId('host-ntt-song').click();
  await hostBtn(host, 'host-ntt-submit').click();
  expect(await hostScore(host, B.name)).toBe(7);
  await hostBtn(host, 'host-ntt-next').click();

  // Track 2: 5-second clip, clue 1, clue 2 (artist revealed) → 1 point; artist bonus must be ticked.
  await expect(tv.getByTestId('ntt-track-number')).toContainText('02');
  await expect(hostBtn(host, 'host-ntt-clue1')).toBeDisabled();
  await hostBtn(host, 'host-ntt-play-5').click();
  await hostBtn(host, 'host-ntt-clue1').click();
  await expect(tv.getByTestId('ntt-clue1')).toContainText('wedding');
  await expect(tv.getByTestId('ntt-stage')).toHaveAttribute('data-points', '1');
  await hostBtn(host, 'host-ntt-clue2').click();
  await expect(tv.getByTestId('ntt-artist-revealed')).toContainText('ARTIST: RAYE');
  await settle(tv, 900);
  await show.shot(tv, 'g06a-09-artist-revealed');
  await expect(tv.getByTestId('ntt-artist-revealed')).toHaveCount(0, { timeout: 6000 });
  await show.shot(tv, 'g06a-10-clues');
  expect(tvFrames.join('')).not.toContain('WHERE IS MY HUSBAND');
  await expect(host.getByTestId('host-ntt-close')).toBeVisible(); // playing a clip opens the buzzers (producer, 9 Dec)
  await buzz(D);
  await expect(tv.getByTestId('ntt-buzz-worth')).toHaveText('1');
  await host.getByTestId('host-ntt-song').click();
  await expect(hostBtn(host, 'host-ntt-submit')).toContainText('+1'); // artist not auto-credited
  await host.getByTestId('host-ntt-artist').click();
  await hostBtn(host, 'host-ntt-submit').click();
  await expect(tv.getByTestId('ntt-total')).toHaveText('+3');
  await hostBtn(host, 'host-ntt-next').click();

  // Track 3: nobody gets it.
  await hostBtn(host, 'host-ntt-play-5').click();
  await hostBtn(host, 'host-ntt-unsolved').click();
  await expect(tv.getByTestId('ntt-result')).toHaveAttribute('data-kind', 'unsolved');
  await expect(tv.getByTestId('ntt-answer-title')).toHaveText('Mask Off');
  await settle(tv, 1200);
  await show.shot(tv, 'g06a-11-unsolved');
  await hostBtn(host, 'host-ntt-next').click();

  // Tracks 4–23 quickly; TV reload mid-game shows the same state without replaying audio.
  for (let i = 3; i < 23; i++) {
    await hostBtn(host, 'host-ntt-play-3').click();
    if (i === 5) {
      const before = (await clips(tv)).length;
      await tv.reload();
      await expect(tv.getByTestId('ntt-stage')).toHaveAttribute('data-points', '5');
      await prepTv(show);
      expect(before).toBeGreaterThan(0);
      expect(await clips(tv)).toHaveLength(0); // the old clip is not replayed after a reconnect
    }
    await expect(host.getByTestId('host-ntt-close')).toBeVisible(); // playing a clip opens the buzzers (producer, 9 Dec)
    await buzz(A);
    await host.getByTestId('host-ntt-song').click();
    if (i === 7) {
      // Track 8 is She Will (Lil Wayne ft. Drake): artist + the credited feature.
      await expect(host.getByTestId('host-ntt-title')).toHaveText('She Will');
      await host.getByTestId('host-ntt-artist').click();
      await host.getByTestId('host-ntt-feature-1').click();
      await expect(hostBtn(host, 'host-ntt-submit')).toContainText('+9');
    }
    await hostBtn(host, 'host-ntt-submit').click();
    await hostBtn(host, 'host-ntt-next').click();
  }
  await expect(tv.getByTestId('ntt-recap')).toBeVisible();
  await settle(tv, 1500);
  await show.shot(tv, 'g06a-12-recap');
  expect(await hostScore(host, A.name)).toBe(20 * 5 + 4);
  expect(await hostScore(host, D.name)).toBe(3);
  await finishRound(host);
  // Final order (10 Dec, amended): Name That Tune closes Act II → the second scheduled leaderboard → the Act III
  // card, opening with Game 08 Perfect Timing.
  await expect(hostBtn(host, 'host-leaderboard-due')).toBeVisible();
  await hostBtn(host, 'host-leaderboard-skip').click();
  await expect(host.locator('.desk-primary')).toHaveText(/Act Three: No Way Back/);
  await host.locator('.desk-primary').click();
  await expect(tv.getByTestId('tv-act-title')).toHaveAttribute('data-act', 'III');
  await expect(tv.getByTestId('tv-act-title')).toContainText(/GAME 08\s*Perfect Timing/i);
  await settle(tv, 4000);
  await show.shot(tv, 'g06a-13-act-three');
  await show.close();
});

test('Game 06B Finish That Lyric: cue + automatic cut, trapdoor, steal, final chance, reveal + continuation, nine turns', async ({ browser }) => {
  test.setTimeout(300_000);
  const show = await openShow(browser);
  const { tv, host, players } = show;
  const [A, B, D] = players;
  const tvFrames: string[] = [];
  tv.on('websocket', (ws) => ws.on('framereceived', (f) => tvFrames.push(String(f.payload))));

  await jumpToGame(show, FTL, false);
  await expect(tv.getByTestId('rules-screen')).toBeVisible();
  await expect(tv.getByText('Game 06B · How to play')).toBeVisible();
  await settle(tv, 3000);
  await show.shot(tv, 'g06b-01-rules');
  await prepTv(show);
  await hostBtn(host, 'host-start-game').click();

  // ---- Song 1 (Alice): private line on host from the start; nothing on TV/phones.
  await expect(host.getByTestId('host-ftl-answer')).toContainText(LINE1);
  await expect(tv.getByTestId('ftl-spotlight')).toBeVisible();
  await expect(A.page.getByTestId('ftl-phone')).toHaveAttribute('data-state', 'mine');
  await expect(B.page.getByTestId('ftl-phone')).toHaveAttribute('data-state', 'watching');
  await settle(tv, 1200);
  await show.shot(tv, 'g06b-02-spotlight');
  await show.shot(host, 'g06b-02-host-ready');
  await hostBtn(host, 'host-ftl-play-big').click();
  await expect(tv.getByTestId('ftl-spotlight')).toHaveAttribute('data-playing', 'true');
  await expectClip(tv, 'placeholder/ftl-01.wav', 0, 8);
  await settle(tv, 800);
  await show.shot(tv, 'g06b-03-playing');
  // The cut happens by itself at cuePause: FINISH THAT LYRIC + last line + 7 blanks.
  await expect(tv.getByTestId('ftl-cut')).toBeVisible({ timeout: 12_000 });
  await expect(tv.getByTestId('ftl-reminder')).toContainText('the last line you just heard (1)');
  await expect(tv.getByTestId('ftl-blanks').locator('> div')).toHaveCount(7);
  await settle(tv, 800);
  await show.shot(tv, 'g06b-04-cut');

  // Wrong → THE FLOOR IS OPEN (trapdoor → takeover → stealers sweep in). Buzzers wait for the host.
  await hostBtn(host, 'host-ftl-wrong').click();
  await expect(tv.getByTestId('ftl-floor')).toHaveAttribute('data-step', 'trapdoor');
  await settle(tv, 450);
  await show.shot(tv, 'g06b-05-wobble');
  await settle(tv, 800);
  await show.shot(tv, 'g06b-06-falling');
  await expect(tv.getByTestId('ftl-takeover')).toBeVisible();
  await settle(tv, 600);
  await show.shot(tv, 'g06b-07-floor-is-open');
  await expect(tv.getByTestId('ftl-floor')).toHaveAttribute('data-step', 'settled', { timeout: 6000 });
  await expect(tv.getByTestId(`ftl-stealer-${B.name}`)).toBeVisible();
  await expect(tv.getByTestId(`ftl-stealer-${D.name}`)).toBeVisible();
  await expect(tv.getByTestId(`ftl-stealer-${A.name}`)).toHaveCount(0);
  await settle(tv, 900);
  await show.shot(tv, 'g06b-08-floor-settled');
  await expect(A.page.getByTestId('ftl-phone')).toHaveAttribute('data-state', 'fell');
  await expect(B.page.getByTestId('ftl-phone')).toHaveAttribute('data-state', 'get-ready');
  await expect(B.page.getByTestId('buzzer')).toHaveCount(0);
  await show.shot(host, 'g06b-08-host-floor');

  await hostBtn(host, 'host-ftl-open-steal').click();
  await expect(A.page.getByTestId('buzzer')).toHaveCount(0); // the original can't steal
  // Reconnect: a stealer reloads and is still eligible; the TV reloads straight into the settled state.
  await D.page.reload();
  await tv.reload();
  await expect(tv.getByTestId('ftl-floor')).toHaveAttribute('data-step', 'settled');
  await prepTv(show);
  await buzz(D, 'ftl-phone');
  await expect(tv.getByTestId('ftl-steal-flash')).toBeVisible();
  await show.shot(tv, 'g06b-09-steal-flash');
  await expect(B.page.getByTestId('ftl-phone')).toHaveAttribute('data-state', 'locked');
  await hostBtn(host, 'host-ftl-steal-wrong').click();
  // Final chance for Bartholomew — no buzzer race.
  await expect(tv.getByTestId('ftl-steal-status')).toContainText(`Final chance: ${B.name}`);
  await expect(B.page.getByTestId('ftl-phone')).toHaveAttribute('data-state', 'final');
  await expect(B.page.getByTestId('buzzer')).toHaveCount(0);
  await settle(tv, 700);
  await show.shot(tv, 'g06b-10-final-chance');
  await show.shot(host, 'g06b-10-host-final');
  for (const f of [tvFrames, ...players.map((p) => p.frames)]) expect(f.join('')).not.toContain(LINE1);
  await hostBtn(host, 'host-ftl-final-correct').click();
  await expect(tv.getByTestId('ftl-resolved')).toHaveAttribute('data-winner', B.name);
  await settle(tv, 1200);
  await show.shot(tv, 'g06b-11-final-win');
  expect(await hostScore(host, B.name)).toBe(5);
  // Reveal: blanks fill with the line, and the same file continues 8 → 18 s.
  await hostBtn(host, 'host-ftl-reveal').click();
  await expect(tv.getByTestId('ftl-resolved')).toHaveAttribute('data-revealed', 'true');
  await expect(tv.getByTestId('ftl-blanks')).toContainText('goes');
  await expect(tv.getByTestId('ftl-song')).toHaveText('PLACEHOLDER SONG 1');
  await expectClip(tv, 'placeholder/ftl-01.wav', 8, 18);
  await settle(tv, 2200);
  await show.shot(tv, 'g06b-12-reveal');
  await hostBtn(host, 'host-ftl-next').click();

  // ---- Song 2 (Bartholomew): original correct.
  await hostBtn(host, 'host-ftl-play-big').click();
  await expect(tv.getByTestId('ftl-cut')).toBeVisible({ timeout: 12_000 });
  await hostBtn(host, 'host-ftl-correct').click();
  await expect(tv.getByTestId('ftl-winner')).toHaveText(B.name);
  await settle(tv, 1000);
  await show.shot(tv, 'g06b-13-original-correct');
  await hostBtn(host, 'host-ftl-next-skip').click();

  // ---- Song 3 (Dee): wrong, steal opened, nobody buzzes → no winner, zero.
  await hostBtn(host, 'host-ftl-play-big').click();
  await hostBtn(host, 'host-ftl-wrong').click();
  await hostBtn(host, 'host-ftl-open-steal').click();
  await hostBtn(host, 'host-ftl-nowinner').click();
  await expect(tv.getByTestId('ftl-nobody')).toBeVisible();
  await settle(tv, 900);
  await show.shot(tv, 'g06b-14-nobody');
  await hostBtn(host, 'host-ftl-next-skip').click();

  // ---- Songs 4–9: three each overall, in rotation.
  const owners = [A, B, D, A, B, D];
  for (const p of owners) {
    await expect(p.page.getByTestId('ftl-phone')).toHaveAttribute('data-state', 'mine');
    await hostBtn(host, 'host-ftl-play-big').click();
    await hostBtn(host, 'host-ftl-correct').click();
    await hostBtn(host, 'host-ftl-next-skip').click();
  }
  await expect(tv.getByTestId('ftl-recap')).toBeVisible();
  await settle(tv, 1500);
  await show.shot(tv, 'g06b-15-recap');
  expect(await hostScore(host, A.name)).toBe(10);
  expect(await hostScore(host, B.name)).toBe(20);
  expect(await hostScore(host, D.name)).toBe(10);
  await finishRound(host);
  await expect(tv.getByTestId('tv-transition-awards')).toBeVisible(); // 06B is kept last in the lineup (Perfect Timing took its slot)
  await show.close();
});

test('Games 06A/06B: phones at 320 px, WebKit decodes the audio, restart keeps a pending guess and steal eligibility @webkit', async ({ browser }) => {
  test.setTimeout(240_000);
  const PORT = wport(3203);
  const DATA = wdir('data/e2e-restart-g06');
  cleanData(DATA);
  let server = spawnServer(PORT, DATA);
  await waitHealthy(PORT);
  const engine = browser.browserType().name();
  try {
    const show = await openShow(browser, [
      { name: 'Maximiliana-Joy', colour: 'plum' },
      { name: 'W', colour: 'sunflower' },
      { name: 'Christopherson', colour: 'teal' },
    ], { baseURL: `http://localhost:${PORT}` });
    const { tv, host, players } = show;
    const [A, B, D] = players;
    for (const p of [host, ...players.map((x) => x.page)]) await p.setViewportSize({ width: 320, height: 640 });
    const noSideScroll = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    // 06A: this browser engine can decode the placeholder; buzz pending across a crash.
    await jumpToGame(show, NTT);
    await expect(host.getByTestId('media-badge-ntt-15')).toContainText('TV ✓', { timeout: 15_000 });
    await hostBtn(host, 'host-ntt-play-2').click();
    await expect(host.getByTestId('host-ntt-close')).toBeVisible(); // playing a clip opens the buzzers (producer, 9 Dec)
    await show.shot(A.page, `g06a-320-phone-buzzer-${engine}`);
    await show.shot(host, `g06a-320-host-${engine}`);
    for (const p of [host, A.page]) await noSideScroll(p);
    await A.page.getByTestId('buzzer').tap();
    await expect(host.getByTestId('host-ntt-judge')).toBeVisible();
    await show.shot(host, `g06a-320-host-judge-${engine}`);
    await noSideScroll(host);
    kill9(server);
    await expect(A.page.getByTestId('reconnecting')).toBeVisible({ timeout: 15_000 });
    server = spawnServer(PORT, DATA);
    await waitHealthy(PORT);
    for (const p of [A.page, B.page, tv, host]) await expect(p.getByTestId('reconnecting')).toBeHidden({ timeout: 20_000 });
    await expect(tv.getByTestId('ntt-buzz-worth')).toHaveText('7');
    await expect(A.page.getByTestId('ntt-phone')).toHaveAttribute('data-state', 'answering');
    await host.getByTestId('host-ntt-song').click();
    await hostBtn(host, 'host-ntt-submit').click();
    expect(await hostScore(host, A.name)).toBe(7);

    // 06B: crash mid-steal — the original stays ineligible, the accepted stealer is kept.
    await jumpToGame(show, FTL);
    await hostBtn(host, 'host-ftl-play-big').click();
    await hostBtn(host, 'host-ftl-wrong').click();
    await hostBtn(host, 'host-ftl-open-steal').click();
    await expect(B.page.getByTestId('buzzer')).toBeVisible();
    await show.shot(B.page, `g06b-320-phone-steal-${engine}`);
    await show.shot(host, `g06b-320-host-floor-${engine}`);
    await noSideScroll(B.page);
    kill9(server);
    await expect(B.page.getByTestId('reconnecting')).toBeVisible({ timeout: 15_000 });
    server = spawnServer(PORT, DATA);
    await waitHealthy(PORT);
    for (const p of [A.page, B.page, D.page, tv, host]) await expect(p.getByTestId('reconnecting')).toBeHidden({ timeout: 20_000 });
    await expect(A.page.getByTestId('buzzer')).toHaveCount(0);
    await B.page.getByTestId('buzzer').tap();
    await expect(D.page.getByTestId('ftl-phone')).toHaveAttribute('data-state', 'locked');
    await hostBtn(host, 'host-ftl-steal-correct').click();
    expect(await hostScore(host, B.name)).toBe(5);
    await show.close();
  } finally {
    kill9(server);
  }
});
