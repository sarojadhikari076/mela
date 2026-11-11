/**
 * Both order lists -- an organisation's and the platform console's -- build their rows from here.
 * The two stamps have to agree with each other and with the columns that place them, and that
 * agreement is easier to keep in one function than in two call sites that happen to match today.
 *
 * **This is its own module, and not part of `orders-table.tsx`, because that file is a client
 * component and the organisation's list is a server one.** An import from a `'use client'`
 * module into a server component hands back a client *reference* rather than the function, so
 * calling it on the server throws and the page renders nothing at all. Typecheck sees a function
 * either way, so only the browser suite can catch it.
 */
import type { Language, OrderSummary, Page } from '@mela/contracts';
import { formatDateTimeIn, formatDayMonthIn, formatTimeIn } from '@mela/i18n';

/**
 * Formatted where the rows are built, because browsers name timezones differently. `when` is the
 * table's full stamp; `whenShort` is the ledger line's, which shares one line with the event and
 * cannot spend 21 characters on a date.
 */
export type OrderRow = OrderSummary & { when: string; whenShort: string };

function toOrderRow(order: OrderSummary, timeZone: string, language: Language): OrderRow {
  const zone = { timeZone, language };

  return {
    ...order,
    when: formatDateTimeIn(order.paidAt, zone),
    whenShort: `${formatDayMonthIn(order.paidAt, zone)}, ${formatTimeIn(order.paidAt, zone)}`,
  };
}

/**
 * A page of orders, with every row formatted for the clock the list is read on, in the reader's
 * language. The platform console reads in English (decision 443).
 */
export function toOrderPage(
  page: Page<OrderSummary>,
  timeZone: string,
  language: Language = 'en',
): Page<OrderRow> {
  return { ...page, items: page.items.map((order) => toOrderRow(order, timeZone, language)) };
}
