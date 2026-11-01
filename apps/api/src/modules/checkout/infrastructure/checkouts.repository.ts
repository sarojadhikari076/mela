import { Injectable } from '@nestjs/common';
import type { CheckoutDetails } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '../../../core/database/prisma.service.js';

const WITH_ITEMS = { items: { orderBy: { id: 'asc' } } } as const;

export type CheckoutRecord = Prisma.CheckoutGetPayload<{ include: typeof WITH_ITEMS }>;

export type NewCheckout = Omit<Prisma.CheckoutUncheckedCreateInput, 'items'> & {
  id: string;
  items: Omit<Prisma.CheckoutItemCreateManyInput, 'checkoutId'>[];
};

/**
 * Buyers have no organisation, so routes find a checkout by its id before a tenant is known. The
 * signed token is what guards that read, and writes name the organisation as well.
 */
@Injectable()
export class CheckoutsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(id: string): Promise<CheckoutRecord | null> {
    return this.prisma.checkout.findUnique({ where: { id }, include: WITH_ITEMS });
  }

  findByClientKey(eventId: string, clientKey: string): Promise<CheckoutRecord | null> {
    return this.prisma.checkout.findUnique({
      where: { eventId_clientKey: { eventId, clientKey } },
      include: WITH_ITEMS,
    });
  }

  /** False when this key has already made a checkout, which is a repeat of the same request. */
  async create({ items, ...checkout }: NewCheckout): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.checkout.createMany({
        data: [checkout],
        skipDuplicates: true,
      });

      if (count > 0) {
        await transaction.checkoutItem.createMany({
          data: items.map((item) => ({ ...item, checkoutId: checkout.id })),
        });
      }

      return count > 0;
    });
  }

  findByPaymentIntent(paymentIntentId: string): Promise<CheckoutRecord | null> {
    return this.prisma.checkout.findUnique({ where: { paymentIntentId }, include: WITH_ITEMS });
  }

  /** True for the one caller that closed it. A paid checkout finishes, even after it lapsed. */
  async finish(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ): Promise<boolean> {
    const { count } = await transaction.checkout.updateMany({
      where: { id, organizationId, status: { in: ['OPEN', 'EXPIRED', 'CANCELLED'] } },
      data: { status: 'COMPLETED' },
    });

    return count > 0;
  }

  /** Extends the hold's time once. Later calls find `paymentStartedAt` set, and change nothing. */
  async startPayment(
    organizationId: string,
    id: string,
    now: Date,
    expiresAt: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.checkout.updateMany({
      where: { id, organizationId, status: 'OPEN', paymentStartedAt: null },
      data: { paymentStartedAt: now, expiresAt },
    });

    return count > 0;
  }

  async savePaymentIntent(
    organizationId: string,
    id: string,
    paymentIntentId: string,
  ): Promise<void> {
    await this.prisma.checkout.updateMany({
      where: { id, organizationId },
      data: { paymentIntentId },
    });
  }

  async markRefunded(organizationId: string, id: string): Promise<void> {
    await this.prisma.checkout.updateMany({
      where: { id, organizationId },
      data: { status: 'REFUNDED' },
    });
  }

  async remove(organizationId: string, id: string): Promise<void> {
    await this.prisma.checkout.deleteMany({ where: { id, organizationId } });
  }

  async saveDetails(
    organizationId: string,
    id: string,
    details: CheckoutDetails,
    now: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.checkout.updateMany({
      where: { id, organizationId, status: 'OPEN', expiresAt: { gt: now } },
      data: details,
    });

    return count > 0;
  }

  async cancel(organizationId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.checkout.updateMany({
      where: { id, organizationId, status: 'OPEN' },
      data: { status: 'CANCELLED' },
    });

    return count > 0;
  }

  async markExpired(id: string): Promise<void> {
    await this.prisma.checkout.updateMany({
      where: { id, status: 'OPEN' },
      data: { status: 'EXPIRED' },
    });
  }
}
