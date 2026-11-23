import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import * as Haptics from 'expo-haptics';
import { cn, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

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

type QuantityStepperProps = {
  name: string;
  quantity: number;
  canAdd: boolean;
  onChange: (direction: 1 | -1) => void;
};

/**
 * How many of a ticket (decision 1039): minus, the count, plus, each 40 points and a little more
 * to a thumb, the plus in the accent while there's room for another. Read out as one adjustable
 * control, so VoiceOver's swipe up and down changes it as a native stepper's does.
 */
export function QuantityStepper({ name, quantity, canAdd, onChange }: QuantityStepperProps) {
  const t = useTranslations('picker');

  return (
    <View
      accessibilityActions={[
        { name: 'increment', label: t('add', { name }) },
        { name: 'decrement', label: t('remove', { name }) },
      ]}
      accessibilityLabel={name}
      accessibilityRole="adjustable"
      accessibilityValue={{ text: String(quantity) }}
      accessible
      className="flex-row items-center gap-3"
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment' && canAdd) {
          onChange(1);
        } else if (nativeEvent.actionName === 'decrement' && quantity > 0) {
          onChange(-1);
        }
      }}
    >
      <StepButton
        icon="minus"
        isDisabled={quantity === 0}
        label={t('remove', { name })}
        onPress={() => {
          onChange(-1);
        }}
      />
      <Text className="w-6 text-center text-lg font-semibold tabular-nums text-foreground">
        {quantity}
      </Text>
      <StepButton
        icon="add"
        isDisabled={!canAdd}
        label={t('add', { name })}
        onPress={() => {
          onChange(1);
        }}
      />
    </View>
  );
}
