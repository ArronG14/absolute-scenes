import { describe, expect, it } from 'vitest';
import { lineupIndex } from '../../src/config/show';
import { harness, nttContent } from './helpers';
import { totals } from '../../src/engine/show';
import { validateNttContent } from '../../src/engine/games/nameThatTune/content';
import { availablePoints } from '../../src/engine/games/nameThatTune/engine';

const GAME_INDEX = lineupIndex('name-that-tune');

/** Most tests address tracks in id order (ntt-01 Flower in a Hurricane first); `show` uses the curated order. */
const idOrder = { ...nttContent, settings: { ...nttContent.settings, order: undefined } };
const SHOW_ORDER = nttContent.settings.order!;

function setup(order: 'ids' | 'show' = 'ids') {
  const h = harness({}, order === 'ids' ? { ntt: idOrder } : {});
  const [a, b, d] = h.startAt(GAME_INDEX);
  const g = () => h.hostGame();
  const tv = () => h.view({ role: 'tv' }).game;
  const pv = (id: string) => h.view({ role: 'player', contestantId: id }).game;
  const act = (type: string, extra: Record<string, unknown> = {}) => h.game({ type, index: g().index, ...extra });
  const play = (seconds: number) => act('play', { seconds });
  const buzz = (pid: string) => h.player(pid, { type: 'buzz', index: g().index });
  const seq = () => g().buzz.seq;
  const submit = (extra: Record<string, unknown> = {}) => act('submit', { seq: seq(), song: true, artist: false, features: [], ...extra });
  const undo = () => h.host({ type: 'show.undo', rev: h.view({ role: 'host' }).undo.rev });
  return { h, a, b, d, g, tv, pv, act, play, buzz, seq, submit, undo, score: () => totals(h.state) };
}

describe('Game 06A — content', () => {
  it('the final 23-track bank (ids = the owner\'s files 06a_01…23), credits and both clue stages', () => {
    expect(validateNttContent(nttContent)).toEqual([]);
    expect(nttContent.tracks.map((t) => t.title)).toEqual([
      'Flower in a Hurricane', 'Raindance', 'Man I Need', 'Rein Me In', 'WHERE IS MY HUSBAND!',
      'good girl', 'Stateside (Remix)', 'Go Girl', 'Folded', 'iloveitiloveitiloveit',
      'She Will', 'Burn', 'Apologize', 'Switch Lanes', 'Work It', 'I Know What You Want', 'BUTTERFLY EFFECT',
      'Kill Bill', "Hold On, We're Going Home", 'On the Low', 'Mask Off', 'Show Me', 'With You',
    ]);
    // The owner's folder has good girl at 06 and Stateside at 07 (earlier docs had them reversed).
    expect(nttContent.tracks[5]).toMatchObject({ id: 'ntt-06', title: 'good girl', mainArtist: 'kwn' });
    expect(nttContent.tracks[6]).toMatchObject({ id: 'ntt-07', title: 'Stateside (Remix)', mainArtist: 'PinkPantheress', features: ['Zara Larsson'] });
    // Joint leads / features: each a +2 credit; clue 2 reveals only the lead (or joint leads).
    expect(nttContent.tracks[15]).toMatchObject({ mainArtist: 'Busta Rhymes', features: ['Mariah Carey', 'Flipmode Squad'], clue2: 'ARTISTS: Busta Rhymes & Mariah Carey' });
    expect(nttContent.tracks[12]).toMatchObject({ mainArtist: 'Timbaland', features: ['OneRepublic'], clue2: 'ARTIST: Timbaland' });
    for (const t of nttContent.tracks) expect(t.clue1Source).toMatch(/^https:\/\//);
    expect(nttContent.tracks[0]).toMatchObject({ mainArtist: 'Justice', features: ['Tame Impala', 'SZA', 'King Gizzard & the Lizard Wizard'], clue2: 'ARTIST: Justice' });
    expect(nttContent.tracks[7]).toMatchObject({ mainArtist: 'Summer Walker', features: ['Latto', 'Doja Cat'], clue2: 'ARTISTS: Summer Walker, Latto & Doja Cat' });
    expect(nttContent.tracks[2].features).toEqual([]);
    expect(nttContent.tracks[3].clue1).toBe('This duet won Song of the Year at the 2026 BRIT Awards.');
    for (const t of nttContent.tracks) {
      expect(t.clue2.toLowerCase()).not.toContain(t.title.toLowerCase());
      expect(t.media).toMatchObject({ src: `${t.id}.m4a`, placeholder: false, startSeconds: 0 }); // Phase 3.1: the owner's real recordings
    }
  });

  it('tier table: 15/10/7/5/2 by longest clip (half-second tier, final pass), 1 after a clue', () => {
    const s = nttContent.settings;
    expect([0, 0.5, 1, 2, 3, 5].map((m) => availablePoints(s, m, false))).toEqual([15, 15, 10, 7, 5, 2]);
    expect(availablePoints(s, 5, true)).toBe(1);
  });
});

describe('Game 06A — clips and points', () => {
  it('longest clip sets the value; shorter replays never raise it; clip plays from the configured offset', () => {
    const { g, tv, pv, a, play } = setup();
    expect(tv()).toMatchObject({ points: 15, maxRevealed: 0, playback: null });
    play(1);
    expect(tv().points).toBe(10);
    expect(tv().playback).toMatchObject({ kind: 'play', src: 'ntt-01.m4a', from: 0, to: 1, seconds: 1 });
    play(3);
    expect(tv().points).toBe(5);
    play(1);
    play(2);
    expect(tv().points).toBe(5); // replaying shorter clips never increases it
    expect(g().maxRevealed).toBe(3);
    play(5);
    expect(tv().points).toBe(2);
    // Phones get timing only — never the media path.
    expect(JSON.stringify(pv(a))).not.toContain('ntt-01');
    expect(pv(a).playing).toMatchObject({ seconds: 5 });
  });

  it('rejects unknown clip lengths; each play is a new playback (no layering on the TV)', () => {
    const { g, act, play } = setup();
    expect(() => act('play', { seconds: 4 })).toThrow(/Unknown clip length/);
    play(2);
    const s1 = g().playback.seq;
    play(2);
    expect(g().playback.seq).toBe(s1 + 1);
    act('stop');
    expect(g().playback.kind).toBe('stop');
  });
});

describe('Game 06A — final pass: half-second tier and short excerpts', () => {
  it('0.5 s is worth 15; a longer clip lowers it; replaying 0.5 s never restores it; a buzz keeps its captured value', () => {
    const { a, b, g, tv, pv, play, buzz, seq, act, submit, score } = setup();
    play(0.5);
    expect(tv().playback).toMatchObject({ kind: 'play', from: 0, to: 0.5, seconds: 0.5 });
    expect(pv(a).playing).toMatchObject({ seconds: 0.5 });
    expect(g()).toMatchObject({ points: 15, buzzOpen: true }); // playing opens the buzzers, as before
    buzz(a);
    expect(g().buzz.points).toBe(15);
    act('wrong', { seq: seq() }); // wrong → zero, buzzers reopen at the same value
    play(1);
    expect(tv().points).toBe(10);
    play(0.5); // shorter replay
    expect(tv().points).toBe(10);
    expect(g().maxRevealed).toBe(1);
    buzz(b);
    submit({ artist: true });
    expect(score()).toMatchObject({ [a]: 0, [b]: 10 + 2 });
  });

  it('a clue still takes it to 1, even from the half-second tier', () => {
    const { a, g, play, buzz, act, submit, score } = setup();
    play(0.5);
    play(5);
    act('clue1');
    play(0.5);
    expect(g().points).toBe(1);
    buzz(a);
    submit();
    expect(score()[a]).toBe(1);
  });

  it('a recording shorter than the tier plays to its end; the tier pressed still sets the value', () => {
    const { g, act, play } = setup();
    while (g().track.id !== 'ntt-18') act('unsolved'), act('next'); // Kill Bill: a 3.13-second excerpt
    play(5);
    expect(g().playback.seconds).toBeCloseTo(3.13, 1);
    expect(g().playback.to - g().playback.from).toBeCloseTo(3.13, 1);
    expect(g().points).toBe(2);
    expect(g().fullSeconds).toBeNull();
    play(0.5);
    expect(g().playback.seconds).toBe(0.5);
  });
});

describe('Game 06A — buzzing and judging', () => {
  it('playing a clip opens the buzzers (producer, 9 Dec); first accepted buzz wins atomically and stops the music', () => {
    const { h, a, b, g, tv, act, play, buzz } = setup();
    expect(() => buzz(a)).toThrow(/closed/); // nothing played yet
    play(2);
    expect(g().buzzOpen).toBe(true);
    buzz(b);
    expect(() => buzz(a)).toThrow(/Someone else is answering/);
    expect(() => buzz(b)).toThrow(/Someone else is answering/);
    expect(tv().buzz).toMatchObject({ pid: b, points: 7, seq: 1 });
    expect(g().playback.kind).toBe('stop');
    expect(g().buzzOpen).toBe(false);
    expect(h.state.ledger).toHaveLength(0);
  });

  it('the value is captured at the accepted buzz: a later longer clip or clue cannot change it', () => {
    const { a, g, act, play, buzz, submit, score } = setup();
    play(1);
    act('openBuzzers');
    buzz(a);
    play(5); // host taps a longer clip while judging
    expect(g().points).toBe(2);
    expect(g().buzz.points).toBe(10);
    submit();
    expect(score()[a]).toBe(10);
  });

  it('wrong guesses score zero, nobody is eliminated, buzzers reopen at the same value', () => {
    const { h, a, b, g, tv, act, play, buzz, seq, submit, score } = setup();
    play(2);
    act('openBuzzers');
    buzz(a);
    act('wrong', { seq: seq() });
    expect(tv()).toMatchObject({ buzzOpen: true, buzz: null, points: 7, lastWrong: { pid: a } });
    expect(h.state.ledger).toHaveLength(0);
    buzz(a); // same contestant may guess again
    act('wrong', { seq: seq() });
    buzz(b);
    expect(() => act('wrong', { seq: 1 })).toThrow(/Stale action/);
    submit();
    expect(score()).toMatchObject({ [a]: 0, [b]: 7 });
  });

  it('song title is mandatory: no bonus-only submission', () => {
    const { a, g, act, play, buzz, seq } = setup();
    play(1);
    act('openBuzzers');
    buzz(a);
    expect(() => act('submit', { seq: seq(), song: false, artist: true, features: ['SZA'] })).toThrow(/Correct Song first/);
    expect(g().result).toBeNull();
  });

  it('artist +2 and +2 per credited feature, only real features; awarded once', () => {
    const { h, a, act, play, buzz, submit, score } = setup();
    play(1);
    act('openBuzzers');
    buzz(a);
    expect(() => submit({ artist: true, features: ['Drake'] })).toThrow(/Unknown featured artist/);
    expect(() => submit({ features: ['SZA', 'SZA'] })).toThrow(/Unknown featured artist/);
    submit({ artist: true, features: ['Tame Impala', 'SZA', 'King Gizzard & the Lizard Wizard'] });
    expect(score()[a]).toBe(10 + 2 + 6); // 18: one second + artist + three features
    expect(h.state.ledger).toHaveLength(1);
    expect(() => act('submit', { seq: 1, song: true, artist: false, features: [] })).toThrow(/Nobody is answering/);
  });

  it('a track without features can only earn title + artist', () => {
    const { a, g, act, play, buzz, submit, score } = setup();
    for (let i = 0; i < 2; i++) {
      play(1);
      act('openBuzzers');
      buzz(a);
      submit();
      act('next');
    }
    expect(g().track.title).toBe('Man I Need');
    play(1);
    act('openBuzzers');
    buzz(a);
    expect(() => submit({ features: ['Olivia Dean'] })).toThrow(/Unknown featured artist/);
    submit({ artist: true });
    expect(score()[a]).toBe(10 + 10 + 12);
  });
});

describe('Game 06A — clues', () => {
  it('clue 1 only after the 5-second clip; clue 2 only after clue 1; title drops to 1 and stays', () => {
    const { a, g, tv, pv, act, play, buzz, submit, score } = setup();
    play(3);
    expect(() => act('clue1')).toThrow(/5-second clip first/);
    expect(() => act('clue2')).toThrow(/clue 1 first/);
    expect(tv().clue1).toBeNull();
    expect(JSON.stringify(tv())).not.toContain('Grand Theft Auto');
    expect(JSON.stringify(pv(a))).not.toContain('Grand Theft Auto');
    play(5);
    expect(g().canClue1).toBe(true);
    act('clue1');
    expect(tv()).toMatchObject({ points: 1, clue1: 'This star-studded collaboration appeared in the launch trailer for Grand Theft Auto VI.', clue2: null });
    play(1);
    expect(tv().points).toBe(1); // never back up
    expect(JSON.stringify(tv())).not.toContain('ARTIST: Justice');
    act('clue2');
    expect(tv().clue2).toBe('ARTIST: Justice');
    expect(() => act('clue2')).toThrow(/already revealed/);
    // The title and features stay hidden after the artist reveal.
    expect(JSON.stringify(tv())).not.toContain('Flower in a Hurricane');
    expect(JSON.stringify(pv(a))).not.toContain('Flower in a Hurricane');
    expect(JSON.stringify(tv())).not.toContain('Tame Impala');
    act('openBuzzers');
    buzz(a);
    expect(g().buzz).toMatchObject({ points: 1, afterClue: true });
    // Seeing the artist on TV doesn't credit the bonus: the host must mark it.
    submit();
    expect(score()[a]).toBe(1);
    expect(tv().result).toMatchObject({ base: 1, artist: false, features: [], total: 1 });
    expect(tv().answer).toMatchObject({ title: 'Flower in a Hurricane', mainArtist: 'Justice' });
  });

  it('after clues, full artist/feature bonuses remain available', () => {
    const { a, act, play, buzz, submit, score } = setup();
    play(5);
    act('clue1');
    act('openBuzzers');
    buzz(a);
    submit({ artist: true, features: ['SZA'] });
    expect(score()[a]).toBe(1 + 2 + 2);
  });
});

describe('Game 06A — progression, undo, privacy', () => {
  it('answer never reaches TV/phones before resolution; host sees it all along', () => {
    const { a, g, tv, pv } = setup();
    expect(g().track).toMatchObject({ title: 'Flower in a Hurricane', mainArtist: 'Justice' });
    for (const v of [tv(), pv(a)]) {
      const j = JSON.stringify(v);
      expect(j).not.toContain('Flower in a Hurricane');
      expect(j).not.toContain('Justice');
      expect(v.answer).toBeNull();
    }
  });

  it('undo a submitted award: points removed, same guess back for judging, no double credit', () => {
    const { h, a, g, act, play, buzz, submit, undo, score } = setup();
    play(2);
    act('openBuzzers');
    buzz(a);
    submit({ artist: true });
    expect(score()[a]).toBe(9);
    undo();
    expect(score()[a]).toBe(0);
    expect(g().buzz).toMatchObject({ pid: a, points: 7 });
    submit();
    expect(score()[a]).toBe(7);
    expect(h.state.ledger.filter((e) => e.gameId === 'name-that-tune')).toHaveLength(1);
  });

  it('undo an accidental "wrong": the guess is restored', () => {
    const { a, g, act, play, buzz, seq, undo } = setup();
    play(1);
    act('openBuzzers');
    buzz(a);
    act('wrong', { seq: seq() });
    undo();
    expect(g().buzz).toMatchObject({ pid: a });
    expect(g().buzzOpen).toBe(false);
  });

  it('host-only progression through all 23 tracks in the curated order; unsolved reveals with no points; then complete', () => {
    const { h, a, g, tv, act, play, buzz, submit } = setup('show');
    expect(() => act('next')).toThrow(/Resolve this track first/);
    expect(tv().total).toBe(23);
    for (let i = 0; i < 23; i++) {
      expect(g().track.id).toBe(SHOW_ORDER[i]);
      expect(tv().number).toBe(i);
      if (i === 22) {
        play(5);
        act('unsolved');
        expect(tv().result).toMatchObject({ kind: 'unsolved', total: 0 });
        expect(tv().answer.title).toBe('I Know What You Want');
      } else {
        play(1);
        act('openBuzzers');
        buzz(a);
        submit();
      }
      h.advance(30_000);
      expect(g().result).not.toBeNull(); // waits for the host
      act('next');
    }
    expect(tv().complete).toBe(true);
    expect(tv().recap).toHaveLength(23);
    expect(totals(h.state)[a]).toBe(22 * 10);
    h.host({ type: 'show.finishGame' });
    h.host({ type: 'show.revealRound' });
    expect(h.state.phase).toBe('roundEnd'); // round-winner celebration first
    h.host({ type: 'show.endRound' });
    expect(h.state).toMatchObject({ phase: 'transition', gameIndex: lineupIndex('perfect-timing') });
  });

  it('state survives a JSON round-trip (restart) with a pending guess and its captured value', () => {
    const { h, a, g, act, play, buzz, submit } = setup();
    play(2);
    act('openBuzzers');
    buzz(a);
    h.state = JSON.parse(JSON.stringify(h.state));
    expect(g().buzz).toMatchObject({ pid: a, points: 7 });
    submit();
    expect(totals(h.state)[a]).toBe(7);
  });
});

describe('Game 06A — Phase 3.1 real media: full clip', () => {
  it('full-clip playback only when the recording is longer than 5 s, capped at 20 s, never a new tier; clue still means 1', async () => {
    const { fullClipSeconds } = await import('../../src/engine/games/nameThatTune/content');
    const base = { id: 'x', title: 't', mainArtist: 'a', features: [], clue1: '', clue1Source: '', clue2: '' };
    const d = [1, 2, 3, 5];
    expect(fullClipSeconds({ ...base, media: { src: 'a.m4a', startSeconds: 0, durationSeconds: 5.0, placeholder: false } }, d)).toBeNull();
    expect(fullClipSeconds({ ...base, media: { src: 'a.m4a', startSeconds: 0, durationSeconds: 4.57, placeholder: false } }, d)).toBeNull();
    expect(fullClipSeconds({ ...base, media: { src: 'a.m4a', startSeconds: 0, durationSeconds: 12.49, placeholder: false } }, d)).toBe(12.49);
    expect(fullClipSeconds({ ...base, media: { src: 'a.m4a', startSeconds: 0, durationSeconds: 31, placeholder: false } }, d)).toBe(20);
    expect(fullClipSeconds({ ...base, media: { src: 'a.wav', startSeconds: 0, durationSeconds: 31, placeholder: true } }, d)).toBeNull();
  });

  it('the final mapping: 23 real files (ntt-NN ← 06a_NN), start at 0, durations recorded; curated order covers each once', async () => {
    const real = (await import('../../content/games/06a-name-that-tune.json')).default as { settings: { order: string[] }; tracks: { id: string; title: string; mainArtist: string; features: string[]; media: { src: string; startSeconds: number; durationSeconds?: number; placeholder: boolean } }[] };
    expect(real.tracks.map((t) => `${t.id}:${t.media.src}`)).toEqual(Array.from({ length: 23 }, (_, i) => `ntt-${String(i + 1).padStart(2, '0')}:ntt-${String(i + 1).padStart(2, '0')}.m4a`));
    for (const t of real.tracks) expect(t.media).toMatchObject({ startSeconds: 0, placeholder: false });
    for (const t of real.tracks) expect(t.media.durationSeconds).toBeGreaterThan(3);
    expect([...real.settings.order].sort()).toEqual(real.tracks.map((t) => t.id));
    // No artist twice in a row (by lead or credit) — e.g. the two Chris Brown songs are apart.
    const by = (id: string) => { const t = real.tracks.find((x) => x.id === id)!; return [t.mainArtist, ...t.features]; };
    for (let i = 1; i < real.settings.order.length; i++) {
      const prev = by(real.settings.order[i - 1]);
      expect(by(real.settings.order[i]).filter((x) => prev.includes(x))).toEqual([]);
    }
  });
});

describe('Game 06A — Phase 3.1 full clip in play', () => {
  it('Flower in a Hurricane (14.16 s) offers the full clip worth the 5-second value; Raindance (4.57 s) does not; a clue still makes it 1; a buzz stops it', () => {
    const x = setup();
    expect(x.g().fullSeconds).toBeCloseTo(14.16, 1);
    x.act('playFull');
    expect(x.g().playback).toMatchObject({ kind: 'play', full: true, from: 0 });
    expect(x.g().playback.seconds).toBeCloseTo(14.16, 1);
    expect(x.g().points).toBe(2);
    expect(x.pv(x.a).playing).toMatchObject({ full: true });
    expect(JSON.stringify(x.pv(x.a))).not.toContain('.m4a'); // phones never get media paths
    x.act('openBuzzers');
    x.buzz(x.a);
    expect(x.g().playback.kind).toBe('stop'); // an accepted buzz stops playback at once
    x.act('wrong', { seq: x.seq() });
    x.act('playFull'); // reopen and replay
    x.act('clue1');
    expect(x.g().points).toBe(1);
    x.act('playFull');
    expect(x.g().points).toBe(1); // never restored by more playback
    x.buzz(x.b);
    x.submit({ artist: true });
    expect(x.score()[x.b]).toBe(1 + 2);
    x.act('next');
    expect(x.g().fullSeconds).toBeNull(); // Raindance is shorter than five seconds
    expect(() => x.act('playFull')).toThrow(/no longer than/);
  });
});
