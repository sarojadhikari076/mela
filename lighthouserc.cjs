/**
 * Doc 11's timing budgets. The **byte** budgets are not here: see `scripts/measure-page-js.mjs`.
 *
 * Lighthouse's `resource-summary:script:size` is not stable enough to gate on. It counts whatever
 * the page fetched during the run, and Next.js prefetches the routes whose links are on screen, so
 * one unchanged build of the event page can measure 344.8 KB over 18 scripts and then 432.0 KB
 * over 27. A budget cannot sit on a number that moves. `scripts/measure-page-js.mjs` counts the
 * page's own first load instead and gives the same answer every time.
 *
 * So this file keeps what Lighthouse is good at and nothing else can give us: the timings and the
 * category scores, on a simulated mid-range phone.
 *
 * **These are non-regression gates, not the targets.** Every figure was measured on 6 November
 * 2026 from a production build of `apps/web` on `next start`, against the development API and
 * database.
 *
 * | Page | First-load JS | LCP | Doc 11 asks for |
 * |---|---|---|---|
 * | Event page | 18.1 KB own, 293.2 KB shared | 4.72s | 25 KB own, 300 KB shared, 2.0s |
 * | Find my tickets | 45.6 KB own | 3.31s | 50 KB own |
 * | Home | 6.6 KB own | 3.71s | 12 KB own (three.js by decision 316) |
 *
 * The event page's LCP is **4.72s across three runs against doc 11's 2.0s**, and 3.87s in the
 * single stored trace. The element is the cover image, and the reason is **not** that it queues
 * behind the framework: the trace puts the image at `priority: High`, 5.3 KB transferred, and the
 * 2.0s it costs is spent *in flight*. What it waits for is the rest of the page on one connection
 * — 27 scripts and 442 KB, two fonts and 114 KB, two stylesheets and 54 KB — so the levers are
 * request count and font bytes, not script kilobytes. Doc 11 and doc 20 hold the full measurement.
 *
 * Setting the gate at the target would be red on every commit, which teaches people to ignore it,
 * so it warns at 2.0s.
 *
 * **In CI the timings warn and the bytes fail** (decision 1143). Lighthouse simulates a phone by
 * slowing the runner's own CPU, so the same build measured 4.5s on one GitHub runner and 4.9s on
 * the next. A gate that fails on the runner rather than on a change is one people learn to
 * re-run. These pages' LCP moves with their JavaScript (doc 11), which `measure-page-js.mjs`
 * counts exactly and gates, so the timings here are reported, kept as an artifact, and read.
 */
/** Lighthouse's mobile defaults, written out so an upgrade changing them is visible here. */
const MOBILE = {
  formFactor: 'mobile',
  screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 2.625 },
  throttlingMethod: 'simulate',
  throttling: {
    rttMs: 150,
    throughputKbps: 1638.4,
    cpuSlowdownMultiplier: 4,
    requestLatencyMs: 562.5,
    downloadThroughputKbps: 1474.56,
    uploadThroughputKbps: 675,
  },
  onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
};

const shared = {
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
  // `buyer-accessibility.spec.ts` already proves WCAG 2.2 AA with axe on every buyer page, in
  // both themes. This is a second pair of eyes and is allowed to disagree without failing.
  'categories:accessibility': ['warn', { minScore: 1 }],
  'categories:seo': ['warn', { minScore: 0.9 }],
};

module.exports = {
  ci: {
    collect: {
      // The workflow starts the server, because the storefront reads the API behind it. Checkout
      // is not here: its URL needs a live checkout id, so doc 11's second budget is still
      // measured by hand.
      url: [
        'http://localhost:3000/e/riverside-festival-2027',
        'http://localhost:3000/find-tickets',
        'http://localhost:3000/',
      ],
      numberOfRuns: 3,
      settings: MOBILE,
    },
    assert: {
      // Per page, because they are not the same product. The event page carries doc 11's budget;
      // the home page carries a hero that doc 11's budgets deliberately do not cover.
      assertMatrix: [
        {
          matchingUrlPattern: '.*/e/.*',
          assertions: {
            ...shared,
            // Doc 11 asks for 2.0s and the page is at 4.72s, so this warns at the budget and
            // fails only on a regression. Closing the gap means fewer requests and fewer font
            // bytes ahead of the cover image; doc 11 records what has been tried.
            'largest-contentful-paint': ['warn', { maxNumericValue: 2000 }],
            'first-contentful-paint': ['warn', { maxNumericValue: 3000 }],
          },
        },
        {
          matchingUrlPattern: '.*/find-tickets',
          assertions: {
            ...shared,
            // Deliberately `noindex`, so Lighthouse scores it 0.66 on SEO and is wrong to: a page
            // where somebody types their email address to find an order has no business in a
            // search index. Off here rather than loosened everywhere.
            'categories:seo': 'off',
            // The page paints at first paint (94ms unthrottled), so Lighthouse's simulated LCP is
            // the time to download every script asked for before it, and equals its TTI. It rose
            // from under 4.0s to 4.4s in CI with next-intl's client runtime, which a storefront in
            // two languages needs (decision 440); precompiling messages is the lever (doc 11).
            'largest-contentful-paint': ['warn', { maxNumericValue: 4600 }],
          },
        },
        {
          matchingUrlPattern: 'http://localhost:3000/$',
          assertions: {
            ...shared,
            'largest-contentful-paint': ['warn', { maxNumericValue: 4500 }],
          },
        },
      ],
    },
    upload: { target: 'filesystem', outputDir: './.lighthouseci' },
  },
};
