/**
 * Private Arsenal bank import (for Alise):  npm run import:arsenal -- path/to/arsenal.json
 * Validates the file and saves it to data/private/guest-bank.json (git-ignored).
 * The running server picks it up automatically. Format: docs/games/07-arsenal-bank.example.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { importPrivateGuestBank } from '../server/privateBank';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run import:arsenal -- path/to/arsenal.json');
  process.exit(1);
}
const dataDir = path.resolve(process.env.QB_DATA_DIR ?? 'data');
const errors = importPrivateGuestBank(dataDir, fs.readFileSync(file, 'utf8'), 30);
if (errors.length) {
  console.error(`✗ Not imported — please fix:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`✓ Imported 30 questions into ${path.join(dataDir, 'private', 'guest-bank.json')} (not in git).`);
console.log('  The host panel shows "Private Arsenal bank: 30 questions loaded". Questions appear only on the host phone during the turn.');
