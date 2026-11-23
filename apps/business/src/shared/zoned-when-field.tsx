import { now } from '@internationalized/date';
import { formatDateTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Button, Description, FieldError, Label, LinkButton, useThemeColor } from 'heroui-native';
import { Platform, Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

/**
 * A week ahead at six in the evening on the event's clock, when most events start, where a field
 * with nothing in it starts when it's first opened. On the phone's clock it would land on whatever
 * hour that is in Kathmandu, a quarter to nine in the morning from London.
 */
function aWeekAhead(timeZone: string): Date {
  return now(timeZone)
    .add({ weeks: 1 })
    .set({ hour: 18, minute: 0, second: 0, millisecond: 0 })
    .toDate();
}

export type ZonedWhenFieldProps = {
  label: string;
  description?: string;
  /** An instant, or null for nothing chosen yet. */
  value: string | null;
  onChange: (value: string | null) => void;
  /** The zone it's read and chosen in: the event's, not the phone's. */
  timeZone: string;
  /** Leaving it empty means something, such as sales starting when the event is published. */
  canClear?: boolean;
  /** What an empty one says, such as "When it goes on sale"; "Choose a day and time" otherwise. */
  placeholder?: string;
  error?: string;
};

/** Android has no date-and-time picker: the date's dialog, then the time's on the day chosen. */
function pickOnAndroid(value: Date, timeZone: string, onChange: (value: Date) => void) {
  DateTimePickerAndroid.open({
    value,
    mode: 'date',
    timeZoneName: timeZone,
    onValueChange: (_, day) => {
      DateTimePickerAndroid.open({
        value: day,
        mode: 'time',
        is24Hour: true,
        timeZoneName: timeZone,
        onValueChange: (_event, time) => {
          onChange(time);
        },
      });
    },
  });
}

/**
 * The instant chosen, or null for none: an empty or unreadable one too, which UIKit's picker would
 * crash on rather than show.
 */
function readable(value: string | null): Date | null {
  const date = value ? new Date(value) : null;

  return date !== null && Number.isFinite(date.getTime()) ? date : null;
}

type EmptyWhenProps = { label: string; placeholder: string; onPress: () => void };

/**
 * Nothing chosen yet: a field like the pickers beside it, HeroUI's own trigger (decision 1015),
 * saying what an empty one means and opening on a week ahead, in the evening.
 */
function EmptyWhen({ label, placeholder, onPress }: EmptyWhenProps) {
  return (
    <Pressable
      accessibilityHint={placeholder}
      accessibilityLabel={label}
      accessibilityRole="button"
      className="select__trigger--variant-default"
      onPress={onPress}
    >
      <Text className="select__value select__value--is-selected-false">{placeholder}</Text>
      <Icon name="calendar" size={17} tone="muted" />
    </Pressable>
  );
}

/**
 * A day and a time chosen in a given zone (decision 1023), as an event's start and its sales are:
 * the phone's own pickers set to the event's clock, wherever the phone is. One left empty is a
 * field saying so, which a press fills with a week ahead; one that may be empty offers to clear it
 * again.
 */
export function ZonedWhenField(props: ZonedWhenFieldProps) {
  const t = useTranslations('eventSetup');
  const language = useLocale();
  const accent = useThemeColor('accent');
  const { label, value, timeZone } = props;
  const chosen = readable(value);
  const set = (next: Date) => {
    props.onChange(next.toISOString());
  };

  return (
    <View className="gap-2">
      <Label>{label}</Label>
      {chosen === null ? (
        <EmptyWhen
          label={label}
          onPress={() => {
            set(aWeekAhead(timeZone));
          }}
          placeholder={props.placeholder ?? t('chooseWhen')}
        />
      ) : (
        <View className="min-h-11 flex-row items-center gap-3">
          {Platform.OS === 'ios' ? (
            <DateTimePicker
              accentColor={accent}
              accessibilityLabel={label}
              display="compact"
              minuteInterval={5}
              mode="datetime"
              onValueChange={(_, next) => {
                set(next);
              }}
              // UIKit insets its compact pills 9 points inside the picker: back to the label's edge.
              style={{ alignSelf: 'flex-start', marginLeft: -9 }}
              timeZoneName={timeZone}
              value={chosen}
            />
          ) : (
            <Button
              onPress={() => {
                pickOnAndroid(chosen, timeZone, set);
              }}
              size="sm"
              variant="secondary"
            >
              {formatDateTimeIn(chosen.toISOString(), { timeZone, language })}
            </Button>
          )}
          {props.canClear === true && (
            <LinkButton
              onPress={() => {
                props.onChange(null);
              }}
              size="sm"
            >
              {t('clear')}
            </LinkButton>
          )}
        </View>
      )}
      {props.error !== undefined ? (
        <FieldError isInvalid>{props.error}</FieldError>
      ) : (
        props.description !== undefined && <Description>{props.description}</Description>
      )}
    </View>
  );
}
