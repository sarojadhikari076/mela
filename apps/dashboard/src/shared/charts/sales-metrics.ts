import type { SalesPoint, Language } from '@mela/contracts';
import { formatCount, formatDayMonthIn, formatMoney, formatMoneyCompact } from '@mela/i18n';

/** A chart plots one currency, the one its figures came in (decision 431). */
const money = (amountMinor: number, currency: string) => ({ amountMinor, currency });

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
    read: ({ gross }: ChartPoint) => gross.amountMinor,
    format: (value: number, currency: string) => formatMoney(money(value, currency)),
    tick: (value: number, currency: string) => formatMoneyCompact(money(value, currency)),
  },
  orders: {
    read: ({ orders }: ChartPoint) => orders,
    format: count,
    tick: count,
  },
  items: {
    read: ({ items }: ChartPoint) => items ?? 0,
    format: count,
    tick: count,
  },
  platformFee: {
    read: ({ platformFee }: ChartPoint) => platformFee?.amountMinor ?? 0,
    format: (value: number, currency: string) => formatMoney(money(value, currency)),
    tick: (value: number, currency: string) => formatMoneyCompact(money(value, currency)),
  },
};

export type Metric = keyof typeof METRICS;

export const ORGANISER_METRICS: Metric[] = ['gross', 'orders', 'items'];

/** A calendar date has no time, so it's read at noon UTC, where no timezone can move it. */
/** A chart's day, in the account's language: "3 Jul", or "जुलाई ३" (decision 442). */
export const dayLabel = (date: string, language: Language) =>
  formatDayMonthIn(`${date}T12:00:00.000Z`, { timeZone: 'UTC', language });

/** One day's plotted value, which is all the plot needs to know. */
export type ChartDatum = { date: string; value: number };
