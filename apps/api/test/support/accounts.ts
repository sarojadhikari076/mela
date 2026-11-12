import { randomInt, randomUUID } from 'node:crypto';

import type { CurrencyCode, OrganizationRole } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

export const DASHBOARD_ORIGIN = 'http://localhost:3001';

export type Account = { id: string; email: string; cookie: string[] };

/** A made-up address, so Better Auth's per-address limits don't carry from one test to the next. */
export const anyAddress = () => `198.51.100.${String(randomInt(1, 255))}`;

/** Each call looks like a different address, so sign-up's rate limit doesn't apply across tests. */
export async function createAccount(
  app: INestApplication<App>,
  email = `${randomUUID()}@example.com`,
): Promise<Account> {
  const response = await request(app.getHttpServer())
    .post('/v1/auth/sign-up/email')
    .set('X-Forwarded-For', anyAddress())
    .send({ name: 'Test Organiser', email, password: 'correct-horse-battery-staple' })
    .expect(200);

  return {
    id: (response.body as { user: { id: string } }).user.id,
    email,
    cookie: response.headers['set-cookie'] as unknown as string[],
  };
}

/**
 * An organisation as most tests want one: established, so it works within the standard limits.
 * A new one is `NEW`, with lower limits (decision 496); `organization-limits.test.ts` passes
 * `{ trustLevel: 'NEW' }` to test exactly that.
 */
export async function createOrganization(
  app: INestApplication<App>,
  owner: Account,
  currency: CurrencyCode = 'GBP',
  { trustLevel = 'STANDARD' }: { trustLevel?: 'NEW' | 'STANDARD' } = {},
): Promise<{ id: string; slug: string }> {
  const slug = `org-${randomUUID()}`;
  const response = await request(app.getHttpServer())
    .post('/v1/organizations')
    .set('Cookie', owner.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send({ name: 'Riverside Festival', slug, currency })
    .expect(201);
  const id = (response.body as { id: string }).id;

  if (trustLevel !== 'NEW') {
    await app
      .get(PrismaService)
      .organizationPolicy.create({ data: { organizationId: id, trustLevel } });
  }

  return { id, slug };
}

/** Adds a member directly, so a test that isn't about invitations needn't send one. */
export async function addMember(
  app: INestApplication<App>,
  organizationId: string,
  account: Account,
  role: OrganizationRole,
): Promise<void> {
  await app
    .get(PrismaService)
    .member.create({ data: { organizationId, userId: account.id, role } });
}

/** Door staff only see events they're assigned to, at any gate here. */
export async function assignToEvent(
  app: INestApplication<App>,
  organizationId: string,
  eventId: string,
  account: Account,
): Promise<void> {
  await app.get(PrismaService).eventStaff.create({
    data: { organizationId, eventId, userId: account.id, assignedByName: 'Test' },
  });
}

/** Most tests aren't about Stripe, so this stands in for finishing its onboarding. */
export async function connectPayouts(
  app: INestApplication<App>,
  organizationId: string,
): Promise<void> {
  await app.get(PrismaService).paymentAccount.create({
    data: {
      organizationId,
      stripeAccountId: `acct_${randomUUID()}`,
      chargesEnabled: true,
      payoutsEnabled: true,
      detailsDue: false,
    },
  });
}
