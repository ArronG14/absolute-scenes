import { useEffect, useState, type ReactNode } from 'react';
import type { NttHostView } from '../../../engine/games/nameThatTune/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { ActionBar, useAction } from '../../host/shared';
import { isPlaying } from '../../media/clips';
import { useServerNow, type ShowClient } from '../../net/client';
import { MediaReadiness } from '../music/Music';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

/**
 * Game 06A host: private answer always on top, four clip buttons, buzzer
 * and clue controls, then a one-screen judging card when someone buzzes
 * (Correct Song gates the artist/feature ticks; live total; Submit / Wrong).
 */
export function NttHost({ view, client, children, undo }: Props) {
  const g = view.game as NttHostView;
  const act = useAction(client);
  const now = useServerNow(client, 200);
  // Judging ticks for the current guess (reset for every new buzz). Submit sits in the sticky bar.
  const [ticks, setTicks] = useState<Ticks>({ song: false, artist: false, features: [] });
  const buzzSeq = g?.buzz?.seq ?? null;
  useEffect(() => setTicks({ song: false, artist: false, features: [] }), [buzzSeq, g?.index]);
  if (!g) return null;
  const game = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action: { index: g.index, ...action } });
  const name = (pid: string | null | undefined) => view.contestants.find((c) => c.id === pid)?.name ?? '—';
  const shell = (body: ReactNode, actions: ReactNode) => (
    <>
      <main className="host-main">
        {body}
        {children}
      </main>
      <ActionBar error={act.err}>
        {undo}
        {actions}
      </ActionBar>
    </>
  );

  if (g.complete) {
    return shell(
      <section className="card stack" data-testid="host-ntt-recap">
        <h2 className="display" style={{ margin: 0, fontSize: 28 }}>All {g.total} tracks played</h2>
        {g.recap.map((e) => (
          <div key={e.index} className="host-status">
            <span className="name">{e.index + 1}. {e.title}</span>
            <span className="answer">{e.pid ? `${name(e.pid)} +${e.total}` : '—'}</span>
          </div>
        ))}
      </section>,
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>ROUND COMPLETE ▶</button>,
    );
  }

  const t = g.track;
  const playing = isPlaying(g.playback, now);
  const answer = (
    <section className="ntt-answer" data-testid="host-ntt-answer">
      <div className="ntt-answer-top">
        <span className="display">Track {g.index + 1}/{g.total}</span>
        <span className="tag" data-testid="host-ntt-points" style={{ background: 'var(--sunflower)', color: 'var(--ink)' }}>Worth {g.points}</span>
      </div>
      <div className="ntt-title" data-testid="host-ntt-title">{t.title}</div>
      <div className="ntt-artist">{t.mainArtist}{t.features.length ? <span> feat. {t.features.join(', ')}</span> : null}</div>
    </section>
  );
  const media = <MediaReadiness items={view.media} gameId="name-that-tune" currentId={t.id} />;

  if (g.result) {
    const r = g.result;
    const last = g.index + 1 >= g.total;
    return shell(
      <>
        {answer}
        <section className="card stack" data-testid="host-ntt-result">
          <div className="display" style={{ fontSize: 26 }}>{r.kind === 'won' ? `${name(r.pid)} +${r.total}` : 'Unsolved — no points'}</div>
          {r.kind === 'won' && (
            <div style={{ fontSize: 15, fontWeight: 700 }}>
              Song {r.base}{r.artist ? ' · artist +2' : ''}{r.features.map((f) => ` · ${f} +2`).join('')}
            </div>
          )}
        </section>
      </>,
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-ntt-next" disabled={act.busy} onClick={() => game({ type: 'next' })}>{last ? 'End of Name That Tune ▶' : `Next song (${g.index + 2}/${g.total}) ▶`}</button>,
    );
  }

  if (g.buzz) {
    const b = g.buzz;
    const total = ticks.song ? b.points + (ticks.artist ? 2 : 0) + ticks.features.length * 2 : 0;
    return shell(
      <>
        {answer}
        <Judge g={g} name={name(b.pid)} colour={view.contestants.find((c) => c.id === b.pid)?.colour} ticks={ticks} setTicks={setTicks} />
        <Clips g={g} playing={playing} busy={act.busy} game={game} compact />
      </>,
      <div className="ntt-judge-buttons">
        <button className="spec-btn spec-btn-incorrect" data-testid="host-ntt-wrong" disabled={act.busy} onClick={() => game({ type: 'wrong', seq: b.seq })}>✗<span>Wrong · reopen</span></button>
        <button className="spec-btn spec-btn-correct" data-testid="host-ntt-submit" disabled={act.busy || !ticks.song} onClick={() => game({ type: 'submit', seq: b.seq, song: true, artist: ticks.artist, features: ticks.features })}>
          +{total}<span>{ticks.song ? 'Submit award' : 'Tick the song first'}</span>
        </button>
      </div>,
    );
  }

  return shell(
    <>
      {answer}
      {media}
      <Clips g={g} playing={playing} busy={act.busy} game={game} />
      <section className="card stack" style={{ padding: 12 }}>
        <div className="label">Clues (after the 5-second clip) — the song drops to 1 point</div>
        <div className="row" style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-small" style={{ flex: 1 }} data-testid="host-ntt-clue1" disabled={act.busy || !g.canClue1} onClick={() => game({ type: 'clue1' })}>{g.clue1 ? '✓ Clue 1 shown' : 'Reveal clue 1'}</button>
          <button className="btn btn-small" style={{ flex: 1 }} data-testid="host-ntt-clue2" disabled={act.busy || !g.canClue2} onClick={() => game({ type: 'clue2' })}>{g.clue2 ? '✓ Artist shown' : 'Reveal clue 2 (artist)'}</button>
        </div>
        <div style={{ fontSize: 14 }}><b>Clue 1:</b> {t.clue1}</div>
        <div style={{ fontSize: 14 }}><b>Clue 2:</b> {t.clue2}</div>
        <button className="btn btn-small btn-ghost" data-testid="host-ntt-unsolved" disabled={act.busy} onClick={() => game({ type: 'unsolved' })}>Nobody got it — reveal the answer (0 pts)</button>
      </section>
    </>,
    g.buzzOpen ? (
      <button className="btn btn-block btn-xl" data-testid="host-ntt-close" disabled={act.busy} onClick={() => game({ type: 'closeBuzzers' })}>🟢 Buzzers open — tap to close</button>
    ) : (
      <button className="btn btn-go btn-block btn-xl" data-testid="host-ntt-open" disabled={act.busy} onClick={() => game({ type: 'openBuzzers' })}>Open buzzers ▶</button>
    ),
  );
}

function Clips({ g, playing, busy, game, compact = false }: { g: NttHostView; playing: boolean; busy: boolean; game: (a: { type: string; [k: string]: unknown }) => void; compact?: boolean }) {
  return (
    <section className="card stack" style={{ padding: 12 }} data-testid="host-ntt-clips">
      <div className="label">
        {compact ? 'Clips (the guess keeps its value)' : `Clips · longest so far: ${g.maxRevealed ? `${g.maxRevealed}s` : 'none'}`}
        {playing && g.playback ? ` · ▶ playing ${g.playback.full ? `full clip (${Math.round(g.playback.seconds)}s)` : `${g.playback.seconds}s`}` : ''}
      </div>
      <div className="ntt-clips">
        {g.durations.map((d) => (
          <button key={d} className={`ntt-clip${g.maxRevealed >= d ? ' heard' : ''}${d < 1 ? ' ntt-clip-half' : ''}`} data-testid={`host-ntt-play-${d}`} disabled={busy} onClick={() => game({ type: 'play', seconds: d })}>
            <span className="display">{d}s</span>
            <small>{g.tierPoints[String(d)]} pts</small>
          </button>
        ))}
        {g.fullSeconds && (
          <button className={`ntt-clip ntt-clip-full${g.playback?.full && playing ? ' heard' : ''}`} data-testid="host-ntt-play-full" disabled={busy} onClick={() => game({ type: 'playFull' })} title="The whole recording — no new scoring tier">
            <span className="display">Full</span>
            <small>{Math.round(g.fullSeconds)}s · {g.tierPoints[String(Math.max(...g.durations))]} pts</small>
          </button>
        )}
      </div>
      {playing && <button className="btn btn-small btn-ghost" data-testid="host-ntt-stop" onClick={() => game({ type: 'stop' })}>■ Stop</button>}
    </section>
  );
}

type Ticks = { song: boolean; artist: boolean; features: string[] };

function Judge({ g, name, colour, ticks, setTicks }: { g: NttHostView; name: string; colour?: string; ticks: Ticks; setTicks: (t: Ticks) => void }) {
  const b = g.buzz!;
  const t = g.track;
  const { song, artist, features } = ticks;
  const col = colourById(colour);
  return (
    <section className="card stack" data-testid="host-ntt-judge" style={{ borderColor: col.hex, borderWidth: 5 }}>
      <div className="display" style={{ fontSize: 28, lineHeight: 1 }}>
        <span className="dot" style={{ background: col.hex, width: 16, height: 16 }} /> {name} is answering
      </div>
      <div style={{ fontWeight: 700, fontSize: 15 }}>Song worth {b.points} (fixed when they buzzed{b.afterClue ? ', after a clue' : ''})</div>
      <label className={`ntt-check big${song ? ' on' : ''}`} data-testid="host-ntt-song">
        <input type="checkbox" checked={song} onChange={(e) => setTicks(e.target.checked ? { ...ticks, song: true } : { song: false, artist: false, features: [] })} />
        <span>Correct song: <b>{t.title}</b></span><b>+{b.points}</b>
      </label>
      <label className={`ntt-check${artist ? ' on' : ''}${!song ? ' off' : ''}`} data-testid="host-ntt-artist">
        <input type="checkbox" disabled={!song} checked={artist} onChange={(e) => setTicks({ ...ticks, artist: e.target.checked })} />
        <span>Main artist: <b>{t.mainArtist}</b></span><b>+2</b>
      </label>
      {t.features.map((f, i) => (
        <label key={f} className={`ntt-check${features.includes(f) ? ' on' : ''}${!song ? ' off' : ''}`} data-testid={`host-ntt-feature-${i + 1}`}>
          <input type="checkbox" disabled={!song} checked={features.includes(f)} onChange={(e) => setTicks({ ...ticks, features: e.target.checked ? [...features, f] : features.filter((x) => x !== f) })} />
          <span>Feature {i + 1}: <b>{f}</b></span><b>+2</b>
        </label>
      ))}
      {!t.features.length && <div style={{ fontSize: 13 }}>No featured artists on this track.</div>}
    </section>
  );
}
