import type { INestApplication } from '@nestjs/common';
import { currentUserSchema, problemSchema } from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createHttpApp } from './support/create-http-app.js';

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
      .send(credentials)
      .expect(200);

    const { user } = response.body as { user: { id: string } };

    expect(user.id).toMatch(UUID_V7);
  });

  it('rejects the wrong password', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/sign-in/email')
      .send({ email: credentials.email, password: 'wrong-password' })
      .expect(401);
  });

  it('signs in and issues an HttpOnly session cookie', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/auth/sign-in/email')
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

  it('creates an organization and makes it active on the session', async () => {
    const created = await request(app.getHttpServer())
      .post('/v1/auth/organization/create')
      .set('Cookie', cookie)
      .send({ name: 'Riverside Festival', slug: 'riverside-festival' })
      .expect(200);

    const { id: organizationId } = created.body as { id: string };

    await request(app.getHttpServer())
      .post('/v1/auth/organization/set-active')
      .set('Cookie', cookie)
      .send({ organizationId })
      .expect(200);

    const me = await request(app.getHttpServer()).get('/v1/me').set('Cookie', cookie).expect(200);

    expect(organizationId).toMatch(UUID_V7);
    expect(me.body).toMatchObject({ activeOrganizationId: organizationId });
  });
});
