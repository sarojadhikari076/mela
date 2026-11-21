import { base } from '@mela/config/eslint/base';
import { hermesSafe } from '@mela/config/eslint/hermes';
import { defineConfig } from 'eslint/config';

/** Metro bundles this package into Mela Business, so it keeps to what Hermes has (971). */
export default defineConfig(base, hermesSafe);
