import { defineConfig } from 'eslint/config';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';

import { base } from './base.js';
import { jsxTypography } from './jsx-typography.js';

/**
 * For packages that hold React components without being a Next.js app: `packages/ui` and
 * `packages/emails`. Both had no React linting at all, so a bad hook dependency or an unlabelled
 * control in the one place every app reuses was checked nowhere. The three Next.js apps get the
 * same two plugins through `eslint-config-next`, so they use `eslint/next.js` instead.
 */
export const react = defineConfig(
  base,
  // `configs['recommended-latest']` is the eslintrc shape, whose `plugins` is an array that flat
  // config refuses. The one under `configs.flat` is the same rules in the shape this needs.
  reactHooks.configs.flat['recommended-latest'],
  jsxA11y.flatConfigs.recommended,
  jsxTypography,
);
