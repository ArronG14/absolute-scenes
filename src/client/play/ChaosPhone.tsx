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
import { POWERS, POWER_KINDS, type PowerKind } from '../../shared/chaos';
import { colourById } from '../../shared/palette';
import type { PlayerView } from '../../shared/types';
import { useAction } from '../host/shared';
import type { ShowClient } from '../net/client';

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
      ? `🚨 You reported ${k.accusedName} — awaiting the Headmaster’s verdict…`
      : k.status === 'guilty'
        ? `🔨 Guilty! ${k.kind === 'bounty' ? 'Bounty claimed 🎯' : 'Certified Grass 🌱'}`
        : k.status === 'notGuilty'
          ? `🔨 Not guilty — ${k.kind === 'bounty' ? 'Bounty Blunder' : 'Contempt of Quiz (−5)'}`
          : 'Report withdrawn by the Headmaster';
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
              <button key={x.id} className="chaos-person-phone" data-testid={`report-who-${x.id}`} style={{ background: colourById(x.colour).hex, color: colourById(x.colour).ink }} onClick={() => setWho(x.id)}>{x.name}</button>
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
            {bounty ? `Guilty: +${c.bounty?.reward} to you. Not guilty: −${Math.ceil((c.bounty?.reward ?? 0) / 2)} (Bounty Blunder).` : 'Guilty: Certified Grass 🌱. Not guilty: −5 (Contempt of Quiz).'}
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
              <div className="power-armed" data-testid="power-armed">{t.kind === 'aboveLaw' ? `⚖ Armed on ${t.targetName} — secret until it fires` : '📜 Your rule is with the Headmaster'}</div>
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

export function WheelPhone({ view, client }: { view: PlayerView; client: ShowClient }) {
  const w = view.social?.chaos?.wheel;
  const act = useAction(client);
  const [anim, setAnim] = useState<number | null>(null); // local spin animation start
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (anim === null) return;
    const t = setTimeout(() => setRevealed(true), 2600);
    return () => clearTimeout(t);
  }, [anim]);
  if (!w) return <div className="play-waiting"><div className="display" style={{ fontSize: 40 }}>The Wheel of Chaos</div></div>;
  const spin = async () => {
    setAnim(Date.now());
    await act.run({ type: 'social', action: { type: 'spin' } });
  };
  // Reconnected after spinning: show the result straight away.
  const showResult = w.spun && w.result && (revealed || anim === null);
  const info = w.result ? POWERS[w.result] : null;
  return (
    <div className="play-waiting wheel-phone" data-testid="wheel-phone" data-spun={w.spun ? 'yes' : 'no'} style={{ textAlign: 'center' }}>
      <div className="display" style={{ fontSize: 34, lineHeight: 0.95, textTransform: 'uppercase' }}>🎡 The Wheel of Chaos</div>
      {!showResult && (
        <motion.div
          animate={anim !== null ? { rotate: 1440 + 140 } : { rotate: [0, 8, -8, 0] }}
          transition={anim !== null ? { duration: 2.5, ease: [0.15, 0.7, 0.2, 1] } : { duration: 2.5, repeat: Infinity }}
          style={{ width: 220, height: 220, margin: '16px auto', borderRadius: '50%', border: '6px solid var(--ink)', boxShadow: '6px 6px 0 var(--ink)', background: `conic-gradient(${POWER_KINDS.map((_, i) => `${['#e8513a', '#2f4fd8', '#f5b700', '#36c28a', '#f78fb3', '#ff8a1f', '#7e2f7a'][i]} ${(i / 7) * 360}deg ${((i + 1) / 7) * 360}deg`).join(', ')})`, display: 'grid', placeItems: 'center', fontSize: 50 }}
        >
          <span style={{ background: 'var(--cream)', borderRadius: '50%', width: 70, height: 70, display: 'grid', placeItems: 'center', border: '4px solid var(--ink)' }}>?</span>
        </motion.div>
      )}
      {w.stage === 'intro' && <p style={{ fontSize: 19, fontWeight: 700 }}>Get ready — your free spin opens in a moment.</p>}
      {w.stage !== 'intro' && !w.spun && anim === null && (
        <button className="btn btn-primary btn-block btn-xl" data-testid="wheel-spin" disabled={act.busy || w.stage === 'done'} onClick={() => void spin()} style={{ fontSize: 30, minHeight: 84 }}>
          SPIN! 🎡
        </button>
      )}
      {anim !== null && !showResult && <p style={{ fontWeight: 800, fontSize: 20 }}>Spinning…</p>}
      {showResult && info && (
        <motion.div initial={{ scale: 0.5, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }} data-testid="wheel-result" data-power={w.result} style={{ background: info.colour, color: '#fff', border: '5px solid var(--ink)', borderRadius: 20, boxShadow: '8px 8px 0 var(--ink)', padding: '18px 16px', marginTop: 12 }}>
          <div style={{ fontSize: 60, lineHeight: 1 }}>{info.emoji}</div>
          <div className="display" style={{ fontSize: 34, lineHeight: 1, textTransform: 'uppercase', marginTop: 6 }}>{info.name}</div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>{info.what}</div>
          <div style={{ fontSize: 14, marginTop: 6, opacity: 0.9 }}>Keep it secret. It’s in 🎁 Powers.</div>
        </motion.div>
      )}
      {act.err && <div className="error-text">{act.err}</div>}
    </div>
  );
}
