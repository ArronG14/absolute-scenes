/**
 * Phase 3 on the contestant phone (docs/14-phase-3.md):
 *   - a strip under the header: 🚨 Report · 🎯 Claim bounty (when there is one) · 🎁 Powers (n);
 *   - report / claim sheets (pick who, pick the rule, send) + "awaiting the verdict" status;
 *   - the Wheel of Chaos spin (private result);
 *   - the powers inventory (read the instructions, activate when eligible).
 * Server-authoritative throughout: buttons only send intents; refusals show the reason.
 */
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { POWERS, wheelSlices, type PowerKind } from '../../shared/chaos';
import { colourById } from '../../shared/palette';
import type { PlayerView } from '../../shared/types';
import { useAction } from '../host/shared';
import type { ShowClient } from '../net/client';
import { Wheel } from '../tv/Chaos';
import { buzzHaptic } from '../design/sound';

type Sheet = null | 'report' | 'claim' | 'powers';

export function ChaosStrip({ view, client }: { view: PlayerView; client: ShowClient }) {
  const c = view.social?.chaos;
  const [sheet, setSheet] = useState<Sheet>(null);
  if (!c || !c.canReport) return null;
  const tokens = c.tokens.length;
  const canClaim = !!c.bounty && c.bounty.targetId !== view.me.id;
  return (
    <>
      <div className="chaos-strip" data-testid="chaos-strip">
        <button className="chaos-strip-btn chaos-strip-report" data-testid="report-button" aria-pressed={sheet === 'report'} onClick={() => setSheet(sheet === 'report' ? null : 'report')}>🚨 Report</button>
        {canClaim && <button className="chaos-strip-btn chaos-strip-claim" data-testid="claim-button" aria-pressed={sheet === 'claim'} onClick={() => setSheet(sheet === 'claim' ? null : 'claim')}>🎯 Claim {c.bounty!.reward}</button>}
        <button className="chaos-strip-btn chaos-strip-powers" data-testid="powers-button" aria-pressed={sheet === 'powers'} onClick={() => setSheet(sheet === 'powers' ? null : 'powers')}>🎁 Powers{tokens ? ` (${tokens})` : ''}</button>
      </div>
      <MyCase view={view} />
      {sheet === 'report' && <ReportSheet view={view} client={client} onClose={() => setSheet(null)} />}
      {sheet === 'claim' && canClaim && <ReportSheet view={view} client={client} bounty onClose={() => setSheet(null)} />}
      {sheet === 'powers' && <PowersSheet view={view} client={client} onClose={() => setSheet(null)} />}
    </>
  );
}

function MyCase({ view }: { view: PlayerView }) {
  const k = view.social?.chaos?.myCase;
  if (!k) return null;
  const text =
    k.status === 'pending'
      ? `🚨 You reported ${k.accusedName} — awaiting the Host’s verdict…`
      : k.status === 'guilty'
        ? `🔨 Guilty! ${k.kind === 'bounty' ? 'Bounty claimed 🎯' : 'Certified Grass 🌱 +5'}`
        : k.status === 'notGuilty'
          ? `🔨 Not guilty — ${k.kind === 'bounty' ? 'Bounty Blunder' : 'Wasting police time (−5)'}`
          : 'Report withdrawn by the Host';
  return (
    <div className="chaos-case" data-testid="my-case" data-status={k.status}>
      {text}
    </div>
  );
}

function ReportSheet({ view, client, bounty = false, onClose }: { view: PlayerView; client: ShowClient; bounty?: boolean; onClose: () => void }) {
  const c = view.social.chaos;
  const act = useAction(client);
  const [who, setWho] = useState<string | null>(bounty ? (c.bounty?.targetId ?? null) : null);
  const person = c.accusable.find((x) => x.id === who);
  const send = async (ruleId: string) => {
    const ok = await act.run({ type: 'social', action: bounty ? { type: 'claimBounty', ruleId } : { type: 'accuse', accusedId: who, ruleId } });
    if (ok) onClose();
  };
  return (
    <motion.div className="rules-sheet chaos-sheet" data-testid={bounty ? 'claim-sheet' : 'report-sheet'} initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.15 }}>
      <div className="rules-sheet-head">
        <b>{bounty ? `🎯 Claim the bounty on ${c.bounty?.name}` : '🚨 Report a rule break'}</b>
        <button className="btn btn-small" onClick={onClose}>Close ✕</button>
      </div>
      {!person ? (
        <>
          <div className="label">Who broke a rule?</div>
          <div className="chaos-grid-phone">
            {c.accusable.map((x) => (
              <button key={x.id} className="chaos-person-phone" data-testid={`report-who-${x.id}`} style={x.colour === 'ink' ? { background: '#1a1714', color: '#f5ecd7' } : { background: colourById(x.colour).hex, color: colourById(x.colour).ink }} onClick={() => setWho(x.id)}>{x.id === 'host' ? `🎤 ${x.name}` : x.name}</button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="label">{person.name} broke…</div>
          {person.rules.length === 0 && <p style={{ margin: 0 }}>No rules are active right now.</p>}
          {person.rules.map((r) => (
            <button key={r.id} className="btn btn-block" data-testid={`report-rule-${r.id}`} disabled={act.busy} onClick={() => void send(r.id)} style={{ textAlign: 'left', minHeight: 54 }}>
              {r.title}
            </button>
          ))}
          <p style={{ margin: '6px 0 0', fontSize: 13, opacity: 0.8 }}>
            {bounty ? `Guilty: +${c.bounty?.reward} to you. Not guilty: −${Math.ceil((c.bounty?.reward ?? 0) / 2)} (Bounty Blunder).` : 'Guilty: +5 to you (Certified Grass 🌱). Not guilty: −5 (Wasting police time).'}
          </p>
          {!bounty && <button className="btn btn-small btn-ghost" onClick={() => setWho(null)}>◀ Someone else</button>}
        </>
      )}
      {act.err && <div className="error-text" data-testid="report-error">{act.err}</div>}
    </motion.div>
  );
}

function PowersSheet({ view, client, onClose }: { view: PlayerView; client: ShowClient; onClose: () => void }) {
  const c = view.social.chaos;
  const act = useAction(client);
  const [picking, setPicking] = useState<string | null>(null);
  const shields = view.social.immunity ?? 0;
  const tokens = c.tokens;
  const use = async (tokenId: string, targetId?: string) => {
    if (await act.run({ type: 'social', action: { type: 'usePower', tokenId, targetId } })) {
      setPicking(null);
      onClose(); // used: back to the game (the TV announces it, or it stays secretly armed)
    }
  };
  return (
    <motion.div className="rules-sheet chaos-sheet" data-testid="powers-sheet" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.15 }}>
      <div className="rules-sheet-head">
        <b>🎁 Your powers (secret)</b>
        <button className="btn btn-small" onClick={onClose}>Close ✕</button>
      </div>
      {!tokens.length && !shields && <p style={{ margin: 0 }}>No powers yet. Spin the Wheel of Chaos before each round.</p>}
      {shields > 0 && <PowerRow kind="immunity" count={shields} note="Use it on a forfeit — it appears on your forfeit card." />}
      {tokens.map((t) => {
        const info = POWERS[t.kind];
        return (
          <div key={t.id} className="power-row" data-testid={`power-${t.kind}`} style={{ borderColor: info.colour }}>
            <div className="power-row-head"><span style={{ fontSize: 28 }}>{info.emoji}</span><b>{info.name}</b></div>
            <div style={{ fontSize: 14 }}>{info.what}</div>
            <div style={{ fontSize: 13, opacity: 0.8 }}>{info.how}</div>
            {t.pending ? (
              <div className="power-armed" data-testid="power-armed">{t.kind === 'aboveLaw' ? `⚖ Armed on ${t.targetName} — secret until it fires` : '📜 Your rule is with the Host'}</div>
            ) : info.reactive ? (
              <div className="power-armed">Ready — it appears on your forfeit when it applies.</div>
            ) : info.target ? (
              picking === t.id ? (
                <div className="chaos-grid-phone">
                  {c.accusable.map((x) => (
                    <button key={x.id} className="chaos-person-phone" data-testid={`power-target-${x.id}`} disabled={act.busy} style={{ background: colourById(x.colour).hex, color: colourById(x.colour).ink }} onClick={() => void use(t.id, x.id)}>{x.name}</button>
                  ))}
                </div>
              ) : (
                <button className="btn btn-block" data-testid={`power-use-${t.kind}`} style={{ background: info.colour, color: '#fff' }} onClick={() => setPicking(t.id)}>Use {info.name} ▶</button>
              )
            ) : (
              <button className="btn btn-block" data-testid={`power-use-${t.kind}`} disabled={act.busy} style={{ background: info.colour, color: '#fff' }} onClick={() => void use(t.id)}>Use {info.name} ▶</button>
            )}
          </div>
        );
      })}
      {act.err && <div className="error-text" data-testid="power-error">{act.err}</div>}
    </motion.div>
  );
}

function PowerRow({ kind, count, note }: { kind: PowerKind; count: number; note: string }) {
  const info = POWERS[kind];
  return (
    <div className="power-row" data-testid={`power-${kind}`} style={{ borderColor: info.colour }}>
      <div className="power-row-head"><span style={{ fontSize: 28 }}>{info.emoji}</span><b>{info.name} ×{count}</b></div>
      <div style={{ fontSize: 14 }}>{info.what}</div>
      <div style={{ fontSize: 13, opacity: 0.8 }}>{note}</div>
    </div>
  );
}

// ---------------------------------------------------------------- the Wheel of Chaos (phone)

/**
 * Director's Cut: each phone has its own miniature Wheel of Chaos (same artwork as the TV). Tap SPIN → the
 * server picks the power → the wheel accelerates, slows and LANDS on that power (~4 s) → private reveal.
 * Reconnecting after spinning shows the result straight away; a second tap can never win another.
 */
export function WheelPhone({ view, client }: { view: PlayerView; client: ShowClient }) {
  const w = view.social?.chaos?.wheel;
  const act = useAction(client);
  const [tapped, setTapped] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const spunAt = w?.spunAt ?? null;
  // Animate only a fresh spin (tapped here, or the server's spin is < 5 s old); otherwise reveal at once.
  const fresh = tapped !== null || (spunAt !== null && Date.now() - spunAt < 5000);
  useEffect(() => {
    if (!w?.result || !fresh || revealed) return;
    const t = setTimeout(() => {
      setRevealed(true);
      buzzHaptic([30, 40, 80]);
    }, 4200);
    return () => clearTimeout(t);
  }, [w?.result, fresh, revealed]);
  if (!w) return <div className="play-waiting"><div className="display" style={{ fontSize: 40 }}>The Wheel of Chaos</div></div>;
  const spin = async () => {
    setTapped(Date.now());
    if (!(await act.run({ type: 'social', action: { type: 'spin' } }))) setTapped(null);
  };
  // Land the server's power under the pointer: a slice's centre sits at start + size/2 of a turn from the top
  // (slices are sized by the real odds). A power with no slice (an old Above the Law) just spins on.
  const slice = w.result ? wheelSlices().find((x) => x.kind === w.result) : undefined;
  const idx = slice ? 0 : -1;
  const target = slice ? 360 * 6 + (360 - (slice.start + slice.size / 2) * 360) : 0;
  const showResult = !!(w.spun && w.result && (revealed || !fresh));
  const info = w.result ? POWERS[w.result] : null;
  const turning = (tapped !== null || fresh) && !showResult;
  return (
    <div className="play-waiting wheel-phone" data-testid="wheel-phone" data-spun={w.spun ? 'yes' : 'no'} data-state={showResult ? 'result' : turning ? 'spinning' : 'ready'} style={{ textAlign: 'center' }}>
      <div className="display" style={{ fontSize: 34, lineHeight: 0.95, textTransform: 'uppercase' }}>🎡 The Wheel of Chaos</div>
      {!showResult && (
        <div style={{ display: 'flex', justifyContent: 'center', margin: '22px 0 10px' }} data-testid="wheel-phone-wheel">
          <Wheel size={250} spinning={turning && idx < 0} still={turning && idx >= 0 ? target : 0} duration={4} />
        </div>
      )}
      {(w.stage === 'intro' || w.stage === 'demos') && <p style={{ fontSize: 19, fontWeight: 700 }}>Watch the telly — your spin opens in a moment.</p>}
      {w.stage !== 'intro' && w.stage !== 'demos' && !w.spun && tapped === null && (
        <button className="btn btn-primary btn-block btn-xl" data-testid="wheel-spin" disabled={act.busy || w.stage === 'done'} onClick={() => void spin()} style={{ fontSize: 30, minHeight: 84 }}>
          SPIN! 🎡
        </button>
      )}
      {turning && <p style={{ fontWeight: 800, fontSize: 20 }}>Spinning…</p>}
      {showResult && info && (
        <motion.div initial={{ scale: 0.5, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }} data-testid="wheel-result" data-power={w.result} style={{ background: info.colour, color: '#fff', border: '5px solid var(--ink)', borderRadius: 20, boxShadow: '8px 8px 0 var(--ink)', padding: '18px 16px', marginTop: 12 }}>
          <div style={{ fontSize: 60, lineHeight: 1 }}>{info.emoji}</div>
          <div className="display" style={{ fontSize: 34, lineHeight: 1, textTransform: 'uppercase', marginTop: 6 }}>{info.name}</div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>{info.what}</div>
          <div style={{ fontSize: 14, marginTop: 6, opacity: 0.9 }}>Keep it secret. It’s saved in 🎁 Powers.</div>
        </motion.div>
      )}
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}
