import type { OrderStatus } from '@ticketpulse/contracts';

/**
 * What a refund leaves an order in, by doc 06's states: every item gone, or all the money back.
 *
 * This lives in `orders` rather than in `refunds` because `Order.status` is this module's state
 * machine (doc 05, boundary rule 2). The refunds module decides how much money goes back; only
 * orders decides what that makes the order. The input is described structurally, not as a Prisma
 * payload, so the rule stays testable with no database.
 */
export type RefundedOrder = {
  totalMinor: number;
  refundedMinor: number;
  items: { quantity: number; refundedQuantity: number }[];
  tickets: { status: string }[];
};

export function refundedStatus({
  totalMinor,
  refundedMinor,
  items,
  tickets,
}: RefundedOrder): OrderStatus {
  const nothingLeft =
    items.every(({ refundedQuantity, quantity }) => refundedQuantity >= quantity) &&
    tickets.every(({ status }) => status !== 'VALID');

  return refundedMinor >= totalMinor || nothingLeft ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
}

/**
 * What reversing a refund leaves an order in, when Stripe fails one it had already called a
 * success. The tickets stay void, because their places may be sold again by now, so the status
 * follows the money alone.
 */
export function reversedStatus(refundedMinor: number): OrderStatus {
  return refundedMinor > 0 ? 'PARTIALLY_REFUNDED' : 'PAID';
}
