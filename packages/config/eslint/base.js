import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import importX from 'eslint-plugin-import-x';
import playwright from 'eslint-plugin-playwright';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Files that exist to exercise the code, where some rules are deliberately relaxed: a test double
 * needs casts a shipped file must never use. Doc 18's guardrail set says which and why.
 */
export const TEST_FILES = [
  '**/*.spec.{ts,tsx}',
  '**/*.test.{ts,tsx}',
  '**/test/**/*.{ts,tsx}',
  '**/e2e/**/*.{ts,tsx}',
];

/**
 * The rules doc 11 states in prose and nothing used to check. Every one of these measured zero
 * violations when it was added, so each is a lock on a habit the codebase already keeps rather
 * than a backlog. See docs/18-codebase-hardening-plan.md for the measurements.
 */
export const CHECKED_STANDARDS = {
  // "No `any` without a written reason" (doc 11). Zero in shipped code today, and a cast through
  // `unknown` is the same escape by another name. Tests override this below.
  'no-restricted-syntax': [
    'error',
    {
      selector: 'TSAsExpression > TSAnyKeyword',
      message: 'Give this a real type. If it truly has to be `any`, write why in a comment above.',
    },
    {
      selector: 'TSAsExpression > TSUnknownKeyword',
      message: 'A cast through `unknown` defeats the checker. Narrow it, or parse it with Zod.',
    },
    /**
     * An argument shape written in the parameter list has no name, so nothing can refer to it and
     * the next caller writes it out again. Phase 2 named all 422 of these: a component's gets
     * `<Name>Props` and anything else `<Name>Args`, declared above the function it belongs to.
     */
    {
      selector: 'TSParameterProperty > Identifier > TSTypeAnnotation > TSTypeLiteral',
      message:
        'Name this shape above the class: `type <Thing>Args = { … }`, then use the name here.',
    },
    {
      selector:
        ':matches(FunctionDeclaration, FunctionExpression, ArrowFunctionExpression, TSDeclareFunction, TSFunctionType, TSMethodSignature, MethodDefinition, TSEmptyBodyFunctionExpression) > :matches(Identifier, ObjectPattern, ArrayPattern, AssignmentPattern, RestElement) > TSTypeAnnotation > TSTypeLiteral',
      message:
        'Name this shape above the function: `type <Name>Props = { … }` for a component, ' +
        '`type <Name>Args = { … }` otherwise, then use the name here.',
    },
    /**
     * Six arguments means the next caller has to count commas, and the convention from the named
     * shapes above applies: bundle them into a `<Name>Args` object.
     *
     * A **constructor** is excluded, because in NestJS a constructor's parameters are the
     * collaborators the framework injects, not arguments anybody writes at a call site: 37 of the
     * 42 hits `max-params` gave were those. A class with eleven collaborators is doing too much,
     * which is true and worth fixing, but `max-lines` is the rule that says so — saying it twice
     * would mean no service file could be touched without a constructor refactor first.
     */
    {
      selector:
        ":matches(FunctionDeclaration, FunctionExpression, ArrowFunctionExpression, TSDeclareFunction)[params.length>5]:not(MethodDefinition[kind='constructor'] > FunctionExpression)",
      message:
        'More than five arguments. Bundle them into a named `<Name>Args` object, as Phase 2 did ' +
        'for every inline parameter shape.',
    },
  ],
  /**
   * Doc 18's Phase 1 listed this at 35 violations and expected a ratchet. Measured properly it is
   * **zero**, so it is an error like the rest of this set — but only once the vocabulary that is
   * not ours is left alone, and that is most of the rule's configuration:
   *
   * - **Every key and method of an object or type**, because those names come from somewhere else
   *   far more often than from us: Prisma's `_sum` and `_count`, Turnstile's `expired-callback`,
   *   the kebab-case email template names that Resend sees as tags, and a `Record` keyed by a
   *   contract's enum values. A first pass without these flagged 50 things and every one of them
   *   was a name we do not own.
   * - **`UPPER_CASE` on a parameter**, for the destructured environment: `{ NODE_ENV }` and
   *   `{ STRIPE_SECRET_KEY }` are shouted by universal convention, which `env.ts` follows.
   * - **`PascalCase` on a variable, function and parameter**, because a React component is one.
   *
   * What is left is the part that is ours: a type is `PascalCase`, a value is `camelCase` or a
   * constant, an enum member is shouted. An `I`-prefixed interface or a `snake_case` local now
   * fails the build.
   */
  '@typescript-eslint/naming-convention': [
    'error',
    { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
    {
      selector: 'variable',
      format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
      leadingUnderscore: 'allow',
    },
    { selector: 'function', format: ['camelCase', 'PascalCase'] },
    {
      selector: 'parameter',
      format: ['camelCase', 'PascalCase', 'UPPER_CASE'],
      leadingUnderscore: 'allow',
    },
    { selector: 'parameterProperty', format: ['camelCase'], trailingUnderscore: 'allow' },
    { selector: 'typeLike', format: ['PascalCase'] },
    { selector: 'typeParameter', format: ['PascalCase'] },
    { selector: 'enumMember', format: ['UPPER_CASE'] },
    {
      selector: [
        'objectLiteralProperty',
        'objectLiteralMethod',
        'typeProperty',
        'typeMethod',
        'classProperty',
      ],
      format: null,
    },
    { selector: 'import', format: ['camelCase', 'PascalCase'] },
  ],
  // Pino is the only logger (doc 10). A stray console line reaches no log aggregator.
  'no-console': 'error',
  'max-depth': ['error', 4],
  // Protects the state machines in doc 06: adding a status now fails every switch that forgot it.
  '@typescript-eslint/switch-exhaustiveness-check': [
    'error',
    { considerDefaultExhaustiveForUnions: true },
  ],
  '@typescript-eslint/consistent-type-imports': [
    'error',
    { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
  ],
  '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
  '@typescript-eslint/method-signature-style': ['error', 'property'],
  '@typescript-eslint/prefer-readonly': 'error',
  '@typescript-eslint/require-array-sort-compare': ['error', { ignoreStringArrays: true }],
  /**
   * The written answer to "why do imports end in .js?". Everything here compiles with `tsc` under
   * `nodenext`, which never rewrites a specifier, so a relative import has to name the file that
   * will exist at runtime. All 1,218 in `apps/api` and all 260 across the packages already do.
   * The three Next.js apps are bundled instead, and `eslint/next.js` reverses this for them.
   */
  'import-x/extensions': ['error', 'always', { ignorePackages: true }],
  'import-x/no-duplicates': 'error',
  /**
   * The order the repository already wrote by hand: Node's own modules, then everything from
   * `node_modules` including our `@mela/*` packages, then `apps/api`'s `#core/*` subpath
   * imports, then parent and then sibling imports, each block sorted and separated by a blank
   * line. It is entirely auto-fixable, which is why it is an error rather than a ratchet: Phase
   * 2's folder moves rewrote 500 relative paths, and a rule that sorts them means a move can never
   * leave a file's imports in the order the old paths happened to fall in.
   */
  'import-x/order': [
    'error',
    {
      groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
      pathGroups: [{ pattern: '#core/**', group: 'internal' }],
      'newlines-between': 'always',
      alphabetize: { order: 'asc', caseInsensitive: true },
    },
  ],
  'unicorn/prefer-node-protocol': 'error',
  /**
   * Every one of the 844 source files is already kebab-case, so this only has to keep it that way.
   * The ignored shapes are Next.js route conventions, where the folder name is not ours to choose:
   * `[eventSlug]` is the name the param arrives under in code, `(app)` groups routes without
   * appearing in the URL, and `@crumbs` is a parallel route slot.
   */
  'unicorn/filename-case': [
    'error',
    { case: 'kebabCase', ignore: [/^\[.+\]$/u, /^\(.+\)$/u, /^@.+$/u] },
  ],
};

/**
 * Doc 18's ratchets. Unlike `CHECKED_STANDARDS`, these did **not** measure zero, so each is a
 * warning rather than an error — and `lint-staged.config.mjs` runs `eslint --max-warnings 0` per
 * workspace on the files in a commit. So the whole repository stays green while the count falls,
 * and a file cannot be touched without being left clean. That is the mechanism slice 1 built, and
 * this is what it was built for.
 *
 * Each number below is what the rule measured on 6 November 2026. They only go down:
 * `ratchets.spec.js` in this package counts them again and fails if one rises.
 */
export const RATCHETED = {
  /**
   * `{count && <Thing/>}` renders a literal `0` when the count is zero, which is exactly the case
   * a ticketing product hits — no orders, no guests, nothing left. The default `validStrategies`
   * accepts a ternary or a real boolean coercion, both of which say what was meant.
   */
  '@typescript-eslint/strict-boolean-expressions': [
    'warn',
    {
      // The relaxed form doc 18 chose: it keeps the one real bug class, truthiness on a nullable
      // number, which matters for a zero quantity and a zero price, and drops the 407 others.
      allowString: true,
      allowNumber: false,
      allowNullableObject: true,
      allowNullableBoolean: true,
      allowNullableString: true,
      allowAny: false,
    },
  ],
  'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
  'max-lines-per-function': ['warn', { max: 100, skipBlankLines: true, skipComments: true }],
  complexity: ['warn', { max: 12 }],
  /**
   * Six arguments means the next caller has to count commas. The convention from Phase 2's named
   * shapes applies: bundle them into a `<Name>Args` object.
   *
   * A **constructor** is excluded, because in NestJS a constructor's parameters are the
   * collaborators the framework injects, not arguments anybody writes at a call site. 37 of the
   * 42 hits were those. A class with eleven collaborators is doing too much, which is true and
   * worth fixing — but `max-lines` is the rule that says so, and saying it twice would mean no
   * service file could be touched without a constructor refactor first.
   */
  'max-params': 'off',
};

export const base = defineConfig(
  // Build and test output. `test-results` is here because opening a Playwright trace unpacks the
  // page's own sources into it, and a failed run would then fail the next lint as well.
  globalIgnores([
    '**/dist/**',
    '**/.next/**',
    '**/coverage/**',
    '**/generated/**',
    '**/test-results/**',
    '**/playwright-report/**',
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true },
    },
    plugins: { 'import-x': importX, unicorn },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      ...CHECKED_STANDARDS,
      ...RATCHETED,
    },
  },
  {
    files: TEST_FILES,
    rules: {
      // A fake collaborator is built by casting a partial object into the real shape. That is the
      // point of a test double, and the 49 of them here are all in this position. The named-shape
      // selectors are not relaxed here, so they are repeated without the two cast rules: a test
      // helper's argument shape is named like any other, and several are now shared because of it.
      'no-restricted-syntax': ['error', ...CHECKED_STANDARDS['no-restricted-syntax'].slice(3)],
    },
  },
  {
    // Playwright's own mistakes: a test with no assertion, a conditional that makes a pass
    // meaningless, `page.$` where a locator belongs, and a focused test left behind.
    files: ['**/e2e/**/*.{ts,tsx}'],
    extends: [playwright.configs['flat/recommended']],
    rules: {
      // Several tests assert only through a helper, which the rule cannot see into.
      'playwright/expect-expect': [
        'warn',
        { assertFunctionNames: ['expectAccessible', 'expectAgainstRightEdge', 'expectOrder'] },
      ],
    },
  },
  {
    // A teardown tidies up after a run. It is not a test and has nothing to assert.
    files: ['**/e2e/**/*.teardown.ts', '**/e2e/**/*.setup.ts'],
    rules: { 'playwright/expect-expect': 'off' },
  },
  {
    // Repository scripts are command-line tools, and printing where they put their output is the
    // whole job. `no-console` is about application code, which logs through pino.
    files: ['**/scripts/**', '**/demo/**', '**/*.config.{js,mjs,cjs,ts}'],
    rules: { 'no-console': 'off' },
  },
  {
    // A React error boundary runs in the browser, where there is no pino to send to, and Next.js
    // documents this very line. It is also where `Sentry.captureException` goes at the release
    // gate, which is the point at which these should stop being a console call.
    files: ['**/error.tsx', '**/global-error.tsx'],
    rules: { 'no-console': ['error', { allow: ['error'] }] },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    // dependency-cruiser reads its config with `require`, so these stay CommonJS and need
    // `module` and `require` to exist. Only the API's preset supplied Node's globals before, which
    // is why its config linted and the three frontends' new ones did not.
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  prettier,
);
