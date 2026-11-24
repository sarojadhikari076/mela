import { defineConfig } from 'vitest/config';

/**
 * The door's offline rules (doc 23): what a phone admits with no signal, its manifest and its queue.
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
      thresholds: { statements: 85, branches: 77, functions: 82, lines: 85 },
    },
  },
});
