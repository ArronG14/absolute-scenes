import type { ReactNode } from 'react';
import type { FtlHostView } from '../../../engine/games/finishThatLyric/engine';
import { colourById } from '../../../shared/palette';
import type { HostView } from '../../../shared/types';
import { ActionBar, useAction } from '../../host/shared';
import { isPlaying } from '../../media/clips';
import { useServerNow, type ShowClient } from '../../net/client';
import { MediaReadiness } from '../music/Music';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

/**
 * Game 06B host: the expected next line is pinned on top for the whole
 * challenge. Only the actions valid for the current stage are shown:
 * play/replay → Correct / Incorrect (open floor) → Open steal buzzers →
 * judge the stealer → final chance → Reveal lyrics + play continuation → Next.
 */
export function FtlHost({ view, client, children, undo }: Props) {
  const g = view.game as FtlHostView;
  const act = useAction(client);
  const now = useServerNow(client, 200);
  if (!g) return null;
  const game = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action: { index: g.index, ...action } });
  const name = (pid: string | null | undefined) => view.contestants.find((c) => c.id === pid)?.name ?? '—';
  const dot = (pid: string | null | undefined) => <span className="dot" style={{ background: colourById(view.contestants.find((c) => c.id === pid)?.colour).hex }} />;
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
      <section className="card stack" data-testid="host-ftl-recap">
        <h2 className="display" style={{ margin: 0, fontSize: 28 }}>All nine lyrics done</h2>
        {g.recap.map((e) => (
          <div key={e.index} className="host-status">
            <span className="name">{e.index + 1}. {name(e.pid)}’s song</span>
            <span className="answer">{e.winner ? `${name(e.winner)} +5${e.how === 'original' ? '' : ' (steal)'}` : 'nobody'}</span>
          </div>
        ))}
      </section>,
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => act.run({ type: 'show.finishGame' })}>ROUND COMPLETE ▶</button>,
    );
  }

  const c = g.challenge;
  const playing = isPlaying(g.playback, now);
  const top = (
    <>
      <section className="ntt-answer" data-testid="host-ftl-head">
        <div className="ntt-answer-top">
          <span className="display">Song {g.index + 1}/{g.total} · Round {g.cycle}</span>
          <span className="tag" style={{ background: 'var(--sunflower)', color: 'var(--ink)' }}>{dot(g.pid)} {name(g.pid)}</span>
        </div>
        <div className="ntt-artist" style={{ marginTop: 6 }}>{c.title} — {c.artist} <span style={{ fontSize: 12 }}>({c.id} · cue {c.cueStartSeconds}–{c.cuePauseSeconds}s · reveal to {c.revealEndSeconds}s)</span></div>
      </section>
      <div className="ftl-heard">Last line heard: “{c.precedingLineReminder}”</div>
      <div className="ftl-line" data-testid="host-ftl-answer">Next line: {c.expectedNextLine}</div>
    </>
  );
  const replay = (
    <button className="btn btn-small" data-testid="host-ftl-play" disabled={act.busy} onClick={() => game({ type: 'playCue' })}>
      {playing && g.playback?.part === 'cue' ? '▶ Playing… (replay)' : g.cueAt ? '↻ Replay clip' : '▶ Play clip'}
    </button>
  );

  switch (g.stage) {
    case 'turn':
      return shell(
        <>
          {top}
          <MediaReadiness items={view.media} gameId="finish-that-lyric" currentId={c.id} />
          <section className="card stack" style={{ padding: 12 }}>
            <div className="label">{g.cueAt ? (playing ? 'Clip playing — it stops itself at the cut' : `Waiting for ${name(g.pid)}…`) : `${name(g.pid)}’s turn — play the clip when ready`}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {replay}
              {playing && <button className="btn btn-small btn-ghost" onClick={() => game({ type: 'stop' })}>■ Stop</button>}
            </div>
          </section>
        </>,
        g.cueAt ? (
          <div className="ftl-pair">
            <button className="spec-btn spec-btn-incorrect" data-testid="host-ftl-wrong" disabled={act.busy} onClick={() => game({ type: 'originalWrong' })}>✗<span>Wrong · open floor</span></button>
            <button className="spec-btn spec-btn-correct" data-testid="host-ftl-correct" disabled={act.busy} onClick={() => game({ type: 'originalCorrect' })}>✓<span>Correct +{g.points}</span></button>
          </div>
        ) : (
          <button className="btn btn-go btn-block btn-xl" data-testid="host-ftl-play-big" disabled={act.busy} onClick={() => game({ type: 'playCue' })}>▶ Play {name(g.pid)}’s clip</button>
        ),
      );

    case 'floor':
      return shell(
        <>
          {top}
          <section className="card stack" style={{ padding: 12 }}>
            <div className="label">The floor is open — {name(g.pid)} is out for this song</div>
            <div>Let the trapdoor land and do your bit, then open the buzzers for {g.stealers.map(name).join(' and ')}.</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {replay}
              <button className="btn btn-small btn-ghost" data-testid="host-ftl-nowinner" disabled={act.busy} onClick={() => game({ type: 'noWinner' })}>End — no winner</button>
            </div>
          </section>
        </>,
        <button className="btn btn-go btn-block btn-xl" data-testid="host-ftl-open-steal" disabled={act.busy} onClick={() => game({ type: 'openSteal' })}>Open steal buzzers ▶</button>,
      );

    case 'steal':
      return shell(
        <>
          {top}
          <section className="card stack" style={{ padding: 12 }} data-testid="host-ftl-steal">
            {g.stealBuzz ? (
              <div className="display" style={{ fontSize: 26 }}>{dot(g.stealBuzz.pid)} {name(g.stealBuzz.pid)} is stealing</div>
            ) : (
              <>
                <div className="label">Steal buzzers open for {g.stealers.map(name).join(' and ')}</div>
                <button className="btn btn-small btn-ghost" data-testid="host-ftl-nowinner" disabled={act.busy} onClick={() => game({ type: 'noWinner' })}>Nobody buzzes — end with no winner</button>
              </>
            )}
          </section>
        </>,
        g.stealBuzz ? (
          <div className="ftl-pair">
            <button className="spec-btn spec-btn-incorrect" data-testid="host-ftl-steal-wrong" disabled={act.busy} onClick={() => game({ type: 'stealWrong', pid: g.stealBuzz!.pid })}>✗<span>Wrong</span></button>
            <button className="spec-btn spec-btn-correct" data-testid="host-ftl-steal-correct" disabled={act.busy} onClick={() => game({ type: 'stealCorrect', pid: g.stealBuzz!.pid })}>✓<span>Steal +{g.points}</span></button>
          </div>
        ) : null,
      );

    case 'final':
      return shell(
        <>
          {top}
          <section className="card stack" style={{ padding: 12 }} data-testid="host-ftl-final">
            <div className="display" style={{ fontSize: 26 }}>Final chance: {dot(g.finalPid)} {name(g.finalPid)}</div>
            <div>Invite them to sing or say it — no buzzer. {name(g.failedStealer)} and {name(g.pid)} are out.</div>
          </section>
        </>,
        <>
          <div className="ftl-pair">
            <button className="spec-btn spec-btn-incorrect" data-testid="host-ftl-final-wrong" disabled={act.busy} onClick={() => game({ type: 'finalWrong' })}>✗<span>Wrong</span></button>
            <button className="spec-btn spec-btn-correct" data-testid="host-ftl-final-correct" disabled={act.busy} onClick={() => game({ type: 'finalCorrect' })}>✓<span>Correct +{g.points}</span></button>
          </div>
          <button className="btn btn-small btn-block btn-ghost" data-testid="host-ftl-final-declined" disabled={act.busy} onClick={() => game({ type: 'finalDeclined' })}>They decline — no points</button>
        </>,
      );

    case 'resolved': {
      const r = g.result!;
      const last = g.index + 1 >= g.total;
      return shell(
        <>
          {top}
          <section className="card stack" style={{ padding: 12 }} data-testid="host-ftl-result">
            <div className="display" style={{ fontSize: 26 }}>{r.winner ? `${name(r.winner)} +${g.points}${r.how === 'original' ? '' : ' (steal)'}` : 'Nobody scored'}</div>
            <div style={{ fontSize: 14 }}>{g.revealAt ? (playing ? 'Lyric revealed — continuation playing…' : 'Lyric revealed.') : 'Reveal the line and play on when you’re ready.'}</div>
          </section>
        </>,
        g.revealAt ? (
          <button className="btn btn-primary btn-block btn-xl" data-testid="host-ftl-next" disabled={act.busy} onClick={() => game({ type: 'next' })}>{last ? 'End of Finish That Lyric ▶' : `Next challenge (${g.index + 2}/${g.total}) ▶`}</button>
        ) : (
          <>
            <button className="btn btn-go btn-block btn-xl" data-testid="host-ftl-reveal" disabled={act.busy} onClick={() => game({ type: 'reveal' })}>Reveal lyrics + play continuation ▶</button>
            <button className="btn btn-small btn-block btn-ghost" data-testid="host-ftl-next-skip" disabled={act.busy} onClick={() => game({ type: 'next' })}>Skip the reveal — next challenge</button>
          </>
        ),
      );
    }
  }
}
