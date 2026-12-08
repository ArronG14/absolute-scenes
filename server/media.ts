/**
 * Local music media for Games 06A/06B.
 *
 * Files live in <repo>/media/ and are served at /media/<path>. Only the
 * labelled placeholders in media/placeholder/ are committed; real recordings
 * are copied in locally (git-ignored) and referenced from content JSON by
 * stable track/challenge ID. See media/README.md for the replacement workflow.
 *
 * Readiness = what the server can see (file present, size, placeholder flag)
 * plus what the TV reports after actually decoding each file in its browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { MediaReport, MediaStatusItem } from '../src/shared/types';

export const MEDIA_MIME: Record<string, string> = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.webm': 'audio/webm',
  '.flac': 'audio/flac',
  // Optional host portrait (Phase 2 §1.1).
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

/** Resolves a /media/… URL path to a file inside mediaDir, or null (traversal-safe). */
export function resolveMediaFile(mediaDir: string, urlPath: string): string | null {
  const rel = decodeURIComponent(urlPath.replace(/^\/media\//, ''));
  const file = path.resolve(mediaDir, rel);
  if (!file.startsWith(path.resolve(mediaDir) + path.sep)) return null;
  if (!MEDIA_MIME[path.extname(file).toLowerCase()]) return null;
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

export interface MediaRef {
  gameId: string;
  /** Stable track/challenge id, e.g. ntt-03. */
  id: string;
  src: string;
  placeholder: boolean;
}

/** In-memory TV decode reports, keyed by src (reset on server restart; the TV re-reports on load). */
const tvReports = new Map<string, MediaReport & { at: number }>();

export function recordTvReports(reports: unknown) {
  if (!Array.isArray(reports)) return;
  for (const r of reports.slice(0, 64)) {
    if (!r || typeof r !== 'object') continue;
    const { src, ok, durationSec, error } = r as Record<string, unknown>;
    if (typeof src !== 'string' || src.length > 200) continue;
    tvReports.set(src, {
      src,
      ok: ok === true,
      durationSec: typeof durationSec === 'number' && Number.isFinite(durationSec) ? Math.round(durationSec * 100) / 100 : null,
      error: typeof error === 'string' ? error.slice(0, 120) : null,
      at: Date.now(),
    });
  }
}

let cache: { at: number; items: MediaStatusItem[] } | null = null;

export function mediaStatus(mediaDir: string, refs: MediaRef[]): MediaStatusItem[] {
  if (!cache || Date.now() - cache.at > 3000) {
    cache = {
      at: Date.now(),
      items: refs.map((r) => {
        const file = resolveMediaFile(mediaDir, `/media/${r.src}`);
        return { ...r, exists: !!file, bytes: file ? fs.statSync(file).size : 0, tv: null };
      }),
    };
  }
  return cache.items.map((i) => ({ ...i, tv: tvReports.get(i.src) ?? null }));
}
