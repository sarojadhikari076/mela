import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import {
  PASSWORD_CHANGED_TOPIC,
  PASSWORD_RESET_REQUESTED_TOPIC,
  PasswordEmailHandler,
} from '../src/modules/identity/application/password-email.handler.js';
import { UserDirectory } from '../src/modules/identity/index.js';

import { anyAddress, createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { NO_REGISTRY } from './support/handlers.js';
import { fromTheApp } from './support/native-app.js';

const OLD_PASSWORD = 'correct-horse-battery-staple';
const NEW_PASSWORD = 'a-brand-new-long-password';
const SAME_ANSWER = { status: true };

describe('forgotten passwords', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let handler: PasswordEmailHandler;
  const { sender, sent, reset } = fakeEmails();

  const http = () => request(app.getHttpServer());
  const post = (path: string, body: object) =>
    http()
      .post(`/v1/auth${path}`)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .send(body);

  const requestReset = (email: string) =>
    post('/request-password-reset', { email, redirectTo: `${DASHBOARD_ORIGIN}/reset-password` });

  /** What the worker does with the outbox row, so the token comes from the email, as a person's. */
  async function emailedToken(account: Account): Promise<string> {
    const row = await prisma.outboxEvent.findFirstOrThrow({
      where: {
        topic: PASSWORD_RESET_REQUESTED_TOPIC,
        payload: { path: ['userId'], equals: account.id },
      },
      orderBy: { createdAt: 'desc' },
    });

    await handler.handleResetRequested(row.payload);

    const email = sent.at(-1);
    const link = /href="([^"]+\/reset-password#[^"]+)"/.exec(email?.html ?? '')?.[1];

    expect(email?.to).toBe(account.email);
    expect(link).toBeDefined();

    return new URL(link ?? '').hash.slice(1);
  }

  function signIn(email: string, password: string) {
    return post('/sign-in/email', { email, password });
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    handler = new PasswordEmailHandler(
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

  it('answers the same for an address nobody has, and sends nothing', async () => {
    const before = await prisma.outboxEvent.count({
      where: { topic: PASSWORD_RESET_REQUESTED_TOPIC },
    });
    const response = await requestReset('nobody-at-all@example.com').expect(200);

    expect(response.body).toMatchObject(SAME_ANSWER);
    expect(
      await prisma.outboxEvent.count({ where: { topic: PASSWORD_RESET_REQUESTED_TOPIC } }),
    ).toBe(before);
  });

  it('emails a link that sets a new password, signs out everywhere, and works once', async () => {
    const account = await createAccount(app);
    const response = await requestReset(account.email).expect(200);

    expect(response.body).toMatchObject(SAME_ANSWER);

    const token = await emailedToken(account);

    await post('/reset-password', { token, newPassword: NEW_PASSWORD }).expect(200);

    // The session from before the reset no longer works.
    await http().get('/v1/me').set('Cookie', account.cookie).expect(401);
    await signIn(account.email, OLD_PASSWORD).expect(401);
    await signIn(account.email, NEW_PASSWORD).expect(200);

    await post('/reset-password', { token, newPassword: 'yet-another-long-password' }).expect(400);
  });

  it('takes the request and the new password from Mela Business, and emails the same link', async () => {
    const account = await createAccount(app);
    const fromApp = (path: string, body: object) =>
      fromTheApp(http().post(`/v1/auth${path}`).set('X-Forwarded-For', anyAddress())).send(body);

    // No `redirectTo`: the link is always the dashboard's page until the app answers it (992).
    await fromApp('/request-password-reset', { email: account.email }).expect(200);

    const token = await emailedToken(account);

    await fromApp('/reset-password', { token, newPassword: NEW_PASSWORD }).expect(200);
    await signIn(account.email, NEW_PASSWORD).expect(200);
  });

  it('keeps the token out of the outbox and the database in readable form', async () => {
    const account = await createAccount(app);

    await requestReset(account.email).expect(200);

    const token = await emailedToken(account);
    const rows = await prisma.outboxEvent.findMany({
      where: { topic: PASSWORD_RESET_REQUESTED_TOPIC },
    });
    const verifications = await prisma.verification.findMany();

    expect(JSON.stringify(rows)).not.toContain(token);
    expect(JSON.stringify(verifications)).not.toContain(token);
  });

  it('refuses a made-up token and a short password', async () => {
    await post('/reset-password', { token: 'made-up-token', newPassword: NEW_PASSWORD }).expect(
      400,
    );

    const account = await createAccount(app);

    await requestReset(account.email).expect(200);
    await post('/reset-password', {
      token: await emailedToken(account),
      newPassword: 'short',
    }).expect(400);
  });

  it('tells the person their password changed', async () => {
    const account = await createAccount(app);

    await requestReset(account.email).expect(200);
    await post('/reset-password', {
      token: await emailedToken(account),
      newPassword: NEW_PASSWORD,
    }).expect(200);

    const row = await prisma.outboxEvent.findFirstOrThrow({
      where: { topic: PASSWORD_CHANGED_TOPIC, payload: { path: ['userId'], equals: account.id } },
    });

    await handler.handlePasswordChanged(row.payload);

    expect(sent.at(-1)).toMatchObject({
      to: account.email,
      subject: 'Your Mela password was changed',
    });
  });

  it('gives someone who only uses Google a password', async () => {
    const account = await createAccount(app);

    await prisma.account.updateMany({
      where: { userId: account.id, providerId: 'credential' },
      data: { providerId: 'google', accountId: `google-${account.id}`, password: null },
    });
    await requestReset(account.email).expect(200);
    await post('/reset-password', {
      token: await emailedToken(account),
      newPassword: NEW_PASSWORD,
    }).expect(200);

    await signIn(account.email, NEW_PASSWORD).expect(200);
  });
});
