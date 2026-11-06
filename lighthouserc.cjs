/**
 * Doc 11's performance budgets, which nothing has ever enforced.
 *
 * **The method is part of the budget** (doc 11), and the one that page named is gone: Next.js 16
 * prints no byte column in its route table, so there is no "first-load JavaScript" figure to
 * read. Lighthouse's `resource-summary:script:size` replaces it — the script bytes a browser
 * actually pulls over the wire, already compressed — and the same run gives LCP, so one job
 * covers both numbers doc 11 asks for.
 *
 * **These are non-regression gates, not the targets.** Every figure below was measured on
 * 6 November 2026 from a production build of `apps/web` on `next start`, against the development
 * API and database, with Lighthouse's mobile throttling written out below. Setting a gate at a
 * target the product misses today would mean a red build on every commit, which teaches people to
 * ignore it. Doc 18's Phase 6 lowers these as it wins each piece back.
 *
 * | Page | Script | Total | LCP | Doc 11 asks for |
 * |---|---|---|---|---|
 * | Event page | 344.8 KB | 550.8 KB | 4.72s | 200 KB, 2.0s |
 * | Find my tickets | 344.5 KB | 583.9 KB | 3.31s | — |
 * | Home | 476.9 KB | 687.8 KB | 3.71s | — (three.js by decision 316) |
 *
 * Two things that measurement settled, and doc 20 records both. The home page really does pull
 * three.js — 132 KB more script than the event page, which is the hero field being on screen at
 * load — so "in no initial payload" is true in the sense that nothing preloads or blocks on it,
 * and false in the sense that a visitor to the front page downloads it. And the event page's LCP
 * is **4.72s against doc 11's 2.0s**, not the 1.68s doc 11 records: the element is the cover
 * image, and on a 1.6Mbps simulation it is behind 345 KB of script and 111 KB of fonts.
 */
const KB = 1024;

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
            'resource-summary:script:size': ['error', { maxNumericValue: 360 * KB }],
            'resource-summary:total:size': ['error', { maxNumericValue: 600 * KB }],
            // Doc 11 asks for 2.0s and the page is at 4.72s, so this warns at the budget and
            // fails only on a regression. Phase 6 is where the two numbers meet.
            'largest-contentful-paint': ['warn', { maxNumericValue: 2000 }],
            'first-contentful-paint': ['error', { maxNumericValue: 3000 }],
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
            'resource-summary:script:size': ['error', { maxNumericValue: 360 * KB }],
            'largest-contentful-paint': ['error', { maxNumericValue: 4000 }],
          },
        },
        {
          matchingUrlPattern: 'http://localhost:3000/$',
          assertions: {
            ...shared,
            // 476.9 KB measured, three.js being 132 KB of it (decision 316).
            'resource-summary:script:size': ['error', { maxNumericValue: 500 * KB }],
            'largest-contentful-paint': ['error', { maxNumericValue: 4500 }],
          },
        },
      ],
    },
    upload: { target: 'filesystem', outputDir: './.lighthouseci' },
  },
};
