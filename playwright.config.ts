import { defineConfig } from '@playwright/test';

export const E2E_PORT = 3200;
export const E2E_PIN = '135790';

/**
 * End-to-end tests drive five independent browser contexts (TV, host, three
 * contestants) against a real server built from this repo, with shortened
 * timers (QB_TEST_TIMINGS=1). Each parallel worker gets its own server (tests/e2e/test.ts).
 */
export default defineConfig({
  testDir: 'tests/e2e',
  // Test FILES run in parallel, each worker with its own show server (tests/e2e/test.ts); tests within a file
  // stay in order. E2E_WORKERS overrides the worker count (1 = the old serial run).
  fullyParallel: false,
  workers: Number(process.env.E2E_WORKERS ?? 2),
  timeout: 240_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  globalSetup: './tests/e2e/global-setup.ts',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // A stuck click fails in seconds with a clear error (never hangs to the test timeout).
    actionTimeout: 15_000,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    // Safari engine coverage for touch reordering, numeric input, reconnects and layouts.
    // Automated WebKit is NOT a substitute for testing on a physical iPhone.
    { name: 'webkit', use: { browserName: 'webkit' }, grep: /@webkit/ },
  ],
});
