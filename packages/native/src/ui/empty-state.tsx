import { Button, Card } from 'heroui-native';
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
  /** On its own card, where it stands in for a section's rows; bare where it fills a list. */
  isFramed?: boolean;
};

/**
 * What an empty or unread list says (doc 04's "every state is designed"), as HeroUI Pro's
 * EmptyState: an icon on a soft tile, what would be here, how the first one gets here, and the one
 * action that does it.
 */
export function EmptyState({
  icon,
  title,
  description,
  tone = 'neutral',
  action,
  isFramed = false,
}: EmptyStateProps) {
  const body = (
    <View className="items-center gap-4 px-6 py-8">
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

  return isFramed ? <Card className="p-0">{body}</Card> : body;
}

type ErrorStateProps = { title: string; retry: string; onRetry: () => void; isFramed?: boolean };

/** What a list or a figure says when it couldn't be read: plainly, with the way to try again. */
export function ErrorState({ title, retry, onRetry, isFramed = false }: ErrorStateProps) {
  return (
    <EmptyState
      action={{ label: retry, onPress: onRetry, icon: 'refresh' }}
      icon="offline"
      isFramed={isFramed}
      title={title}
      tone="warning"
    />
  );
}
