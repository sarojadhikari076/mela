import {
  currentUserSchema,
  memberListSchema,
  membershipListSchema,
  organizationSchema,
  problemSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

describe('organizations', () => {
  let app: INestApplication<App>;
  let owner: Account;
  let organization: { id: string; slug: string };

  beforeAll(async () => {
    app = await createHttpApp();
    owner = await createAccount(app);
    organization = await createOrganization(app, owner);
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (account: Account, body: object) =>
    request(app.getHttpServer())
      .post('/v1/organizations')
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(body);

  const get = (account: Account, path: string) =>
    request(app.getHttpServer()).get(path).set('Cookie', account.cookie);

  it('makes the creator its owner', async () => {
    const response = await get(owner, '/v1/organizations').expect(200);

    expect(membershipListSchema.parse(response.body).items).toEqual([
      expect.objectContaining({ id: organization.id, role: 'owner' }),
    ]);
  });

  it('lists only the organizations a user belongs to', async () => {
    const outsider = await createAccount(app);
    const response = await get(outsider, '/v1/organizations').expect(200);

    expect(membershipListSchema.parse(response.body).items).toEqual([]);
  });

  it('returns the memberships with who you are, so the dashboard needs one call', async () => {
    const member = await createAccount(app);
    const outsider = await createAccount(app);

    await addMember(app, organization.id, member, 'finance');

    const mine = currentUserSchema.parse((await get(member, '/v1/me').expect(200)).body);
    const theirs = currentUserSchema.parse((await get(outsider, '/v1/me').expect(200)).body);

    expect(mine.memberships).toEqual([
      expect.objectContaining({ id: organization.id, role: 'finance', suspension: null }),
    ]);
    expect(theirs.memberships).toEqual([]);
  });

  it('sets the currency and home zone from the country it is set up in', async () => {
    const founder = await createAccount(app);
    const slug = `nepal-${organization.id}`;
    const response = await post(founder, { name: 'Nepal', slug, country: 'NP' }).expect(201);

    expect(organizationSchema.parse(response.body)).toMatchObject({
      country: 'NP',
      currency: 'NPR',
      timeZone: 'Asia/Kathmandu',
    });
  });

  it('keeps a currency chosen with the country, and a currency alone picks its country', async () => {
    const founder = await createAccount(app);
    const chosen = await post(founder, {
      name: 'Dublin',
      slug: `dublin-${organization.id}`,
      country: 'IE',
      currency: 'GBP',
    }).expect(201);
    const legacy = await post(founder, {
      name: 'Sydney',
      slug: `sydney-${organization.id}`,
      currency: 'AUD',
    }).expect(201);

    expect(organizationSchema.parse(chosen.body)).toMatchObject({
      country: 'IE',
      currency: 'GBP',
      timeZone: 'Europe/Dublin',
    });
    expect(organizationSchema.parse(legacy.body)).toMatchObject({
      country: 'AU',
      timeZone: 'Australia/Sydney',
    });
  });

  it('refuses a country Mela does not set up in', async () => {
    const response = await post(owner, {
      name: 'Tokyo',
      slug: `tokyo-${organization.id}`,
      country: 'JP',
    }).expect(422);

    expect(problemSchema.parse(response.body).meta).toMatchObject({
      fields: [expect.objectContaining({ path: 'country' })],
    });
  });

  it('rejects an invalid slug, listing the field', async () => {
    const response = await post(owner, { name: 'Bad', slug: 'Not A Slug', currency: 'GBP' }).expect(
      422,
    );

    expect(problemSchema.parse(response.body)).toMatchObject({
      code: 'VALIDATION_FAILED',
      meta: { fields: [expect.objectContaining({ path: 'slug' })] },
    });
  });

  it('refuses a slug that is already taken', async () => {
    const response = await post(owner, {
      name: 'Copy',
      slug: organization.slug,
      currency: 'GBP',
    }).expect(409);

    expect(problemSchema.parse(response.body).code).toBe('ORGANIZATION_SLUG_TAKEN');
  });

  it('lets exactly one of two parallel requests claim a slug', async () => {
    const body = { name: 'Race', slug: `race-${organization.id}`, currency: 'GBP' };
    const responses = await Promise.all([post(owner, body), post(owner, body)]);

    expect(responses.map(({ status }) => status).sort((first, second) => first - second)).toEqual([
      201, 409,
    ]);
  });

  it('refuses a cookie-authenticated mutation from an unknown origin', async () => {
    await request(app.getHttpServer())
      .post('/v1/organizations')
      .set('Cookie', owner.cookie)
      .set('Origin', 'https://evil.example')
      .send({ name: 'Evil', slug: 'evil-org' })
      .expect(403);
  });

  it('refuses a cookie-authenticated mutation with no origin', async () => {
    await request(app.getHttpServer())
      .post('/v1/organizations')
      .set('Cookie', owner.cookie)
      .send({ name: 'Evil', slug: 'evil-org' })
      .expect(403);
  });

  it('returns an organization to its members, and hides it from everyone else', async () => {
    const outsider = await createAccount(app);
    const response = await get(owner, `/v1/organizations/${organization.id}`).expect(200);

    expect(organizationSchema.parse(response.body).slug).toBe(organization.slug);

    const hidden = await get(outsider, `/v1/organizations/${organization.id}`).expect(404);

    expect(problemSchema.parse(hidden.body).code).toBe('ORGANIZATION_NOT_FOUND');
  });

  describe('renaming', () => {
    const rename = (account: Account, name: string, id = organization.id) =>
      request(app.getHttpServer())
        .patch(`/v1/organizations/${id}`)
        .set('Cookie', account.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ name });

    const entries = (organizationId: string) =>
      app
        .get(PrismaService)
        .auditLog.findMany({ where: { organizationId, action: 'ORGANIZATION_RENAMED' } });

    it('changes the name, keeps the address, and records who did it', async () => {
      const renaming = await createAccount(app);
      const own = await createOrganization(app, renaming);

      const response = await rename(renaming, '  Riverside Events Ltd  ', own.id).expect(200);

      // Trimmed by the contract, so a stray space can't reach a ticket email.
      expect(organizationSchema.parse(response.body)).toMatchObject({
        name: 'Riverside Events Ltd',
        slug: own.slug,
      });

      const [entry] = await entries(own.id);

      expect(entry).toMatchObject({
        targetLabel: 'Riverside Events Ltd',
        after: { name: 'Riverside Events Ltd' },
      });
    });

    it('records nothing when the same name is saved again', async () => {
      const renaming = await createAccount(app);
      const own = await createOrganization(app, renaming);

      await rename(renaming, 'Harbour Sound', own.id).expect(200);
      await rename(renaming, 'Harbour Sound', own.id).expect(200);

      expect(await entries(own.id)).toHaveLength(1);
    });

    it('lets an admin rename, and refuses every other role', async () => {
      const renaming = await createAccount(app);
      const own = await createOrganization(app, renaming);
      const admin = await createAccount(app);
      const finance = await createAccount(app);
      const manager = await createAccount(app);

      await addMember(app, own.id, admin, 'admin');
      await addMember(app, own.id, finance, 'finance');
      await addMember(app, own.id, manager, 'event_manager');

      await rename(admin, 'Admin Renamed', own.id).expect(200);
      await rename(finance, 'Finance Renamed', own.id).expect(403);
      await rename(manager, 'Manager Renamed', own.id).expect(403);
    });

    it('refuses an empty name and one that is too long', async () => {
      await rename(owner, '   ').expect(422);
      await rename(owner, 'x'.repeat(101)).expect(422);
    });

    it("hides another organization's rename behind a missing organization", async () => {
      const outsider = await createAccount(app);

      await rename(outsider, 'Not Yours').expect(404);
    });
  });

  it('treats a malformed id as a missing organization', async () => {
    await get(owner, '/v1/organizations/not-a-uuid').expect(404);
  });

  it('shows members to owners and admins', async () => {
    const admin = await createAccount(app);

    await addMember(app, organization.id, admin, 'admin');

    for (const account of [owner, admin]) {
      const response = await get(account, `/v1/organizations/${organization.id}/members`).expect(
        200,
      );
      const { items } = memberListSchema.parse(response.body);

      expect(items.map(({ email }) => email)).toEqual(
        expect.arrayContaining([owner.email, admin.email]),
      );
    }
  });

  it('searches and filters the member list, and pages it', async () => {
    const path = `/v1/organizations/${organization.id}/members`;
    const finance = await createAccount(app);

    await addMember(app, organization.id, finance, 'finance');

    const list = async (query: string) =>
      memberListSchema.parse((await get(owner, `${path}?${query}`).expect(200)).body);

    await expect(list(`q=${finance.email}`)).resolves.toMatchObject({ total: 1 });
    await expect(list('role=finance')).resolves.toMatchObject({ page: 1 });
    expect((await list('role=finance')).items.every(({ role }) => role === 'finance')).toBe(true);
    expect((await list('pageSize=1')).items).toHaveLength(1);
    expect((await list('pageSize=1')).total).toBeGreaterThan(1);
  });

  it.each(['event_manager', 'finance', 'door_staff'] as const)(
    'forbids %s from the member list',
    async (role) => {
      const member = await createAccount(app);

      await addMember(app, organization.id, member, role);

      const response = await get(member, `/v1/organizations/${organization.id}/members`).expect(
        403,
      );

      expect(problemSchema.parse(response.body).code).toBe('FORBIDDEN');
    },
  );

  it("never returns another organization's members", async () => {
    const otherOwner = await createAccount(app);
    const other = await createOrganization(app, otherOwner);
    const response = await get(otherOwner, `/v1/organizations/${other.id}/members`).expect(200);

    expect(memberListSchema.parse(response.body).items.map(({ email }) => email)).toEqual([
      otherOwner.email,
    ]);
  });

  it('closes the organization routes Better Auth would otherwise expose', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/organization/create')
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ name: 'Bypass', slug: 'bypass-org' })
      .expect(404);
  });

  it('sets an active organization only for its members', async () => {
    const outsider = await createAccount(app);
    const setActive = (account: Account) =>
      request(app.getHttpServer())
        .post('/v1/auth/organization/set-active')
        .set('Cookie', account.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ organizationId: organization.id });

    await setActive(owner).expect(200);
    await setActive(outsider).expect(403);

    const me = await get(owner, '/v1/me').expect(200);

    expect(me.body).toMatchObject({ activeOrganizationId: organization.id });
  });

  it('refuses an unknown role at the database', async () => {
    const account = await createAccount(app);

    await expect(
      app.get(PrismaService).member.create({
        data: { organizationId: organization.id, userId: account.id, role: 'superuser' },
      }),
    ).rejects.toThrow();
  });
});
