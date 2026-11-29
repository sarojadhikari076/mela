import { createDatabaseAdapter, PrismaClient } from '@mela/db';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { FUNCTIONS_ORGANIZATION_ID } from '#core/occasion-scope/functions-organization.js';

import { SEEDED_INVITE_CODE } from '../src/seed/function-invitations.js';
import { seed } from '../src/seed/run.js';

/**
 * The seed, run against a database with nothing in it. Doc 14, decision 324.
 *
 * A nested Prisma `create` passing `organizationId` under a parent that owns a composite relation
 * is refused at run time and passes every static check. Prisma treats that column as
 * relation-managed and leaves it out of the nested input type — but the generated type is
 * `create?: XOR<A, B> | A[] | B[]`, and TypeScript's excess-property check does not reach the
 * elements of the array form, so `tsc` accepts the key.
 *
 * **Only a seed against an empty database reaches that**, which means `pnpm test:e2e` or
 * `pnpm db:reset` — `pnpm db:seed` on an already-seeded development database skips the guest path
 * entirely and reports success. So the guardrail has to run the seed rather than read the types,
 * and it has to run it against a database with nothing in it.
 *
 * It gets one of its own on the same Postgres, migrated from the same chain, and drops it
 * afterwards. The schema has forty composite relations, so this covers the whole class.
 *
 * It also proves what `pnpm db:seed` promises: that a second run changes nothing. That is what
 * lets the owner re-run it over their own data without losing a choice they made on screen.
 */

const DATABASE = 'mela_seed_check';

function withDatabase(url: string, name: string): string {
  const parsed = new URL(url);

  parsed.pathname = `/${name}`;

  return parsed.toString();
}

/**
 * Doc 22's roles at a venue: `admin@` runs it, `manager@` books, `finance@` takes the money and
 * `door@` works the floor from the function sheets.
 */
const PALACE_TEAM = [
  'admin@mela.com admin',
  'door@mela.com door_staff',
  'finance@mela.com finance',
  'manager@mela.com event_manager',
  'sita@utsavpalace.example owner',
];

/** The seed's second venue, Sagun Banquet: what it offers, its halls and its bookings. */
async function quietVenue(prisma: PrismaClient) {
  const { id, offers } = await prisma.organization.findUniqueOrThrow({
    where: { slug: 'sagun-banquet' },
  });
  const [halls, bookings] = await Promise.all([
    prisma.hall.count({ where: { organizationId: id } }),
    prisma.booking.count({ where: { organizationId: id } }),
  ]);

  return { offers, halls, bookings };
}

/** Every organisation but Mela's own for functions, which a migration makes (decision 1121). */
const NOT_MIGRATED = { id: { not: FUNCTIONS_ORGANIZATION_ID } };

/**
 * The counts given, and ADR 0015's beside them: contacts with an address, invitations emailed, and
 * the Pokharels' shared bratabandha with a household `seller@mela.com`'s own Invitations list.
 */
const withInvitationRows = async (prisma: PrismaClient, counts: Record<string, number>) => ({
  ...counts,
  contactAddresses: await prisma.contact.count({ where: { email: { not: null } } }),
  emailedInvitations: await prisma.household.count({ where: { invitedVia: 'EMAIL' } }),
  sellerInvited: await prisma.household.count({
    where: {
      email: 'seller@mela.com',
      invitedVia: 'APP',
      occasion: { inviteCode: SEEDED_INVITE_CODE },
    },
  }),
});

describe('the seed against an empty database', () => {
  let prisma: PrismaClient;
  let adminUrl: string;

  beforeAll(async () => {
    adminUrl = inject('directDatabaseUrl');

    const admin = new PrismaClient({ adapter: createDatabaseAdapter(adminUrl) });

    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
    // From the migrated template rather than replaying the chain: a fifth of a second instead of
    // ten seconds, and it is the same schema, because the template is where the chain was run.
    await admin.$executeRawUnsafe(
      `CREATE DATABASE ${DATABASE} TEMPLATE ${inject('templateDatabase')}`,
    );
    await admin.$disconnect();

    prisma = new PrismaClient({
      adapter: createDatabaseAdapter(withDatabase(adminUrl, DATABASE)),
    });
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();

    const admin = new PrismaClient({ adapter: createDatabaseAdapter(adminUrl) });

    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
    await admin.$disconnect();
  });

  it('starts from nothing', async () => {
    expect(await prisma.organization.count({ where: NOT_MIGRATED })).toBe(0);
  });

  it('runs', async () => {
    await expect(seed(prisma, false)).resolves.toBeUndefined();
  }, 180_000);

  it('writes the organisations, people and events every screen is built on', async () => {
    const [organizations, users, events] = await Promise.all([
      prisma.organization.findMany({ orderBy: { slug: 'asc' } }),
      prisma.user.count(),
      prisma.event.findMany({ orderBy: { slug: 'asc' } }),
    ]);

    expect(organizations.map(({ slug }) => slug)).toContain('riverside-events');
    expect(users).toBeGreaterThan(4);
    expect(events.map(({ slug }) => slug)).toEqual(
      expect.arrayContaining(['riverside-festival-2027', 'moonlight-jazz-night']),
    );
  });

  it('sells in rupees for a Kathmandu organiser, with tickets and orders to read', async () => {
    const organization = await prisma.organization.findUniqueOrThrow({
      where: { slug: 'dhun-live' },
    });
    // Named, because discovery's seed gives Dhun Live more events, with no orders of their own.
    const event = await prisma.event.findFirstOrThrow({
      where: { organizationId: organization.id, slug: 'dhun-nights-kathmandu-2027' },
    });

    expect(organization.currency).toBe('NPR');
    expect(event).toMatchObject({ currency: 'NPR', timezone: 'Asia/Kathmandu' });
    expect(await prisma.ticketType.count({ where: { eventId: event.id } })).toBeGreaterThan(1);
    expect(await prisma.order.count({ where: { eventId: event.id } })).toBeGreaterThan(10);
  });

  it('has a palace that offers only its venue, run by the shared accounts in venue roles', async () => {
    const palace = await prisma.organization.findUniqueOrThrow({
      where: { slug: 'utsav-party-palace' },
      include: { members: { select: { role: true, user: { select: { email: true } } } } },
    });
    const team = palace.members.map(({ role, user }) => `${user.email} ${role}`);

    expect(palace).toMatchObject({ offers: 'VENUE', currency: 'NPR' });
    // Two halls and the Grand Hall that joins them (P1b), so every venue screen has something.
    expect(await prisma.hallPart.count({ where: { organizationId: palace.id } })).toBe(2);
    expect(team.sort()).toEqual(PALACE_TEAM);
    // Sagun Banquet has a hall and nothing booked, so a venue's home is seen empty (P1h).
    expect(await quietVenue(prisma)).toEqual({ offers: 'VENUE', halls: 1, bookings: 0 });
  });

  /**
   * The nested-create path: a guest's order and its timeline entry, written as a nested create
   * under a parent that owns a composite relation. Doc 11 keeps one event full, so these
   * are only ever written on a database that starts empty.
   */
  it('writes the rows that only an empty database reaches', async () => {
    const counts = await withInvitationRows(prisma, {
      guests: await prisma.order.count({ where: { kind: 'GUEST' } }),
      timeline: await prisma.orderEvent.count(),
      answers: await prisma.orderAnswer.count(),
      tickets: await prisma.issuedTicket.count(),
      gates: await prisma.gate.count(),
      issues: await prisma.issue.count(),
      promoCodes: await prisma.promoCode.count(),
      media: await prisma.media.count(),
      invitations: await prisma.invitation.count(),
      platformEntries: await prisma.platformAuditEntry.count(),
      ledgerProceeds: await prisma.ledgerEntry.count({ where: { kind: 'SALE_PROCEEDS' } }),
      ledgerDoorFees: await prisma.ledgerEntry.count({ where: { kind: 'BOX_OFFICE_FEE' } }),
      organizerChecks: await prisma.organizerVerification.count(),
      checkDocuments: await prisma.verificationDocument.count(),
      refundsByHand: await prisma.refund.count({ where: { byHand: true } }),
    });

    // Named rather than counted, so a seed step that silently stops writing is a failure with the
    // step's name on it. The guest order and its timeline are the nested-create path.
    expect(Object.entries(counts).filter(([, count]) => count === 0)).toEqual([]);
  });

  it('keeps one event full, one partial and one empty, as doc 11 requires', async () => {
    const counts = await Promise.all(
      ['riverside-festival-2027', 'moonlight-jazz-night', 'community-picnic'].map(async (slug) => {
        const event = await prisma.event.findUniqueOrThrow({ where: { slug } });

        return prisma.ticketType.count({ where: { eventId: event.id } });
      }),
    );
    const [full = 0, partial = 0, empty = 0] = counts;

    expect(empty).toBe(0);
    expect(partial).toBeGreaterThan(0);
    expect(full).toBeGreaterThan(partial);
  });

  it('changes nothing on a second run, which is what makes it safe to repeat', async () => {
    const before = await snapshot(prisma);

    await seed(prisma, false);

    expect(await snapshot(prisma)).toEqual(before);
  }, 180_000);
});

/** Row counts across the tables a second run could duplicate, plus the organiser's own choices. */
async function snapshot(prisma: PrismaClient) {
  const [
    organizations,
    users,
    members,
    events,
    ticketTypes,
    orders,
    tickets,
    guests,
    promoCodes,
    contacts,
    households,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.user.count(),
    prisma.member.count(),
    prisma.event.count(),
    prisma.ticketType.count(),
    prisma.order.count(),
    prisma.issuedTicket.count(),
    prisma.order.count({ where: { kind: 'GUEST' } }),
    prisma.promoCode.count(),
    prisma.contact.count(),
    prisma.household.count(),
  ]);

  return {
    organizations,
    users,
    members,
    events,
    ticketTypes,
    orders,
    tickets,
    guests,
    promoCodes,
    contacts,
    households,
  };
}
