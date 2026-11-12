import type { BankPayoutStatus } from '@mela/contracts';

import {
  PayoutNotAllowedError,
  PayoutNotMovableError,
  PayoutTooLargeError,
} from './payout-errors.js';

/**
 * A payout to an organiser's bank account (decision 466), as a state machine:
 *
 *   REQUESTED ──approve──▶ APPROVED ──export──▶ SENT ──paid──▶ PAID
 *       │                     │                   │
 *       └──cancel─────────────┴──────────▶ CANCELLED      └──failed──▶ FAILED
 *
 * The money comes off the ledger when it is asked for, so two requests can't both spend it, and
 * goes back on if the payout is cancelled or fails.
 */
const NEXT: Record<BankPayoutStatus, readonly BankPayoutStatus[]> = {
  REQUESTED: ['APPROVED', 'CANCELLED'],
  APPROVED: ['SENT', 'CANCELLED'],
  SENT: ['PAID', 'FAILED'],
  PAID: [],
  FAILED: [],
  CANCELLED: [],
};

export function move(from: BankPayoutStatus, to: BankPayoutStatus): BankPayoutStatus {
  if (!NEXT[from].includes(to)) {
    throw new PayoutNotMovableError(from, to);
  }

  return to;
}

/** Cancelled or failed: the money is the organiser's again. */
export function returnsMoney(status: BankPayoutStatus): boolean {
  return status === 'CANCELLED' || status === 'FAILED';
}

export type PayoutAsk = {
  amountMinor: bigint;
  availableMinor: bigint;
  /** How far below nothing a trusted organiser may go, as an advance on sales to come. */
  advanceLimitMinor: bigint;
  canBePaid: boolean;
};

/**
 * Whether this much can be paid out now. Only to a checked organiser, never nothing, and never more
 * than is available plus any advance Mela allows them, which later sales then repay.
 */
export function checkAsk({
  amountMinor,
  availableMinor,
  advanceLimitMinor,
  canBePaid,
}: PayoutAsk): void {
  if (!canBePaid) {
    throw new PayoutNotAllowedError();
  }

  if (amountMinor <= 0n || amountMinor > availableMinor + advanceLimitMinor) {
    throw new PayoutTooLargeError(availableMinor + advanceLimitMinor);
  }
}
