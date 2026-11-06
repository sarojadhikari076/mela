import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/**
 * A person is not a tenant, so these reads cross organisations on purpose and use the raw client,
 * as `OrdersRepository.listForBuyer` does. Every one is keyed on an address the caller has already
 * proved with an emailed code.
 */
@Injectable()
export class BuyerDataRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Orders the address bought, with everything hanging off them that holds a person's words. */
  ordersFor(email: string) {
    return this.prisma.order.findMany({
      where: { email },
      select: {
        code: true,
        status: true,
        paidAt: true,
        currency: true,
        totalMinor: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        event: { select: { name: true, organization: { select: { name: true } } } },
        items: {
          select: { nameSnapshot: true, quantity: true, unitPriceMinor: true, attendees: true },
          orderBy: { nameSnapshot: 'asc' },
        },
        answers: {
          select: { question: true, answer: true, isSensitive: true },
          orderBy: { createdAt: 'asc' },
        },
        tickets: {
          select: { name: true, attendeeName: true, attendeeEmail: true, status: true },
          orderBy: { position: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Reports the address raised. Internal messages are left out: an organiser's private notes are
   * the organiser's, and the reporter was never shown them (doc 09).
   */
  reportsFor(email: string) {
    return this.prisma.issue.findMany({
      where: { reporterEmail: email },
      select: {
        reference: true,
        kind: true,
        status: true,
        createdAt: true,
        summary: true,
        details: true,
        item: true,
        location: true,
        happenedWhen: true,
        reporterName: true,
        reporterEmail: true,
        reporterPhone: true,
        event: { select: { name: true } },
        messages: {
          where: { isInternal: false },
          select: { authorName: true, body: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Whether the address is known at all. Checked before a code is emailed, so this cannot be used
   * to fill a stranger's inbox, and an unknown address is told nothing either way.
   */
  async isKnown(email: string): Promise<boolean> {
    const [orders, reports, account] = await Promise.all([
      this.prisma.order.findFirst({ where: { email }, select: { id: true } }),
      this.prisma.issue.findFirst({ where: { reporterEmail: email }, select: { id: true } }),
      this.prisma.user.findUnique({ where: { email }, select: { id: true } }),
    ]);

    return Boolean(orders ?? reports ?? account);
  }

  /** Most buyers have no account, so this is usually null. */
  accountFor(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: { name: true, createdAt: true },
    });
  }
}
