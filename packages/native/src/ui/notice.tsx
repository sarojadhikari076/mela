import { Card, cn, PressableFeedback, Separator } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName, type IconTone } from './icon';
import type { TileTone } from './icon-tile';
import { PressableRow } from './row';

type NoticeAction = { label: string; onPress: () => void };

type NoticeProps = {
  icon: IconName;
  title: string;
  description?: string;
  tone?: TileTone;
  /** What the notice asks for, as the one link under its words that does it. */
  action?: NoticeAction;
  /** Turning it down, where it's an offer: the close mark at its corner, said as its label. */
  dismiss?: NoticeAction;
  /** Flat on the page's own ground, for a line that says how things stand, such as offline. */
  isQuiet?: boolean;
};

/** Each tone's ink for the notice's symbol. */
const INK = {
  neutral: 'muted',
  accent: 'accent',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
} as const satisfies Record<TileTone, IconTone>;

/**
 * Something the page says once, above its content, as iOS's TipKit draws a tip (decision 1015):
 * its symbol in the tone's colour, a short title and a line under it, the close mark at its corner
 * where it can be turned down, and what it asks for as a link under a hairline. A state of things,
 * such as offline, is quiet: one soft line with its symbol, no card.
 */
export function Notice({
  icon,
  title,
  description,
  tone = 'neutral',
  action,
  dismiss,
  isQuiet = false,
}: NoticeProps) {
  if (isQuiet) {
    return (
      <View
        accessible
        className="flex-row items-start gap-2.5 rounded-2xl bg-surface-secondary px-3.5 py-3"
        style={{ borderCurve: 'continuous' }}
      >
        <View className="pt-px">
          <Icon name={icon} size={16} tone={INK[tone]} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-sm font-medium text-foreground">{title}</Text>
          {description !== undefined && <Text className="text-sm text-muted">{description}</Text>}
        </View>
      </View>
    );
  }

  return (
    <Card className="overflow-hidden p-0">
      <View className={cn('flex-row items-start gap-3 py-3.5 pl-4', dismiss ? 'pr-3' : 'pr-4')}>
        <View className="pt-0.5">
          <Icon name={icon} size={24} tone={INK[tone]} />
        </View>
        <View accessible className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-foreground">{title}</Text>
          {description !== undefined && <Text className="text-sm text-muted">{description}</Text>}
        </View>
        {dismiss && (
          <PressableFeedback
            accessibilityLabel={dismiss.label}
            accessibilityRole="button"
            className="size-7 items-center justify-center rounded-full bg-default"
            hitSlop={8}
            onPress={dismiss.onPress}
          >
            <Icon name="close" size={11} tone="muted" weight="bold" />
          </PressableFeedback>
        )}
      </View>
      {action && (
        <>
          <Separator className="ml-[52px]" />
          <PressableRow onPress={action.onPress}>
            <Text className="py-3 pl-[52px] pr-4 text-base font-medium text-accent">
              {action.label}
            </Text>
          </PressableRow>
        </>
      )}
    </Card>
  );
}
