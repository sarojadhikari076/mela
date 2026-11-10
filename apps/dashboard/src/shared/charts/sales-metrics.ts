import { DEFAULT_CURRENCY } from '@mela/contracts';
import type { SalesPoint } from '@mela/contracts';
import { formatCount, formatDayMonth, formatMoney, formatMoneyCompact } from '@mela/i18n';

const CURRENCY = DEFAULT_CURRENCY;
const money = (amountMinor: number) => ({ amountMinor, currency: CURRENCY });

const count = (value: number) => formatCount(value);

/** The platform console adds its own revenue, and has no items to count. */
export type ChartPoint = Pick<SalesPoint, 'date' | 'orders' | 'gross'> & {
  items?: number;
  platformFee?: { amountMinor: number };
};

/**
 * Shared by the chart's frame and the plot itself, which are separate modules so that Recharts
 * loads only once a reader is looking at one. Nothing here imports Recharts, so naming a measure
 * costs nothing.
 */
export const METRICS = {
  gross: {
    label: 'Revenue',
    read: ({ gross }: ChartPoint) => gross.amountMinor,
    format: (value: number) => formatMoney(money(value)),
    tick: (value: number) => formatMoneyCompact(money(value)),
  },
  orders: {
    label: 'Orders',
    read: ({ orders }: ChartPoint) => orders,
    format: count,
    tick: count,
  },
  items: {
    label: 'Sold',
    read: ({ items }: ChartPoint) => items ?? 0,
    format: count,
    tick: count,
  },
  platformFee: {
    label: 'Our fees',
    read: ({ platformFee }: ChartPoint) => platformFee?.amountMinor ?? 0,
    format: (value: number) => formatMoney(money(value)),
    tick: (value: number) => formatMoneyCompact(money(value)),
  },
};

export type Metric = keyof typeof METRICS;

export const ORGANISER_METRICS: Metric[] = ['gross', 'orders', 'items'];

/** A calendar date has no time, so it's read at noon UTC, where no timezone can move it. */
export const dayLabel = (date: string) =>
  formatDayMonth(`${date}T12:00:00.000Z`, { timeZone: 'UTC' });

/** One day's plotted value, which is all the plot needs to know. */
export type ChartDatum = { date: string; value: number };
