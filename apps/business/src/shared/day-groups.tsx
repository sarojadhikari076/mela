import { adDay, bsDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ListCard } from '@mela/native/ui/row';
import { cn } from 'heroui-native';
import type { ReactElement } from 'react';
import { View } from 'react-native';
import { useLocale } from 'use-intl';

type DayGroupsProps<Item> = {
  items: readonly Item[];
  /** The AD day an item falls on, `YYYY-MM-DD`. */
  dateOf: (item: Item) => string | undefined;
  /** Today in Nepal, whose heading reads in the accent as today's date leaf does. */
  today?: string;
  render: (item: Item) => ReactElement;
};

/**
 * Functions a day at a time, as a palace plans its week (decision 826): each day's Bikram Sambat
 * date with the AD day beside it, as a small heading over that day's rows on one card, in the
 * order they come. Today's and the Functions tab's lists both read this way.
 */
export function DayGroups<Item>({ items, dateOf, today, render }: DayGroupsProps<Item>) {
  const language = useLocale();
  const days = new Map<string, Item[]>();

  for (const item of items) {
    const date = dateOf(item);

    if (date !== undefined) {
      days.set(date, [...(days.get(date) ?? []), item]);
    }
  }

  return (
    <View className="gap-5">
      {[...days].map(([date, onDay]) => (
        <View className="gap-2" key={date}>
          <Text
            accessibilityRole="header"
            className={cn(
              'px-1 text-sm font-medium',
              date === today ? 'text-accent' : 'text-muted',
            )}
          >
            {`${bsDate(date, language)} · ${adDay(date, language)}`}
          </Text>
          <ListCard inset="leading">{onDay.map(render)}</ListCard>
        </View>
      ))}
    </View>
  );
}
