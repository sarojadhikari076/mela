import { Button, Card, cn } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

import { type IconName } from './icon';
import { IconTile, type TileTone } from './icon-tile';

type NoticeAction = { label: string; onPress: () => void };

type NoticeProps = {
  icon: IconName;
  title: string;
  description?: string;
  tone?: TileTone;
  /** What the notice asks for, as the one button that does it. */
  action?: NoticeAction;
  /** Turning it down, where it's an offer. */
  dismiss?: NoticeAction;
  /** Flat on the page's own ground, for a line that says how things stand, such as offline. */
  isQuiet?: boolean;
};

/**
 * Something the page says once, above its content: an offer (the app lock, pushes) with its two
 * answers, or a state of things (offline) with no action. Its icon says which kind at a glance.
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
  return (
    <Card className={cn('gap-3 p-4', isQuiet && 'bg-surface-secondary shadow-none')}>
      <View className="flex-row items-start gap-3">
        <IconTile name={icon} size="sm" tone={tone} />
        <View className="flex-1 gap-0.5 pt-1">
          <Text
            className={cn(
              'text-foreground',
              isQuiet ? 'text-sm font-medium' : 'text-[15px] font-semibold',
            )}
          >
            {title}
          </Text>
          {description !== undefined && <Text className="text-sm text-muted">{description}</Text>}
        </View>
      </View>
      {(action ?? dismiss) && (
        <View className="flex-row justify-end gap-2">
          {dismiss && (
            <Button hitSlop={4} onPress={dismiss.onPress} size="sm" variant="ghost">
              {dismiss.label}
            </Button>
          )}
          {action && (
            <Button hitSlop={4} onPress={action.onPress} size="sm">
              {action.label}
            </Button>
          )}
        </View>
      )}
    </Card>
  );
}
