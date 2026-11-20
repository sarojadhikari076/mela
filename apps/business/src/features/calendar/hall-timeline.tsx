import { slotOf, type Calendar, type CalendarSlot, type SlotState } from '@mela/contracts';
import { bsDate, inNepaliDigits } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Fragment } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { useSlotWord } from './slot-words';

/** A day's column, in points: a 36pt cell is a comfortable tap, and a month is ten screens wide. */
const COLUMN = 36;
const ROW = 'h-9';

/** Each state's square: free an outline, a family's in its colour, the rest greyed. */
const SQUARES = {
  FREE: 'border border-separator',
  HELD: 'bg-warning',
  CONFIRMED: 'bg-success',
  COMPLETED: 'bg-foreground/25',
  BLOCKED: 'bg-foreground/10',
} as const satisfies Record<SlotState, string>;

export type HallTimelineProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  saaitOnly: boolean;
  /** The day it opens scrolled to. */
  focusDay: string;
  onOpenSlot: (date: string, slot: CalendarSlot) => void;
};

/**
 * Every hall and shift against every day of the month (decision 820): "which saait dates are open
 * in Grand Hall" in one look. The halls stay put on the left while the days scroll sideways.
 */
export function HallTimeline({
  calendar,
  halls,
  saaitOnly,
  focusDay,
  onOpenSlot,
}: HallTimelineProps) {
  const t = useTranslations('calendar');
  const language = useLocale();
  const slotWord = useSlotWord();
  const days = saaitOnly ? calendar.days.filter(({ saait }) => saait.length > 0) : calendar.days;
  const focus = Math.max(0, days.findIndex(({ date }) => date === focusDay) - 2);

  return (
    <View className="gap-3">
      <View className="flex-row">
        <View className="w-28">
          <View className={ROW} />
          {halls.map((hall) => (
            <Fragment key={hall.id}>
              <View className={`${ROW} justify-end pb-1`}>
                <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                  {hall.name}
                </Text>
              </View>
              {calendar.shifts.map((shift) => (
                <View key={shift.id} className={`${ROW} justify-center`}>
                  <Text className="text-xs text-muted" numberOfLines={1}>
                    {shift.name}
                  </Text>
                </View>
              ))}
            </Fragment>
          ))}
        </View>
        <ScrollView
          contentOffset={{ x: focus * COLUMN, y: 0 }}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          {days.map((day) => {
            const isSaait = day.saait.length > 0;
            const isToday = day.date === calendar.today;

            return (
              <View
                key={day.date}
                className={`rounded-lg ${isSaait ? 'bg-warning/20' : ''}`}
                style={{ width: COLUMN }}
              >
                <View className={`${ROW} items-center justify-center`}>
                  <Text
                    className={`text-sm tabular-nums ${isToday ? 'font-bold text-accent' : 'text-foreground'}`}
                  >
                    {language === 'ne' ? inNepaliDigits(day.day) : String(day.day)}
                  </Text>
                </View>
                {halls.map((hall) => (
                  <Fragment key={hall.id}>
                    <View className={ROW} />
                    {calendar.shifts.map((shift) => {
                      const slot = slotOf(day, hall.id, shift.id);

                      return (
                        <View key={shift.id} className={`${ROW} p-1`}>
                          {slot && (
                            <Pressable
                              accessibilityLabel={t('openSlot', {
                                hall: hall.name,
                                shift: `${shift.name}, ${bsDate(day.date, language)}`,
                                state: [slotWord(slot.state), slot.familyName]
                                  .filter(Boolean)
                                  .join(', '),
                              })}
                              accessibilityRole="button"
                              className={`flex-1 rounded-md ${SQUARES[slot.state]}`}
                              onPress={() => {
                                onOpenSlot(day.date, slot);
                              }}
                            />
                          )}
                        </View>
                      );
                    })}
                  </Fragment>
                ))}
              </View>
            );
          })}
        </ScrollView>
      </View>
      <Legend />
    </View>
  );
}

/** What each square means; VoiceOver reads each square's own label instead. */
function Legend() {
  const slotWord = useSlotWord();

  return (
    <View
      accessibilityElementsHidden
      className="flex-row flex-wrap items-center gap-x-4 gap-y-1"
      importantForAccessibility="no-hide-descendants"
    >
      {(Object.keys(SQUARES) as SlotState[]).map((state) => (
        <View key={state} className="flex-row items-center gap-1.5">
          <View className={`size-3 rounded ${SQUARES[state]}`} />
          <Text className="text-xs text-muted">{slotWord(state)}</Text>
        </View>
      ))}
    </View>
  );
}
