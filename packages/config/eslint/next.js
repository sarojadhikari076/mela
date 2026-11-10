import { defineConfig, globalIgnores } from 'eslint/config';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

import { base, CHECKED_STANDARDS } from './base.js';
import { jsxTypography } from './jsx-typography.js';

export const next = defineConfig(
  base,
  nextCoreWebVitals,
  nextTypescript,
  globalIgnores(['next-env.d.ts']),
  {
    // These apps are bundled, not compiled file by file with `tsc`, so a relative import names the
    // module and not the emitted file. This is the opposite of every package and of `apps/api`,
    // which `eslint/base.js` explains.
    rules: { 'import-x/extensions': ['error', 'never', { ignorePackages: true }] },
  },
  {
    // "No hard-coded business values" (doc 11). The API measured zero and has no need of this;
    // the three apps had 26 between them, each one a place a second currency or a second home
    // market would have been missed. `DEFAULT_CURRENCY` and `HOME_TIME_ZONE` are the two homes.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.{spec,test}.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        ...CHECKED_STANDARDS['no-restricted-syntax'],
        {
          selector: "Literal[value='GBP']",
          message: 'Use the currency the data carries, or DEFAULT_CURRENCY from @mela/contracts.',
        },
        {
          selector: "Literal[value='Europe/London']",
          message: "Use the event's own timezone, or HOME_TIME_ZONE from @mela/i18n.",
        },
      ],
    },
  },
  jsxTypography,
);
