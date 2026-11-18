import { auditListSchema, problemSchema } from '@mela/contracts';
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
import { eventPayload } from './support/payloads.js';

/**
 * Decision 767: a person deletes their own account. Refused while they are the only owner of an
 * organisation with an event to come, a booking ahead or a payout on its way; otherwise their
 * name and address go, every session ends, and each team they were on records that they left.
 */
describe('deleting your own account', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const remove = (account: Account, confirmEmail = account.email) =>
    request(app.getHttpServer())
      .delete('/v1/me')
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ confirmEmail });

  async function eventToCome(account: Account, organizationId: string) {
    const created = await request(app.getHttpServer())
      .post(`/v1/organizations/${organizationId}/events`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(eventPayload())
      .expect(201);

    await prisma.event.update({
      where: { id: (created.body as { id: string }).id },
      data: { status: 'PUBLISHED' },
    });
  }

  it('asks for the account’s own address, typed', async () => {
    const person = await createAccount(app);

    await remove(person, 'someone-else@example.com').expect(422);
  });

  it('is refused while you alone own an organisation with an event to come, naming it', async () => {
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await eventToCome(owner, id);

    const response = await remove(owner).expect(409);

    expect(problemSchema.parse(response.body)).toMatchObject({
      code: 'ACCOUNT_DELETION_BLOCKED',
      meta: { organizations: [{ id, name: 'Riverside Festival' }] },
    });
    expect(await prisma.user.findUnique({ where: { id: owner.id } })).toMatchObject({
      email: owner.email,
    });
  });

  it('goes ahead when another owner answers for the organisation', async () => {
    const owner = await createAccount(app);
    const partner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await eventToCome(owner, id);
    await addMember(app, id, partner, 'owner');
    await remove(owner).expect(204);
    expect(await prisma.member.count({ where: { organizationId: id } })).toBe(1);
  });

  it('removes the name, address, sign-ins and teams, and each team records it', async () => {
    const person = await createAccount(app);
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await addMember(app, id, person, 'finance');
    await remove(person).expect(204);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: person.id } });

    expect(user.email).not.toBe(person.email);
    expect(user.name).toBe('Deleted account');
    expect(user.disabledAt).not.toBeNull();
    expect(await prisma.session.count({ where: { userId: person.id } })).toBe(0);
    expect(await prisma.account.count({ where: { userId: person.id } })).toBe(0);
    expect(await prisma.member.count({ where: { userId: person.id } })).toBe(0);
    await request(app.getHttpServer()).get('/v1/me').set('Cookie', person.cookie).expect(401);

    const log = auditListSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/v1/organizations/${id}/audit-log`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );

    expect(log.items.map(({ action }) => action)).toContain('ACCOUNT_DELETED');
  });
});
