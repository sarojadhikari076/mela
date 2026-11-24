import { cn, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';

import { Icon, type IconName } from './icon';

type BarButtonProps = {
  icon: IconName;
  /** What it does, said by TalkBack, as the icon alone says nothing to a reader. */
  label: string;
  onPress: () => void;
  /** The accent for the page's one action, the text colour for the rest. */
  tone?: 'accent' | 'foreground';
  /** On a filled circle, for a bar over artwork, where a bare symbol would be lost in it. */
  isOnImage?: boolean;
};

/**
 * An icon button in Android's top app bar (decision 1081), as Material 3 draws one: a 48-point
 * target round a 24-point symbol, rippling in a circle. Expo Router's toolbar, which iOS's bar uses,
 * needs `@expo/ui` on Android, which the apps don't carry, so Android's bar is drawn with these.
 */
export function BarButton({
  icon,
  label,
  onPress,
  tone = 'foreground',
  isOnImage = false,
}: BarButtonProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      animation={false}
      className={cn(
        'size-12 items-center justify-center overflow-hidden rounded-full',
        isOnImage && 'bg-surface/85',
      )}
      onPress={onPress}
    >
      <PressableFeedback.Ripple />
      <View pointerEvents="none">
        <Icon name={icon} size={24} tone={tone} />
      </View>
    </PressableFeedback>
  );
}
