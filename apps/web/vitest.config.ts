import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

/**
 * Doc 18's Phase 5, item 5. The storefront's components, rendered in a real browser.
 *
 * **Why a browser and not jsdom.** Everything here is HeroUI, which is React Aria underneath, and
 * React Aria decides what it does from what the browser reports: focus, pointer type, computed
 * styles, `aria-activedescendant` as a list is walked. jsdom answers those questions with
 * approximations, and a test that passes against an approximation tells a buyer nothing. The same
 * reason the dashboard's own guardrails stayed pure and everything that renders went to Playwright
 * (`apps/dashboard/vitest.config.ts`).
 *
 * **Why this is not more e2e.** `apps/dashboard/e2e` drives a production build through a real
 * checkout, which is right for a journey and wrong for a case: a hold that runs out needs fifteen
 * real minutes, and a promo code refused for the wrong event needs a second event seeded. Here
 * both are a prop. So the division is: a journey a buyer takes is e2e, and a state a buyer can
 * reach is a component test.
 *
 * It needs the Chromium that `pnpm test:e2e` already asks for:
 * `pnpm --filter @mela/web exec playwright install chromium`.
 */
export default defineConfig({
  /**
   * Next.js inlines `process.env.NEXT_PUBLIC_*` at build time and there is no `process` in a
   * browser, so `src/lib/browser-api.ts` throws without this. Empty means same-origin, which is
   * what lets msw intercept the request at all.
   */
  define: { 'process.env.NEXT_PUBLIC_API_URL': '""' },
  /**
   * msw's worker script has to be served from the page's own origin, and `next build` copies
   * everything in `public/` into the deployed site — so `msw init public` would ship a request
   * interceptor to buyers. It does nothing unless something registers it, and it is still not
   * something a ticket buyer should be able to fetch. Here instead, served only while tests run,
   * and `package.json`'s `msw.workerDirectory` points at this folder so `msw init` keeps it here.
   */
  publicDir: 'test/public',
  optimizeDeps: {
    /**
     * Named so Vite does not discover them mid-run and reload the page under a test, which it
     * warns about and which would be a flake on every cold cache — so, in CI, every run.
     * `@casl/ability` reaches here through `@mela/contracts` rather than directly, so it
     * is named through its importer, which is how Vite can resolve it.
     */
    include: [
      '@gravity-ui/icons',
      'zod',
      'react',
      'react-dom/client',
      '@mela/contracts > @casl/ability',
      // The code slots' own library, found through HeroUI the first time a spec renders one.
      '@heroui/react > input-otp',
    ],
  },
  test: {
    include: ['src/**/*.spec.{ts,tsx}'],
    setupFiles: ['./test/setup.ts'],
    /**
     * Two files at a time, not one per core (decision 1147). Each file runs in a same-origin frame
     * of one page, so every file shares Chromium's one renderer thread: more files at once add no
     * speed, only waiting. Measured on the Mac: two, three and seven files all finish in 9-10
     * seconds idle, but the slowest test goes from 0.4 to 1.4 seconds. Beside `pnpm check`'s
     * other tasks the gap decides the run: at seven, four tests ran past the 15-second limit at
     * 17-24 seconds; at two, none took over 4.
     */
    maxWorkers: 2,
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      // One tab for the file, not one per test: these are components, and the cost of a context
      // per test file is already most of the run.
      instances: [{ browser: 'chromium' }],
    },
  },
});
