import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '@mela/db';

const RUPEE_ORGANISER_SLUG = 'dhun-live';

/**
 * Decision 465: a buyer on Dhun Nights asked for their eSewa payment back, and it waits for Mela's
 * staff to send it from eSewa's portal, so the console's Refunds to send has one, and the order's
 * drawer says who sends it. Safe to repeat: once any refund is sent by hand, nothing is added.
 */
export async function seedRefundsByHand(prisma: PrismaClient) {
  const organization = await prisma.organization.findUnique({
    where: { slug: RUPEE_ORGANISER_SLUG },
  });

  if (!organization || (await prisma.refund.count({ where: { byHand: true } })) > 0) {
    return;
  }

  const order = await prisma.order.findFirst({
    where: {
      organizationId: organization.id,
      kind: 'SALE',
      status: 'PAID',
      paymentProvider: 'ESEWA',
      refunds: { none: {} },
    },
    orderBy: { code: 'desc' },
    include: { tickets: { select: { id: true } } },
  });

  if (!order) {
    return;
  }

  await prisma.refund.create({
    data: {
      organizationId: organization.id,
      eventId: order.eventId,
      orderId: order.id,
      clientKey: randomUUID(),
      kind: 'FULL',
      reason: 'REQUESTED_BY_CUSTOMER',
      amountMinor: order.totalMinor,
      currency: order.currency,
      includeFees: true,
      returnToSale: true,
      ticketIds: order.tickets.map(({ id }) => id),
      actorName: 'Pemba Lama',
      byHand: true,
      // Asked for five days ago, so it is two days from due.
      createdAt: new Date(Date.now() - 5 * 24 * 3_600_000),
    },
  });
}
