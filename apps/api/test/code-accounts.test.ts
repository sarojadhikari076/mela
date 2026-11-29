import { randomInt, randomUUID } from 'node:crypto';

import { invitationSchema, problemSchema, type InvitableRole } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { signInvitation } from '../src/modules/organizations/domain/invitation-token.js';
import { grantPlatformRole } from '../src/modules/platform-admin/application/grant-platform-role.js';

import {
  anyAddress,
  cookiesOf,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  signInByCode,
  textedCode,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fromMela } from './support/native-app.js';
import { enrolTwoFactor } from './support/two-factor.js';

// Before the imports, because the environment is read as the app's modules load.
vi.hoisted(() => {
  process.env.TWO_FACTOR_REQUIRED = 'on';
});

/**
 * ADR 0015, replacing decision 1058: one account serves both sides, and every way in is a code, or
 * Google or Apple. An account made by a code, in Mela or on the storefront, makes an organisation,
 * joins a team or holds a Mela role as any other, and meets two-step at protected work as any other.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let owner: Account;
let organizationId: string;
let platformAdmin: Account;

const http = () => request(app.getHttpServer());
const auth = (path: string) =>
  fromMela(http().post(`/v1/auth${path}`).set('X-Forwarded-For', anyAddress()));
const send = (method: 'post' | 'put', account: Account, path: string, body: object = {}) =>
  http()
    [method](`/v1${path}`)
    .set('Origin', DASHBOARD_ORIGIN)
    .set('Cookie', account.cookie)
    .send(body);
const codeOf = (body: unknown) => problemSchema.parse(body).code;

/** A buyer signed up in Mela by an emailed code, as decision 1034 makes one. */
async function emailCodeAccount(): Promise<Account> {
  const email = `buyer-${randomUUID()}@example.com`;

  const signedIn = await signInByCode(app, email, { via: auth });

  return {
    id: (signedIn.body as { user: { id: string } }).user.id,
    email,
    cookie: cookiesOf(signedIn),
  };
}

/** A buyer signed up in Mela by a texted code, whose account has a placeholder address. */
async function phoneCodeAccount(): Promise<Account> {
  const local = `984${String(randomInt(1_000_000, 9_999_999))}`;

  await auth('/phone-number/send-otp').send({ phoneNumber: local, country: 'NP' }).expect(200);

  const signedIn = await auth('/phone-number/verify')
    .send({ phoneNumber: local, country: 'NP', code: await textedCode(app, `+977${local}`) })
    .expect(200);
  const { user } = signedIn.body as { user: { id: string; email: string } };

  return { id: user.id, email: user.email, cookie: cookiesOf(signedIn) };
}

const createOrganisation = (account: Account) =>
  send('post', account, '/organizations', {
    name: 'Code Buyer Events',
    slug: `org-${randomUUID()}`,
    currency: 'GBP',
  });

async function invitationFor(account: Account, role: InvitableRole): Promise<string> {
  const created = await send('post', owner, `/organizations/${organizationId}/invitations`, {
    email: account.email,
    role,
  }).expect(201);
  const { id } = invitationSchema.parse(created.body);
  const { tokenNonce } = await prisma.invitation.findUniqueOrThrow({ where: { id } });

  return signInvitation(id, tokenNonce, app.get(EnvService).get('BETTER_AUTH_SECRET'));
}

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

describe('an account made by an emailed code', () => {
  it('makes an organisation, and meets two-step at its first protected action', async () => {
    const buyer = await emailCodeAccount();
    const created = await createOrganisation(buyer).expect(201);
    const ownedId = (created.body as { id: string }).id;

    // Changing the team is one of the things an owner can't do on a code alone (decision 596).
    const team = await send('post', buyer, `/organizations/${ownedId}/invitations`, {
      email: `door-${randomUUID()}@example.com`,
      role: 'door_staff',
    }).expect(403);

    expect(codeOf(team.body)).toBe('TWO_FACTOR_REQUIRED');

    await enrolTwoFactor(app, buyer);
    await send('post', buyer, `/organizations/${ownedId}/invitations`, {
      email: `door-${randomUUID()}@example.com`,
      role: 'door_staff',
    }).expect(201);
  });

  it.each<InvitableRole>(['admin', 'finance', 'event_manager', 'door_staff', 'seller'])(
    'joins a team as %s by its invitation',
    async (role) => {
      const buyer = await emailCodeAccount();

      await send('post', buyer, '/invitations/accept', {
        token: await invitationFor(buyer, role),
      }).expect(200);

      expect(
        await prisma.member.findFirstOrThrow({ where: { organizationId, userId: buyer.id } }),
      ).toMatchObject({ role });
    },
  );

  it('is given a Mela role, from the console and from the command line', async () => {
    const [support, admin] = [await emailCodeAccount(), await emailCodeAccount()];

    await send('put', platformAdmin, `/platform/users/${support.id}/platform-role`, {
      role: 'SUPPORT',
      reason: 'Joining support for the launch',
    }).expect(204);
    expect(
      await grantPlatformRole(prisma, { email: admin.email, role: 'ADMIN', operator: 'test' }),
    ).toEqual({ status: 'GRANTED', before: null });
    expect(
      await prisma.user.findMany({
        where: { id: { in: [support.id, admin.id] } },
        select: { platformRole: true },
        orderBy: { platformRole: 'asc' },
      }),
    ).toEqual([{ platformRole: 'ADMIN' }, { platformRole: 'SUPPORT' }]);
  });
});

describe('an account made by a texted code', () => {
  it('makes an organisation too', async () => {
    const buyer = await phoneCodeAccount();

    await createOrganisation(buyer).expect(201);
    expect(await prisma.member.count({ where: { userId: buyer.id, role: 'owner' } })).toBe(1);
  });
});
