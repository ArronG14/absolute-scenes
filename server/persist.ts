/**
 * Atomic JSON persistence. Writes go to a temp file, are fsync'd, then
 * renamed over the real file (rename is atomic on the same filesystem), so a
 * crash or power cut mid-write leaves either the previous save or the new
 * one – never a truncated file. The previous good save is kept as .bak.
 */
import fs from 'node:fs';
import path from 'node:path';

export function writeJsonAtomic(file: string, data: unknown): void {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, JSON.stringify(data));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  if (fs.existsSync(file)) {
    try {
      fs.copyFileSync(file, `${file}.bak`);
    } catch {
      /* backup is best-effort */
    }
  }
  fs.renameSync(tmp, file);
  // fsync the directory so the rename itself survives a power cut.
  try {
    const dfd = fs.openSync(dir, 'r');
    fs.fsyncSync(dfd);
    fs.closeSync(dfd);
  } catch {
    /* not supported on every platform */
  }
}

/** Reads JSON, falling back to the .bak copy if the main file is missing or unreadable. */
export function readJsonWithFallback<T>(file: string, validate: (v: unknown) => v is T): T | null {
  for (const candidate of [file, `${file}.bak`]) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
      if (validate(parsed)) return parsed;
      console.warn(`[persist] ${candidate} failed validation, ignoring`);
    } catch (err) {
      console.warn(`[persist] could not read ${candidate}:`, (err as Error).message);
    }
  }
  return null;
}
