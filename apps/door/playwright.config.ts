import { defineConfig, devices } from '@playwright/test';

/** Runs against the real stack, so `pnpm dev` must be running. See docs/11-engineering-standards.md. */
export default defineConfig({
  testDir: 'e2e',
  // Sign-in is rate limited per address, so these run one at a time.
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:3002',
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
  },
});
