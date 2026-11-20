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
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type MonthGridProps = {
  calendar: Calendar;
  selected: string;
  saaitOnly: boolean;
  onSelect: (date: string) => void;
};

/**
 * A Bikram Sambat month, Sunday first, as Nepal's wall calendars and patro apps lay it out
 * (decision 996): each day its BS number with the AD one under it, tinted on a saait day, dotted
 * when a family has a hall, and a bar for how full it is. The dashboard's phone strip is a week of
 * these; a phone app has the room for the month, which answers "which saait days are open" at once.
 */
export function MonthGrid({ calendar, selected, saaitOnly, onSelect }: MonthGridProps) {
  const t = useTranslations('calendar');
  const language = useLocale();
  const weeks = weeksOf(calendar.days);
  const firstWeek = weeks[0] ?? [];

  return (
    <View className="gap-1">
      <View className="flex-row">
        {firstWeek.map((_, column) => (
          <Text
            key={column}
            className="flex-1 text-center text-xs font-medium text-muted"
            importantForAccessibility="no"
          >
            {weekdayName(column, language)}
          </Text>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} className="flex-row gap-1">
          {week.map((day, column) => {
            if (!day) {
              return <View key={`gap-${String(column)}`} className="flex-1" />;
            }

            const isSaait = day.saait.length > 0;
            const isOff = saaitOnly && !isSaait;
            const fullness = fullnessOf(day);

            return (
              <DayCell
                key={day.date}
                bsNumber={language === 'ne' ? inNepaliDigits(day.day) : String(day.day)}
                adNumber={adNumber(day.date, language)}
                hasFunction={hasFunction(day)}
                isOff={isOff}
                isPast={day.date < calendar.today}
                isSaait={isSaait}
                isSelected={day.date === selected}
                isToday={day.date === calendar.today}
                label={t('day', {
                  day: `${weekdayName(weekdayOf(day.date), language)} ${bsDate(day.date, language)}, ${adDay(day.date, language)}`,
                  saait: isSaait ? `, ${t('saaitDay')}` : '',
                  fullness: t('fullness', fullness),
                })}
                share={fullness.total > 0 ? fullness.taken / fullness.total : 0}
                onPress={() => {
                  onSelect(day.date);
                }}
              />
            );
          })}
        </View>
      ))}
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

/** A cell's colours: the chosen day solid, a saait day tinted, a past one greyed. */
function lookOf({ isSelected, isSaait, isPast, isToday, isOff }: DayCellProps) {
  return {
    cell: [
      isSelected ? 'bg-foreground' : isSaait ? 'bg-warning/20' : '',
      isToday && !isSelected ? 'border-accent' : 'border-transparent',
      isOff ? 'opacity-30' : '',
    ].join(' '),
    ink: isSelected ? 'text-background' : isPast ? 'text-muted' : 'text-foreground',
    ad: isSelected ? 'text-background/70' : 'text-muted',
    mark: isSelected ? 'bg-background' : 'bg-foreground',
    track: isSelected ? 'bg-background/25' : 'bg-foreground/10',
    bar: isSelected ? 'bg-background/80' : 'bg-foreground/60',
  };
}

function DayCell({ onPress, ...cell }: DayCellProps & { onPress: () => void }) {
  const look = lookOf(cell);

  return (
    <Pressable
      accessibilityLabel={cell.label}
      accessibilityRole="button"
      accessibilityState={{ selected: cell.isSelected, disabled: cell.isOff }}
      className={`flex-1 items-center gap-0.5 rounded-xl border-2 py-1.5 ${look.cell}`}
      disabled={cell.isOff}
      onPress={onPress}
    >
      <Text className={`text-base leading-tight font-semibold tabular-nums ${look.ink}`}>
        {cell.bsNumber}
      </Text>
      <Text className={`text-[10px] leading-none tabular-nums ${look.ad}`}>{cell.adNumber}</Text>
      <View
        className={`mt-0.5 size-1 rounded-full ${look.mark} ${cell.hasFunction ? '' : 'opacity-0'}`}
      />
      <View className={`h-1 w-3/5 overflow-hidden rounded-full ${look.track}`}>
        <View
          className={`h-full rounded-full ${look.bar}`}
          style={{ width: `${String(Math.round(cell.share * 100))}%` }}
        />
      </View>
    </Pressable>
  );
}

/** What a cell's marks mean; VoiceOver reads them from each day's own label instead. */
function Legend() {
  const t = useTranslations('calendar');

  return (
    <View
      className="mt-2 flex-row flex-wrap items-center gap-x-4 gap-y-1"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <View className="flex-row items-center gap-1.5">
        <View className="size-3 rounded bg-warning/20" />
        <Text className="text-xs text-muted">{t('legendSaait')}</Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <View className="size-1.5 rounded-full bg-foreground" />
        <Text className="text-xs text-muted">{t('legendFunction')}</Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <View className="h-1 w-4 rounded-full bg-foreground/60" />
        <Text className="text-xs text-muted">{t('legendFull')}</Text>
      </View>
    </View>
  );
}
