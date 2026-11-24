import { createElement, type ReactElement } from 'react';
import { Pressable, Text } from 'react-native';

type StandInAction = { label: string; onPress: () => void };

type StandInProps = { primary?: StandInAction; more?: readonly StandInAction[] };

/**
 * A page's bar actions as buttons in the page itself (decision 1080), for a test that checks what
 * pressing one does: Expo Router's toolbar has no stand-in in Jest, so `test/setup.ts` draws
 * nothing, and a test that needs these swaps this in with `jest.mock`.
 */
export function HeaderActions({ primary, more = [] }: StandInProps): ReactElement {
  return createElement(
    Pressable,
    null,
    ...[primary, ...more]
      .filter((action) => action !== undefined)
      .map((action) =>
        createElement(
          Pressable,
          { key: action.label, accessibilityRole: 'button', onPress: action.onPress },
          createElement(Text, null, action.label),
        ),
      ),
  );
}
