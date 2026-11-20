import { randomInt, randomUUID } from 'node:crypto';
import type { Server } from 'node:http';

import type { CurrencyCode, OrganizationRole } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { symmetricDecrypt } from 'better-auth/crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { EMAIL_CODE_REQUESTED_TOPIC } from '../../src/modules/identity/infrastructure/email-verification.js';

export const DASHBOARD_ORIGIN = 'http://localhost:3001';

export type Account = { id: string; email: string; cookie: string[] };

/** A made-up address, so Better Auth's per-address limits don't carry from one test to the next. */
export const anyAddress = () => `198.51.100.${String(randomInt(1, 255))}`;

/** Every account `createAccount` makes has this password. */
export const TEST_PASSWORD = 'correct-horse-battery-staple';

/** The code emailed to an address, read from the outbox as the worker would (decision 761). */
export async function emailedCode(app: INestApplication<App>, email: string): Promise<string> {
  const row = await app.get(PrismaService).outboxEvent.findFirstOrThrow({
    where: {
      topic: EMAIL_CODE_REQUESTED_TOPIC,
      payload: { path: ['email'], equals: email.toLowerCase() },
    },
    orderBy: { createdAt: 'desc' },
  });
  const { encryptedCode } = row.payload as { encryptedCode: string };

  return symmetricDecrypt({
    key: app.get(EnvService, { strict: false }).get('BETTER_AUTH_SECRET'),
    data: encryptedCode,
  });
}

/**
 * Signs up, confirms the address with the emailed code and signs in, as a person does. Each call
 * looks like a different address, so sign-up's rate limit doesn't apply across tests.
 */
export async function createAccount(
  app: INestApplication<App>,
  email = `${randomUUID()}@example.com`,
): Promise<Account> {
  // Nest's HTTP adapter hands back the Node server, which supertest's `App` type doesn't say.
  const server = app.getHttpServer() as unknown as Server;

  // Three requests each, and callers make accounts in parallel: supertest closes a server it had to
  // start once its own request ends, which would refuse the other account's next request.
  if (!server.listening) {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  }

  const post = (path: string) =>
    request(server)
      .post(`/v1/auth${path}`)
      .set('X-Forwarded-For', anyAddress())
      .set('Origin', DASHBOARD_ORIGIN);
  const response = await post('/sign-up/email')
    .send({ name: 'Test Organiser', email, password: TEST_PASSWORD })
    .expect(200);

  await post('/email-otp/verify-email')
    .send({ email, otp: await emailedCode(app, email) })
    .expect(200);

  const signedIn = await post('/sign-in/email')
    .send({ email, password: TEST_PASSWORD })
    .expect(200);

  return {
    id: (response.body as { user: { id: string } }).user.id,
    email,
    cookie: signedIn.headers['set-cookie'] as unknown as string[],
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
