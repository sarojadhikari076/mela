import globals from 'globals';
import tseslint from 'typescript-eslint';

import { base } from './eslint/base.js';

/** The presets that govern every other workspace are held to the same rules they set. */
export default tseslint.config(
  ...base,
  {
    // The bundle-free declaration beside `app-config.cjs`, which no TypeScript project holds.
    files: ['expo/*.d.cts'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    // The Expo apps' shared Metro and Jest helpers, which Metro and Jest load with `require`, and
    // the bundle check a build runs in Node, which prints what it found (decision 968).
    files: ['expo/*.cjs', 'expo/*.mjs'],
    languageOptions: { globals: globals.node },
    rules: { '@typescript-eslint/no-require-imports': 'off', 'no-console': 'off' },
  },
);
