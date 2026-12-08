/**
 * Phase 3.1 Back Chat audio on the show laptop.
 *
 * Uploads: a phone (or the host's desk) POSTs a 16-bit PCM WAV of its
 * recording. The server validates it and writes two files — the original and
 * its genuine sample-level reversal — under data/backchat/<mode>/ with a
 * random clip id. Nothing is served statically: every download goes through
 * `canHear` (the Back Chat engine's role/stage rules). Rehearsal sims use the
 * committed fixtures media/placeholder/bc-sim-*.wav.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type http from 'node:http';
import { processRecording } from '../src/shared/wav';
import { validateFamily, type BcContent } from '../src/engine/games/backChat/content';
import type { ShowMode } from '../src/shared/types';

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 20 s of 48 kHz 16-bit mono is ~1.9 MB

export function familyFile(dataDir: string) {
  return path.join(dataDir, 'private', 'back-chat-family.json');
}

/** The three secret names, or null (then the game uses its rehearsal stand-ins and the host is warned). */
export function loadFamily(dataDir: string, content: BcContent): string[] | null {
  try {
    const raw = JSON.parse(fs.readFileSync(familyFile(dataDir), 'utf8')) as { names?: unknown };
    return validateFamily(raw.names, content).length ? null : (raw.names as string[]);
  } catch {
    return null;
  }
}

const clipDir = (dataDir: string, mode: ShowMode) => path.join(dataDir, 'backchat', mode);

export function readBody(req: http.IncomingMessage, limit: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('That recording is too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(new Uint8Array(Buffer.concat(chunks))));
    req.on('error', reject);
  });
}

/** Validates + stores an upload; returns its clip id. Throws a user-facing message if unusable. */
export function storeRecording(dataDir: string, mode: ShowMode, bytes: Uint8Array): { clipId: string; durationMs: number } {
  let out: ReturnType<typeof processRecording>;
  try {
    out = processRecording(bytes);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : 'Unusable recording');
  }
  const dir = clipDir(dataDir, mode);
  fs.mkdirSync(dir, { recursive: true });
  const clipId = crypto.randomBytes(12).toString('base64url');
  fs.writeFileSync(path.join(dir, `${clipId}.wav`), out.original);
  fs.writeFileSync(path.join(dir, `${clipId}-rev.wav`), out.reversed);
  return { clipId, durationMs: out.durationMs };
}

export function deleteClip(dataDir: string, mode: ShowMode, clipId: string) {
  for (const f of [`${clipId}.wav`, `${clipId}-rev.wav`]) fs.rmSync(path.join(clipDir(dataDir, mode), f), { force: true });
}

/** Path of a stored clip (or a rehearsal sim fixture), or null. */
export function clipPath(dataDir: string, mediaDir: string, mode: ShowMode, clipId: string, reversed: boolean): string | null {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(clipId)) return null;
  if (clipId.startsWith('sim-')) {
    if (mode !== 'rehearsal') return null;
    const base = clipId.startsWith('sim-imitation') ? 'bc-sim-imitation' : 'bc-sim-champion';
    const f = path.join(mediaDir, 'placeholder', `${base}${reversed ? '-rev' : ''}.wav`);
    return fs.existsSync(f) ? f : null;
  }
  const f = path.join(clipDir(dataDir, mode), `${clipId}${reversed ? '-rev' : ''}.wav`);
  return fs.existsSync(f) ? f : null;
}

/** Session cleanup: every temporary recording of one mode (new session, rehearsal reset or jump). */
export function clearClips(dataDir: string, mode: ShowMode, keep: string[] = []) {
  const dir = clipDir(dataDir, mode);
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    const id = f.replace(/(-rev)?\.wav$/, '');
    if (!keep.includes(id)) fs.rmSync(path.join(dir, f), { force: true });
  }
}

/** Reversed copies of the rehearsal fixtures (written once at start-up). */
export function ensureSimFixtures(mediaDir: string) {
  for (const base of ['bc-sim-champion', 'bc-sim-imitation']) {
    const src = path.join(mediaDir, 'placeholder', `${base}.wav`);
    const rev = path.join(mediaDir, 'placeholder', `${base}-rev.wav`);
    if (!fs.existsSync(src) || fs.existsSync(rev)) continue;
    try {
      fs.writeFileSync(rev, processRecording(new Uint8Array(fs.readFileSync(src))).reversed);
    } catch {
      /* fixtures missing or unreadable: sims then can't be heard, which is harmless */
    }
  }
}
