import { currentUserSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  authRateLimit,
  cookiesOf,
  createAccount,
  DASHBOARD_ORIGIN,
  fromDashboard,
  signInByCode,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

// Before the imports, because the environment is read as the app's modules load. This file proves
// signing in by code has a limit, which is off for the rest of the suite.
vi.hoisted(() => {
  process.env.RATE_LIMITS = 'on';
});

// Each sign-in and sign-up comes from its own address, as across the suite, so another file using
// up the loopback address's limit can't reach these.

const STOREFRONT_ORIGIN = 'http://localhost:3000';
const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

const credentials = { name: 'Alex Organiser', email: 'alex@example.com' };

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

  it('signs up by an emailed code through the mounted handler, as a UUIDv7 user', async () => {
    const response = await signInByCode(app, credentials.email, {
      body: { name: credentials.name },
    });
    const { user } = response.body as { user: { id: string } };

    expect(user.id).toMatch(UUID_V7);

    cookie = cookiesOf(response);

    expect(cookie.join(';')).toContain('HttpOnly');
  });

  it('refuses a wrong code, and signs nobody in', async () => {
    const post = await fromDashboard(app);
    const email = `wrong-${String(Date.now())}@example.com`;

    await post('/email-otp/send-verification-otp').send({ email, type: 'sign-in' }).expect(200);

    const refused = await post('/sign-in/email-otp').send({ email, otp: '000000' }).expect(400);

    expect(cookiesOf(refused).join(';')).not.toMatch(/session_token=[^;]/);
    expect(await app.get(PrismaService).user.count({ where: { email } })).toBe(0);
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
    const post = await fromDashboard(app);

    await signInByCode(app, email, {
      via: (path) => post(path).set('Cookie', 'theme=dark; mela_language=ne'),
    });

    const user = await app.get(PrismaService).user.findUniqueOrThrow({ where: { email } });

    expect(user.language).toBe('ne');
  });

  it('signs in to the same account with each code, making no second one', async () => {
    const again = await signInByCode(app, credentials.email);

    expect(cookiesOf(again).join(';')).toMatch(/session_token=[^;]/);
    expect(await app.get(PrismaService).user.count({ where: { email: credentials.email } })).toBe(
      1,
    );
  });

  // ADR 0015: nobody has a password, so every route that would take or set one is closed.
  it('takes no password anywhere, signed in or not', async () => {
    const person = await createAccount(app);
    const post = await fromDashboard(app);
    const password = 'correct-horse-battery-staple';
    const attempts = [
      () => post('/sign-up/email').send({ name: 'Alex', email: `new-${person.email}`, password }),
      () => post('/sign-in/email').send({ email: person.email, password }),
      () => post('/request-password-reset').send({ email: person.email }),
      () => post('/reset-password').send({ token: 'made-up', newPassword: password }),
      () =>
        post('/change-password')
          .set('Cookie', person.cookie)
          .send({ currentPassword: password, newPassword: `${password}-2` }),
      () =>
        request(app.getHttpServer())
          .post('/v1/me/password')
          .set('Cookie', person.cookie)
          .set('Origin', DASHBOARD_ORIGIN)
          .send({ password }),
    ];

    for (const attempt of attempts) {
      const response = await attempt();

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
      expect(cookiesOf(response).join(';')).not.toMatch(/session_token=[^;]/);
    }

    expect(
      await app.get(PrismaService).account.count({ where: { providerId: 'credential' } }),
    ).toBe(0);
  });

  it('lets an allow-listed origin send credentials', async () => {
    const response = await request(app.getHttpServer())
      .options('/v1/auth/sign-in/email-otp')
      .set('Origin', 'http://localhost:3001')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3001');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('gives any other origin no CORS access', async () => {
    const response = await request(app.getHttpServer())
      .options('/v1/auth/sign-in/email-otp')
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

  it('limits repeated codes typed from one address', async () => {
    const limit = authRateLimit(app, '/sign-in/email-otp');
    const attempt = () =>
      request(app.getHttpServer())
        .post('/v1/auth/sign-in/email-otp')
        .set('X-Forwarded-For', '203.0.113.7')
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ email: credentials.email, otp: '000000' });

    const statuses = await Promise.all(
      Array.from({ length: limit + 2 }, async () => (await attempt()).status),
    );

    expect(statuses.filter((status) => status !== 429)).toHaveLength(limit);
    expect(statuses.filter((status) => status === 429)).toHaveLength(2);
  });

  it('counts attempts from each address separately', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/sign-in/email-otp')
      .set('X-Forwarded-For', '203.0.113.8')
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ email: credentials.email, otp: '000000' })
      .expect(400);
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
