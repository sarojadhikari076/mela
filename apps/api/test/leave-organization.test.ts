import { myOrganizationListSchema, problemSchema } from '@mela/contracts';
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

/**
 * Account › Organisations (decision 848): a person leaves an organisation they belong to, and
 * nobody else's; an organisation is never left without an owner.
 */
let app: INestApplication<App>;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
});

afterAll(async () => {
  await app.close();
});

const leave = (account: Account, organizationId: string) =>
  request(app.getHttpServer())
    .delete(`/v1/me/organizations/${organizationId}`)
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN);

const mine = async (account: Account) =>
  myOrganizationListSchema.parse(
    (
      await request(app.getHttpServer())
        .get('/v1/me/organizations')
        .set('Cookie', account.cookie)
        .expect(200)
    ).body,
  ).items;

describe('leaving an organisation', () => {
  it('lists each organisation with the role held, and whether this person is its only owner', async () => {
    const owner = await createAccount(app);
    const partner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    expect(await mine(owner)).toEqual([
      expect.objectContaining({ id, role: 'owner', isOnlyOwner: true }),
    ]);

    await addMember(app, id, partner, 'owner');

    expect(await mine(owner)).toEqual([expect.objectContaining({ id, isOnlyOwner: false })]);
  });

  it('takes a member off the team, with their event assignments, and records it', async () => {
    const owner = await createAccount(app);
    const manager = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await addMember(app, id, manager, 'event_manager');
    await leave(manager, id).expect(204);

    expect(await prisma.member.count({ where: { organizationId: id, userId: manager.id } })).toBe(
      0,
    );
    expect(
      await prisma.eventStaff.count({ where: { organizationId: id, userId: manager.id } }),
    ).toBe(0);
    expect(
      await prisma.auditLog.findFirst({ where: { organizationId: id, action: 'MEMBER_LEFT' } }),
    ).toMatchObject({ before: { role: 'event_manager' } });
    // And the organisation is closed to them now, as to anyone outside it.
    await request(app.getHttpServer())
      .get(`/v1/organizations/${id}`)
      .set('Cookie', manager.cookie)
      .expect(404);
    expect(await mine(manager)).toEqual([]);
  });

  it('refuses the only owner, who stays', async () => {
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    const refused = await leave(owner, id).expect(409);

    expect(problemSchema.parse(refused.body).code).toBe('LAST_OWNER');
    expect(await prisma.member.count({ where: { organizationId: id, userId: owner.id } })).toBe(1);
  });

  it('lets an owner go when another owner stays', async () => {
    const owner = await createAccount(app);
    const partner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await addMember(app, id, partner, 'owner');
    await leave(owner, id).expect(204);

    expect(await mine(partner)).toEqual([expect.objectContaining({ id, isOnlyOwner: true })]);
  });

  it('leaves two owners leaving at once with one of them still there', async () => {
    const owner = await createAccount(app);
    const partner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await addMember(app, id, partner, 'owner');

    const answers = await Promise.all([leave(owner, id), leave(partner, id)]);

    expect(answers.map(({ status }) => status).sort((a, b) => a - b)).toEqual([204, 409]);
    expect(await prisma.member.count({ where: { organizationId: id, role: 'owner' } })).toBe(1);
  });

  it('can’t touch an organisation the person isn’t in, or anyone else’s place in it', async () => {
    const owner = await createAccount(app);
    const outsider = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    const refused = await leave(outsider, id).expect(404);

    expect(problemSchema.parse(refused.body).code).toBe('MEMBER_NOT_FOUND');
    await leave(outsider, 'not-an-organisation').expect(404);
    expect(await prisma.member.count({ where: { organizationId: id } })).toBe(1);
  });

  it('is closed to anyone signed out', async () => {
    await request(app.getHttpServer()).get('/v1/me/organizations').expect(401);
    await request(app.getHttpServer())
      .delete('/v1/me/organizations/01900000-0000-7000-8000-000000000000')
      .set('Origin', DASHBOARD_ORIGIN)
      .expect(401);
  });
});
