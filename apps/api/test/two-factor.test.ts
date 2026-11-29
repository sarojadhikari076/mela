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
  cookiesOf,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  signInByCode,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeGoogle } from './support/fake-google.js';
import { totpCode } from './support/totp.js';
import { enrolTwoFactor } from './support/two-factor.js';

// Before the imports, because the environment is read as the app's modules load. Google's client id
// is `GOOGLE_CLIENT_ID` in `fake-google.ts`, which a hoisted block can't import.
vi.hoisted(() => {
  process.env.TWO_FACTOR_REQUIRED = 'on';
  process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
  process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
});

/**
 * ADR 0015: nobody has a password, so two-step belongs to the session. A session made by a code
 * passes the authenticator app once before an owner's, an admin's, finance's or Mela staff's
 * protected work; a Google or Apple session passes as it is (decision 249).
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let google: ReturnType<typeof fakeGoogle>;

const http = () => request(app.getHttpServer());
const post = (path: string, cookie: string[] = []) =>
  http()
    .post(`/v1/auth${path}`)
    .set('Origin', DASHBOARD_ORIGIN)
    .set('X-Forwarded-For', anyAddress())
    .set('Cookie', cookie);

/** Another session for the same person, by a code, as a second browser or phone makes. */
const codeSession = async (account: Account) => cookiesOf(await signInByCode(app, account.email));

const twoFactorOf = async (cookie: string[]) =>
  currentUserSchema.parse((await http().get('/v1/me').set('Cookie', cookie).expect(200)).body)
    .twoFactor;

const refusalOf = (response: request.Response) =>
  problemSchema.safeParse(response.body).data?.code ?? null;

const TWO_STEP_REFUSALS = ['TWO_FACTOR_REQUIRED', 'TWO_STEP_NEEDED'];

const wrongCodeFor = (secret: string) => (totpCode(secret) === '000000' ? '111111' : '000000');

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  google = fakeGoogle(() => app);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await app.close();
});

describe('setting up the authenticator app', () => {
  it('needs no password, and is off until a code from the app confirms it', async () => {
    const account = await createAccount(app);
    const enabled = await post('/two-factor/enable', account.cookie).send({}).expect(200);

    expect(enabled.body).toMatchObject({
      totpURI: expect.stringContaining('otpauth://totp/') as string,
    });
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: account.id } })).twoFactorEnabled,
    ).toBe(false);
  });

  it('stores the secret and backup codes encrypted', async () => {
    const account = await createAccount(app);
    const { backupCodes } = await enrolTwoFactor(app, account);
    const row = await prisma.twoFactor.findFirstOrThrow({ where: { userId: account.id } });

    expect(backupCodes).toHaveLength(10);
    expect(row.backupCodes).not.toContain(backupCodes[0]);
    expect(row.verified).toBe(true);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: account.id } })).twoFactorEnabled,
    ).toBe(true);
  });

  it('passes the session that set it up', async () => {
    const account = await createAccount(app);

    expect(await twoFactorOf(account.cookie)).toEqual({
      enabled: false,
      enforced: true,
      passed: false,
    });

    await enrolTwoFactor(app, account);

    expect(await twoFactorOf(account.cookie)).toEqual({
      enabled: true,
      enforced: true,
      passed: true,
    });
  });

  it('asks for nothing at sign-in: a code signs in, and the session waits to pass', async () => {
    const account = await createAccount(app);

    await enrolTwoFactor(app, account);

    const signedIn = await signInByCode(app, account.email);

    expect(signedIn.body).not.toHaveProperty('twoFactorRedirect');
    expect(await twoFactorOf(cookiesOf(signedIn))).toEqual({
      enabled: true,
      enforced: true,
      passed: false,
    });
  });
});

describe('protected work for owners, admins and finance', () => {
  let owner: Account;
  let organizationId: string;
  let secret: string;
  let backupCodes: string[];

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
  const attempt = (path: string, cookie: string[]) =>
    http().post(path).set('Cookie', cookie).set('Origin', DASHBOARD_ORIGIN).send({});

  async function expectRefused(cookie: string[], code: string) {
    for (const path of protectedPaths()) {
      expect(refusalOf(await attempt(path, cookie).expect(403))).toBe(code);
    }
  }

  async function expectLetThrough(cookie: string[]) {
    for (const path of protectedPaths()) {
      expect(TWO_STEP_REFUSALS).not.toContain(refusalOf(await attempt(path, cookie)));
    }
  }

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

    const me = currentUserSchema.parse(
      (await http().get('/v1/me').set('Cookie', owner.cookie).expect(200)).body,
    );

    expect(me.twoFactor).toEqual({ enabled: false, enforced: true, passed: false });
    expect(needsTwoFactor(me, 'owner')).toBe(true);
  });

  it('asks an account without the app to set it up first', async () => {
    await expectRefused(owner.cookie, 'TWO_FACTOR_REQUIRED');
  });

  it('lets the session that set the app up through', async () => {
    ({ secret, backupCodes } = await enrolTwoFactor(app, owner));

    await expectLetThrough(owner.cookie);
  });

  it("asks each new code session for the app's code, and passes it once that is right", async () => {
    const session = await codeSession(owner);

    await expectRefused(session, 'TWO_STEP_NEEDED');

    await post('/two-factor/verify-totp', session)
      .send({ code: wrongCodeFor(secret) })
      .expect(401);
    await expectRefused(session, 'TWO_STEP_NEEDED');

    await post('/two-factor/verify-totp', session)
      .send({ code: totpCode(secret) })
      .expect(200);

    expect((await twoFactorOf(session)).passed).toBe(true);
    await expectLetThrough(session);
    // Passing one session passes no other.
    await expectRefused(await codeSession(owner), 'TWO_STEP_NEEDED');
  });

  it('passes a session with a backup code, each code once', async () => {
    const [code] = backupCodes;
    const first = await codeSession(owner);

    await post('/two-factor/verify-backup-code', first).send({ code }).expect(200);
    await expectLetThrough(first);

    const second = await codeSession(owner);

    await post('/two-factor/verify-backup-code', second).send({ code }).expect(401);
    await expectRefused(second, 'TWO_STEP_NEEDED');
  });

  /**
   * Whoever has the inbox has a code session. Reading the app's secret, making backup codes or
   * turning the app off from one would pass two-step with nothing but the code.
   */
  it("won't let a session that hasn't passed read the secret, make backup codes or turn it off", async () => {
    const session = await codeSession(owner);
    const uri = await post('/two-factor/get-totp-uri', session).send({});
    const codes = await post('/two-factor/generate-backup-codes', session).send({});
    const disabled = await post('/two-factor/disable', session).send({});

    expect([uri.status, codes.status, disabled.status]).toEqual([403, 403, 403]);
    expect(uri.body).not.toHaveProperty('totpURI');
    expect(codes.body).not.toHaveProperty('backupCodes');
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: owner.id } })).twoFactorEnabled,
    ).toBe(true);
    await expectRefused(session, 'TWO_STEP_NEEDED');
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

  describe('signed in with Google', () => {
    it('passes as it is, for an account Google made', async () => {
      const signedIn = await google.signIn({ email: `${randomUUID()}@example.com` }).expect(200);
      const cookie = cookiesOf(signedIn);
      const userId = (signedIn.body as { user: { id: string } }).user.id;

      await addMember(app, organizationId, { id: userId, email: '', cookie }, 'finance');

      expect(await twoFactorOf(cookie)).toEqual({ enabled: false, enforced: true, passed: true });
      await expectLetThrough(cookie);
    });

    it('passes as it is, for an account made by a code with the app set up', async () => {
      const finance = await createAccount(app);

      await addMember(app, organizationId, finance, 'finance');
      await enrolTwoFactor(app, finance);

      const signedIn = await google.signIn({ email: finance.email }).expect(200);

      expect((signedIn.body as { user: { id: string } }).user.id).toBe(finance.id);
      await expectLetThrough(cookiesOf(signedIn));
    });

    it('still passes once its account turns the app off', async () => {
      const admin = await createAccount(app);

      await addMember(app, organizationId, admin, 'admin');
      await enrolTwoFactor(app, admin);

      const signedIn = await google.signIn({ email: admin.email }).expect(200);
      // Better Auth replaces the session as the app goes off.
      const disabled = await post('/two-factor/disable', cookiesOf(signedIn)).send({}).expect(200);

      expect(await twoFactorOf(cookiesOf(disabled))).toMatchObject({
        enabled: false,
        passed: true,
      });
      await expectLetThrough(cookiesOf(disabled));
    });
  });
});

describe('the platform console (decision 270)', () => {
  let staff: Account;
  let secret: string;

  const overview = (cookie: string[]) => http().get('/v1/platform/overview').set('Cookie', cookie);

  beforeAll(async () => {
    staff = await createAccount(app);
    await prisma.user.update({ where: { id: staff.id }, data: { platformRole: 'SUPPORT' } });
  });

  it('answers staff without the app only to say it must be set up', async () => {
    expect(refusalOf(await overview(staff.cookie).expect(403))).toBe('TWO_FACTOR_REQUIRED');
  });

  it('opens to the session that set it up', async () => {
    ({ secret } = await enrolTwoFactor(app, staff));

    await overview(staff.cookie).expect(200);
  });

  it("asks a new code session for the app's code first", async () => {
    const session = await codeSession(staff);

    expect(refusalOf(await overview(session).expect(403))).toBe('TWO_STEP_NEEDED');
    await post('/two-factor/verify-totp', session)
      .send({ code: totpCode(secret) })
      .expect(200);
    await overview(session).expect(200);
  });

  it('opens to a Google session as it is', async () => {
    await overview(cookiesOf(await google.signIn({ email: staff.email }).expect(200))).expect(200);
  });
});

describe('turning it off', () => {
  it('needs no password from a session that passed', async () => {
    const account = await createAccount(app);

    await enrolTwoFactor(app, account);
    await post('/two-factor/disable', account.cookie).send({}).expect(200);

    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: account.id } })).twoFactorEnabled,
    ).toBe(false);
    expect(await prisma.twoFactor.count({ where: { userId: account.id } })).toBe(0);
  });
});
