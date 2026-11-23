import { SALES_RANGES, type CurrencyCode, type SalesTrend } from '@mela/contracts';
import {
  describeChange,
  formatCount,
  formatDayMonthIn,
  formatMoney,
  LANGUAGE_LOCALES,
} from '@mela/i18n';
import { Text } from '@mela/native/text';
import { BarChart } from '@mela/native/ui/charts';
import { HeadlineFigure, StatGroup, type Change } from '@mela/native/ui/stat';
import { useState } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';

export type SalesRange = (typeof SALES_RANGES)[number];

type HomeWords = ReturnType<typeof useTranslations<'organiserHome'>>;

/** Counts and percentages in the reader's digits, as the golden file proves Hermes writes them. */
export function useReaderLocale(): string {
  return LANGUAGE_LOCALES[useLocale() === 'ne' ? 'ne' : 'en'];
}

/** Doc 04's five-second answer: how sales are going this week, in one sentence. */
export function salesSentence(
  { totals, previous }: SalesTrend,
  t: HomeWords,
  locale?: string,
): string {
  if (totals.items === 0) {
    return t('noSalesWeek');
  }

  const sold = t('soldThisWeek', { count: totals.items });
  const change = previous && describeChange(totals.items, previous.items, locale);

  return change
    ? t('soldThisWeekChange', {
        sold,
        direction: change.isUp ? 'up' : 'down',
        percent: change.percent,
      })
    : sold;
}

type FigureWords = { label: string; value: string; change: Change | null };

/** A figure in words, as a screen reader takes in its card: label, value and change. */
function useFigureLabel() {
  const t = useTranslations('organiserHome');

  return ({ label, value, change }: FigureWords) =>
    [
      label,
      value,
      change && t('change', { direction: change.isUp ? 'up' : 'down', percent: change.percent }),
    ]
      .filter(Boolean)
      .join(', ');
}

type RevenueProps = {
  trend: SalesTrend;
  days: SalesRange;
  timeZone: string;
  onOpenMoney?: () => void;
};

/**
 * The range's revenue as the page's headline, on the page's own ground rather than a card
 * (decision 1015): the figure large with its trend, what it's measured against, and the days as
 * bars under it that a thumb runs along, the day under it named with its takings. One picture of
 * revenue, not a sparkline and a chart of the same days.
 */
function Revenue({ trend, days, timeZone, onOpenMoney }: RevenueProps) {
  const t = useTranslations('organiserHome');
  const locale = useReaderLocale();
  const describe = useFigureLabel();
  const { totals, previous } = trend;
  const change = previous
    ? describeChange(totals.gross.amountMinor, previous.gross.amountMinor, locale)
    : null;
  const value = formatMoney(totals.gross);

  return (
    <View className="gap-4">
      <HeadlineFigure
        accessibilityLabel={describe({ label: t('revenue'), value, change })}
        change={change}
        footnote={change ? t('vsBefore', { count: days }) : undefined}
        label={t('revenue')}
        onPress={onOpenMoney}
        value={value}
      />
      <DayBars days={days} timeZone={timeZone} total={value} trend={trend} />
    </View>
  );
}

type DayBarsProps = { trend: SalesTrend; days: SalesRange; timeZone: string; total: string };

/** The range's days as bars a thumb runs along, the day under it named with its takings. */
function DayBars({ trend, days, timeZone, total }: DayBarsProps) {
  const t = useTranslations('organiserHome');
  const language = useLocale();
  const { points, totals } = trend;
  const latestBusy = points.findLastIndex(({ gross }) => gross.amountMinor > 0);
  const [chosen, setChosen] = useState<number | null>(null);
  const selected = chosen ?? (latestBusy === -1 ? points.length - 1 : latestBusy);
  const point = totals.orders > 0 ? points[selected] : undefined;
  const first = points[0];
  const last = points.at(-1);
  const dayOf = (date: string) => formatDayMonthIn(`${date}T12:00:00Z`, { timeZone, language });

  return (
    <View className="gap-2">
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="text-sm text-muted">
          {point ? dayOf(point.date) : t('noSales', { count: days })}
        </Text>
        {point && (
          <Text className="text-sm font-semibold text-foreground tabular-nums">
            {formatMoney(point.gross)}
          </Text>
        )}
      </View>
      <BarChart
        accessibilityLabel={t('byDayLabel', { total, count: days })}
        height={120}
        onSelect={setChosen}
        selected={selected}
        values={points.map(({ gross }) => gross.amountMinor)}
      />
      {first && last && (
        <View className="flex-row justify-between">
          <Text className="text-xs text-muted">{dayOf(first.date)}</Text>
          <Text className="text-xs text-muted">{dayOf(last.date)}</Text>
        </View>
      )}
    </View>
  );
}

export type SalesPanelProps = {
  trend: SalesTrend;
  days: SalesRange;
  timeZone: string;
  onDays: (days: SalesRange) => void;
  onCurrency: (currency: CurrencyCode) => void;
  /** Where Revenue and Orders open: the Money tab and the Orders tab. */
  onOpenMoney?: () => void;
  onOpenOrders?: () => void;
};

/**
 * Sales over the range chosen, as the dashboard's panel: the range, revenue as the headline with
 * its days, then orders and tickets sold on one card, each against the days before. One currency
 * at a time, never converted (431). The figures open where their detail lives.
 */
export function SalesPanel({
  trend,
  days,
  timeZone,
  onDays,
  onCurrency,
  onOpenMoney,
  onOpenOrders,
}: SalesPanelProps) {
  const t = useTranslations('organiserHome');
  const locale = useReaderLocale();
  const describe = useFigureLabel();
  const { totals, previous, points } = trend;
  const orders = formatCount(totals.orders, locale);
  const items = formatCount(totals.items, locale);
  const ordersChange = previous ? describeChange(totals.orders, previous.orders, locale) : null;
  const itemsChange = previous ? describeChange(totals.items, previous.items, locale) : null;

  return (
    <View className="gap-5">
      <Choice
        label={t('range')}
        onChange={onDays}
        options={SALES_RANGES.map((value) => ({ value, label: t('days', { count: value }) }))}
        value={days}
      />
      {trend.currencies.length > 1 && (
        <Choice
          label={t('currency')}
          onChange={onCurrency}
          options={trend.currencies.map((value) => ({ value, label: value }))}
          value={trend.currency}
        />
      )}
      <Revenue days={days} onOpenMoney={onOpenMoney} timeZone={timeZone} trend={trend} />
      <StatGroup
        items={[
          {
            accessibilityLabel: describe({
              label: t('orders'),
              value: orders,
              change: ordersChange,
            }),
            change: ordersChange,
            icon: 'order',
            label: t('orders'),
            onPress: onOpenOrders,
            series: points.map(({ orders: count }) => count),
            value: orders,
          },
          {
            accessibilityLabel: describe({
              label: t('itemsSold'),
              value: items,
              change: itemsChange,
            }),
            change: itemsChange,
            icon: 'event',
            label: t('itemsSold'),
            series: points.map(({ items: count }) => count),
            value: items,
          },
        ]}
      />
    </View>
  );
}
