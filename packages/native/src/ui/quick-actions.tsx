import { PressableFeedback, Spinner } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName } from './icon';

export type QuickAction = {
  id: string;
  icon: IconName;
  /** One or two words: four sit side by side on the narrowest phone. */
  label: string;
  onPress: () => void;
  /** Working, such as a PDF being made: the icon turns to a spinner and the press waits. */
  isBusy?: boolean;
};

type QuickActionsProps = { actions: readonly QuickAction[] };

/**
 * The few things to do with what's on screen, side by side as equal buttons with the icon over the
 * word, as Contacts and Maps put Call, Message and Directions under a name: each reachable with a
 * thumb, none louder than the others, so the page keeps its one primary action.
 */
export function QuickActions({ actions }: QuickActionsProps) {
  return (
    <View className="flex-row gap-2">
      {actions.map(({ id, icon, label, onPress, isBusy = false }) => (
        <PressableFeedback
          accessibilityLabel={label}
          accessibilityRole="button"
          accessibilityState={{ busy: isBusy, disabled: isBusy }}
          animation={{ scale: { value: 0.95 } }}
          className="flex-1"
          isDisabled={isBusy}
          key={id}
          onPress={onPress}
        >
          <View
            className="min-h-[66px] items-center justify-center gap-1.5 rounded-2xl bg-surface px-1 py-2.5"
            style={{ borderCurve: 'continuous' }}
          >
            {isBusy ? <Spinner size="sm" /> : <Icon name={icon} size={20} tone="accent" />}
            <Text
              className="text-center text-xs font-medium text-foreground"
              maxFontSizeMultiplier={1.4}
              numberOfLines={1}
            >
              {label}
            </Text>
          </View>
        </PressableFeedback>
      ))}
    </View>
  );
}
