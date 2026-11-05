import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    /**
     * `#core/*` is a Node subpath import, and `package.json` points it at the build output, which
     * is what the compiled entry points need. Vitest runs the TypeScript, so it asks for the
     * `source` condition instead. `.dependency-cruiser.cjs` does the same, for the same reason.
     */
    conditions: ['source', 'import', 'module', 'browser', 'default'],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['test/**/*.test.ts'],
          globalSetup: ['test/support/global-setup.ts'],
          setupFiles: ['test/support/env.ts'],
          hookTimeout: 60_000,
          testTimeout: 30_000,
        },
      },
    ],
  },
});
