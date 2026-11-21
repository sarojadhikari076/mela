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

/**
 * The encrypted databases (decision 994), which need the Keychain and SQLCipher Jest doesn't have:
 * a phone with none, whose deletions a test can check.
 */
jest.mock('@mela/native/vault', () => ({
  openAccountDatabase: jest.fn(),
  deleteAccountDatabase: jest.fn(),
  deleteEveryAccountDatabase: jest.fn(),
  accountsWithDatabases: jest.fn(() => []),
  keptValues: jest.fn(),
}));

/**
 * The phone's connection, which jest-expo has no stand-in for: connected. A test takes the phone
 * offline through TanStack Query's `onlineManager`, as the app's own listener would (decision 994).
 */
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(() => Promise.resolve({ isConnected: true })),
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
}));

/** The phone's printing and sharing, which jest-expo has no stand-in for (decision 1000). */
jest.mock('expo-print', () => ({ printAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(() => Promise.resolve()) }));
