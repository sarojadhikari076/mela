import { today, toCalendarDate, type ZonedDateTime } from '@internationalized/date';
import { NEPAL_TIME_ZONE } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Calendar } from '@mela/native/ui/calendar';
import { Icon } from '@mela/native/ui/icon';
import { PickerSheet, type PickerSheetRef } from '@mela/native/ui/picker-sheet';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { cn, LinkButton, PressableFeedback } from 'heroui-native';
import type { Ref } from 'react';
import { Platform, View } from 'react-native';
import { useUniwind } from 'uniwind';
import { useLocale, useTranslations } from 'use-intl';

import { atTime, onDay, pickTimeOnAndroid, useWords, type Pane } from './date-time-values';

export type WhenSheetProps = {
  ref: Ref<PickerSheetRef>;
  label: string;
  mode: 'datetime' | 'date';
  timeZone: string;
  minDay: string | undefined;
  draft: ZonedDateTime;
  onDraft: (next: ZonedDateTime) => void;
  pane: Pane;
  onPane: (pane: Pane) => void;
  /** Done, or a day tapped on a date alone: what the field takes. */
  onKeep: (next: ZonedDateTime) => void;
  /** Empties the field, where it may be empty and has something in it. */
  onClear?: () => void;
  onClose: () => void;
};

/**
 * The sheet a day and a time are chosen in (decision 1080): the day and the time as two panes a
 * tap apart at its top, the month or iOS's time wheel under them, and a palace's BS day with
 * Nepal's clock at its foot. It works on the draft it's given; Done keeps it.
 */
export function WhenSheet({
  ref,
  label,
  mode,
  timeZone,
  minDay,
  draft,
  onDraft,
  pane,
  onPane,
  onKeep,
  onClear,
  onClose,
}: WhenSheetProps) {
  const t = useTranslations('picker');
  const words = useWords(draft, timeZone);

  return (
    <PickerSheet
      action={
        onClear === undefined ? undefined : (
          <LinkButton onPress={onClear}>
            <LinkButton.Label className="text-base text-accent">{t('clear')}</LinkButton.Label>
          </LinkButton>
        )
      }
      doneLabel={t('done')}
      onDone={() => {
        onKeep(draft);
      }}
      ref={ref}
      title={label}
    >
      <View className="gap-3 px-5 pb-5">
        {mode === 'datetime' && words !== null && (
          <View className="flex-row items-center justify-center gap-2">
            <PaneButton
              icon="calendar"
              isActive={pane === 'date'}
              onPress={() => {
                onPane('date');
              }}
              text={words.date}
            />
            <PaneButton
              icon="clock"
              isActive={pane === 'time'}
              onPress={() => {
                if (Platform.OS === 'android') {
                  pickTimeOnAndroid(draft, timeZone, onKeep);
                  onClose();
                } else {
                  onPane('time');
                }
              }}
              text={words.time}
            />
          </View>
        )}
        {pane === 'date' || mode === 'date' ? (
          <DayPane
            draft={draft}
            minDay={minDay}
            onDay={(next) => {
              onDraft(next);

              if (mode === 'date') {
                onKeep(next);
                onClose();
              } else if (Platform.OS === 'ios') {
                // The day chosen, the time is next, as iOS's Calendar moves on.
                onPane('time');
              }
            }}
            timeZone={timeZone}
          />
        ) : (
          <TimeWheel
            label={label}
            onChange={(time) => {
              onDraft(atTime(draft, time, timeZone));
            }}
            timeZone={timeZone}
            value={draft.toDate()}
          />
        )}
        {words?.line != null && (
          <Text className="text-center text-sm text-muted">{words.line}</Text>
        )}
      </View>
    </PickerSheet>
  );
}

type DayPaneProps = {
  draft: ZonedDateTime;
  timeZone: string;
  minDay: string | undefined;
  onDay: (next: ZonedDateTime) => void;
};

/** The month, on the zone's own today, Sunday first with BS days for a palace. */
function DayPane({ draft, timeZone, minDay, onDay: onPick }: DayPaneProps) {
  const t = useTranslations('picker');
  const language = useLocale();
  const isNepal = timeZone === NEPAL_TIME_ZONE;

  return (
    <Calendar
      labels={{ previous: t('previousMonth'), next: t('nextMonth') }}
      language={language}
      min={minDay}
      onChange={(day) => {
        onPick(onDay(draft, day, timeZone));
      }}
      showsBikramSambat={isNepal}
      today={today(timeZone).toString()}
      value={toCalendarDate(draft).toString()}
      weekStartsOn={isNepal ? 0 : 1}
    />
  );
}

type PaneButtonProps = {
  icon: 'calendar' | 'clock';
  text: string;
  isActive: boolean;
  onPress: () => void;
};

/** The sheet's two panes, the one open in the accent: the day and the time, each a tap away. */
function PaneButton({ icon, text, isActive, onPress }: PaneButtonProps) {
  return (
    <PressableFeedback
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      animation={{ scale: { value: 0.96 } }}
      className={cn(
        'flex-row items-center gap-2 rounded-full px-3.5 py-2',
        isActive ? 'bg-accent-soft' : 'bg-default',
      )}
      onPress={() => {
        if (!isActive) {
          void Haptics.selectionAsync();
          onPress();
        }
      }}
    >
      <Icon name={icon} size={15} tone={isActive ? 'accent' : 'muted'} />
      <Text
        className={cn(
          'text-base font-medium tabular-nums',
          isActive ? 'text-accent-soft-foreground' : 'text-foreground',
        )}
        numberOfLines={1}
      >
        {text}
      </Text>
    </PressableFeedback>
  );
}

type TimeWheelProps = {
  label: string;
  value: Date;
  timeZone: string;
  onChange: (value: Date) => void;
};

/** iOS's own time wheel, five minutes a step, on the zone's clock and in the app's theme. */
function TimeWheel({ label, value, timeZone, onChange }: TimeWheelProps) {
  const { theme } = useUniwind();

  return (
    <View className="items-center">
      <DateTimePicker
        accessibilityLabel={label}
        display="spinner"
        is24Hour
        locale="en_GB"
        minuteInterval={5}
        mode="time"
        onValueChange={(_, time) => {
          onChange(time);
        }}
        themeVariant={theme === 'dark' ? 'dark' : 'light'}
        timeZoneName={timeZone}
        value={value}
      />
    </View>
  );
}
