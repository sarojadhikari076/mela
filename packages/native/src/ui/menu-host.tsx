import { BottomSheet, cn, PressableFeedback, type BottomSheetRef } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName } from './icon';
import { BLURRED_BACKDROP } from './picker-sheet';

/** One thing a menu offers: its words, what it does, and whether it ends something. */
export type MenuAction = {
  label: string;
  onPress: () => void;
  isDestructive?: boolean;
  /** Drawn before the words on Android's sheet, as a row's long-press menu gives each (1083). */
  icon?: IconName;
};

export type MenuRequest = {
  title: string;
  message?: string;
  actions: readonly MenuAction[];
};

let present: ((request: MenuRequest) => void) | null = null;

/**
 * Shows a menu as Android's own bottom sheet, where `MenuHost` is mounted; false where it isn't,
 * so the caller can fall back (decision 1081).
 */
export function presentMenuSheet(request: MenuRequest): boolean {
  if (present === null) {
    return false;
  }

  present(request);

  return true;
}

/**
 * A menu of what can be done to something, as Material 3 draws one on Android: a bottom sheet
 * with the thing's name over its actions, each a 48-point row, a destructive one in red, dismissed
 * by a drag or a tap outside (decision 1081). Android's alert, which the menus used before, shows
 * at most three buttons, so a ticket's six actions lost four. The sheet goes before the action
 * runs, so an action that opens a page or another sheet never opens over it. Mounted once, at
 * the app's root; iOS keeps its own action sheet.
 */
export function MenuHost() {
  const sheet = useRef<BottomSheetRef>(null);
  const [request, setRequest] = useState<MenuRequest | null>(null);

  useEffect(() => {
    present = (next) => {
      setRequest(next);
      void sheet.current?.present();
    };

    return () => {
      present = null;
    };
  }, []);

  return (
    <BottomSheet
      {...BLURRED_BACKDROP}
      onDidDismiss={() => {
        setRequest(null);
      }}
      ref={sheet}
    >
      <BottomSheet.Content className="px-0 pb-4">
        {request !== null && (
          <View>
            <View className="gap-1 px-6 pb-2">
              <BottomSheet.Title
                className="text-lg font-semibold text-foreground"
                numberOfLines={2}
              >
                {request.title}
              </BottomSheet.Title>
              {request.message !== undefined && (
                <Text className="text-sm text-muted">{request.message}</Text>
              )}
            </View>
            {request.actions.map((action) => (
              <PressableFeedback
                accessibilityRole="button"
                animation={false}
                key={action.label}
                onPress={() => {
                  void sheet.current?.dismiss().then(action.onPress);
                }}
              >
                <PressableFeedback.Ripple />
                <View className="min-h-12 flex-row items-center gap-4 px-6 py-3">
                  {action.icon !== undefined && (
                    <Icon
                      name={action.icon}
                      size={22}
                      tone={action.isDestructive === true ? 'danger' : 'muted'}
                    />
                  )}
                  <Text
                    className={cn(
                      'flex-1 text-base',
                      action.isDestructive === true ? 'text-danger' : 'text-foreground',
                    )}
                  >
                    {action.label}
                  </Text>
                </View>
              </PressableFeedback>
            ))}
          </View>
        )}
      </BottomSheet.Content>
    </BottomSheet>
  );
}
