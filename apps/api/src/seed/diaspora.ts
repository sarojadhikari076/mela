import type { PrismaClient } from '@mela/db';
import { feeScheduleFor, PRICING_VERSION, quoteTicket } from '@mela/pricing';

import { DAY_MS } from './orders.js';
import { recordedSchedule, type Transaction } from './shared.js';
import { seedUser } from './users.js';

/**
 * A Nepali community organiser in Sydney, selling in Australian dollars: the second currency the
 * platform console and an organiser's reports have to keep apart (decision 431). The name and
 * buyers are invented. Like the other organisers in `platform.ts`, the event has no catalogue,
 * only the paid orders that make the console's totals real; its tickets are a snapshot on each
 * order, as every order keeps them.
 */
const ORGANISER = {
  owner: { name: 'Anish Gurung', email: 'anish@saptarangi.example' },
  organization: {
    name: 'Saptarangi Events',
    slug: 'saptarangi-events',
    brandColor: 'ORANGE',
    // So a new event here is in dollars too, and Stripe would open in Australia (decision 433).
    currency: 'AUD',
    country: 'AU',
    timeZone: 'Australia/Sydney',
  },
} as const;

const EVENT = {
  name: 'Dashain Sanjh Sydney',
  slug: 'dashain-sanjh-sydney-2027',
  currency: 'AUD',
  venueName: 'Marrickville Town Hall',
  venueAddress: '303 Marrickville Road',
  city: 'Sydney',
  timezone: 'Australia/Sydney',
  startsAt: '2027-10-09T07:00:00.000Z',
  endsAt: '2027-10-09T12:00:00.000Z',
} as const;

const TICKET = { name: 'General admission', priceMinor: 4500 };

/** Who bought, how many, and how many days ago, so the console's 30-day trend has a shape. */
const BUYERS = [
  { firstName: 'Sita', lastName: 'Rai', quantity: 2, daysAgo: 2 },
  { firstName: 'Bikash', lastName: 'Thapa', quantity: 4, daysAgo: 5 },
  { firstName: 'Pema', lastName: 'Sherpa', quantity: 1, daysAgo: 9 },
  { firstName: 'Nirmala', lastName: 'Karki', quantity: 3, daysAgo: 14 },
  { firstName: 'Rohan', lastName: 'Shrestha', quantity: 2, daysAgo: 21 },
  { firstName: 'Asha', lastName: 'Tamang', quantity: 2, daysAgo: 27 },
] as const;

/** Safe to repeat: nothing is written once the organisation exists. */
export async function seedDiaspora(prisma: PrismaClient, password: string) {
  const existing = await prisma.organization.findUnique({
    where: { slug: ORGANISER.organization.slug },
  });

  if (existing) {
    return;
  }

  const ownerId = await seedUser(prisma, ORGANISER.owner, password);
  const { buyerPaysMinor } = quoteTicket(
    TICKET.priceMinor,
    'PASS_ON',
    feeScheduleFor(EVENT.currency),
  );
  const feePerTicket = buyerPaysMinor - TICKET.priceMinor;

  await prisma.$transaction(async (transaction) => {
    const organization = await transaction.organization.create({
      data: {
        ...ORGANISER.organization,
        members: { create: { userId: ownerId, role: 'owner' } },
      },
    });
    const event = await transaction.event.create({
      data: {
        organizationId: organization.id,
        name: EVENT.name,
        slug: EVENT.slug,
        currency: EVENT.currency,
        description: `${EVENT.name}, at ${EVENT.venueName}.`,
        summary: `Dashain evening with music, food and family, at ${EVENT.venueName}.`,
        venueName: EVENT.venueName,
        venueAddress: EVENT.venueAddress,
        city: EVENT.city,
        timezone: EVENT.timezone,
        status: 'PUBLISHED',
        refundPolicy: 'NO_REFUNDS',
        // Asking to be listed, and not yet decided, like the other organisers' events.
        isListed: true,
        occurrences: {
          create: { startsAt: new Date(EVENT.startsAt), endsAt: new Date(EVENT.endsAt) },
        },
      },
    });

    const ticket = await seedTicket(transaction, {
      organizationId: organization.id,
      eventId: event.id,
    });

    for (const [index, buyer] of BUYERS.entries()) {
      const subtotalMinor = TICKET.priceMinor * buyer.quantity;
      const feeMinor = feePerTicket * buyer.quantity;
      const checkoutId = crypto.randomUUID();

      await transaction.order.create({
        data: {
          organizationId: organization.id,
          eventId: event.id,
          checkoutId,
          code: `ML-SYD${String(index + 1).padStart(3, '0')}`,
          firstName: buyer.firstName,
          lastName: buyer.lastName,
          email: `${buyer.firstName.toLowerCase()}.${buyer.lastName.toLowerCase()}@example.com`,
          subtotalMinor,
          discountMinor: 0,
          buyerFeeMinor: feeMinor,
          vatMinor: 0,
          totalMinor: subtotalMinor + feeMinor,
          platformFeeMinor: feeMinor,
          currency: EVENT.currency,
          feeMode: 'PASS_ON',
          vatRateBp: 0,
          pricingVersion: PRICING_VERSION,
          ...recordedSchedule(EVENT.currency),
          paymentProvider: 'STRIPE',
          paymentReference: `pi_seed_${checkoutId}`,
          paidAt: new Date(Date.now() - buyer.daysAgo * DAY_MS),
          items: {
            create: {
              ticketTypeId: ticket.id,
              nameSnapshot: TICKET.name,
              unitPriceMinor: TICKET.priceMinor,
              quantity: buyer.quantity,
              discountMinor: 0,
              buyerFeeMinor: feeMinor,
              vatRateBp: 0,
            },
          },
        },
      });
    }
  });
}

/**
 * A real ticket for the orders to name, with its sold places: the order item's key refuses one
 * that isn't there (decision 1061), which these orders once were.
 */
type EventScopeArgs = { organizationId: string; eventId: string };

async function seedTicket(transaction: Transaction, scope: EventScopeArgs) {
  const category = await transaction.ticketCategory.create({
    data: { name: 'Tickets', description: '', position: 0, ...scope },
  });
  const ticket = await transaction.ticketType.create({
    data: {
      name: TICKET.name,
      description: '',
      kind: 'PAID',
      priceMinor: TICKET.priceMinor,
      currency: EVENT.currency,
      categoryId: category.id,
      position: 0,
      ...scope,
    },
  });
  const pool = await transaction.inventoryPool.create({
    data: {
      name: TICKET.name,
      capacity: 200,
      sold: BUYERS.reduce((sum, { quantity }) => sum + quantity, 0),
      isDedicated: true,
      ...scope,
    },
  });

  await transaction.ticketTypePool.create({
    data: { ticketTypeId: ticket.id, poolId: pool.id, ...scope },
  });

  return ticket;
}
