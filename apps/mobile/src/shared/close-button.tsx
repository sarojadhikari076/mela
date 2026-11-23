import { Icon } from '@mela/native/ui/icon';
import { PressableFeedback } from 'heroui-native';

type CloseButtonProps = { label: string; onPress: () => void };

/** A page sheet's way out at the bar's leading end, as iOS's own sheets close: a cross. */
export function CloseButton({ label, onPress }: CloseButtonProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      className="size-9 items-center justify-center"
      hitSlop={8}
      onPress={onPress}
    >
      <Icon name="close" size={18} weight="semibold" />
    </PressableFeedback>
  );
}
