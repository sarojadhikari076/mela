import { defineConfig } from 'eslint/config';
import globals from 'globals';

import { base } from './base.js';

export const nest = defineConfig(base, {
  languageOptions: { globals: globals.node },
  rules: {
    // NestJS modules are empty classes carrying decorators, which is the intended design.
    '@typescript-eslint/no-extraneous-class': 'off',
  },
});
