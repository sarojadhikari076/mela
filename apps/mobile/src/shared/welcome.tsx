import { Text } from '@mela/native/text';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Button } from 'heroui-native';
import { View } from 'react-native';

type WelcomeAction = { label: string; onPress: () => void };

type WelcomeProps = {
  icon: IconName;
  title: string;
  lead: string;
  primary: WelcomeAction;
  secondary: WelcomeAction;
  /** A third way in, quieter still, where a tab has one. */
  tertiary?: WelcomeAction;
};

/**
 * A tab with nothing of the person's in it yet: what it holds once there's something, and the
 * ways in, the main one first. Tickets' and Functions' alike.
 */
export function Welcome({ icon, title, lead, primary, secondary, tertiary }: WelcomeProps) {
  return (
    <View className="items-center gap-6 pt-10">
      <IconTile name={icon} size="lg" />
      <View className="items-center gap-2">
        <Text className="text-center text-xl font-semibold text-foreground">{title}</Text>
        <Text className="text-center text-base text-muted">{lead}</Text>
      </View>
      <View className="w-full gap-2">
        <Button onPress={primary.onPress} size="lg">
          {primary.label}
        </Button>
        <Button onPress={secondary.onPress} size="lg" variant="ghost">
          {secondary.label}
        </Button>
        {tertiary && (
          <Button onPress={tertiary.onPress} size="lg" variant="ghost">
            {tertiary.label}
          </Button>
        )}
      </View>
    </View>
  );
}
