import type { AttentionKind, TicketSalesState } from '@ticketpulse/contracts';

const LOW_STOCK_FRACTION = 0.1;
const SALES_ENDING_MS = 7 * 24 * 60 * 60 * 1_000;

export type AttentionFacts = {
  salesState: TicketSalesState;
  available: number;
  capacity: number;
  salesEndsAt: Date | null;
};

/** Worked out live, so an alert disappears as soon as the organiser deals with it. */
export function attentionKindFor(ticket: AttentionFacts, now: Date): AttentionKind | null {
  const { salesState, available, capacity, salesEndsAt } = ticket;

  if (salesState === 'SOLD_OUT' || salesState === 'PAUSED') {
    return salesState;
  }

  if (salesState !== 'ON_SALE') {
    return null;
  }

  if (available <= capacity * LOW_STOCK_FRACTION) {
    return 'LOW_STOCK';
  }

  const untilEnd = salesEndsAt === null ? null : salesEndsAt.getTime() - now.getTime();

  return untilEnd !== null && untilEnd > 0 && untilEnd <= SALES_ENDING_MS ? 'SALES_ENDING' : null;
}
