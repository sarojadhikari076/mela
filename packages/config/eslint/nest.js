import { defineConfig } from 'eslint/config';
import globals from 'globals';

import { base, CHECKED_STANDARDS } from './base.js';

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
    // pino serialises an error only under the key `err`. Under `error` a plain `Error` logs as
    // `{}`, so the message and stack are lost on exactly the paths that page someone (decision
    // 416). Test files keep the base config's own relaxation, so this names source only.
    files: ['src/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-syntax': [
        ...CHECKED_STANDARDS['no-restricted-syntax'],
        {
          selector:
            "CallExpression[callee.property.name=/^(error|warn|log|debug|verbose|fatal)$/] > ObjectExpression > Property[key.name='error']",
          message:
            'Log an error as `{ err: error }`: pino serialises `err`, and `error` logs as {}.',
        },
      ],
    },
  },
  {
    // One constant-time compare for every token, code and signature (decision 1067), so none can
    // forget the length check `timingSafeEqual` throws on, or compare with `===`.
    files: ['src/**/*.ts'],
    ignores: ['src/core/crypto/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'node:crypto',
              importNames: ['timingSafeEqual'],
              message: 'Use sameBytes from #core/crypto/same-bytes.js (decision 1067).',
            },
          ],
        },
      ],
    },
  },
  {
    // Command-line programs, run as `node dist/<name>.js` by a package script. Telling the person
    // who ran them what happened is the whole job, and they have no request to log against.
    // `seed/run.ts` is the seed's own body, split out of `seed.ts` so a test can call it; its
    // output is still the command's output.
    files: [
      '**/seed.ts',
      '**/seed/run.ts',
      '**/grant-platform-role.ts',
      '**/reseal-payout-accounts.ts',
      '**/openapi.ts',
    ],
    rules: { 'no-console': 'off' },
  },
);
