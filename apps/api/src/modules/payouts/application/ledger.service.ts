import type {
  CurrencyCode,
  LedgerEntry,
  LedgerStatement,
  LedgerStatementQuery,
  LedgerSummary,
} from '@mela/contracts';
import { minorToDecimal, SUPPORTED_CURRENCIES } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { toCsv } from '#core/http/csv.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import {
  releaseAt,
  summarise,
  type CurrencyBalance,
  type HoldPolicy,
} from '../domain/ledger-balance.js';
import {
  entriesForPaidOrder,
  entryForCancelledOrder,
  entryForFeePayment,
  entryForPayout,
  entryForPayoutReturned,
  entryForRefund,
  type FeePaymentForLedger,
  type OrderForLedger,
  type PayoutForLedger,
  type RefundForLedger,
} from '../domain/ledger-entries.js';
import { LedgerRepository, type StatementRow } from '../infrastructure/ledger.repository.js';

import { PayoutPolicySource } from './payout-policy.js';

type Money = LedgerEntry['amount'];

const currencySchema = z.enum(SUPPORTED_CURRENCIES);
/** A statement download is every row, so it is capped well above any real organiser's year. */
const EXPORT_LIMIT = 50_000;

/** Contracts carry money as a `number`; a ledger total past 2^53 minor units is a bug, not a sum. */
function money(minor: bigint, currency: string): Money {
  const amountMinor = Number(minor);

  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`A ledger amount past what a number holds: ${String(minor)}`);
  }

  return { amountMinor, currency: currencySchema.parse(currency.trim()) };
}

const lastEnd = (row: StatementRow) => row.order?.event.occurrences[0]?.endsAt ?? null;

function toEntry(row: StatementRow, hold: HoldPolicy): LedgerEntry {
  const release =
    row.kind === 'SALE_PROCEEDS'
      ? releaseAt({ eventEndsAt: lastEnd(row), paidOn: row.occurredAt }, hold)
      : null;

  return {
    id: row.id,
    kind: row.kind,
    amount: money(row.amountMinor, row.currency),
    occurredAt: row.occurredAt.toISOString(),
    availableAt: release?.toISOString() ?? null,
    order: row.order ? { id: row.order.id, code: row.order.code } : null,
    event: row.order ? { id: row.order.event.id, name: row.order.event.name } : null,
    memo: row.memo,
  };
}

/**
 * What Mela owes each organiser and is owed by them, for money outside the organiser's own Stripe
 * account (decision 463). Other modules write to it through `recordPaidOrder` and
 * `recordCancelledOrder`, inside the transaction that pays or cancels the order, so the ledger and
 * the orders can never disagree.
 */
@Injectable()
export class LedgerService {
  constructor(
    private readonly ledger: LedgerRepository,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
    private readonly policies: PayoutPolicySource,
  ) {}

  async recordPaidOrder(transaction: Prisma.TransactionClient, order: OrderForLedger) {
    await this.ledger.append(transaction, entriesForPaidOrder(order));
  }

  async recordCancelledOrder(
    transaction: Prisma.TransactionClient,
    order: OrderForLedger,
    cancelledAt: Date,
  ) {
    const entry = entryForCancelledOrder(order, cancelledAt);

    await this.ledger.append(transaction, entry ? [entry] : []);
  }

  async recordRefund(transaction: Prisma.TransactionClient, refund: RefundForLedger) {
    const entry = entryForRefund(refund);

    await this.ledger.append(transaction, entry ? [entry] : []);
  }

  async recordPayout(transaction: Prisma.TransactionClient, payout: PayoutForLedger, at: Date) {
    await this.ledger.append(transaction, [entryForPayout(payout, at)]);
  }

  async recordPayoutReturned(
    transaction: Prisma.TransactionClient,
    payout: PayoutForLedger,
    at: Date,
  ) {
    await this.ledger.append(transaction, [entryForPayoutReturned(payout, at)]);
  }

  /** Door fees paid to Mela directly, in the transaction that records the payment (decision 470). */
  async recordFeePayment(transaction: Prisma.TransactionClient, payment: FeePaymentForLedger) {
    await this.ledger.append(transaction, [entryForFeePayment(payment)]);
  }

  /** Every door sale's fee in one currency, for the organiser's accountant (decision 470). */
  async doorFeeStatementCsv(currency: CurrencyCode): Promise<string> {
    const rows = await this.ledger.doorFeeStatement(this.tenant.organizationId, currency);

    return toCsv([
      ['Sold', 'Order', 'Event', `Mela's fee (${currency})`, 'Settled'],
      ...rows.map((row) => [
        row.paidAt.toISOString(),
        row.code,
        row.event.name,
        minorToDecimal(row.platformFeeMinor),
        row.feeSettledAt?.toISOString() ?? '',
      ]),
    ]);
  }

  /**
   * One organisation's balance in one currency, under its policy, read through `client` so a
   * payout can read it under the lock that stops two spending it (decision 466).
   */
  async balanceIn(
    organizationId: string,
    currency: string,
    client?: Prisma.TransactionClient,
  ): Promise<CurrencyBalance | null> {
    const [rows, { hold }] = await Promise.all([
      this.ledger.balanceRows(organizationId, client),
      this.policies.policyFor(organizationId),
    ]);

    return summarise(rows, hold, this.clock.now()).find((row) => row.currency === currency) ?? null;
  }

  async summary(): Promise<LedgerSummary> {
    const { organizationId } = this.tenant;
    const [rows, { hold }, unsettled] = await Promise.all([
      this.ledger.balanceRows(organizationId),
      this.policies.policyFor(organizationId),
      this.ledger.unsettledDoorFees(organizationId),
    ]);
    const balances = summarise(rows, hold, this.clock.now());

    return {
      currencies: balances.map((balance) => ({
        currency: currencySchema.parse(balance.currency),
        balance: money(balance.balanceMinor, balance.currency),
        available: money(balance.availableMinor, balance.currency),
        held: money(balance.heldMinor, balance.currency),
        nextReleaseAt: balance.nextReleaseAt?.toISOString() ?? null,
        collected: money(balance.collectedMinor, balance.currency),
        // Settled by a paid payout or a payment to Mela, which the ledger alone can't tell apart.
        boxOfficeFeesOwed: money(unsettled.get(balance.currency) ?? 0n, balance.currency),
      })),
      hold: { basis: hold.basis, days: hold.days },
    };
  }

  async statement({ currency, page, pageSize }: LedgerStatementQuery): Promise<LedgerStatement> {
    const [rows, total, { hold }] = await Promise.all([
      this.ledger.statement({ currency, skip: (page - 1) * pageSize, take: pageSize }),
      this.ledger.count(currency),
      this.policies.policyFor(this.tenant.organizationId),
    ]);

    return { items: rows.map((row) => toEntry(row, hold)), page, pageSize, total };
  }

  /** The whole statement for one currency, oldest first, as an accountant reads one. */
  async exportCsv(currency: CurrencyCode): Promise<string> {
    const [rows, { hold }] = await Promise.all([
      this.ledger.statement({ currency, skip: 0, take: EXPORT_LIMIT }),
      this.policies.policyFor(this.tenant.organizationId),
    ]);
    const header = [
      'Date',
      'Type',
      'Order',
      'Event',
      `Amount (${currency})`,
      'Available from',
      'Note',
    ];

    return toCsv([
      header,
      ...rows.toReversed().map((row) => {
        const entry = toEntry(row, hold);

        return [
          entry.occurredAt,
          entry.kind,
          entry.order?.code ?? '',
          entry.event?.name ?? '',
          minorToDecimal(row.amountMinor),
          entry.availableAt ?? '',
          entry.memo,
        ];
      }),
    ]);
  }
}
