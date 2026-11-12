import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    /**
     * `#core/*` is a Node subpath import, and `package.json` points it at the build output —
     * `"default": "./dist/core/*.js"` — which is what the compiled entry points need. A test must
     * run the TypeScript instead, and this alias is what makes it.
     *
     * **`resolve.conditions` silently does nothing here.** It is Vite's *client* environment —
     * browser mode and jsdom. A project in the `node` environment resolves through
     * `ssr.resolve.conditions`, which defaults to `import` and `default` and inherits nothing from
     * here, so a `source` condition is never asked for and **every suite would run
     * `dist/core/**`**. Setting `ssr.resolve.conditions` is the documented fix and breaks suites
     * with `Class extends value [object Module] is not a constructor`, because the condition
     * reaches every dependency and not just ours. Doc 14, decision 335.
     *
     * So the mapping is written out for the one specifier `package.json` declares, and nothing
     * else moves. `.dependency-cruiser.cjs` states the same mapping, for the same reason.
     */
    alias: [
      {
        find: /^#core\/(.*)\.js$/,
        replacement: fileURLToPath(new URL('./src/core/$1.ts', import.meta.url)),
      },
    ],
  },
  test: {
    /**
     * Doc 18's Phase 5, item 7. **Floors, not aspirations**: each number is the integer floor of
     * what the suites measured on 7 November 2026, so a fall fails and a rise has to be recorded
     * here, which makes the diff the evidence. Same bargain as `.eslint-ratchet.json`.
     *
     * Only the areas doc 18 names are gated — money, inventory, auth, tenancy — plus a floor for
     * everything. A threshold on a module nobody has thought about is a number somebody raises to
     * make a build pass.
     *
     * `perFile` is off deliberately, here and per glob: these are areas, and one thin file with
     * an uncovered branch should not be the thing that stops a release. Vitest counts a
     * glob-matched file toward the global numbers as well, unlike Jest.
     *
     * The run spans both projects, because the money and tenancy paths are proved against real
     * Postgres and not in a unit. So `pnpm coverage` needs Docker, exactly as
     * `pnpm test:integration` does.
     */
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      include: ['src/**/*.ts'],
      /**
       * `index.ts` is a module's public surface and `*.module.ts` is a Nest provider list; both
       * are declarations, and counting them only moves the number. The entry points are excluded
       * because `main-*.ts` boots a process, which a test must not.
       */
      exclude: [
        'src/**/*.spec.ts',
        'src/**/index.ts',
        'src/**/*.module.ts',
        'src/main-http.ts',
        'src/main-worker.ts',
        'src/instrument.ts',
        'src/openapi.ts',
      ],
      thresholds: {
        statements: 94,
        branches: 81,
        functions: 95,
        lines: 94,

        // Money. `payments` is the lowest of the four because `stripe-gateway.ts` has error
        // branches that need Stripe itself to fail; the rest of it is well covered.
        'src/modules/payments/**': { statements: 84, branches: 69, functions: 84, lines: 84 },
        'src/modules/refunds/**': { statements: 96, branches: 85, functions: 95, lines: 97 },
        'src/modules/orders/**': { statements: 98, branches: 90, functions: 98, lines: 98 },
        'src/modules/checkout/**': { statements: 96, branches: 85, functions: 96, lines: 96 },
        // What Mela owes organisers and who it pays (decisions 463 and 464).
        'src/modules/payouts/**': { statements: 95, branches: 82, functions: 100, lines: 95 },

        // Inventory. The database constraint is the last guard, and this is everything above it.
        'src/modules/inventory/**': { statements: 99, branches: 88, functions: 100, lines: 99 },

        // Auth. `core/authorization` is the deny-by-default policy layer, and it is at 100: a
        // line of it nothing exercises is a rule nobody has checked.
        'src/core/authorization/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/modules/identity/**': { statements: 88, branches: 66, functions: 87, lines: 90 },

        // Tenancy. Doc 00's rule 5, and the client that makes it true rather than hoped for.
        'src/core/tenancy/**': { statements: 94, branches: 85, functions: 100, lines: 94 },
      },
    },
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
