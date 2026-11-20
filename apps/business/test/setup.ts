import { jest } from '@jest/globals';
import { setUpTests } from 'react-native-reanimated';

// Reanimated's test clock, so animations settle in Jest's time (its Jest guide).
setUpTests();

/**
 * The app lock's native module, which jest-expo has no stand-in for: the package's own enums, and
 * a phone with Face ID that says yes. A test that needs another answer sets it (decision 990).
 */
jest.mock('expo-local-authentication', () => ({
  ...jest.requireActual<object>('expo-local-authentication/build/LocalAuthentication.types'),
  authenticateAsync: jest.fn(() => Promise.resolve({ success: true })),
  getEnrolledLevelAsync: jest.fn(() => Promise.resolve(3)),
  supportedAuthenticationTypesAsync: jest.fn(() => Promise.resolve([2])),
}));
