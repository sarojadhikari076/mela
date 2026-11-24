import { defineConfig, globalIgnores } from 'eslint/config';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

import { base, CHECKED_STANDARDS } from './base.js';
import { jsxTypography, RESTRICTED_TAGS, RESTRICTED_WEB_TYPE } from './jsx-typography.js';

const TEST_FILES = ['**/*.{spec,test}.{ts,tsx}'];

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

export const next = defineConfig(
  base,
  nextCoreWebVitals,
  nextTypescript,
  globalIgnores(['next-env.d.ts']),
  // Every form keeps its fields disabled until it has hydrated, through `Form` from `@mela/ui`
  // (decision 1103). HeroUI's own takes typing that hydration then throws away or doubles.
  {
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@heroui/react',
              importNames: ['Form'],
              message:
                'Use Form from @mela/ui: it keeps the fields disabled until the form has hydrated (decision 1103).',
            },
          ],
        },
      ],
    },
  },
  {
    // These apps are bundled, not compiled file by file with `tsc`, so a relative import names the
    // module and not the emitted file. This is the opposite of every package and of `apps/api`,
    // which `eslint/base.js` explains. JSON is the exception: neither TypeScript nor the bundler
    // finds `messages/en.json` without its extension (decision 440).
    rules: {
      'import-x/extensions': [
        'error',
        'never',
        { ignorePackages: true, pattern: { json: 'always' } },
      ],
    },
  },
  jsxTypography,
  // "No hard-coded business values" (doc 11, decision 414). In the apps each such literal would
  // be a place a second currency or a second home market is missed. `DEFAULT_CURRENCY` and
  // `HOME_TIME_ZONE` are the two homes.
  //
  // After `jsxTypography`, and once per extension: `no-restricted-syntax` replaces its options
  // rather than merging them, so a block that came first would lose every `.tsx` file to the
  // typography block's own list.
  {
    files: ['src/**/*.ts'],
    ignores: TEST_FILES,
    rules: {
      'no-restricted-syntax': [...CHECKED_STANDARDS['no-restricted-syntax'], ...BUSINESS_LITERALS],
    },
  },
  {
    files: ['src/**/*.tsx'],
    ignores: TEST_FILES,
    rules: {
      'no-restricted-syntax': [
        ...CHECKED_STANDARDS['no-restricted-syntax'],
        ...RESTRICTED_TAGS,
        ...RESTRICTED_WEB_TYPE,
        ...BUSINESS_LITERALS,
      ],
    },
  },
);
