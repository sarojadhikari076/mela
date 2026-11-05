import type { INestApplication } from '@nestjs/common';
import {
  auditListSchema,
  eventSchema,
  problemSchema,
  ticketTypeListSchema,
  vatSettingsSchema,
} from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AuditLog } from '../src/core/audit/audit-log.js';
import { PrismaService } from '../src/core/database/prisma.service.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const details = {
  name: 'Fee Festival',
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

const REGISTERED = { vatNumber: 'GB123456789', vatRateBp: 2000 };

describe('fee modes and VAT settings', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let finance: Account;
  let manager: Account;
  let organizationId: string;
  let otherOwner: Account;
  let otherOrganizationId: string;

  const orgPath = (org = organizationId) => `/v1/organizations/${org}`;
  const vatPath = (org = organizationId) => `${orgPath(org)}/vat`;

  const send = (method: 'post' | 'patch' | 'put', account: Account, path: string) =>
    request(app.getHttpServer())
      [method](path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

  const read = (account: Account, path: string) =>
    request(app.getHttpServer()).get(path).set('Cookie', account.cookie);

  const audited = async (category: string) => {
    const response = await read(owner, `${orgPath()}/audit-log?category=${category}`).expect(200);

    return auditListSchema.parse(response.body).items;
  };

  async function newEvent(body: object = details) {
    const response = await send('post', owner, `${orgPath()}/events`).send(body).expect(201);

    return eventSchema.parse(response.body);
  }

  const edit = (id: string, version: number, body: object, account = owner) =>
    send('patch', account, `${orgPath()}/events/${id}`).set('If-Match', String(version)).send(body);

  /** Writes the entry, then fails, so a passing test proves the entry itself rolls back. */
  function failAfterRecording() {
    const audit = app.get(AuditLog);
    const record = audit.record.bind(audit);

    return vi.spyOn(audit, 'record').mockImplementationOnce(async (transaction, entry) => {
      await record(transaction, entry);
      throw new Error('failed after recording');
    });
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    finance = await createAccount(app);
    manager = await createAccount(app);
    otherOwner = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    ({ id: otherOrganizationId } = await createOrganization(app, otherOwner));
    await addMember(app, organizationId, finance, 'finance');
    await addMember(app, organizationId, manager, 'event_manager');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('fee mode', () => {
    it('passes the fee on unless the organiser says otherwise', async () => {
      expect((await newEvent()).feeMode).toBe('PASS_ON');
      expect((await newEvent({ ...details, feeMode: 'ABSORB' })).feeMode).toBe('ABSORB');
    });

    it('records a change, once, with what it was and what it became', async () => {
      const { id, name, version } = await newEvent({ ...details, name: 'Audited Fee Event' });
      const body = { ...details, name, feeMode: 'ABSORB' };

      const changed = await edit(id, version, body).expect(200);

      expect(eventSchema.parse(changed.body).feeMode).toBe('ABSORB');

      const entries = (await audited('EVENTS')).filter(({ targetId }) => targetId === id);

      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({
        action: 'EVENT_FEE_MODE_CHANGED',
        targetLabel: name,
        before: { feeMode: 'PASS_ON' },
        after: { feeMode: 'ABSORB' },
      });
    });

    it('records nothing when an edit leaves it alone', async () => {
      const { id, version } = await newEvent({ ...details, feeMode: 'ABSORB' });

      await edit(id, version, { ...details, feeMode: 'ABSORB', city: 'Bath' }).expect(200);

      const entries = (await audited('EVENTS')).filter(({ targetId }) => targetId === id);

      expect(entries).toEqual([]);
    });

    it('keeps the setting when an edit leaves it out', async () => {
      const { id, version } = await newEvent({ ...details, feeMode: 'ABSORB' });
      const response = await edit(id, version, { ...details, city: 'Bath' }).expect(200);

      expect(eventSchema.parse(response.body).feeMode).toBe('ABSORB');
    });

    it('changes what a ticket quotes, without touching its price', async () => {
      const { id, version } = await newEvent();
      const category = await send('post', owner, `${orgPath()}/events/${id}/ticket-categories`)
        .send({ name: 'Tickets', description: '' })
        .expect(201);

      await send('post', owner, `${orgPath()}/events/${id}/ticket-types`)
        .send({
          categoryId: (category.body as { id: string }).id,
          name: 'Standard',
          description: '',
          itemType: 'ADMISSION',
          saleMode: 'STANDALONE',
          visibility: 'PUBLIC',
          kind: 'PAID',
          priceMinor: 2000,
          currency: 'GBP',
          ownCapacity: 100,
          poolIds: [],
          salesStartsAt: null,
          salesEndsAt: null,
          validFrom: null,
          validUntil: null,
          releaseAfterId: null,
          minPerOrder: 1,
          maxPerOrder: 10,
          maxPerParent: null,
          minimumAge: null,
          parentIds: [],
          optionGroupIds: [],
          imageId: null,
        })
        .expect(201);

      const quote = async () => {
        const response = await read(owner, `${orgPath()}/events/${id}/ticket-types`).expect(200);
        const [ticket] = ticketTypeListSchema.parse(response.body).items;

        return [ticket?.price, ticket?.buyerPays, ticket?.organiserReceives].map(
          (money) => money?.amountMinor,
        );
      };

      expect(await quote()).toEqual([2000, 2065, 2000]);

      await edit(id, version, { ...details, feeMode: 'ABSORB' }).expect(200);

      expect(await quote()).toEqual([2000, 2000, 1935]);
    });

    it('comes across when an event is duplicated', async () => {
      const { id } = await newEvent({ ...details, feeMode: 'ABSORB' });
      const copy = await send('post', owner, `${orgPath()}/events/${id}/duplicate`)
        .send({ name: 'Fee Festival Again', startsAt: '2031-07-02T15:00:00.000Z' })
        .expect(201);

      expect(eventSchema.parse(copy.body).feeMode).toBe('ABSORB');
    });

    it('refuses a mode that does not exist, and a role that cannot edit', async () => {
      const { id, version } = await newEvent();

      await edit(id, version, { ...details, feeMode: 'SPLIT' }).expect(422);
      await edit(id, version, { ...details, feeMode: 'ABSORB' }, finance).expect(403);
    });

    it('rolls the change and its entry back together', async () => {
      const { id, version } = await newEvent();
      const failure = failAfterRecording();

      await edit(id, version, { ...details, feeMode: 'ABSORB' }).expect(500);
      failure.mockRestore();

      const stored = await read(owner, `${orgPath()}/events/${id}`).expect(200);

      expect(eventSchema.parse(stored.body)).toMatchObject({ feeMode: 'PASS_ON', version });
      expect((await audited('EVENTS')).filter(({ targetId }) => targetId === id)).toEqual([]);
    });
  });

  describe('VAT settings', () => {
    it('starts unregistered', async () => {
      const response = await read(owner, vatPath()).expect(200);

      expect(response.body).toEqual({ vatNumber: null, vatRateBp: 0 });
    });

    it('stores one form of the number, however it was typed', async () => {
      const response = await send('put', owner, vatPath())
        .send({ vatNumber: ' gb 123 4567 89 ', vatRateBp: 2000 })
        .expect(200);

      expect(response.body).toEqual(REGISTERED);

      const bare = await send('put', owner, vatPath())
        .send({ vatNumber: '123456789', vatRateBp: 500 })
        .expect(200);

      expect(bare.body).toEqual({ vatNumber: 'GB123456789', vatRateBp: 500 });
      expect((await read(owner, vatPath()).expect(200)).body).toEqual(bare.body);
    });

    it.each([
      ['a short number', { vatNumber: 'GB1234', vatRateBp: 2000 }],
      ['letters', { vatNumber: 'GBABCDEFGHI', vatRateBp: 2000 }],
      ['another country', { vatNumber: 'FR123456789', vatRateBp: 2000 }],
      ['a made-up rate', { vatNumber: 'GB123456789', vatRateBp: 1750 }],
      ['a rate with no number', { vatNumber: null, vatRateBp: 2000 }],
      ['extra fields', { vatNumber: null, vatRateBp: 0, country: 'GB' }],
    ])('refuses %s', async (_name, body) => {
      const response = await send('put', owner, vatPath()).send(body).expect(422);

      expect(problemSchema.parse(response.body).code).toBe('VALIDATION_FAILED');
    });

    it('has the database refuse a rate with no number', async () => {
      await expect(
        prisma.organization.update({
          where: { id: organizationId },
          data: { vatNumber: null, vatRateBp: 2000 },
        }),
      ).rejects.toThrow();
      await expect(
        prisma.organization.update({ where: { id: organizationId }, data: { vatRateBp: 10_001 } }),
      ).rejects.toThrow();
    });

    it('records changes, and nothing when the same values are saved again', async () => {
      await send('put', owner, vatPath()).send(REGISTERED).expect(200);

      const before = (await audited('SETTINGS')).length;

      await send('put', owner, vatPath()).send(REGISTERED).expect(200);
      expect(await audited('SETTINGS')).toHaveLength(before);

      await send('put', owner, vatPath()).send({ vatNumber: null, vatRateBp: 0 }).expect(200);

      const [latest] = await audited('SETTINGS');

      expect(latest).toMatchObject({
        action: 'VAT_SETTINGS_CHANGED',
        before: { vatNumber: REGISTERED.vatNumber, vatRateBp: '2000' },
        after: { vatNumber: 'Not registered', vatRateBp: '0' },
      });
    });

    it('rolls the change and its entry back together', async () => {
      await send('put', owner, vatPath()).send({ vatNumber: null, vatRateBp: 0 }).expect(200);

      const entries = (await audited('SETTINGS')).length;
      const failure = failAfterRecording();

      await send('put', owner, vatPath()).send(REGISTERED).expect(500);
      failure.mockRestore();

      const stored = await read(owner, vatPath()).expect(200);

      expect(vatSettingsSchema.parse(stored.body).vatNumber).toBeNull();
      expect(await audited('SETTINGS')).toHaveLength(entries);
    });

    it('lets finance read but not change, and hides it from everyone else', async () => {
      await read(finance, vatPath()).expect(200);
      await send('put', finance, vatPath()).send(REGISTERED).expect(403);
      await read(manager, vatPath()).expect(403);
      await send('put', manager, vatPath()).send(REGISTERED).expect(403);
    });

    it('never reaches another organisation', async () => {
      await read(owner, vatPath(otherOrganizationId)).expect(404);
      await send('put', owner, vatPath(otherOrganizationId)).send(REGISTERED).expect(404);

      expect((await read(otherOwner, vatPath(otherOrganizationId)).expect(200)).body).toEqual({
        vatNumber: null,
        vatRateBp: 0,
      });
    });
  });
});
