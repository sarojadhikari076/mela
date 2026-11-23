/**
 * An Expo app's layers (doc 23), the dashboard's four: routes, areas, shared, lib. Each may import
 * only the layers below it, and an area never reaches into another. Mela and Mela Business both.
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
      comment: 'Expo Router owns src/app: a route is reached by navigation, never by import.',
      severity: 'error',
      from: { pathNot: '^src/app/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'areas-stay-apart',
      comment: 'An area never reaches into another; what two areas share moves to src/shared.',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/', pathNot: '^src/features/$1/' },
    },
    {
      name: 'shared-knows-no-area',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: ['^src/features/', '^src/app/'] },
    },
    {
      name: 'lib-has-no-components',
      comment: 'lib/ holds plain functions, tested without a renderer.',
      severity: 'error',
      from: { path: '^src/lib/' },
      to: { path: ['^src/features/', '^src/shared/', '^src/app/'] },
    },
    {
      name: 'packages-not-bypassed',
      comment:
        'A shared package is reached by its name and built entry, never its source. ' +
        '@mela/native is the exception: Metro compiles its source, so its exports name it.',
      severity: 'error',
      from: {},
      to: { path: 'packages/[^/]+/src/', pathNot: 'packages/native/src/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['\\.test\\.tsx?$'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      conditionNames: ['react-native', 'import', 'require', 'default'],
      extensions: [
        '.ios.tsx',
        '.native.tsx',
        '.tsx',
        '.ios.ts',
        '.native.ts',
        '.ts',
        '.js',
        '.json',
      ],
    },
  },
};
