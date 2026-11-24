import { languageOf } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FieldRow } from '@mela/native/ui/form-group';
import { Icon } from '@mela/native/ui/icon';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Button, PressableFeedback, useThemeColor } from 'heroui-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Platform, TextInput, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { clock } from './venue-format';

const MINUTE_MS = 60_000;

/**
 * A shift's time is a clock face, no day and no zone, so the picker reads and writes it in UTC,
 * where a minute of the day is the same number on every phone.
 */
const FACE = 'UTC';

type ClockFieldProps = { label: string; minutes: number; onChange: (minutes: number) => void };

/**
 * A time of day, which is minutes after midnight and no instant, so it stays the phone's own
 * picker rather than the calendar's sheet (decision 1080): a row of its group with its label at
 * the start and iOS's compact time button at the end, or Android's dialog from a button there.
 */
export function ClockField({ label, minutes, onChange }: ClockFieldProps) {
  const accent = useThemeColor('accent');
  const language = languageOf(useLocale());
  const value = new Date(minutes * MINUTE_MS);
  const choose = (chosen: Date) => {
    onChange(chosen.getUTCHours() * 60 + chosen.getUTCMinutes());
  };

  return (
    <FieldRow label={label}>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          accentColor={accent}
          accessibilityLabel={label}
          display="compact"
          minuteInterval={5}
          mode="time"
          onValueChange={(_, chosen) => {
            choose(chosen);
          }}
          timeZoneName={FACE}
          value={value}
        />
      ) : (
        <Button
          onPress={() => {
            DateTimePickerAndroid.open({
              value,
              mode: 'time',
              is24Hour: true,
              timeZoneName: FACE,
              onValueChange: (_, chosen) => {
                choose(chosen);
              },
            });
          }}
          size="sm"
          variant="secondary"
        >
          {clock(minutes, language)}
        </Button>
      )}
    </FieldRow>
  );
}

type FormButtonsProps = {
  /** The form's Save, or Add for a new thing. */
  saveLabel: string;
  onSave: () => void;
  /** Only for something already saved, which asks first before it goes. */
  onRemove?: () => void;
  isBusy: boolean;
};

/** Saving, and for something already there, removing it, which the route asks about first. */
export function FormButtons({ saveLabel, onSave, onRemove, isBusy }: FormButtonsProps) {
  const t = useTranslations('venueApp');

  return (
    <View className="gap-3 pt-1">
      <Button isDisabled={isBusy} onPress={onSave}>
        {saveLabel}
      </Button>
      {onRemove !== undefined && (
        <Button isDisabled={isBusy} onPress={onRemove} variant="danger-soft">
          <Icon name="delete" size={16} tone="danger-soft-foreground" />
          <Button.Label>{t('remove')}</Button.Label>
        </Button>
      )}
    </View>
  );
}

type RowButtonProps = { label: string; onPress: () => void };

/** A line's own minus, at its end, to take that line out of a list that grows. */
export function RemoveLineButton({ label, onPress }: RowButtonProps) {
  return (
    <Button accessibilityLabel={label} isIconOnly onPress={onPress} size="sm" variant="ghost">
      <Icon name="minus" size={17} tone="danger" />
    </Button>
  );
}

/**
 * Adding one more line to a list that grows, such as a dish or a cancellation rule: the last row
 * of its group, a plus and the words in the accent, as iOS's Contacts adds a phone number
 * (decision 1080).
 */
export function AddLineButton({ label, onPress }: RowButtonProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      animation={false}
      onPress={onPress}
    >
      {Platform.OS === 'ios' ? <PressableFeedback.Highlight /> : <PressableFeedback.Ripple />}
      <View className="min-h-12 flex-row items-center gap-3 px-4">
        <Icon name="add" size={18} tone="accent" weight="semibold" />
        <Text className="text-base text-accent">{label}</Text>
      </View>
    </PressableFeedback>
  );
}

type FormNoteProps = { children: string };

/** A short line under a group of fields, such as how an end before the start reads. */
export function FormNote({ children }: FormNoteProps) {
  return <Text className="text-sm text-muted">{children}</Text>;
}

/** What's wrong with a list as a whole, such as one hall chosen to combine, under it. */
export function FormProblem({ children }: FormNoteProps) {
  return (
    <Text accessibilityLiveRegion="polite" className="text-sm text-danger">
      {children}
    </Text>
  );
}

type LineFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  /** Said to VoiceOver and shown inside the empty field: "Dish 3". */
  label: string;
  removeLabel: string;
  onRemove: () => void;
};

/**
 * One line of a list that grows, such as a dish on the menu: a row of its group with the text
 * alone, its name inside it while empty, and its own minus at the row's end, so forty lines stay
 * forty rows, not forty labelled fields (decisions 1020, 1080).
 */
export function LineField<Values extends FieldValues>({
  control,
  name,
  label,
  removeLabel,
  onRemove,
}: LineFieldProps<Values>) {
  const [placeholder, accent] = useThemeColor(['field-placeholder', 'accent']);
  const {
    field: { ref, value, onBlur, onChange },
    fieldState,
  } = useController({ control, name });

  return (
    <View>
      <View className="min-h-12 flex-row items-center gap-1 pl-4 pr-1">
        <TextInput
          accessibilityLabel={label}
          autoCapitalize="sentences"
          autoComplete="off"
          className="min-h-12 flex-1 py-3 text-base font-normal text-foreground"
          onBlur={onBlur}
          onChangeText={onChange}
          placeholder={label}
          placeholderTextColor={placeholder}
          ref={ref}
          selectionColor={accent}
          style={{ lineHeight: undefined }}
          submitBehavior="blurAndSubmit"
          value={typeof value === 'string' ? value : ''}
        />
        <RemoveLineButton label={removeLabel} onPress={onRemove} />
      </View>
      {fieldState.error?.message !== undefined && (
        <Text accessibilityLiveRegion="polite" className="-mt-1 px-4 pb-2.5 text-sm text-danger">
          {fieldState.error.message}
        </Text>
      )}
    </View>
  );
}
