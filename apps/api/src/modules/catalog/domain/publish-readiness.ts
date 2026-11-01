import type {
  EventReadiness,
  EventReadinessCheck,
  EventView,
  TicketTypeView,
} from '@ticketpulse/contracts';

export type ReadinessEvent = Pick<EventView, 'description' | 'summary' | 'coverImageUrl'> &
  Pick<EventView, 'refundPolicy'> & { endsAt: Date };

export type ReadinessTicket = Pick<
  TicketTypeView,
  'status' | 'saleMode' | 'visibility' | 'kind'
> & {
  capacity: number;
};

/** A ticket someone could buy on its own, so an event never goes live with nothing to sell. */
function isSellable({ status, saleMode, visibility, capacity }: ReadinessTicket): boolean {
  return (
    status === 'ACTIVE' && saleMode === 'STANDALONE' && visibility !== 'STAFF_ONLY' && capacity > 0
  );
}

export function checkReadiness(
  event: ReadinessEvent,
  tickets: readonly ReadinessTicket[],
  now: Date,
  hasActivePayouts: boolean,
): Pick<EventReadiness, 'isReady' | 'checks'> {
  // A free event has nothing to pay out, so it needn't wait for Stripe.
  const charges = tickets.some(({ status, kind }) => status !== 'ARCHIVED' && kind !== 'FREE');

  const results: [EventReadinessCheck, boolean, boolean][] = [
    ['DESCRIPTION', true, event.description.length > 0],
    ['SELLABLE_TICKET', true, tickets.some(isSellable)],
    ['REFUND_POLICY', true, event.refundPolicy !== null],
    ['NOT_ENDED', true, now < event.endsAt],
    ['PAYOUTS', charges, hasActivePayouts],
    ['SUMMARY', false, event.summary.length > 0],
    ['COVER_IMAGE', false, event.coverImageUrl !== null],
  ];
  const checks = results.map(([check, isRequired, isDone]) => ({ check, isRequired, isDone }));

  return { isReady: checks.every(({ isRequired, isDone }) => !isRequired || isDone), checks };
}
