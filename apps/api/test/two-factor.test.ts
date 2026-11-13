import { randomUUID } from 'node:crypto';

import { currentUserSchema, needsTwoFactor, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  anyAddress,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { secretFrom, totpCode } from './support/totp.js';

// Before the imports, because the environment is read as the app's modules load.
vi.hoisted(() => {
  process.env.TWO_FACTOR_REQUIRED = 'on';
});

const PASSWORD = 'correct-horse-battery-staple';

type Enrolment = { totpURI: string; backupCodes: string[] };

const cookiesOf = (response: request.Response) =>
  (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

describe('two-factor sign-in', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const http = () => request(app.getHttpServer());
  const post = (path: string, cookie: string[] = []) =>
    http()
      .post(`/v1/auth${path}`)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .set('Cookie', cookie);

  async function enrol(account: Account): Promise<{ secret: string; backupCodes: string[] }> {
    const response = await post('/two-factor/enable', account.cookie)
      .send({ password: PASSWORD })
      .expect(200);
    const { totpURI, backupCodes } = response.body as Enrolment;
    const secret = secretFrom(totpURI);

    // The session is replaced when the factor is confirmed, so the account carries the new one.
    const verified = await post('/two-factor/verify-totp', account.cookie)
      .send({ code: totpCode(secret) })
      .expect(200);

    account.cookie = cookiesOf(verified);

    return { secret, backupCodes };
  }

  function signIn(email: string) {
    return post('/sign-in/email').send({ email, password: PASSWORD }).expect(200);
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('enrolling', () => {
    it('needs the password', async () => {
      const account = await createAccount(app);

      await post('/two-factor/enable', account.cookie)
        .send({ password: 'wrong-password' })
        .expect(400);
    });

    it("isn't switched on until a code from the app is confirmed", async () => {
      const account = await createAccount(app);

      await post('/two-factor/enable', account.cookie).send({ password: PASSWORD }).expect(200);

      const user = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });

      expect(user.twoFactorEnabled).toBe(false);

      // Signing in still works with the password alone, because nothing was confirmed.
      const response = await signIn(account.email);

      expect(response.body).not.toHaveProperty('twoFactorRedirect');
    });

    it('stores the secret and backup codes encrypted', async () => {
      const account = await createAccount(app);
      const { backupCodes } = await enrol(account);

      const row = await prisma.twoFactor.findFirstOrThrow({ where: { userId: account.id } });

      expect(backupCodes).toHaveLength(10);
      expect(row.backupCodes).not.toContain(backupCodes[0]);
      expect(row.verified).toBe(true);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: account.id } })).twoFactorEnabled,
      ).toBe(true);
    });
  });

  describe('signing in', () => {
    let account: Account;
    let secret: string;
    let backupCodes: string[];

    beforeAll(async () => {
      account = await createAccount(app);
      ({ secret, backupCodes } = await enrol(account));
    });

    it('asks for a code and issues no session', async () => {
      const response = await signIn(account.email);
      const cookies = cookiesOf(response).join(';');

      expect(response.body).toMatchObject({ twoFactorRedirect: true });
      expect(cookies).not.toMatch(/session_token=[^;]+/);

      await http().get('/v1/me').set('Cookie', cookiesOf(response)).expect(401);
    });

    it('refuses a wrong code', async () => {
      const challenge = await signIn(account.email);

      await post('/two-factor/verify-totp', cookiesOf(challenge))
        .send({ code: '000000' === totpCode(secret) ? '111111' : '000000' })
        .expect(401);
    });

    it('signs in with a code from the app', async () => {
      const challenge = await signIn(account.email);
      const verified = await post('/two-factor/verify-totp', cookiesOf(challenge))
        .send({ code: totpCode(secret) })
        .expect(200);

      const me = await http().get('/v1/me').set('Cookie', cookiesOf(verified)).expect(200);

      expect(currentUserSchema.parse(me.body).twoFactor.enabled).toBe(true);
    });

    it('takes each backup code once', async () => {
      const [code] = backupCodes;
      const first = await signIn(account.email);

      await post('/two-factor/verify-backup-code', cookiesOf(first)).send({ code }).expect(200);

      const second = await signIn(account.email);

      await post('/two-factor/verify-backup-code', cookiesOf(second)).send({ code }).expect(401);
    });

    it("can't be skipped by calling a route without the code", async () => {
      const challenge = await signIn(account.email);

      await http().get('/v1/organizations').set('Cookie', cookiesOf(challenge)).expect(401);
    });
  });

  describe('required for owners, admins and finance', () => {
    let owner: Account;
    let organizationId: string;

    beforeAll(async () => {
      owner = await createAccount(app);
      ({ id: organizationId } = await createOrganization(app, owner));
    });

    // Made one at a time: supertest opens a listener for each as it is built.
    const protectedPaths = () => [
      `/v1/organizations/${organizationId}/invitations`,
      `/v1/organizations/${organizationId}/orders/${randomUUID()}/refunds`,
      `/v1/organizations/${organizationId}/stripe/onboarding-link`,
    ];
    const attempt = (path: string) =>
      http().post(path).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN).send({});

    // Decision 596: a new organiser builds their first event before any authenticator is asked for.
    it('lets them read and build without it', async () => {
      await http()
        .get(`/v1/organizations/${organizationId}/members`)
        .set('Cookie', owner.cookie)
        .expect(200);
      await http()
        .get(`/v1/organizations/${organizationId}/events`)
        .set('Cookie', owner.cookie)
        .expect(200);

      const me = await http().get('/v1/me').set('Cookie', owner.cookie).expect(200);
      const user = currentUserSchema.parse(me.body);

      expect(user.twoFactor).toEqual({ enabled: false, enforced: true });
      expect(needsTwoFactor(user, 'owner')).toBe(true);
    });

    it('refuses to move money or change the team until it is on, and says why', async () => {
      for (const path of protectedPaths()) {
        const response = await attempt(path).expect(403);

        expect(problemSchema.parse(response.body).code).toBe('TWO_FACTOR_REQUIRED');
      }
    });

    it('lets them through once it is on', async () => {
      await enrol(owner);

      for (const path of protectedPaths()) {
        const response = await attempt(path);

        expect(problemSchema.safeParse(response.body).data?.code).not.toBe('TWO_FACTOR_REQUIRED');
      }
    });

    it("doesn't ask event managers or door staff", async () => {
      const manager = await createAccount(app);

      await addMember(app, organizationId, manager, 'event_manager');

      await http()
        .get(`/v1/organizations/${organizationId}/events`)
        .set('Cookie', manager.cookie)
        .expect(200);

      const me = await http().get('/v1/me').set('Cookie', manager.cookie).expect(200);

      expect(needsTwoFactor(currentUserSchema.parse(me.body), 'event_manager')).toBe(false);
    });

    it("doesn't ask someone with no password, whose provider signed them in", async () => {
      const finance = await createAccount(app);

      await addMember(app, organizationId, finance, 'finance');
      await prisma.account.updateMany({
        where: { userId: finance.id, providerId: 'credential' },
        data: { providerId: 'google', accountId: `google-${finance.id}`, password: null },
      });

      await http()
        .get(`/v1/organizations/${organizationId}`)
        .set('Cookie', finance.cookie)
        .expect(200);
    });
  });

  describe('turning it off', () => {
    it('needs the password', async () => {
      const account = await createAccount(app);

      await enrol(account);
      await post('/two-factor/disable', account.cookie)
        .send({ password: 'wrong-password' })
        .expect(400);
      await post('/two-factor/disable', account.cookie).send({ password: PASSWORD }).expect(200);

      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: account.id } })).twoFactorEnabled,
      ).toBe(false);
    });
  });
});
