import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

export type SettleFeesArgs = {
  organizationId: string;
  currency: string;
  through: Date;
  settledAt: Date;
};

type DoorFeesWindow = { page: number; pageSize: number };

/**
 * Mela's fee on door sales, as the orders that carry it (decisions 456 and 470): settled by a
 * paid payout or a payment to Mela, and listed while owed. The only writer of `fee_settled_at`.
 */
@Injectable()
export class BoxOfficeFeesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Mela's fee on door sales up to `through`, settled by a payout that netted it off (decisions
   * 456 and 466). A cancelled sale gave its fee back, so it has nothing to settle.
   */
  async settleBoxOfficeFees(
    transaction: Prisma.TransactionClient,
    { organizationId, currency, through, settledAt }: SettleFeesArgs,
  ): Promise<number> {
    const { count } = await transaction.order.updateMany({
      where: {
        organizationId,
        currency,
        kind: 'BOX_OFFICE',
        status: { not: 'CANCELLED' },
        platformFeeMinor: { gt: 0 },
        feeSettledAt: null,
        paidAt: { lte: through },
      },
      data: { feeSettledAt: settledAt },
    });

    return count;
  }

  /**
   * Every door fee still owed in one currency, settled at once by a payment to Mela (decision
   * 470). What it settled is what it returns, so a payout settling some of the same sales at the
   * same moment can't have them counted twice: each row is settled once, by whoever reaches it.
   */
  async settleAllBoxOfficeFees(
    transaction: Prisma.TransactionClient,
    { organizationId, currency, settledAt }: Omit<SettleFeesArgs, 'through'>,
  ): Promise<{ sales: number; amountMinor: bigint }> {
    const rows = await transaction.$queryRaw<{ platformFeeMinor: number }[]>`
      UPDATE "order" SET fee_settled_at = ${settledAt}
      WHERE organization_id = ${organizationId}::uuid AND currency = ${currency}
        AND kind = 'BOX_OFFICE' AND status <> 'CANCELLED' AND platform_fee_minor > 0
        AND fee_settled_at IS NULL
      RETURNING platform_fee_minor AS "platformFeeMinor"`;

    return {
      sales: rows.length,
      amountMinor: rows.reduce(
        (total, { platformFeeMinor }) => total + BigInt(platformFeeMinor),
        0n,
      ),
    };
  }

  /** Door fees owed across the platform, by organisation and currency, longest owed first. */
  async doorFeesOwed({ page, pageSize }: DoorFeesWindow) {
    const owing = Prisma.sql`
      FROM "order" o JOIN organization org ON org.id = o.organization_id
      WHERE o.kind = 'BOX_OFFICE' AND o.status <> 'CANCELLED' AND o.platform_fee_minor > 0
        AND o.fee_settled_at IS NULL`;
    const [rows, [count]] = await Promise.all([
      this.prisma.$queryRaw<
        {
          organizationId: string;
          name: string;
          currency: string;
          sales: number;
          amountMinor: bigint;
          oldestSaleAt: Date;
        }[]
      >`
        SELECT o.organization_id AS "organizationId", org.name, o.currency,
          count(*)::int AS sales, sum(o.platform_fee_minor)::bigint AS "amountMinor",
          min(o.paid_at) AS "oldestSaleAt"
        ${owing}
        GROUP BY o.organization_id, org.name, o.currency
        ORDER BY min(o.paid_at), o.organization_id
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      this.prisma.$queryRaw<{ total: number }[]>`
        SELECT count(DISTINCT (o.organization_id, o.currency))::int AS total ${owing}`,
    ]);

    return { rows, total: count?.total ?? 0 };
  }
}
