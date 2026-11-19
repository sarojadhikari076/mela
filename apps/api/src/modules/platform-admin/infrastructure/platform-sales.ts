import { DEFAULT_TIMEZONE, toCurrencyCode, type CurrencyCode } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { addDays } from '@mela/i18n';
import { inCurrency, type Money } from '@mela/pricing';

export const DAY_MS = 86_400_000;
export const TREND_DAYS = 30;
export const TOP_ORGANIZATIONS = 5;

/** No event owns the console's totals, so its days are Mela's home calendar days. */
export const HOME_TIMEZONE = DEFAULT_TIMEZONE;

/** As the organiser's own totals count them: no refunds, cancellations or guests. */
export const COUNTED = Prisma.sql`o.kind = 'SALE' AND o.status IN ('PAID', 'PARTIALLY_REFUNDED')`;
export const GROSS = Prisma.sql`(o.total_minor - o.refunded_minor)`;
export const FEE = Prisma.sql`(o.platform_fee_minor - o.platform_fee_refunded_minor)`;

export type SalesRow = { key: string; orders: bigint; gross: bigint | null; fee: bigint | null };

/** One row's sales in one currency, for totals that span events (decision 431). */
export type CurrencySalesRow = SalesRow & { currency: string };

export type Sales = {
  orders: number;
  gross: Money<CurrencyCode>;
  platformFee: Money<CurrencyCode>;
};

/** A SQL `SUM` over no rows is null, and the console shows that as nothing taken rather than a gap. */
export function moneyIn(currency: CurrencyCode) {
  const make = inCurrency(currency);

  return (amountMinor: number | bigint | null) => make(amountMinor ?? 0);
}

export function toSales(row: Omit<SalesRow, 'key'> | undefined, currency: CurrencyCode): Sales {
  const money = moneyIn(currency);

  return {
    orders: Number(row?.orders ?? 0),
    gross: money(row?.gross ?? 0),
    platformFee: money(row?.fee ?? 0),
  };
}

/**
 * A row that spans events, such as an organisation, as one amount per currency (decision 431).
 * `rows` arrive most orders first, which is the order the amounts keep.
 */
export function salesByCurrency(rows: readonly CurrencySalesRow[]) {
  const sales = rows.map((row) => toSales(row, toCurrencyCode(row.currency)));

  return {
    orders: sales.reduce((total, { orders }) => total + orders, 0),
    gross: sales.map(({ gross }) => gross),
    platformFee: sales.map(({ platformFee }) => platformFee),
  };
}

/** A calendar day in Mela's home timezone, as the trend's SQL groups them. */
function homeDate(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: HOME_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

/**
 * The trend's days, oldest first, ending today. Counted back on the calendar, not in steps of 24
 * hours, which named the autumn clock change's day twice and left a day out.
 */
export function trendDates(now: Date, days: number): string[] {
  const today = homeDate(now);

  return Array.from({ length: days }, (_, index) => addDays(today, index - days + 1));
}
