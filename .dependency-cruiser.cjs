/**
 * Which package may import which, across the whole repository. Doc 05 sets the direction, and
 * this holds it, so a helper can't land in the wrong package unnoticed.
 *
 * The order, bottom to top:
 *   config                      Build and lint presets. Depends on nothing of ours.
 *   contracts, pricing, db      Leaves. Schemas and words, pure money maths, the Prisma client.
 *   door-core, buyer-core       The door's offline rules and the buyer's basket and checkout
 *                               rules, each over contracts' schemas.
 *   i18n                        Formatting, over pricing's Money.
 *   emails, ui, api-client      Rendering and transport.
 *   apps/*                      The four programs. They share through packages, never directly.
 *
 * A workspace import resolves through a symlink in node_modules, so each rule names both the path
 * it has on disk and the one it is reached by.
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */

/**
 * Every spelling one of our packages appears under. A workspace dependency is reported by its bare
 * specifier, `@mela/pricing`, because pnpm links it and `doNotFollow` stops the cruise at
 * the link; the path forms are there for a file reached directly. Matching only the paths would
 * let every rule pass without ever firing.
 */
const ours = (...names) => {
  const group = names.length === 1 ? names[0] : `(${names.join('|')})`;

  return [`^@mela/${group}$`, `^packages/${group}/`, `node_modules/@mela/${group}/`];
};

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'No cycles between packages, or inside one.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'contracts-is-a-leaf',
      comment:
        'contracts holds the Zod schemas and the words shown for an enum. Everything depends on ' +
        'it, so it may depend on nothing of ours, or the graph has no bottom.',
      severity: 'error',
      from: { path: '^packages/contracts/' },
      to: { path: ours('(?!contracts|config)[a-z-]+') },
    },
    {
      name: 'pricing-is-pure',
      comment:
        'Pure money maths, with property tests. No schemas, no database, no React: doc 11 says ' +
        'money goes through this one type, so nothing may make it hard to call.',
      severity: 'error',
      from: { path: '^packages/pricing/' },
      to: {
        path: [...ours('(?!pricing|config)[a-z-]+'), 'node_modules/(react|@prisma)/'],
      },
    },
    {
      name: 'door-rules-stay-offline',
      comment:
        'What a scan decides must not depend on reaching the API, because a gate often cannot ' +
        '(decision 1003). The rules take what they are given, and each door does the talking to ' +
        'the server; they read the schemas and nothing else of ours, and no React.',
      severity: 'error',
      from: { path: '^packages/door-core/' },
      to: {
        path: [...ours('(?!door-core|contracts|config)[a-z-]+'), 'node_modules/react/'],
      },
    },
    {
      name: 'buyer-rules-are-plain',
      comment:
        'The basket and checkout rules the storefront and Mela share (doc 23). They take what ' +
        'the API published and price nothing themselves; they read the schemas and nothing else ' +
        'of ours, and no React, so either app can run them.',
      severity: 'error',
      from: { path: '^packages/buyer-core/' },
      to: {
        path: [...ours('(?!buyer-core|contracts|config)[a-z-]+'), 'node_modules/react/'],
      },
    },
    {
      name: 'db-is-not-a-domain',
      comment: 'The Prisma client and the schema. Business rules live in apps/api, above it.',
      severity: 'error',
      from: { path: '^packages/db/' },
      to: { path: ours('(?!db|config)[a-z-]+') },
    },
    {
      name: 'ui-has-no-server',
      comment:
        'Components run in a browser. Reaching the database, the API or an email template from ' +
        'here would put server code in every page that renders one.',
      severity: 'error',
      from: { path: '^packages/ui/' },
      to: { path: ours('db', 'api-client', 'emails') },
    },
    {
      name: 'emails-render-only',
      comment:
        'A template is given its data. It never reads the database or calls the API, so an email ' +
        'can be rendered in a test from a fixture, which is how all 59 of them are checked.',
      severity: 'error',
      from: { path: '^packages/emails/' },
      to: { path: ours('db', 'api-client', 'ui') },
    },
    {
      name: 'no-app-to-app',
      comment: 'Two apps share through a package, never by reaching into each other.',
      severity: 'error',
      from: { path: '^apps/([^/]+)/' },
      to: { path: '^apps/', pathNot: '^apps/$1/' },
    },
    {
      name: 'frontends-never-import-the-api',
      comment:
        'The browser talks to the API over HTTP, through the generated client. Importing its code ' +
        'would put NestJS, Prisma and the Stripe key in a bundle.',
      severity: 'error',
      from: { path: '^apps/(web|dashboard|door)/' },
      to: { path: '^apps/api/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: {
      path: ['\\.spec\\.tsx?$', '\\.test\\.ts$', '/dist/', '/generated/', '^apps/[^/]+/e2e/'],
    },
    tsPreCompilationDeps: true,
  },
};
