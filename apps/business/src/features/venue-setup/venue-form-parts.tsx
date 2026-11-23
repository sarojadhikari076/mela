import { languageOf } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import {
  Button,
  Card,
  Description,
  FieldError,
  Input,
  Label,
  Switch,
  TextField,
  useThemeColor,
} from 'heroui-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Platform, View } from 'react-native';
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
 * A time of day as iOS's Calendar asks one: its label at the start of the line and the phone's own
 * compact time button at its end, or Android's dialog from a button there.
 */
export function ClockField({ label, minutes, onChange }: ClockFieldProps) {
  const accent = useThemeColor('accent');
  const language = languageOf(useLocale());
  const value = new Date(minutes * MINUTE_MS);
  const choose = (chosen: Date) => {
    onChange(chosen.getUTCHours() * 60 + chosen.getUTCMinutes());
  };

  return (
    <View className="min-h-12 flex-row items-center justify-between gap-3">
      <Label>{label}</Label>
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
          variant="secondary"
        >
          {clock(minutes, language)}
        </Button>
      )}
    </View>
  );
}

type SwitchCardProps = {
  label: string;
  hint: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
};

/** One on-or-off choice on its own card, with what it does under it. */
export function SwitchCard({ label, hint, isOn, onChange }: SwitchCardProps) {
  return (
    <Card className="flex-row items-center gap-4 p-4">
      <View className="flex-1 gap-1">
        <Label>{label}</Label>
        <Description>{hint}</Description>
      </View>
      <Switch accessibilityLabel={label} isSelected={isOn} onSelectedChange={onChange} />
    </Card>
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

/** Adding one more line to a list that grows, such as a dish or a cancellation rule. */
export function AddLineButton({ label, onPress }: RowButtonProps) {
  return (
    <Button className="self-start" onPress={onPress} size="sm" variant="secondary">
      <Icon name="add" size={16} tone="accent-soft-foreground" />
      <Button.Label>{label}</Button.Label>
    </Button>
  );
}

type FormNoteProps = { children: string };

/** A short line under a group of fields, such as how an end before the start reads. */
export function FormNote({ children }: FormNoteProps) {
  return <Text className="text-[13px] text-muted">{children}</Text>;
}

/** What's wrong with a list as a whole, such as one hall chosen to combine, under it. */
export function FormProblem({ children }: FormNoteProps) {
  return (
    <Text accessibilityLiveRegion="polite" className="text-[13px] text-danger">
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
 * One line of a list that grows, such as a dish on the menu: the field alone, its name inside it
 * while empty, and its own minus beside it, so forty lines stay forty lines, not forty labelled
 * fields (decision 1020).
 */
export function LineField<Values extends FieldValues>({
  control,
  name,
  label,
  removeLabel,
  onRemove,
}: LineFieldProps<Values>) {
  const {
    field: { ref, value, onBlur, onChange },
    fieldState,
  } = useController({ control, name });

  return (
    <View className="flex-row items-start gap-1">
      <TextField className="flex-1" isInvalid={fieldState.invalid}>
        <Input
          accessibilityLabel={label}
          autoCapitalize="sentences"
          autoComplete="off"
          onBlur={onBlur}
          onChangeText={onChange}
          placeholder={label}
          ref={ref}
          submitBehavior="blurAndSubmit"
          value={typeof value === 'string' ? value : ''}
        />
        <FieldError>{fieldState.error?.message}</FieldError>
      </TextField>
      <View className="h-12 justify-center">
        <RemoveLineButton label={removeLabel} onPress={onRemove} />
      </View>
    </View>
  );
}
