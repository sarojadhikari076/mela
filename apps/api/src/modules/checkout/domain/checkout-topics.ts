/** A paid checkout that could not become an order, so the money went straight back. */
export const LATE_PAYMENT_REFUNDED_TOPIC = 'checkout.late_payment_refunded';

/**
 * What the buyer is told. `SOLD_OUT`: paid after the hold ended, and the tickets had gone.
 * `NOT_ISSUED`: anything else, such as a payment that no longer matched the basket.
 */
export const LATE_REFUND_REASONS = ['SOLD_OUT', 'NOT_ISSUED'] as const;

export type LateRefundReason = (typeof LATE_REFUND_REASONS)[number];
