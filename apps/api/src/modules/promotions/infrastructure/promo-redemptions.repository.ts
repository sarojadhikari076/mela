import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { PromoCodeNotValidError } from '../domain/promo-errors.js';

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
      if (isUniqueViolation(error)) {
        return false;
      }

      throw error;
    }
  }

  /** Swaps a stand-in for the buyer's real email, under the same lock `take` holds. */
  async rebind(input: Omit<Redemption, 'eventId' | 'promoCodeId'>): Promise<boolean> {
    const { organizationId, checkoutId, customerHash, maxPerCustomer } = input;

    return this.prisma.$transaction(async (transaction) => {
      const held = await transaction.promoRedemption.findFirst({
        where: { organizationId, checkoutId, status: 'HELD' },
      });

      if (!held || held.customerHash === customerHash) {
        return true;
      }

      const { id, promoCodeId } = held;

      await transaction.$queryRaw`
        SELECT 1 FROM promo_code WHERE id = ${promoCodeId}::uuid FOR UPDATE
      `;

      if (maxPerCustomer !== null) {
        const uses = await transaction.promoRedemption.count({
          where: {
            organizationId,
            promoCodeId,
            customerHash,
            status: LIVE,
            id: { not: id },
          },
        });

        if (uses >= maxPerCustomer) {
          return false;
        }
      }

      await transaction.promoRedemption.update({ where: { id }, data: { customerHash } });

      return true;
    });
  }

  /**
   * In the purchase's transaction. A late payment's use may have gone back when its hold lapsed.
   * It's taken again if there's room, and the money has moved, so a full code can't stop the order.
   */
  async confirm(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    checkoutId: string,
    promoCodeId: string | null,
  ): Promise<void> {
    const { count } = await transaction.promoRedemption.updateMany({
      where: { organizationId, checkoutId, status: 'HELD' },
      data: { status: 'CONFIRMED' },
    });

    if (count > 0 || promoCodeId === null) {
      return;
    }

    await transaction.$executeRaw`
      UPDATE promo_code SET used = used + 1
      WHERE id = ${promoCodeId}::uuid
        AND organization_id = ${organizationId}::uuid
        AND (max_uses IS NULL OR used < max_uses)
    `;
    await transaction.promoRedemption.updateMany({
      where: { organizationId, checkoutId, promoCodeId, status: 'RELEASED' },
      data: { status: 'CONFIRMED' },
    });
  }

  /**
   * When a whole order goes back, so the code can be used again. A partial refund keeps the use,
   * because the order still happened (doc 14, decision 196).
   */
  async giveBack(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    /** Null for a guest, who used no code. */
    checkoutId: string | null,
  ): Promise<void> {
    if (checkoutId === null) {
      return;
    }

    const confirmed = await transaction.promoRedemption.findMany({
      where: { organizationId, checkoutId, status: 'CONFIRMED' },
    });

    for (const { id, promoCodeId } of confirmed) {
      await transaction.promoRedemption.update({ where: { id }, data: { status: 'RELEASED' } });
      // `used > 0` because the increment is deliberately skipped when a code is already full,
      // so a giving-back that assumed symmetry could drive the count below zero — and
      // `promo_code_uses_not_negative` would then abort the whole cancel or refund with a 500.
      await transaction.$executeRaw`
        UPDATE promo_code SET used = used - 1
        WHERE id = ${promoCodeId}::uuid AND organization_id = ${organizationId}::uuid
          AND used > 0
      `;
    }
  }

  release(organizationId: string, checkoutId: string): Promise<number> {
    return this.prisma.$transaction((transaction) =>
      this.releaseIn(transaction, { organizationId, checkoutId }),
    );
  }

  /** The same, in the caller's transaction, so the use goes back with whatever closed the checkout. */
  releaseWith(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    checkoutId: string,
  ): Promise<number> {
    return this.releaseIn(transaction, { organizationId, checkoutId });
  }

  /** From the worker, which has no tenant: a checkout id is enough, and they don't repeat. */
  releaseExpired(checkoutId: string): Promise<number> {
    return this.prisma.$transaction((transaction) => this.releaseIn(transaction, { checkoutId }));
  }
}
