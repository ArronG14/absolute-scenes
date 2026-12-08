/**
 * Contestant registration (Phase 2 §1.1): pick your actual name from the
 * roster, then build a private profile — the name you want on the telly,
 * your colour, a photo (camera or library; optional, with a placeholder if
 * it fails) and an opening quote — preview it, submit. No approval, no
 * filters; secret from everyone (the host too) until your intro.
 */
import { motion } from 'motion/react';
import { useEffect, useState, type CSSProperties } from 'react';
import { brand } from '../../config/brand';
import { SHOW_CONFIG } from '../../config/show';
import { CONTESTANT_COLOURS, colourById } from '../../shared/palette';
import type { GuestView, PlayerView } from '../../shared/types';
import { Portrait } from '../components/Portrait';
import { ShowLogo } from '../components/ShowLogo';
import { useAction } from '../host/shared';
import type { ShowClient } from '../net/client';

const urlSession = () => new URLSearchParams(location.search).get('s');

export function PickIdentity({ view, client, error }: { view: GuestView; client: ShowClient; error: string | null }) {
  const sessionId = view.mode === 'rehearsal' ? view.sessionId : (urlSession() ?? view.sessionId);
  const released = view.roster.filter((r) => r.claimed && r.seatReleased);
  const open = view.roster.filter((r) => !r.claimed);
  return (
    <div className="page halftone play-guest">
      {view.mode === 'rehearsal' && <div className="rehearsal-chip" data-testid="play-rehearsal">🎭 Rehearsal — practice only. Any live-show seat is kept safe.</div>}
      <div className="card stack" data-testid="pick-identity">
        <div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <ShowLogo width={280} testid="phone-logo" />
          </div>
          <div className="serif" style={{ fontSize: 20, textAlign: 'center' }}>{brand.edition}</div>
        </div>
        {view.phase === 'lobby' && open.length > 0 && (
          <>
            <h1 className="display" style={{ fontSize: 34, margin: 0 }}>Who are you?</h1>
            {open.map((r) => (
              <button key={r.id} className="btn btn-block btn-xl btn-primary" data-testid={`pick-${r.id}`} onClick={() => client.join(sessionId, r.id)}>
                I’m {r.actualName}
              </button>
            ))}
          </>
        )}
        {released.length > 0 && (
          <>
            <h2 className="display" style={{ fontSize: 30, margin: 0 }}>Rejoin from this phone</h2>
            {released.map((r) => (
              <button key={r.id} className="btn btn-block btn-xl" data-testid={`reclaim-${r.id}`} onClick={() => client.claim(sessionId, r.id)}>
                It’s me — {r.actualName}
              </button>
            ))}
          </>
        )}
        {open.length === 0 && released.length === 0 && (
          <p style={{ margin: 0, fontWeight: 700 }} data-testid="all-seats-taken">
            {view.phase === 'lobby' ? 'Everyone is registered.' : 'The show is under way. If this is your seat, ask the host to release it so you can rejoin from this phone.'}
          </p>
        )}
        {view.phase !== 'lobby' && open.length > 0 && <p style={{ margin: 0 }}>The show has started — ask the host for help.</p>}
        {error && <div className="error-text" data-testid="join-error">{error}</div>}
      </div>
    </div>
  );
}

/** Phase 2.1: what goes on your introduction card, and what's already been supplied (never the finished card). */
function CardExplainer({ view, compact = false }: { view: PlayerView; compact?: boolean }) {
  const card = view.profile.card;
  return (
    <div className="card-explainer" data-testid="card-explainer" style={{ background: 'var(--cream)', border: '3px solid var(--ink)', borderRadius: 14, padding: '12px 14px', fontSize: 15, lineHeight: 1.35 }}>
      {!compact && (
        <p style={{ margin: '0 0 8px', fontWeight: 800, fontSize: 17 }}>
          🎬 Tonight you get your own TV introduction — a personalised card revealed on the big screen. What it looks like is a surprise.
        </p>
      )}
      <div style={{ fontWeight: 800 }}>On your introduction card:</div>
      <ul style={{ margin: '4px 0 8px', paddingLeft: 20 }}>
        <li><b>Your photo</b> — the centrepiece</li>
        <li><b>Your name for the telly</b> and <b>your colour</b> (your colour follows you all night)</li>
        <li><b>Your opening message</b> to your fellow contestants</li>
        {card && (
          <>
            <li>Representing <b data-testid="card-representing">{card.representing}</b></li>
            <li>Your theme <b data-testid="card-theme">{card.theme}</b> — it styles your whole card</li>
            <li>Your Biggest Ick: <b data-testid="card-ick">{card.icks.join(' · ')}</b></li>
          </>
        )}
      </ul>
      {card && <div style={{ fontSize: 13, opacity: 0.8 }}>Representing, theme and Biggest Ick come from the questionnaire you already answered — ask Arron if something’s wrong.</div>}
      <div style={{ fontSize: 13, opacity: 0.8, marginTop: 4 }}>Your photo, name and colour are also used for your points, celebrations, leaderboards and awards.</div>
    </div>
  );
}

/** Your own submitted details (review only — not the themed card). */
function MyDetails({ view }: { view: PlayerView }) {
  const p = view.profile;
  const c = colourById(p.colour);
  return (
    <div data-testid="my-details" style={{ background: 'var(--cream)', border: '3px solid var(--ink)', borderRadius: 14, padding: '12px 14px', textAlign: 'left', fontSize: 16 }}>
      <div><span className="label">Name for the telly</span><div style={{ fontWeight: 800, fontSize: 20 }}>{p.name}</div></div>
      <div style={{ marginTop: 6 }}><span className="label">Colour</span><div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}><span style={{ width: 22, height: 22, borderRadius: 6, background: c.hex, border: '2px solid var(--ink)' }} />{c.name}</div></div>
      <div style={{ marginTop: 6 }}><span className="label">Opening message</span><div className="serif" style={{ fontSize: 19 }}>“{p.quote}”</div></div>
      <div style={{ marginTop: 6 }}><span className="label">Photo</span><div style={{ fontWeight: 700 }}>{p.portrait ? '✓ Uploaded' : 'None — a monogram in your colour is used'}</div></div>
      {p.card && (
        <>
          <div style={{ marginTop: 6 }}><span className="label">Representing</span><div style={{ fontWeight: 800 }}>{p.card.representing}</div></div>
          <div style={{ marginTop: 6 }}><span className="label">Theme</span><div style={{ fontWeight: 800 }}>{p.card.theme}</div></div>
          <div style={{ marginTop: 6 }}><span className="label">Biggest Ick</span><div style={{ fontWeight: 800 }}>{p.card.icks.join(' · ')}</div></div>
        </>
      )}
    </div>
  );
}

/** Square-crops, orients and shrinks a photo on the phone (≈720 px JPEG), so uploads are small and EXIF-free. */
async function preparePhoto(file: File): Promise<Blob> {
  let bmp: ImageBitmap | HTMLImageElement;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  } catch {
    bmp = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not read that photo'));
      img.src = URL.createObjectURL(file);
    });
  }
  const w = 'naturalWidth' in bmp ? bmp.naturalWidth : bmp.width;
  const h = 'naturalHeight' in bmp ? bmp.naturalHeight : bmp.height;
  const side = Math.min(w, h);
  const out = 720;
  const canvas = document.createElement('canvas');
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext('2d')!;
  // Bias the crop slightly upwards: faces are usually in the top half of a portrait photo.
  const sx = (w - side) / 2;
  const sy = Math.max(0, (h - side) * 0.3);
  ctx.drawImage(bmp, sx, sy, side, side, 0, 0, out, out);
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process that photo'))), 'image/jpeg', 0.85));
}

export function ProfileForm({ view, client }: { view: PlayerView; client: ShowClient }) {
  const p = view.profile;
  const [name, setName] = useState(p.name === p.actualName && !p.submitted ? '' : p.name);
  const [colour, setColour] = useState<string | null>(p.colour || null);
  const [quote, setQuote] = useState(p.quote);
  const [portrait, setPortrait] = useState<string | null>(p.portrait);
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const act = useAction(client);
  const taken = view.takenColours;
  useEffect(() => {
    if (colour && taken.includes(colour)) setColour(null);
  }, [taken.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = colour ? colourById(colour) : null;
  const ready = !!name.trim() && !!colour && !!quote.trim() && !uploading;
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true);
    setUploadErr(null);
    try {
      const blob = await preparePhoto(f);
      const r = await client.uploadPortrait(blob, view.mode);
      if (r.ok) setPortrait(r.path);
      else setUploadErr(r.reason);
    } catch (e) {
      setUploadErr((e as Error).message || 'Could not use that photo');
    }
    setUploading(false);
  };
  const submit = () => act.run({ type: 'profile', action: { type: 'submit', name, colour: colour!, quote, portrait } });

  if (preview && c)
    return (
      <div className="page play-guest" style={{ background: c.hex }} data-testid="profile-preview">
        <div className="card stack" style={{ textAlign: 'center' }}>
          <div className="label">Check your details</div>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 650 }}>This is just a check — your finished introduction card is a surprise.</p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Portrait src={portrait} name={name} colour={colour!} size={180} />
          </div>
          <div className="display" style={{ fontSize: 46, textTransform: 'uppercase', lineHeight: 1 }}>{name}</div>
          <div className="serif" style={{ fontSize: 22 }}>“{quote}”</div>
          <CardExplainer view={view} compact />
          {act.err && <div className="error-text" data-testid="profile-error">{act.err}</div>}
          <button className="btn btn-primary btn-block btn-xl" data-testid="profile-submit" disabled={act.busy} onClick={() => void submit()}>
            Lock it in ✓
          </button>
          <button className="btn btn-block" onClick={() => setPreview(false)}>Edit</button>
        </div>
      </div>
    );

  return (
    <div className="page halftone play-guest" data-testid="profile-form">
      <div className="card stack">
        <div className="label">Hi {p.actualName} — build your profile</div>
        <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>It stays secret — even from the host — until your big introduction.</p>
        <CardExplainer view={view} />
        <label className="stack" style={{ display: 'block' }}>
          <span className="label">Name for the telly</span>
          <input className="field" data-testid="profile-name" value={name} maxLength={SHOW_CONFIG.maxNameLength} autoCapitalize="words" onChange={(e) => setName(e.target.value)} placeholder={`e.g. ${p.actualName} or a nickname`} />
        </label>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="label" style={{ marginBottom: 8 }}>Your colour</legend>
          <div className="swatches">
            {CONTESTANT_COLOURS.map((cc) => {
              const isTaken = taken.includes(cc.id);
              return (
                <button type="button" key={cc.id} data-testid={`colour-${cc.id}`} className="swatch" aria-pressed={colour === cc.id} aria-label={`${cc.name}${isTaken ? ' (taken)' : ''}`} disabled={isTaken} style={{ background: cc.hex, color: cc.ink } as CSSProperties} onClick={() => setColour(cc.id)}>
                  {isTaken ? '✗' : colour === cc.id ? '✓' : ''}
                  <span className="swatch-name">{cc.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="stack">
          <span className="label">Your photo — the centrepiece of your card (go on…)</span>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <Portrait src={portrait} name={name || p.actualName} colour={colour ?? ''} size={92} border={4} />
            <label className="btn" style={{ flex: 1, textAlign: 'center' }} data-testid="profile-photo-label">
              {uploading ? 'Uploading…' : portrait ? '📸 Change photo' : '📸 Take or choose a photo'}
              <input type="file" accept="image/*" data-testid="profile-photo" style={{ display: 'none' }} onChange={(e) => void onFile(e.target.files?.[0])} />
            </label>
          </div>
          {uploadErr && <div className="error-text" data-testid="profile-photo-error">{uploadErr} — you can carry on without one.</div>}
        </div>
        <label className="stack" style={{ display: 'block' }}>
          <span className="label">Opening message to your fellow contestants (on your card)</span>
          <textarea className="field" data-testid="profile-quote" rows={2} maxLength={SHOW_CONFIG.maxQuoteLength} value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="A word to your rivals before battle…" style={{ minHeight: 70 }} />
          <span style={{ fontSize: 13, opacity: 0.75 }}>{quote.length}/{SHOW_CONFIG.maxQuoteLength}</span>
        </label>
        <button className="btn btn-primary btn-block btn-xl" data-testid="profile-preview-btn" disabled={!ready} onClick={() => setPreview(true)}>
          Preview ▶
        </button>
      </div>
    </div>
  );
}

/** Lobby after submitting: a proper little holding screen, with a way back to edit. */
export function Registered({ view, client }: { view: PlayerView; client: ShowClient }) {
  const act = useAction(client);
  const p = view.profile;
  return (
    <motion.div className="play-waiting" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} data-testid="player-registered">
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
        <Portrait src={p.portrait} name={p.name} colour={p.colour} size={130} />
      </div>
      <div className="display" style={{ fontSize: 44, textTransform: 'uppercase' }}>You’re registered!</div>
      <p style={{ fontSize: 18, fontWeight: 650, margin: '10px 0 16px' }}>Your profile is a secret until your intro. Waiting for the show to start…</p>
      <ReviewToggle view={view} />
      <button className="btn btn-small" data-testid="profile-edit" disabled={act.busy} onClick={() => act.run({ type: 'profile', action: { type: 'edit' } })}>Edit my profile</button>
    </motion.div>
  );
}

function ReviewToggle({ view }: { view: PlayerView }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ marginBottom: 12 }}>
      <button className="btn btn-small" data-testid="profile-review" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Hide my details' : 'Review my details'}</button>
      {open && <div style={{ marginTop: 10 }}><MyDetails view={view} /></div>}
    </div>
  );
}
