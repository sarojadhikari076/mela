import { defineConfig, globalIgnores } from 'eslint/config';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

import { base } from './base.js';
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
  jsxTypography,
);
