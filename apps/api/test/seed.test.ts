import { execFileSync } from 'node:child_process';

import { createDatabaseAdapter, PrismaClient } from '@ticketpulse/db';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { seed } from '../src/seed/run.js';

/**
 * The guardrail doc 20 asked for, after the seed broke `pnpm test:e2e` for two whole sessions
 * while every other check stayed green.
 *
 * The bug was a nested Prisma `create` passing `organizationId` under a parent that owns a
 * composite relation. Prisma treats that column as relation-managed and leaves it out of the
 * nested input type — but the generated type is `create?: XOR<A, B> | A[] | B[]`, and
 * TypeScript's excess-property check does not reach the elements of the array form, so `tsc`
 * accepted a key the query engine refuses at run time. `pnpm check`, `pnpm build`, the whole
 * integration suite and `pnpm --filter @ticketpulse/api typecheck` all passed on the broken code.
 *
 * **Only a seed against an empty database fails**, which means `pnpm test:e2e` or `pnpm db:reset`
 * — and `pnpm db:seed` on an already-seeded development database skips the guest path entirely,
 * so it kept reporting success. So the guardrail has to run the seed rather than read the types,
 * and it has to run it against a database with nothing in it.
 *
 * It gets one of its own on the same Postgres, migrated from the same chain, and drops it
 * afterwards. The schema has forty composite relations, so this covers the whole class and not
 * just the one that bit.
 *
 * It also proves what `pnpm db:seed` promises and nothing checked: that a second run changes
 * nothing. That is what lets the owner re-run it over their own data without losing a choice they
 * made on screen.
 */

const DATABASE = 'ticketpulse_seed_check';

function withDatabase(url: string, name: string): string {
  const parsed = new URL(url);

  parsed.pathname = `/${name}`;

  return parsed.toString();
}

describe('the seed against an empty database', () => {
  let prisma: PrismaClient;
  let adminUrl: string;

  beforeAll(async () => {
    adminUrl = inject('directDatabaseUrl');

    const admin = new PrismaClient({ adapter: createDatabaseAdapter(adminUrl) });

    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
    await admin.$executeRawUnsafe(`CREATE DATABASE ${DATABASE}`);
    await admin.$disconnect();

    const databaseUrl = withDatabase(adminUrl, DATABASE);

    execFileSync('pnpm', ['--filter', '@ticketpulse/db', 'migrate:deploy'], {
      env: { ...process.env, DIRECT_DATABASE_URL: databaseUrl },
      stdio: 'pipe',
    });

    prisma = new PrismaClient({ adapter: createDatabaseAdapter(databaseUrl) });
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();

    const admin = new PrismaClient({ adapter: createDatabaseAdapter(adminUrl) });

    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
    await admin.$disconnect();
  });

  it('starts from nothing', async () => {
    expect(await prisma.organization.count()).toBe(0);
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

  /**
   * The path that actually broke: a guest's order and its timeline entry, written as a nested
   * create under a parent that owns a composite relation. Doc 11 keeps one event full, so these
   * are only ever written on a database that starts empty.
   */
  it('writes the rows that only an empty database reaches', async () => {
    const counts = {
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
    };

    // Named rather than counted, so a seed step that silently stops writing is a failure with the
    // step's name on it. The guest order and its timeline are where the nested-create trap was.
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
  const [organizations, users, members, events, ticketTypes, orders, tickets, guests, promoCodes] =
    await Promise.all([
      prisma.organization.count(),
      prisma.user.count(),
      prisma.member.count(),
      prisma.event.count(),
      prisma.ticketType.count(),
      prisma.order.count(),
      prisma.issuedTicket.count(),
      prisma.order.count({ where: { kind: 'GUEST' } }),
      prisma.promoCode.count(),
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
  };
}
