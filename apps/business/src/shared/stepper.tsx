import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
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

/**
 * A count changed one at a time with buttons a thumb can't miss at a busy door or counter: how
 * many come in on a pass (decision 930), or how many of a ticket a box office sells (M4).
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
  const isLarge = size === 'large';

  return (
    <View className={isLarge ? 'flex-row items-center gap-6' : 'flex-row items-center gap-2'}>
      <Button
        accessibilityLabel={fewerLabel}
        isDisabled={value <= min}
        onPress={() => {
          onChange(Math.max(min, value - 1));
        }}
        variant="secondary"
      >
        −
      </Button>
      <Text
        accessibilityLiveRegion="polite"
        className={
          isLarge
            ? 'text-4xl font-semibold text-foreground tabular-nums'
            : 'w-8 text-center text-xl font-semibold text-foreground tabular-nums'
        }
      >
        {String(value)}
      </Text>
      <Button
        accessibilityLabel={moreLabel}
        isDisabled={value >= max}
        onPress={() => {
          onChange(Math.min(max, value + 1));
        }}
        variant="secondary"
      >
        +
      </Button>
    </View>
  );
}
