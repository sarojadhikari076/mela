import type { LookupContact, OrderStatus } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/** An order as a push about it needs it: what it opens, and the contacts that reach it. */
export type PushedOrder = { id: string; code: string; contacts: LookupContact[] };

/** Orders read a page at a time, so an event of thousands is pushed in steps. */
export const ORDERS_PER_PAGE = 500;

const ORDER_FIELDS = {
  id: true,
  code: true,
  email: true,
  phone: true,
  phoneVerifiedAt: true,
} as const;

type OrderRow = {
  id: string;
  code: string;
  email: string;
  phone: string;
  phoneVerifiedAt: Date | null;
};

/**
 * The contacts an account reaches an order through, as `/v1/account/orders` reads them: its
 * address, and its mobile once proved with a code (decision 455). A number merely typed is none.
 */
function pushedOrder({ id, code, email, phone, phoneVerifiedAt }: OrderRow): PushedOrder {
  return {
    id,
    code,
    contacts: [
      ...(email === '' ? [] : [{ email }]),
      ...(phone !== '' && phoneVerifiedAt !== null ? [{ phone }] : []),
    ],
  };
}

/**
 * What Mela's pushes read when they are sent (decision 1050). A person is not a tenant, so these
 * read across organisations with the raw client, as every buyer's read does, and only by the ids
 * the outbox named: nothing here can be steered by a caller.
 */
@Injectable()
export class BuyerPushFacts {
  constructor(private readonly prisma: PrismaService) {}

  /** An order with tickets, and its event's name. */
  async order(orderId: string) {
    const row = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { ...ORDER_FIELDS, event: { select: { name: true } } },
    });

    return row && { order: pushedOrder(row), eventName: row.event.name };
  }

  eventName(eventId: string): Promise<{ name: string } | null> {
    return this.prisma.event.findUnique({ where: { id: eventId }, select: { name: true } });
  }

  /** A page of the event's orders in these states, after `after`, by id. */
  async eventOrders(
    eventId: string,
    statuses: readonly OrderStatus[],
    after: string | undefined,
  ): Promise<PushedOrder[]> {
    const rows = await this.prisma.order.findMany({
      where: {
        eventId,
        status: { in: [...statuses] },
        ...(after !== undefined && { id: { gt: after } }),
      },
      select: ORDER_FIELDS,
      orderBy: { id: 'asc' },
      take: ORDERS_PER_PAGE,
    });

    return rows.map(pushedOrder);
  }

  /** The booking's host's number, which is whom its family's pushes reach (doc 22). */
  async host(bookingId: string): Promise<{ phone: string } | null> {
    const row = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: { familyPhone: true },
    });

    return row?.familyPhone ? { phone: row.familyPhone } : null;
  }

  /**
   * A household still on its function's guest list, by its name, for its host's push; by the
   * function's id, which a palace's shares with its booking (decision 1121).
   */
  household(functionId: string, householdId: string) {
    return this.prisma.household.findFirst({
      where: { id: householdId, occasionId: functionId, removedAt: null },
      select: { name: true },
    });
  }

  /** A report a buyer made, with whoever follows it (decision 1049). */
  issue(issueId: string) {
    return this.prisma.issue.findUnique({
      where: { id: issueId },
      select: {
        reference: true,
        source: true,
        reporterUserId: true,
        reporterEmail: true,
        event: { select: { name: true } },
      },
    });
  }
}
