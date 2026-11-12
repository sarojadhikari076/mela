/**
 * The storefront's internal boundaries.
 *
 * Layers, top to bottom:
 *   app/         Next.js routes. Nothing imports a route.
 *   components/  One folder per area, plus the few components every page uses.
 *   lib/         Pure helpers, the browser client and page data. No components.
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */

/** The areas. Everything else directly under components/ is used by all of them. */
const AREAS = '^src/components/(checkout|event|issues|marketing)/';

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'nothing-imports-routes',
      comment: 'A route is an entry point. Shared content belongs in components/.',
      severity: 'error',
      from: { pathNot: '^src/app/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'area-islands',
      comment:
        'An area never reaches into another area. The checkout and the event page share through ' +
        'the components directly under components/, or through @mela/ui.',
      severity: 'error',
      from: { path: AREAS },
      to: { path: AREAS, pathNot: ['^src/components/$1/', '^src/components/[^/]+$'] },
    },
    {
      name: 'lib-has-no-components',
      comment: 'lib/ is read and tested without a renderer.',
      severity: 'error',
      from: { path: '^src/lib/' },
      to: { path: ['^src/components/', '^src/app/', 'node_modules/@heroui/'] },
    },
    {
      name: 'ui-package-not-bypassed',
      comment: 'Shared code comes from a package, never by reaching into its source.',
      severity: 'error',
      from: {},
      to: { path: 'packages/(ui|contracts|pricing|i18n|api-client)/src/' },
    },
    {
      name: 'a-buyer-is-never-quoted-here',
      comment:
        'Non-negotiable 2 in doc 00: the server calculates every price and the client only shows ' +
        'it. The marketing pages may compute, because their calculator and figures are ' +
        'illustrations, but nothing a buyer pays may be worked out in their browser.',
      severity: 'error',
      from: { path: '^src/components/(checkout|event)/' },
      // A workspace import is reported by its package name, because the cruise stops at the link
      // (`doNotFollow`), so the paths alone never matched and this rule never fired.
      // `scripts/boundaries.test.mjs` plants an import and proves it does now.
      to: { path: ['^@mela/pricing$', 'node_modules/@mela/pricing/', '^packages/pricing/'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['\\.spec\\.tsx?$', '^e2e/'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
