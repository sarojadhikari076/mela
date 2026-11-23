import { randomUUID } from 'node:crypto';

import type { PrismaService } from '#core/database/prisma.service.js';

type EventKeys = { organizationId: string; eventId: string };

type NewTicketType = { id?: string; name?: string };

/**
 * A ticket type on the event, made for a test's own orders: an order item's key refuses one that
 * isn't there (decision 1061). `id` lets a test keep a ticket's id it asserts on.
 */
export async function createTicketType(
  prisma: PrismaService,
  { organizationId, eventId }: EventKeys,
  { id, name = 'Weekend Pass' }: NewTicketType = {},
) {
  const scope = { organizationId, eventId };
  const { currency } = await prisma.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { currency: true },
  });
  const category =
    (await prisma.ticketCategory.findFirst({ where: scope, select: { id: true } })) ??
    (await prisma.ticketCategory.create({
      data: { name: 'Tickets', description: '', position: 0, ...scope },
      select: { id: true },
    }));
  const created = await prisma.ticketType.create({
    data: {
      ...(id === undefined ? {} : { id }),
      name,
      description: '',
      kind: 'PAID',
      priceMinor: 2500,
      currency,
      categoryId: category.id,
      position: 0,
      ...scope,
    },
    select: { id: true },
  });

  return created.id;
}

/** The event's first ticket type, or one made for the purpose. */
export async function ticketTypeFor(prisma: PrismaService, keys: EventKeys) {
  const existing = await prisma.ticketType.findFirst({ where: keys, select: { id: true } });

  return existing?.id ?? createTicketType(prisma, keys);
}

/**
 * Built with separate top-level writes rather than nested ones, because `organization_id` on an
 * answer and a ticket is managed by their composite relations (doc 20).
 */
export async function addBuyerOrder(
  prisma: PrismaService,
  { organizationId, eventId }: EventKeys,
  email: string,
) {
  const order = await prisma.order.create({
    data: {
      organizationId,
      eventId,
      checkoutId: randomUUID(),
      code: `ML-${randomUUID().slice(0, 6).toUpperCase()}`,
      status: 'PAID',
      firstName: 'Ada',
      lastName: 'Byron',
      email,
      phone: '07700 900123',
      subtotalMinor: 2500,
      discountMinor: 0,
      buyerFeeMinor: 0,
      vatMinor: 0,
      totalMinor: 2500,
      platformFeeMinor: 0,
      currency: 'GBP',
      feeMode: 'PASS_ON',
      vatRateBp: 0,
      pricingVersion: 1,
      paidAt: new Date(),
    },
  });

  const item = await prisma.orderItem.create({
    data: {
      organizationId,
      eventId,
      orderId: order.id,
      ticketTypeId: await ticketTypeFor(prisma, { organizationId, eventId }),
      nameSnapshot: 'Weekend Pass',
      itemType: 'ADMISSION',
      unitPriceMinor: 2500,
      quantity: 1,
      discountMinor: 0,
      buyerFeeMinor: 0,
      vatRateBp: 0,
      attendees: [{ 'Full name': 'Ada Byron' }],
    },
  });

  await prisma.orderAnswer.create({
    data: {
      organizationId,
      eventId,
      orderId: order.id,
      orderItemId: item.id,
      question: 'Any access requirements?',
      answer: 'Step-free access please',
      isSensitive: true,
    },
  });

  await prisma.issuedTicket.create({
    data: {
      organizationId,
      eventId,
      orderId: order.id,
      orderItemId: item.id,
      position: 0,
      name: 'Weekend Pass',
      manualCode: randomUUID().slice(0, 8).toUpperCase(),
      keyId: 'test',
      attendeeName: 'Ada Byron',
      attendeeEmail: email,
    },
  });

  return order;
}

export async function addBuyerReport(
  prisma: PrismaService,
  { organizationId, eventId }: EventKeys,
  email: string,
) {
  const issue = await prisma.issue.create({
    data: {
      organizationId,
      eventId,
      reference: `LF-${randomUUID().slice(0, 6).toUpperCase()}`,
      kind: 'LOST_ITEM',
      source: 'PUBLIC',
      summary: 'Lost a blue coat',
      details: 'Left it near the bar',
      reporterName: 'Ada Byron',
      reporterEmail: email,
      reporterPhone: '07700 900123',
    },
  });

  await prisma.issueMessage.createMany({
    data: [
      {
        organizationId,
        eventId,
        issueId: issue.id,
        authorType: 'REPORTER',
        authorName: 'Ada Byron',
        body: 'It has a train ticket in the pocket',
      },
      {
        organizationId,
        eventId,
        issueId: issue.id,
        authorType: 'STAFF',
        authorName: 'Morgan Manager',
        body: 'Probably the one in the office, do not promise yet',
        isInternal: true,
      },
    ],
  });

  return issue;
}
