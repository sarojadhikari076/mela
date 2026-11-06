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
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    // Every spec runs as someone who asked for less movement. It is the honest setting for a
    // suite that asserts behaviour rather than pixels: nothing waits on an animation, nothing
    // races one, and the hero field behind the auth pages renders a single still frame instead
    // of running a sixty-a-second loop on every page a test signs in through. That loop is what
    // tipped the slowest spec past its minute: it signs in three times and polls a mailbox.
    //
    // The cost is honest too, and doc 20 records it: no browser test exercises the field moving.
    reducedMotion: 'reduce',
    baseURL: process.env.DOOR_URL ?? 'http://localhost:3002',
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
  },
});
