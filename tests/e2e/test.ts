/**
 * The e2e `test`: Playwright's, plus ONE show server per parallel worker (own port, own data folder), so test
 * files run in parallel without sharing live show state. Specs import { test, expect, … } from './test'.
 *
 * Worker slot n (TEST_PARALLEL_INDEX): its server on port 4100 + 10n with data in data/e2e-w<n>; servers a spec
 * spawns itself (restart / rate-limit / default-show specs) are offset by 1000·n via wport()/wdir(), so the
 * Chromium and WebKit runs of the same spec never collide. Nothing here touches port 3000/3443 or data/*.json —
 * the producer's own show/rehearsal server is never affected.
 */
import fs from 'node:fs';
import { test as base } from '@playwright/test';
import { spawnServer, waitHealthy } from './server';

export * from '@playwright/test';

export const test = base.extend<object, { workerServer: { url: string; port: number } }>({
  workerServer: [
    async ({}, use, workerInfo) => {
      const port = 4100 + workerInfo.parallelIndex * 10;
      const dir = `data/e2e-w${workerInfo.parallelIndex}`;
      fs.rmSync(dir, { recursive: true, force: true });
      const server = spawnServer(port, dir);
      await waitHealthy(port);
      await use({ url: `http://localhost:${port}`, port });
      try {
        process.kill(-server.pid!, 'SIGKILL');
      } catch {
        /* already gone */
      }
    },
    { scope: 'worker', timeout: 120_000 },
  ],
  baseURL: async ({ workerServer }, use) => use(workerServer.url),
});
