import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

import { base, CHECKED_STANDARDS, TEST_FILES } from './base.js';

/**
 * The mobile apps (doc 23). The repository's standards, React's hook rules, and the two that
 * `eslint/next.js` adds for the web apps: no hard-coded business values, and relative imports
 * without extensions, since Metro bundles these apps as Next.js bundles its own. JSX accessibility
 * for the DOM (`jsx-a11y`) and the typography rules for `p` and `h1` have nothing to check in
 * React Native, whose elements are `Text` and `View`.
 */
const BUSINESS_LITERALS = [
  {
    selector: "Literal[value='GBP']",
    message: 'Use the currency the data carries, or DEFAULT_CURRENCY from @mela/contracts.',
  },
  {
    selector: "Literal[value='Europe/London']",
    message: "Use the event's own timezone, or HOME_TIME_ZONE from @mela/i18n.",
  },
];

export const expo = defineConfig(
  base,
  reactHooks.configs.flat['recommended-latest'],
  globalIgnores([
    'ios/**',
    'android/**',
    '.expo/**',
    'expo-env.d.ts',
    'src/uniwind.d.ts',
    'dist/**',
  ]),
  {
    rules: {
      'import-x/extensions': [
        'error',
        'never',
        { ignorePackages: true, pattern: { json: 'always', css: 'always' } },
      ],
    },
  },
  {
    // Metro and Jest load their configs, and Jest its resolver, with `require`; Expo's own
    // config helpers are CommonJS.
    files: ['metro.config.cjs', 'jest.config.cjs', 'test/**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Build scripts run in Node, beside the app rather than in it.
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: TEST_FILES,
    rules: {
      'no-restricted-syntax': [...CHECKED_STANDARDS['no-restricted-syntax'], ...BUSINESS_LITERALS],
    },
  },
);
