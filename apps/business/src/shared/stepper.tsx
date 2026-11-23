import { Text } from '@mela/native/text';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { selectionAsync } from 'expo-haptics';
import { cn, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';

export type StepperProps = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** What VoiceOver and TalkBack say for each button. */
  fewerLabel: string;
  moreLabel: string;
  /** A count that fills a card, or one on a list's line. */
  size?: 'large' | 'line';
};

const SIZES = {
  large: { button: 'size-14', icon: 22, gap: 'gap-6', value: 'min-w-12 text-4xl' },
  line: { button: 'size-9', icon: 15, gap: 'gap-1.5', value: 'min-w-7 text-lg' },
} as const;

type StepButtonProps = {
  icon: IconName;
  label: string;
  isDisabled: boolean;
  size: keyof typeof SIZES;
  onPress: () => void;
};

/** One of the stepper's round buttons: a circle, never stretched, with a tick as it counts. */
function StepButton({ icon, label, isDisabled, size, onPress }: StepButtonProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      animation={{ scale: { value: 0.9 } }}
      className={cn(
        'items-center justify-center rounded-full bg-default',
        SIZES[size].button,
        isDisabled && 'opacity-40',
      )}
      hitSlop={6}
      isDisabled={isDisabled}
      onPress={() => {
        void selectionAsync();
        onPress();
      }}
    >
      <Icon name={icon} size={SIZES[size].icon} tone="accent" weight="semibold" />
    </PressableFeedback>
  );
}

/**
 * A count changed one at a time with round buttons a thumb can't miss at a busy door or counter
 * (decision 1015), as iOS's own steppers sit: how many come in on a pass (decision 930), or how
 * many of a ticket a box office sells (M4).
 */
export function Stepper({
  value,
  min,
  max,
  onChange,
  fewerLabel,
  moreLabel,
  size = 'large',
}: StepperProps) {
  return (
    <View className={cn('flex-row items-center', SIZES[size].gap)}>
      <StepButton
        icon="minus"
        isDisabled={value <= min}
        label={fewerLabel}
        onPress={() => {
          onChange(Math.max(min, value - 1));
        }}
        size={size}
      />
      <Text
        accessibilityLiveRegion="polite"
        className={cn(
          'text-center font-semibold tabular-nums',
          SIZES[size].value,
          value === 0 ? 'text-muted' : 'text-foreground',
        )}
      >
        {String(value)}
      </Text>
      <StepButton
        icon="add"
        isDisabled={value >= max}
        label={moreLabel}
        onPress={() => {
          onChange(Math.min(max, value + 1));
        }}
        size={size}
      />
    </View>
  );
}
