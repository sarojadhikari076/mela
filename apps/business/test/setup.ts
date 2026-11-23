import { jest } from '@jest/globals';
import type * as React from 'react';
import type * as ReactNative from 'react-native';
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

/**
 * The apps' icons (decision 1015), native views jest-expo has no stand-in for. Every icon is
 * decorative, named by what holds it, so drawing nothing changes nothing a test reads.
 */
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));

/** Haptics for a choice or a scan's answer, which jest-expo has no stand-in for (decision 1015). */
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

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
 * HeroUI's Select, which places its menu by measuring the field and itself on screen, which Jest
 * never lays out: a stand-in with the same parts that opens on a press and chooses on a press, so a
 * test picks from a picker as a thumb does (decision 1015).
 */
type MockOption = { value: string; label: string } | undefined;
type MockPicker = {
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
  value: MockOption;
  onValueChange?: (option: MockOption) => void;
};
type MockProps = { children?: React.ReactNode; [prop: string]: unknown };

jest.mock('heroui-native', () => {
  const actual = jest.requireActual<Record<string, unknown>>('heroui-native');
  const react = jest.requireActual<typeof React>('react');
  const native = jest.requireActual<typeof ReactNative>('react-native');
  const h = react.createElement;

  const mockPickerContext = react.createContext<MockPicker | null>(null);
  const mockItemContext = react.createContext<MockOption>(undefined);

  function Select({ children, value, onValueChange }: MockProps) {
    const [isOpen, setOpen] = react.useState(false);

    return h(
      mockPickerContext.Provider,
      {
        value: {
          isOpen,
          setOpen,
          value: value as MockOption,
          onValueChange: onValueChange as MockPicker['onValueChange'],
        },
      },
      children,
    );
  }

  function Trigger({ children, accessibilityLabel }: MockProps) {
    const picker = react.useContext(mockPickerContext);

    return h(
      native.Pressable,
      {
        accessibilityLabel: accessibilityLabel as string,
        accessibilityRole: 'button',
        onPress: () => picker?.setOpen(!picker.isOpen),
      },
      children,
    );
  }

  function Value({ placeholder }: MockProps) {
    const picker = react.useContext(mockPickerContext);

    return h(native.Text, null, picker?.value?.label ?? (placeholder as string));
  }

  function Portal({ children }: MockProps) {
    return react.useContext(mockPickerContext)?.isOpen ? h(native.View, null, children) : null;
  }

  function Item({ children, value, label }: MockProps) {
    const picker = react.useContext(mockPickerContext);
    const option = { value: value as string, label: label as string };

    return h(
      mockItemContext.Provider,
      { value: option },
      h(
        native.Pressable,
        {
          accessibilityRole: 'button',
          onPress: () => {
            picker?.onValueChange?.(option);
            picker?.setOpen(false);
          },
        },
        children ?? h(native.Text, null, option.label),
      ),
    );
  }

  function ItemLabel() {
    return h(native.Text, null, react.useContext(mockItemContext)?.label);
  }

  const passThrough = ({ children }: MockProps) => h(native.View, null, children);
  const nothing = () => null;

  return {
    ...actual,
    Select: Object.assign(Select, {
      Trigger,
      Value,
      TriggerIndicator: nothing,
      Portal,
      Overlay: nothing,
      Content: passThrough,
      ListLabel: ({ children }: MockProps) => h(native.Text, null, children),
      Item,
      ItemLabel,
      ItemDescription: ({ children }: MockProps) => h(native.Text, null, children),
      ItemIndicator: nothing,
    }),
  };
});
