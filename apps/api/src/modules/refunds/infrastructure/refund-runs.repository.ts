import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

const LIVE = ['PAID', 'PARTIALLY_REFUNDED'] as const;
const REPORT_LIMIT = 50_000;

/** Paid through a provider, or free. Paid any other way, no job can return it. */
const REACHABLE: Prisma.OrderWhereInput = {
  OR: [{ paymentReference: { not: null } }, { totalMinor: 0 }],
};

type IsDoneArgs = { id: string; eventId: string; attempt: number };

type OwedOnCancelledArgs = {
  organizationId: string;
  /** Null for a role that sees every event. */
  eventScope: readonly string[] | null;
  limit: number;
};

type NextArgs = { id: string; eventId: string; attempt: number };

/** Raw orders read here always name the event, which belongs to the caller or the worker's run. */
@Injectable()
export class RefundRunsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(organizationId: string, eventId: string) {
    return this.prisma.refundRun.findFirst({ where: { organizationId, eventId } });
  }

  running() {
    return this.prisma.refundRun.findMany({ where: { status: 'RUNNING' } });
  }

  private owed(eventId: string): Prisma.OrderWhereInput {
    return { eventId, status: { in: [...LIVE] }, ...REACHABLE };
  }

  /** Nothing this attempt has tried, and nothing already on its way. */
  next(run: NextArgs, take: number) {
    return this.prisma.order.findMany({
      where: {
        ...this.owed(run.eventId),
        refunds: {
          none: {
            OR: [{ runId: run.id, runAttempt: run.attempt }, { status: 'PENDING' }],
          },
        },
      },
      orderBy: { id: 'asc' },
      take,
    });
  }

  async isDone(run: IsDoneArgs): Promise<boolean> {
    const [left, pending] = await Promise.all([
      this.next(run, 1),
      this.prisma.refund.count({ where: { eventId: run.eventId, status: 'PENDING' } }),
    ]);

    return left.length === 0 && pending === 0;
  }

  async finish(id: string, now: Date): Promise<void> {
    await this.prisma.refundRun.updateMany({
      where: { id, status: 'RUNNING' },
      data: { status: 'FINISHED', finishedAt: now },
    });
  }

  async remaining(eventId: string) {
    const { _count, _sum } = await this.prisma.order.aggregate({
      where: this.owed(eventId),
      _count: { _all: true },
      _sum: { totalMinor: true, refundedMinor: true },
    });

    return {
      orders: _count._all,
      amountMinor: (_sum.totalMinor ?? 0) - (_sum.refundedMinor ?? 0),
    };
  }

  /**
   * Money still owed on an organisation's cancelled events, by event. Only payments through a
   * provider count, because those are what Refund everyone can return.
   *
   * This reads through the raw client, so it carries the caller's event scope itself: an event
   * manager is told about their own events only, as every other read tells them.
   */
  async owedOnCancelledEvents({ organizationId, eventScope, limit }: OwedOnCancelledArgs) {
    const rows = await this.prisma.order.groupBy({
      by: ['eventId'],
      where: {
        organizationId,
        ...(eventScope && { eventId: { in: [...eventScope] } }),
        status: { in: [...LIVE] },
        paymentReference: { not: null },
        event: { status: 'CANCELLED' },
      },
      _count: { _all: true },
      _sum: { totalMinor: true, refundedMinor: true },
      orderBy: { eventId: 'asc' },
      take: limit,
    });

    return rows
      .map(({ eventId, _count, _sum }) => ({
        eventId,
        orders: _count._all,
        amountMinor: (_sum.totalMinor ?? 0) - (_sum.refundedMinor ?? 0),
      }))
      .filter(({ amountMinor }) => amountMinor > 0);
  }

  /** Only orders paid through a provider, which is what the team is told about. */
  async owedPayments(eventId: string) {
    const { _count, _sum } = await this.prisma.order.aggregate({
      where: { eventId, status: { in: [...LIVE] }, paymentReference: { not: null } },
      _count: { _all: true },
      _sum: { totalMinor: true, refundedMinor: true },
    });

    return {
      orders: _count._all,
      amountMinor: (_sum.totalMinor ?? 0) - (_sum.refundedMinor ?? 0),
    };
  }

  manualOrders(eventId: string) {
    return this.prisma.order.count({
      where: {
        eventId,
        status: { in: [...LIVE] },
        paymentReference: null,
        totalMinor: { gt: 0 },
      },
    });
  }

  refunds(runId: string) {
    return this.prisma.refund.findMany({
      where: { runId },
      include: {
        order: { select: { id: true, code: true, firstName: true, lastName: true, status: true } },
      },
      orderBy: { id: 'desc' },
    });
  }

  /** Every order on the event, for the report. */
  orders(eventId: string) {
    return this.prisma.order.findMany({
      where: { eventId },
      orderBy: { code: 'asc' },
      take: REPORT_LIMIT,
    });
  }
}
