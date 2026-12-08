import { defineConfig } from '@playwright/test';

export const E2E_PORT = 3200;
export const E2E_PIN = '135790';

/**
 * End-to-end tests drive five independent browser contexts (TV, host, three
 * contestants) against a real server built from this repo, with shortened
 * timers (QB_TEST_TIMINGS=1). Tests share one server, so they run serially.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 240_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    // Safari engine coverage for touch reordering, numeric input, reconnects and layouts.
    // Automated WebKit is NOT a substitute for testing on a physical iPhone.
    { name: 'webkit', use: { browserName: 'webkit' }, grep: /@webkit/ },
  ],
  webServer: {
    command: `rm -rf data/e2e && npx vite build && npx tsx server/index.ts`,
    url: `http://localhost:${E2E_PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      PORT: String(E2E_PORT),
      QB_DATA_DIR: 'data/e2e',
      HOST_PIN: E2E_PIN,
      QB_TEST_TIMINGS: '1',
      QB_NO_CAFFEINATE: '1',
      // Owner trailers/narrations stay out of the shared e2e server (fallback paths); phase21.spec spawns its own with real-format test media.
      QB_SHOW_MEDIA_DIR: 'data/e2e-show-media',
      // Phase 3.1: the shared server keeps 06B switched on (its tests) and HTTP only; phase31.spec spawns the default show (06B off, HTTPS on).
      QB_DISABLED_GAMES: '',
      QB_HTTPS: '0',
    },
  },
});
