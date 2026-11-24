import {
  fullnessOf,
  hasFunction,
  weekdayOf,
  weeksOf,
  type Calendar,
  type Language,
} from '@mela/contracts';
import { adDay, bsDate, inNepaliDigits, weekdayName } from '@mela/i18n';
import { Text } from '@mela/native/text';
import * as Haptics from 'expo-haptics';
import { Card, cn, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type MonthGridProps = {
  calendar: Calendar;
  selected: string;
  saaitOnly: boolean;
  onSelect: (date: string) => void;
};

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/**
 * A Bikram Sambat month, Sunday first, as Nepal's wall calendars and patro apps lay it out
 * (decision 996), drawn as iOS's own calendar draws a month (decision 1015): the weekdays small
 * over their columns, each day its BS number in a circle with the AD one under it, today's circle
 * in the accent and the chosen day's in the text colour. A saait day is tinted, a day a family has
 * a hall is dotted, and a short bar says how full it is. It answers "which saait days are open" at
 * once, where the dashboard's phone strip shows a week.
 */
export function MonthGrid({ calendar, selected, saaitOnly, onSelect }: MonthGridProps) {
  const t = useTranslations('calendar');
  const language = useLocale();
  const weeks = weeksOf(calendar.days);

  return (
    <View className="gap-3">
      <Card className="gap-1 p-4">
        <View className="flex-row pb-1">
          {WEEKDAYS.map((column) => (
            <Text
              className="flex-1 text-center text-xs font-medium text-muted"
              importantForAccessibility="no"
              key={column}
            >
              {weekdayName(column, language)}
            </Text>
          ))}
        </View>
        {weeks.map((week, row) => (
          <View className="flex-row" key={row}>
            {week.map((day, column) => {
              if (!day) {
                return <View className="flex-1" key={`gap-${String(column)}`} />;
              }

              const isSaait = day.saait.length > 0;
              const fullness = fullnessOf(day);

              return (
                <DayCell
                  adNumber={adNumber(day.date, language)}
                  bsNumber={language === 'ne' ? inNepaliDigits(day.day) : String(day.day)}
                  hasFunction={hasFunction(day)}
                  isOff={saaitOnly && !isSaait}
                  isPast={day.date < calendar.today}
                  isSaait={isSaait}
                  isSelected={day.date === selected}
                  isToday={day.date === calendar.today}
                  key={day.date}
                  label={t('day', {
                    day: `${weekdayName(weekdayOf(day.date), language)} ${bsDate(day.date, language)}, ${adDay(day.date, language)}`,
                    saait: isSaait ? `, ${t('saaitDay')}` : '',
                    fullness: t('fullness', fullness),
                  })}
                  onPress={() => {
                    if (day.date !== selected) {
                      void Haptics.selectionAsync();
                      onSelect(day.date);
                    }
                  }}
                  share={fullness.total > 0 ? fullness.taken / fullness.total : 0}
                />
              );
            })}
          </View>
        ))}
      </Card>
      <Legend />
    </View>
  );
}

/** The AD day of the month, in the account's digits. */
function adNumber(date: string, language: Language): string {
  const day = Number(date.slice(8, 10));

  return language === 'ne' ? inNepaliDigits(day) : String(day);
}

type DayCellProps = {
  bsNumber: string;
  adNumber: string;
  label: string;
  isSelected: boolean;
  isToday: boolean;
  isPast: boolean;
  isSaait: boolean;
  isOff: boolean;
  hasFunction: boolean;
  /** How much of the day is taken, 0 to 1. */
  share: number;
};

/** The day's circle: today's solid in the accent, the chosen day's in the text colour. */
function circleOf({ isToday, isSelected }: DayCellProps) {
  if (isToday) {
    return { circle: 'bg-accent', ink: 'text-accent-foreground' };
  }

  return isSelected ? { circle: 'bg-foreground', ink: 'text-background' } : { circle: '', ink: '' };
}

function DayCell({ onPress, ...cell }: DayCellProps & { onPress: () => void }) {
  const { circle, ink } = circleOf(cell);

  return (
    <PressableFeedback
      accessibilityLabel={cell.label}
      accessibilityRole="button"
      accessibilityState={{ selected: cell.isSelected, disabled: cell.isOff }}
      animation={{ scale: { value: 0.94 } }}
      className={cn(
        'flex-1 items-center gap-0.5 rounded-xl py-1',
        cell.isSaait && 'bg-warning-soft',
        cell.isOff && 'opacity-30',
      )}
      isDisabled={cell.isOff}
      onPress={onPress}
      style={{ borderCurve: 'continuous' }}
    >
      {/* A new view for each state: Android dropped a circle's round corners when its fill came
          with a tap, and drew the chosen day square (decision 1081). */}
      <View
        className={cn('size-9 items-center justify-center rounded-full', circle)}
        key={circle === '' ? 'day' : circle}
      >
        <Text
          className={cn(
            'text-base font-semibold tabular-nums',
            ink === '' ? (cell.isPast ? 'text-muted' : 'text-foreground') : ink,
          )}
        >
          {cell.bsNumber}
        </Text>
      </View>
      <Text className="text-xs leading-none text-muted tabular-nums">{cell.adNumber}</Text>
      <Marks hasFunction={cell.hasFunction} share={cell.share} />
    </PressableFeedback>
  );
}

type MarksProps = { hasFunction: boolean; share: number };

/** Under the day: a dot where a family has a hall, and how full it is as a short bar. */
function Marks({ hasFunction: isBooked, share }: MarksProps) {
  return (
    <View className="h-1.5 flex-row items-center justify-center gap-1">
      {isBooked && <View className="size-1.5 rounded-full bg-foreground/70" />}
      <View className="h-1 w-3.5 overflow-hidden rounded-full bg-foreground/10">
        <View
          className="h-full rounded-full bg-foreground/50"
          style={{ width: `${String(Math.round(share * 100))}%` }}
        />
      </View>
    </View>
  );
}

/** What a cell's marks mean; VoiceOver reads them from each day's own label instead. */
function Legend() {
  const t = useTranslations('calendar');

  return (
    <View
      accessibilityElementsHidden
      className="flex-row flex-wrap items-center gap-x-4 gap-y-1 px-1"
      importantForAccessibility="no-hide-descendants"
    >
      <View className="flex-row items-center gap-1.5">
        <View className="size-3 rounded bg-warning-soft" />
        <Text className="text-xs text-muted">{t('legendSaait')}</Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <View className="size-1.5 rounded-full bg-foreground/70" />
        <Text className="text-xs text-muted">{t('legendFunction')}</Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <View className="h-1 w-3.5 rounded-full bg-foreground/50" />
        <Text className="text-xs text-muted">{t('legendFull')}</Text>
      </View>
    </View>
  );
}
