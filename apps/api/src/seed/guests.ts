import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '@ticketpulse/db';
import { PRICING_VERSION } from '@ticketpulse/pricing';

import { DAY_MS, seededCode } from './orders.js';

const SEEDED_GUEST_FILE = 'moonlight-press.csv';

const SEEDED_GUESTS = [
  {
    firstName: 'Ella',
    lastName: 'Marsh',
    email: '',
    quantity: 2,
    note: 'Bassist, +1',
    file: false,
  },
  {
    firstName: 'Dev',
    lastName: 'Okoro',
    email: 'dev.okoro@example.com',
    quantity: 1,
    note: 'Sound engineer',
    file: false,
  },
  {
    firstName: 'Ruth',
    lastName: 'Adeyemi',
    email: 'ruth@bathlive.example.com',
    quantity: 2,
    note: 'Bath Live review, +1 photographer',
    file: true,
  },
  {
    firstName: 'Tom',
    lastName: 'Fenwick',
    email: 'tom.fenwick@example.com',
    quantity: 1,
    note: 'Jazz FM',
    file: true,
  },
  {
    firstName: 'Priya',
    lastName: 'Shah',
    email: '',
    quantity: 1,
    note: 'Venue manager',
    file: true,
  },
];

/**
 * Moonlight's guest list: two added by hand and three from a press upload. Riverside has none,
 * because its seeded sold figure is what the owner's checklist and browser tests read. Each guest
 * takes places, as a real one does.
 */
export async function seedGuests(prisma: PrismaClient, organizationId: string) {
  const event = await prisma.event.findUniqueOrThrow({ where: { slug: 'moonlight-jazz-night' } });

  if ((await prisma.order.count({ where: { eventId: event.id, kind: 'GUEST' } })) > 0) {
    return;
  }

  const ticket = await prisma.ticketType.findFirstOrThrow({
    where: { eventId: event.id, name: 'Standard' },
    include: { pools: true },
  });
  const poolIds = ticket.pools.map(({ poolId }) => poolId);
  const addedAt = new Date(Date.now() - 3 * DAY_MS);
  const upload = await prisma.guestImport.create({
    data: {
      organizationId,
      eventId: event.id,
      clientKey: randomUUID(),
      fileName: SEEDED_GUEST_FILE,
      guests: SEEDED_GUESTS.filter(({ file }) => file).length,
      tickets: SEEDED_GUESTS.filter(({ file }) => file).reduce(
        (sum, { quantity }) => sum + quantity,
        0,
      ),
      skipped: 1,
      sendEmail: false,
      actorName: 'Admin',
      createdAt: addedAt,
    },
  });

  for (const [index, { file, note, quantity, ...guest }] of SEEDED_GUESTS.entries()) {
    const orderId = randomUUID();
    const itemId = randomUUID();

    await prisma.order.create({
      data: {
        id: orderId,
        kind: 'GUEST',
        organizationId,
        eventId: event.id,
        code: `TP-${seededCode(900 + index, 6, 3)}`,
        ...guest,
        guestNote: note,
        guestImportId: file ? upload.id : null,
        sendEmail: false,
        subtotalMinor: 0,
        discountMinor: 0,
        buyerFeeMinor: 0,
        vatMinor: 0,
        totalMinor: 0,
        platformFeeMinor: 0,
        currency: 'GBP',
        feeMode: event.feeMode,
        vatRateBp: 0,
        pricingVersion: PRICING_VERSION,
        paidAt: addedAt,
        createdAt: addedAt,
        items: {
          create: {
            id: itemId,
            ticketTypeId: ticket.id,
            nameSnapshot: ticket.name,
            itemType: ticket.itemType,
            poolIds,
            unitPriceMinor: 0,
            quantity,
            discountMinor: 0,
            buyerFeeMinor: 0,
            vatRateBp: 0,
          },
        },
        // A timeline row's organization comes from the order it hangs off: the composite foreign
        // key makes `organizationId` part of that relation, so Prisma sets it and rejects it here.
        timeline: {
          create: [
            {
              type: 'GUEST_ADDED',
              actorName: 'Admin',
              data: { quantity: String(quantity) },
              occurredAt: addedAt,
            },
            {
              type: 'TICKETS_ISSUED',
              actorName: 'TicketPulse',
              data: { count: String(quantity) },
              occurredAt: addedAt,
            },
          ],
        },
      },
    });
    await prisma.issuedTicket.createMany({
      data: Array.from({ length: quantity }, (_, position) => ({
        organizationId,
        eventId: event.id,
        orderId,
        orderItemId: itemId,
        position,
        name: ticket.name,
        manualCode: seededCode(9_000 + index * 10 + position, 8, 3),
        keyId: 'k1',
      })),
    });

    for (const poolId of poolIds) {
      await prisma.inventoryPool.update({
        where: { id: poolId },
        data: { sold: { increment: quantity } },
      });
    }
  }
}
