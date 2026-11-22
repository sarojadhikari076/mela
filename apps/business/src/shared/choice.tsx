import { Text } from '@mela/native/text';
import { FilterBar, Segment } from '@mela/native/ui/segment';
import { View } from 'react-native';

type ChoiceProps<Value extends string | number> = {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string; count?: number }[];
  onChange: (value: Value) => void;
  /** Its label shown above, where the screen doesn't already say what it chooses. */
  isLabelShown?: boolean;
};

/** The most answers a segmented control holds before its labels would be cut short. */
const MOST_SEGMENTS = 3;

/**
 * A few answers a thumb taps once, held by the screen rather than a form (decision 1015): two or
 * three as a segmented control, such as Home's range or orders against the audience; more as pills
 * in a row that scrolls sideways, such as a list's statuses.
 */
export function Choice<Value extends string | number>({
  label,
  value,
  options,
  onChange,
  isLabelShown = false,
}: ChoiceProps<Value>) {
  const control =
    options.length <= MOST_SEGMENTS ? (
      <Segment label={label} onChange={onChange} options={options} value={value} />
    ) : (
      <FilterBar label={label} onChange={onChange} options={options} value={value} />
    );

  if (!isLabelShown) {
    return control;
  }

  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-muted">{label}</Text>
      {control}
    </View>
  );
}
