import type { Language } from '@mela/contracts';
import { bikramSambatOfDate, weekdayName } from '@mela/i18n';
import * as Haptics from 'expo-haptics';
import { cn, PressableFeedback } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { SlideInLeft, SlideInRight } from 'react-native-reanimated';

import { Text } from '../text';

import {
  bikramSambatSpan,
  daysIn,
  digits,
  isoOf,
  monthOf,
  monthTitle,
  step,
  weeksOf,
  type IsoDay,
  type Month,
} from './calendar-days';
import { Icon } from './icon';
import { useMotion } from './motion';

export type { IsoDay } from './calendar-days';

export type CalendarProps = {
  /** The chosen day, or null for none yet. */
  value: IsoDay | null;
  onChange: (day: IsoDay) => void;
  /** Today where the date is read (the event's or the venue's clock), drawn in the accent. */
  today: IsoDay;
  /** The first and last days that can be chosen; those outside are drawn faded. */
  min?: IsoDay;
  max?: IsoDay;
  language: Language;
  /** 0 for Sunday, as Nepal's wall calendars start; 1 for Monday, as the UK's do. */
  weekStartsOn?: 0 | 1;
  /** Each AD day's Bikram Sambat day under it, as a palace reads a date (decision 996). */
  showsBikramSambat?: boolean;
  /** Where the month it opens on is, if not the chosen day's or today's. */
  initialMonth?: IsoDay;
  /** Names for the month buttons, for VoiceOver and TalkBack. */
  labels: { previous: string; next: string };
};

/**
 * A month to choose a day from (decision 1080), as HeroUI Pro's Calendar and iOS's own inline
 * calendar draw one: the month's name with round buttons to step it, swiped sideways too; the
 * weekdays small over their columns; each day a 40-point circle, the chosen one filled in the
 * accent, today's number in the accent, days outside the range faded and unpressable. A palace's
 * dates carry their BS day under each AD one. A tap ticks the phone's haptic.
 */
export function Calendar({
  value,
  onChange,
  today,
  min,
  max,
  language,
  weekStartsOn = 1,
  showsBikramSambat = false,
  initialMonth,
  labels,
}: CalendarProps) {
  const isMotion = useMotion();
  const [shown, setShown] = useState<Month>(() => monthOf(initialMonth ?? value ?? today));
  const [direction, setDirection] = useState<-1 | 1>(1);
  const first = isoOf(shown.year, shown.month, 1);
  const canGoBack = min === undefined || first > min;
  const canGoOn = max === undefined || isoOf(shown.year, shown.month, daysIn(shown)) < max;
  const go = (by: -1 | 1) => {
    if ((by === -1 && !canGoBack) || (by === 1 && !canGoOn)) {
      return;
    }

    setDirection(by);
    setShown((current) => step(current, by));
  };
  // A sideways swipe steps the month, as iOS's calendar pages; a tap still reaches a day.
  const swipe = usePanGesture({
    activeOffsetX: [-24, 24],
    failOffsetY: [-16, 16],
    runOnJS: true,
    onDeactivate: (event) => {
      if (Math.abs(event.translationX) > 48) {
        go(event.translationX < 0 ? 1 : -1);
      }
    },
  });
  const entering = isMotion
    ? (direction === 1 ? SlideInRight : SlideInLeft).duration(220)
    : undefined;

  return (
    <View className="gap-2">
      <MonthHeader
        canGoBack={canGoBack}
        canGoOn={canGoOn}
        labels={labels}
        language={language}
        onStep={go}
        shown={shown}
        showsBikramSambat={showsBikramSambat}
      />
      <Weekdays language={language} weekStartsOn={weekStartsOn} />
      <GestureDetector gesture={swipe}>
        <Animated.View entering={entering} key={first}>
          {weeksOf(shown, weekStartsOn).map((week, row) => (
            <View className="flex-row" key={row}>
              {week.map((day, column) =>
                day === null ? (
                  <View className="h-12 flex-1" key={`gap-${String(column)}`} />
                ) : (
                  <DayCell
                    day={day}
                    isOff={(min !== undefined && day < min) || (max !== undefined && day > max)}
                    isSelected={day === value}
                    isToday={day === today}
                    key={day}
                    language={language}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      onChange(day);
                    }}
                    showsBikramSambat={showsBikramSambat}
                  />
                ),
              )}
            </View>
          ))}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

type MonthHeaderProps = Pick<CalendarProps, 'labels' | 'language'> & {
  shown: Month;
  showsBikramSambat: boolean;
  canGoBack: boolean;
  canGoOn: boolean;
  onStep: (by: -1 | 1) => void;
};

/** The month's name, the BS months it spans for a palace, and its round buttons to step it. */
function MonthHeader({
  shown,
  language,
  showsBikramSambat,
  canGoBack,
  canGoOn,
  onStep,
  labels,
}: MonthHeaderProps) {
  const span = showsBikramSambat ? bikramSambatSpan(shown, language) : null;

  return (
    <View className="flex-row items-center justify-between gap-2 pl-1">
      <View accessibilityLiveRegion="polite" className="flex-1">
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {monthTitle(shown, language)}
        </Text>
        {span !== null && <Text className="text-xs text-muted">{span}</Text>}
      </View>
      <MonthButton
        icon="chevronLeft"
        isDisabled={!canGoBack}
        label={labels.previous}
        onPress={() => {
          onStep(-1);
        }}
      />
      <MonthButton
        icon="chevronRight"
        isDisabled={!canGoOn}
        label={labels.next}
        onPress={() => {
          onStep(1);
        }}
      />
    </View>
  );
}

type WeekdaysProps = { language: Language; weekStartsOn: 0 | 1 };

/** The weekdays small over their columns, Sunday or Monday first; VoiceOver reads each day whole. */
function Weekdays({ language, weekStartsOn }: WeekdaysProps) {
  const weekdays = Array.from({ length: 7 }, (_, index) => (index + weekStartsOn) % 7);

  return (
    <View className="flex-row" importantForAccessibility="no-hide-descendants">
      {weekdays.map((weekday) => (
        <Text
          accessibilityElementsHidden
          className="flex-1 text-center text-xs font-semibold uppercase text-muted"
          key={weekday}
        >
          {weekdayName(weekday, language)}
        </Text>
      ))}
    </View>
  );
}

type MonthButtonProps = {
  icon: 'chevronLeft' | 'chevronRight';
  label: string;
  isDisabled: boolean;
  onPress: () => void;
};

/** A round 36-point button to step the month, faded where the range ends. */
function MonthButton({ icon, label, isDisabled, onPress }: MonthButtonProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      animation={{ scale: { value: 0.9 } }}
      className={cn(
        'size-9 items-center justify-center rounded-full bg-default',
        isDisabled && 'opacity-40',
      )}
      hitSlop={4}
      isDisabled={isDisabled}
      onPress={onPress}
    >
      <Icon name={icon} size={14} tone="foreground" weight="semibold" />
    </PressableFeedback>
  );
}

type DayCellProps = {
  day: IsoDay;
  isSelected: boolean;
  isToday: boolean;
  isOff: boolean;
  language: Language;
  showsBikramSambat: boolean;
  onPress: () => void;
};

function DayCell({
  day,
  isSelected,
  isToday,
  isOff,
  language,
  showsBikramSambat,
  onPress,
}: DayCellProps) {
  const number = Number(day.slice(8, 10));
  const bs = showsBikramSambat ? bikramSambatOfDate(day) : null;
  const label = new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP' : 'en-GB', {
    dateStyle: 'full',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));

  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected, disabled: isOff }}
      animation={{ scale: { value: 0.9 } }}
      className="h-12 flex-1 items-center justify-center"
      isDisabled={isOff}
      onPress={onPress}
    >
      <View
        className={cn(
          'size-10 items-center justify-center rounded-full',
          isSelected ? 'bg-accent' : isToday ? 'bg-accent-soft' : 'bg-transparent',
        )}
        // A new view for each state: Android kept a circle's fill but dropped its round corners
        // when the fill changed on a tap, and drew the chosen day square (decision 1081).
        key={isSelected ? 'chosen' : isToday ? 'today' : 'day'}
      >
        <Text
          className={cn(
            'text-base tabular-nums',
            isSelected
              ? 'font-semibold text-accent-foreground'
              : isToday
                ? 'font-semibold text-accent'
                : isOff
                  ? 'text-muted opacity-40'
                  : 'text-foreground',
          )}
        >
          {digits(number, language)}
        </Text>
        {bs !== null && (
          <Text
            className={cn(
              'text-xs leading-none tabular-nums',
              isSelected ? 'text-accent-foreground' : 'text-muted',
            )}
          >
            {digits(bs.day, language)}
          </Text>
        )}
      </View>
    </PressableFeedback>
  );
}
