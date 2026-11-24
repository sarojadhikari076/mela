import { jest } from '@jest/globals';
import type * as React from 'react';
import type * as ReactNative from 'react-native';
import { setUpTests } from 'react-native-reanimated';

/*
 * What both apps' Jest runs need in place of the phone (decision 980): native modules jest-expo has
 * no stand-in for, and HeroUI's Select, which measures a layout Jest never makes. Each app's own
 * `test/setup.ts` adds what only it uses.
 */

// Reanimated's test clock, so animations settle in Jest's time (its Jest guide).
setUpTests();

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

/** The phone's share sheet, which jest-expo has no stand-in for (decision 1000). */
/**
 * Push in both apps (decisions 1001 and 1050), which jest-expo has no stand-in for: a phone not yet asked, with no tapped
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

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(() => Promise.resolve()) }));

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

type MockSheetProps = {
  ref?: React.Ref<unknown>;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  onDidDismiss?: () => void;
  onDidPresent?: () => void;
};

/**
 * The OS's own sheet (TrueSheet, which HeroUI Native's `BottomSheet` and Mela's pickers present),
 * whose native view Jest doesn't have (decision 1080): a sheet that shows nothing until it's
 * presented, then its bar, what it holds and its foot, and goes again on dismiss, so a test opens
 * a picker as a finger would.
 */
jest.mock('@lodev09/react-native-true-sheet/reanimated', () => {
  const { createElement, Fragment, useImperativeHandle, useState } =
    jest.requireActual<typeof React>('react');
  const { View } = jest.requireActual<typeof ReactNative>('react-native');

  function ReanimatedTrueSheet({
    ref,
    header,
    footer,
    children,
    onDidDismiss,
    onDidPresent,
  }: MockSheetProps) {
    const [isOpen, setIsOpen] = useState(false);

    useImperativeHandle(ref, () => ({
      present: () => {
        setIsOpen(true);
        onDidPresent?.();
        return Promise.resolve();
      },
      dismiss: () => {
        setIsOpen(false);
        onDidDismiss?.();
        return Promise.resolve();
      },
      dismissStack: () => Promise.resolve(),
      resize: () => Promise.resolve(),
    }));

    // Each part in a view of its own: the sheet's content is `aria-modal`, which would hide a bar
    // beside it from the queries, as it does nothing of the kind on the phone.
    return isOpen
      ? createElement(
          View,
          { testID: 'sheet' },
          createElement(View, null, header),
          createElement(View, null, children),
          createElement(View, null, footer),
        )
      : null;
  }

  const zero = { value: 0, get: () => 0, set: () => undefined };

  return {
    ReanimatedTrueSheet,
    ReanimatedTrueSheetProvider: ({ children }: MockSheetProps) =>
      createElement(Fragment, null, children),
    useReanimatedTrueSheet: () => ({
      animatedPosition: zero,
      animatedIndex: zero,
      animatedDetent: zero,
    }),
  };
});

/**
 * A row's long-press menu is Expo Router's `Link.Menu` on iOS (decision 1082), and the router
 * reaches for native views Jest doesn't have. A screen's tests press the row itself, so the link
 * draws its trigger and nothing of its menu, which `rowAccessibility` exposes to tests instead.
 */
jest.mock('expo-router', () => {
  const { Fragment, createElement, isValidElement, Children } =
    jest.requireActual<typeof React>('react');
  type MockLinkProps = { children?: React.ReactNode };

  const Trigger = ({ children }: MockLinkProps) => createElement(Fragment, null, children);
  const Menu = () => null;
  const MenuAction = () => null;
  const Link = ({ children }: MockLinkProps) =>
    createElement(
      Fragment,
      null,
      Children.toArray(children).filter((child) => isValidElement(child) && child.type === Trigger),
    );

  return { Link: Object.assign(Link, { Trigger, Menu, MenuAction }) };
});
