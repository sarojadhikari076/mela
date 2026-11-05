import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import { PASSWORD_CHANGED_TOPIC } from '../src/modules/identity/application/password-email.handler.js';

import { anyAddress, createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const OLD_PASSWORD = 'correct-horse-battery-staple';
const NEW_PASSWORD = 'a-brand-new-long-password';

describe('changing a password while signed in', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const http = () => request(app.getHttpServer());

  function signIn(email: string, password: string) {
    return http()
      .post('/v1/auth/sign-in/email')
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .send({ email, password });
  }

  function change(account: Account, body: object) {
    return http()
      .post('/v1/auth/change-password')
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .send(body);
  }

  const changedEmails = (account: Account) =>
    prisma.outboxEvent.count({
      where: { topic: PASSWORD_CHANGED_TOPIC, payload: { path: ['userId'], equals: account.id } },
    });

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('changes it, keeps this session, signs out every other one, and emails the person', async () => {
    const account = await createAccount(app);
    const other = await signIn(account.email, OLD_PASSWORD).expect(200);
    const otherCookie = other.headers['set-cookie'] as unknown as string[];

    // The client asks to keep other sessions, and the API signs them out anyway.
    const response = await change(account, {
      currentPassword: OLD_PASSWORD,
      newPassword: NEW_PASSWORD,
      revokeOtherSessions: false,
    }).expect(200);
    const renewed = (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

    await http()
      .get('/v1/me')
      .set('Cookie', renewed.length > 0 ? renewed : account.cookie)
      .expect(200);
    await http().get('/v1/me').set('Cookie', otherCookie).expect(401);
    await signIn(account.email, OLD_PASSWORD).expect(401);
    await signIn(account.email, NEW_PASSWORD).expect(200);
    expect(await changedEmails(account)).toBe(1);
  });

  it('refuses a wrong current password, and changes nothing', async () => {
    const account = await createAccount(app);
    const response = await change(account, {
      currentPassword: 'not-the-right-password',
      newPassword: NEW_PASSWORD,
    }).expect(400);

    expect((response.body as { code?: string }).code).toBe('INVALID_PASSWORD');
    await signIn(account.email, OLD_PASSWORD).expect(200);
    expect(await changedEmails(account)).toBe(0);
  });

  it('refuses a short password, and the same password again', async () => {
    const account = await createAccount(app);

    await change(account, { currentPassword: OLD_PASSWORD, newPassword: 'short' }).expect(422);

    const same = await change(account, {
      currentPassword: OLD_PASSWORD,
      newPassword: OLD_PASSWORD,
    }).expect(422);

    expect((same.body as { code?: string }).code).toBe('PASSWORD_UNCHANGED');
    expect(await changedEmails(account)).toBe(0);
  });

  it('needs a session', async () => {
    await http()
      .post('/v1/auth/change-password')
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD })
      .expect(401);
  });

  it('refuses another site', async () => {
    const account = await createAccount(app);

    await http()
      .post('/v1/auth/change-password')
      .set('Cookie', account.cookie)
      .set('Origin', 'https://evil.example')
      .send({ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD })
      .expect(403);
    await signIn(account.email, OLD_PASSWORD).expect(200);
  });
});
