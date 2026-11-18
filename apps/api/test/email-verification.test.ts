import { randomUUID } from 'node:crypto';

import { ORGANISER_TERMS_VERSION } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import {
  EMAIL_CODE_REQUESTED_TOPIC,
  EmailCodeHandler,
} from '../src/modules/identity/application/email-code.handler.js';
import { UserDirectory } from '../src/modules/identity/index.js';

import { anyAddress, createAccount, DASHBOARD_ORIGIN } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { NO_REGISTRY } from './support/handlers.js';

const PASSWORD = 'correct-horse-battery-staple';

describe('confirming an email address by code (decision 761)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let handler: EmailCodeHandler;
  const { sender, sent, reset } = fakeEmails();

  const http = () => request(app.getHttpServer());
  const post = (path: string, body: object) =>
    http()
      .post(`/v1/auth${path}`)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .send(body);

  const signUp = (email: string) =>
    post('/sign-up/email', { name: 'Priya Sharma', email, password: PASSWORD });

  const codeRequests = (email: string) =>
    prisma.outboxEvent.count({
      where: { topic: EMAIL_CODE_REQUESTED_TOPIC, payload: { path: ['email'], equals: email } },
    });

  /** What the worker does with the newest request, so the code comes from the email itself. */
  async function emailedCode(email: string): Promise<string> {
    const row = await prisma.outboxEvent.findFirstOrThrow({
      where: { topic: EMAIL_CODE_REQUESTED_TOPIC, payload: { path: ['email'], equals: email } },
      orderBy: { createdAt: 'desc' },
    });

    await handler.handleCodeRequested(row.payload);

    const sentEmail = sent.at(-1);
    const code = /\b(\d{6})\b/.exec(sentEmail?.subject ?? '')?.[1];

    expect(sentEmail?.to).toBe(email);
    expect(code).toBeDefined();

    return code ?? '';
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    handler = new EmailCodeHandler(
      NO_REGISTRY,
      app.get(UserDirectory, { strict: false }),
      sender,
      app.get(EnvService, { strict: false }),
    );
  });

  beforeEach(() => {
    reset();
  });

  afterAll(async () => {
    await app.close();
  });

  it('gives a new account no session, and emails a code instead', async () => {
    const email = `${randomUUID()}@example.com`;
    const response = await signUp(email).expect(200);

    expect(response.headers['set-cookie']).toBeUndefined();
    expect((response.body as { token: string | null }).token).toBeNull();
    expect(await emailedCode(email)).toMatch(/^\d{6}$/);
  });

  it('records the organiser terms the person agreed to by signing up', async () => {
    const email = `${randomUUID()}@example.com`;

    await signUp(email).expect(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });

    expect(user.termsVersion).toBe(ORGANISER_TERMS_VERSION);
    expect(user.termsAcceptedAt).toBeInstanceOf(Date);
  });

  it('refuses a sign-in until the address is confirmed, and sends a fresh code', async () => {
    const email = `${randomUUID()}@example.com`;

    await signUp(email).expect(200);

    const before = await codeRequests(email);
    const refused = await post('/sign-in/email', { email, password: PASSWORD }).expect(403);

    expect((refused.body as { code: string }).code).toBe('EMAIL_NOT_VERIFIED');
    expect(await codeRequests(email)).toBe(before + 1);
  });

  it('confirms with the right code only, then signs in with the password as usual', async () => {
    const email = `${randomUUID()}@example.com`;

    await signUp(email).expect(200);

    const code = await emailedCode(email);
    const wrong = code === '000000' ? '111111' : '000000';
    const refused = await post('/email-otp/verify-email', { email, otp: wrong }).expect(400);

    expect((refused.body as { code: string }).code).toBe('INVALID_OTP');

    // Confirming proves the address, not the password, so it never signs anyone in by itself.
    const verified = await post('/email-otp/verify-email', { email, otp: code }).expect(200);

    expect(verified.headers['set-cookie']).toBeUndefined();
    expect(await prisma.user.findUniqueOrThrow({ where: { email } })).toMatchObject({
      emailVerified: true,
    });

    const signedIn = await post('/sign-in/email', { email, password: PASSWORD }).expect(200);

    expect(signedIn.headers['set-cookie']).toBeDefined();
  });

  it('sends nothing to an address that is already confirmed', async () => {
    const account = await createAccount(app);
    const before = await codeRequests(account.email);

    await post('/email-otp/send-verification-otp', {
      email: account.email,
      type: 'email-verification',
    }).expect(200);

    expect(await codeRequests(account.email)).toBe(before);
  });
});

describe('what an emailed code can never do (decision 761)', () => {
  let app: INestApplication<App>;

  const post = (path: string, body: object) =>
    request(app.getHttpServer())
      .post(`/v1/auth${path}`)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .send(body);

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ['/sign-in/email-otp', { email: 'someone@example.com', otp: '123456' }],
    ['/email-otp/request-password-reset', { email: 'someone@example.com' }],
    ['/forget-password/email-otp', { email: 'someone@example.com' }],
    ['/email-otp/reset-password', { email: 'someone@example.com', otp: '1', password: PASSWORD }],
    ['/email-otp/check-verification-otp', { email: 'someone@example.com', otp: '1' }],
  ])('keeps %s closed: a code confirms an address and does nothing else', async (path, body) => {
    await post(path, body).expect(404);
  });

  it('refuses a code for signing in, which would skip the password', async () => {
    await post('/email-otp/send-verification-otp', {
      email: 'someone@example.com',
      type: 'sign-in',
    }).expect(404);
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
