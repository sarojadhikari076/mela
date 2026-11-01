import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { PromoCodeNotValidError } from '../domain/promo-errors.js';

const UNIQUE_VIOLATION = 'P2002';
const LIVE: Prisma.EnumPromoRedemptionStatusFilter = { in: ['HELD', 'CONFIRMED'] };

type Redemption = {
  organizationId: string;
  eventId: string;
  promoCodeId: string;
  checkoutId: string;
  customerHash: string;
  maxPerCustomer: number | null;
};

/**
 * Atomic SQL, as with holds. Raw queries skip the tenant client, so each one names the
 * organization itself. Taking a use locks the code's row, so per-customer counts run one at a time.
 */
@Injectable()
export class PromoRedemptionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findLive(organizationId: string, checkoutId: string) {
    return this.prisma.promoRedemption.findFirst({
      where: { organizationId, checkoutId, status: LIVE },
    });
  }

  private async releaseIn(
    transaction: Prisma.TransactionClient,
    where: Prisma.PromoRedemptionWhereInput,
  ): Promise<number> {
    const held = await transaction.promoRedemption.findMany({
      where: { ...where, status: 'HELD' },
    });

    for (const { id, promoCodeId, organizationId } of held) {
      const { count } = await transaction.promoRedemption.updateMany({
        where: { id, status: 'HELD' },
        data: { status: 'RELEASED' },
      });

      // Only the request that really released it gives the use back, so it can't happen twice.
      if (count > 0) {
        await transaction.$executeRaw`
          UPDATE promo_code SET used = used - 1
          WHERE id = ${promoCodeId}::uuid AND organization_id = ${organizationId}::uuid
        `;
      }
    }

    return held.length;
  }

  /** Reserves one use, or throws. Applying a different code gives the old one's use back first. */
  async take(redemption: Redemption): Promise<boolean> {
    const { organizationId, eventId, promoCodeId, checkoutId, customerHash } = redemption;

    try {
      await this.prisma.$transaction(async (transaction) => {
        // Only another code's use. A parallel retry's own use of this code must stand.
        await this.releaseIn(transaction, {
          organizationId,
          checkoutId,
          promoCodeId: { not: promoCodeId },
        });

        const taken = await transaction.$executeRaw`
          UPDATE promo_code SET used = used + 1
          WHERE id = ${promoCodeId}::uuid
            AND organization_id = ${organizationId}::uuid
            AND is_active
            AND (max_uses IS NULL OR used < max_uses)
        `;

        if (taken === 0) {
          throw new PromoCodeNotValidError();
        }

        if (redemption.maxPerCustomer !== null) {
          const uses = await transaction.promoRedemption.count({
            where: { organizationId, promoCodeId, customerHash, status: LIVE },
          });

          if (uses >= redemption.maxPerCustomer) {
            throw new PromoCodeNotValidError();
          }
        }

        await transaction.promoRedemption.create({
          data: { organizationId, eventId, promoCodeId, checkoutId, customerHash },
        });
      });

      return true;
    } catch (error) {
      // A parallel request for this checkout won, which is the same result.
      if ((error as { code?: string } | null)?.code === UNIQUE_VIOLATION) {
        return false;
      }

      throw error;
    }
  }

  async confirm(organizationId: string, checkoutId: string): Promise<void> {
    await this.prisma.promoRedemption.updateMany({
      where: { organizationId, checkoutId, status: 'HELD' },
      data: { status: 'CONFIRMED' },
    });
  }

  release(organizationId: string, checkoutId: string): Promise<number> {
    return this.prisma.$transaction((transaction) =>
      this.releaseIn(transaction, { organizationId, checkoutId }),
    );
  }

  /** From the worker, which has no tenant: a checkout id is enough, and they don't repeat. */
  releaseExpired(checkoutId: string): Promise<number> {
    return this.prisma.$transaction((transaction) => this.releaseIn(transaction, { checkoutId }));
  }
}
