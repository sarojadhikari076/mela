import { currentUserSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { SIGN_IN_LIMIT } from '../src/modules/identity/infrastructure/create-auth.js';

import { anyAddress, DASHBOARD_ORIGIN, emailedCode } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

// Before the imports, because the environment is read as the app's modules load. This file proves
// sign-in's limit, which is off for the rest of the suite.
vi.hoisted(() => {
  process.env.RATE_LIMITS = 'on';
});

// Each sign-in and sign-up comes from its own address, as across the suite, so another file using
// up the loopback address's limit can't reach these.

const STOREFRONT_ORIGIN = 'http://localhost:3000';
const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

const credentials = {
  name: 'Alex Organiser',
  email: 'alex@example.com',
  password: 'correct-horse-battery-staple',
};

describe('Better Auth inside NestJS', () => {
  let app: INestApplication<App>;
  let cookie: string[];

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('denies a route that has no session, as a problem response', async () => {
    const response = await request(app.getHttpServer()).get('/v1/me').expect(401);

    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(problemSchema.parse(response.body).code).toBe('UNAUTHORIZED');
  });

  it('signs up through the mounted handler and stores a UUIDv7 user', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/auth/sign-up/email')
      .set('X-Forwarded-For', anyAddress())
      .send(credentials)
      .expect(200);

    const { user } = response.body as { user: { id: string } };

    expect(user.id).toMatch(UUID_V7);

    await request(app.getHttpServer())
      .post('/v1/auth/email-otp/verify-email')
      .set('X-Forwarded-For', anyAddress())
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ email: credentials.email, otp: await emailedCode(app, credentials.email) })
      .expect(200);
  });

  it('rejects the wrong password', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/sign-in/email')
      .set('X-Forwarded-For', anyAddress())
      .send({ email: credentials.email, password: 'wrong-password' })
      .expect(401);
  });

  it('signs in and issues an HttpOnly session cookie', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/auth/sign-in/email')
      .set('X-Forwarded-For', anyAddress())
      .send({ email: credentials.email, password: credentials.password })
      .expect(200);

    cookie = response.headers['set-cookie'] as unknown as string[];

    expect(cookie.join(';')).toContain('HttpOnly');
  });

  it('reaches a protected Nest route with that session', async () => {
    const response = await request(app.getHttpServer()).get('/v1/me').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(currentUserSchema.parse(response.body)).toMatchObject({
      name: credentials.name,
      email: credentials.email,
      activeOrganizationId: null,
    });
  });

  // Decision 442: the dashboard's language is the person's, on their account.
  it('reads in English until the person chooses Nepali, and keeps only a language it knows', async () => {
    const me = async () =>
      currentUserSchema.parse(
        (await request(app.getHttpServer()).get('/v1/me').set('Cookie', cookie).expect(200)).body,
      );
    const choose = (language: string) =>
      request(app.getHttpServer())
        .patch('/v1/me')
        .set('Cookie', cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ language });

    expect((await me()).language).toBe('en');

    await choose('ne').expect(204);
    expect((await me()).language).toBe('ne');

    await choose('fr').expect(422);
    expect((await me()).language).toBe('ne');
  });

  it('changes its own name, by the rule sign-up holds a name to, and by no other route', async () => {
    const change = (body: object) =>
      request(app.getHttpServer())
        .patch('/v1/me')
        .set('Cookie', cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send(body);
    const name = async () =>
      currentUserSchema.parse(
        (await request(app.getHttpServer()).get('/v1/me').set('Cookie', cookie).expect(200)).body,
      ).name;

    await change({ name: '  Asha Gurung ' }).expect(204);
    expect(await name()).toBe('Asha Gurung');

    await change({ name: '' }).expect(422);
    await change({}).expect(422);
    await change({ name: 'Asha', email: 'someone@else.example' }).expect(422);
    expect(await name()).toBe('Asha Gurung');

    // Better Auth's own route would take a name the shared schema refuses.
    await request(app.getHttpServer())
      .post('/v1/auth/update-user')
      .set('Cookie', cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ name: 'Someone Else' })
      .expect(404);
    expect(await name()).toBe('Asha Gurung');
  });

  it('starts an account in the language its person chose on the sign-in page', async () => {
    const email = `nepali-${String(Date.now())}@example.com`;

    await request(app.getHttpServer())
      .post('/v1/auth/sign-up/email')
      .set('X-Forwarded-For', anyAddress())
      .set('Origin', DASHBOARD_ORIGIN)
      .set('Cookie', 'theme=dark; mela_language=ne')
      .send({ ...credentials, email })
      .expect(200);

    const user = await app.get(PrismaService).user.findUniqueOrThrow({ where: { email } });

    expect(user.language).toBe('ne');
  });

  it('stores the password as Argon2id', async () => {
    const account = await app
      .get(PrismaService)
      .account.findFirstOrThrow({ where: { user: { email: credentials.email } } });

    expect(account.password).toMatch(/^\$argon2id\$/);
  });

  it('rejects a password below the minimum length', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/sign-up/email')
      .set('X-Forwarded-For', anyAddress())
      .send({ ...credentials, email: 'short@example.com', password: 'a'.repeat(11) })
      .expect(422);
  });

  it('rejects a name the shared schema refuses', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/auth/sign-up/email')
      .set('X-Forwarded-For', anyAddress())
      .send({ ...credentials, email: 'long@example.com', name: 'a'.repeat(101) })
      .expect(422);

    expect(response.body).toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('makes no second account with the same email, and answers as for a new one', async () => {
    const before = await app.get(PrismaService).user.count({ where: { email: credentials.email } });
    const response = await request(app.getHttpServer())
      .post('/v1/auth/sign-up/email')
      .set('X-Forwarded-For', anyAddress())
      .send(credentials)
      .expect(200);

    // The same reply either way, so sign-up no longer says which addresses have accounts.
    expect(response.body).toMatchObject({ token: null });
    expect(await app.get(PrismaService).user.count({ where: { email: credentials.email } })).toBe(
      before,
    );
  });

  it('lets an allow-listed origin send credentials', async () => {
    const response = await request(app.getHttpServer())
      .options('/v1/auth/sign-in/email')
      .set('Origin', 'http://localhost:3001')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3001');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('gives any other origin no CORS access', async () => {
    const response = await request(app.getHttpServer())
      .options('/v1/auth/sign-in/email')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  // Decision 733: the storefront has no sign-in, and shares the dashboard's site.
  it('lets the storefront call, but never with credentials', async () => {
    const response = await request(app.getHttpServer())
      .options('/v1/checkouts')
      .set('Origin', STOREFRONT_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBe(STOREFRONT_ORIGIN);
    expect(response.headers['access-control-allow-credentials']).toBeUndefined();
  });

  it('reads a session sent from the storefront as signed out', async () => {
    await request(app.getHttpServer())
      .get('/v1/me')
      .set('Cookie', cookie)
      .set('Origin', STOREFRONT_ORIGIN)
      .expect(401);
    await request(app.getHttpServer())
      .get('/v1/me')
      .set('Cookie', cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .expect(200);
  });

  it('limits repeated sign-in attempts from one address', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/v1/auth/sign-in/email')
        .set('X-Forwarded-For', '203.0.113.7')
        .send({ email: credentials.email, password: 'wrong-password' });

    const statuses = await Promise.all(
      Array.from({ length: SIGN_IN_LIMIT + 2 }, async () => (await attempt()).status),
    );

    expect(statuses.filter((status) => status === 401)).toHaveLength(SIGN_IN_LIMIT);
    expect(statuses.filter((status) => status === 429)).toHaveLength(2);
  });

  it('counts attempts from each address separately', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/sign-in/email')
      .set('X-Forwarded-For', '203.0.113.8')
      .send({ email: credentials.email, password: 'wrong-password' })
      .expect(401);
  });

  it('ends the session on sign-out', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/sign-out')
      .set('Cookie', cookie)
      .set('Origin', 'http://localhost:3001')
      .expect(200);

    await request(app.getHttpServer()).get('/v1/me').set('Cookie', cookie).expect(401);
  });
});
