import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import { E2E_PIN } from '../../playwright.config';

/** Spawns an isolated show server (own port + data dir) for tests that must kill it or lock it out. */
export function spawnServer(port: number, dataDir: string, showMediaDir = 'data/e2e-show-media', extraEnv: Record<string, string> = {}): ChildProcess {
  // The server's own output goes to <dataDir>.server.log, so a failure can be diagnosed from what the server said.
  fs.mkdirSync(dataDir, { recursive: true });
  const log = fs.openSync(`${dataDir}.server.log`, 'w');
  return spawn('npx', ['tsx', 'server/index.ts'], {
    // Like the shared server: 06B on, HTTP only — unless a test asks for the default show (phase31.spec).
    env: { ...process.env, PORT: String(port), QB_DATA_DIR: dataDir, HOST_PIN: E2E_PIN, QB_TEST_TIMINGS: '1', QB_NO_CAFFEINATE: '1', QB_SHOW_MEDIA_DIR: showMediaDir, QB_DISABLED_GAMES: '', QB_HTTPS: '0', ...extraEnv },
    stdio: ['ignore', log, log],
    detached: true,
  });
}

export async function waitHealthy(port: number) {
  for (let i = 0; i < 300; i++) {
    try {
      if ((await fetch(`http://localhost:${port}/api/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('server did not start');
}

export function kill9(p: ChildProcess) {
  try {
    process.kill(-p.pid!, 'SIGKILL'); // whole process group (npx → tsx → node)
  } catch {
    p.kill('SIGKILL');
  }
}

export const cleanData = (dir: string) => fs.rmSync(dir, { recursive: true, force: true });

/** Parallel worker slot (0-based) of this test process; 0 outside Playwright workers. */
export const slot = () => Number(process.env.TEST_PARALLEL_INDEX ?? 0);
/** A spec's own server port, offset per worker slot so the same spec can run in two workers at once. */
export const wport = (base: number) => base + slot() * 1000;
/** A spec's own data folder, per worker slot. */
export const wdir = (dir: string) => (slot() ? `${dir}-w${slot()}` : dir);
