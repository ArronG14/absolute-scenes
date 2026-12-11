import { useState, type ReactNode } from 'react';
import type { PtHostView, PtWatchStatus } from '../../../engine/games/perfectTiming/engine';
import { HOST_COLOUR, colourById } from '../../../shared/palette';
import { decimalsFor, formatTarget, parseTarget, pointsFor, secs } from '../../../shared/perfectTiming';
import type { HostView } from '../../../shared/types';
import { ActionBar, useAction } from '../../host/shared';
import { useServerNow, type ShowClient } from '../../net/client';
import { Reaction, StopwatchPhone } from './PtPlay';
import './pt.css';

type Props = { view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode };

const STATUS: Record<PtWatchStatus, { label: string; bg: string }> = {
  idle: { label: 'Ready', bg: '#e9e1cf' },
  running: { label: '▶ Running', bg: '#ffd23f' },
  paused: { label: '⏸ Stopped', bg: '#ff9a5c' },
  locked: { label: '🔒 Locked', bg: '#2fd27a' },
};

/**
 * Perfect Timing host: one obvious primary at a time (the application picks
 * contestants, targets, winners and points). The Host sees who is waiting /
 * in, and ready / running / stopped / locked — never a time, a contestant's
 * target or the order. Recovery controls sit below for genuine problems.
 */
export function PtHost({ view, client, children, undo }: Props) {
  const g = view.game as PtHostView;
  const act = useAction(client);
  const now = useServerNow(client, 250);
  const [hostValue, setHostValue] = useState<string>('');
  const [adminFor, setAdminFor] = useState<string | null>(null);
  const [adminValue, setAdminValue] = useState('');
  if (!g) return null;
  const game = (action: { type: string; [k: string]: unknown }) => act.run({ type: 'game', action });
  const who = (pid: string | null | undefined) => (pid === 'host' ? { name: view.social.hostName, hex: HOST_COLOUR.hex } : { name: view.contestants.find((c) => c.id === pid)?.name ?? '—', hex: colourById(view.contestants.find((c) => c.id === pid)?.colour).hex });
  const btn = (label: string, action: { type: string; [k: string]: unknown }, testid: string, primary = true) => (
    <button key={testid} className={`btn ${primary ? 'btn-primary btn-block btn-xl' : 'btn-small'}`} data-testid={testid} disabled={act.busy} onClick={() => void game(action)}>
      {label}
    </button>
  );
  const chip = (pid: string, label: string, bg: string, extra?: ReactNode) => (
    <div key={pid} className="host-status" data-testid={`host-pt-status-${who(pid).name}`} data-status={label} style={{ flexWrap: 'wrap' }}>
      <span className="name"><span className="dot" style={{ background: who(pid).hex }} /> {who(pid).name}</span>
      <span className="tag" style={{ background: bg, color: '#1a1714' }}>{label}</span>
      {extra}
    </div>
  );
  // Final amendment §5 — BEAT THE HOST: the Host's own attempt, on the same screens a phone uses, in a panel of
  // his colour kept apart from the game controls (the progression buttons stay in the action bar).
  const a0 = g.stage === 'ff' ? g.ff.attempt : null;
  const c0 = g.stage === 'sw' ? g.challenge : null;
  const playing = (a0 && a0.hostPlays && a0.revealedAt === null && !a0.allFalse) || (c0 && c0.hostLocked !== null && c0.revealedAt === null);
  const myPanel = playing ? (
    <section className="card stack pt-embed" data-testid="host-pt-play" style={{ border: `5px solid ${HOST_COLOUR.hex}` }}>
      <div className="label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ background: HOST_COLOUR.hex, color: HOST_COLOUR.ink, padding: '2px 10px', fontWeight: 900 }}>🎯 BEAT THE HOST</span> Your own attempt — you’re the benchmark, not a contestant
      </div>
      {a0 ? <Reaction g={g} client={client} name={(id) => who(id).name} /> : <StopwatchPhone g={g} client={client} name={(id) => who(id).name} />}
    </section>
  ) : null;
  const shell = (title: string, body: ReactNode, actions: ReactNode, cue?: ReactNode) => (
    <>
      <main className="host-main">
        {myPanel}
        <section className="card stack" data-testid="host-pt" data-stage={g.stage}>
          <div className="label">Perfect Timing · {title}</div>
          {cue && <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.35 }} data-testid="host-pt-cue">{cue}</div>}
          {body}
        </section>
        <History g={g} who={who} />
        {children}
      </main>
      <ActionBar error={act.err}>
        {undo}
        {actions}
      </ActionBar>
    </>
  );

  // ---- Fastest Finger
  if (g.stage === 'ffIntro')
    return shell(
      'Fastest Finger',
      <div style={{ fontSize: 15 }}>The phones turn red; GO comes at a random moment 5–10 s later (no countdown). Fastest valid tap: +{g.ff.points} and a bonus House Rule.</div>,
      <>
        {btn('Skip the reaction bonus', { type: 'ffSkip' }, 'host-pt-ff-skip', false)}
        {btn('🟥 Start the reaction test ▶', { type: 'ffArm' }, 'host-pt-ff-arm')}
      </>,
      <>“Before we begin, let’s test your reaction time. Your phone will turn red. When it turns green — tap it. Tap too early and you’re out.”</>,
    );

  if (g.stage === 'ff') {
    const a = g.ff.attempt!;
    const tie = a.kind === 'tiebreak';
    const title = tie ? 'Tie-breaker (House Rule only)' : 'Fastest Finger';
    const status = g.reactStatus ?? {};
    const chips = [
      ...a.players.map((p) => chip(p, status[p] === 'in' ? '✓ In' : '… Waiting', status[p] === 'in' ? '#2fd27a' : '#e9e1cf')),
      ...(g.hostReact ? [chip('host', g.hostReact === 'in' ? '✓ You’re in' : '… Your tap', g.hostReact === 'in' ? '#2fd27a' : '#e9e1cf')] : []),
    ];
    if (!a.allIn || (g.hostReact === 'waiting' && !a.allFalse))
      return shell(
        title,
        <>{chips}</>,
        <>
          {btn('Run it again (everyone)', { type: 'ffArm', kind: a.kind }, 'host-pt-ff-rerun', false)}
          {btn('Close test (no tap = no score)', { type: 'ffClose', n: a.n }, 'host-pt-ff-close', false)}
          <div className="host-status" style={{ justifyContent: 'center', fontWeight: 800 }}>{a.allIn ? 'Tap your own screen above (or close the test)' : 'Quiet please — eyes on phones…'}</div>
        </>,
        a.hostPlays ? 'GO comes by itself on each phone — and on your own panel above. Tap it when it turns green.' : 'GO comes by itself on each phone. Nothing to press until everyone is in.',
      );
    if (a.revealedAt === null) {
      if (a.allFalse)
        return shell(title, <>{chips}</>, btn('Go again ▶', { type: 'ffArm', kind: a.kind }, 'host-pt-ff-again'), `Everyone false-started! ${tie ? 'Run the tie-breaker' : 'Run it'} again with a fresh random wait.`);
      return shell(title, <>{chips}</>, btn(tie ? 'Reveal the tie-breaker ▶' : 'Reveal reaction times ▶', { type: 'ffReveal', n: a.n }, 'host-pt-ff-reveal'), 'Everyone is in. The times are a surprise — reveal them on the TV.');
    }
    const results = a.results!;
    const rx = (r: { ms: number | null; falseStart: boolean }) => (r.ms !== null ? `${r.ms} ms` : r.falseStart ? 'False start' : 'No tap');
    const rows = [
      ...a.players.map((p) => chip(p, `${rx(results[p])}${a.beatHost.includes(p) ? ` · beat you +${g.settings.beatHostPoints}` : ''}`, a.winners.includes(p) ? '#2fd27a' : a.beatHost.includes(p) ? '#ffb38a' : '#e9e1cf')),
      ...(results.host ? [chip('host', `You: ${rx(results.host)}`, HOST_COLOUR.hex)] : []),
    ];
    let primary: ReactNode;
    let cue: ReactNode;
    const secondary: ReactNode[] = [];
    if (g.ff.ruleHolder) {
      cue = `${who(g.ff.ruleHolder).name} ${g.ff.ruleHolderBy === 'draw' ? 'won the draw' : 'is the fastest finger'} — they write a bonus House Rule.`;
      primary = btn(`${who(g.ff.ruleHolder).name} writes a House Rule ▶`, { type: 'ffRule' }, 'host-pt-ff-rule');
    } else if (g.ff.awarded && g.ff.winners.length > 1) {
      cue = `Tied at the top: ${g.ff.winners.map((w) => who(w).name).join(' & ')} each score ${g.ff.points}. Only one House Rule — a tie-breaker decides it (no extra points).`;
      primary = btn('Tie-breaker for the House Rule ▶', { type: 'ffArm', kind: 'tiebreak' }, 'host-pt-ff-tiebreak');
      secondary.push(btn('Draw at random instead', { type: 'ffDraw' }, 'host-pt-ff-draw', false));
    } else {
      cue = 'Nobody made a valid reaction.';
      primary = btn('Run it again ▶', { type: 'ffArm' }, 'host-pt-ff-again');
      secondary.push(btn('Move on without a winner', { type: 'next' }, 'host-pt-next', false));
    }
    return shell(title, <>{rows}</>, <>{secondary}{primary}</>, cue);
  }

  if (g.stage === 'ffRule') {
    const p = view.social.privileges.find((x) => x.bonus === 'perfect-timing:ff');
    const open = !!p && ['open', 'submitted', 'revise'].includes(p.status);
    return shell(
      'Bonus House Rule',
      <div style={{ fontSize: 15 }}>{p ? `${p.holderName}'s House Rule: ${p.status}` : '—'}</div>,
      btn(open ? `Continue — ${p!.holderName} can write it later ▶` : 'Challenge 1: one second ▶', { type: 'next' }, 'host-pt-next'),
      p?.status === 'submitted' ? `${p.holderName}'s House Rule has arrived — approve & announce, edit, ask for a rewrite or reject it below.` : `${p?.holderName ?? 'The winner'} is writing a House Rule on their phone.`,
    );
  }

  // ---- Act II
  if (g.stage === 'oddsIntro' || g.stage === 'choosing') {
    const choosing = g.stage === 'choosing';
    const value = hostValue || String(g.hostDefaultTarget);
    const parsed = parseTarget(value, g.settings.targetMin, g.settings.targetMax);
    const hostCard = g.hostTarget ? (
      <div className="host-status" data-testid="host-pt-host-target"><span className="name">Your target (secret)</span><span className="answer">{formatTarget(g.hostTarget.hundredths)} s · {pointsFor(g.hostTarget.hundredths)} pts 🔒</span></div>
    ) : (
      <div className="stack" style={{ gap: 6 }}>
        <div className="label">Your target — the Host’s Special (played last)</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input className="field" inputMode="decimal" data-testid="host-pt-target-input" value={value} onChange={(e) => setHostValue(e.target.value)} style={{ width: 120, fontSize: 22 }} />
          <span style={{ fontWeight: 700 }}>{parsed.ok ? `s → ${pointsFor(parsed.hundredths)} points` : parsed.error}</span>
          <button className="btn btn-small btn-primary" data-testid="host-pt-target-lock" disabled={act.busy || !parsed.ok} onClick={() => void game({ type: 'hostTarget', value })}>🔒 Lock mine</button>
        </div>
      </div>
    );
    if (!choosing)
      return shell("Act II · Let's up the odds", hostCard, btn('Choose your targets ▶', { type: 'next' }, 'host-pt-next'), <>“Let’s up the odds. Each of you now chooses a target between 1 and 30 seconds. But choose carefully — the time you select is also the points available to win. Your opponents could be the ones who win them.”</>);
    const chips = g.players.map((p) =>
      chip(p, g.odds.locked[p] ? '🔒 Locked' : '… Choosing', g.odds.locked[p] ? '#2fd27a' : '#e9e1cf',
        !g.odds.locked[p] && (adminFor === p ? (
          <span style={{ display: 'flex', gap: 6 }}>
            <input className="field" inputMode="decimal" placeholder="e.g. 12.25" value={adminValue} onChange={(e) => setAdminValue(e.target.value)} data-testid={`host-pt-admin-input-${who(p).name}`} style={{ width: 100 }} />
            <button className="btn btn-small" data-testid={`host-pt-admin-lock-${who(p).name}`} disabled={act.busy} onClick={() => void game({ type: 'adminTarget', pid: p, value: adminValue }).then((ok) => ok && setAdminFor(null))}>Lock for them</button>
          </span>
        ) : (
          <button className="btn btn-small btn-ghost" data-testid={`host-pt-admin-${who(p).name}`} onClick={() => { setAdminFor(p); setAdminValue(''); }}>Phone trouble?</button>
        ))),
    );
    return shell(
      'Act II · Targets',
      <>
        {chips}
        {hostCard}
      </>,
      g.odds.allLocked ? btn('Reveal the first choice ▶', { type: 'next' }, 'host-pt-next') : <div className="host-status" style={{ justifyContent: 'center', fontWeight: 800 }}>Waiting for every target…</div>,
      g.odds.allLocked ? 'The stakes are set. The order is random and secret — even from you. Press to reveal whose number comes first.' : 'No time limit. Targets stay secret until each one is played.',
    );
  }

  // ---- Stopwatch challenge
  const c = g.challenge!;
  const title = c.kind === 'intro' ? `Challenge ${c.n} of 7` : c.kind === 'host' ? 'Challenge 7 · The Host’s Special' : `Challenge ${c.n} of 7 · ${who(c.chooser).name}’s choice`;
  const targetLine = <div className="display" style={{ fontSize: 30 }} data-testid="host-pt-target">Target {formatTarget(c.hundredths)} s · {c.points} pts</div>;
  if (c.revealedAt === null) {
    const ws = g.watchStatus ?? {};
    const announcing = now < c.openAt;
    const chips = g.players.map((p) => {
      const w = ws[p];
      const st = STATUS[w?.status ?? 'idle'];
      return chip(p, w?.noAttempt ? 'No attempt' : st.label, st.bg, (
        <span style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
          <button className="btn btn-small btn-ghost" data-testid={`host-pt-restart-${who(p).name}`} disabled={act.busy} onClick={() => void game({ type: 'swRestart', n: c.n, pid: p })}>↺ Restart</button>
          {w?.status !== 'locked' && <button className="btn btn-small btn-ghost" data-testid={`host-pt-noattempt-${who(p).name}`} disabled={act.busy} onClick={() => void game({ type: 'swNoAttempt', n: c.n, pid: p })}>No attempt</button>}
        </span>
      ));
    });
    const mine = c.hostLocked === null ? null : chip('host', c.hostLocked ? '🔒 You’re locked' : 'Your attempt…', c.hostLocked ? '#2fd27a' : '#e9e1cf', (
      <span style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
        <button className="btn btn-small btn-ghost" data-testid="host-pt-restart-mine" disabled={act.busy} onClick={() => void game({ type: 'swRestart', n: c.n, pid: 'host' })}>↺ Restart mine</button>
        {!c.hostLocked && <button className="btn btn-small btn-ghost" data-testid="host-pt-skip-mine" disabled={act.busy} onClick={() => void game({ type: 'swNoAttempt', n: c.n, pid: 'host' })}>Skip my attempt</button>}
      </span>
    ));
    const ready = c.allLocked && c.hostLocked !== false;
    return shell(
      title,
      <>
        {targetLine}
        {chips}
        {mine}
        <div style={{ fontSize: 13, opacity: 0.8 }}>↺ Restart / No attempt are for genuine phone problems only (a contestant can’t reset their own stopwatch). Skipping your own attempt means no Beat the Host bonus this time.</div>
      </>,
      ready && !g.complete ? btn('Reveal results ▶', { type: 'swReveal', n: c.n }, 'host-pt-reveal') : <div className="host-status" style={{ justifyContent: 'center', fontWeight: 800 }}>{announcing ? 'Target on the TV…' : c.allLocked ? 'Lock your own stopwatch above (or skip it)…' : 'Waiting for everyone to lock in…'}</div>,
      announcing ? (c.n === 1 ? '“Your first target is ONE SECOND. Start your stopwatch whenever you’re ready and stop it when you believe one second has passed. Once you’re happy, lock it in.”' : 'The target is being announced; the stopwatches unlock when it lands.') : c.allLocked ? 'Everyone has locked in. Build it up, then reveal.' : 'No time limit. No measurements are shown to anyone until the reveal.',
    );
  }
  const res = c.results ?? [];
  const dp = decimalsFor([...res.filter((r) => r.ms !== null).map((r) => r.ms!), ...res.filter((r) => r.diff !== null).map((r) => r.diff!)]);
  const line = (r: { ms: number | null; diff: number | null }) => (r.ms === null ? 'No attempt' : `${secs(r.ms, dp)} s (${secs(r.diff!, dp)} ${r.ms < c.targetMs ? 'early' : r.ms > c.targetMs ? 'late' : 'spot on'})`);
  const rows = [
    ...res.map((r) => chip(r.pid, `${line(r)}${c.winners.includes(r.pid) ? ` +${c.points}` : ''}${c.beatHost.includes(r.pid) ? ` · beat you +${g.settings.beatHostPoints}` : ''}`, c.winners.includes(r.pid) ? '#2fd27a' : c.beatHost.includes(r.pid) ? '#ffb38a' : '#e9e1cf')),
    ...(c.host ? [chip('host', `You: ${line(c.host)}`, HOST_COLOUR.hex)] : []),
  ];
  return shell(
    title,
    <>
      {targetLine}
      {rows}
    </>,
    g.complete ? (
      <button className="btn btn-primary btn-block btn-xl" data-testid="host-finish-game" disabled={act.busy} onClick={() => void act.run({ type: 'show.finishGame' })}>ROUND COMPLETE ▶</button>
    ) : (
      btn(`${g.nextLabel ?? 'Next'} ▶`, { type: 'next' }, 'host-pt-next')
    ),
    c.winners.length ? `${c.winners.map((w) => who(w).name).join(' & ')} ${c.winners.length > 1 ? 'tie and each score' : 'scores'} ${c.points}. Let the reveal land, then move on.` : 'Nobody scores.',
  );
}

function History({ g, who }: { g: PtHostView; who: (pid: string | null | undefined) => { name: string } }) {
  if (!g.history.length && !g.ff.awarded) return null;
  return (
    <section className="card stack" data-testid="host-pt-history" style={{ fontSize: 14 }}>
      <div className="label">So far</div>
      {g.ff.awarded && <div>Fastest Finger: {g.ff.winners.map((w) => who(w).name).join(' & ')} +{g.ff.points}</div>}
      {g.history.map((h) => (
        <div key={h.n}>
          {h.n}. {h.kind === 'intro' ? `${formatTarget(h.hundredths)} s` : `${h.kind === 'host' ? 'Host' : who(h.chooser).name} · ${formatTarget(h.hundredths)} s`} — {h.winners.length ? `${h.winners.map((w) => who(w).name).join(' & ')} +${h.points}` : 'nobody'}{h.beatHost.length ? ` · beat you: ${h.beatHost.map((w) => who(w).name).join(' & ')}` : ''}
        </div>
      ))}
    </section>
  );
}
