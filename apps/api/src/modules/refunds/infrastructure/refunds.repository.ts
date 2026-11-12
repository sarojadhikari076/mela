import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

const SWEEP_BATCH_SIZE = 50;

@Injectable()
export class RefundsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(id: string) {
    return this.prisma.refund.findUnique({ where: { id } });
  }

  findByProviderId(providerRefundId: string) {
    return this.prisma.refund.findUnique({ where: { providerRefundId } });
  }

  async setProviderId(id: string, providerRefundId: string): Promise<void> {
    await this.prisma.refund.update({ where: { id }, data: { providerRefundId } });
  }

  /**
   * From the worker, for every tenant. Anything younger is still with its own request. The least
   * recently tried come first, so a refund the sweeper can't settle waits behind the rest
   * instead of standing in front of them.
   */
  stale(before: Date) {
    return this.prisma.refund.findMany({
      where: { status: 'PENDING', byHand: false, createdAt: { lte: before } },
      orderBy: [{ sweptAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
      take: SWEEP_BATCH_SIZE,
    });
  }

  async markSwept(id: string, now: Date): Promise<void> {
    await this.prisma.refund.update({ where: { id }, data: { sweptAt: now } });
  }

  async markNoticed(transaction: Prisma.TransactionClient, id: string, now: Date): Promise<void> {
    await transaction.refund.update({ where: { id }, data: { noticeSentAt: now } });
  }

  /** Only the caller that gets a row back may act on the change. */
  async finish(
    transaction: Prisma.TransactionClient,
    id: string,
    from: 'PENDING' | 'SUCCEEDED',
    data: Prisma.RefundUncheckedUpdateManyInput,
  ): Promise<boolean> {
    const { count } = await transaction.refund.updateMany({ where: { id, status: from }, data });

    return count > 0;
  }
}
