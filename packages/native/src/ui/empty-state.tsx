import { Button } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName } from './icon';
import { IconTile, type TileTone } from './icon-tile';

export type EmptyAction = { label: string; onPress: () => void; icon?: IconName };

type EmptyStateProps = {
  icon: IconName;
  title: string;
  description?: string;
  tone?: TileTone;
  action?: EmptyAction;
  /**
   * In line, where it stands in for one section's rows on a page with more on it: a row's shape,
   * its tile, words and action side by side. Otherwise it fills the page, centred.
   */
  isInline?: boolean;
};

/**
 * What an empty or unread list says (doc 04's "every state is designed"), as HeroUI Pro's
 * EmptyState: an icon on a soft tile, what would be here, how the first one gets here, and the one
 * action that does it. Where a page holds more than the list, it takes the space of a row, not a
 * card's worth of it (decision 1015).
 */
export function EmptyState({
  icon,
  title,
  description,
  tone = 'neutral',
  action,
  isInline = false,
}: EmptyStateProps) {
  if (isInline) {
    return (
      <View className="min-h-[52px] flex-row items-center gap-3.5 py-1">
        <IconTile name={icon} tone={tone} />
        <View className="flex-1 gap-0.5">
          <Text accessibilityRole="header" className="text-base font-medium text-foreground">
            {title}
          </Text>
          {description !== undefined && <Text className="text-sm text-muted">{description}</Text>}
        </View>
        {action && (
          <Button onPress={action.onPress} size="sm" variant="secondary">
            <Button.Label>{action.label}</Button.Label>
          </Button>
        )}
      </View>
    );
  }

  return (
    <View className="items-center gap-3 px-6 py-10">
      <IconTile name={icon} size="lg" tone={tone} />
      <View className="items-center gap-1">
        <Text
          accessibilityRole="header"
          className="text-center text-base font-semibold text-foreground"
        >
          {title}
        </Text>
        {description !== undefined && (
          <Text className="text-center text-sm text-muted">{description}</Text>
        )}
      </View>
      {action && (
        <Button onPress={action.onPress} size="sm" variant="secondary">
          {action.icon && <Icon name={action.icon} size={16} tone="accent-soft-foreground" />}
          <Button.Label>{action.label}</Button.Label>
        </Button>
      )}
    </View>
  );
}

type ErrorStateProps = { title: string; retry: string; onRetry: () => void; isInline?: boolean };

/** What a list or a figure says when it couldn't be read: plainly, with the way to try again. */
export function ErrorState({ title, retry, onRetry, isInline = false }: ErrorStateProps) {
  return (
    <EmptyState
      action={{ label: retry, onPress: onRetry, icon: 'refresh' }}
      icon="offline"
      isInline={isInline}
      title={title}
      tone="warning"
    />
  );
}
