import { defineConfig } from 'vitest/config';

/**
 * Only the pure rules and the architecture guardrails run here. Anything that renders is covered
 * by Playwright in `e2e/`, which drives a real browser against a production build.
 */
export default defineConfig({ test: { include: ['src/**/*.spec.ts'] } });
