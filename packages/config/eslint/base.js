import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * Files that exist to exercise the code, where some rules are deliberately relaxed: a test double
 * needs casts a shipped file must never use. Doc 18's guardrail set says which and why.
 */
const TEST_FILES = [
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
const CHECKED_STANDARDS = {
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
};

export const base = defineConfig(
  globalIgnores(['**/dist/**', '**/.next/**', '**/coverage/**', '**/generated/**']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      ...CHECKED_STANDARDS,
    },
  },
  {
    files: TEST_FILES,
    rules: {
      // A fake collaborator is built by casting a partial object into the real shape. That is the
      // point of a test double, and the 49 of them here are all in this position.
      'no-restricted-syntax': 'off',
    },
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
  prettier,
);
