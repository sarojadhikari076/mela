import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '@mela/db';
import { calculatePrice, feeScheduleFor } from '@mela/pricing';

import { seededCode } from './orders.js';
import { recordedSchedule } from './shared.js';
import { seedUser } from './users.js';

const KATHMANDU_SLUG = 'dhun-nights-kathmandu-2027';
const ORGANISER_SLUG = 'dhun-live';
const ADMIN_EMAIL = 'admin@mela.com';
/** An outlet: a café that sells Dhun Live's tickets over its counter (decision 457). */
const SELLER = { name: 'Sanu Café', email: 'seller@mela.com' };
const SET_ASIDE = 20;
/** Far from the indexes `seedOrders` uses, so door codes never clash on the event. */
const CODE_INDEX = 9_000;

type SeedSale = {
  ticketName: string;
  quantity: number;
  payment: 'CASH' | 'QR' | 'CARD';
  soldById: string;
  actorName: string;
  allocationId: string | null;
  buyer: { firstName: string; lastName: string };
  hoursAgo: number;
};

/**
 * The box office on the Kathmandu event (doc 07, decisions 456 to 458): `seller@mela.com`, a café
 * with twenty General entry set aside, has sold three of them, in cash and by QR; `admin@` sold two
 * Front of stage at the gate by card. Every one is priced as online, with Mela's fee owed.
 *
 * Runs on its own, after `seedKathmandu`, and writes nothing once the event has a box office order.
 */
export async function seedBoxOffice(prisma: PrismaClient, password: string) {
  const [organization, event, admin] = await Promise.all([
    prisma.organization.findUnique({ where: { slug: ORGANISER_SLUG } }),
    prisma.event.findUnique({ where: { slug: KATHMANDU_SLUG } }),
    prisma.user.findUnique({ where: { email: ADMIN_EMAIL } }),
  ]);

  if (
    !organization ||
    !event ||
    !admin ||
    (await prisma.order.count({ where: { eventId: event.id, kind: 'BOX_OFFICE' } })) > 0
  ) {
    return;
  }

  const organizationId = organization.id;
  const sellerId = await seedUser(prisma, SELLER, password);

  await prisma.member.upsert({
    where: { organizationId_userId: { organizationId, userId: sellerId } },
    update: { role: 'seller' },
    create: { organizationId, userId: sellerId, role: 'seller' },
  });
  await prisma.eventStaff.upsert({
    where: { eventId_userId: { eventId: event.id, userId: sellerId } },
    update: {},
    create: { organizationId, eventId: event.id, userId: sellerId, assignedByName: 'Pemba Lama' },
  });

  const general = await ticketNamed(prisma, event.id, 'General entry');
  const allocation = await prisma.allocation.create({
    data: {
      organizationId,
      eventId: event.id,
      ticketTypeId: general.id,
      userId: sellerId,
      quantity: SET_ASIDE,
    },
  });

  // Set aside first, as `AllocationsService` does, and then sold from, below.
  await movePlaces(prisma, general.poolIds, { allocated: SET_ASIDE });

  const sales: SeedSale[] = [
    {
      ticketName: 'General entry',
      quantity: 2,
      payment: 'CASH',
      soldById: sellerId,
      actorName: SELLER.name,
      allocationId: allocation.id,
      buyer: { firstName: 'Kiran', lastName: 'Thapa' },
      hoursAgo: 30,
    },
    {
      ticketName: 'General entry',
      quantity: 1,
      payment: 'QR',
      soldById: sellerId,
      actorName: SELLER.name,
      allocationId: allocation.id,
      buyer: { firstName: '', lastName: '' },
      hoursAgo: 6,
    },
    {
      ticketName: 'Front of stage',
      quantity: 2,
      payment: 'CARD',
      soldById: admin.id,
      actorName: admin.name,
      allocationId: null,
      buyer: { firstName: 'Anjali', lastName: 'Rai' },
      hoursAgo: 2,
    },
  ];

  for (const [index, sale] of sales.entries()) {
    await seedSale(prisma, { organizationId, event, sale, index });
  }
}

type TicketRow = {
  id: string;
  name: string;
  itemType: string;
  priceMinor: number;
  poolIds: string[];
};

async function ticketNamed(
  prisma: PrismaClient,
  eventId: string,
  name: string,
): Promise<TicketRow> {
  const ticket = await prisma.ticketType.findFirstOrThrow({
    where: { eventId, name },
    include: { pools: true },
  });

  return { ...ticket, poolIds: ticket.pools.map(({ poolId }) => poolId) };
}

type PlaceChange = { allocated?: number; sold?: number };

/** What `HoldsService` does to a pool, with the same columns, so the seed keeps its CHECK. */
async function movePlaces(prisma: PrismaClient, poolIds: readonly string[], change: PlaceChange) {
  for (const id of poolIds) {
    await prisma.inventoryPool.update({
      where: { id },
      data: {
        ...(change.allocated !== undefined && { allocated: { increment: change.allocated } }),
        ...(change.sold !== undefined && { sold: { increment: change.sold } }),
      },
    });
  }
}

type SeedSaleArgs = {
  organizationId: string;
  event: { id: string; currency: string; feeMode: 'ABSORB' | 'PASS_ON' };
  sale: SeedSale;
  index: number;
};

async function seedSale(
  prisma: PrismaClient,
  { organizationId, event, sale, index }: SeedSaleArgs,
) {
  const ticket = await ticketNamed(prisma, event.id, sale.ticketName);
  const price = calculatePrice({
    lines: [{ unitPriceMinor: ticket.priceMinor, quantity: sale.quantity }],
    currency: event.currency,
    feeMode: event.feeMode,
    feeSchedule: feeScheduleFor(event.currency),
    vatRateBp: 0,
  });
  const orderId = randomUUID();
  const itemId = randomUUID();
  const paidAt = new Date(Date.now() - sale.hoursAgo * 3_600_000);

  await movePlaces(prisma, ticket.poolIds, {
    sold: sale.quantity,
    ...(sale.allocationId && { allocated: -sale.quantity }),
  });

  if (sale.allocationId) {
    await prisma.allocation.update({
      where: { id: sale.allocationId },
      data: { sold: { increment: sale.quantity } },
    });
  }

  await prisma.order.create({
    data: {
      id: orderId,
      kind: 'BOX_OFFICE',
      organizationId,
      eventId: event.id,
      code: `ML-${seededCode(CODE_INDEX + index, 6, 3)}`,
      ...sale.buyer,
      // Bought at a counter with nothing sent, as `BoxOfficeSales` writes a sale with no email.
      email: '',
      sendEmail: false,
      subtotalMinor: price.subtotalMinor,
      discountMinor: 0,
      buyerFeeMinor: price.buyerFeeMinor,
      vatMinor: price.vatMinor,
      totalMinor: price.totalMinor,
      platformFeeMinor: price.platformFeeMinor,
      currency: event.currency,
      feeMode: event.feeMode,
      vatRateBp: 0,
      pricingVersion: price.pricingVersion,
      ...recordedSchedule(event.currency),
      language: 'ne',
      paidAt,
      boxOfficeKey: randomUUID(),
      soldById: sale.soldById,
      doorPayment: sale.payment,
      allocationId: sale.allocationId,
      items: {
        create: {
          id: itemId,
          ticketTypeId: ticket.id,
          nameSnapshot: ticket.name,
          itemType: ticket.itemType,
          poolIds: ticket.poolIds,
          unitPriceMinor: ticket.priceMinor,
          quantity: sale.quantity,
          discountMinor: 0,
          buyerFeeMinor: price.buyerFeeMinor,
          vatRateBp: 0,
        },
      },
    },
  });
  await prisma.issuedTicket.createMany({
    data: Array.from({ length: sale.quantity }, (_, position) => ({
      organizationId,
      eventId: event.id,
      orderId,
      orderItemId: itemId,
      position,
      name: ticket.name,
      manualCode: seededCode((CODE_INDEX + index) * 10 + position, 8, 3),
      keyId: 'k1',
    })),
  });
  await prisma.orderEvent.create({
    data: {
      organizationId,
      orderId,
      type: 'SOLD_AT_BOX_OFFICE',
      actorName: sale.actorName,
      data: { payment: sale.payment, totalMinor: String(price.totalMinor) },
      occurredAt: paidAt,
    },
  });
}
