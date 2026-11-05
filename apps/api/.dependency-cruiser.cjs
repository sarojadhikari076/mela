/**
 * The module boundary rules from docs/05-system-architecture.md, checked in the
 * commit hook and in CI. A rule nothing checks will decay.
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'No circular dependencies, between modules or inside one.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'module-public-surface',
      comment: "A module imports another module only through that module's index.ts.",
      severity: 'error',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/',
        pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'domain-stays-pure',
      comment: 'domain/ holds plain business rules, with no NestJS, Prisma or HTTP code.',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: {
        path: [
          'node_modules/(@nestjs|@nestjs-cls|@prisma|@thallesp|bullmq|express|nestjs-[^/]+|prisma)/',
          '@ticketpulse/db',
          'packages/db/',
          '^src/modules/[^/]+/(api|application|infrastructure)/',
        ],
      },
    },
    {
      name: 'core-stays-below-modules',
      comment: 'core/ is shared infrastructure, so it must not know about business modules.',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { path: '^src/modules/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.spec\\.ts$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      extensions: ['.ts', '.js'],
      /**
       * `source` comes first so `#core/*` resolves to the TypeScript rather than to the build
       * output `package.json` points Node at. This graph is of the source: without it every
       * `#core/…` edge would silently fail to resolve, and `core-stays-below-modules` would stop
       * seeing the dependencies it exists to judge.
       */
      conditionNames: ['source', 'import', 'require', 'node', 'default', 'types'],
    },
  },
};
