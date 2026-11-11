import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/** The second layer of tenancy in docs/06-domain-model.md, tested without the API in front. */
describe('tenant-scoped Prisma client', () => {
  let app: INestApplication<App>;
  let firstId: string;
  let secondId: string;

  beforeAll(async () => {
    app = await createHttpApp();
    firstId = (await createOrganization(app, await createAccount(app))).id;
    secondId = (await createOrganization(app, await createAccount(app))).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const asTenant = <Result>(organizationId: string, work: () => Promise<Result>) =>
    app.get(ClsService).run(async () => {
      app.get(TenantContext).enter(organizationId);

      // Prisma queries are lazy, so wait here, while the context still exists.
      return await work();
    });

  const db = () => app.get(TenantPrismaService).client;

  const createEvent = (organizationId: string, slug: string) =>
    asTenant(organizationId, () =>
      db().event.create({
        data: {
          organizationId,
          name: 'Scoped',
          slug,
          description: '',
          venueName: 'Venue',
          venueAddress: 'Address',
          city: 'City',
          timezone: 'Europe/London',
          currency: 'GBP',
        },
      }),
    );

  it('writes the tenant from context, whatever the caller passes', async () => {
    const event = await asTenant(firstId, () =>
      db().event.create({
        data: {
          organizationId: secondId,
          name: 'Forged',
          slug: `forged-${firstId}`,
          description: '',
          venueName: 'Venue',
          venueAddress: 'Address',
          city: 'City',
          timezone: 'Europe/London',
          currency: 'GBP',
        },
      }),
    );

    expect(event.organizationId).toBe(firstId);
  });

  it('scopes reads, updates and deletes that name no tenant', async () => {
    const event = await createEvent(firstId, `scoped-${firstId}`);

    await asTenant(secondId, async () => {
      await expect(db().event.findUnique({ where: { id: event.id } })).resolves.toBeNull();
      await expect(db().event.findFirst({ where: { id: event.id } })).resolves.toBeNull();
      await expect(db().event.count({ where: { id: event.id } })).resolves.toBe(0);

      const updated = await db().event.updateMany({
        where: { id: event.id },
        data: { name: 'Hijacked' },
      });

      expect(updated.count).toBe(0);
      await expect(
        db().event.update({ where: { id: event.id }, data: { name: 'Hijacked' } }),
      ).rejects.toThrow();
      await expect(db().event.delete({ where: { id: event.id } })).rejects.toThrow();
    });

    await expect(
      asTenant(firstId, () => db().event.findUnique({ where: { id: event.id } })),
    ).resolves.toMatchObject({ name: 'Scoped' });
  });

  it('stays scoped inside a transaction', async () => {
    const event = await createEvent(firstId, `transaction-${firstId}`);

    await asTenant(secondId, async () => {
      const found = await db().$transaction((transaction) =>
        transaction.event.findUnique({ where: { id: event.id } }),
      );

      expect(found).toBeNull();
    });
  });

  it('fails without a tenant rather than reading everything', async () => {
    await expect(app.get(ClsService).run(() => db().event.findMany())).rejects.toThrow(
      'No tenant in context',
    );
  });

  it('refuses a model that is not tenant-owned', async () => {
    await expect(asTenant(firstId, () => db().user.findMany())).rejects.toThrow('not tenant-owned');
  });
});
