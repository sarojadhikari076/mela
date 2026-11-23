const path = require('node:path');

/**
 * Packages shipped as ES modules, which Jest must transform as jest-expo does React Native's own.
 * jest-expo's first pattern lists the packages it transforms; these join that list.
 */
const ESM_PACKAGES = [
  'heroui-native',
  'uniwind',
  'tailwind-variants',
  'tailwind-merge',
  // ICU messages: use-intl and the FormatJS packages under it, and @mela/i18n's calendar.
  'use-intl',
  'intl-messageformat',
  '@formatjs',
  'nepali-date-converter',
  // The long lists' recycler, shipped as ES modules (decision 1015).
  '@shopify/flash-list',
];

/**
 * An Expo app's Jest config (decision 980): components and screens tested through jest-expo, the
 * one exception to Vitest, as React Native's transforms and mocks are built for Jest. Tests live
 * beside the screens in `src/features` and `src/shared`, never in `src/app`, which Expo Router
 * bundles as routes. Both apps' stand-ins for the phone run first, then the app's own.
 *
 * @param {string} appDir the app's folder
 * @param {{ esmPackages?: string[] }} [options] more ES-module packages only this app uses
 * @returns {import('jest').Config}
 */
function expoJestConfig(appDir, { esmPackages = [] } = {}) {
  const { transformIgnorePatterns } = require(
    require.resolve('jest-expo/jest-preset', { paths: [appDir] }),
  );
  const [allowList, ...rest] = transformIgnorePatterns;
  const native = path.resolve(appDir, '../../packages/native/test');

  return {
    preset: 'jest-expo',
    roots: ['<rootDir>/src'],
    resolver: '<rootDir>/test/resolver.cjs',
    setupFiles: [
      'react-native-gesture-handler/jestSetup.js',
      // FlashList's own stand-in for the screen it measures, which Jest doesn't have (1015).
      '@shopify/flash-list/jestSetup',
      '<rootDir>/test/environment.ts',
    ],
    setupFilesAfterEnv: [path.join(native, 'jest-setup.ts'), '<rootDir>/test/setup.ts'],
    transformIgnorePatterns: [
      allowList.replace('(.pnpm|', `(.pnpm|${[...ESM_PACKAGES, ...esmPackages].join('|')}|`),
      ...rest,
    ],
  };
}

module.exports = { expoJestConfig };
