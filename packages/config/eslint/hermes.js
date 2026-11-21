import { TEST_FILES } from './base.js';

/**
 * What Hermes, the JavaScript engine of the mobile apps, doesn't have on Expo SDK 58: ES2023's
 * copying array methods and ES2024's grouping. Each passes TypeScript, ESLint and Jest on Node, and
 * throws "undefined is not a function" on a phone (found on the iPhone simulator, decision 999). So
 * the apps and the packages they bundle (`contracts`, `i18n`, `pricing`, `native`, `door-core`) refuse them; a
 * copy and `sort` does what `toSorted` does. Tests run on Node, which has them.
 */
const MISSING = ['toSorted', 'toReversed', 'toSpliced'].map((property) => ({
  property,
  message: `Hermes has no ${property}: copy the array ([...items]) and use the mutating method (decision 999).`,
}));

export const hermesSafe = {
  ignores: TEST_FILES,
  rules: {
    'no-restricted-properties': [
      'error',
      ...MISSING,
      {
        object: 'Object',
        property: 'groupBy',
        message: 'Hermes has no Object.groupBy (decision 999).',
      },
      { object: 'Map', property: 'groupBy', message: 'Hermes has no Map.groupBy (decision 999).' },
      {
        object: 'AbortSignal',
        property: 'timeout',
        message:
          "React Native's AbortController has no AbortSignal.timeout: abort a controller from a timer (decision 1005).",
      },
    ],
  },
};
