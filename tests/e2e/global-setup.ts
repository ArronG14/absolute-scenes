import { execSync } from 'node:child_process';
import fs from 'node:fs';

/** Builds the client once for the whole run (each worker's server serves dist/). Never touches data/*.json. */
export default function globalSetup() {
  for (const d of fs.readdirSync('data').filter((x) => /^e2e-w\d+$/.test(x))) fs.rmSync(`data/${d}`, { recursive: true, force: true });
  execSync('npx vite build', { stdio: 'inherit' });
}
