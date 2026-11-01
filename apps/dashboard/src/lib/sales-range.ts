import { SALES_RANGES } from '@ticketpulse/contracts';

const DEFAULT_DAYS = 30;

/** Undefined means all time. Anything else in the address falls back to the default. */
export function readSalesRange(days: string | string[] | undefined): number | undefined {
  if (days === 'all') {
    return undefined;
  }

  const wanted = Number(days);

  return (SALES_RANGES as readonly number[]).includes(wanted) ? wanted : DEFAULT_DAYS;
}

/** Finishes a sentence, such as "No sales in the last 30 days". */
export function describeRange(days: number | undefined): string {
  return days === undefined ? 'all time' : `the last ${String(days)} days`;
}

export function rangeLabel(days: number | undefined): string {
  return days === undefined ? 'All time' : `Last ${String(days)} days`;
}
