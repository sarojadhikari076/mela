/**
 * The dashboard's internal boundaries, in the shape doc 18's Phase 2 settled on.
 *
 * Layers, top to bottom:
 *   app/            Next.js routes. May import anything below. Nothing imports a route.
 *   components/     One folder per domain area. An area never reaches into another area.
 *   shared/         The cross-area layer every area may use, and which knows no area.
 *                   Its named folders are charts, data, live, shell and forms.
 *   lib/            Pure helpers, with server-only reads, browser-only code and label maps in
 *                   their own folders. Testable with no renderer.
 *
 * Every rule here is an error at zero violations, so a new violation is a new mistake. Before
 * Phase 2 the cross-area layer was four folders inside `components/` plus 22 loose files beside
 * the areas, and the rules had to name both shapes; now the location says it.
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */

/**
 * The one cross-area import the domain itself asks for. Doc 05: a guest is an order, so `orders`
 * owns the table and the guest list shows a guest by opening the order drawer. Phase 2 split that
 * drawer into a shell and its sections, and the guest list still opens the whole drawer.
 */
const ORDER_DRAWER = '^src/components/orders/order-drawer\\.tsx$';

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'No circular dependencies, between areas or inside one.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'nothing-imports-routes',
      comment:
        'A route is an entry point. When two routes need the same thing, it belongs in the ' +
        'cross-area layer, not in one of their page files.',
      severity: 'error',
      from: { pathNot: '^src/app/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'shared-knows-no-area',
      comment:
        'The cross-area layer is the bottom of the component graph. A table, chart or field that ' +
        "needs one area's code is not shared, and belongs in that area.",
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: '^src/components/' },
    },
    {
      name: 'area-islands',
      comment:
        'An area never reaches into another area. Shared code goes to shared/, and a helper with ' +
        'no renderer goes to lib/.',
      severity: 'error',
      from: { path: '^src/components/([^/]+)/' },
      to: { path: '^src/components/', pathNot: [ORDER_DRAWER, '^src/components/$1/'] },
    },
    {
      name: 'lib-has-no-components',
      comment:
        'lib/ is read and tested without a renderer. React itself is allowed, because server ' +
        "reads use React's `cache`, but a component never is.",
      severity: 'error',
      from: { path: '^src/lib/' },
      to: { path: ['^src/components/', '^src/shared/', '^src/app/', 'node_modules/@heroui/'] },
    },
    {
      name: 'pure-lib-stays-pure',
      comment:
        'A helper directly under lib/ runs anywhere, so it may not reach into lib/server/, which ' +
        'reads `next/headers`, or lib/browser/, which touches `window`. The dependency goes the ' +
        'other way: those two import the pure helpers.',
      severity: 'error',
      from: { path: '^src/lib/[^/]+\\.ts$' },
      to: { path: '^src/lib/(server|browser)/' },
    },
    {
      name: 'server-and-browser-never-meet',
      comment:
        'A server read has no `window` and browser code has no request headers, so neither half ' +
        'may import the other. Anything both need is a pure helper under lib/.',
      severity: 'error',
      from: { path: '^src/lib/server/' },
      to: { path: '^src/lib/browser/' },
    },
    {
      name: 'ui-package-not-bypassed',
      comment: 'Shared components come from @ticketpulse/ui, never by reaching into its source.',
      severity: 'error',
      from: {},
      to: { path: 'packages/(ui|contracts|pricing|i18n|api-client)/src/' },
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
