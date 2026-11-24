import { defineConfig, devices } from '@playwright/test';

/**
 * Runs against the real stack. `pnpm test:e2e` starts production builds and runs files side by
 * side, and `pnpm test:e2e:dev` runs one at a time against `pnpm dev`. See doc 11.
 */
export default defineConfig({
  testDir: 'e2e',
  // One at a time against a dev server, which compiles pages as they're asked for. The production
  // run sets more, because nothing compiles and rate limits are off locally (doc 14, decision 285).
  workers: Number(process.env.E2E_WORKERS ?? 1),
  // Generous, so a busy machine is slower rather than failing. A real problem still fails. The
  // test's own limit is twice Playwright's default, so a few slow steps don't add up to a failure.
  expect: { timeout: 10_000 },
  timeout: 60_000,
  // Once more for a failure, in the production run only (`scripts/e2e.sh`): a test that then passes
  // is reported as flaky rather than failing the run, and the gate names it (decision 1102). A test
  // that fails both times still fails.
  retries: Number(process.env.E2E_RETRIES ?? 0),
  // The gate reads which tests were flaky from this report, beside the list a person reads.
  reporter: process.env.E2E_REPORT_DIR
    ? [['list'], ['json', { outputFile: `${process.env.E2E_REPORT_DIR}/door.json` }]]
    : 'list',
  use: {
    ...devices['Pixel 7'],
    // Every spec runs as someone who asked for less movement. It is the honest setting for a
    // suite that asserts behaviour rather than pixels: nothing waits on an animation, and nothing
    // races one. The cost is that no browser test here sees the app's own motion.
    reducedMotion: 'reduce',
    baseURL: process.env.DOOR_URL ?? 'http://localhost:3002',
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
  },
});
