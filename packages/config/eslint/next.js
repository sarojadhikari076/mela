import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import { defineConfig, globalIgnores } from 'eslint/config';

import { base } from './base.js';

export const next = defineConfig(
  base,
  nextCoreWebVitals,
  nextTypescript,
  globalIgnores(['next-env.d.ts']),
);
