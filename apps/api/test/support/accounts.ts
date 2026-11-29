import { randomInt, randomUUID } from 'node:crypto';
import type { Server } from 'node:http';

import type { CurrencyCode, OrganizationRole } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { symmetricDecrypt } from 'better-auth/crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { SIGN_IN_CODE_REQUESTED_TOPIC } from '../../src/modules/identity/index.js';

export const DASHBOARD_ORIGIN = 'http://localhost:3001';

export type Account = { id: string; email: string; cookie: string[] };

/** A made-up address, so Better Auth's per-address limits don't carry from one test to the next. */
export const anyAddress = () => `198.51.100.${String(randomInt(1, 255))}`;

/** The cookies a response set, or none. */
export const cookiesOf = (response: request.Response): string[] =>
  (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

/** A call to one of Better Auth's routes, as the app under test sends it. */
export type AuthCall = (path: string) => request.Test;

/**
 * The dashboard's page calling Better Auth, each call from an address of its own. The server is
 * started first: callers sign in in parallel, and supertest closes a server it had to start once
 * its own request ends, which would refuse the other caller's next request.
 */
export async function fromDashboard(app: INestApplication<App>): Promise<AuthCall> {
  // Nest's HTTP adapter hands back the Node server, which supertest's `App` type doesn't say.
  const server = app.getHttpServer() as unknown as Server;

  if (!server.listening) {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  }

  return (path) =>
    request(server)
      .post(`/v1/auth${path}`)
      .set('X-Forwarded-For', anyAddress())
      .set('Origin', DASHBOARD_ORIGIN);
}

/** The newest sign-in code queued for an address or a mobile, read as the worker would. */
async function queuedCode(
  app: INestApplication<App>,
  field: 'email' | 'phone',
  value: string,
): Promise<string> {
  const row = await app.get(PrismaService).outboxEvent.findFirstOrThrow({
    where: { topic: SIGN_IN_CODE_REQUESTED_TOPIC, payload: { path: [field], equals: value } },
    orderBy: { id: 'desc' },
  });
  const { encryptedCode } = row.payload as { encryptedCode: string };

  return symmetricDecrypt({
    key: app.get(EnvService, { strict: false }).get('BETTER_AUTH_SECRET'),
    data: encryptedCode,
  });
}

/** The newest code emailed to an address to sign in (ADR 0015). */
export const emailedCode = (app: INestApplication<App>, email: string) =>
  queuedCode(app, 'email', email.toLowerCase());

/** The newest code texted to a mobile to sign in, written as Mela texts it (`+9779841000001`). */
export const textedCode = (app: INestApplication<App>, phone: string) =>
  queuedCode(app, 'phone', phone);

/** How many calls a minute one address may make to one of Better Auth's routes, as configured. */
export function authRateLimit(app: INestApplication<App>, path: string): number {
  const rule = app.get<AuthService>(AuthService).instance.options.rateLimit?.customRules?.[path];

  if (typeof rule !== 'object') {
    throw new Error(`No rate limit is set for ${path}`);
  }

  return rule.max;
}

type SignInByCodeOptions = {
  /** How each call is sent: the dashboard's page by default. */
  via?: AuthCall;
  /** What signing in answers. A refusal, such as a disabled account's, is asserted the same way. */
  status?: number;
  /** More of the sign-in's body, such as a new account's name. */
  body?: Record<string, unknown>;
};

/**
 * Signs in, or up, by a code emailed to the address, as every app does (ADR 0015): asks for the
 * code, reads it as the worker would, and types it. Each call is a new session.
 */
export async function signInByCode(
  app: INestApplication<App>,
  email: string,
  { via, status = 200, body = {} }: SignInByCodeOptions = {},
): Promise<request.Response> {
  const post = via ?? (await fromDashboard(app));

  await post('/email-otp/send-verification-otp').send({ email, type: 'sign-in' }).expect(200);

  return post('/sign-in/email-otp')
    .send({ ...body, email, otp: await emailedCode(app, email) })
    .expect(status);
}

/**
 * A new account, made as anyone makes one on the dashboard: signed up and in by an emailed code,
 * with a name. Each call looks like a different address, so the code's limits don't apply across
 * tests.
 */
export async function createAccount(
  app: INestApplication<App>,
  email = `${randomUUID()}@example.com`,
): Promise<Account> {
  const signedIn = await signInByCode(app, email, { body: { name: 'Test Organiser' } });

  return {
    id: (signedIn.body as { user: { id: string } }).user.id,
    email,
    cookie: cookiesOf(signedIn),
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
