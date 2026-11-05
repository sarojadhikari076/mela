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
    files: ['**/seed.ts', '**/grant-platform-role.ts', '**/openapi.ts'],
    rules: { 'no-console': 'off' },
  },
);
