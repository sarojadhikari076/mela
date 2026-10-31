import { createDatabaseAdapter, PrismaClient } from '@ticketpulse/db';

import { hashPassword } from './modules/identity/infrastructure/password.js';

/**
 * The shared test data for local development: run it with `pnpm db:seed`. It's safe to repeat,
 * and it leaves anything already there alone. `--remove-test-data` removes browser test events. The password is written directly, so it skips
 * sign-up's length rule. That's why this refuses to run anywhere but a local development database.
 */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const PASSWORD = 'Admin@123';
const TIMEZONE = 'Europe/London';

const USERS = [
  { name: 'Admin', email: 'admin@ticketpulse.com', role: 'owner' },
  { name: 'Eve Manager', email: 'manager@ticketpulse.com', role: 'event_manager' },
  { name: 'Finn Finance', email: 'finance@ticketpulse.com', role: 'finance' },
  { name: 'Dee Door', email: 'door@ticketpulse.com', role: 'door_staff' },
] as const;

/** Browser tests name their events with this, so each run can remove what it made. */
const TEST_SLUG_PREFIX = 'e2e-';

const ORGANIZATION = { name: 'Riverside Events', slug: 'riverside-events' };

type SeedTicket = {
  name: string;
  description?: string;
  kind: 'PAID' | 'FREE' | 'DONATION';
  priceMinor: number;
  pools: string[];
};

type SeedEvent = {
  name: string;
  slug: string;
  description: string;
  venueName: string;
  venueAddress: string;
  city: string;
  startsAt: string;
  endsAt: string;
  pools: { name: string; capacity: number; sold?: number; held?: number }[];
  tickets: SeedTicket[];
};

const EVENTS: SeedEvent[] = [
  {
    name: 'Riverside Festival 2027',
    slug: 'riverside-festival-2027',
    description: 'Three days of music, food and camping by the river.',
    venueName: 'Riverside Park',
    venueAddress: '1 River Road',
    city: 'Bristol',
    startsAt: '2027-07-02T15:00:00.000Z',
    endsAt: '2027-07-04T21:00:00.000Z',
    pools: [
      { name: 'Site capacity', capacity: 5000 },
      { name: 'Camping', capacity: 800 },
    ],
    tickets: [
      { name: 'Early Bird Weekend', kind: 'PAID', priceMinor: 8500, pools: ['Site capacity'] },
      { name: 'Weekend Pass', kind: 'PAID', priceMinor: 12000, pools: ['Site capacity'] },
      {
        name: 'Weekend + Camping',
        description: 'Entry for all three days, with a camping pitch.',
        kind: 'PAID',
        priceMinor: 16000,
        pools: ['Site capacity', 'Camping'],
      },
      { name: 'Volunteer', kind: 'FREE', priceMinor: 0, pools: ['Site capacity'] },
    ],
  },
  {
    name: 'Moonlight Jazz Night',
    slug: 'moonlight-jazz-night',
    description: 'An evening of live jazz in an intimate room.',
    venueName: 'The Assembly Rooms',
    venueAddress: '12 Bennett Street',
    city: 'Bath',
    startsAt: '2027-03-12T19:30:00.000Z',
    endsAt: '2027-03-12T22:30:00.000Z',
    // Sold and on-hold counts are set by hand until checkout exists, so these screens have
    // something to show, and capacity can be tested against them.
    pools: [{ name: 'Main room', capacity: 120, sold: 40, held: 3 }],
    tickets: [
      { name: 'Standard', kind: 'PAID', priceMinor: 2500, pools: ['Main room'] },
      { name: 'Concession', kind: 'PAID', priceMinor: 1500, pools: ['Main room'] },
    ],
  },
  {
    name: 'Community Picnic',
    slug: 'community-picnic',
    description: 'A free afternoon in the park. Donations welcome.',
    venueName: 'Victoria Park',
    venueAddress: 'Park Lane',
    city: 'Bristol',
    startsAt: '2027-05-16T11:00:00.000Z',
    endsAt: '2027-05-16T16:00:00.000Z',
    pools: [{ name: 'General admission', capacity: 300 }],
    tickets: [
      { name: 'Free Entry', kind: 'FREE', priceMinor: 0, pools: ['General admission'] },
      {
        name: 'Pay What You Like',
        kind: 'DONATION',
        priceMinor: 0,
        pools: ['General admission'],
      },
    ],
  },
];

function assertLocalDevelopment(databaseUrl: string | undefined): string {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error(`The seed only runs in development, not "${String(process.env.NODE_ENV)}"`);
  }

  if (!databaseUrl || !LOCAL_HOSTS.has(new URL(databaseUrl).hostname)) {
    throw new Error('The seed only runs against a local database');
  }

  return databaseUrl;
}

async function seedUser(
  prisma: PrismaClient,
  { name, email }: { name: string; email: string },
  password: string,
): Promise<string> {
  const { id } = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, emailVerified: true },
  });

  const existing = await prisma.account.findFirst({
    where: { userId: id, providerId: 'credential' },
  });

  if (existing) {
    await prisma.account.update({ where: { id: existing.id }, data: { password } });
  } else {
    await prisma.account.create({
      data: { userId: id, accountId: id, providerId: 'credential', password },
    });
  }

  return id;
}

async function seedEvent(prisma: PrismaClient, organizationId: string, seed: SeedEvent) {
  if (await prisma.event.findUnique({ where: { slug: seed.slug } })) {
    return;
  }

  const { name, slug, description, venueName, venueAddress, city } = seed;

  await prisma.$transaction(async (transaction) => {
    const event = await transaction.event.create({
      data: {
        organizationId,
        name,
        slug,
        description,
        venueName,
        venueAddress,
        city,
        timezone: TIMEZONE,
        occurrences: {
          create: { startsAt: new Date(seed.startsAt), endsAt: new Date(seed.endsAt) },
        },
      },
    });
    const scope = { eventId: event.id, organizationId };
    const poolIds = new Map<string, string>();

    for (const pool of seed.pools) {
      const { id } = await transaction.inventoryPool.create({ data: { ...pool, ...scope } });

      poolIds.set(pool.name, id);
    }

    for (const { pools, description: about = '', ...ticket } of seed.tickets) {
      const { id } = await transaction.ticketType.create({
        data: { ...ticket, description: about, currency: 'GBP', ...scope },
      });

      for (const pool of pools) {
        await transaction.ticketTypePool.create({
          data: { ticketTypeId: id, poolId: poolIds.get(pool) ?? '', ...scope },
        });
      }
    }
  });
}

async function removeTestData(prisma: PrismaClient): Promise<number> {
  const event = { slug: { startsWith: TEST_SLUG_PREFIX } };

  return prisma.$transaction(async (transaction) => {
    await transaction.ticketType.deleteMany({ where: { event } });
    await transaction.inventoryPool.deleteMany({ where: { event } });

    return (await transaction.event.deleteMany({ where: event })).count;
  });
}

async function seed(prisma: PrismaClient): Promise<void> {
  const password = await hashPassword(PASSWORD);

  const organization = await prisma.organization.upsert({
    where: { slug: ORGANIZATION.slug },
    update: {},
    create: ORGANIZATION,
  });

  for (const user of USERS) {
    const userId = await seedUser(prisma, user, password);

    await prisma.member.upsert({
      where: { organizationId_userId: { organizationId: organization.id, userId } },
      update: { role: user.role },
      create: { organizationId: organization.id, userId, role: user.role },
    });
  }

  for (const event of EVENTS) {
    await seedEvent(prisma, organization.id, event);
  }

  console.log(`Seeded ${organization.name}. Sign in as ${USERS[0].email}.`);
}

const databaseUrl = assertLocalDevelopment(process.env.DATABASE_URL);
const prisma = new PrismaClient({ adapter: createDatabaseAdapter(databaseUrl) });

if (process.argv.includes('--remove-test-data')) {
  console.log(`Removed ${String(await removeTestData(prisma))} test events.`);
} else {
  await seed(prisma);
}

await prisma.$disconnect();
