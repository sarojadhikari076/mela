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

import { NEW_ORGANISER_HOLD, releaseAt, summarise } from '../domain/ledger-balance.js';
import {
  entriesForPaidOrder,
  entryForCancelledOrder,
  entryForRefund,
  type OrderForLedger,
  type RefundForLedger,
} from '../domain/ledger-entries.js';
import { LedgerRepository, type StatementRow } from '../infrastructure/ledger.repository.js';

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

  async summary(): Promise<LedgerSummary> {
    const rows = await this.ledger.balanceRows(this.tenant.organizationId);
    const balances = summarise(rows, NEW_ORGANISER_HOLD, this.clock.now());

    return {
      currencies: balances.map((balance) => ({
        currency: currencySchema.parse(balance.currency),
        balance: money(balance.balanceMinor, balance.currency),
        available: money(balance.availableMinor, balance.currency),
        held: money(balance.heldMinor, balance.currency),
        nextReleaseAt: balance.nextReleaseAt?.toISOString() ?? null,
        collected: money(balance.collectedMinor, balance.currency),
        boxOfficeFeesOwed: money(balance.boxOfficeFeesOwedMinor, balance.currency),
      })),
      holdDays: NEW_ORGANISER_HOLD.daysAfterEventEnds,
    };
  }

  async statement({ currency, page, pageSize }: LedgerStatementQuery): Promise<LedgerStatement> {
    const [rows, total] = await Promise.all([
      this.ledger.statement({ currency, skip: (page - 1) * pageSize, take: pageSize }),
      this.ledger.count(currency),
    ]);

    return { items: rows.map((row) => this.toEntry(row)), page, pageSize, total };
  }

  /** The whole statement for one currency, oldest first, as an accountant reads one. */
  async exportCsv(currency: CurrencyCode): Promise<string> {
    const rows = await this.ledger.statement({ currency, skip: 0, take: EXPORT_LIMIT });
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
        const entry = this.toEntry(row);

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

  private toEntry(row: StatementRow): LedgerEntry {
    const release =
      row.kind === 'SALE_PROCEEDS' ? releaseAt(lastEnd(row), NEW_ORGANISER_HOLD) : null;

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
}
