import { Text } from '@mela/native/text';
import { FilterBar, Segment } from '@mela/native/ui/segment';
import { View } from 'react-native';

import { SelectField } from './select-field';

type ChoiceProps<Value extends string | number> = {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string; count?: number }[];
  onChange: (value: Value) => void;
  /** Its label shown above, where the screen doesn't already say what it chooses. */
  isLabelShown?: boolean;
  /**
   * A list read from data, such as the team or the months a report covers, which can grow without
   * end: a picker field, whatever its length now (decision 1015).
   */
  isOpenEnded?: boolean;
};

/** Past this many answers, even a fixed list is a picker rather than a row of pills. */
const MOST_PILLS = 8;

/** The most answers a segmented control holds before its labels would be cut short. */
const MOST_SEGMENTS = 3;

/**
 * A few answers a thumb taps once, held by the screen rather than a form (decision 1015): two or
 * three as a segmented control, such as Home's range or orders against the audience; more as pills
 * in a row that scrolls sideways, such as a list's statuses; and a list read from data, or a long
 * one, as a picker field, so a team of a hundred is still one line.
 */
export function Choice<Value extends string | number>({
  label,
  value,
  options,
  onChange,
  isLabelShown = false,
  isOpenEnded = false,
}: ChoiceProps<Value>) {
  if (isOpenEnded || options.length > MOST_PILLS) {
    return (
      <SelectField
        label={label}
        onChange={(chosen) => {
          const option = options.find((each) => String(each.value) === chosen);

          if (option) {
            onChange(option.value);
          }
        }}
        options={options.map((option) => ({ value: String(option.value), label: option.label }))}
        value={String(value)}
      />
    );
  }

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
