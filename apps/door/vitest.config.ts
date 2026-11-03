import { defineConfig } from 'vitest/config';

/** Only the pure offline rules run here. The browser parts are covered by Playwright. */
export default defineConfig({ test: { include: ['src/**/*.spec.ts'] } });
