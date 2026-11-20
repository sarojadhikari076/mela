import { defineConfig } from 'vitest/config';

/** The package's plain TypeScript (decision 980); its components are tested in the apps, with Jest. */
export default defineConfig({
  test: { include: ['src/**/*.spec.ts'] },
});
