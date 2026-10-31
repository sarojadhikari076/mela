import { defineConfig, devices } from '@playwright/test';

// One account per run, shared with every worker through the environment.
process.env.E2E_EMAIL ??= `e2e-${String(Date.now())}@example.com`;

/** Runs against the real stack, so `pnpm dev` must be running. See docs/11-engineering-standards.md. */
export default defineConfig({
  testDir: 'e2e',
  // Sign-in is rate limited per address, so these run one at a time.
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:3001',
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: 'account.setup.ts', teardown: 'cleanup' },
    { name: 'cleanup', testMatch: 'cleanup.teardown.ts' },
    { name: 'dashboard', dependencies: ['setup'] },
  ],
});
