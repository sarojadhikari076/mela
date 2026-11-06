import { Prisma } from '@ticketpulse/db';
import { inCurrency } from '@ticketpulse/pricing';

/** Only GBP is sold today (SUPPORTED_CURRENCIES), so platform totals are in pounds. */
const CURRENCY = 'GBP';

export const DAY_MS = 86_400_000;
export const TREND_DAYS = 30;
export const TOP_ORGANIZATIONS = 5;

/** As the organiser's own totals count them: no refunds, cancellations or guests. */
export const COUNTED = Prisma.sql`o.kind = 'SALE' AND o.status IN ('PAID', 'PARTIALLY_REFUNDED')`;
export const GROSS = Prisma.sql`(o.total_minor - o.refunded_minor)`;
export const FEE = Prisma.sql`(o.platform_fee_minor - o.platform_fee_refunded_minor)`;

const inPounds = inCurrency(CURRENCY);

/** A SQL `SUM` over no rows is null, and the console shows that as nothing taken rather than a gap. */
export const money = (amountMinor: number | bigint | null) => inPounds(amountMinor ?? 0);

export type SalesRow = { key: string; orders: bigint; gross: bigint | null; fee: bigint | null };

export type Sales = {
  orders: number;
  gross: ReturnType<typeof money>;
  platformFee: ReturnType<typeof money>;
};

const NO_SALES: Sales = { orders: 0, gross: money(0), platformFee: money(0) };

export function toSales(row: Omit<SalesRow, 'key'> | undefined): Sales {
  return row
    ? { orders: Number(row.orders), gross: money(row.gross), platformFee: money(row.fee) }
    : NO_SALES;
}

/** A calendar day in London, as organisers and the finance team count them. */
export function londonDate(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}
