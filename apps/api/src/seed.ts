import { randomUUID } from 'node:crypto';

import { CreateBucketCommand, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import type { EventType, RefundPolicy } from '@ticketpulse/contracts';
import { createDatabaseAdapter, PrismaClient } from '@ticketpulse/db';
import { calculatePrice, PRICING_VERSION, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import sharp from 'sharp';

import { hashPassword } from './modules/identity/infrastructure/password.js';
import { imageKey } from './modules/media/domain/image-keys.js';
import {
  CACHE_FOREVER,
  createStorageClient,
} from './modules/media/infrastructure/object-storage.js';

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

const UPLOADS_BUCKET = process.env.STORAGE_UPLOADS_BUCKET ?? '';
const PUBLIC_BUCKET = process.env.STORAGE_PUBLIC_BUCKET ?? '';

const ORGANIZATION = { name: 'Riverside Events', slug: 'riverside-events' };
const SEEDED_VAT = { vatNumber: 'GB123456789', vatRateBp: 2000 };
const SEEDED_STRIPE_ACCOUNT = 'acct_seeded_riverside';

type SeedTicket = {
  name: string;
  category: string;
  description?: string;
  kind: 'PAID' | 'FREE' | 'DONATION';
  priceMinor: number;
  pools?: string[];
  ownCapacity?: number;
  ownSold?: number;
  /** Reaches events seeded before this ticket existed. Existing events otherwise stay as they are. */
  addedLater?: boolean;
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

/** Two colours for generated artwork, so screens show real images without any stored files. */
type SeedArt = [from: string, to: string];

type SeedEvent = {
  cover?: SeedArt;
  logo?: SeedArt;
  ticketImages?: Record<string, SeedArt>;
  name: string;
  slug: string;
  description: string;
  venueName: string;
  venueAddress: string;
  city: string;
  status?: 'DRAFT' | 'PUBLISHED';
  eventType?: EventType;
  summary?: string;
  minimumAge?: number;
  refundPolicy?: RefundPolicy;
  startsAt: string;
  endsAt: string;
  categories: string[];
  pools: { name: string; capacity: number; sold?: number; held?: number }[];
  tickets: SeedTicket[];
  options?: SeedOption[];
};

const EVENTS: SeedEvent[] = [
  {
    cover: ['#d9480f', '#5f3dc4'],
    logo: ['#e03131', '#f59f00'],
    ticketImages: {
      'Festival T-Shirt': ['#1864ab', '#0b7285'],
      'Festival Hoodie': ['#2b8a3e', '#364fc7'],
    },
    name: 'Riverside Festival 2027',
    slug: 'riverside-festival-2027',
    description: 'Three days of music, food and camping by the river.',
    eventType: 'FESTIVAL',
    summary: 'Three days of music, food and camping in Bristol.',
    refundPolicy: 'UP_TO_14_DAYS',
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
    cover: ['#1c2541', '#6741d9'],
    name: 'Moonlight Jazz Night',
    slug: 'moonlight-jazz-night',
    description: 'An evening of live jazz in an intimate room.',
    eventType: 'GIG',
    summary: 'Live jazz in Bath.',
    minimumAge: 18,
    refundPolicy: 'UP_TO_7_DAYS',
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
        name: 'Free Pre-show Talk',
        category: 'Seats',
        description: 'A short talk with the band before doors.',
        kind: 'FREE',
        priceMinor: 0,
        ownCapacity: 5000,
        addedLater: true,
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
    eventType: 'COMMUNITY',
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

  if (!LOCAL_HOSTS.has(new URL(process.env.STORAGE_ENDPOINT ?? 'http://missing').hostname)) {
    throw new Error('The seed only runs against local storage');
  }

  return databaseUrl;
}

type SeedUserArgs = { name: string; email: string };

async function seedUser(
  prisma: PrismaClient,
  { name, email }: SeedUserArgs,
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

type SeedCatalogArgs = { eventId: string; organizationId: string };

/**
 * Lays out a seeded event's board. It only runs once per event, when the event's first category
 * is missing, so anything changed by hand in the dashboard survives the next `pnpm dev`.
 */
async function seedCatalog(transaction: Transaction, scope: SeedCatalogArgs, seed: SeedEvent) {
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

type SeedOptionsArgs = { eventId: string; organizationId: string };

/** Runs apart from the board, because events seeded before options existed have one already. */
async function seedOptions(
  transaction: Transaction,
  scope: SeedOptionsArgs,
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

function artwork([from, to]: SeedArt, width: number, height: number): Promise<Buffer> {
  const radius = Math.round(height / 3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}">
    <defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="72%" cy="38%" r="${String(radius)}" fill="#fff" fill-opacity="0.14"/>
    <circle cx="30%" cy="72%" r="${String(radius * 2)}" fill="#000" fill-opacity="0.14"/>
  </svg>`;

  return sharp(Buffer.from(svg)).webp().toBuffer();
}

/** Local storage only, so the bucket rules for real hosts live in doc 10. */
async function createBuckets(storage: S3Client): Promise<void> {
  for (const Bucket of [UPLOADS_BUCKET, PUBLIC_BUCKET]) {
    await storage.send(new CreateBucketCommand({ Bucket })).catch((error: unknown) => {
      if ((error as Error).name !== 'BucketAlreadyOwnedByYou') {
        throw error;
      }
    });
  }
}

type SeedImageArgs = {
  prisma: PrismaClient;
  storage: S3Client;
  organizationId: string;
  eventId: string;
};

async function seedImage(
  context: SeedImageArgs,
  kind: 'EVENT_COVER' | 'EVENT_LOGO' | 'TICKET_IMAGE',
  art: SeedArt,
  [width, height]: [number, number],
): Promise<string> {
  const { prisma, storage, organizationId, eventId } = context;
  const { id } = await prisma.media.create({
    data: { organizationId, eventId, kind, status: 'READY', width, height },
  });

  await storage.send(
    new PutObjectCommand({
      Bucket: PUBLIC_BUCKET,
      Key: imageKey(organizationId, id),
      Body: await artwork(art, width, height),
      ContentType: 'image/webp',
      CacheControl: CACHE_FOREVER,
    }),
  );

  return id;
}

/** Runs once for each event, and leaves alone anything an organiser has chosen since. */
async function seedArtwork(
  prisma: PrismaClient,
  storage: S3Client,
  organizationId: string,
  seed: SeedEvent,
) {
  const event = await prisma.event.findUnique({ where: { slug: seed.slug } });

  if (!event || (await prisma.media.findFirst({ where: { eventId: event.id } }))) {
    return;
  }

  const context = { prisma, storage, organizationId, eventId: event.id };

  if (seed.cover) {
    const coverImageId = await seedImage(context, 'EVENT_COVER', seed.cover, [1600, 900]);

    await prisma.event.update({ where: { id: event.id }, data: { coverImageId } });
  }

  if (seed.logo) {
    const logoImageId = await seedImage(context, 'EVENT_LOGO', seed.logo, [512, 512]);

    await prisma.event.update({ where: { id: event.id }, data: { logoImageId } });
  }

  for (const [name, art] of Object.entries(seed.ticketImages ?? {})) {
    const imageId = await seedImage(context, 'TICKET_IMAGE', art, [800, 800]);

    await prisma.ticketType.updateMany({ where: { eventId: event.id, name }, data: { imageId } });
  }
}

type SeedAddedTicketsArgs = { eventId: string; organizationId: string };

async function seedAddedTickets(
  transaction: Transaction,
  scope: SeedAddedTicketsArgs,
  seed: SeedEvent,
) {
  for (const {
    name,
    description,
    kind,
    priceMinor,
    category,
    ownCapacity = 0,
  } of seed.tickets.filter(({ addedLater }) => addedLater)) {
    const existing = await transaction.ticketType.findFirst({
      where: { eventId: scope.eventId, name },
    });
    const categoryRow = await transaction.ticketCategory.findFirst({
      where: { eventId: scope.eventId, name: category },
    });

    if (existing || !categoryRow) {
      continue;
    }

    const position = await transaction.ticketType.count({ where: { eventId: scope.eventId } });
    const { id: ticketTypeId } = await transaction.ticketType.create({
      data: {
        name,
        description: description ?? '',
        kind,
        priceMinor,
        currency: 'GBP',
        categoryId: categoryRow.id,
        position,
        ...scope,
      },
    });
    const { id: poolId } = await transaction.inventoryPool.create({
      data: { name, capacity: ownCapacity, sold: 0, isDedicated: true, ...scope },
    });

    await transaction.ticketTypePool.create({ data: { ticketTypeId, poolId, ...scope } });
  }
}

const FIRST_NAMES = ['Ada', 'Grace', 'Alan', 'Mary', 'Tom', 'Priya', 'Noor', 'Liam', 'Zoe', 'Sam'];
const LAST_NAMES = ['Byron', 'Hopper', 'Turing', 'Seacole', 'Khan', 'Patel', 'Evans', 'Okafor'];
const SEEDED_ORDER_DAYS = 84;
const GOLDEN_RATIO = 0.618_034;
const DAY_MS = 86_400_000;
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function seededCode(index: number, length: number, salt: number): string {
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

/** Keeps the seeded charts about now, however old the local database is. */
async function refreshSeededOrderDates(prisma: PrismaClient, eventId: string, now: number) {
  const orders = await prisma.order.findMany({
    where: { eventId, stripeAccountId: SEEDED_STRIPE_ACCOUNT },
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

async function seedOrders(prisma: PrismaClient, organizationId: string, seed: SeedEvent) {
  const [firstPool] = seed.pools;
  const event = await prisma.event.findUniqueOrThrow({ where: { slug: seed.slug } });
  const hasOrders =
    (await prisma.order.count({
      where: { eventId: event.id, stripeAccountId: SEEDED_STRIPE_ACCOUNT },
    })) > 0;

  if (hasOrders) {
    await refreshSeededOrderDates(prisma, event.id, Date.now());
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
  const now = Date.now();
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
      currency: 'GBP',
      feeMode: event.feeMode,
      feeSchedule: STANDARD_FEE_SCHEDULE,
      vatRateBp: SEEDED_VAT.vatRateBp,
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
        code: `TP-${seededCode(index, 6, salt)}`,
        firstName,
        lastName,
        email: `${firstName}.${lastName}.${String(index)}@example.com`.toLowerCase(),
        subtotalMinor: price.subtotalMinor,
        discountMinor: price.discountMinor,
        buyerFeeMinor: price.buyerFeeMinor,
        vatMinor: price.vatMinor,
        totalMinor: price.totalMinor,
        platformFeeMinor: price.platformFeeMinor,
        currency: 'GBP',
        feeMode: event.feeMode,
        vatRateBp: SEEDED_VAT.vatRateBp,
        pricingVersion: price.pricingVersion,
        stripeAccountId: SEEDED_STRIPE_ACCOUNT,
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
            vatRateBp: SEEDED_VAT.vatRateBp,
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
          actorName: 'TicketPulse',
          data: { count: String(quantity) },
          occurredAt: paidAt,
        },
        {
          organizationId,
          orderId,
          type: 'TICKETS_EMAILED',
          actorName: 'TicketPulse',
          data: { to: `${firstName}.${lastName}.${String(index)}@example.com`.toLowerCase() },
          occurredAt: paidAt,
        },
      ],
    });
  }
}

/** Runs on its own, so a database seeded before answers existed gets some too. */
async function seedOrderAnswers(prisma: PrismaClient, organizationId: string, slug: string) {
  const { id: eventId } = await prisma.event.findUniqueOrThrow({ where: { slug } });

  if ((await prisma.orderAnswer.count({ where: { eventId } })) > 0) {
    return;
  }

  const orders = await prisma.order.findMany({
    where: { eventId, stripeAccountId: SEEDED_STRIPE_ACCOUNT },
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

async function seedEvent(prisma: PrismaClient, organizationId: string, seed: SeedEvent) {
  const { name, slug, description, venueName, venueAddress, city, status = 'DRAFT' } = seed;
  const existing = await prisma.event.findUnique({ where: { slug } });
  const [firstCategory] = seed.categories;
  const options = seed.options ?? [];
  const { eventType, summary, minimumAge, refundPolicy } = seed;
  const lifecycleFields = { eventType, summary, minimumAge, refundPolicy };

  if (
    existing &&
    (await prisma.ticketCategory.findFirst({
      where: { eventId: existing.id, name: firstCategory },
    }))
  ) {
    await prisma.$transaction(async (transaction) => {
      // Fills in events seeded before these fields, and leaves anything the owner chose alone.
      if (existing.refundPolicy === null) {
        await transaction.event.update({ where: { id: existing.id }, data: lifecycleFields });
      }

      await seedOptions(transaction, { eventId: existing.id, organizationId }, options);
      await seedAddedTickets(transaction, { eventId: existing.id, organizationId }, seed);
    });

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
          ...lifecycleFields,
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

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1_000;

/** Shows the Team page's pending list. Nobody can use it, because its link was never sent. */
async function seedInvitation(prisma: PrismaClient, organizationId: string, inviterId: string) {
  const email = 'new.steward@example.com';

  if (await prisma.invitation.findFirst({ where: { organizationId, email } })) {
    return;
  }

  await prisma.invitation.create({
    data: {
      organizationId,
      inviterId,
      email,
      role: 'door_staff',
      tokenNonce: randomUUID(),
      emailSentAt: new Date(),
      expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
    },
  });
}

type SeedAuditLogArgs = { id: string; name: string; email: string };

/** A little history, so the audit log isn't empty. Skipped once anything has been recorded. */
async function seedAuditLog(prisma: PrismaClient, organizationId: string, actor: SeedAuditLogArgs) {
  if (await prisma.auditLog.findFirst({ where: { organizationId } })) {
    return;
  }

  const riverside = await prisma.event.findUniqueOrThrow({
    where: { slug: 'riverside-festival-2027' },
  });
  const steward = await prisma.invitation.findFirstOrThrow({ where: { organizationId } });
  const finance = await prisma.member.findFirstOrThrow({
    where: { organizationId, role: 'finance' },
  });
  const by = { organizationId, actorId: actor.id, actorName: actor.name, actorEmail: actor.email };

  await prisma.auditLog.create({
    data: {
      ...by,
      action: 'EVENT_PUBLISHED',
      targetId: riverside.id,
      targetLabel: riverside.name,
      before: { status: 'DRAFT' },
      after: { status: 'PUBLISHED' },
      ip: '127.0.0.1',
    },
  });
  await prisma.auditLog.create({
    data: {
      ...by,
      action: 'MEMBER_ROLE_CHANGED',
      targetId: finance.id,
      targetLabel: 'Finn Finance',
      before: { role: 'event_manager' },
      after: { role: 'finance' },
      ip: '127.0.0.1',
    },
  });
  await prisma.auditLog.create({
    data: {
      ...by,
      action: 'INVITATION_SENT',
      targetId: steward.id,
      targetLabel: steward.email,
      after: { role: 'door_staff' },
      ip: '127.0.0.1',
    },
  });
}

/** One code with history, and one for every ticket. `used` is set directly, as pools' `sold` is. */
async function seedPromoBatch(prisma: PrismaClient, organizationId: string, eventId: string) {
  if ((await prisma.promoCode.count({ where: { eventId, batchName: 'Street team' } })) > 0) {
    return;
  }

  await prisma.promoCode.createMany({
    data: Array.from({ length: 12 }, (_, index) => ({
      organizationId,
      eventId,
      code: `STREET-${seededCode(index, 8, 7)}`,
      discountType: 'PERCENT' as const,
      value: 2000,
      currency: 'GBP',
      maxUses: 1,
      batchName: 'Street team',
    })),
  });
}

async function seedPromoCodes(prisma: PrismaClient, organizationId: string) {
  const { id: eventId } = await prisma.event.findUniqueOrThrow({
    where: { slug: 'riverside-festival-2027' },
  });
  const codes = [
    {
      code: 'FRIENDS10',
      discountType: 'PERCENT',
      value: 1000,
      maxUses: 200,
      maxPerCustomer: 1,
      used: 14,
    },
    {
      code: 'LOCALS5',
      discountType: 'FIXED',
      value: 500,
      maxUses: null,
      maxPerCustomer: 2,
      used: 0,
    },
  ] as const;

  for (const code of codes) {
    await prisma.promoCode.upsert({
      where: { eventId_code: { eventId, code: code.code } },
      update: {},
      create: { ...code, currency: 'GBP', eventId, organizationId },
    });
  }

  await seedPromoBatch(prisma, organizationId, eventId);
}

/**
 * Dee works Riverside at the main gate, and Moonlight at any door, so the scanner has something to
 * show door staff. Gates and assignments are only added once, and never reset.
 */
async function seedDoor(prisma: PrismaClient, organizationId: string) {
  const door = await prisma.user.findUniqueOrThrow({ where: { email: 'door@ticketpulse.com' } });
  const riverside = await prisma.event.findUniqueOrThrow({
    where: { slug: 'riverside-festival-2027' },
  });
  const moonlight = await prisma.event.findUniqueOrThrow({
    where: { slug: 'moonlight-jazz-night' },
  });

  if ((await prisma.gate.count({ where: { eventId: riverside.id } })) === 0) {
    const vip = await prisma.ticketType.findMany({
      where: { eventId: riverside.id, name: { startsWith: 'VIP' } },
      select: { id: true },
    });

    await prisma.gate.createMany({
      data: [
        { organizationId, eventId: riverside.id, name: 'Main gate', position: 0 },
        {
          organizationId,
          eventId: riverside.id,
          name: 'VIP entrance',
          position: 1,
          ticketTypeIds: vip.map(({ id }) => id),
        },
      ],
    });
  }

  const main = await prisma.gate.findFirstOrThrow({
    where: { eventId: riverside.id, name: 'Main gate' },
  });

  await prisma.eventStaff.createMany({
    data: [
      {
        organizationId,
        eventId: riverside.id,
        userId: door.id,
        gateIds: [main.id],
        assignedByName: 'Admin',
      },
      { organizationId, eventId: moonlight.id, userId: door.id, assignedByName: 'Admin' },
    ],
    skipDuplicates: true,
  });
}

/**
 * Eve manages Riverside and Community Picnic, and not Moonlight, so signing in as her shows that
 * an event manager sees only their own events (doc 03). Added once, and never reset.
 */
async function seedEventManagers(prisma: PrismaClient, organizationId: string) {
  const eve = await prisma.user.findUniqueOrThrow({ where: { email: 'manager@ticketpulse.com' } });
  const events = await prisma.event.findMany({
    where: { slug: { in: ['riverside-festival-2027', 'community-picnic'] } },
    select: { id: true },
  });

  await prisma.eventStaff.createMany({
    data: events.map(({ id }) => ({
      organizationId,
      eventId: id,
      userId: eve.id,
      assignedByName: 'Admin',
    })),
    skipDuplicates: true,
  });
}

/** Runs on its own, so a database seeded before attendee details gets some too. */
async function seedAttendees(prisma: PrismaClient, slug: string) {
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
async function seedGuests(prisma: PrismaClient, organizationId: string) {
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
        timeline: {
          create: [
            {
              organizationId,
              type: 'GUEST_ADDED',
              actorName: 'Admin',
              data: { quantity: String(quantity) },
              occurredAt: addedAt,
            },
            {
              organizationId,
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

/**
 * Riverside's issues inbox: a lost camera waiting for a reply, the camera handed in, an access
 * problem being worked, and a safety report already resolved. The two camera reports are left
 * unlinked, so the owner can match them. Safe to repeat: each is added only if it's missing.
 */
async function seedIssues(prisma: PrismaClient, organizationId: string) {
  const event = await prisma.event.findUniqueOrThrow({
    where: { slug: 'riverside-festival-2027' },
  });

  const manager = await prisma.user.findUniqueOrThrow({ where: { email: USERS[1].email } });
  const door = await prisma.user.findUniqueOrThrow({ where: { email: USERS[3].email } });
  const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000);
  const reporter = (name: string, email: string) => ({
    source: 'PUBLIC' as const,
    reporterName: name,
    reporterEmail: email,
  });
  const issues = [
    {
      reference: 'IR-SEEDA2',
      kind: 'LOST_ITEM' as const,
      summary: 'Lost a black Canon camera',
      item: 'Black Canon camera in a grey case',
      location: 'Near the food court',
      happenedWhen: 'Saturday, around 6pm',
      details: 'It has a strap with a red tag. My name is on a sticker under the lens cap.',
      ...reporter('Priya Shah', 'priya.shah@example.com'),
      needsReply: true,
      createdAt: ago(5),
      messages: [],
    },
    {
      reference: 'IR-SEEDB3',
      kind: 'FOUND_ITEM' as const,
      summary: 'Camera handed in at the information tent',
      item: 'Black camera, grey case',
      location: 'Information tent, main gate',
      happenedWhen: '',
      details: 'Handed in by a steward. Kept in the lost property box.',
      source: 'STAFF' as const,
      reporterName: '',
      reporterEmail: '',
      needsReply: false,
      createdAt: ago(3),
      messages: [
        {
          authorType: 'SYSTEM' as const,
          authorId: door.id,
          authorName: door.name,
          body: `${door.name} logged this`,
          isInternal: true,
        },
      ],
    },
    {
      reference: 'IR-SEEDC4',
      kind: 'ACCESSIBILITY' as const,
      summary: 'Ramp to the viewing platform is blocked',
      item: '',
      location: 'Accessible viewing platform, stage left',
      happenedWhen: 'Just now',
      details:
        'Bins have been left across the bottom of the ramp, so wheelchair users can’t get up.',
      ...reporter('Tom Okafor', 'tom.okafor@example.com'),
      status: 'IN_PROGRESS' as const,
      assigneeId: manager.id,
      assigneeName: manager.name,
      needsReply: false,
      createdAt: ago(2),
      messages: [
        {
          authorType: 'STAFF' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: 'Thanks Tom, we’re sending the site crew over now.',
          isInternal: false,
        },
        {
          authorType: 'SYSTEM' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: `${manager.name} marked this in progress`,
          isInternal: false,
        },
        {
          authorType: 'STAFF' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: 'Asked the site lead to keep the ramp clear for the rest of the weekend.',
          isInternal: true,
        },
      ],
    },
    {
      reference: 'IR-SEEDD5',
      kind: 'SAFETY' as const,
      summary: 'Broken glass by the front barrier',
      item: '',
      location: 'Main stage, front left',
      happenedWhen: 'Friday night',
      details: 'Someone dropped a glass bottle and it smashed on the walkway.',
      ...reporter('Jess Lin', 'jess.lin@example.com'),
      priority: 'URGENT' as const,
      status: 'RESOLVED' as const,
      resolvedAt: ago(20),
      needsReply: false,
      createdAt: ago(22),
      messages: [
        {
          authorType: 'STAFF' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: 'Thank you. Cleaners have swept the area and we’ve checked the barrier.',
          isInternal: false,
        },
        {
          authorType: 'SYSTEM' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: `${manager.name} marked this resolved`,
          isInternal: false,
        },
      ],
    },
  ];

  const existing = new Set(
    (
      await prisma.issue.findMany({
        where: { reference: { in: issues.map(({ reference }) => reference) } },
        select: { reference: true },
      })
    ).map(({ reference }) => reference),
  );

  // One at a time and by reference, so a run that stopped part way finishes the rest.
  for (const { messages, createdAt, ...issue } of issues) {
    if (existing.has(issue.reference)) {
      continue;
    }

    await prisma.issue.create({
      data: {
        ...issue,
        organizationId,
        eventId: event.id,
        createdAt,
        lastActivityAt: createdAt,
        messages: {
          // The organisation comes from the issue, through the relation's composite key.
          create: messages.map((message, index) => ({
            ...message,
            eventId: event.id,
            createdAt: new Date(createdAt.getTime() + (index + 1) * 10 * 60 * 1000),
          })),
        },
      },
    });
  }
}

/** TicketPulse's own staff, who use the platform console. The owner runs it as admin. */
const PLATFORM_STAFF = [
  { email: 'admin@ticketpulse.com', role: 'ADMIN' },
  { name: 'Sam Support', email: 'support@ticketpulse.com', role: 'SUPPORT' },
] as const;

/** Two more organisers, so the console has a review queue and a suspension to look at. */
const OTHER_ORGANISERS = [
  {
    owner: { name: 'Hana Harbour', email: 'hana@harbour-sound.example' },
    organization: { name: 'Harbour Sound Co.', slug: 'harbour-sound' },
    event: {
      name: 'Harbour Lights Weekender',
      slug: 'harbour-lights-weekender',
      venueName: 'The Quay',
      venueAddress: '1 Harbour Road',
      city: 'Bristol',
      startsAt: '2027-08-06T15:00:00.000Z',
      endsAt: '2027-08-08T22:00:00.000Z',
    },
    suspension: null,
  },
  {
    owner: { name: 'Rex Night', email: 'rex@midnight-collective.example' },
    organization: { name: 'Midnight Collective', slug: 'midnight-collective' },
    event: {
      name: 'Warehouse Midnight Rave',
      slug: 'warehouse-midnight-rave',
      venueName: 'Unit 4',
      venueAddress: '12 Dock Lane',
      city: 'Leeds',
      startsAt: '2027-05-14T21:00:00.000Z',
      endsAt: '2027-05-15T05:00:00.000Z',
    },
    suspension: 'Chargebacks above 3% in October. Waiting on ID for the account owner.',
  },
] as const;

/**
 * Staff, other organisers, listing decisions and a few platform log entries. Safe to repeat: each
 * is added only if it's missing, and a decision made in the console is left alone.
 */
async function seedPlatform(prisma: PrismaClient, password: string) {
  for (const staff of PLATFORM_STAFF) {
    const id =
      'name' in staff
        ? await seedUser(prisma, staff, password)
        : (await prisma.user.findUniqueOrThrow({ where: { email: staff.email } })).id;

    // Only set when missing, so a role changed in the console survives the next seed.
    await prisma.user.updateMany({
      where: { id, platformRole: null },
      data: { platformRole: staff.role },
    });
  }

  const admin = await prisma.user.findUniqueOrThrow({
    where: { email: PLATFORM_STAFF[0].email },
  });

  // Seeded events were live before review existed, so they're listed, unless staff decided.
  for (const { slug, status = 'DRAFT' } of EVENTS) {
    const event = await prisma.event.findUniqueOrThrow({ where: { slug } });
    const decided = await prisma.platformAuditEntry.findFirst({ where: { targetId: event.id } });

    if (status === 'PUBLISHED' && !decided) {
      await prisma.event.update({ where: { id: event.id }, data: { discovery: 'APPROVED' } });
    }
  }

  for (const { owner, organization, event, suspension } of OTHER_ORGANISERS) {
    const ownerId = await seedUser(prisma, owner, password);
    const existing = await prisma.organization.findUnique({ where: { slug: organization.slug } });

    if (existing) {
      continue;
    }

    const created = await prisma.organization.create({
      data: {
        ...organization,
        members: { create: { userId: ownerId, role: 'owner' } },
        ...(suspension && {
          suspendedAt: new Date(Date.now() - 2 * DAY_MS),
          suspendedReason: suspension,
        }),
      },
    });

    await prisma.event.create({
      data: {
        organizationId: created.id,
        name: event.name,
        slug: event.slug,
        description: `${event.name}, at ${event.venueName}.`,
        summary: `${event.name}, at ${event.venueName}.`,
        venueName: event.venueName,
        venueAddress: event.venueAddress,
        city: event.city,
        timezone: TIMEZONE,
        status: 'PUBLISHED',
        refundPolicy: 'NO_REFUNDS',
        occurrences: {
          create: { startsAt: new Date(event.startsAt), endsAt: new Date(event.endsAt) },
        },
      },
    });

    if (suspension) {
      const by = {
        actorId: admin.id,
        actorName: admin.name,
        actorEmail: admin.email,
        targetType: 'ORGANIZATION',
        targetId: created.id,
        targetLabel: created.name,
      };

      await prisma.platformAuditEntry.create({
        data: { ...by, action: 'ORGANIZATION_SUSPENDED', reason: suspension },
      });
      await prisma.platformAuditEntry.create({
        data: { ...by, action: 'ORGANIZATION_NOTE_ADDED' },
      });
      await prisma.platformNote.create({
        data: {
          organizationId: created.id,
          authorId: admin.id,
          authorName: admin.name,
          body: 'Rex called. Sending a passport scan this week. Reinstate once Stripe clears it.',
        },
      });
    }
  }
}

async function removeTestData(prisma: PrismaClient): Promise<number> {
  const event = { slug: { startsWith: TEST_SLUG_PREFIX } };

  return prisma.$transaction(async (transaction) => {
    await transaction.scan.deleteMany({ where: { ticket: { event } } });
    await transaction.gate.deleteMany({ where: { event } });
    await transaction.eventStaff.deleteMany({ where: { event } });
    await transaction.issuedTicket.deleteMany({ where: { event } });
    await transaction.refund.deleteMany({ where: { order: { event } } });
    await transaction.orderEvent.deleteMany({ where: { order: { event } } });
    // Browser tests report on seeded events too, always with a summary starting "E2E".
    const testIssue = { OR: [{ event }, { summary: { startsWith: 'E2E ' } }] };

    await transaction.issueMessage.deleteMany({ where: { issue: testIssue } });
    await transaction.issue.updateMany({
      where: { OR: [testIssue, { related: testIssue }] },
      data: { relatedIssueId: null },
    });
    await transaction.issue.deleteMany({ where: testIssue });
    const events = await transaction.event.findMany({ where: event, select: { id: true } });

    await transaction.refundRun.deleteMany({
      where: { eventId: { in: events.map(({ id }) => id) } },
    });
    await transaction.orderAnswer.deleteMany({ where: { order: { event } } });
    await transaction.orderItem.deleteMany({ where: { order: { event } } });
    await transaction.order.deleteMany({ where: { event } });
    await transaction.guestImport.deleteMany({ where: { event } });
    await transaction.checkout.deleteMany({ where: { event } });
    await transaction.hold.deleteMany({ where: { pool: { event } } });
    await transaction.promoCode.deleteMany({ where: { event } });
    await transaction.optionGroup.deleteMany({ where: { event } });
    await transaction.ticketType.deleteMany({ where: { event } });
    await transaction.ticketCategory.deleteMany({ where: { event } });
    await transaction.event.updateMany({
      where: event,
      data: { coverImageId: null, logoImageId: null },
    });
    await transaction.media.deleteMany({ where: { event } });
    await transaction.inventoryPool.deleteMany({ where: { event } });

    return (await transaction.event.deleteMany({ where: event })).count;
  });
}

async function seed(prisma: PrismaClient): Promise<void> {
  const password = await hashPassword(PASSWORD);
  const storage = createStorageClient({
    endpoint: process.env.STORAGE_ENDPOINT ?? '',
    region: process.env.STORAGE_REGION ?? '',
    accessKeyId: process.env.STORAGE_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY ?? '',
  });

  await createBuckets(storage);

  const organization = await prisma.organization.upsert({
    where: { slug: ORGANIZATION.slug },
    update: {},
    create: ORGANIZATION,
  });

  // Once the owner has changed this, even to "not registered", their choice stays.
  const vatChanged = await prisma.auditLog.findFirst({
    where: { organizationId: organization.id, action: 'VAT_SETTINGS_CHANGED' },
  });

  if (!vatChanged) {
    await prisma.organization.update({ where: { id: organization.id }, data: SEEDED_VAT });
  }

  // A stand-in, so seeded events can publish without a Stripe account. Nothing ever calls Stripe
  // with this id, and a new organisation is how to try real onboarding.
  await prisma.paymentAccount.upsert({
    where: { organizationId: organization.id },
    update: {},
    create: {
      organizationId: organization.id,
      stripeAccountId: SEEDED_STRIPE_ACCOUNT,
      chargesEnabled: true,
      payoutsEnabled: true,
      detailsDue: false,
    },
  });

  for (const user of USERS) {
    const userId = await seedUser(prisma, user, password);

    await prisma.member.upsert({
      where: { organizationId_userId: { organizationId: organization.id, userId } },
      update: { role: user.role },
      create: { organizationId: organization.id, userId, role: user.role },
    });
  }

  const inviter = await prisma.user.findUniqueOrThrow({ where: { email: USERS[0].email } });

  await seedInvitation(prisma, organization.id, inviter.id);

  for (const event of EVENTS) {
    await seedEvent(prisma, organization.id, event);
    await seedArtwork(prisma, storage, organization.id, event);
    await seedOrders(prisma, organization.id, event);
  }

  await seedOrderAnswers(prisma, organization.id, 'riverside-festival-2027');
  await seedAttendees(prisma, 'riverside-festival-2027');
  await seedDoor(prisma, organization.id);
  await seedEventManagers(prisma, organization.id);
  await seedGuests(prisma, organization.id);
  await seedIssues(prisma, organization.id);
  await seedAuditLog(prisma, organization.id, inviter);
  await seedPromoCodes(prisma, organization.id);
  await seedPlatform(prisma, password);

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
