import { randomInt, randomUUID } from 'node:crypto';

import {
  currentUserSchema,
  invitationSchema,
  needsTwoFactor,
  problemSchema,
  type InvitableRole,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { symmetricDecrypt } from 'better-auth/crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { SIGN_IN_CODE_REQUESTED_TOPIC } from '../src/modules/identity/index.js';
import { signInvitation } from '../src/modules/organizations/domain/invitation-token.js';
import { grantPlatformRole } from '../src/modules/platform-admin/application/grant-platform-role.js';

import {
  addMember,
  anyAddress,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fromMela } from './support/native-app.js';
import { enrolTwoFactor } from './support/two-factor.js';

// Before the imports, because the environment is read as the app's modules load.
vi.hoisted(() => {
  process.env.TWO_FACTOR_REQUIRED = 'on';
});

const NEW_PASSWORD = 'a-password-of-my-own-at-last';

/**
 * Decision 1058 (PPL-01): an account made by an emailed or texted code has no password. It buys
 * and signs in by code as before, but it must set a password, or connect Google or Apple, before
 * it can own an organisation, join a team or hold a Mela role; two-step then applies as to anyone.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let owner: Account;
let organizationId: string;
let platformAdmin: Account;

const http = () => request(app.getHttpServer());
const auth = (path: string, body: object) =>
  fromMela(http().post(`/v1/auth${path}`).set('X-Forwarded-For', anyAddress())).send(body);
const send = (method: 'post' | 'put', account: Account, path: string, body: object = {}) =>
  http()
    [method](`/v1${path}`)
    .set('Origin', DASHBOARD_ORIGIN)
    .set('Cookie', account.cookie)
    .send(body);
const codeOf = (body: unknown) => problemSchema.parse(body).code;
const metaOf = (body: unknown) => problemSchema.parse(body).meta;
const cookieOf = (response: request.Response) =>
  response.headers['set-cookie'] as unknown as string[];

/** The newest code queued for an address or a mobile, read as the worker would. */
async function queuedCode(field: 'email' | 'phone', value: string): Promise<string> {
  const row = await prisma.outboxEvent.findFirstOrThrow({
    where: { topic: SIGN_IN_CODE_REQUESTED_TOPIC, payload: { path: [field], equals: value } },
    orderBy: { id: 'desc' },
  });
  const { encryptedCode } = row.payload as { encryptedCode: string };

  return symmetricDecrypt({
    key: app.get(EnvService, { strict: false }).get('BETTER_AUTH_SECRET'),
    data: encryptedCode,
  });
}

/** A buyer signed in by an emailed code from Mela, as decision 1034 makes one. */
async function emailCodeSignIn(email: string): Promise<string[]> {
  await auth('/email-otp/send-verification-otp', { email, type: 'sign-in' }).expect(200);

  const signedIn = await auth('/sign-in/email-otp', {
    email,
    otp: await queuedCode('email', email),
  }).expect(200);

  return cookieOf(signedIn);
}

async function codeOnlyAccount(): Promise<Account> {
  const email = `buyer-${randomUUID()}@example.com`;
  const cookie = await emailCodeSignIn(email);
  const { id } = await prisma.user.findUniqueOrThrow({ where: { email } });

  return { id, email, cookie };
}

/** A buyer signed in by a texted code, whose account has a placeholder address. */
async function phoneOnlyAccount(): Promise<Account> {
  const local = `984${String(randomInt(1_000_000, 9_999_999))}`;

  await auth('/phone-number/send-otp', { phoneNumber: local, country: 'NP' }).expect(200);

  const signedIn = await auth('/phone-number/verify', {
    phoneNumber: local,
    country: 'NP',
    code: await queuedCode('phone', `+977${local}`),
  }).expect(200);
  const user = await prisma.user.findFirstOrThrow({ where: { phoneNumber: `+977${local}` } });

  return { id: user.id, email: user.email, cookie: cookieOf(signedIn) };
}

const createOrganisation = (account: Account) =>
  send('post', account, '/organizations', {
    name: 'Code Buyer Events',
    slug: `org-${randomUUID()}`,
    currency: 'GBP',
  });

const setPassword = (account: Account, password = NEW_PASSWORD) =>
  send('post', account, '/me/password', { password });

async function invitationFor(account: Account, role: InvitableRole): Promise<string> {
  const created = await send('post', owner, `/organizations/${organizationId}/invitations`, {
    email: account.email,
    role,
  }).expect(201);
  const { id } = invitationSchema.parse(created.body);
  const { tokenNonce } = await prisma.invitation.findUniqueOrThrow({ where: { id } });

  return signInvitation(id, tokenNonce, app.get(EnvService).get('BETTER_AUTH_SECRET'));
}

const accept = (account: Account, token: string) =>
  send('post', account, '/invitations/accept', { token });

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  owner = await createAccount(app);
  organizationId = (await createOrganization(app, owner)).id;
  await enrolTwoFactor(app, owner);
  platformAdmin = await createAccount(app);
  await prisma.user.update({ where: { id: platformAdmin.id }, data: { platformRole: 'ADMIN' } });
  await enrolTwoFactor(app, platformAdmin);
});

afterAll(async () => {
  await app.close();
});

describe('an account made by a code, without a way in', () => {
  it('is refused making an organisation, and told it can set a password', async () => {
    const buyer = await codeOnlyAccount();
    const refused = await createOrganisation(buyer).expect(403);

    expect(codeOf(refused.body)).toBe('SIGN_IN_METHOD_NEEDED');
    expect(metaOf(refused.body)).toEqual({ canSetPassword: true });
    expect(await prisma.member.count({ where: { userId: buyer.id } })).toBe(0);
  });

  it.each<InvitableRole>(['admin', 'finance', 'event_manager', 'door_staff', 'seller'])(
    'is refused joining a team as %s, and the invitation stays open',
    async (role) => {
      const buyer = await codeOnlyAccount();
      const token = await invitationFor(buyer, role);
      const refused = await accept(buyer, token).expect(403);

      expect(codeOf(refused.body)).toBe('SIGN_IN_METHOD_NEEDED');
      expect(await prisma.member.count({ where: { userId: buyer.id } })).toBe(0);
      expect(
        await prisma.invitation.count({ where: { email: buyer.email, status: 'pending' } }),
      ).toBe(1);
    },
  );

  it('is refused a Mela role, from the console and from the command line', async () => {
    const buyer = await codeOnlyAccount();
    const refused = await send('put', platformAdmin, `/platform/users/${buyer.id}/platform-role`, {
      role: 'SUPPORT',
      reason: 'Joining support for the launch',
    }).expect(403);

    expect(codeOf(refused.body)).toBe('SIGN_IN_METHOD_NEEDED');

    const fromCli = await grantPlatformRole(prisma, {
      email: buyer.email,
      role: 'ADMIN',
      operator: 'test',
    });

    expect(fromCli).toEqual({ status: 'NO_SIGN_IN_METHOD' });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: buyer.id } })).toMatchObject({
      platformRole: null,
    });
  });

  it('keeps signing in by code, and reaches its orders', async () => {
    const buyer = await codeOnlyAccount();
    const again = await emailCodeSignIn(buyer.email);

    await fromMela(http().get('/v1/account/orders').set('Cookie', again)).expect(200);
  });
});

describe('an account made by a code, once it has a way in', () => {
  it('sets a password, then signs in with it, owns an organisation and needs two-step', async () => {
    const buyer = await codeOnlyAccount();

    await setPassword(buyer).expect(204);

    const me = currentUserSchema.parse(
      (await http().get('/v1/me').set('Cookie', buyer.cookie).expect(200)).body,
    );

    expect(me.hasPassword).toBe(true);
    await http()
      .post('/v1/auth/sign-in/email')
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .send({ email: buyer.email, password: NEW_PASSWORD })
      .expect(200);

    const created = await createOrganisation(buyer).expect(201);
    const ownedId = (created.body as { id: string }).id;

    expect(needsTwoFactor(me, 'owner')).toBe(true);

    // Changing the team is one of the things an owner can't do on a password alone.
    const team = await send('post', buyer, `/organizations/${ownedId}/invitations`, {
      email: `door-${randomUUID()}@example.com`,
      role: 'door_staff',
    }).expect(403);

    expect(codeOf(team.body)).toBe('TWO_FACTOR_REQUIRED');
    // The address hears that its account has a password now.
    expect(
      await prisma.outboxEvent.count({
        where: { topic: 'password.changed', payload: { path: ['userId'], equals: buyer.id } },
      }),
    ).toBe(1);
  });

  it('joins a team as finance once it has a password', async () => {
    const buyer = await codeOnlyAccount();
    const token = await invitationFor(buyer, 'finance');

    await setPassword(buyer).expect(204);
    await accept(buyer, token).expect(200);
  });

  it('sets a password only once, and only one that meets the rules', async () => {
    const buyer = await codeOnlyAccount();

    expect(codeOf((await setPassword(buyer, 'short').expect(422)).body)).toBe('VALIDATION_FAILED');
    await setPassword(buyer).expect(204);
    expect(codeOf((await setPassword(buyer, 'another-long-password').expect(409)).body)).toBe(
      'PASSWORD_ALREADY_SET',
    );
  });

  it('may own an organisation once Google is connected, with no password to protect', async () => {
    const buyer = await codeOnlyAccount();

    await prisma.account.create({
      data: { userId: buyer.id, providerId: 'google', accountId: randomUUID() },
    });

    const created = await createOrganisation(buyer).expect(201);
    const ownedId = (created.body as { id: string }).id;

    // Google checks who it is (decision 249), so the team is theirs to change.
    await send('post', buyer, `/organizations/${ownedId}/invitations`, {
      email: `door-${randomUUID()}@example.com`,
      role: 'door_staff',
    }).expect(201);
  });

  it('made before this rule and already an owner, is stopped at the first protected action', async () => {
    const buyer = await codeOnlyAccount();

    await addMember(app, organizationId, buyer, 'admin');

    const refused = await send('post', buyer, `/organizations/${organizationId}/invitations`, {
      email: `door-${randomUUID()}@example.com`,
      role: 'door_staff',
    }).expect(403);

    expect(codeOf(refused.body)).toBe('SIGN_IN_METHOD_NEEDED');
  });
});

describe('an account made by a texted code', () => {
  it('is refused making an organisation, and has no address to set a password for', async () => {
    const buyer = await phoneOnlyAccount();
    const refused = await createOrganisation(buyer).expect(403);

    expect(codeOf(refused.body)).toBe('SIGN_IN_METHOD_NEEDED');
    expect(metaOf(refused.body)).toEqual({ canSetPassword: false });
    expect(codeOf((await setPassword(buyer).expect(409)).body)).toBe('EMAIL_ADDRESS_NEEDED');
  });
});

describe('an account with a password', () => {
  it('is unaffected: it makes an organisation and has no first password to set', async () => {
    const organiser = await createAccount(app);

    await createOrganisation(organiser).expect(201);
    expect(codeOf((await setPassword(organiser).expect(409)).body)).toBe('PASSWORD_ALREADY_SET');
  });
});
