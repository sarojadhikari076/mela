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
  category: string;
  description?: string;
  kind: 'PAID' | 'FREE' | 'DONATION';
  priceMinor: number;
  pools?: string[];
  ownCapacity?: number;
  ownSold?: number;
  itemType?: 'ADMISSION' | 'MERCHANDISE' | 'PARKING' | 'CAMPING' | 'FOOD_AND_DRINK' | 'UPGRADE';
  saleMode?: 'STANDALONE' | 'ADD_ON';
  status?: 'DRAFT' | 'ACTIVE' | 'PAUSED';
  visibility?: 'PUBLIC' | 'HIDDEN_WHEN_UNAVAILABLE' | 'UNLISTED' | 'STAFF_ONLY';
  salesStartsAt?: string;
  salesEndsAt?: string;
  validFrom?: string;
  validUntil?: string;
  releaseAfter?: string;
  maxPerOrder?: number;
  maxPerParent?: number;
  minimumAge?: number;
  parents?: string[];
};

type SeedOption = {
  name: string;
  description?: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TEXT';
  scope?: 'PER_ITEM' | 'PER_ORDER';
  isRequired?: boolean;
  isSensitive?: boolean;
  tickets: string[];
  choices?: { name: string; priceChangeMinor?: number; capacity?: number; sold?: number }[];
};

type SeedEvent = {
  name: string;
  slug: string;
  description: string;
  venueName: string;
  venueAddress: string;
  city: string;
  status?: 'DRAFT' | 'PUBLISHED';
  startsAt: string;
  endsAt: string;
  categories: string[];
  pools: { name: string; capacity: number; sold?: number; held?: number }[];
  tickets: SeedTicket[];
  options?: SeedOption[];
};

const EVENTS: SeedEvent[] = [
  {
    name: 'Riverside Festival 2027',
    slug: 'riverside-festival-2027',
    description: 'Three days of music, food and camping by the river.',
    venueName: 'Riverside Park',
    venueAddress: '1 River Road',
    city: 'Bristol',
    status: 'PUBLISHED',
    startsAt: '2027-07-02T15:00:00.000Z',
    endsAt: '2027-07-04T21:00:00.000Z',
    categories: ['General admission', 'VIP', 'Camping', 'Parking', 'Merchandise', 'Access'],
    pools: [
      { name: 'Site capacity', capacity: 5000, sold: 1240, held: 18 },
      { name: 'Camping', capacity: 800, sold: 310 },
    ],
    tickets: [
      {
        name: 'Early Bird Weekend',
        category: 'General admission',
        description: 'Our lowest price, for the first 500 people.',
        kind: 'PAID',
        priceMinor: 8500,
        pools: ['Site capacity'],
        ownCapacity: 500,
        ownSold: 500,
      },
      {
        name: 'Weekend Pass',
        category: 'General admission',
        description: 'Entry for all three days.',
        kind: 'PAID',
        priceMinor: 12000,
        pools: ['Site capacity'],
        releaseAfter: 'Early Bird Weekend',
      },
      {
        name: 'Final Release Weekend',
        category: 'General admission',
        kind: 'PAID',
        priceMinor: 14000,
        pools: ['Site capacity'],
        releaseAfter: 'Weekend Pass',
      },
      {
        name: 'Saturday Day Pass',
        category: 'General admission',
        description: 'Saturday only, from 10am until the last act.',
        kind: 'PAID',
        priceMinor: 6500,
        pools: ['Site capacity'],
        salesStartsAt: '2027-03-01T10:00:00.000Z',
        validFrom: '2027-07-03T09:00:00.000Z',
        validUntil: '2027-07-03T23:00:00.000Z',
      },
      {
        name: 'Sunday Day Pass',
        category: 'General admission',
        description: 'Sunday only, from 10am until the last act.',
        kind: 'PAID',
        priceMinor: 6500,
        pools: ['Site capacity'],
        salesStartsAt: '2027-03-01T10:00:00.000Z',
        validFrom: '2027-07-04T09:00:00.000Z',
        validUntil: '2027-07-04T21:00:00.000Z',
      },
      {
        name: 'VIP Weekend',
        category: 'VIP',
        description: 'Private bar, viewing deck and fast-track entry. Over 18s only.',
        kind: 'PAID',
        priceMinor: 22000,
        pools: ['Site capacity'],
        ownCapacity: 300,
        ownSold: 112,
        minimumAge: 18,
      },
      {
        name: 'Backstage Tour',
        category: 'VIP',
        description: 'A guided tour on Saturday afternoon.',
        kind: 'PAID',
        priceMinor: 3500,
        itemType: 'UPGRADE',
        saleMode: 'ADD_ON',
        ownCapacity: 40,
        ownSold: 40,
        maxPerParent: 1,
        parents: ['VIP Weekend'],
      },
      {
        name: 'Weekend + Camping',
        category: 'Camping',
        description: 'Entry for all three days, with a camping pitch.',
        kind: 'PAID',
        priceMinor: 16000,
        pools: ['Site capacity', 'Camping'],
      },
      {
        name: 'Campervan Pitch',
        category: 'Camping',
        description: 'A hard-standing pitch. Up to 7.5 tonnes.',
        kind: 'PAID',
        priceMinor: 6000,
        itemType: 'CAMPING',
        saleMode: 'ADD_ON',
        ownCapacity: 60,
        ownSold: 22,
        salesEndsAt: '2027-06-20T22:59:00.000Z',
      },
      {
        name: 'Weekend Parking',
        category: 'Parking',
        description: 'A space in the main car park for the whole weekend.',
        kind: 'PAID',
        priceMinor: 1500,
        itemType: 'PARKING',
        saleMode: 'ADD_ON',
        ownCapacity: 900,
        ownSold: 266,
      },
      {
        name: 'Blue Badge Parking',
        category: 'Parking',
        description:
          'Step-free spaces beside the accessible entrance. Free for Blue Badge holders.',
        kind: 'FREE',
        priceMinor: 0,
        itemType: 'PARKING',
        saleMode: 'ADD_ON',
        ownCapacity: 40,
        ownSold: 9,
        maxPerParent: 1,
      },
      {
        name: 'Festival T-Shirt',
        category: 'Merchandise',
        description: 'Collect from the merch tent. Printed on organic cotton.',
        kind: 'PAID',
        priceMinor: 2500,
        itemType: 'MERCHANDISE',
        saleMode: 'ADD_ON',
        ownCapacity: 400,
        ownSold: 145,
      },
      {
        name: 'Festival Hoodie',
        category: 'Merchandise',
        description: 'Heavyweight, with the 2027 line-up on the back.',
        kind: 'PAID',
        priceMinor: 4500,
        itemType: 'MERCHANDISE',
        saleMode: 'ADD_ON',
        ownCapacity: 200,
        ownSold: 61,
      },
      {
        name: 'Tote Bag',
        category: 'Merchandise',
        kind: 'PAID',
        priceMinor: 1200,
        itemType: 'MERCHANDISE',
        saleMode: 'ADD_ON',
        status: 'PAUSED',
        ownCapacity: 150,
      },
      {
        name: 'Personal Assistant',
        category: 'Access',
        description: 'Free for one essential companion with any ticket.',
        kind: 'FREE',
        priceMinor: 0,
        saleMode: 'ADD_ON',
        pools: ['Site capacity'],
        maxPerParent: 1,
      },
      {
        name: 'Volunteer',
        category: 'Access',
        description: 'Issued by the volunteer team.',
        kind: 'FREE',
        priceMinor: 0,
        pools: ['Site capacity'],
        visibility: 'STAFF_ONLY',
      },
    ],
    options: [
      {
        name: 'T-shirt size',
        type: 'SINGLE_CHOICE',
        isRequired: true,
        tickets: ['Festival T-Shirt'],
        choices: [
          { name: 'Small', capacity: 80, sold: 30 },
          { name: 'Medium', capacity: 140, sold: 62 },
          { name: 'Large', capacity: 120, sold: 41 },
          { name: 'XXL', priceChangeMinor: 200, capacity: 60, sold: 12 },
        ],
      },
      {
        name: 'Access requirements',
        description: 'Tell us what you need, so we can plan for it.',
        type: 'MULTIPLE_CHOICE',
        isSensitive: true,
        tickets: ['Weekend Pass', 'Weekend + Camping', 'VIP Weekend'],
        choices: [
          { name: 'Wheelchair space', capacity: 24, sold: 9 },
          { name: 'Step-free route' },
          { name: 'Hearing loop' },
          { name: 'British Sign Language interpreter' },
          { name: 'Assistance dog' },
        ],
      },
      {
        name: 'Dietary needs',
        description: 'For the VIP dinner on Saturday.',
        type: 'MULTIPLE_CHOICE',
        isSensitive: true,
        tickets: ['VIP Weekend'],
        choices: [
          { name: 'Vegetarian' },
          { name: 'Vegan' },
          { name: 'Halal' },
          { name: 'Gluten free' },
          { name: 'Nut allergy' },
        ],
      },
      {
        name: 'Vehicle registration',
        type: 'TEXT',
        isRequired: true,
        tickets: ['Weekend Parking', 'Blue Badge Parking', 'Campervan Pitch'],
      },
      {
        name: 'How did you hear about us?',
        type: 'SINGLE_CHOICE',
        scope: 'PER_ORDER',
        tickets: ['Weekend Pass', 'Weekend + Camping', 'VIP Weekend'],
        choices: [{ name: 'Friends' }, { name: 'Social media' }, { name: 'Came last year' }],
      },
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
    categories: ['Seats', 'Extras'],
    // Sold and on-hold counts are set by hand until checkout exists, so these screens have
    // something to show, and capacity can be tested against them.
    pools: [{ name: 'Main room', capacity: 120, sold: 40, held: 3 }],
    tickets: [
      { name: 'Standard', category: 'Seats', kind: 'PAID', priceMinor: 2500, pools: ['Main room'] },
      {
        name: 'Concession',
        category: 'Seats',
        description: 'For students, under 25s and people claiming benefits.',
        kind: 'PAID',
        priceMinor: 1500,
        pools: ['Main room'],
      },
      {
        name: 'Interval Drink',
        category: 'Extras',
        kind: 'PAID',
        priceMinor: 650,
        itemType: 'FOOD_AND_DRINK',
        saleMode: 'ADD_ON',
        ownCapacity: 100,
      },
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
    categories: ['Entry'],
    pools: [{ name: 'General admission', capacity: 300 }],
    tickets: [
      {
        name: 'Free Entry',
        category: 'Entry',
        kind: 'FREE',
        priceMinor: 0,
        pools: ['General admission'],
      },
      {
        name: 'Pay What You Like',
        category: 'Entry',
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

type Transaction = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

/**
 * Lays out a seeded event's board. It only runs once per event, when the event's first category
 * is missing, so anything changed by hand in the dashboard survives the next `pnpm dev`.
 */
async function seedCatalog(
  transaction: Transaction,
  scope: { eventId: string; organizationId: string },
  seed: SeedEvent,
) {
  const { eventId } = scope;
  const legacyTickets = await transaction.ticketType.findMany({ where: { eventId } });
  const legacyCategories = await transaction.ticketCategory.findMany({ where: { eventId } });
  const poolIds = new Map<string, string>();
  const categoryIds = new Map<string, string>();
  const ticketIds = new Map<string, string>();

  for (const pool of seed.pools) {
    const existing = await transaction.inventoryPool.findFirst({
      where: { eventId, name: pool.name, isDedicated: false },
    });
    const { id } = existing
      ? await transaction.inventoryPool.update({ where: { id: existing.id }, data: pool })
      : await transaction.inventoryPool.create({ data: { ...pool, ...scope } });

    poolIds.set(pool.name, id);
  }

  for (const [position, name] of seed.categories.entries()) {
    const { id } = await transaction.ticketCategory.create({
      data: { name, description: '', position, ...scope },
    });

    categoryIds.set(name, id);
  }

  for (const [position, ticket] of seed.tickets.entries()) {
    const { category, pools = [], ownCapacity, ownSold, releaseAfter, parents = [] } = ticket;
    const { salesStartsAt, salesEndsAt, validFrom, validUntil, name } = ticket;
    const data = {
      name,
      description: ticket.description ?? '',
      kind: ticket.kind,
      priceMinor: ticket.priceMinor,
      itemType: ticket.itemType ?? 'ADMISSION',
      saleMode: ticket.saleMode ?? 'STANDALONE',
      status: ticket.status ?? 'ACTIVE',
      visibility: ticket.visibility ?? 'PUBLIC',
      maxPerOrder: ticket.maxPerOrder ?? 10,
      maxPerParent: ticket.maxPerParent ?? null,
      minimumAge: ticket.minimumAge ?? null,
      categoryId: categoryIds.get(category) ?? '',
      position,
      salesStartsAt: salesStartsAt ? new Date(salesStartsAt) : null,
      salesEndsAt: salesEndsAt ? new Date(salesEndsAt) : null,
      validFrom: validFrom ? new Date(validFrom) : null,
      validUntil: validUntil ? new Date(validUntil) : null,
      releaseAfterId: releaseAfter ? (ticketIds.get(releaseAfter) ?? null) : null,
    };
    const existing = legacyTickets.find((legacy) => legacy.name === name);
    const { id } = existing
      ? await transaction.ticketType.update({ where: { id: existing.id }, data })
      : await transaction.ticketType.create({ data: { ...data, currency: 'GBP', ...scope } });

    ticketIds.set(name, id);
    await transaction.ticketTypePool.deleteMany({ where: { ticketTypeId: id } });

    const links = pools.map((pool) => poolIds.get(pool) ?? '');

    if (ownCapacity !== undefined) {
      const pool = await transaction.inventoryPool.create({
        data: {
          name,
          capacity: ownCapacity,
          sold: ownSold ?? 0,
          isDedicated: true,
          ...scope,
        },
      });

      links.push(pool.id);
    }

    for (const poolId of links) {
      await transaction.ticketTypePool.create({ data: { ticketTypeId: id, poolId, ...scope } });
    }

    for (const parent of parents) {
      await transaction.ticketAddOn.create({
        data: { addOnId: id, parentId: ticketIds.get(parent) ?? '', ...scope },
      });
    }
  }

  await transaction.ticketCategory.deleteMany({
    where: { id: { in: legacyCategories.map(({ id }) => id) }, ticketTypes: { none: {} } },
  });
}

/** Runs apart from the board, because events seeded before options existed have one already. */
async function seedOptions(
  transaction: Transaction,
  scope: { eventId: string; organizationId: string },
  options: SeedOption[],
) {
  const { eventId } = scope;

  if (options.length === 0 || (await transaction.optionGroup.findFirst({ where: { eventId } }))) {
    return;
  }

  const tickets = await transaction.ticketType.findMany({ where: { eventId } });

  for (const option of options) {
    const { name, description = '', type, choices = [] } = option;
    const { id: groupId } = await transaction.optionGroup.create({
      data: {
        name,
        description,
        type,
        scope: option.scope ?? 'PER_ITEM',
        isRequired: option.isRequired ?? false,
        isSensitive: option.isSensitive ?? false,
        ...scope,
      },
    });

    for (const [position, choice] of choices.entries()) {
      const { capacity, sold = 0 } = choice;
      const pool =
        capacity === undefined
          ? null
          : await transaction.inventoryPool.create({
              data: {
                name: `${name}: ${choice.name}`,
                capacity,
                sold,
                isDedicated: true,
                ...scope,
              },
            });

      await transaction.optionChoice.create({
        data: {
          groupId,
          name: choice.name,
          position,
          priceChangeMinor: choice.priceChangeMinor ?? 0,
          currency: 'GBP',
          poolId: pool?.id ?? null,
          ...scope,
        },
      });
    }

    for (const { id: ticketTypeId } of tickets.filter((ticket) =>
      option.tickets.includes(ticket.name),
    )) {
      await transaction.ticketTypeOptionGroup.create({ data: { ticketTypeId, groupId, ...scope } });
    }
  }
}

async function seedEvent(prisma: PrismaClient, organizationId: string, seed: SeedEvent) {
  const { name, slug, description, venueName, venueAddress, city, status = 'DRAFT' } = seed;
  const existing = await prisma.event.findUnique({ where: { slug } });
  const [firstCategory] = seed.categories;
  const options = seed.options ?? [];

  if (
    existing &&
    (await prisma.ticketCategory.findFirst({
      where: { eventId: existing.id, name: firstCategory },
    }))
  ) {
    await prisma.$transaction((transaction) =>
      seedOptions(transaction, { eventId: existing.id, organizationId }, options),
    );

    return;
  }

  await prisma.$transaction(async (transaction) => {
    const event =
      existing ??
      (await transaction.event.create({
        data: {
          organizationId,
          name,
          slug,
          description,
          venueName,
          venueAddress,
          city,
          status,
          timezone: TIMEZONE,
          occurrences: {
            create: { startsAt: new Date(seed.startsAt), endsAt: new Date(seed.endsAt) },
          },
        },
      }));

    await transaction.event.update({ where: { id: event.id }, data: { status } });
    await seedCatalog(transaction, { eventId: event.id, organizationId }, seed);
    await seedOptions(transaction, { eventId: event.id, organizationId }, options);
  });
}

async function removeTestData(prisma: PrismaClient): Promise<number> {
  const event = { slug: { startsWith: TEST_SLUG_PREFIX } };

  return prisma.$transaction(async (transaction) => {
    await transaction.optionGroup.deleteMany({ where: { event } });
    await transaction.ticketType.deleteMany({ where: { event } });
    await transaction.ticketCategory.deleteMany({ where: { event } });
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
