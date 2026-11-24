import { defineConfig } from 'vitest/config';

/**
 * A buyer's and a family's rules, shared by the storefront and Mela: checkout totals, gifts, households.
 * Floors just under what the specs cover today (decision 1068), so `pnpm coverage` fails if a
 * rule is added without its tests. Raise them as coverage rises; never lower one to pass.
 */
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/index.ts'],
      thresholds: { statements: 92, branches: 85, functions: 90, lines: 92 },
    },
  },
});
