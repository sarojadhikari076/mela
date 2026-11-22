const { transformIgnorePatterns } = require('jest-expo/jest-preset');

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
  // The door checks a ticket's signature with noble, which ships as ES modules only (1005).
  '@noble',
  // The long lists' recycler, shipped as ES modules (decision 1015).
  '@shopify/flash-list',
];

const [allowList, ...rest] = transformIgnorePatterns;

/**
 * Components and screens are tested with Jest through jest-expo, the one exception to Vitest
 * (decision 980): React Native's transforms and mocks are built for Jest.
 *
 * @type {import('jest').Config}
 */
/**
 * Tests live beside the screens in `src/features` and `src/shared`, never in `src/app`: Expo Router
 * bundles every file there as a route, so a test in it would ship in the app (and fail the build).
 */
module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src'],
  resolver: '<rootDir>/test/resolver.cjs',
  setupFiles: [
    'react-native-gesture-handler/jestSetup.js',
    // FlashList's own stand-in for the screen it measures, which Jest doesn't have (1015).
    '@shopify/flash-list/jestSetup',
    '<rootDir>/test/environment.ts',
  ],
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  transformIgnorePatterns: [
    allowList.replace('(.pnpm|', `(.pnpm|${ESM_PACKAGES.join('|')}|`),
    ...rest,
  ],
};
