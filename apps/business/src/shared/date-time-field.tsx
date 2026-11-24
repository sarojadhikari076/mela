import type { ZonedDateTime } from '@internationalized/date';
import { Text } from '@mela/native/text';
import { FieldRow, useIsInFormGroup } from '@mela/native/ui/form-group';
import { Icon } from '@mela/native/ui/icon';
import type { PickerSheetRef } from '@mela/native/ui/picker-sheet';
import { Description, FieldError, Label, PressableFeedback } from 'heroui-native';
import { useRef, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { WhenSheet } from './date-time-sheet';
import {
  aWeekAhead,
  pickTimeOnAndroid,
  useWords,
  zonedOf,
  type Pane,
  type Words,
} from './date-time-values';

export type DateTimeFieldProps = {
  label: string;
  /** Under the field, such as what leaving it empty means. */
  description?: string;
  /** An instant, or null for nothing chosen yet. */
  value: string | null;
  onChange: (value: string | null) => void;
  /** The zone it's read and chosen in: the event's or the venue's, never the phone's. */
  timeZone: string;
  /** A day and a time, or a day alone. */
  mode?: 'datetime' | 'date';
  /** Leaving it empty means something, such as sales starting when the event is published. */
  canClear?: boolean;
  /** What an empty one says, such as "When it goes on sale"; "Choose a day and time" otherwise. */
  placeholder?: string;
  error?: string;
  /** The first day that can be chosen, such as today for an appointment. */
  minDay?: string;
};

/**
 * A day and a time chosen in a given zone (decision 1080), as HeroUI Pro's DatePicker and iOS's
 * Calendar choose one: the field shows the day and the time as two pills, each opening one sheet
 * on its own pane, a month to tap a day on or the time's wheel, with the other a tap away at its
 * top. The sheet works on a draft: Done keeps it, a drag down leaves the field as it was. A
 * palace's days carry their Bikram Sambat day too. On Android the time is the system's dialog.
 */
export function DateTimeField({
  label,
  description,
  value,
  onChange,
  timeZone,
  mode = 'datetime',
  canClear = false,
  placeholder,
  error,
  minDay,
}: DateTimeFieldProps) {
  const sheet = useRef<PickerSheetRef>(null);
  const chosen = zonedOf(value, timeZone);
  const [draft, setDraft] = useState<ZonedDateTime>(() => chosen ?? aWeekAhead(timeZone));
  const [pane, setPane] = useState<Pane>('date');
  const words = useWords(chosen, timeZone);
  const open = (onPane: Pane) => {
    Keyboard.dismiss();
    setDraft(chosen ?? aWeekAhead(timeZone));
    setPane(onPane);
    void sheet.current?.present();
  };
  const keep = (next: ZonedDateTime) => {
    onChange(next.toDate().toISOString());
  };

  return (
    <>
      <FieldFace
        description={description}
        error={error}
        label={label}
        mode={mode}
        onDate={() => {
          open('date');
        }}
        onTime={() => {
          if (Platform.OS === 'android' && chosen !== null) {
            pickTimeOnAndroid(chosen, timeZone, keep);
          } else {
            open('time');
          }
        }}
        placeholder={placeholder}
        words={words}
      />
      <WhenSheet
        draft={draft}
        label={label}
        minDay={minDay}
        mode={mode}
        onClear={
          canClear && value !== null
            ? () => {
                onChange(null);
                void sheet.current?.dismiss();
              }
            : undefined
        }
        onClose={() => {
          void sheet.current?.dismiss();
        }}
        onDraft={setDraft}
        onKeep={keep}
        onPane={setPane}
        pane={pane}
        ref={sheet}
        timeZone={timeZone}
      />
    </>
  );
}

type FieldFaceProps = Pick<
  DateTimeFieldProps,
  'label' | 'description' | 'error' | 'placeholder' | 'mode'
> & {
  words: Words | null;
  onDate: () => void;
  onTime: () => void;
};

/**
 * What the field shows: the day and the time as pills, or what an empty one means; a row of its
 * group, or a label over a box elsewhere, with its BS day and its explanation under it.
 */
function FieldFace({
  label,
  description,
  error,
  placeholder,
  mode = 'datetime',
  words,
  onDate,
  onTime,
}: FieldFaceProps) {
  const t = useTranslations('picker');
  const isInGroup = useIsInFormGroup();
  const empty = placeholder ?? (mode === 'date' ? t('chooseDay') : t('chooseWhen'));
  const underLine = [words?.line, description].filter(Boolean).join(' · ');
  const pills =
    words === null ? (
      <PressableFeedback
        accessibilityLabel={`${label}, ${empty}`}
        accessibilityRole="button"
        className="flex-row items-center gap-1.5 py-3"
        onPress={onDate}
      >
        <Text className="text-base text-field-placeholder" numberOfLines={1}>
          {empty}
        </Text>
        <Icon name="calendar" size={15} tone="muted" />
      </PressableFeedback>
    ) : (
      <View className="flex-row flex-wrap items-center justify-end gap-1.5 py-2">
        <Pill label={`${label}, ${t('date')}: ${words.date}`} onPress={onDate} text={words.date} />
        {mode === 'datetime' && (
          <Pill
            label={`${label}, ${t('time')}: ${words.time}`}
            onPress={onTime}
            text={words.time}
          />
        )}
      </View>
    );

  if (isInGroup) {
    return (
      <FieldRow description={underLine || undefined} error={error} label={label}>
        {pills}
      </FieldRow>
    );
  }

  return (
    <View className="gap-2">
      <Label>{label}</Label>
      <View className="select__trigger--variant-default justify-start">{pills}</View>
      {error !== undefined ? (
        <FieldError isInvalid>{error}</FieldError>
      ) : (
        underLine !== '' && <Description>{underLine}</Description>
      )}
    </View>
  );
}

type PillProps = { text: string; label: string; onPress: () => void };

/** The day or the time as iOS's compact picker shows it, a soft pill that opens its pane. */
function Pill({ text, label, onPress }: PillProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      animation={{ scale: { value: 0.96 } }}
      className="rounded-lg bg-default px-2.5 py-1.5"
      onPress={onPress}
      style={{ borderCurve: 'continuous' }}
    >
      <Text className="text-base text-foreground tabular-nums" numberOfLines={1}>
        {text}
      </Text>
    </PressableFeedback>
  );
}
