import type { LedgerKind } from '@mela/contracts';

/** The parts of an order that decide what it owes or is owed. */
export type OrderForLedger = {
  id: string;
  organizationId: string;
  kind: 'SALE' | 'GUEST' | 'BOX_OFFICE';
  currency: string;
  totalMinor: number;
  platformFeeMinor: number;
  paymentProvider: string | null;
  paymentAccountId: string | null;
  paidAt: Date;
};

/** A row about to be written. Its `sourceKey` is what makes writing it twice change nothing. */
export type LedgerDraft = {
  organizationId: string;
  currency: string;
  kind: LedgerKind;
  amountMinor: bigint;
  orderId: string | null;
  /** Set on a payout's own rows, and on nothing else. */
  payoutId?: string | null;
  sourceKey: string;
  memo: string;
  actorId: string | null;
  occurredAt: Date;
};

export type AdjustmentInput = {
  id: string;
  organizationId: string;
  currency: string;
  amountMinor: bigint;
  memo: string;
  actorId: string;
  occurredAt: Date;
};

const draft = (
  order: OrderForLedger,
  kind: LedgerKind,
  amountMinor: bigint,
  occurredAt: Date,
): LedgerDraft => ({
  organizationId: order.organizationId,
  currency: order.currency,
  kind,
  amountMinor,
  orderId: order.id,
  sourceKey: `${kind}:${order.id}`,
  memo: '',
  actorId: null,
  occurredAt,
});

/**
 * Mela holds the money when a provider took it and it landed in no account of the organiser's
 * (decision 434's `PaymentRef`): Khalti and eSewa, which pay Mela (decision 427). A Stripe payment
 * names the organiser's connected account, and a free order names no provider at all.
 */
export function isCollectedByMela(order: OrderForLedger): boolean {
  return order.paymentProvider !== null && order.paymentAccountId === null;
}

/**
 * What an order puts on its organiser's ledger as it is paid (decision 463).
 *
 * - An order Mela collected is owed to the organiser, less everything Mela keeps, which is the
 *   booking fee and any SMS fee (decision 453): `platformFeeMinor` is the whole of it.
 * - A box office sale was paid to the organiser, so Mela's fee on it is owed the other way
 *   (decision 456). It is a debit until a payout nets it off or an invoice bills it.
 */
export function entriesForPaidOrder(order: OrderForLedger): LedgerDraft[] {
  if (order.kind === 'BOX_OFFICE') {
    return order.platformFeeMinor > 0
      ? [draft(order, 'BOX_OFFICE_FEE', -BigInt(order.platformFeeMinor), order.paidAt)]
      : [];
  }

  const proceedsMinor = order.totalMinor - order.platformFeeMinor;

  if (order.kind !== 'SALE' || !isCollectedByMela(order) || proceedsMinor <= 0) {
    return [];
  }

  return [draft(order, 'SALE_PROCEEDS', BigInt(proceedsMinor), order.paidAt)];
}

/**
 * Cancelling moves no money (doc 06), so a sale's proceeds stay where they are. A box office sale
 * is the exception: its cash goes back by hand and its takings stop counting it, so Mela's fee on
 * it is given back with it.
 */
export function entryForCancelledOrder(
  order: OrderForLedger,
  cancelledAt: Date,
): LedgerDraft | null {
  if (order.kind !== 'BOX_OFFICE' || order.platformFeeMinor <= 0) {
    return null;
  }

  return draft(order, 'BOX_OFFICE_FEE_REVERSED', BigInt(order.platformFeeMinor), cancelledAt);
}

/** A correction by a person, which says who and why. The database holds both rules as well. */
export function entryForAdjustment(input: AdjustmentInput): LedgerDraft {
  if (input.amountMinor === 0n) {
    throw new RangeError('An adjustment moves some money.');
  }

  if (input.memo.trim() === '') {
    throw new RangeError('An adjustment says why.');
  }

  return {
    organizationId: input.organizationId,
    currency: input.currency,
    kind: 'ADJUSTMENT',
    amountMinor: input.amountMinor,
    orderId: null,
    sourceKey: `ADJUSTMENT:${input.id}`,
    memo: input.memo.trim(),
    actorId: input.actorId,
    occurredAt: input.occurredAt,
  };
}

export type RefundForLedger = {
  id: string;
  organizationId: string;
  currency: string;
  orderId: string;
  amountMinor: number;
  /** The part of Mela's own fee that went back with it. */
  feeShareMinor: number;
  occurredAt: Date;
};

/**
 * Money given back on an order Mela collected comes off what Mela owes the organiser, less any of
 * Mela's own fee that went back with it, which is Mela's to give (decision 465). Once per refund.
 */
export function entryForRefund(refund: RefundForLedger): LedgerDraft | null {
  const owedBackMinor = refund.amountMinor - refund.feeShareMinor;

  if (owedBackMinor <= 0) {
    return null;
  }

  return {
    organizationId: refund.organizationId,
    currency: refund.currency,
    kind: 'REFUND',
    amountMinor: -BigInt(owedBackMinor),
    orderId: refund.orderId,
    sourceKey: `REFUND:${refund.id}`,
    memo: '',
    actorId: null,
    occurredAt: refund.occurredAt,
  };
}

type FeeOrder = { totalMinor: number; platformFeeMinor: number; platformFeeRefundedMinor: number };

type FeeGivenBackArgs = { refundedAfterMinor: number; includeFees: boolean };

/**
 * How much of Mela's fee has gone back once a refund settles, as a running total. With the fee
 * included, Mela gives back the share of its fee that the money refunded so far is of the order;
 * without it, Mela keeps its fee. Never less than already given, never more than the fee.
 */
export function feeGivenBack(
  order: FeeOrder,
  { refundedAfterMinor, includeFees }: FeeGivenBackArgs,
): number {
  if (!includeFees || order.totalMinor === 0) {
    return order.platformFeeRefundedMinor;
  }

  const due = Math.floor((order.platformFeeMinor * refundedAfterMinor) / order.totalMinor);

  return Math.max(order.platformFeeRefundedMinor, Math.min(order.platformFeeMinor, due));
}

export type PayoutForLedger = {
  id: string;
  organizationId: string;
  currency: string;
  amountMinor: bigint;
};

/**
 * What a payout sends comes off as it is asked for, under a lock, so a second request sees it
 * gone; and goes back on if the payout is cancelled or fails (decision 466). Once each.
 */
export function entryForPayout(payout: PayoutForLedger, occurredAt: Date): LedgerDraft {
  return {
    organizationId: payout.organizationId,
    currency: payout.currency,
    kind: 'PAYOUT',
    amountMinor: -payout.amountMinor,
    orderId: null,
    payoutId: payout.id,
    sourceKey: `PAYOUT:${payout.id}`,
    memo: '',
    actorId: null,
    occurredAt,
  };
}

export function entryForPayoutReturned(payout: PayoutForLedger, occurredAt: Date): LedgerDraft {
  return {
    ...entryForPayout(payout, occurredAt),
    kind: 'PAYOUT_RETURNED',
    amountMinor: payout.amountMinor,
    sourceKey: `PAYOUT_RETURNED:${payout.id}`,
  };
}

export type FeePaymentForLedger = {
  id: string;
  organizationId: string;
  currency: string;
  amountMinor: bigint;
  reference: string;
  receivedAt: Date;
};

/** Door fees paid to Mela directly: added back, as their debits took them off (decision 470). */
export function entryForFeePayment(payment: FeePaymentForLedger): LedgerDraft {
  return {
    organizationId: payment.organizationId,
    currency: payment.currency,
    kind: 'BOX_OFFICE_FEE_PAID',
    amountMinor: payment.amountMinor,
    orderId: null,
    payoutId: null,
    sourceKey: `BOX_OFFICE_FEE_PAID:${payment.id}`,
    memo: payment.reference,
    actorId: null,
    occurredAt: payment.receivedAt,
  };
}
