/**
 * Contestant portraits (Phase 2 §1.1). Phones resize/orient the photo
 * themselves (canvas → JPEG), then POST the bytes here with their device
 * token. Stored locally under <data>/portraits/<mode>/<contestant>-<random>.jpg
 * (git-ignored, never sent anywhere else). The random part makes the URL
 * unguessable: it is only shared with other devices once the profile is
 * revealed at that contestant's intro.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import type http from 'node:http';
import path from 'node:path';

export const MAX_PORTRAIT_BYTES = 4 * 1024 * 1024;

export function portraitDir(dataDir: string, mode: string) {
  return path.join(dataDir, 'portraits', mode);
}

/** /portraits/<mode>/<file>.jpg → file path, or null (strict pattern, traversal-safe). */
export function resolvePortraitFile(dataDir: string, urlPath: string): string | null {
  const m = /^\/portraits\/(live|rehearsal)\/([a-z0-9]+-[a-z0-9]{6,32}\.jpg)$/.exec(urlPath);
  if (!m) return null;
  const file = path.join(portraitDir(dataDir, m[1]), m[2]);
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

const isJpeg = (b: Buffer) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export function handlePortraitUpload(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  opts: { dataDir: string; mode: string; contestantId: string | null; lobby: boolean },
) {
  const fail = (code: number, reason: string) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: false, reason }));
  };
  if (!opts.contestantId) return fail(403, 'Join the show first');
  if (!opts.lobby) return fail(409, 'Profiles are locked once the show starts');
  const chunks: Buffer[] = [];
  let size = 0;
  let aborted = false;
  req.on('data', (c: Buffer) => {
    if (aborted) return;
    size += c.length;
    if (size > MAX_PORTRAIT_BYTES) {
      aborted = true;
      fail(413, 'That photo is too big — try another');
      req.destroy();
      return;
    }
    chunks.push(c);
  });
  req.on('end', () => {
    if (aborted) return;
    const buf = Buffer.concat(chunks);
    if (!isJpeg(buf)) return fail(415, 'Photo format not recognised — try again');
    const dir = portraitDir(opts.dataDir, opts.mode);
    fs.mkdirSync(dir, { recursive: true });
    const name = `${opts.contestantId}-${crypto.randomBytes(9).toString('hex')}.jpg`;
    const tmp = path.join(dir, `.${name}.tmp`);
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, path.join(dir, name));
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, path: `/portraits/${opts.mode}/${name}` }));
  });
  req.on('error', () => {
    if (!aborted) fail(400, 'Upload failed');
  });
}
