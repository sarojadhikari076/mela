import { whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Button, Label, useThemeColor } from 'heroui-native';
import { Platform, View } from 'react-native';
import { useLocale } from 'use-intl';

/** A palace's clock is Nepal's, wherever the phone is (decision 693). */
const NEPAL = 'Asia/Kathmandu';

type WhenFieldProps = {
  label: string;
  /** Under the field, such as "Nepal time". */
  description?: string;
  value: Date;
  onChange: (value: Date) => void;
};

/**
 * A day and a time, in the phone's own pickers and Nepal's clock: iOS's compact date and time
 * buttons, or Android's date dialog then its time dialog. What was chosen is written under it in
 * Bikram Sambat, as the palace reads it.
 */
export function WhenField({ label, description, value, onChange }: WhenFieldProps) {
  const language = useLocale();
  const accent = useThemeColor('accent');

  return (
    <View className="gap-2">
      <Label>{label}</Label>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          accentColor={accent}
          accessibilityLabel={label}
          display="compact"
          minuteInterval={5}
          mode="datetime"
          onValueChange={(_, chosen) => {
            onChange(chosen);
          }}
          // UIKit insets its compact pills 9 points inside the picker: back to the label's edge.
          style={{ alignSelf: 'flex-start', marginLeft: -9 }}
          timeZoneName={NEPAL}
          value={value}
        />
      ) : (
        <Button
          className="self-start"
          onPress={() => {
            pickOnAndroid(value, onChange);
          }}
          variant="secondary"
        >
          {whenInNepal(value.toISOString(), language)}
        </Button>
      )}
      <Text className="text-sm text-muted">
        {[Platform.OS === 'ios' ? whenInNepal(value.toISOString(), language) : null, description]
          .filter(Boolean)
          .join(' · ')}
      </Text>
    </View>
  );
}

/** Android has no date-and-time picker: the date's dialog, then the time's on the day chosen. */
function pickOnAndroid(value: Date, onChange: (value: Date) => void) {
  DateTimePickerAndroid.open({
    value,
    mode: 'date',
    timeZoneName: NEPAL,
    onValueChange: (_, day) => {
      DateTimePickerAndroid.open({
        value: day,
        mode: 'time',
        is24Hour: true,
        timeZoneName: NEPAL,
        onValueChange: (_event, time) => {
          onChange(time);
        },
      });
    },
  });
}
