import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

import { base, CHECKED_STANDARDS, TEST_FILES } from './base.js';
import { hermesSafe } from './hermes.js';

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

/**
 * The phone's type scale is `type.css`, and a screen's title is `ScreenTitle` (decision 1064). A
 * size or line-height in square brackets is one a screen chose for itself: 17 screens had written
 * 28 bold three different ways before this rule, and Devanagari clipped under the tighter ones.
 */
const OFF_SCALE_MESSAGE =
  'Use a size from the phone’s scale (packages/native/type.css), or ScreenTitle for a title, ' +
  'not a size or line-height of its own (decision 1064).';
const OFF_SCALE = [
  { selector: 'Literal[value=/\\b(text|leading)-\\[/]', message: OFF_SCALE_MESSAGE },
  { selector: 'TemplateElement[value.raw=/\\b(text|leading)-\\[/]', message: OFF_SCALE_MESSAGE },
];

export const expo = defineConfig(
  base,
  hermesSafe,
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
        { ignorePackages: true, pattern: { json: 'always', css: 'always', wav: 'always' } },
      ],
    },
  },
  {
    // Metro, Jest and dependency-cruiser load their configs, and Jest its resolver, with
    // `require`; Expo's own config helpers are CommonJS.
    files: ['metro.config.cjs', 'jest.config.cjs', '.dependency-cruiser.cjs', 'test/**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Build scripts run in Node, beside the app rather than in it.
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    // Uniwind styles React Native's own components; `SafeAreaView` takes a `className` it then
    // ignores, which typechecks and passes Jest but lays the screen out wrong (decision 989). A
    // bare `Text` draws in the system's font rather than Inter (decision 994). The two wrappers
    // are where each is used, and a test's probe is no screen.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/screen.tsx', 'src/text.tsx', ...TEST_FILES],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native-safe-area-context',
              importNames: ['SafeAreaView'],
              message: 'Use Screen from @mela/native/screen, which Uniwind can style.',
            },
            {
              name: 'react-native',
              importNames: ['SafeAreaView'],
              message: 'Deprecated and iOS-only. Use Screen from @mela/native/screen.',
            },
            {
              name: 'react-native',
              importNames: ['Text'],
              message: 'Use Text from @mela/native/text, which draws in Inter (decision 994).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: TEST_FILES,
    rules: {
      'no-restricted-syntax': [
        ...CHECKED_STANDARDS['no-restricted-syntax'],
        ...BUSINESS_LITERALS,
        ...OFF_SCALE,
      ],
    },
  },
);
