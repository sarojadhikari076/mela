import { SALES_RANGES, type CurrencyCode, type SalesTrend } from '@mela/contracts';
import { describeChange, formatCount, formatMoney, LANGUAGE_LOCALES } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card, Label, TagGroup } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { SalesBars, Sparkline } from './charts';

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
  /** The headline figure takes the row; the others share one. */
  isWide?: boolean;
  /** The reader's, for the percentage's digits. */
  locale: string;
};

/** One of the range's figures: its value, how far it moved, and its days as a sparkline. */
function Figure({ label, value, current, previous, series, isWide = false, locale }: FigureProps) {
  const t = useTranslations('organiserHome');
  const change = previous === null ? null : describeChange(current, previous, locale);
  const direction = change?.isUp ? 'up' : 'down';

  return (
    <Card
      accessibilityLabel={[
        label,
        value,
        change && t('change', { direction, percent: change.percent }),
      ]
        .filter(Boolean)
        .join(', ')}
      accessible
      className={isWide ? 'w-full' : 'min-w-[40%] flex-1'}
    >
      <Card.Body className="gap-1">
        <Text className="text-sm text-muted">{label}</Text>
        <Text
          className={
            isWide
              ? 'text-3xl font-semibold text-foreground tabular-nums'
              : 'text-xl font-semibold text-foreground tabular-nums'
          }
        >
          {value}
        </Text>
        <View className="flex-row items-center justify-between gap-2">
          {change ? (
            <Text className={change.isUp ? 'text-sm text-success' : 'text-sm text-danger'}>
              {t('changeShort', { direction, percent: change.percent })}
            </Text>
          ) : (
            <View />
          )}
          <Sparkline series={series} width={isWide ? 120 : 56} />
        </View>
      </Card.Body>
    </Card>
  );
}

type ChoiceProps<Value extends string | number> = {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
};

/** A few answers as tags a thumb taps once: the range, or the currency. */
function Choice<Value extends string | number>({
  label,
  value,
  options,
  onChange,
}: ChoiceProps<Value>) {
  return (
    <TagGroup
      accessibilityLabel={label}
      onSelectionChange={(keys) => {
        const chosen = options.find((option) => keys.has(String(option.value)));

        if (chosen) {
          onChange(chosen.value);
        }
      }}
      selectedKeys={[String(value)]}
      selectionMode="single"
    >
      <Label className="sr-only">{label}</Label>
      <TagGroup.List>
        {options.map((option) => (
          <TagGroup.Item id={String(option.value)} key={String(option.value)}>
            {option.label}
          </TagGroup.Item>
        ))}
      </TagGroup.List>
    </TagGroup>
  );
}

export type SalesPanelProps = {
  trend: SalesTrend;
  days: SalesRange;
  onDays: (days: SalesRange) => void;
  onCurrency: (currency: CurrencyCode) => void;
};

/**
 * Sales over the range chosen, as the dashboard's panel: revenue, orders and tickets sold, each
 * against the days before, and revenue by day. One currency at a time, never converted (431).
 */
export function SalesPanel({ trend, days, onDays, onCurrency }: SalesPanelProps) {
  const t = useTranslations('organiserHome');
  const locale = useReaderLocale();
  const { totals, previous, points } = trend;

  return (
    <View className="gap-4">
      <View className="gap-2">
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
      </View>
      <View className="flex-row flex-wrap gap-3">
        <Figure
          locale={locale}
          current={totals.gross.amountMinor}
          isWide
          label={t('revenue')}
          previous={previous?.gross.amountMinor ?? null}
          series={points.map(({ gross }) => gross.amountMinor)}
          value={formatMoney(totals.gross)}
        />
        <Figure
          locale={locale}
          current={totals.orders}
          label={t('orders')}
          previous={previous?.orders ?? null}
          series={points.map(({ orders }) => orders)}
          value={formatCount(totals.orders, locale)}
        />
        <Figure
          locale={locale}
          current={totals.items}
          label={t('itemsSold')}
          previous={previous?.items ?? null}
          series={points.map(({ items }) => items)}
          value={formatCount(totals.items, locale)}
        />
      </View>
      <Card>
        <Card.Body className="gap-2">
          <Text className="text-sm text-muted">
            {totals.orders === 0 ? t('noSales', { count: days }) : t('byDay')}
          </Text>
          <SalesBars
            days={points.map(({ date, gross }) => ({ date, value: gross.amountMinor }))}
            label={t('byDayLabel', { total: formatMoney(totals.gross), count: days })}
          />
        </Card.Body>
      </Card>
    </View>
  );
}
