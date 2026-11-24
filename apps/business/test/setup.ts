import { jest } from '@jest/globals';
import type * as React from 'react';
import type * as ReactNative from 'react-native';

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

/** The phone's printing, which jest-expo has no stand-in for (decision 1000). */
// Expo Router can't load its native views under Jest, so a form's discard guard is a no-op in the
// forms' own tests; `discard-guard.test.tsx` tests the guard itself (decision 1070).
jest.mock('../src/shared/discard-guard', () => ({ useDiscardGuard: jest.fn() }));
// The same for a page's actions in its bar (decision 1080), which are Expo Router's toolbar: a
// screen's own tests reach what they do through the screen's props.
jest.mock('../src/shared/header-actions', () => ({ HeaderActions: () => null }));

jest.mock('expo-print', () => ({ printAsync: jest.fn(() => Promise.resolve()) }));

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

/**
 * Event artwork (decision 1015), a native view jest-expo has no stand-in for: a plain view that
 * keeps the props a test reads, such as its test id and whether readers skip it.
 */
jest.mock('expo-image', () => {
  const { createElement } = jest.requireActual<typeof React>('react');
  const { View } = jest.requireActual<typeof ReactNative>('react-native');

  return { Image: (props: object) => createElement(View, props) };
});

/**
 * Lists a finger reorders (decision 1080), whose layout Jest's renderer never measures: the rows in
 * order, each drawn as the app draws it, the grip a plain view. A test moves a row through the
 * screen's own props, as `onDragEnd` would.
 */
jest.mock('react-native-sortables', () => {
  const { createElement, Fragment } = jest.requireActual<typeof React>('react');
  const { View } = jest.requireActual<typeof ReactNative>('react-native');

  return {
    __esModule: true,
    default: {
      Grid: ({ data, renderItem, keyExtractor }: MockGridProps) =>
        createElement(
          View,
          null,
          data.map((item, index) =>
            createElement(Fragment, { key: keyExtractor(item) }, renderItem({ item, index })),
          ),
        ),
      Handle: ({ children }: MockHandleProps) => createElement(Fragment, null, children),
    },
  };
});

type MockItemArgs = { item: unknown; index: number };

type MockGridProps = {
  data: readonly unknown[];
  renderItem: (info: MockItemArgs) => React.ReactNode;
  keyExtractor: (item: unknown) => string;
};

type MockHandleProps = { children: React.ReactNode };
