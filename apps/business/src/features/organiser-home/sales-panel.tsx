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
import { StatCard } from '@mela/native/ui/stat';
import { Card } from 'heroui-native';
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

type FigureProps = {
  label: string;
  value: string;
  current: number;
  previous: number | null;
  series: readonly number[];
  icon: 'money' | 'order' | 'event';
  days: number;
  isHero?: boolean;
  onPress?: () => void;
};

/** One of the range's figures, as a KPI card: its value, how far it moved, and its days. */
function Figure({
  label,
  value,
  current,
  previous,
  series,
  icon,
  days,
  isHero,
  onPress,
}: FigureProps) {
  const t = useTranslations('organiserHome');
  const locale = useReaderLocale();
  const change = previous === null ? null : describeChange(current, previous, locale);
  const direction = change?.isUp ? 'up' : 'down';

  return (
    <StatCard
      accessibilityLabel={[
        label,
        value,
        change && t('change', { direction, percent: change.percent }),
      ]
        .filter(Boolean)
        .join(', ')}
      change={change}
      footnote={isHero && change ? t('vsBefore', { count: days }) : undefined}
      icon={icon}
      isHero={isHero}
      label={label}
      onPress={onPress}
      series={series}
      value={value}
    />
  );
}

type DayChartProps = { trend: SalesTrend; days: SalesRange; timeZone: string };

/**
 * Revenue by day, as bars a thumb runs along: the day under it, or the latest day with sales
 * before anyone touches it, is named with its takings above the chart (decision 1015).
 */
function DayChart({ trend, days, timeZone }: DayChartProps) {
  const t = useTranslations('organiserHome');
  const language = useLocale();
  const { points, totals } = trend;
  const latestBusy = points.findLastIndex(({ gross }) => gross.amountMinor > 0);
  const [chosen, setChosen] = useState<number | null>(null);
  const selected = chosen ?? (latestBusy === -1 ? points.length - 1 : latestBusy);
  const point = points[selected];
  const first = points[0];
  const last = points.at(-1);
  const dayOf = (date: string) => formatDayMonthIn(`${date}T12:00:00Z`, { timeZone, language });

  return (
    <Card className="gap-4 p-5">
      <View className="flex-row items-end justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-sm font-medium text-muted">
            {totals.orders === 0 ? t('noSales', { count: days }) : t('byDay')}
          </Text>
          {point && (
            <Text className="text-xl font-semibold text-foreground tabular-nums">
              {formatMoney(point.gross)}
            </Text>
          )}
        </View>
        {point && <Text className="pb-0.5 text-sm text-muted">{dayOf(point.date)}</Text>}
      </View>
      <BarChart
        accessibilityLabel={t('byDayLabel', { total: formatMoney(totals.gross), count: days })}
        onSelect={setChosen}
        selected={selected}
        values={points.map(({ gross }) => gross.amountMinor)}
      />
      {first && last && (
        <View className="-mt-2 flex-row justify-between">
          <Text className="text-xs text-muted">{dayOf(first.date)}</Text>
          <Text className="text-xs text-muted">{dayOf(last.date)}</Text>
        </View>
      )}
    </Card>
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
 * Sales over the range chosen, as the dashboard's panel: revenue across the row, orders and
 * tickets sold under it, each against the days before, and revenue by day. One currency at a time,
 * never converted (431). The figures open where their detail lives.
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
  const { totals, previous, points } = trend;

  return (
    <View className="gap-3">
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
      <View className="flex-row flex-wrap gap-3">
        <Figure
          current={totals.gross.amountMinor}
          days={days}
          icon="money"
          isHero
          label={t('revenue')}
          onPress={onOpenMoney}
          previous={previous?.gross.amountMinor ?? null}
          series={points.map(({ gross }) => gross.amountMinor)}
          value={formatMoney(totals.gross)}
        />
        <Figure
          current={totals.orders}
          days={days}
          icon="order"
          label={t('orders')}
          onPress={onOpenOrders}
          previous={previous?.orders ?? null}
          series={points.map(({ orders }) => orders)}
          value={formatCount(totals.orders, locale)}
        />
        <Figure
          current={totals.items}
          days={days}
          icon="event"
          label={t('itemsSold')}
          previous={previous?.items ?? null}
          series={points.map(({ items }) => items)}
          value={formatCount(totals.items, locale)}
        />
      </View>
      <DayChart days={days} timeZone={timeZone} trend={trend} />
    </View>
  );
}
