import { ActionSheetIOS, Alert, Platform } from 'react-native';

import { presentMenuSheet } from './ui/menu-host';

export type MenuAction = { label: string; onPress: () => void; isDestructive?: boolean };

type MenuArgs = {
  title: string;
  message?: string;
  actions: readonly MenuAction[];
  cancel: string;
};

/**
 * What a row's ellipsis opens (decision 1015): iOS's action sheet from the bottom, with its
 * destructive choice in red and Cancel apart; Android's dialog with the same choices. Only the
 * actions that apply are passed, so an empty menu never opens.
 */
export function showMenu({ title, message, actions, cancel }: MenuArgs): void {
  if (actions.length === 0) {
    return;
  }

  if (Platform.OS === 'ios') {
    const destructive = actions.findIndex(({ isDestructive }) => isDestructive === true);

    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        message,
        options: [...actions.map(({ label }) => label), cancel],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: destructive === -1 ? undefined : destructive,
      },
      (index) => {
        actions[index]?.onPress();
      },
    );

    return;
  }

  // Android's alert shows at most three buttons, so a longer menu lost its end: Material's own
  // bottom sheet holds any number (decision 1081), where the app has mounted it.
  if (presentMenuSheet({ title, message, actions })) {
    return;
  }

  Alert.alert(title, message, [
    { text: cancel, style: 'cancel' },
    ...actions.map(({ label, onPress, isDestructive }) => ({
      text: label,
      style: isDestructive ? ('destructive' as const) : ('default' as const),
      onPress,
    })),
  ]);
}

type ConfirmArgs = {
  title: string;
  message?: string;
  yes: string;
  no: string;
  isDestructive?: boolean;
  onYes: () => void;
  /** The safe answer, for a caller waiting on either. */
  onNo?: () => void;
};

/** A yes before something that can't be taken back, as iOS asks one: the safe answer first. */
export function confirm({
  title,
  message,
  yes,
  no,
  isDestructive = true,
  onYes,
  onNo,
}: ConfirmArgs) {
  Alert.alert(
    title,
    message,
    [
      { text: no, style: 'cancel', onPress: onNo },
      { text: yes, style: isDestructive ? 'destructive' : 'default', onPress: onYes },
    ],
    // Android's alert can be dismissed by tapping outside it, which is a no too.
    { onDismiss: onNo },
  );
}
