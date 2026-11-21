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

/**
 * Push (decision 1001), which jest-expo has no stand-in for: a phone not yet asked, with no tapped
 * push. A test that needs a tap or a yes sets it.
 */
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  getExpoPushTokenAsync: jest.fn(() =>
    Promise.resolve({ data: 'ExponentPushToken[on-this-phone]' }),
  ),
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  useLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
}));

/**
 * The door's camera (decision 1005), which jest-expo has no stand-in for: a phone not yet asked,
 * so the reader shows its request. Codes are given to the screen directly in tests.
 */
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: false, canAskAgain: true }, jest.fn()],
}));

/**
 * The verdict's sound and the door's background sending (decision 1007), which jest-expo has no
 * stand-ins for: a player that plays nothing, and a phone that registers tasks and runs none.
 */
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(() => Promise.resolve()), play: jest.fn() })),
}));
jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
