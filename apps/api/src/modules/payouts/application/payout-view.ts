import type { BankPayout, PlatformPayout } from '@mela/contracts';
import { SUPPORTED_CURRENCIES } from '@mela/contracts';
import { z } from 'zod';

import type { PayoutRecord } from '../infrastructure/payouts.repository.js';

const currencySchema = z.enum(SUPPORTED_CURRENCIES);
const iso = (value: Date | null) => value?.toISOString() ?? null;

/** What the organiser sees of a payout: never the account number, only its last four. */
export function toPayoutView(payout: PayoutRecord): BankPayout {
  const amountMinor = Number(payout.amountMinor);

  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`A payout past what a number holds: ${String(payout.amountMinor)}`);
  }

  return {
    id: payout.id,
    status: payout.status,
    amount: { amountMinor, currency: currencySchema.parse(payout.currency.trim()) },
    bankName: payout.bankName,
    accountNumberLast4: payout.accountNumberLast4,
    requestedAt: payout.requestedAt.toISOString(),
    requestedByName: payout.requestedByName,
    approvedAt: iso(payout.approvedAt),
    sentAt: iso(payout.sentAt),
    paidAt: iso(payout.paidAt),
    bankReference: payout.bankReference,
    failureReason: payout.failureReason,
  };
}

export function toPlatformPayoutView(payout: PayoutRecord): PlatformPayout {
  return {
    ...toPayoutView(payout),
    organization: payout.organization,
    accountName: payout.accountName,
    bankBranch: payout.bankBranch,
  };
}
