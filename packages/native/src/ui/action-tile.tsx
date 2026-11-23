import { Card, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName } from './icon';
import { IconTile, type TileTone } from './icon-tile';

type ActionTileProps = {
  icon: IconName;
  title: string;
  /** One line on what it's for. */
  description: string;
  tone?: TileTone;
  onPress: () => void;
};

/**
 * A way into a whole mode of the app, such as the door or the box office: a tile two to a row,
 * its icon on top, its name, and what it's for, pressing in a little under a finger. It replaces a
 * card with a red button, which shouted louder than the page's one primary action.
 */
export function ActionTile({
  icon,
  title,
  description,
  tone = 'accent',
  onPress,
}: ActionTileProps) {
  return (
    <PressableFeedback
      accessibilityHint={description}
      accessibilityLabel={title}
      accessibilityRole="button"
      animation={{ scale: { value: 0.97 } }}
      className="min-w-[44%] flex-1"
      onPress={onPress}
    >
      <Card className="flex-1 gap-2.5 p-4">
        <View className="flex-row items-start justify-between">
          <IconTile name={icon} tone={tone} />
          <Icon name="chevronRight" size={13} tone="muted" weight="semibold" />
        </View>
        <View className="gap-0.5">
          <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
            {title}
          </Text>
          <Text className="text-sm text-muted" numberOfLines={3}>
            {description}
          </Text>
        </View>
      </Card>
    </PressableFeedback>
  );
}
