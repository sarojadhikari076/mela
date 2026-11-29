import { randomUUID } from 'node:crypto';

import { ORGANISER_TERMS_VERSION } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { SIGN_IN_CODE_REQUESTED_TOPIC } from '../src/modules/identity/index.js';

import { anyAddress, createAccount, DASHBOARD_ORIGIN, signInByCode } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/**
 * An emailed code signs someone in, making their account if it is new, and proves the address as
 * it does (ADR 0015). It never does anything else: no code confirms an address on its own, resets
 * a password or moves an address (decision 761).
 */
describe('what an emailed code does (ADR 0015, decision 761)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const post = (path: string, body: object) =>
    request(app.getHttpServer())
      .post(`/v1/auth${path}`)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .send(body);

  const codeRequests = (email: string) =>
    prisma.outboxEvent.count({
      where: { topic: SIGN_IN_CODE_REQUESTED_TOPIC, payload: { path: ['email'], equals: email } },
    });

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('makes a new account by signing in, with its address proved', async () => {
    const email = `${randomUUID()}@example.com`;

    await signInByCode(app, email);

    expect(await prisma.user.findUniqueOrThrow({ where: { email } })).toMatchObject({
      emailVerified: true,
    });
  });

  // Whoever made it without the inbox may still hold a session, which ends as the owner signs in.
  it('proves the address of an account nobody had proved, ending its other sessions', async () => {
    const account = await createAccount(app);

    await prisma.user.update({ where: { id: account.id }, data: { emailVerified: false } });
    await signInByCode(app, account.email);

    expect(await prisma.user.findUniqueOrThrow({ where: { id: account.id } })).toMatchObject({
      emailVerified: true,
    });
    await request(app.getHttpServer()).get('/v1/me').set('Cookie', account.cookie).expect(401);
  });

  it.each(['email-verification', 'forget-password', 'change-email'])(
    'sends no code for %s',
    async (type) => {
      const email = `${randomUUID()}@example.com`;

      await post('/email-otp/send-verification-otp', { email, type }).expect(404);
      expect(await codeRequests(email)).toBe(0);
    },
  );

  it.each([
    ['/email-otp/verify-email', { email: 'someone@example.com', otp: '123456' }],
    ['/email-otp/check-verification-otp', { email: 'someone@example.com', otp: '1' }],
    ['/email-otp/request-password-reset', { email: 'someone@example.com' }],
    ['/forget-password/email-otp', { email: 'someone@example.com' }],
    ['/email-otp/reset-password', { email: 'someone@example.com', otp: '1', password: 'x' }],
    ['/email-otp/request-email-change', { newEmail: 'other@example.com' }],
    ['/email-otp/change-email', { newEmail: 'other@example.com', otp: '1' }],
  ])('keeps %s closed', async (path, body) => {
    await post(path, body).expect(404);
  });
});

describe('the organiser terms an organisation is created under (UX-2)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('stores the version, when and by whom, and writes it to the activity log', async () => {
    const owner = await createAccount(app);
    const response = await request(app.getHttpServer())
      .post('/v1/organizations')
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ name: 'Utsav Party Palace', slug: `utsav-${randomUUID()}`, currency: 'NPR' })
      .expect(201);
    const { id, termsVersion } = response.body as { id: string; termsVersion: string };
    const stored = await prisma.organization.findUniqueOrThrow({ where: { id } });

    expect(termsVersion).toBe(ORGANISER_TERMS_VERSION);
    expect(stored).toMatchObject({
      termsVersion: ORGANISER_TERMS_VERSION,
      termsAcceptedById: owner.id,
    });
    expect(stored.termsAcceptedAt).toBeInstanceOf(Date);
    expect(
      await prisma.auditLog.findFirst({
        where: { organizationId: id, action: 'ORGANISER_TERMS_ACCEPTED', actorId: owner.id },
      }),
    ).not.toBeNull();
  });

  it('lets the team accept new terms, and nobody outside it', async () => {
    const owner = await createAccount(app);
    const response = await request(app.getHttpServer())
      .post('/v1/organizations')
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ name: 'Riverside Festival', slug: `org-${randomUUID()}`, currency: 'GBP' })
      .expect(201);
    const { id } = response.body as { id: string };

    await prisma.organization.update({ where: { id }, data: { termsVersion: '2020-01-01' } });

    const accepted = await request(app.getHttpServer())
      .post(`/v1/organizations/${id}/terms`)
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .expect(200);

    expect((accepted.body as { termsVersion: string }).termsVersion).toBe(ORGANISER_TERMS_VERSION);

    const stranger = await createAccount(app);

    await request(app.getHttpServer())
      .post(`/v1/organizations/${id}/terms`)
      .set('Cookie', stranger.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .expect(404);
  });
});
