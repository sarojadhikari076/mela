import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '@mela/db';
import { calculatePrice, feeScheduleFor } from '@mela/pricing';

import type { SeedEvent } from './event-data.js';
import { recordedSchedule, SEEDED_STRIPE_ACCOUNT, SEEDED_VAT } from './shared.js';

const FIRST_NAMES = ['Ada', 'Grace', 'Alan', 'Mary', 'Tom', 'Priya', 'Noor', 'Liam', 'Zoe', 'Sam'];

const LAST_NAMES = ['Byron', 'Hopper', 'Turing', 'Seacole', 'Khan', 'Patel', 'Evans', 'Okafor'];

const SEEDED_ORDER_DAYS = 84;

const GOLDEN_RATIO = 0.618_034;

export const DAY_MS = 86_400_000;

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function seededCode(index: number, length: number, salt: number): string {
  let value = index * 7_919 + salt * 104_729 + 1_000_003;
  let code = '';

  for (let position = 0; position < length; position += 1) {
    code += CODE_LETTERS.charAt(value % CODE_LETTERS.length);
    value = Math.floor(value / CODE_LETTERS.length) + 97 * (position + 1);
  }

  return code;
}

/**
 * How a real on-sale looks: a burst at launch, a steady middle, then a run-up to now. Worked out
 * from the order's position, with the golden ratio scattering orders through the curve.
 */
function seededPaidAt(index: number, now: number): Date {
  const share = (index * GOLDEN_RATIO) % 1;
  const lastSpell = (share - 0.75) / 0.25;
  const daysAgo =
    share < 0.3
      ? SEEDED_ORDER_DAYS - 5 * (share / 0.3) ** 2
      : share < 0.75
        ? SEEDED_ORDER_DAYS - 5 - ((share - 0.3) / 0.45) * (SEEDED_ORDER_DAYS - 19)
        : 14 * (1 - lastSpell) ** 1.5;

  return new Date(now - daysAgo * DAY_MS - ((index * 37) % 720) * 60_000);
}

/**
 * How a seeded event's orders were paid: the VAT rate, and the account the money went to, which also
 * marks an order as the seed's rather than a test run's. Riverside's are its seeded Stripe account's.
 */
export type SeedSale = {
  vatRateBp: number;
  paymentAccountId: string | null;
  /** For an event that is over: its orders are dated as if the sale ended then, not now. */
  paidBefore?: string;
};

const RIVERSIDE_SALE: SeedSale = {
  vatRateBp: SEEDED_VAT.vatRateBp,
  paymentAccountId: SEEDED_STRIPE_ACCOUNT,
};

/** Keeps the seeded charts about now, however old the local database is. */
async function refreshSeededOrderDates(
  prisma: PrismaClient,
  eventId: string,
  { paymentAccountId }: SeedSale,
  now: number,
) {
  const orders = await prisma.order.findMany({
    where: { eventId, paymentAccountId },
    orderBy: { code: 'asc' },
    select: { id: true },
  });
  const dates = orders.map((_, index) => seededPaidAt(index, now).toISOString());

  await prisma.$executeRaw`
    UPDATE "order" AS o
    SET paid_at = moved.paid_at::timestamptz, email_sent_at = moved.paid_at::timestamptz
    FROM unnest(${orders.map(({ id }) => id)}::uuid[], ${dates}::text[]) AS moved(id, paid_at)
    WHERE o.id = moved.id`;
}

/**
 * Orders that add up to each event's hand-set sold count, so the overview and the order list agree.
 * Only once, and a test run's free orders don't count as this having happened.
 */
const SEEDED_ANSWERED_ORDERS = 12;

const SEEDED_SOURCES = ['Friends', 'Social media', 'Came last year'];

/**
 * The orders behind an event's hand-set sold figure. They are written straight to the tables rather
 * than bought through checkout, which is why the two can drift: `pool.sold` comes from the seed's
 * event data (`riverside-festival.ts` for Riverside), and an order cancelled afterwards decrements it while this function sees orders
 * already there and leaves them alone. That is the whole of Riverside's 1,239 against a seeded
 * 1,240. Seeding through the real services instead is Phase 5 work, and it would mean a Stripe test
 * account in the seed (doc 18's open question 4).
 */
export async function seedOrders(
  prisma: PrismaClient,
  organizationId: string,
  seed: SeedEvent,
  sale: SeedSale = RIVERSIDE_SALE,
) {
  const [firstPool] = seed.pools;
  const event = await prisma.event.findUniqueOrThrow({ where: { slug: seed.slug } });
  const hasOrders =
    (await prisma.order.count({
      where: { eventId: event.id, paymentAccountId: sale.paymentAccountId },
    })) > 0;

  const now = sale.paidBefore === undefined ? Date.now() : Date.parse(sale.paidBefore);

  if (hasOrders) {
    await refreshSeededOrderDates(prisma, event.id, sale, now);
    return;
  }

  if (event.status !== 'PUBLISHED' || !firstPool?.sold) {
    return;
  }

  const names = seed.tickets
    .filter(({ pools = [], kind }) => pools.includes(firstPool.name) && kind === 'PAID')
    .map(({ name }) => name);
  const tickets = await prisma.ticketType.findMany({
    where: { eventId: event.id, name: { in: names }, saleMode: 'STANDALONE' },
    include: { pools: true },
  });
  let left = firstPool.sold;

  for (let index = 0; left > 0 && tickets.length > 0; index += 1) {
    const ticket = tickets[index % tickets.length];

    if (!ticket) {
      break;
    }

    const quantity = Math.min(left, (index % 4) + 1);
    const orderId = randomUUID();
    const itemId = randomUUID();
    const price = calculatePrice({
      lines: [{ unitPriceMinor: ticket.priceMinor, quantity }],
      currency: event.currency,
      feeMode: event.feeMode,
      feeSchedule: feeScheduleFor(event.currency),
      vatRateBp: sale.vatRateBp,
    });
    const firstName = FIRST_NAMES[index % FIRST_NAMES.length] ?? 'Ada';
    const lastName = LAST_NAMES[index % LAST_NAMES.length] ?? 'Byron';
    const paidAt = seededPaidAt(index, now);
    const salt = seed.slug.length;

    left -= quantity;
    await prisma.order.create({
      data: {
        id: orderId,
        organizationId,
        eventId: event.id,
        checkoutId: randomUUID(),
        code: `ML-${seededCode(index, 6, salt)}`,
        firstName,
        lastName,
        email: `${firstName}.${lastName}.${String(index)}@example.com`.toLowerCase(),
        subtotalMinor: price.subtotalMinor,
        discountMinor: price.discountMinor,
        buyerFeeMinor: price.buyerFeeMinor,
        vatMinor: price.vatMinor,
        totalMinor: price.totalMinor,
        platformFeeMinor: price.platformFeeMinor,
        currency: event.currency,
        feeMode: event.feeMode,
        vatRateBp: sale.vatRateBp,
        pricingVersion: price.pricingVersion,
        ...recordedSchedule(event.currency),
        paymentAccountId: sale.paymentAccountId,
        paidAt,
        emailSentAt: paidAt,
        items: {
          create: {
            id: itemId,
            ticketTypeId: ticket.id,
            nameSnapshot: ticket.name,
            itemType: ticket.itemType,
            poolIds: ticket.pools.map(({ poolId }) => poolId),
            unitPriceMinor: ticket.priceMinor,
            quantity,
            discountMinor: 0,
            buyerFeeMinor: price.buyerFeeMinor,
            vatRateBp: sale.vatRateBp,
          },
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
        manualCode: seededCode(index * 10 + position, 8, salt),
        keyId: 'k1',
      })),
    });
    await prisma.orderEvent.createMany({
      data: [
        {
          organizationId,
          orderId,
          type: 'ORDER_PLACED',
          actorName: `${firstName} ${lastName}`,
          data: { totalMinor: String(price.totalMinor) },
          occurredAt: paidAt,
        },
        {
          organizationId,
          orderId,
          type: 'TICKETS_ISSUED',
          actorName: 'Mela',
          data: { count: String(quantity) },
          occurredAt: paidAt,
        },
        {
          organizationId,
          orderId,
          type: 'TICKETS_EMAILED',
          actorName: 'Mela',
          data: { to: `${firstName}.${lastName}.${String(index)}@example.com`.toLowerCase() },
          occurredAt: paidAt,
        },
      ],
    });
  }
}

/** Runs on its own, so a database seeded before answers existed gets some too. */
export async function seedOrderAnswers(prisma: PrismaClient, organizationId: string, slug: string) {
  const { id: eventId } = await prisma.event.findUniqueOrThrow({ where: { slug } });

  if ((await prisma.orderAnswer.count({ where: { eventId } })) > 0) {
    return;
  }

  const orders = await prisma.order.findMany({
    where: { eventId, paymentAccountId: SEEDED_STRIPE_ACCOUNT },
    include: { items: true },
    orderBy: { code: 'asc' },
    take: SEEDED_ANSWERED_ORDERS,
  });

  await prisma.orderAnswer.createMany({
    data: orders.flatMap(({ id: orderId, items }, index) => {
      const shared = { organizationId, eventId, orderId };
      const source = SEEDED_SOURCES[index % SEEDED_SOURCES.length] ?? 'Friends';

      return [
        { ...shared, question: 'How did you hear about us?', answer: source },
        ...(index % 3 === 0
          ? [
              {
                ...shared,
                orderItemId: items[0]?.id ?? null,
                question: 'Access requirements',
                answer: 'Step-free route, Hearing loop',
                isSensitive: true,
              },
            ]
          : []),
      ];
    }),
  });
}

/** Runs on its own, so a database seeded before attendee details gets some too. */
export async function seedAttendees(prisma: PrismaClient, slug: string) {
  const { id: eventId } = await prisma.event.findUniqueOrThrow({ where: { slug } });

  if ((await prisma.issuedTicket.count({ where: { eventId, attendeeName: { not: '' } } })) > 0) {
    return;
  }

  const guests = ['Grace Hopper', 'Katherine Johnson', 'Mary Jackson'];
  const tickets = await prisma.issuedTicket.findMany({
    where: { eventId, position: 1 },
    orderBy: { id: 'asc' },
    take: guests.length,
  });

  for (const [index, { id }] of tickets.entries()) {
    const name = guests[index] ?? 'Guest';

    await prisma.issuedTicket.update({
      where: { id },
      data: {
        attendeeName: name,
        attendeeEmail: `${name.replace(' ', '.')}@example.com`.toLowerCase(),
      },
    });
  }
}
