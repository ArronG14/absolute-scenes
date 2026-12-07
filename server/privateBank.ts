/**
 * Private guest (Arsenal) question bank: lives in <data>/private/guest-bank.json,
 * which is git-ignored with the rest of data/. Never sent to TV or phones; only
 * the host sees one question at a time during the guest's live turn.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseGuestBank, type SpecQuestion } from '../src/engine/games/specialistRound/content';
import { writeJsonAtomic } from './persist';

export function privateBankFile(dataDir: string) {
  return path.join(dataDir, 'private', 'guest-bank.json');
}

let cache: { mtimeMs: number; questions: SpecQuestion[] | null } | null = null;

export function loadPrivateGuestBank(dataDir: string, expected: number): SpecQuestion[] | null {
  const file = privateBankFile(dataDir);
  try {
    const st = fs.statSync(file);
    if (cache && cache.mtimeMs === st.mtimeMs) return cache.questions;
    const parsed = parseGuestBank(fs.readFileSync(file, 'utf8'), expected);
    if (!parsed.ok) console.warn(`[private bank] ${file} is invalid and will be ignored:\n- ${parsed.errors.join('\n- ')}`);
    cache = { mtimeMs: st.mtimeMs, questions: parsed.ok ? parsed.questions : null };
    return cache.questions;
  } catch {
    cache = null;
    return null;
  }
}

export function privateGuestBankStatus(dataDir: string, expected: number) {
  const qs = loadPrivateGuestBank(dataDir, expected);
  let importedAt: number | null = null;
  try {
    importedAt = fs.statSync(privateBankFile(dataDir)).mtimeMs;
  } catch {
    /* none */
  }
  return { loaded: !!qs, count: qs?.length ?? 0, importedAt: qs ? importedAt : null };
}

/** Validates and saves an imported bank. Returns errors, or [] on success. */
export function importPrivateGuestBank(dataDir: string, raw: string, expected: number): string[] {
  const parsed = parseGuestBank(raw, expected);
  if (!parsed.ok) return parsed.errors;
  writeJsonAtomic(privateBankFile(dataDir), { subject: 'Arsenal', importedAt: new Date().toISOString(), questions: parsed.questions });
  cache = null;
  return [];
}
