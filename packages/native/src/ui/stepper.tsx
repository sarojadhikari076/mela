import * as Haptics from 'expo-haptics';
import { cn, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

import { Icon } from './icon';

type StepButtonProps = {
  icon: 'minus' | 'add';
  label: string;
  isDisabled: boolean;
  onPress: () => void;
};

function StepButton({ icon, label, isDisabled, onPress }: StepButtonProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      animation={{ scale: { value: 0.9 } }}
      className={cn(
        'size-10 items-center justify-center rounded-full',
        icon === 'add' && !isDisabled ? 'bg-accent' : 'bg-default',
        isDisabled && 'opacity-40',
      )}
      hitSlop={6}
      isDisabled={isDisabled}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
    >
      <Icon
        name={icon}
        size={17}
        tone={icon === 'add' && !isDisabled ? 'accent-foreground' : 'foreground'}
        weight="bold"
      />
    </PressableFeedback>
  );
}

type StepperProps = {
  /** What is counted, read out with the count, such as the ticket's name. */
  label: string;
  value: number;
  /** The count in the reader's digits, such as Nepali's; the number itself by default. */
  shown?: string;
  /** "Add one Weekend Pass", "One fewer person": what each button does, in the reader's words. */
  increaseLabel: string;
  decreaseLabel: string;
  canIncrease: boolean;
  canDecrease: boolean;
  onChange: (direction: 1 | -1) => void;
};

/**
 * A count on a thumb (decision 1039): minus, the count, plus, each 40 points and a little more,
 * the plus in the accent while there's room for another. Read out as one adjustable control, so
 * VoiceOver's swipe up and down changes it as a native stepper's does. How many of a ticket in
 * Mela's picker, the people a household's invitation is for, and how many of them are coming.
 */
export function Stepper({
  label,
  value,
  shown = String(value),
  increaseLabel,
  decreaseLabel,
  canIncrease,
  canDecrease,
  onChange,
}: StepperProps) {
  return (
    <View
      accessibilityActions={[
        { name: 'increment', label: increaseLabel },
        { name: 'decrement', label: decreaseLabel },
      ]}
      accessibilityLabel={label}
      accessibilityRole="adjustable"
      accessibilityValue={{ text: shown }}
      accessible
      className="flex-row items-center gap-3"
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment' && canIncrease) {
          onChange(1);
        } else if (nativeEvent.actionName === 'decrement' && canDecrease) {
          onChange(-1);
        }
      }}
    >
      <StepButton
        icon="minus"
        isDisabled={!canDecrease}
        label={decreaseLabel}
        onPress={() => {
          onChange(-1);
        }}
      />
      <Text className="min-w-6 text-center text-lg font-semibold tabular-nums text-foreground">
        {shown}
      </Text>
      <StepButton
        icon="add"
        isDisabled={!canIncrease}
        label={increaseLabel}
        onPress={() => {
          onChange(1);
        }}
      />
    </View>
  );
}
