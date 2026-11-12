/**
 * The door app's internal boundaries. Its components are flat, because there is one screen, so the
 * rules here guard what matters at a gate instead: the offline store and the scan rules.
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */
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
      severity: 'error',
      from: { pathNot: '^src/app/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'lib-has-no-components',
      comment: 'lib/ holds the scan and sync rules, which are tested without a renderer.',
      severity: 'error',
      from: { path: '^src/lib/' },
      to: { path: ['^src/components/', '^src/app/', 'node_modules/@heroui/'] },
    },
    {
      name: 'ui-package-not-bypassed',
      severity: 'error',
      from: {},
      to: { path: 'packages/(ui|contracts|i18n|api-client)/src/' },
    },
    {
      name: 'the-vault-owns-the-database',
      comment:
        'Everything a phone keeps is encrypted on the way in and out, which only the vault does. ' +
        'A second module opening the database would be a second way to write a name or a door ' +
        'code in the clear.',
      severity: 'error',
      from: { pathNot: '^src/lib/vault\\.ts$' },
      to: { path: 'node_modules/idb/' },
    },
    {
      name: 'scan-rules-stay-offline',
      comment:
        'What a scan decides must not depend on reaching the API, because a gate often cannot. ' +
        'The rules take what they are given and the screen does the talking to the server.',
      severity: 'error',
      from: { path: '^src/lib/(door-state|verify)\\.ts$' },
      // By package name too: see the storefront's `a-buyer-is-never-quoted-here`.
      to: {
        path: ['^@mela/api-client$', 'node_modules/@mela/api-client/', '^packages/api-client/'],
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
