import type { ListRefundsByHandQuery } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { pageWindow } from '#core/http/pagination.js';

import { RefundNotWaitingError } from '../domain/refund-errors.js';

const SELECT = {
  id: true,
  status: true,
  amountMinor: true,
  currency: true,
  createdAt: true,
  handReference: true,
  handledByName: true,
  finishedAt: true,
  failureReason: true,
  event: { select: { id: true, name: true, organization: { select: { id: true, name: true } } } },
  order: {
    select: {
      id: true,
      code: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      paymentProvider: true,
      paymentReference: true,
    },
  },
} as const satisfies Prisma.RefundSelect;

export type RefundByHandRow = Prisma.RefundGetPayload<{ select: typeof SELECT }>;

type Handling = {
  handReference: string | null;
  handledByName: string;
  handledAt: Date;
  /** The platform log entry, written in the same transaction. */
  record: (transaction: Prisma.TransactionClient) => Promise<void>;
};

/** Every organisation's refunds sent by hand, for Mela's staff (decision 465). */
@Injectable()
export class RefundsByHandRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(id: string) {
    return this.prisma.refund.findFirst({ where: { id, byHand: true }, select: SELECT });
  }

  /** Waiting ones oldest first, since the oldest is nearest its seven days; done ones newest first. */
  async list({ view, page, pageSize }: ListRefundsByHandQuery) {
    const where: Prisma.RefundWhereInput = {
      byHand: true,
      status: view === 'waiting' ? 'PENDING' : { not: 'PENDING' },
    };
    const [rows, total] = await Promise.all([
      this.prisma.refund.findMany({
        where,
        orderBy: view === 'waiting' ? { createdAt: 'asc' } : { finishedAt: 'desc' },
        ...pageWindow({ page, pageSize }),
        select: SELECT,
      }),
      this.prisma.refund.count({ where }),
    ]);

    return { rows, total };
  }

  /**
   * What staff did, before settlement acts on it. Only a refund still waiting is touched, and a
   * second person doing the same thing is recorded too, so the log has both.
   */
  async recordHandling(id: string, { record, ...handling }: Handling): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.refund.updateMany({
        where: { id, byHand: true, status: 'PENDING' },
        data: handling,
      });

      if (count === 0) {
        throw new RefundNotWaitingError();
      }

      await record(transaction);
    });
  }
}
