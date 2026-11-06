import { defineConfig } from 'eslint/config';
import globals from 'globals';

import { base } from './base.js';

export const nest = defineConfig(
  base,
  {
    languageOptions: { globals: globals.node },
    rules: {
      // NestJS modules are empty classes carrying decorators, which is the intended design.
      '@typescript-eslint/no-extraneous-class': 'off',
    },
  },
  {
    // Command-line programs, run as `node dist/<name>.js` by a package script. Telling the person
    // who ran them what happened is the whole job, and they have no request to log against.
    // `seed/run.ts` is the seed's own body, split out of `seed.ts` so a test can call it; its
    // output is still the command's output.
    files: ['**/seed.ts', '**/seed/run.ts', '**/grant-platform-role.ts', '**/openapi.ts'],
    rules: { 'no-console': 'off' },
  },
);
