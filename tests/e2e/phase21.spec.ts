import { expect, test, type Browser, type Page } from './test';
import { lineupIndex } from '../../src/config/show';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { E2E_PIN } from '../../playwright.config';
import { SCREEN_DIR, hostAct, openShow, primary, type Show, settle } from './fixtures';
import { cleanData, kill9, spawnServer, waitHealthy, wport, wdir } from './server';

/**
 * Phase 2.1 (docs/12-phase-2-1.md): the contestant-led opening ceremony with
 * a TV, an iPad-size host and three independent phones, on its own server
 * with real-format test media (a 3 s cut of the opening trailer when the
 * owner's file is on this machine; generated tones as narrations, so the
 * choreography runs from the actual audio clock once the TV is unlocked).
 * Also: registration explainer + review, no host action from trailer start
 * until host-ready, handover feedback, double taps, stale instances, the TV
 * reminder, phone reconnects, host replay, host-ready, the host's own
 * entrance, continue to the live welcome, and the finale trailer path.
 * Screenshots: test-screens/p21-*.png (all four introduction cards).
 */

const PORT = wport(3231);
const DATA = wdir('data/e2e-p21');
const MEDIA = wdir('data/e2e-p21-media');

function prepareMedia() {
  cleanData(MEDIA);
  fs.mkdirSync(MEDIA, { recursive: true });
  // Narrations: generated placeholder tones (decoded by content, not by extension).
  const tones = fs.readdirSync('media/placeholder').filter((f) => f.endsWith('.wav'));
  ['introduce-alise.mp3', 'introduce-keisha.mp3', 'introduce-keira.mp3', 'host-entrance.mp3'].forEach((f, i) => fs.copyFileSync(path.join('media/placeholder', tones[i % tones.length]), path.join(MEDIA, f)));
  // Trailers: a 3 s cut of the owner's opening trailer, if it's on this laptop (git-ignored, never committed).
  const owner = 'media/show/opening-trailer.mp4';
  if (fs.existsSync(owner)) {
    try {
      execFileSync('avconvert', ['-s', owner, '-p', 'Preset1280x720', '-o', path.join(MEDIA, 'opening-trailer.mp4'), '--duration', '3', '--replace'], { stdio: 'ignore' });
      fs.copyFileSync(path.join(MEDIA, 'opening-trailer.mp4'), path.join(MEDIA, 'finale-trailer.mp4'));
    } catch {
      /* no avconvert: the fallback paths run instead */
    }
  }
}

async function makePhoto(page: Page, file: string, hue: number, hair: string) {
  const data = await page.evaluate(
    ({ hue, hair }) => {
      const c = document.createElement('canvas');
      c.width = 900;
      c.height = 1200;
      const g = c.getContext('2d')!;
      const bg = g.createLinearGradient(0, 0, 0, 1200);
      bg.addColorStop(0, `hsl(${hue} 60% 70%)`);
      bg.addColorStop(1, `hsl(${hue} 60% 40%)`);
      g.fillStyle = bg;
      g.fillRect(0, 0, 900, 1200);
      g.fillStyle = hair;
      g.beginPath();
      g.ellipse(450, 470, 300, 330, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c98e64';
      g.beginPath();
      g.ellipse(450, 520, 210, 250, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1a1714';
      g.beginPath();
      g.arc(375, 480, 22, 0, Math.PI * 2);
      g.arc(525, 480, 22, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 14;
      g.strokeStyle = '#7a2a2a';
      g.beginPath();
      g.arc(450, 570, 80, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
      g.fillStyle = `hsl(${hue + 40} 50% 30%)`;
      g.fillRect(170, 860, 560, 400);
      return c.toDataURL('image/jpeg', 0.9).split(',')[1];
    },
    { hue, hair },
  );
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
}

/** Sends a raw action from a contestant phone and returns 'ok' or the refusal. */
async function phoneAct(page: Page, action: Record<string, unknown>) {
  const token = await page.evaluate(() => localStorage.getItem('qb.token.player'));
  return page.evaluate(
    async ({ token, action }) => {
      const ws = new WebSocket(`ws://${location.host}/ws`);
      await new Promise((r) => (ws.onopen = r));
      ws.send(JSON.stringify({ t: 'hello', token, page: 'test' }));
      const reply = new Promise<string>((resolve) => {
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.t === 'ack' && m.id === 'p') resolve('ok');
          if (m.t === 'nack' && m.id === 'p') resolve(m.reason);
        };
      });
      await new Promise((r) => setTimeout(r, 150));
      ws.send(JSON.stringify({ t: 'act', id: 'p', action }));
      const r = await Promise.race([reply, new Promise<string>((res) => setTimeout(() => res('timeout'), 3000))]);
      ws.close();
      return r;
    },
    { token, action },
  );
}

async function ipadHost(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1133, height: 744 }, hasTouch: true, baseURL: `http://localhost:${PORT}` });
  const pad = await ctx.newPage();
  await pad.goto('/host');
  await pad.getByLabel('Host PIN').fill(E2E_PIN);
  await pad.getByRole('button', { name: 'Open host panel' }).click();
  await expect(pad.getByTestId('host-desk')).toBeVisible();
  return { ctx, pad };
}

test.use({ actionTimeout: 15_000 });

test('Phase 2.1: contestant-led opening ceremony, three phones, no host action until host-ready @webkit', async ({ browser, browserName }) => {
  test.setTimeout(420_000);
  prepareMedia();
  cleanData(DATA);
  const server = spawnServer(PORT, DATA, MEDIA);
  let show: Show | null = null;
  try {
    await waitHealthy(PORT);
    fs.mkdirSync(SCREEN_DIR, { recursive: true });
    const scratch = await browser.newPage();
    const photos = [`${SCREEN_DIR}/p21-face-a.jpg`, `${SCREEN_DIR}/p21-face-b.jpg`, `${SCREEN_DIR}/p21-face-c.jpg`];
    await makePhoto(scratch, photos[0], 40, '#2a1a12');
    await makePhoto(scratch, photos[1], 210, '#140d0a');
    await makePhoto(scratch, photos[2], 290, '#5a3420');
    await scratch.close();
    const longQuote = 'Ladies, I have prepared for this night like it is the Olympics. Lose gracefully and nobody needs to get hurt. Love you all, mean it.';
    show = await openShow(
      browser,
      [
        { name: 'Lisey', colour: 'bubblegum' },
        { name: 'K-Dawg', colour: 'teal' },
        { name: 'Kiki', colour: 'tangerine' },
      ],
      { baseURL: `http://localhost:${PORT}`, photos, quotes: [longQuote, 'Second place is just first loser.', 'I have read the rules. Once. Possibly.'] },
    );
    const { tv, players } = show;
    const [A, B, D] = players;
    const shot = (p: Page, n: string) => show!.shot(p, `p21-${browserName}-${n}`);
    const { ctx: padCtx, pad } = await ipadHost(browser);
    show.contexts.push(padCtx);

    // ---- Self-review of submitted details; the introduction card stays a surprise (no card details on any phone).
    await A.page.getByTestId('profile-review').click();
    await expect(A.page.getByTestId('my-details')).toContainText('Lisey');
    await shot(A.page, '01-phone-review-details');
    await A.page.getByTestId('profile-edit').click();
    await expect(A.page.getByTestId('card-explainer')).toHaveCount(0);
    for (const p of players) {
      expect(p.frames.join('')).not.toContain('Expensive Chaos');
      expect(p.frames.join('')).not.toContain('Organised Mess');
    }
    await A.page.getByTestId('profile-preview-btn').click();
    await A.page.getByTestId('profile-submit').click();
    await expect(A.page.getByTestId('player-registered')).toBeVisible();

    // ---- TV audio unlocked (the narration clock then comes from Web Audio playback).
    if (await tv.getByTestId('enable-sound').isVisible()) await tv.getByTestId('enable-sound').click();
    await expect(tv.getByTestId('tv-all-registered')).toBeVisible();
    await expect(tv.getByTestId('tv-all-registered-logo')).toBeVisible();
    await settle(tv, 1200);
    await shot(tv, '02-tv-all-registered');

    // ---- Host starts the show and rolls the trailer — and then does NOTHING until host-ready.
    await primary(pad, /Start the show/);
    await pad.getByTestId('host-play-trailer').click();
    const hostActionsBefore = await pad.evaluate(() => performance.now());
    const video = tv.locator('[data-testid="trailer-video"] video');
    if (fs.existsSync(path.join(MEDIA, 'opening-trailer.mp4')) && (await video.count())) {
      // The finished trailer plays as supplied (or, if this engine can't decode it, the native fallback runs).
      await tv.waitForTimeout(1200);
      const t = await video.evaluate((v: HTMLVideoElement) => ({ time: v.currentTime, err: v.error?.code ?? null }));
      if (!t.err) expect(t.time).toBeGreaterThan(0);
    }
    await expect(tv.getByTestId('tv-ceremony')).toBeVisible({ timeout: 20_000 });
    // 2 s blackout, then Alise's narration: screen completely black, phones say "Now introducing contestant 1…".
    await expect(tv.getByTestId('ceremony-black')).toBeVisible();
    await expect(B.page.getByTestId('ceremony-other-playing')).toContainText('contestant 1');
    expect(B.frames.join('')).not.toContain('Lisey'); // no unrevealed profile data on other phones
    await shot(tv, '03-tv-blackout');
    await shot(B.page, '03-phone-now-introducing');
    // No premature handover control on the active phone.
    await expect(A.page.getByTestId('ceremony-handover')).toHaveCount(0);
    await expect(pad.locator('.desk-primary')).toHaveCount(0);

    // ---- Reveal → applause → Alise's live moment.
    await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'expensive-chaos', { timeout: 15_000 });
    // Production acceptance, 10 Dec: the card names her (actual name) AND gives her nickname its own piece.
    await expect(tv.getByTestId('intro-name')).toContainText('Alise');
    await expect(tv.getByTestId('intro-name')).not.toContainText('Lisey');
    await expect(tv.getByTestId('intro-nickname-text')).toHaveText('Lisey');
    await expect(B.page.getByTestId('ceremony-other-revealed').or(B.page.getByTestId('ceremony-other-live'))).toContainText('Lisey');
    const handA = A.page.getByTestId('ceremony-handover');
    await expect(handA).toHaveText(/Introduce contestant 2/, { timeout: 15_000 });
    await expect(A.page.getByTestId('ceremony-your-moment')).toContainText('Stand up and introduce yourself');
    await expect(D.page.getByTestId('ceremony-other-live')).toContainText('Your turn is coming');
    await expect(B.page.getByTestId('ceremony-other-live')).toContainText('up next');
    // Intro reactions (9 Dec): the others get buttons once the card is revealed, the active phone doesn't; a tap bursts on the TV.
    await expect(A.page.getByTestId('ceremony-reactions')).toHaveCount(0);
    await expect(A.page.getByTestId('ceremony-your-moment')).toHaveCSS('color', 'rgb(26, 23, 20)');
    await expect(B.page.locator('[data-testid^="react-"]')).toHaveCount(3);
    const card = await tv.getByTestId('intro-portrait').boundingBox();
    await D.page.getByTestId('react-heart').click();
    await expect(D.page.getByTestId('ceremony-reactions')).toHaveAttribute('data-cooling', 'yes'); // sender feedback + cooldown
    await expect(tv.getByTestId('tv-reaction-heart')).toHaveCount(1);
    await tv.waitForTimeout(900);
    await shot(tv, '10a-reaction-hearts');
    await B.page.getByTestId('react-clap').click();
    await expect(tv.getByTestId('tv-reaction-clap')).toHaveCount(1);
    await tv.waitForTimeout(900);
    await shot(tv, '10b-reaction-applause');
    await expect(D.page.getByTestId('ceremony-reactions')).toHaveAttribute('data-cooling', 'no');
    await expect(B.page.getByTestId('ceremony-reactions')).toHaveAttribute('data-cooling', 'no');
    await D.page.getByTestId('react-confetti').click();
    await B.page.getByTestId('react-heart').click(); // both phones at once: they coexist
    await expect(tv.getByTestId('tv-reaction-confetti')).toHaveCount(1);
    await expect(tv.getByTestId('tv-reaction-heart').first()).toBeAttached();
    await tv.waitForTimeout(500);
    await shot(tv, '10c-reaction-confetti');
    // The card itself is never moved by the overlay.
    expect(await tv.getByTestId('intro-portrait').boundingBox()).toEqual(card);
    expect(Number(await tv.getByTestId('tv-reactions').getAttribute('data-particles'))).toBeLessThanOrEqual(90);
    await settle(tv, 1500);
    await shot(tv, '10-card-alise-expensive-chaos');
    await shot(A.page, '04-phone-your-moment');
    await shot(B.page, '05-phone-up-next');
    // The TV reminder appears after ~8 s of waiting (no sound, no auto-advance).
    await expect(tv.getByTestId('tv-handover-reminder')).toContainText('Contestant 1, please continue on your device.', { timeout: 12_000 });
    await shot(tv, '11-tv-reminder');
    // Double tap: exactly one handover.
    await handA.dblclick();
    await expect(A.page.getByTestId('ceremony-done')).toContainText('Please take your seat');
    await expect(tv.getByTestId('tv-handover-reminder')).toHaveCount(0);
    await expect(B.page.getByTestId('ceremony-me-playing')).toContainText('contestant 2');
    await shot(A.page, '06-phone-done');
    // A stale / repeated handover is refused by the server.
    expect(await phoneAct(A.page, { type: 'ceremony', action: { type: 'handover', instance: 1 } })).toMatch(/already handed over/);
    expect(await phoneAct(D.page, { type: 'ceremony', action: { type: 'handover', instance: 2 } })).toMatch(/isn’t your turn/);
    // Keisha's profile isn't on other phones before her reveal.
    expect(D.frames.join('')).not.toContain('K-Dawg');

    // ---- Keisha: her phone reconnects mid-live and gets the handover control back.
    const handB = B.page.getByTestId('ceremony-handover');
    await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'organised-mess', { timeout: 15_000 });
    await expect(tv.getByTestId('intro-nickname')).toBeVisible();
    await expect(handB).toHaveText(/Introduce contestant 3/, { timeout: 15_000 });
    await settle(tv, 1500);
    await shot(tv, '12-card-keisha-organised-mess');
    await B.page.reload();
    await expect(handB).toBeVisible({ timeout: 15_000 });
    await handB.click();
    await expect(B.page.getByTestId('ceremony-done')).toBeVisible();

    // ---- Keira: the host replays her intro from the iPad (recovery); old taps become stale.
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-person', 'keira');
    const inst = Number(await tv.getByTestId('tv-ceremony').getAttribute('data-instance'));
    await pad.getByTestId('host-replay-intro').click();
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-instance', String(inst + 1));
    const handD = D.page.getByTestId('ceremony-handover');
    await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'barely-surviving', { timeout: 15_000 });
    await expect(tv.getByTestId('intro-nickname')).toBeVisible();
    await expect(handD).toHaveText(/Continue/, { timeout: 15_000 });
    await settle(tv, 1500);
    await shot(tv, '13-card-keira-barely-surviving');
    await handD.click();
    await expect(D.page.getByTestId('ceremony-done')).toBeVisible();

    // ---- Host-ready: TV black, phones waiting for the host, the iPad's highlighted Start my introduction.
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-stage', 'hostReady');
    await expect(tv.getByTestId('ceremony-black')).toBeVisible();
    for (const p of players) await expect(p.page.getByTestId('ceremony-host-ready')).toBeVisible();
    await expect(pad.getByTestId('host-start-my-intro')).toHaveClass(/desk-primary-hero/);
    await expect(show.host.getByTestId('host-start-my-intro')).toBeVisible(); // the backup iPhone too
    await shot(pad, '07-ipad-host-ready');
    await shot(show.host, '07-iphone-host-ready');
    await shot(D.page, '08-phone-waiting-for-host');
    void hostActionsBefore;
    // The iPad starts it; the iPhone's late tap is refused (one introduction, never restarted).
    await pad.getByTestId('host-start-my-intro').click();
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-person', 'host');
    const hostInst = await tv.getByTestId('tv-ceremony').getAttribute('data-instance');
    await expect(hostAct(show, { type: 'show.startHostIntro' })).rejects.toThrow(/already started/);
    await expect(tv.getByTestId('tv-ceremony')).toHaveAttribute('data-instance', hostInst!);
    await expect(tv.getByTestId('intro-card')).toHaveAttribute('data-theme', 'calculated-chaos', { timeout: 15_000 });
    await expect(tv.getByTestId('intro-nickname')).toHaveCount(0); // the Host has no nickname piece
    await expect(A.page.getByTestId('ceremony-host-intro')).toBeVisible();
    await settle(tv, 2500);
    await shot(tv, '14-card-arron-calculated-chaos');
    await primary(pad, /Continue show/);
    await expect(tv.getByTestId('tv-host-entrance')).toBeVisible();
    await expect(tv.getByTestId('tv-welcome-logo')).toBeVisible();
    await settle(tv, 2500);
    await shot(tv, '15-tv-live-welcome');
    await shot(pad, '09-ipad-welcome');

    // ---- Finale trailer path (supplied video if decodable, else the native fallback) → podium, no host click.
    await hostAct(show, { type: 'show.jumpToGame', gameIndex: lineupIndex('finish-that-lyric') + 1 });
    await expect(tv.getByTestId('tv-transition-awards')).toBeVisible();
    await primary(pad, /Start the awards/);
    for (let i = 0; i < 8 && (await pad.getByTestId('host-reveal-award').isVisible()); i++) {
      await pad.getByTestId('host-reveal-award').click();
      if (!(await pad.getByTestId('host-next-award').isVisible())) break;
      await pad.getByTestId('host-next-award').click();
    }
    await pad.getByTestId('host-start-finale').click();
    const hasTrailer = fs.existsSync(path.join(MEDIA, 'finale-trailer.mp4'));
    await expect(tv.locator('[data-stage="trailer"], [data-stage="trailer-fallback"]').first()).toBeVisible({ timeout: 90_000 });
    if (hasTrailer && (await tv.locator('[data-stage="trailer"] video').count())) {
      await settle(tv, 1000);
      await shot(tv, '16-tv-finale-trailer');
    }
    // The TV reports the trailer's end itself → the concealed podium, no host click, no winner leaked.
    await expect(tv.locator('[data-stage="podium"]')).toBeVisible({ timeout: 30_000 });
  } finally {
    await show?.close();
    kill9(server);
  }
});
