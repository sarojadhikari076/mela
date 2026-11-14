import type { LedgerKind } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import type { BalanceRow } from '../domain/ledger-balance.js';
import type { LedgerDraft } from '../domain/ledger-entries.js';

export type StatementArgs = { currency: string; skip: number; take: number };

/** Far past a year of door sales at the busiest venue; a statement is one download. */
const STATEMENT_LIMIT = 50_000;

/** A ledger row with what a statement shows beside it. */
export type StatementRow = Awaited<ReturnType<LedgerRepository['statement']>>[number];

/** The only writer of `ledger_entry`, which the database keeps append-only. Decision 463. */
@Injectable()
export class LedgerRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantPrisma: TenantPrismaService,
  ) {}

  /**
   * In the caller's transaction, so a row is written with whatever caused it or not at all. A
   * source already on the ledger is skipped (`ON CONFLICT DO NOTHING` on `source_key`), which is
   * what makes a replay, a retry or a second confirmation change nothing.
   */
  async append(
    transaction: Prisma.TransactionClient,
    drafts: readonly LedgerDraft[],
  ): Promise<number> {
    if (drafts.length === 0) {
      return 0;
    }

    const { count } = await transaction.ledgerEntry.createMany({
      data: [...drafts],
      skipDuplicates: true,
    });

    return count;
  }

  /**
   * One organisation's ledger, summed: proceeds by the event they came from, with that event's
   * last end, because that is what decides their hold; everything else by kind. A cancelled
   * event's refunds come by event too, so its proceeds stay held until its buyers are paid back,
   * and refunds asked for and not yet sent come as `REFUND_PENDING`, which is no ledger entry but
   * money a payout must leave alone (decision 622). One statement, whatever the number of rows.
   */
  async balanceRows(
    organizationId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<BalanceRow[]> {
    const rows = await client.$queryRaw<
      {
        currency: string;
        kind: LedgerKind | 'REFUND_PENDING';
        amountMinor: bigint;
        eventEndsAt: Date | null;
        paidOn: Date | null;
        eventId: string | null;
        eventCancelled: boolean;
      }[]
    >`
      WITH entries AS (
        SELECT l.currency, l.kind, l.amount_minor, l.occurred_at, o.event_id,
          coalesce(e.status = 'CANCELLED', false) AS cancelled
        FROM ledger_entry l
        LEFT JOIN "order" o ON o.id = l.order_id AND o.organization_id = l.organization_id
        LEFT JOIN event e ON e.id = o.event_id AND e.organization_id = l.organization_id
        WHERE l.organization_id = ${organizationId}::uuid
      ),
      proceeds AS (
        SELECT currency, event_id, cancelled, max(occurred_at) AS paid_on, sum(amount_minor) AS amount
        FROM entries
        WHERE kind = 'SALE_PROCEEDS'
        GROUP BY currency, event_id, cancelled, date_trunc('day', occurred_at)
      )
      SELECT p.currency, 'SALE_PROCEEDS' AS kind, p.amount::bigint AS "amountMinor",
        (SELECT max(oc.ends_at) FROM occurrence oc WHERE oc.event_id = p.event_id) AS "eventEndsAt",
        p.paid_on AS "paidOn", p.event_id::text AS "eventId", p.cancelled AS "eventCancelled"
      FROM proceeds p
      UNION ALL
      SELECT currency, 'REFUND', sum(amount_minor)::bigint, NULL, NULL, event_id::text, true
      FROM entries
      WHERE kind = 'REFUND' AND cancelled
      GROUP BY currency, event_id
      UNION ALL
      SELECT currency, kind::text, sum(amount_minor)::bigint, NULL, NULL, NULL, false
      FROM entries
      WHERE kind <> 'SALE_PROCEEDS' AND NOT (kind = 'REFUND' AND cancelled)
      GROUP BY currency, kind
      UNION ALL
      SELECT r.currency, 'REFUND_PENDING', sum(r.amount_minor)::bigint, NULL, NULL, NULL, false
      FROM refund r
      JOIN "order" o ON o.id = r.order_id AND o.organization_id = r.organization_id
      JOIN event e ON e.id = o.event_id AND e.organization_id = r.organization_id
      WHERE r.organization_id = ${organizationId}::uuid
        AND r.status = 'PENDING'
        AND o.payment_provider IS NOT NULL
        AND o.payment_account_id IS NULL
        AND e.status <> 'CANCELLED'
      GROUP BY r.currency
    `;

    return rows.map((row) => ({ ...row, currency: row.currency.trim() }));
  }

  /**
   * Mela's door fees each currency still owes: on box office sales not cancelled, and settled
   * neither by a paid payout nor a payment to Mela (decision 470).
   */
  async unsettledDoorFees(organizationId: string): Promise<Map<string, bigint>> {
    const rows = await this.prisma.$queryRaw<{ currency: string; amountMinor: bigint }[]>`
      SELECT o.currency, sum(o.platform_fee_minor)::bigint AS "amountMinor"
      FROM "order" o
      WHERE o.organization_id = ${organizationId}::uuid AND o.kind = 'BOX_OFFICE'
        AND o.status <> 'CANCELLED' AND o.platform_fee_minor > 0 AND o.fee_settled_at IS NULL
      GROUP BY o.currency
    `;

    return new Map(rows.map(({ currency, amountMinor }) => [currency.trim(), amountMinor]));
  }

  /** Every door sale's fee in one currency, oldest first, with when it was settled. */
  doorFeeStatement(organizationId: string, currency: string) {
    return this.prisma.order.findMany({
      where: {
        organizationId,
        currency,
        kind: 'BOX_OFFICE',
        status: { not: 'CANCELLED' },
        platformFeeMinor: { gt: 0 },
      },
      orderBy: [{ paidAt: 'asc' }, { id: 'asc' }],
      take: STATEMENT_LIMIT,
      select: {
        code: true,
        paidAt: true,
        platformFeeMinor: true,
        feeSettledAt: true,
        event: { select: { name: true } },
      },
    });
  }

  /** Newest first, on the index that leads with organisation and currency. */
  statement({ currency, skip, take }: StatementArgs) {
    return this.tenantPrisma.client.ledgerEntry.findMany({
      where: { currency },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
      select: {
        id: true,
        kind: true,
        amountMinor: true,
        currency: true,
        occurredAt: true,
        memo: true,
        order: {
          select: {
            id: true,
            code: true,
            event: {
              select: {
                id: true,
                name: true,
                occurrences: { select: { endsAt: true }, orderBy: { endsAt: 'desc' }, take: 1 },
              },
            },
          },
        },
      },
    });
  }

  count(currency: string): Promise<number> {
    return this.tenantPrisma.client.ledgerEntry.count({ where: { currency } });
  }
}
