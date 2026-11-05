import type { INestApplication } from '@nestjs/common';
import { eventReadinessSchema, eventSchema, problemSchema } from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import { TenantContext } from '../src/core/tenancy/tenant-context.js';
import { EventEditConflictError } from '../src/modules/events/domain/event-errors.js';
import { EventsRepository } from '../src/modules/events/infrastructure/events.repository.js';

import {
  addMember,
  createAccount,
  connectPayouts,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const details = {
  name: 'Riverside Festival',
  description: 'Three days by the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  refundPolicy: 'UP_TO_7_DAYS',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

describe('event lifecycle', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let finance: Account;
  let organizationId: string;
  let otherOwner: Account;
  let otherOrganizationId: string;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
    await connectPayouts(app, organizationId);
    finance = await createAccount(app);
    await addMember(app, organizationId, finance, 'finance');
    otherOwner = await createAccount(app);
    otherOrganizationId = (await createOrganization(app, otherOwner)).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (account: Account, path: string, version?: number) => {
    const call = request(app.getHttpServer())
      .post(path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

    return version === undefined ? call : call.set('If-Match', String(version));
  };

  const eventPath = (id: string, org = organizationId) => `/v1/organizations/${org}/events/${id}`;

  async function createEvent(body: object = details) {
    const response = await post(owner, `/v1/organizations/${organizationId}/events`)
      .send(body)
      .expect(201);

    return eventSchema.parse(response.body);
  }

  async function addTicket(eventId: string, change: object = {}) {
    const category = await post(owner, `${eventPath(eventId)}/ticket-categories`)
      .send({ name: 'General admission', description: '' })
      .expect(201);
    const created = await post(owner, `${eventPath(eventId)}/ticket-types`)
      .send({
        categoryId: (category.body as { id: string }).id,
        name: 'Weekend Pass',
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
        ...change,
      })
      .expect(201);

    return (created.body as { id: string }).id;
  }

  async function readyEvent() {
    const event = await createEvent();

    await addTicket(event.id);

    return event;
  }

  const readiness = async (id: string) => {
    const response = await request(app.getHttpServer())
      .get(`${eventPath(id)}/readiness`)
      .set('Cookie', owner.cookie)
      .expect(200);

    return eventReadinessSchema.parse(response.body);
  };

  const act = (id: string, action: string, version: number, account = owner) =>
    post(account, `${eventPath(id)}/${action}`, version);

  async function publish(id: string, version: number) {
    return eventSchema.parse((await act(id, 'publish', version).expect(200)).body);
  }

  const codeOf = (body: unknown) => problemSchema.parse(body).code;

  describe('publishing', () => {
    it('publishes a ready event and moves its version on', async () => {
      const event = await readyEvent();

      expect((await readiness(event.id)).isReady).toBe(true);

      const published = await publish(event.id, event.version);

      expect(published.status).toBe('PUBLISHED');
      expect(published.version).toBe(event.version + 1);
    });

    describe('payouts', () => {
      const setPayouts = (payoutsEnabled: boolean) =>
        prisma.paymentAccount.update({ where: { organizationId }, data: { payoutsEnabled } });

      afterEach(() => setPayouts(true));

      it("refuses paid tickets until this organisation's payouts are active", async () => {
        await connectPayouts(app, otherOrganizationId);
        await setPayouts(false);

        const event = await createEvent();

        await addTicket(event.id);

        const { isReady, checks } = await readiness(event.id);
        const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

        expect(isReady).toBe(false);
        expect(checks.find(({ check }) => check === 'PAYOUTS')).toEqual({
          check: 'PAYOUTS',
          isRequired: true,
          isDone: false,
        });

        const response = await act(event.id, 'publish', version).expect(409);

        expect(codeOf(response.body)).toBe('EVENT_NOT_READY');

        await setPayouts(true);
        await publish(event.id, version);
      });

      it('lets a free event publish without them', async () => {
        await setPayouts(false);

        const event = await createEvent();

        await addTicket(event.id, { kind: 'FREE', priceMinor: 0 });

        const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

        await publish(event.id, version);
      });
    });

    it('refuses an event with no ticket to sell, and says so in the checklist', async () => {
      const event = await createEvent();
      const { isReady, checks } = await readiness(event.id);

      expect(isReady).toBe(false);
      expect(checks.find(({ check }) => check === 'SELLABLE_TICKET')?.isDone).toBe(false);

      const response = await act(event.id, 'publish', event.version).expect(409);

      expect(codeOf(response.body)).toBe('EVENT_NOT_READY');
      expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).status).toBe(
        'DRAFT',
      );
    });

    it('refuses an event with no refund policy', async () => {
      const event = await createEvent({ ...details, refundPolicy: null });

      await addTicket(event.id);
      await act(event.id, 'publish', event.version).expect(409);
    });

    it('needs details for a custom refund policy', async () => {
      await post(owner, `/v1/organizations/${organizationId}/events`)
        .send({ ...details, refundPolicy: 'CUSTOM', refundPolicyDetails: '' })
        .expect(422);
    });

    it('records the change in the outbox, in the same transaction', async () => {
      const event = await readyEvent();

      await publish(event.id, event.version);

      const rows = await prisma.outboxEvent.findMany({ where: { topic: 'event.published' } });

      expect(rows.map(({ payload }) => payload)).toContainEqual({
        eventId: event.id,
        organizationId,
      });
    });

    it('refuses a stale version, and requires one', async () => {
      const event = await readyEvent();

      await act(event.id, 'publish', event.version + 1).expect(409);
      await post(owner, `${eventPath(event.id)}/publish`).expect(428);
    });

    it('lets only one of two parallel publishes win', async () => {
      const event = await readyEvent();
      const results = await Promise.all([
        act(event.id, 'publish', event.version),
        act(event.id, 'publish', event.version),
      ]);

      expect(results.map(({ status }) => status).sort((first, second) => first - second)).toEqual([
        200, 409,
      ]);

      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

      expect(stored.version).toBe(event.version + 1);
    });
  });

  describe('going back to draft', () => {
    it('works until something sells', async () => {
      const event = await readyEvent();
      const published = await publish(event.id, event.version);

      await act(event.id, 'unpublish', published.version).expect(200);
    });

    it.each([
      ['sold', { sold: 1 }],
      ['held', { held: 1 }],
    ])('is refused once a ticket is %s', async (_name, change) => {
      const event = await readyEvent();
      const published = await publish(event.id, event.version);

      await prisma.inventoryPool.updateMany({ where: { eventId: event.id }, data: change });

      const response = await act(event.id, 'unpublish', published.version).expect(409);

      expect(codeOf(response.body)).toBe('EVENT_ACTION_NOT_ALLOWED');
      expect((await readiness(event.id)).actions).toEqual(['CANCEL']);
    });
  });

  describe('cancelling', () => {
    it('stops sales, writes the event refunds will need, and is final', async () => {
      const event = await readyEvent();
      const published = await publish(event.id, event.version);
      const cancelled = eventSchema.parse(
        (await act(event.id, 'cancel', published.version).expect(200)).body,
      );

      expect(cancelled.status).toBe('CANCELLED');
      expect(
        await prisma.outboxEvent.count({ where: { topic: 'event.cancelled' } }),
      ).toBeGreaterThan(0);

      const tickets = await request(app.getHttpServer())
        .get(`${eventPath(event.id)}/ticket-types`)
        .set('Cookie', owner.cookie)
        .expect(200);

      expect((tickets.body as { items: { salesState: string }[] }).items[0]?.salesState).toBe(
        'ENDED',
      );

      await act(event.id, 'publish', cancelled.version).expect(409);
      await act(event.id, 'unpublish', cancelled.version).expect(409);
    });

    it('cannot cancel a draft', async () => {
      const event = await readyEvent();

      await act(event.id, 'cancel', event.version).expect(409);
    });

    it('refuses edits to a cancelled event', async () => {
      const event = await readyEvent();
      const published = await publish(event.id, event.version);
      const cancelled = eventSchema.parse(
        (await act(event.id, 'cancel', published.version).expect(200)).body,
      );
      const response = await request(app.getHttpServer())
        .patch(eventPath(event.id))
        .set('Cookie', owner.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .set('If-Match', String(cancelled.version))
        .send(details)
        .expect(409);

      expect(codeOf(response.body)).toBe('EVENT_NOT_EDITABLE');
    });
  });

  describe('archiving', () => {
    it('archives a draft, and nothing moves it after that', async () => {
      const event = await createEvent();
      const archived = eventSchema.parse(
        (await act(event.id, 'archive', event.version).expect(200)).body,
      );

      expect(archived.status).toBe('ARCHIVED');
      expect((await readiness(event.id)).actions).toEqual([]);
      await act(event.id, 'publish', archived.version).expect(409);
    });

    it('keeps a live event out of the archive until it has ended', async () => {
      const event = await readyEvent();
      const published = await publish(event.id, event.version);

      await act(event.id, 'archive', published.version).expect(409);

      await prisma.occurrence.updateMany({
        where: { eventId: event.id },
        data: {
          startsAt: new Date('2020-07-02T15:00:00.000Z'),
          endsAt: new Date('2020-07-04T22:00:00.000Z'),
        },
      });

      await act(event.id, 'archive', published.version).expect(200);
    });
  });

  describe('access', () => {
    it('lets finance read the checklist but not act', async () => {
      const event = await readyEvent();

      await request(app.getHttpServer())
        .get(`${eventPath(event.id)}/readiness`)
        .set('Cookie', finance.cookie)
        .expect(200);
      await act(event.id, 'publish', event.version, finance).expect(403);
    });

    it('scopes the write itself, in case an earlier check is ever skipped', async () => {
      const event = await readyEvent();
      const attempt = app.get(ClsService).run(async () => {
        app.get(TenantContext).enter(otherOrganizationId);

        return app.get(EventsRepository).transition(event.id, event.version, 'PUBLISH');
      });

      await expect(attempt).rejects.toBeInstanceOf(EventEditConflictError);

      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

      expect(stored.status).toBe('DRAFT');
    });

    it("treats another organization's event as missing", async () => {
      const event = await readyEvent();

      await post(
        otherOwner,
        `${eventPath(event.id, otherOrganizationId)}/publish`,
        event.version,
      ).expect(404);
      await post(otherOwner, `${eventPath(event.id)}/publish`, event.version).expect(404);
      await request(app.getHttpServer())
        .get(`${eventPath(event.id, otherOrganizationId)}/readiness`)
        .set('Cookie', otherOwner.cookie)
        .expect(404);

      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

      expect(stored.status).toBe('DRAFT');
    });
  });
});
