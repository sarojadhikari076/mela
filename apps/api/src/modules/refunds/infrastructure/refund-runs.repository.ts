import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { REFUNDING_PROVIDERS } from '../../payments/index.js';

const LIVE = ['PAID', 'PARTIALLY_REFUNDED'] as const;
const REPORT_LIMIT = 50_000;

/** Paid through a provider Mela can refund through (decision 436). */
const REFUNDABLE: Prisma.OrderWhereInput = { paymentProvider: { in: [...REFUNDING_PROVIDERS] } };

/**
 * Refundable, or free. Paid any other way, no job can return it, and a person sorts it out. A guest
 * is free too, and stays with the guest list, which can't be cancelled from here: counted, the run
 * would try it on every pass and never finish.
 */
const REACHABLE: Prisma.OrderWhereInput = {
  OR: [REFUNDABLE, { totalMinor: 0, kind: { not: 'GUEST' } }],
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantPrisma: TenantPrismaService,
  ) {}

  /** An organiser's own run, through the tenant client (decision 1066). */
  find(eventId: string) {
    return this.tenantPrisma.client.refundRun.findFirst({ where: { eventId } });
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
   * Money still owed on an organisation's cancelled events, by event. Only payments a run can
   * refund count, because those are what Refund everyone can return.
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
        ...REFUNDABLE,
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

  /**
   * Any order on the event still holding buyers' money, however it was paid: cash given back by
   * hand counts as much as a card. A free order and a guest owe nothing.
   */
  async owesBuyers(eventId: string): Promise<boolean> {
    const { _sum } = await this.prisma.order.aggregate({
      where: { eventId, status: { in: [...LIVE] } },
      _sum: { totalMinor: true, refundedMinor: true },
    });

    return (_sum.totalMinor ?? 0) - (_sum.refundedMinor ?? 0) > 0;
  }

  /** Only orders a run can refund, which is what the team is told about. */
  async owedPayments(eventId: string) {
    const { _count, _sum } = await this.prisma.order.aggregate({
      where: { eventId, status: { in: [...LIVE] }, ...REFUNDABLE },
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
        // Null is spelled out, because SQL's NOT IN leaves a null provider out.
        OR: [{ paymentProvider: null }, { paymentProvider: { notIn: [...REFUNDING_PROVIDERS] } }],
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
