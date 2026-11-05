/**
 * The dashboard's internal boundaries, in the shape doc 18's Phase 2 is moving towards.
 *
 * Layers, top to bottom:
 *   app/         Next.js routes. May import anything below. Nothing imports a route.
 *   components/  One folder per domain area. An area never reaches into another area.
 *   components/{data,live,charts,shell}
 *                The cross-area layer every area may use, which Phase 2 promotes to shared/.
 *   lib/         Pure helpers, API reads and session. Testable with no renderer.
 *
 * `area-islands` is the only rule here that does not pass yet: it is the specification for the
 * restructure rather than a description of today, and doc 18 records its starting count. Every
 * other rule passes now, so a new violation of one is a new mistake.
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */

/** The cross-area layer. Everything may use it, and it may not reach back into an area. */
const SHARED = '^src/components/(data|live|charts|shell)/';

/**
 * The one cross-area import the domain itself asks for. Doc 05: a guest is an order, so `orders`
 * owns the table and the guest list shows a guest by opening the order drawer. Phase 2 splits that
 * drawer, and if the split leaves a shared shell this exception goes with it.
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
        'The cross-area layer is the bottom of the component graph. A table or a chart that ' +
        "needs one area's code is not shared.",
      severity: 'error',
      from: { path: SHARED },
      to: { path: '^src/components/', pathNot: [SHARED, '^src/components/[^/]+$'] },
    },
    {
      name: 'lib-has-no-components',
      comment:
        'lib/ is read and tested without a renderer. React itself is allowed, because server ' +
        "reads use React's `cache`, but a component never is.",
      severity: 'error',
      from: { path: '^src/lib/' },
      to: { path: ['^src/components/', '^src/app/', 'node_modules/@heroui/'] },
    },
    {
      name: 'ui-package-not-bypassed',
      comment: 'Shared components come from @ticketpulse/ui, never by reaching into its source.',
      severity: 'error',
      from: {},
      to: { path: 'packages/(ui|contracts|pricing|i18n|api-client)/src/' },
    },
    {
      name: 'area-islands',
      comment:
        'An area never reaches into another area. Shared code goes to the cross-area layer, or ' +
        'directly under components/ if it is one file.',
      severity: 'error',
      from: { path: '^src/components/([^/]+)/', pathNot: SHARED },
      to: {
        path: '^src/components/',
        pathNot: [SHARED, ORDER_DRAWER, '^src/components/$1/', '^src/components/[^/]+$'],
      },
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
