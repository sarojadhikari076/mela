/**
 * A payment a venue records against a booking (decisions 663 and 724). The family pays the venue
 * itself, never Mela; Mela records it. It is `RECORDED` when the cashier writes it down, such as
 * when a family shows a QR screenshot, and `CONFIRMED` only when the cashier has seen the money
 * arrive, in the till or in the venue's own account: that is when its receipt is issued. Either
 * can be `VOIDED`, with a reason, and none is ever deleted.
 */
export const PAYMENT_METHODS = ['CASH', 'QR', 'BANK', 'CHEQUE', 'WALLET'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['RECORDED', 'CONFIRMED', 'VOIDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
